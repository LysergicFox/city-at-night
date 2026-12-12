import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MeshReflectorMaterial, PerformanceMonitor } from '@react-three/drei';
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  N8AO,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import * as THREE from 'three';
import { focusFor, type Block, type CityLayout } from '../../data/layout';
import type { JapaneseBuildingData } from '../../data/japanese/pick';
import type { QualityTier } from '../../lib/quality';
import { hash, mulberry32, windowTexture } from './textures';
import { Label } from './Label';
import { JapaneseBuilding } from './JapaneseBuilding';
import { NightMarket } from './NightMarket';
import { JAPANESE_PATH, JAPANESE_SECTIONS, samplePath, sectionProgress } from './paths';
import { FxContext, Grade, LightPool, NeonEnvironment, patchHeightFog } from './fx';
import { makePuddlesReflect, PUDDLE_TILE, puddleTextures, Rain } from './weather';

/**
 * The 3D city (docs/DESIGN.md §2–§4): procedural buildings, neon signs, one
 * continuous camera that swoops from an isometric-style overview down to
 * street level, a dusk→late-night sky driven by scrolling main street, and
 * scroll-driven walks through building interiors.
 */

interface Props {
  layout: CityLayout;
  japanese: JapaneseBuildingData;
  route: string;
  tier: Exclude<QualityTier, 'low'>;
  /** Cinematic pass (default on; ?fx=0 turns it off, src/lib/fx.ts). */
  fx: boolean;
}

const DUSK = new THREE.Color('#3a1f4d');
const NIGHT = new THREE.Color('#05040b');
/** With fx, the haze is a lifted violet so neon glows through it. */
const HAZE = new THREE.Color('#1c1030');
const OVERVIEW_OFFSET = new THREE.Vector3(70, 70, 70);
/** World direction that points screen-right from the overview camera. */
const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();

/** Interiors with a scroll path, by route. */
const INTERIORS: Record<string, { blockId: string; path: typeof JAPANESE_PATH; sections: typeof JAPANESE_SECTIONS }> = {
  'interests/japanese': { blockId: 'interest-japanese', path: JAPANESE_PATH, sections: JAPANESE_SECTIONS },
};

export default function CityScene({ layout, japanese, route, tier, fx }: Props) {
  const high = tier === 'high';
  // Must run before any material compiles (it patches shared shader chunks).
  useMemo(() => fx && patchHeightFog(), [fx]);
  const fxState = useMemo(() => ({ on: fx, high }), [fx, high]);
  // What the camera looks at; depth of field focuses on it.
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const dof = useRef<DepthOfFieldEffect>(null);
  const path = route.split('#')[0];
  const inside = !!INTERIORS[path];
  // Adaptive resolution with fx: drop pixel ratio if the frame rate suffers.
  const maxDpr = high ? 2 : 1.5;
  const [dpr, setDpr] = useState(maxDpr);
  // Labels portal into a stable element: drei's <Html> otherwise re-creates its
  // React root when the event system connects after mount.
  const labelLayer = useRef<HTMLDivElement>(null!);
  const overview = !route.split('#')[0];
  // Hidden until the first frames have rendered (shaders compiled, textures
  // uploaded), then faded in over the sky backdrop instead of flashing black.
  const [ready, setReady] = useState(false);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: ready ? 1 : 0,
        transition: 'opacity 1.2s ease',
      }}
    >
      <Canvas
        dpr={fx ? dpr : [1, maxDpr]}
        gl={{ antialias: high, powerPreference: 'high-performance' }}
        camera={{ position: [60, 60, 60], fov: 22, near: 0.05, far: 500 }}
        aria-hidden="true"
      >
        <FxContext.Provider value={fxState}>
        {fx && (
          <PerformanceMonitor
            onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
            onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.5))}
          />
        )}
        <color attach="background" args={[NIGHT.getHex()]} />
        {fx ? (
          <fogExp2 attach="fog" args={[HAZE.getHex(), 0.0075]} />
        ) : (
          <fog attach="fog" args={[NIGHT.getHex(), 40, 160]} />
        )}
        {fx && <NeonEnvironment />}
        <ambientLight intensity={0.15} />
        <hemisphereLight args={['#6b4cff', '#0a0614', 0.35]} />
        {layout.districts.map((d) => (
          <pointLight key={d.slug} position={[d.x, 10, d.z]} color={d.neon} intensity={60} distance={30} />
        ))}

        <Ground high={high} layout={layout} wet={fx} />
        {fx && <Rain target={lookTarget} inside={inside} high={high} />}
        <FillerCity layout={layout} count={high ? 220 : 110} />
        {layout.blocks.map((b) => {
          if (b.id === 'interest-japanese') {
            return (
              <JapaneseBuilding
                key={b.id}
                block={b}
                data={japanese}
                showLabel={overview}
                labelLayer={labelLayer}
                near={route.startsWith('interests/japanese') || route.startsWith('districts/market')}
              />
            );
          }
          if (b.kind === 'stall') return null; // drawn by NightMarket
          return <HeroBlock key={b.id} block={b} showLabel={overview} labelLayer={labelLayer} />;
        })}
        <NightMarket layout={layout} sign={japanese.sign} />

        <CameraRig layout={layout} route={route} look={lookTarget} fx={fx} />
        <ReadySignal onReady={() => setReady(true)} />
        <FocusFollow dof={dof} target={lookTarget} />

        {/* Effects that aren't enabled render as empty fragments (the composer needs elements). */}
        <EffectComposer multisampling={high ? 4 : 0}>
          {fx && high ? (
            <N8AO aoRadius={1.2} distanceFalloff={1} intensity={2.2} quality="medium" color="#06030c" />
          ) : (
            <></>
          )}
          <Bloom mipmapBlur intensity={fx ? 1.6 : high ? 1.3 : 0.9} luminanceThreshold={fx ? 0.6 : 0.55} />
          {/* Street views only: indoors the rooms are too shallow and it just softens everything. */}
          {fx && high && !overview && !inside ? (
            <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={30} bokehScale={1.5} />
          ) : (
            <></>
          )}
          {fx ? <Grade /> : <></>}
          {fx ? <ToneMapping mode={ToneMappingMode.AGX} /> : <></>}
          {fx && high ? (
            <ChromaticAberration offset={[0.0007, 0.0007]} radialModulation modulationOffset={0.35} />
          ) : (
            <></>
          )}
          {fx ? <Vignette offset={0.28} darkness={0.62} /> : <></>}
          {fx ? <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.35} /> : <></>}
        </EffectComposer>
        </FxContext.Provider>
      </Canvas>
      <div ref={labelLayer} className="city-labels" />
    </div>
  );
}

/** Keeps depth of field focused on whatever the camera is looking at. */
function FocusFollow({ dof, target }: { dof: React.RefObject<DepthOfFieldEffect | null>; target: THREE.Vector3 }) {
  useFrame(() => {
    dof.current?.target?.copy(target);
  });
  return null;
}

/** Calls onReady once a few frames have actually been drawn. */
function ReadySignal({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current < 0) return;
    if (++frames.current >= 3) {
      frames.current = -1;
      onReady();
    }
  });
  return null;
}

/* ---------------------------------------------------------------- camera */

function scrollProgress(): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function CameraRig({ layout, route, look: lookTarget, fx }: { layout: CityLayout; route: string; look: THREE.Vector3; fx: boolean }) {
  const { camera, scene, size } = useThree();
  const look = useRef(lookTarget);
  const haze = useMemo(() => new THREE.Color(), []);
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalLook = useMemo(() => new THREE.Vector3(), []);
  const sky = useMemo(() => new THREE.Color(), []);

  // Overview framing: centre of everything.
  const center = useMemo(() => {
    const xs = layout.blocks.map((b) => b.x);
    const zs = layout.blocks.map((b) => b.z);
    return new THREE.Vector3(
      (Math.min(...xs) + Math.max(...xs)) / 2,
      0,
      (Math.min(...zs) + Math.max(...zs)) / 2,
    );
  }, [layout]);

  useEffect(() => {
    look.current.copy(center);
  }, [center]);

  useFrame((_, dt) => {
    const path = route.split('#')[0];
    const cam = camera as THREE.PerspectiveCamera;
    let fov = 22;
    let night = 0.75;
    // Interiors follow scroll tightly; long flights between places ease in.
    let rate = 2.2;

    const interior = INTERIORS[path];
    const interiorBlock = interior && layout.blocks.find((b) => b.id === interior.blockId);

    if (interior && interiorBlock) {
      // Walk through the building: scroll position → keyframed path.
      const t = sectionProgress(interior.sections);
      fov = samplePath(interior.path, t, goalPos, goalLook);
      goalPos.x += interiorBlock.x;
      goalPos.z += interiorBlock.z;
      goalLook.x += interiorBlock.x;
      goalLook.z += interiorBlock.z;
      night = 0.9;
      // Once inside, track closely so the camera doesn't cut through walls.
      if (cam.position.distanceTo(goalPos) < 6) rate = 6;
    } else if (path === 'resume') {
      // Walk main street: scroll position = career progress = time of night.
      const p = scrollProgress();
      const x = THREE.MathUtils.lerp(layout.mainStreet.x0, layout.mainStreet.x1, p);
      goalPos.set(x - 7, 2.2, 0.5);
      goalLook.set(x + 6, 3, 0);
      fov = 55;
      night = p;
    } else {
      const focus = focusFor(layout, path);
      if (focus) {
        // Street level, in front of the storefront. On wide screens, shift the
        // framing so the building sits left of the content panel.
        const dist = focus.dist ?? 13;
        const shift = size.width > 700 ? Math.min(4, dist * 0.15) : 0;
        // Wider shots (whole districts) rise to look down over nearer buildings.
        const height = 2.2 + Math.max(0, dist - 13) * 0.7;
        goalPos.set(focus.x + shift, height, focus.z + dist);
        goalLook.set(focus.x + shift, Math.min(focus.h * 0.45, 4), focus.z);
        fov = 50;
        night = 0.9;
      } else {
        // Isometric-style overview: far away with a narrow FOV. On wide screens,
        // slide the view along screen-right so the city sits left of the panel.
        const shift = size.width > 700 ? 14 : 0;
        goalLook.copy(center).addScaledVector(SCREEN_RIGHT, shift);
        goalPos.copy(goalLook).add(OVERVIEW_OFFSET);
        fov = size.width / size.height < 1 ? 34 : 26;
      }
    }

    const k = 1 - Math.exp(-dt * rate);
    cam.position.lerp(goalPos, k);
    look.current.lerp(goalLook, k);
    cam.lookAt(look.current);
    cam.fov = THREE.MathUtils.lerp(cam.fov, fov, k);
    cam.updateProjectionMatrix();

    sky.copy(DUSK).lerp(NIGHT, night);
    if (scene.background instanceof THREE.Color) scene.background.lerp(sky, k);
    if (scene.fog) {
      // With fx the haze stays a lifted violet, so the sky glows through it.
      haze.copy(sky);
      if (fx) haze.lerp(HAZE, 0.75);
      scene.fog.color.lerp(haze, k);
    }
  });

  return null;
}

/* ---------------------------------------------------------------- ground */

const GROUND_SIZE = 400;

function Ground({ high, layout, wet }: { high: boolean; layout: CityLayout; wet: boolean }) {
  const { x0, x1 } = layout.mainStreet;
  const dashes = [];
  for (let x = x0; x < x1; x += 3) dashes.push(x);
  // UVs in puddle tiles: the reflector samples its roughness map with the raw
  // UVs (ignoring texture.repeat), so the tiling goes into the geometry.
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (GROUND_SIZE / PUDDLE_TILE), uv.getY(i) * (GROUND_SIZE / PUDDLE_TILE));
    return g;
  }, []);
  const puddles = useMemo(() => (wet ? puddleTextures() : null), [wet]);
  const reflector = useRef<THREE.Material>(null);
  // Before the first compile: puddles add their reflection as light.
  useLayoutEffect(() => {
    if (wet && reflector.current) makePuddlesReflect(reflector.current);
  }, [wet, high]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} geometry={geometry}>
        {high ? (
          <MeshReflectorMaterial
            key={wet ? 'wet' : 'dry'}
            ref={reflector as React.Ref<any>}
            mirror={0.6}
            blur={[300, 80]}
            resolution={1024}
            mixBlur={1}
            mixStrength={wet ? 2.2 : 1.6}
            roughness={0.9}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color={wet ? '#17132a' : '#0b0914'}
            metalness={0.6}
            map={puddles?.color}
            roughnessMap={puddles?.roughness}
          />
        ) : (
          <meshStandardMaterial
            key={wet ? 'wet' : 'dry'}
            color={wet ? '#17132a' : '#0b0914'}
            roughness={wet ? 0.9 : 0.6}
            metalness={0.4}
            map={puddles?.color}
            roughnessMap={puddles?.roughness}
          />
        )}
      </mesh>
      {/* Main street: when wet, see-through so the reflections show on it too */}
      <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, 3.2]} />
        {wet ? (
          <meshStandardMaterial color="#141024" roughness={0.35} transparent opacity={0.5} depthWrite={false} />
        ) : (
          <meshStandardMaterial color="#141024" roughness={0.5} />
        )}
      </mesh>
      {dashes.map((x) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x + 0.75, 0.01, 0]}>
          <planeGeometry args={[1.5, 0.08]} />
          <meshBasicMaterial color="#ffc857" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- buildings */

interface HeroProps {
  block: Block;
  showLabel: boolean;
  labelLayer: React.RefObject<HTMLDivElement>;
}

function HeroBlock({ block: b, showLabel, labelLayer }: HeroProps) {
  // One texture tile ≈ 4×8 world units of facade, so windows stay a consistent size.
  const windows = useMemo(
    () => windowTexture(hash(b.id), Math.max(1, b.w / 4), Math.max(1, b.h / 8)),
    [b.id, b.w, b.h],
  );
  const lit = !b.draft;
  const trim = lit ? b.neon : '#2a2438';

  if (b.kind === 'payphone') {
    return (
      <group position={[b.x, 0, b.z]}>
        <mesh position-y={b.h / 2}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color="#120e20" />
        </mesh>
        <mesh position-y={b.h + 0.1}>
          <boxGeometry args={[b.w * 1.1, 0.12, b.d * 1.1]} />
          <meshBasicMaterial color={b.neon} toneMapped={false} />
        </mesh>
        <Label block={b} y={b.h + 1} visible={showLabel} portal={labelLayer} />
      </group>
    );
  }

  return (
    <group position={[b.x, 0, b.z]}>
      <mesh position-y={b.h / 2}>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial
          color="#0e0b18"
          emissive={lit ? '#ffffff' : '#000000'}
          emissiveMap={windows}
          emissiveIntensity={lit ? 1.2 : 0}
          roughness={0.8}
        />
      </mesh>
      {/* Neon sign facing the street */}
      <mesh position={[0, Math.min(b.h * 0.35, 3.2), b.d / 2 + 0.06]}>
        <boxGeometry args={[b.w * 0.8, 0.5, 0.08]} />
        <meshBasicMaterial color={trim} toneMapped={false} />
      </mesh>
      {/* Roof trim: a neon outline around the roof edge */}
      {[
        { pos: [0, 0, b.d / 2], size: [b.w + 0.1, 0.1, 0.1] },
        { pos: [0, 0, -b.d / 2], size: [b.w + 0.1, 0.1, 0.1] },
        { pos: [b.w / 2, 0, 0], size: [0.1, 0.1, b.d + 0.1] },
        { pos: [-b.w / 2, 0, 0], size: [0.1, 0.1, b.d + 0.1] },
      ].map(({ pos, size }, i) => (
        <mesh key={i} position={[pos[0], b.h + 0.05, pos[2]]}>
          <boxGeometry args={size as [number, number, number]} />
          <meshBasicMaterial color={trim} toneMapped={false} />
        </mesh>
      ))}
      <Label block={b} y={b.h + 1.4} visible={showLabel} portal={labelLayer} />
      {lit && <SignSpill color={trim} width={b.w} depth={b.d} />}
    </group>
  );
}

/** With fx: the storefront sign's light spilling onto the pavement. */
function SignSpill({ color, width, depth }: { color: string; width: number; depth: number }) {
  const { on } = useContext(FxContext);
  if (!on) return null;
  return <LightPool position={[0, 0.02, depth / 2 + 1.2]} size={2.4} scale={[width * 0.6, 1.1]} color={color} opacity={0.55} />;
}

function FillerCity({ layout, count }: { layout: CityLayout; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const windows = useMemo(() => windowTexture(7), []);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const rand = mulberry32(1337);
    const m = new THREE.Matrix4();
    const occupied = (x: number, z: number, r: number) =>
      (Math.abs(z) < 3 + r && x > layout.mainStreet.x0 - 2 && x < layout.mainStreet.x1 + 2) ||
      // Keep a plaza around each hero building so it reads clearly; the market
      // street in front of each district needs room too.
      layout.blocks.some((b) => {
        if (Math.abs(b.x - x) >= b.w / 2 + r + 3) return false;
        // Market buildings are seen from the south (+z), so keep a long
        // corridor clear in front of them for the street-level cameras.
        if (b.district === 'market') return z > b.z - b.d / 2 - r - 3 && z < b.z + 26 + r;
        return Math.abs(b.z - z) < b.d / 2 + r + 7;
      });

    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 20; tries++) {
      const x = (rand() - 0.5) * 110;
      const z = (rand() - 0.5) * 90;
      const w = 2 + rand() * 3;
      if (occupied(x, z, w / 2)) continue;
      const h = 2 + Math.pow(rand(), 2) * 16;
      m.compose(
        new THREE.Vector3(x, h / 2, z),
        new THREE.Quaternion(),
        new THREE.Vector3(w, h, 2 + rand() * 3),
      );
      mesh.setMatrixAt(placed++, m);
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
  }, [layout, count]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <boxGeometry />
      <meshStandardMaterial color="#0a0812" emissive="#ffffff" emissiveMap={windows} emissiveIntensity={0.45} />
    </instancedMesh>
  );
}
