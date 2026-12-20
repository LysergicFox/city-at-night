import { createPortal } from 'react-dom';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { Static } from './Static';
import { focusFor, type Block, type CityLayout } from '../../data/layout';
import type { JapaneseBuildingData } from '../../data/japanese/pick';
import type { MushroomData } from '../../data/mushrooms/pick';
import { RUNG_EVENT, SETTINGS, type Quality, type Rung } from '../../lib/quality';
import { introActive, READY_EVENT } from '../../lib/intro';
import { hash, windowTexture } from './textures';
import { DenseCity, grimeShader } from './density';
import { BuildingKit } from './buildingKit';
import { Prop } from './Prop';
import { prewarm } from './warm';
import { Street } from './street';
import { Sky, type SkyTime } from './sky';
import { Label } from './Label';
import { JapaneseBuilding } from './JapaneseBuilding';
import { KINOKO_STAIRWELL, KinokoBuilding } from './KinokoBuilding';
import { NightMarket } from './NightMarket';
import {
  JAPANESE_PATH,
  JAPANESE_SECTIONS,
  JAPANESE_STOPS,
  KINOKO_PATH,
  KINOKO_SECTIONS,
  KINOKO_STOPS,
  mainStreetRail,
  samplePath,
  type RailDef,
} from './paths';
import { attachStops, ScrollRail } from './rail';
import { attachDragLook, wrap, type Look, type LookAllowed } from './look';
import { AnimeGrade, FxContext, Ink, LightPool, patchHeightFog } from './fx';
import { patchToon } from './toon';
import { makePuddlesReflect, PUDDLE_TILE, puddleTextures, Rain } from './weather';
import { SoundScape } from './SoundScape';
import { Popups } from './toys';
import { StatsOverlay, StatsProbe } from './Stats';
import { BudgetLight, LightBudget } from './lights';
import { REFLECT_LAYER, ReflectorMaterial } from './reflector';
import { Ladder } from './Ladder';

/**
 * The 3D city (docs/DESIGN.md §2–§4): procedural buildings, neon signs, one
 * continuous camera that swoops from an isometric-style overview down to
 * street level, a dusk→late-night sky driven by scrolling main street, and
 * scroll-driven walks through building interiors.
 */

interface Props {
  layout: CityLayout;
  japanese: JapaneseBuildingData;
  mushrooms: MushroomData;
  route: string;
  quality: Quality;
  /** Cinematic pass (default on; ?fx=0 turns it off, src/lib/fx.ts). */
  fx: boolean;
  /** Show the ?stats overlay. */
  stats: boolean;
  /** The visitor took the slow-device offer of the 2D map. */
  onChooseMap: () => void;
}

const DUSK = new THREE.Color('#3a1f4d');
const NIGHT = new THREE.Color('#05040b');
/** With fx, the haze is a lifted dusky grey (a touch of the sky's violet), so neon glows through it and towers melt into the sky without tinting every wall purple. */
const HAZE = new THREE.Color('#272128');
const OVERVIEW_OFFSET = new THREE.Vector3(70, 70, 70);
/**
 * Where the moonlight comes from. Not the painted moon's direction (that sits
 * low down main street): high and from the overview's side, so roofs take
 * the lit band, the faces the overview sees the mid band, and walls across
 * the street from each other differ, like a painted background.
 */
const MOONLIGHT = new THREE.Vector3(0.35, 1, 0.55).normalize().multiplyScalar(100);
/** World direction that points screen-right from the overview camera. */
const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();

/** Interiors with a scroll path, by route. */
const INTERIORS: Record<string, { blockId: string; rail: RailDef }> = {
  'interests/japanese': { blockId: 'interest-japanese', rail: { keys: JAPANESE_PATH, sections: JAPANESE_SECTIONS, stops: JAPANESE_STOPS } },
  'interests/mushrooms': { blockId: 'interest-mushrooms', rail: { keys: KINOKO_PATH, sections: KINOKO_SECTIONS, stops: KINOKO_STOPS } },
};

export default function CityScene({ layout, japanese, mushrooms, route, quality, fx, stats, onChooseMap }: Props) {
  // The quality ladder's current rung (docs/PERFORMANCE.md).
  const [rung, setRung] = useState<Rung>(quality.start);
  const q = SETTINGS[rung];
  // A new choice from the detail picker restarts the ladder from its rung.
  useEffect(() => setRung(quality.start), [quality]);
  // Tell the detail picker where the city is drawing now.
  useEffect(() => {
    window.__cityRung = rung;
    window.dispatchEvent(new Event(RUNG_EVENT));
  }, [rung]);
  // Full density: all the background buildings, street dressing and rain.
  const high = q.density === 'full';
  const count = high ? 220 : 110;
  // Slow even on the bottom rung: offer the 2D map.
  const [slow, setSlow] = useState(false);
  // Must run before any material compiles (they patch shared shader chunks):
  // the height fog and the cel shading (toon.ts).
  useMemo(() => {
    if (!fx) return;
    patchHeightFog();
    patchToon();
  }, [fx]);
  const fxState = useMemo(() => ({ on: fx, high: q.dof }), [fx, q.dof]);
  // What the camera looks at (the rain follows it).
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const skyTime = useMemo<SkyTime>(() => ({ night: 0.75 }), []);
  const path = route.split('#')[0];
  const inside = !!INTERIORS[path];
  const dpr = Math.min(q.dpr, window.devicePixelRatio || 1);
  // Labels portal into a stable element: drei's <Html> otherwise re-creates its
  // React root when the event system connects after mount.
  const labelLayer = useRef<HTMLDivElement>(null!);
  const overview = !route.split('#')[0];
  // Street-level models load the first time the camera comes down, then stay.
  const [detail, setDetail] = useState(!overview);
  useEffect(() => {
    if (!overview) setDetail(true);
  }, [overview]);
  // Hidden until the first frames have rendered (shaders compiled, textures
  // uploaded), then faded in over the sky backdrop instead of flashing black.
  const [ready, setReady] = useState(false);
  // No frames until the first models are in and shaders have compiled in the
  // background (Warmup), so the page never freezes on a first-frame compile.
  const [warm, setWarm] = useState(false);
  const onReady = () => {
    setReady(true);
    // The intro (Intro.astro) waits for this before it lifts.
    window.__cityReady = true;
    window.dispatchEvent(new Event(READY_EVENT));
    // Rendered fine: re-arm the one-time stale-deploy reload (Base.astro).
    try {
      sessionStorage.removeItem('city-reloaded');
    } catch {}
  };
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
        frameloop={warm ? 'always' : 'never'}
        dpr={dpr}
        // MSAA happens in the effect composer (per rung); a multisampled canvas would be wasted.
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [60, 60, 60], fov: 22, near: 0.05, far: 500 }}
        aria-hidden="true"
      >
        <FxContext.Provider value={fxState}>
        <StatsProbe rung={quality.pinned ? `${rung} (pinned)` : rung} />
        <Ladder key={`${quality.start}-${quality.pinned}-${quality.ceiling}`} rung={rung} setRung={setRung} pinned={!!quality.pinned} ceiling={quality.ceiling} gpu={quality.gpu} onSlow={() => setSlow(true)} />
        <color attach="background" args={[NIGHT.getHex()]} />
        {fx ? (
          <fogExp2 attach="fog" args={[HAZE.getHex(), 0.0075]} />
        ) : (
          <fog attach="fog" args={[NIGHT.getHex(), 40, 160]} />
        )}
        <LightBudget count={q.lights}>
        {fx ? (
          // Style A (docs/DESIGN.md §12a): a warm cream fill, a slate sky fill over
          // a warm ground bounce, and a soft moon for the cel bands to fall off
          // from. Amber comes from the lamps and windows; violet from the sky
          // and the neon. The moon casts no shadow (that
          // pass was ~400 draw calls in the samples). No environment map: the
          // toon shading doesn't reflect it.
          <>
            <ambientLight intensity={0.45} color="#f0dcc8" />
            <hemisphereLight args={['#8e94bc', '#3a2e2c', 1.15]} />
            <directionalLight
              position={MOONLIGHT.toArray()}
              intensity={1.2}
              color="#c8ccf0"
              ref={(l) => l?.layers.enable(REFLECT_LAYER)}
            />
          </>
        ) : (
          <>
            <ambientLight intensity={0.15} />
            <hemisphereLight args={['#6b4cff', '#0a0614', 0.35]} />
          </>
        )}
        {layout.districts.map((d) => (
          <BudgetLight key={d.slug} position={[d.x, 10, d.z]} color={d.neon} intensity={60} distance={30} />
        ))}

        <Ground reflection={q.reflection} resolution={q.reflectionRes} paused={inside} layout={layout} wet={fx} />
        {fx && q.rain && <Rain target={lookTarget} inside={inside} high={high} />}
        <DenseCity layout={layout} count={count} high={high} />
        <BuildingKit layout={layout} count={count} high={high} lod={q.lod} />
        <Street layout={layout} count={count} high={high} detail={detail} wet={fx} />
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
                inside={path === 'interests/japanese'}
              />
            );
          }
          if (b.id === 'interest-mushrooms') {
            return (
              <KinokoBuilding
                key={b.id}
                block={b}
                data={mushrooms}
                showLabel={overview}
                labelLayer={labelLayer}
                near={route.startsWith('interests/mushrooms') || route.startsWith('districts/market')}
                inside={path === 'interests/mushrooms'}
              />
            );
          }
          if (b.kind === 'stall') return null; // drawn by NightMarket
          return <HeroBlock key={b.id} block={b} showLabel={overview} labelLayer={labelLayer} />;
        })}
        <NightMarket layout={layout} sign={japanese.sign} detail={detail} />

        <CameraRig layout={layout} route={route} look={lookTarget} fx={fx} skyTime={skyTime} />
        {fx && <Sky time={skyTime} />}
        <Warmup onDone={() => setWarm(true)} />
        <ReadySignal onReady={onReady} />
        <SoundScape layout={layout} wet={fx} />
        <Popups />
        </LightBudget>

        {/* Effects that aren't enabled render as empty fragments (the composer needs elements). */}
        <EffectComposer multisampling={q.msaa}>
          {/* Style A: ink lines from depth, bloom, a violet-to-peach grade, neutral
              tone mapping (bright colours), a light vignette and fine grain. Ink
              keeps its width on high-DPI screens; every rung keeps all of it. */}
          {fx ? <Ink thickness={Math.min(3, 1.5 * dpr)} strength={0.9} fade={overview ? [90, 220] : [16, 50]} /> : <></>}
          <Bloom mipmapBlur intensity={fx ? 1.25 : 1.3} luminanceThreshold={fx ? 0.72 : 0.55} radius={fx ? 0.75 : 0.85} />
          {fx ? <AnimeGrade exposure={1.3} saturation={1.2} /> : <></>}
          {fx ? <ToneMapping mode={ToneMappingMode.NEUTRAL} /> : <></>}
          {fx ? <Vignette offset={0.4} darkness={0.35} /> : <></>}
          {fx ? <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.22} /> : <></>}
        </EffectComposer>
        </FxContext.Provider>
      </Canvas>
      <div ref={labelLayer} className="city-labels" />
      {stats && <StatsOverlay />}
      {slow && <SlowOffer onMap={onChooseMap} onKeep={() => setSlow(false)} />}
    </div>
  );
}

/** Shown when even the bottom rung can't keep up: one tap to the 2D map. */
function SlowOffer({ onMap, onKeep }: { onMap: () => void; onKeep: () => void }) {
  // Portalled to <body>: the stage sits under the page content.
  return createPortal(
    <div className="slow-offer" role="status">
      <span>The city is running slowly on this device.</span>
      <button type="button" onClick={onMap}>
        Switch to the 2D map
      </button>
      <button type="button" className="quiet" onClick={onKeep}>
        Keep 3D
      </button>
    </div>,
    document.body,
  );
}

/**
 * Before the first frame: waits for the first models (up to a few seconds),
 * then compiles every material's shaders with compileAsync, which uses the
 * browser's parallel shader compile where it has one instead of blocking the
 * page. The light count is fixed (lights.tsx) and prewarm compiles for the
 * effect composer's buffer (warm.tsx), so these are the shaders the frames
 * will use.
 */
function Warmup({ onDone }: { onDone: () => void }) {
  const gl = useThree((s) => s.gl);
  // Dev only: the renderer, for checking shader and texture counts from the console.
  if (import.meta.env.DEV) (window as unknown as { __cityGl: THREE.WebGLRenderer }).__cityGl = gl;
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };
    const start = performance.now();
    let quiet = 0;
    const wait = setInterval(() => {
      quiet = useProgress.getState().active ? 0 : quiet + 1;
      const waited = performance.now() - start;
      if ((quiet >= 3 && waited > 400) || waited > 6000) {
        clearInterval(wait);
        void prewarm(gl, scene, camera, scene).then(finish);
      }
    }, 100);
    return () => {
      clearInterval(wait);
      done = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

/** How far the view may tilt up or down, in radians (~74°). */
const PITCH_LIMIT = 1.3;
/** Drag sensitivity: a screen-height drag turns this many field-of-views. */
const LOOK_GAIN = 1.3;

function CameraRig({
  layout,
  route,
  look: lookTarget,
  fx,
  skyTime,
}: {
  layout: CityLayout;
  route: string;
  look: THREE.Vector3;
  fx: boolean;
  /** Shared with the sky: 0 = dusk, 1 = late night. */
  skyTime: SkyTime;
}) {
  const { camera, scene, size, gl } = useThree();
  // Where the path looks, eased; the drag-look offsets turn the view away from it.
  const baseLook = useMemo(() => new THREE.Vector3(), []);
  const haze = useMemo(() => new THREE.Color(), []);
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalLook = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const sky = useMemo(() => new THREE.Color(), []);
  // While the intro is up the camera drifts in a slow orbit, high and far;
  // when it lifts, a slower glide down to the overview.
  const intro = useRef({ holding: false, glideUntil: 0 });
  const look = useMemo<Look>(() => ({ yaw: 0, pitch: 0, dragging: false }), []);
  // What the drag-look may do this frame, and the last goal to tell if the camera is moving.
  const nav = useRef({ allowed: 'none' as LookAllowed, recentring: false, lastGoal: new THREE.Vector3(), scrolledAt: 0, measuredAt: 0 });

  const path = route.split('#')[0];
  const railDef = useMemo<RailDef | null>(
    () => INTERIORS[path]?.rail ?? (path === 'resume' ? mainStreetRail(layout) : null),
    [path, layout],
  );
  // The scroll rail for this route and the camera's eased progress along it.
  const rail = useRef<{ r: ScrollRail; t: number } | null>(null);
  useEffect(() => {
    if (!railDef) return;
    const r = new ScrollRail(railDef);
    r.measure();
    // A deep link (resume#job) was scrolled to before the rail set its scroll
    // padding: line it up again, so it lands exactly on its stop.
    const hashed = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    hashed?.scrollIntoView({ block: 'start', behavior: 'instant' });
    rail.current = { r, t: r.target(window.scrollY) };
    const stops = attachStops(r);
    // Dev only: the rail, for checking stops from the console and tools.
    if (import.meta.env.DEV) (window as unknown as { __cityRail?: ScrollRail }).__cityRail = r;
    const onResize = () => (r.dirty = true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      stops();
      r.detach();
      rail.current = null;
    };
  }, [railDef]);

  useEffect(() => {
    // Dev only: the look state, for checking drags from tools.
    if (import.meta.env.DEV) (window as unknown as { __cityLook?: Look }).__cityLook = look;
    const onScroll = () => (nav.current.scrolledAt = performance.now());
    window.addEventListener('scroll', onScroll, { passive: true });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const detach = attachDragLook({
      el: gl.domElement,
      look,
      allowed: () => nav.current.allowed,
      // Scaled to the screen's short side, so a phone turns as far per swipe as a desktop per drag.
      rate: (touch) => (((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180 / Math.max(1, Math.min(window.innerWidth, window.innerHeight))) * LOOK_GAIN * (touch ? 1.4 : 1),
      onFlick: (d) => {
        const behavior = reduced.matches ? 'auto' : 'smooth';
        const next = rail.current?.r.next(window.scrollY, d);
        if (next != null) window.scrollTo({ top: next, behavior });
        else if (!rail.current) window.scrollBy({ top: d * window.innerHeight * 0.7, behavior });
      },
    });
    return () => {
      window.removeEventListener('scroll', onScroll);
      detach();
      delete document.documentElement.dataset.lookTouch;
    };
  }, [gl, camera, look]);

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
    baseLook.copy(center);
  }, [center, baseLook]);

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    const cam = camera as THREE.PerspectiveCamera;
    let fov = 22;
    let night = 0.75;
    // Rails track their path tightly; long flights between places ease in.
    let rate = 2.2;
    // Street level and indoors can be looked around; the overview and intro can't.
    let lookable = true;
    let stopped = true;

    const interior = INTERIORS[path];
    const interiorBlock = interior && layout.blocks.find((b) => b.id === interior.blockId);
    const r = rail.current;

    if (r) {
      // Walk the path: scroll → progress (held at stops) → eased → keyframes.
      if (r.r.dirty || now - nav.current.measuredAt > 0.5) {
        nav.current.measuredAt = now;
        r.r.measure();
      }
      const y = window.scrollY;
      const target = r.r.target(y);
      // Arriving from elsewhere: go straight to the stop, not along the path.
      if (cam.position.distanceTo(nav.current.lastGoal) > 6) r.t = target;
      else {
        r.t += (target - r.t) * (1 - Math.exp(-dt * 3));
        if (Math.abs(target - r.t) < 1e-4) r.t = target;
      }
      fov = samplePath(r.r.def.keys, r.t, goalPos, goalLook);
      if (interiorBlock) {
        goalPos.x += interiorBlock.x;
        goalPos.z += interiorBlock.z;
        goalLook.x += interiorBlock.x;
        goalLook.z += interiorBlock.z;
        night = 0.9;
      } else {
        // Main street: progress = career = time of night.
        night = r.t;
      }
      // Close by, track the path closely so the camera doesn't cut through walls.
      if (cam.position.distanceTo(goalPos) < 6) rate = 6;
      stopped = r.t === target && r.r.stopAt(y) >= 0;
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
      } else if (introActive()) {
        const a = Math.PI / 4 + now * 0.035;
        goalLook.copy(center);
        goalPos.set(center.x + Math.cos(a) * 125, 95, center.z + Math.sin(a) * 125);
        fov = size.width / size.height < 1 ? 38 : 28;
        rate = 0.6;
        intro.current.holding = true;
        lookable = false;
      } else {
        // Isometric-style overview: far away with a narrow FOV. On wide screens,
        // slide the view along screen-right so the city sits left of the panel.
        const shift = size.width > 700 ? 14 : 0;
        goalLook.copy(center).addScaledVector(SCREEN_RIGHT, shift);
        goalPos.copy(goalLook).add(OVERVIEW_OFFSET);
        fov = size.width / size.height < 1 ? 34 : 26;
        lookable = false;
      }
    }

    if (intro.current.holding && !introActive()) {
      intro.current.holding = false;
      intro.current.glideUntil = now + 4;
    }
    if (now < intro.current.glideUntil) rate = Math.min(rate, 0.9);
    const k = 1 - Math.exp(-dt * rate);
    cam.position.lerp(goalPos, k);
    baseLook.lerp(goalLook, k);

    // Moving: the path is advancing, or the camera hasn't arrived yet.
    const moving = goalPos.distanceTo(nav.current.lastGoal) > Math.max(dt, 1e-3) * 0.05 || cam.position.distanceTo(goalPos) > 0.15;
    nav.current.lastGoal.copy(goalPos);
    stopped = stopped && !moving && performance.now() - nav.current.scrolledAt > 180;
    nav.current.allowed = !lookable ? 'none' : stopped ? 'all' : 'mouse';
    // A finger on the city looks around only while stopped (global.css).
    const html = document.documentElement;
    const touchLook = lookable && stopped;
    if (touchLook !== (html.dataset.lookTouch === '1')) {
      if (touchLook) html.dataset.lookTouch = '1';
      else delete html.dataset.lookTouch;
    }

    // On the move again, or nothing to look at: ease back to the way of
    // travel, all the way, unless the visitor grabs the view again.
    if (look.dragging) nav.current.recentring = false;
    else if (moving || !lookable) nav.current.recentring = true;
    if (nav.current.recentring) {
      const decay = Math.exp(-dt * 2.5);
      look.yaw = wrap(look.yaw) * decay;
      look.pitch *= decay;
      if (Math.abs(look.yaw) < 1e-3 && Math.abs(look.pitch) < 1e-3) {
        look.yaw = look.pitch = 0;
        nav.current.recentring = false;
      }
    }
    if (look.yaw !== 0 || look.pitch !== 0) {
      dir.subVectors(baseLook, cam.position);
      const dist = Math.max(1e-3, dir.length());
      const yaw0 = Math.atan2(dir.x, dir.z);
      const pitch0 = Math.asin(THREE.MathUtils.clamp(dir.y / dist, -1, 1));
      const pitch = THREE.MathUtils.clamp(pitch0 + look.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      // Past the limit, drags back respond at once.
      look.pitch = pitch - pitch0;
      const yaw = yaw0 + look.yaw;
      lookTarget.set(
        cam.position.x + dist * Math.cos(pitch) * Math.sin(yaw),
        cam.position.y + dist * Math.sin(pitch),
        cam.position.z + dist * Math.cos(pitch) * Math.cos(yaw),
      );
    } else {
      lookTarget.copy(baseLook);
    }
    cam.lookAt(lookTarget);
    cam.fov = THREE.MathUtils.lerp(cam.fov, fov, k);
    cam.updateProjectionMatrix();

    // The cursor says what a press will do: a hotspot (toys.tsx sets the
    // page's cursor), or grab to look around.
    const canvas = gl.domElement;
    const cursor = !lookable ? '' : look.dragging ? 'grabbing' : document.body.style.cursor === 'pointer' ? 'pointer' : 'grab';
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;

    skyTime.night += (night - skyTime.night) * k;
    sky.copy(DUSK).lerp(NIGHT, night);
    if (scene.background instanceof THREE.Color) scene.background.lerp(sky, k);
    if (scene.fog) {
      // With fx the haze stays a lifted dusky grey, so the sky glows through it.
      haze.copy(sky);
      if (fx) haze.lerp(HAZE, 0.85);
      scene.fog.color.lerp(haze, k);
    }
  });

  return null;
}

/* ---------------------------------------------------------------- ground */

const GROUND_SIZE = 400;

function Ground({
  reflection,
  resolution,
  paused,
  layout,
  wet,
}: {
  reflection: 'full' | 'neon' | 'off';
  resolution: number;
  /** Indoors: the street's reflection keeps its last frame. */
  paused: boolean;
  layout: CityLayout;
  wet: boolean;
}) {
  const { x0, x1 } = layout.mainStreet;
  const dashes = [];
  for (let x = x0; x < x1; x += 3) dashes.push(x);
  // UVs in puddle tiles: the reflector samples its roughness map with the raw
  // UVs (ignoring texture.repeat), so the tiling goes into the geometry.
  // Holes where stairs go below ground (Kinoko-dō's stairwell to its farm),
  // so the street doesn't cover them. The shape lies in x/y before the plane
  // is laid flat: world z = -y.
  const geometry = useMemo(() => {
    const half = GROUND_SIZE / 2;
    const shape = new THREE.Shape([
      new THREE.Vector2(-half, -half),
      new THREE.Vector2(half, -half),
      new THREE.Vector2(half, half),
      new THREE.Vector2(-half, half),
    ]);
    const kinoko = layout.blocks.find((b) => b.id === 'interest-mushrooms');
    if (kinoko) {
      const [x0, x1] = KINOKO_STAIRWELL.x.map((x) => x + kinoko.x);
      const [z0, z1] = KINOKO_STAIRWELL.z.map((z) => z + kinoko.z);
      shape.holes.push(
        new THREE.Path([new THREE.Vector2(x0, -z1), new THREE.Vector2(x0, -z0), new THREE.Vector2(x1, -z0), new THREE.Vector2(x1, -z1)]),
      );
    }
    const g = new THREE.ShapeGeometry(shape);
    // UVs in puddle tiles, as a plain plane's would be.
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + half) / PUDDLE_TILE, (pos.getY(i) + half) / PUDDLE_TILE);
    return g;
  }, [layout]);
  const puddles = useMemo(() => (wet ? puddleTextures() : null), [wet]);
  const reflector = useRef<THREE.Material>(null);
  // Before the first compile: puddles add their reflection as light.
  useLayoutEffect(() => {
    if (wet && reflector.current) makePuddlesReflect(reflector.current, 0.7);
  }, [wet, reflection]);
  return (
    <group>
      <Static>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.01} geometry={geometry}>
          {reflection !== 'off' ? (
            <ReflectorMaterial
              key={wet ? 'wet' : 'dry'}
              mode={reflection}
            paused={paused}
              ref={reflector as React.Ref<any>}
              mirror={0.6}
              blur={[300, 80]}
              resolution={resolution}
              mixBlur={1}
              mixStrength={wet ? 2.2 : 1.6}
              roughness={0.9}
              depthScale={1}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color={wet ? '#18151f' : '#0b0914'}
              metalness={0.6}
              map={puddles?.color}
              roughnessMap={puddles?.roughness}
            />
          ) : (
            <meshStandardMaterial
              key={wet ? 'wet' : 'dry'}
              color={wet ? '#18151f' : '#0b0914'}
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
            <meshStandardMaterial color="#17151c" roughness={0.35} transparent opacity={0.5} depthWrite={false} />
          ) : (
            <meshStandardMaterial color="#17151c" roughness={0.5} />
          )}
        </mesh>
        {dashes.map((x) => (
          <mesh key={x} rotation-x={-Math.PI / 2} position={[x + 0.75, 0.01, 0]}>
            <planeGeometry args={[1.5, 0.08]} />
            <meshBasicMaterial color="#ffc857" toneMapped={false} />
          </mesh>
        ))}
      </Static>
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
    // The phone booth (tools/blender/props/kit/phone_booth.py), door toward
    // the camera walking main street; its glass is added here, clear.
    return (
      <group position={[b.x, 0, b.z]}>
        <group rotation-y={-Math.PI / 2}>
          <Prop src="kit/phone_booth.glb" />
          <BoothGlass />
        </group>
        <Label block={b} y={b.h + 1} visible={showLabel} portal={labelLayer} />
      </group>
    );
  }

  return (
    <group position={[b.x, 0, b.z]}>
      <Static>
        <mesh position-y={b.h / 2}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial
            onBeforeCompile={grimeShader}
            customProgramCacheKey={grimeKey}
            color="#19171d"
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
      </Static>
    </group>
  );
}

const grimeKey = () => 'hero-grime';

/** Clear glass for the phone booth's four walls (baked glass would be opaque). */
function BoothGlass() {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#b8d4e8',
        roughness: 0.05,
        metalness: 0.2,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const panes: { p: [number, number, number]; ry: number }[] = [
    { p: [0, 1.2, 0.5], ry: 0 },
    { p: [0, 1.2, -0.5], ry: 0 },
    { p: [0.5, 1.2, 0], ry: Math.PI / 2 },
    { p: [-0.5, 1.2, 0], ry: Math.PI / 2 },
  ];
  return (
    <>
      {panes.map((g, i) => (
        <mesh key={i} position={g.p} rotation-y={g.ry} material={mat}>
          <planeGeometry args={[0.94, 2.2]} />
        </mesh>
      ))}
    </>
  );
}

/** With fx: the storefront sign's light spilling onto the pavement. */
function SignSpill({ color, width, depth }: { color: string; width: number; depth: number }) {
  const { on } = useContext(FxContext);
  if (!on) return null;
  return <LightPool position={[0, 0.02, depth / 2 + 1.2]} size={2.4} scale={[width * 0.6, 1.1]} color={color} opacity={0.55} />;
}
