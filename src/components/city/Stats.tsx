import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Frame counters for the `?stats` overlay and `npm run perf`
 * (docs/PERFORMANCE.md). The probe always runs (it's a few additions a frame)
 * and publishes `window.__cityStats()`; the overlay only shows with `?stats`.
 */
export interface FrameStats {
  fps: number;
  /** Mean frame time over the last half second (ms). */
  ms: number;
  /** Draw calls in the last whole frame: every pass (scene, reflection, effects). */
  calls: number;
  triangles: number;
  /** Point/spot lights in the scene graph (each one costs every lit pixel). */
  lights: number;
  programs: number;
  textures: number;
  geometries: number;
  rung: string;
  dpr: number;
  /** Canvas size in device pixels. */
  width: number;
  height: number;
}

declare global {
  interface Window {
    __cityStats?: () => FrameStats;
  }
}

export const frameStats: FrameStats = {
  fps: 0,
  ms: 0,
  calls: 0,
  triangles: 0,
  lights: 0,
  programs: 0,
  textures: 0,
  geometries: 0,
  rung: '',
  dpr: 1,
  width: 0,
  height: 0,
};

/** Inside the Canvas: counts each whole frame (three's own counters reset per render call). */
export function StatsProbe({ rung }: { rung: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const acc = useRef({ frames: 0, time: 0, lightsTimer: 0 });
  useEffect(() => {
    gl.info.autoReset = false;
    window.__cityStats = () => ({ ...frameStats });
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);
  useEffect(() => {
    frameStats.rung = rung;
  }, [rung]);
  // Runs first each frame: what's in gl.info now is the whole previous frame.
  useFrame((_, dt) => {
    frameStats.calls = gl.info.render.calls;
    frameStats.triangles = gl.info.render.triangles;
    gl.info.reset();
    const a = acc.current;
    a.frames++;
    a.time += dt;
    a.lightsTimer -= dt;
    if (a.time >= 0.5) {
      frameStats.fps = a.frames / a.time;
      frameStats.ms = (a.time / a.frames) * 1000;
      a.frames = 0;
      a.time = 0;
      frameStats.programs = gl.info.programs?.length ?? 0;
      frameStats.textures = gl.info.memory.textures;
      frameStats.geometries = gl.info.memory.geometries;
      frameStats.dpr = gl.getPixelRatio();
      frameStats.width = gl.domElement.width;
      frameStats.height = gl.domElement.height;
    }
    if (a.lightsTimer <= 0) {
      a.lightsTimer = 1;
      let n = 0;
      scene.traverse((o) => {
        if ((o as THREE.PointLight).isPointLight || (o as THREE.SpotLight).isSpotLight) n++;
      });
      frameStats.lights = n;
    }
  }, -1000);
  return null;
}

const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

/** Outside the Canvas: the `?stats` overlay. */
export function StatsOverlay() {
  const [s, setS] = useState<FrameStats>(frameStats);
  useEffect(() => {
    const id = setInterval(() => setS({ ...frameStats }), 500);
    return () => clearInterval(id);
  }, []);
  const rows: [string, string][] = [
    ['fps', `${s.fps.toFixed(0)}  (${s.ms.toFixed(1)} ms)`],
    ['rung', s.rung],
    ['canvas', `${s.width}×${s.height} @${s.dpr}`],
    ['draws', fmt(s.calls)],
    ['tris', fmt(s.triangles)],
    ['lights', String(s.lights)],
    ['programs', String(s.programs)],
    ['tex / geo', `${s.textures} / ${s.geometries}`],
  ];
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: 8,
        bottom: 8,
        zIndex: 60,
        padding: '6px 9px',
        font: '11px/1.45 ui-monospace, Consolas, monospace',
        color: '#d8f8ff',
        background: '#05040bd9',
        border: '1px solid #46e8ff55',
        borderRadius: 6,
        pointerEvents: 'none',
        whiteSpace: 'pre',
      }}
    >
      {rows.map(([k, v]) => `${k.padEnd(10)}${v}`).join('\n')}
    </div>
  );
}
