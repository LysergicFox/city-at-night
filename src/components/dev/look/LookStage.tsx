import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { FxContext, Grade, NeonEnvironment } from '../../city/fx';
import { LookSet } from './LookSet';
import { LookSky } from './LookSky';
import { ChibiYuzu, SpriteYuzu } from './LookCast';
import { GradientGrade, Ink, Kuwahara, toToon, toonRamp, type Look } from './lookFx';

/**
 * Dev-only look samples (src/pages/dev/look/[view].astro): one street, three
 * render pipelines. The set, characters and lights are the same in each; only
 * materials, shadows and post effects change.
 *
 *  anime      toon materials, hard moon shadows, ink lines from depth, bloom,
 *             neutral tone mapping (keeps saturation), heavy grain
 *  current    the site's own ultra rung: standard materials, no shadow maps,
 *             N8AO, bloom, split-tone grade, AgX, chromatic aberration, grain
 *  painterly  standard materials, soft blurred moon shadows, AO, Kuwahara
 *             brush filter, wide bloom, gradient-map grade with paper tooth
 */

declare global {
  interface Window {
    __lookReady?: boolean;
    __lookStats?: { calls: number; triangles: number; programs: number; frameMs: number; textures: number; geometries: number };
    /** Renders frames back to back, waiting for the GPU after each: ms per frame (CPU + GPU). */
    __lookBench?: (frames?: number) => number;
  }
}

const SHOTS = {
  wide: { pos: [1.0, 2.4, 12.5], target: [-0.3, 4.4, 0], fov: 52 },
  cast: { pos: [0.15, 1.12, 5.0], target: [0, 0.74, 1.9], fov: 36 },
} as const;

function Shot({ shot }: { shot: keyof typeof SHOTS }) {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const s = SHOTS[shot];
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(...(s.pos as [number, number, number]));
    cam.fov = s.fov;
    cam.lookAt(...(s.target as [number, number, number]));
    cam.updateProjectionMatrix();
  }, [camera, shot]);
  return null;
}

/**
 * Applies the look to everything in the scene, including models that stream
 * in later: toon materials for anime, shadow casting where shadows are on.
 */
function Stylize({ look, shadows }: { look: Look; shadows: boolean }) {
  const { scene } = useThree();
  const ramp = useMemo(() => toonRamp(), []);
  const cache = useMemo(() => new Map<THREE.Material, THREE.Material>(), []);
  const frame = useRef(0);
  useFrame(() => {
    if (frame.current++ % 20) return;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.styled) return;
      mesh.userData.styled = true;
      if (look === 'anime') {
        const swap = (m: THREE.Material) => {
          let t = cache.get(m);
          if (!t) cache.set(m, (t = toToon(m, ramp)));
          return t;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
      }
      if (shadows) {
        const lit = !(mesh.material as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial;
        const ground = mesh.geometry.type === 'BoxGeometry' && (mesh.geometry as THREE.BoxGeometry).parameters?.width > 40;
        mesh.castShadow = lit && !mesh.userData.noInk && !ground;
        mesh.receiveShadow = lit;
      }
    });
  });
  return null;
}

/**
 * Counts draw calls across every render of a frame (scene, shadows and post
 * passes) and times the frame on the GPU with timer queries, where the
 * browser allows them (EXT_disjoint_timer_query_webgl2).
 */
function Probe() {
  const { gl } = useThree();
  const n = useRef(0);
  const gpu = useRef<number[]>([]);
  const timer = useMemo(() => {
    const ctx = gl.getContext() as WebGL2RenderingContext;
    const ext = ctx.getExtension("EXT_disjoint_timer_query_webgl2");
    return ext ? { ctx, ext, pending: [] as WebGLQuery[], open: null as WebGLQuery | null } : null;
  }, [gl]);
  const advance = useThree((st) => st.advance);
  useEffect(() => {
    gl.info.autoReset = false;
    window.__lookBench = (frames = 40) => {
      const ctx = gl.getContext();
      const px = new Uint8Array(4);
      const sync = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
      advance(performance.now());
      sync();
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) {
        advance(performance.now());
        sync();
      }
      return Math.round(((performance.now() - t0) / frames) * 100) / 100;
    };
  }, [gl, advance]);
  useFrame(() => {
    if (timer) {
      const { ctx, ext } = timer;
      while (timer.pending.length && ctx.getQueryParameter(timer.pending[0], ctx.QUERY_RESULT_AVAILABLE)) {
        const q = timer.pending.shift()!;
        if (!ctx.getParameter(ext.GPU_DISJOINT_EXT)) gpu.current.push(ctx.getQueryParameter(q, ctx.QUERY_RESULT) / 1e6);
        ctx.deleteQuery(q);
        if (gpu.current.length > 120) gpu.current.shift();
      }
      timer.open = ctx.createQuery();
      ctx.beginQuery(ext.TIME_ELAPSED_EXT, timer.open!);
    }
    if (n.current++ > 90) {
      const sorted = [...gpu.current].sort((a, b) => a - b);
      window.__lookStats = {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        programs: gl.info.programs?.length ?? 0,
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
        frameMs: sorted.length ? Math.round(sorted[Math.floor(sorted.length / 2)] * 100) / 100 : -1,
      };
    }
    if (n.current > 150) window.__lookReady = true;
    gl.info.reset();
  }, -1);
  // After the composer has drawn (it renders at priority 1).
  useFrame(() => {
    if (timer?.open) {
      timer.ctx.endQuery(timer.ext.TIME_ELAPSED_EXT);
      timer.pending.push(timer.open);
      timer.open = null;
    }
  }, 2);
  return null;
}

function Lights({ look }: { look: Look }) {
  const moon = useRef<THREE.DirectionalLight>(null);
  const soft = look === 'painterly';
  useLayoutEffect(() => {
    const l = moon.current;
    if (!l) return;
    l.target.position.set(0, 0, 0);
    l.target.updateMatrixWorld();
    const c = l.shadow.camera;
    c.left = -16;
    c.right = 16;
    c.top = 14;
    c.bottom = -6;
    c.near = 1;
    c.far = 60;
    c.updateProjectionMatrix();
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.03;
    if (soft) {
      l.shadow.radius = 10;
      l.shadow.blurSamples = 16;
    }
  }, [soft]);
  const fill = look === 'current' ? 1 : look === 'anime' ? 1.25 : 1.2;
  const points: { p: [number, number, number]; c: string; i: number; d: number }[] = [
    { p: [0.2, 2.3, 2.9], c: '#ffb36b', i: 7, d: 7 }, // tea house front, from the pavement
    { p: [0, 2.6, 1.5], c: '#ff6a3d', i: 5, d: 6 }, // red lanterns
    { p: [0, 4.9, 0.7], c: '#ffc78a', i: 4, d: 5 }, // balcony
    { p: [4.4, 1.2, 2.4], c: '#ff7ab8', i: 7, d: 7 }, // tree uplight
    { p: [-5.6, 4.2, 1.6], c: '#ffb06b', i: 5, d: 6 }, // stairs
    { p: [-4.1, 7.0, 2.2], c: '#ff3ea5', i: 6, d: 6 }, // stacked signs
    { p: [5.8, 1.6, 1.3], c: '#ffd08a', i: 6, d: 6 }, // shop
    { p: [2.0, 5.2, 5.0], c: '#ffa060', i: 5, d: 8 }, // lantern string
    { p: [-0.5, 3.2, 6.5], c: '#ffd2b0', i: 5, d: 9 }, // a lamp across the street, lighting the fronts
  ];
  return (
    <>
      <ambientLight intensity={0.12 * fill} />
      <hemisphereLight args={['#c08cff', '#2a1430', 0.55 * fill]} />
      <directionalLight ref={moon} position={[9, 14, 10]} intensity={look === 'current' ? 0.7 : 1.1} color="#c9b8ff" castShadow={look !== 'current'} />
      {points.map((l, i) => (
        <pointLight key={i} position={l.p} color={l.c} intensity={l.i} distance={l.d} decay={1.6} />
      ))}
    </>
  );
}

function Post({ look }: { look: Look }) {
  if (look === 'anime')
    return (
      <EffectComposer multisampling={4}>
        <Ink />
        <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.72} radius={0.75} />
        <GradientGrade amount={0.12} saturation={1.3} exposure={1.35} low="#2a1a6e" mid="#d0408f" high="#ffe0b8" />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.4} darkness={0.35} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.22} />
      </EffectComposer>
    );
  if (look === 'painterly')
    return (
      <EffectComposer multisampling={4}>
        <N8AO aoRadius={1.6} distanceFalloff={1} intensity={1.8} quality="medium" color="#1a0a2a" />
        <Kuwahara radius={5} />
        <Bloom mipmapBlur intensity={1.4} luminanceThreshold={0.62} radius={0.9} />
        <GradientGrade amount={0.3} saturation={1.3} exposure={1.0} paper={0.12} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.32} darkness={0.5} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.14} />
      </EffectComposer>
    );
  // The site's own chain (CityScene.tsx, top rung, minus depth of field).
  return (
    <EffectComposer multisampling={4}>
      <N8AO aoRadius={1.2} distanceFalloff={1} intensity={2.2} quality="medium" color="#06030c" />
      <Bloom mipmapBlur intensity={1.6} luminanceThreshold={0.6} />
      <Grade />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <ChromaticAberration offset={[0.0007, 0.0007]} radialModulation modulationOffset={0.35} />
      <Vignette offset={0.28} darkness={0.62} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.35} />
    </EffectComposer>
  );
}

export default function LookStage({ look }: { look: Look }) {
  const params = new URLSearchParams(location.search);
  const shot = (params.get('shot') === 'cast' ? 'cast' : 'wide') as keyof typeof SHOTS;
  const shadows = look !== 'current';
  return (
    <Canvas
      dpr={1}
      shadows={look === 'painterly' ? 'variance' : look === 'anime' ? 'basic' : false}
      gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      camera={{ position: [0, 2, 12], fov: 50, near: 0.1, far: 500 }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <FxContext.Provider value={{ on: true, high: true }}>
        <Shot shot={shot} />
        <color attach="background" args={['#1a0e2e']} />
        <fogExp2 attach="fog" args={[look === 'anime' ? '#6a3a8a' : '#4a2a6a', look === 'painterly' ? 0.017 : 0.024]} />
        {look !== 'anime' && <NeonEnvironment intensity={0.5} />}
        <Lights look={look} />
        <Suspense fallback={null}>
          <LookSet />
          <SpriteYuzu position={[-0.75, 0.14, 1.95]} />
          <ChibiYuzu position={[0.75, 0.14, 1.95]} />
          <Probe />
        </Suspense>
        <LookSky look={look} />
        <Stylize look={look} shadows={shadows} />
        <Post look={look} />
      </FxContext.Provider>
    </Canvas>
  );
}
