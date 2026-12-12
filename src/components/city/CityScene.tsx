import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, MeshReflectorMaterial } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { focusFor, type Block, type CityLayout } from '../../data/layout';
import type { QualityTier } from '../../lib/quality';
import { url } from '../../lib/url';

/**
 * Placeholder 3D city (docs/DESIGN.md §2–§4): procedural buildings, neon signs,
 * one continuous camera that swoops from an isometric-style overview down to
 * street level, and a dusk→late-night sky driven by scrolling main street.
 * Unique per-project interiors replace the street-level view later.
 */

interface Props {
  layout: CityLayout;
  route: string;
  tier: Exclude<QualityTier, 'low'>;
}

const DUSK = new THREE.Color('#3a1f4d');
const NIGHT = new THREE.Color('#05040b');
const OVERVIEW_OFFSET = new THREE.Vector3(70, 70, 70);
/** World direction that points screen-right from the overview camera. */
const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();

export default function CityScene({ layout, route, tier }: Props) {
  const high = tier === 'high';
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
      dpr={high ? [1, 2] : [1, 1.5]}
      gl={{ antialias: high, powerPreference: 'high-performance' }}
      camera={{ position: [60, 60, 60], fov: 22, near: 0.1, far: 500 }}
      aria-hidden="true"
    >
      <color attach="background" args={[NIGHT.getHex()]} />
      <fog attach="fog" args={[NIGHT.getHex(), 40, 160]} />
      <ambientLight intensity={0.15} />
      <hemisphereLight args={['#6b4cff', '#0a0614', 0.35]} />
      {layout.districts.map((d) => (
        <pointLight key={d.slug} position={[d.x, 10, d.z]} color={d.neon} intensity={60} distance={30} />
      ))}

      <Ground high={high} layout={layout} />
      <FillerCity layout={layout} count={high ? 220 : 110} />
      {layout.blocks.map((b) => (
        <HeroBlock key={b.id} block={b} showLabel={overview} labelLayer={labelLayer} />
      ))}

      <CameraRig layout={layout} route={route} />
      <ReadySignal onReady={() => setReady(true)} />

      <EffectComposer multisampling={high ? 4 : 0}>
        <Bloom mipmapBlur intensity={high ? 1.3 : 0.9} luminanceThreshold={0.55} />
      </EffectComposer>
    </Canvas>
    <div ref={labelLayer} className="city-labels" />
    </div>
  );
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

function CameraRig({ layout, route }: { layout: CityLayout; route: string }) {
  const { camera, scene, size } = useThree();
  const look = useRef(new THREE.Vector3());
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

    if (path === 'resume') {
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
        const shift = size.width > 700 ? 4 : 0;
        goalPos.set(focus.x + shift, 2.2, focus.z + 13);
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

    const k = 1 - Math.exp(-dt * 2.2);
    cam.position.lerp(goalPos, k);
    look.current.lerp(goalLook, k);
    cam.lookAt(look.current);
    cam.fov = THREE.MathUtils.lerp(cam.fov, fov, k);
    cam.updateProjectionMatrix();

    sky.copy(DUSK).lerp(NIGHT, night);
    if (scene.background instanceof THREE.Color) scene.background.lerp(sky, k);
    if (scene.fog) scene.fog.color.lerp(sky, k);
  });

  return null;
}

/* ---------------------------------------------------------------- ground */

function Ground({ high, layout }: { high: boolean; layout: CityLayout }) {
  const { x0, x1 } = layout.mainStreet;
  const dashes = [];
  for (let x = x0; x < x1; x += 3) dashes.push(x);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[400, 400]} />
        {high ? (
          <MeshReflectorMaterial
            mirror={0.6}
            blur={[300, 80]}
            resolution={1024}
            mixBlur={1}
            mixStrength={1.6}
            roughness={0.9}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#0b0914"
            metalness={0.6}
          />
        ) : (
          <meshStandardMaterial color="#0b0914" roughness={0.6} metalness={0.4} />
        )}
      </mesh>
      {/* Main street */}
      <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0, 0]}>
        <planeGeometry args={[x1 - x0, 3.2]} />
        <meshStandardMaterial color="#141024" roughness={0.5} />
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

function windowTexture(seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const rand = mulberry32(seed);
  for (let y = 2; y < c.height - 2; y += 4) {
    for (let x = 2; x < c.width - 2; x += 4) {
      if (rand() < 0.35) {
        const v = 120 + Math.floor(rand() * 135);
        g.fillStyle = `rgb(${v},${Math.floor(v * 0.85)},${Math.floor(v * 0.6)})`;
        g.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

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
    </group>
  );
}

interface LabelProps {
  block: Block;
  y: number;
  visible: boolean;
  portal: React.RefObject<HTMLDivElement>;
}

/**
 * Overview labels: the recruiter skim, rendered as real (clickable) HTML.
 * Always mounted and faded via CSS, so navigating doesn't churn React roots.
 */
function Label({ block: b, y, visible, portal }: LabelProps) {
  return (
    <Html position={[0, y, 0]} center zIndexRange={[10, 0]} portal={portal}>
      <a
        className={`city-label${visible ? '' : ' is-hidden'}`}
        href={url(b.route)}
        tabIndex={-1}
        aria-hidden={!visible}
        style={{ '--neon': b.neon } as React.CSSProperties}
      >
        <strong>{b.label}</strong>
        <span>{b.sublabel}</span>
      </a>
    </Html>
  );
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
      // Keep a plaza around each hero building so it reads clearly.
      layout.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 + r + 3 && Math.abs(b.z - z) < b.d / 2 + r + 5);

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

/* ---------------------------------------------------------------- utils */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
