import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { url } from '../../lib/url';
import { RUNG_EVENT, type Rung } from '../../lib/quality';
import { mulberry32 } from './textures';

/**
 * Cozy set dressing (docs/DESIGN.md §12a): cherry trees and falling petals,
 * ivy and potted plants, paper lanterns and strings of lights, and the
 * vertical clutter of a lived-in street (stairs, balconies, AC units, pipes,
 * stacked signs, rooftop decks, overhead cables).
 *
 * Models come from tools/blender/props/cozy (public/models/cozy), built in
 * flat, clean colours for the anime look. Every model is instanced: one
 * draw call per model part for all its copies. Petals, light strings and
 * cables are built here in code, also one draw call each.
 *
 * Coordinates: models face +z at ry = 0 (wall pieces have the wall behind
 * them, at -z), like the street props.
 */

export type V3 = [number, number, number];

/** One copy of a model: position, turn about Y, uniform scale, tint. */
export interface Place {
  p: V3;
  ry?: number;
  s?: number;
  /** Instance colour (lanterns: tints the glow). */
  tint?: string;
}

/* ================================================================ quality */

/**
 * How much cozy dressing to draw: `full` on desktops, `phone` on touch
 * screens and the lower rungs (fewer petals, plants and cables), `lean` on
 * the bottom rung.
 */
export type CozyLevel = 'full' | 'phone' | 'lean';

export function useCozyLevel(high: boolean): CozyLevel {
  const read = () => {
    if (typeof window === 'undefined') return 'full' as CozyLevel;
    const rung = window.__cityRung as Rung | undefined;
    if (!high || rung === 'minimal') return 'lean';
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarse || rung === 'lean') return 'phone';
    return 'full';
  };
  const [level, setLevel] = useState<CozyLevel>(read);
  useEffect(() => {
    const on = () => setLevel(read());
    on();
    window.addEventListener(RUNG_EVENT, on);
    return () => window.removeEventListener(RUNG_EVENT, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [high]);
  return level;
}

/** Keep every nth item (n = 1 keeps all). */
export function thin<T>(list: T[], keep: number): T[] {
  if (keep >= 1) return list;
  if (keep <= 0) return [];
  const out: T[] = [];
  let acc = 0;
  for (const it of list) {
    acc += keep;
    if (acc >= 1) {
      acc -= 1;
      out.push(it);
    }
  }
  return out;
}

/* ================================================================ instancing */

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

/** A glowing material (lantern paper) as an unlit one, so instance colour tints the glow. */
function asGlow(m: THREE.Material, gain: number): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  const map = s.emissiveMap ?? s.map;
  const out = new THREE.MeshBasicMaterial({ map, toneMapped: false, color: new THREE.Color(gain, gain, gain), side: s.side });
  out.name = s.name;
  return out;
}

/**
 * Every mesh of a cozy model, instanced at each placement. `glow` turns
 * glowing parts unlit (lanterns), so copies can be tinted.
 */
function InstancedModel({ src, at, glow }: { src: string; at: Place[]; glow?: number }) {
  const gltf = useGLTF(url(`models/cozy/${src}.glb`));
  const parts = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const out: { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4 }[] = [];
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = [mesh.material].flat() as THREE.Material[];
      if (mats.length === 1) {
        const m = mats[0];
        const glowing = glow !== undefined && ((m as THREE.MeshStandardMaterial).emissiveMap || (m as THREE.MeshStandardMaterial).emissiveIntensity > 0);
        out.push({ geometry: mesh.geometry, material: glowing ? asGlow(m, glow!) : m, local: mesh.matrixWorld.clone() });
      } else {
        // Multi-material: one instanced mesh per group.
        for (const g of mesh.geometry.groups) {
          // Shares the buffers; only the draw range differs.
          const sub = new THREE.BufferGeometry();
          for (const [name, attr] of Object.entries(mesh.geometry.attributes)) sub.setAttribute(name, attr);
          sub.setIndex(mesh.geometry.index);
          sub.setDrawRange(g.start, g.count);
          const m = mats[g.materialIndex ?? 0];
          out.push({ geometry: sub, material: glow !== undefined ? asGlow(m, glow) : m, local: mesh.matrixWorld.clone() });
        }
      }
    });
    return out;
  }, [gltf.scene, glow]);
  return (
    <>
      {parts.map((part, i) => (
        <InstancedPart key={i} {...part} at={at} />
      ))}
    </>
  );
}

function InstancedPart({ geometry, material, local, at }: { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4; at: Place[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const tinted = at.some((a) => a.tint);
    const c = new THREE.Color();
    at.forEach((a, i) => {
      tmpQ.setFromAxisAngle(Y, a.ry ?? 0);
      tmpS.setScalar(a.s ?? 1);
      tmpM.compose(tmpP.set(...a.p), tmpQ, tmpS).multiply(local);
      mesh.setMatrixAt(i, tmpM);
      if (tinted) mesh.setColorAt(i, c.set(a.tint ?? '#ffffff'));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [at, local]);
  if (!at.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, at.length]} frustumCulled />;
}

/** A cozy model at many places, loaded lazily (renders nothing until ready). */
export function Cozy({ src, at, glow }: { src: string; at: Place[]; glow?: number }) {
  if (!at.length) return null;
  return (
    <Suspense fallback={null}>
      <InstancedModel src={src} at={at} glow={glow} />
    </Suspense>
  );
}

/* ================================================================ petals */

export interface PetalSource {
  /** Centre of the canopy at ground level. */
  p: V3;
  /** Canopy radius and the height petals fall from. */
  r: number;
  h: number;
}

const PETAL_COLORS = ['#ffc2dc', '#ffe0ec', '#ff9cc8', '#ffd0e4'];

/**
 * Cherry petals drifting down from every tree, one draw call for all of
 * them. Each petal falls, sways and tumbles, and starts again at the top.
 */
export function Petals({ sources, perTree = 90 }: { sources: PetalSource[]; perTree?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = sources.length * perTree;
  const seeds = useMemo(() => {
    const rand = mulberry32(911);
    return sources.flatMap((src) =>
      Array.from({ length: perTree }, () => {
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(rand()) * src.r * 1.15;
        return {
          x: src.p[0] + Math.cos(a) * rr,
          z: src.p[2] + Math.sin(a) * rr,
          base: src.p[1],
          h: src.h,
          y: rand() * src.h,
          speed: 0.25 + rand() * 0.3,
          phase: rand() * Math.PI * 2,
          spin: 1 + rand() * 3,
          drift: 0.3 + rand() * 0.4,
        };
      }),
    );
  }, [sources, perTree]);
  const geometry = useMemo(() => {
    // A little five-sided petal, slightly cupped.
    const g = new THREE.CircleGeometry(0.06, 5);
    g.scale(1, 0.7, 1);
    return g;
  }, []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    const rand = mulberry32(5);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length)]));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count]);
  const obj = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    const step = Math.min(dt, 0.1);
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      s.y -= s.speed * step;
      if (s.y < 0.02) s.y += s.h;
      const fall = s.h - s.y;
      obj.position.set(s.x + Math.sin(t * 0.7 + s.phase) * 0.35 + fall * s.drift * 0.3, s.base + s.y, s.z + Math.cos(t * 0.5 + s.phase) * 0.25);
      obj.rotation.set(t * s.spin + s.phase, t * s.spin * 0.7, s.phase);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!count) return null;
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} userData={{ noInk: true, dynamic: true }}>
      <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

/* ================================================================ strings and cables */

export interface Span {
  a: V3;
  b: V3;
  /** Sag at the middle, in metres. */
  sag?: number;
}

/** Points along a sagging span (t from 0 to 1). */
export function sagAt(s: Span, t: number): V3 {
  const sag = s.sag ?? 0.04 * Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]) + 0.1;
  return [
    s.a[0] + (s.b[0] - s.a[0]) * t,
    s.a[1] + (s.b[1] - s.a[1]) * t - sag * 4 * t * (1 - t),
    s.a[2] + (s.b[2] - s.a[2]) * t,
  ];
}

/** Every span as one merged tube mesh (one draw call). */
export function Wires({ spans, radius = 0.012, color = '#241a30' }: { spans: Span[]; radius?: number; color?: string }) {
  const geometry = useMemo(() => {
    if (!spans.length) return null;
    const parts = spans.map((s) => {
      const pts = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...sagAt(s, i / 8)));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, radius, 4, false);
    });
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged;
  }, [spans, radius]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  );
}

const BULB_COLORS = ['#ffd27a', '#ffb860', '#ffe6a8'];

/**
 * Strings of warm bulbs across a street: the wire plus a bulb every
 * `every` metres, all strings in two draw calls.
 */
export function LightStrings({ spans, every = 0.55, glow = 2.2 }: { spans: Span[]; every?: number; glow?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bulbs = useMemo(() => {
    const out: V3[] = [];
    for (const s of spans) {
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
      const n = Math.max(2, Math.round(len / every));
      for (let i = 1; i < n; i++) {
        const p = sagAt(s, i / n);
        out.push([p[0], p[1] - 0.06, p[2]]);
      }
    }
    return out;
  }, [spans, every]);
  const geometry = useMemo(() => new THREE.SphereGeometry(0.045, 8, 6).scale(1, 1.25, 1), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    bulbs.forEach((p, i) => {
      tmpM.makeTranslation(p[0], p[1], p[2]);
      mesh.setMatrixAt(i, tmpM);
      mesh.setColorAt(i, c.set(BULB_COLORS[i % BULB_COLORS.length]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [bulbs]);
  return (
    <>
      <Wires spans={spans} radius={0.008} />
      {bulbs.length > 0 && (
        <instancedMesh ref={ref} args={[geometry, undefined, bulbs.length]} userData={{ noInk: true }}>
          <meshBasicMaterial color={new THREE.Color(glow, glow, glow)} toneMapped={false} />
        </instancedMesh>
      )}
    </>
  );
}

const LANTERN_TINTS = ['#ffffff', '#ffc48a', '#ffb0c0', '#ffe0a0', '#ffa070'];

/** Lantern placements along spans, hanging from the wire, alternating tints. */
export function lanternsAlong(spans: Span[], every: number, drop = 0.02, tints = LANTERN_TINTS): Place[] {
  const out: Place[] = [];
  let k = 0;
  for (const s of spans) {
    const len = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
    const n = Math.max(1, Math.round(len / every));
    const ry = Math.atan2(s.b[0] - s.a[0], s.b[2] - s.a[2]) + Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const p = sagAt(s, (i + 0.5) / n);
      out.push({ p: [p[0], p[1] - drop, p[2]], ry, tint: tints[k++ % tints.length] });
    }
  }
  return out;
}

/* ================================================================ style test patch */

/**
 * `?cozy=plain` or `?cozy=inked`: a small test patch (a cherry tree,
 * shop-door plants, chōchin and a lantern string) by the first main-street
 * storefront and in the night market, to compare the plain and inked prop
 * styles under the live render from the same camera spots. Without the
 * parameter nothing is drawn; the city-wide placement comes after the pick.
 */
export function cozyTestStyle(): 'plain' | 'inked' | null {
  if (typeof location === 'undefined') return null;
  const v = new URLSearchParams(location.search).get('cozy');
  return v === 'plain' || v === 'inked' ? v : null;
}

function TestPatch({ style, trees, plants, chochin, spans }: { style: 'plain' | 'inked'; trees: Place[]; plants: Place[]; chochin: Place[]; spans: Span[] }) {
  const ink = style === 'inked' ? '_inked' : '';
  const hung = useMemo(() => lanternsAlong(spans, 1.1, 0.02), [spans]);
  const reds = hung.filter((_, i) => i % 2 === 0).map((p) => ({ ...p, tint: undefined }));
  const rounds = hung.filter((_, i) => i % 2 === 1);
  return (
    <>
      <Cozy src={`blossom_tree${ink}`} at={trees} />
      <Cozy src={`potted_plant${ink}`} at={plants} />
      <Cozy src={`lantern_red${ink}`} at={[...chochin, ...reds]} />
      <Cozy src="lantern_round" at={rounds} glow={1} />
      <LightStrings spans={spans} />
      <Petals sources={trees.map((t) => ({ p: t.p, r: 1.6 * (t.s ?? 1), h: 3.8 * (t.s ?? 1) }))} perTree={60} />
      <CamProbe />
    </>
  );
}

/** Test patch by the first job's storefront (it stands at z = -4, facing +z). */
export function CozyTestStreet({ jobX, faceZ }: { jobX: number; faceZ: number }) {
  const style = cozyTestStyle();
  const patch = useMemo(() => {
    const z = faceZ + 0.25; // just off the facade
    return {
      trees: [{ p: [jobX + 3.3, 0, z + 0.2] as V3, s: 0.72, ry: 0.6 }],
      plants: [
        { p: [jobX - 1.15, 0, z] as V3, ry: 0.3 },
        { p: [jobX + 1.15, 0, z] as V3, ry: -0.4, s: 0.9 },
        { p: [jobX + 1.75, 0, z + 0.05] as V3, ry: 1.2, s: 0.75 },
      ],
      chochin: [
        { p: [jobX - 1.5, 2.75, z + 0.1] as V3 },
        { p: [jobX + 1.5, 2.75, z + 0.1] as V3, ry: 0.3 },
      ],
      spans: [{ a: [jobX - 2.5, 4.4, faceZ + 0.2] as V3, b: [jobX + 1.5, 4.4, -faceZ - 0.2] as V3, sag: 0.6 }],
    };
  }, [jobX, faceZ]);
  if (!style) return null;
  return <TestPatch style={style} {...patch} />;
}

/** Test patch on the night-market street (centre line `streetZ`, shopfronts on its -z side). */
export function CozyTestMarket({ x0, x1, streetZ }: { x0: number; x1: number; streetZ: number }) {
  const style = cozyTestStyle();
  const patch = useMemo(() => {
    const mid = (x0 + x1) / 2;
    const front = streetZ - 2.1;
    return {
      trees: [{ p: [mid + 4, 0, front - 0.2] as V3, s: 0.8, ry: 2.2 }],
      plants: [
        { p: [mid - 3.2, 0, front] as V3 },
        { p: [mid - 1.9, 0, front] as V3, ry: 0.8, s: 0.85 },
        { p: [mid + 2.4, 0, front] as V3, ry: -0.6 },
      ],
      chochin: [
        { p: [mid - 2.6, 2.6, front] as V3 },
        { p: [mid + 1.8, 2.6, front] as V3, ry: 0.4 },
      ],
      spans: [{ a: [mid - 5, 4.6, streetZ - 2.2] as V3, b: [mid + 5, 4.6, streetZ + 2.2] as V3, sag: 0.7 }],
    };
  }, [x0, x1, streetZ]);
  if (!style) return null;
  return <TestPatch style={style} {...patch} />;
}

/** Dev aid for the test shots: `window.__cozyCam()` gives the camera position and where it looks. */
function CamProbe() {
  const { camera } = useThree();
  useEffect(() => {
    const w = window as unknown as { __cozyCam?: () => unknown };
    w.__cozyCam = () => {
      const d = camera.getWorldDirection(new THREE.Vector3());
      return { pos: camera.position.toArray().map((n) => +n.toFixed(2)), dir: d.toArray().map((n) => +n.toFixed(2)) };
    };
  }, [camera]);
  return null;
}
