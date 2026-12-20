import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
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

/* ================================================================ city dressing */

export type CozyModel =
  | 'blossom_tree'
  | 'blossom_planter'
  | 'potted_plant'
  | 'pot_cluster'
  | 'flower_box'
  | 'ivy_climb'
  | 'ivy_drape'
  | 'lantern_red'
  | 'ac_pair'
  | 'pipe_run'
  | 'sign_stack'
  | 'balcony_garden'
  | 'outdoor_stair'
  | 'rooftop_deck';

/** Everything the cozy set draws in one district. */
export interface CozyPlan {
  at: Partial<Record<CozyModel, Place[]>>;
  /** Strings of warm bulbs. */
  bulbs: Span[];
  /** Strings of lanterns (red chōchin and tinted round ones, alternating). */
  lanterns: Span[];
}

const emptyPlan = (): CozyPlan => ({ at: {}, bulbs: [], lanterns: [] });
const put = (plan: CozyPlan, m: CozyModel, p: Place) => (plan.at[m] ??= []).push(p);

/**
 * How much of each kind survives on a level. Phones keep the trees and
 * lanterns that set the mood and lose about half the small clutter;
 * the bottom rung keeps a light scattering.
 */
const KEEP: Record<CozyLevel, Partial<Record<CozyModel, number>> & { other: number; bulbs: number; lanterns: number; petals: number }> = {
  full: { other: 1, bulbs: 1, lanterns: 1, petals: 80 },
  phone: { blossom_tree: 1, lantern_red: 1, other: 0.55, bulbs: 0.5, lanterns: 1, petals: 28 },
  lean: { blossom_tree: 0.5, lantern_red: 0.6, other: 0.3, bulbs: 0, lanterns: 0.5, petals: 0 },
};

export function thinPlan(plan: CozyPlan, level: CozyLevel): CozyPlan {
  const k = KEEP[level];
  const at: CozyPlan['at'] = {};
  for (const [m, list] of Object.entries(plan.at) as [CozyModel, Place[]][]) at[m] = thin(list, k[m] ?? k.other);
  return { at, bulbs: thin(plan.bulbs, k.bulbs), lanterns: thin(plan.lanterns, k.lanterns) };
}

/** Width of the x bands a district's copies are split into, so frustum culling drops what's behind the camera. */
const BAND = 14;
/** Bands further than this from the camera aren't drawn. */
const FAR = 42;

/**
 * Draws a cozy plan: each model instanced once per x band (one draw call
 * per model per band), lantern and bulb strings, and petals under the trees.
 */
export function CozyDressing({ plan, level }: { plan: CozyPlan; level: CozyLevel }) {
  const thinned = useMemo(() => thinPlan(plan, level), [plan, level]);
  const bands = useMemo(() => {
    const out: { key: string; src: CozyModel; at: Place[]; c: THREE.Vector3 }[] = [];
    for (const [src, list] of Object.entries(thinned.at) as [CozyModel, Place[]][]) {
      const by = new Map<number, Place[]>();
      for (const p of list) {
        const b = Math.floor(p.p[0] / BAND);
        if (!by.has(b)) by.set(b, []);
        by.get(b)!.push(p);
      }
      for (const [b, at] of by) {
        const c = new THREE.Vector3();
        for (const p of at) c.add(tmpP.set(...p.p));
        out.push({ key: `${src}:${b}`, src, at, c: c.divideScalar(at.length) });
      }
    }
    return out;
  }, [thinned]);
  const hung = useMemo(() => lanternsAlong(thinned.lanterns, 0.9, 0.02), [thinned.lanterns]);
  const reds = useMemo(() => hung.filter((_, i) => i % 3 === 0).map(({ tint: _t, ...p }) => p), [hung]);
  const rounds = useMemo(() => hung.filter((_, i) => i % 3 !== 0), [hung]);
  const trees = thinned.at.blossom_tree ?? [];
  const petals = KEEP[level].petals;
  // Bands far from the camera are switched off (no draw calls), so a
  // district's dressing costs nothing when the camera is in another one.
  const groups = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ camera }) => {
    bands.forEach((b, i) => {
      const g = groups.current[i];
      if (g) g.visible = camera.position.distanceTo(b.c) < FAR;
    });
  });
  return (
    <group>
      {bands.map((b, i) => (
        <group key={b.key} ref={(g) => void (groups.current[i] = g)}>
          <Cozy src={b.src} at={b.at} />
        </group>
      ))}
      <Cozy src="lantern_red" at={reds} />
      <Cozy src="lantern_round" at={rounds} glow={1} />
      {thinned.bulbs.length > 0 && <LightStrings spans={thinned.bulbs} />}
      {thinned.lanterns.length > 0 && <Wires spans={thinned.lanterns} />}
      {petals > 0 && trees.length > 0 && <Petals sources={trees.map((t) => ({ p: t.p, r: 2.2 * (t.s ?? 1), h: 4.2 * (t.s ?? 1) }))} perTree={petals} />}
    </group>
  );
}

/** Something on the street to keep cozy props away from (lamp, vending machine, bollard...). */
export interface Keepout {
  x: number;
  z: number;
  r: number;
}

/** A building face fronting a street: its x extent, where its face is, and the outward turn. */
export interface Frontage {
  x0: number;
  x1: number;
  /** The face plane (z), and its height. */
  face: number;
  h: number;
  /** Turn about Y that faces the street (models face +z at 0). */
  ry: number;
}

const clear = (keep: Keepout[], x: number, z: number, r: number) => keep.every((k) => Math.hypot(k.x - x, k.z - z) > k.r + r);

/**
 * Main street dressing. The street is short: two storefronts on opposite
 * sides with open lots between and across from them. Storefronts get plants
 * by the door, chōchin, climbing ivy, AC units and pipes up their side
 * walls, a balcony and roof decks; the open lots get cherry trees, young
 * cherries in planters and pot clusters, set back past the lamp line
 * (|z| ≈ 3) so the walking lines (|z| ≈ 1.3) and the camera (|z| ≤ 1.2,
 * eye 2.2 m) stay clear. Bulb and lantern strings zigzag overhead.
 */
export function planCozyStreet({
  jobs,
  lots,
  keep,
  x0,
  x1,
}: {
  /** Storefronts, with how deep they run back from the face. */
  jobs: (Frontage & { d: number })[];
  /** Open stretches of pavement along each side (side: -1 south, +1 north). */
  lots: { x0: number; x1: number; side: number }[];
  keep: Keepout[];
  /** The stretch of street to string lights over. */
  x0: number;
  x1: number;
}): CozyPlan {
  const plan = emptyPlan();
  const rand = mulberry32(2412);
  const out = (f: Frontage) => (f.ry === 0 ? 1 : -1); // +z for south faces
  const onFace = (f: Frontage, x: number, off: number, y = 0): V3 => [x, y, f.face + out(f) * off];

  jobs.forEach((j, i) => {
    const cx = (j.x0 + j.x1) / 2;
    const back = -out(j); // into the building
    for (const dx of [-1.15, 1.15]) put(plan, 'potted_plant', { p: onFace(j, cx + dx, 0.32), ry: rand() * 6.28, s: 0.9 + rand() * 0.15 });
    for (const dx of [-0.95, 0.95]) put(plan, 'lantern_red', { p: onFace(j, cx + dx, 0.24, 3.05), ry: j.ry });
    put(plan, 'ivy_climb', { p: onFace(j, i % 2 ? j.x1 - 0.7 : j.x0 + 0.7, 0.01), ry: j.ry, s: 1 + rand() * 0.2 });
    if (j.h >= 7) {
      put(plan, 'balcony_garden', { p: onFace(j, cx, 0, 4.1), ry: j.ry, s: 0.95 });
      put(plan, 'ivy_drape', { p: onFace(j, i % 2 ? j.x0 + 0.8 : j.x1 - 0.8, 0.02, j.h - 0.05), ry: j.ry });
    }
    // Side walls, facing the open lots: AC units, a pipe run, ivy.
    for (const sx of [-1, 1]) {
      const x = sx < 0 ? j.x0 : j.x1;
      const ry = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
      const z = j.face + back * 1.1;
      put(plan, 'ac_pair', { p: [x, 2.7 + ((i + sx + 2) % 2) * 0.9, z + back * 0.9], ry });
      put(plan, sx < 0 ? 'pipe_run' : 'ivy_climb', { p: [x, 0, z], ry, s: sx < 0 ? 1 : 1.15 });
      if (j.h >= 6.5) put(plan, 'sign_stack', { p: [x, 3.2, j.face + back * 0.45], ry });
    }
    // A deck on the roof.
    put(plan, 'rooftop_deck', { p: [cx, j.h, j.face + back * (j.d / 2)], ry: j.ry + (i % 2 ? 0.2 : -0.2) });
  });

  // Open lots: a rhythm of tree, pots, young cherry, pots... along each side.
  lots.forEach((lot, li) => {
    let n = li;
    for (let x = lot.x0 + 0.9; x < lot.x1 - 0.6; x += 2.5, n++) {
      const z = lot.side * 3.0;
      const kind = n % 3;
      if (kind === 0 && clear(keep, x, z, 1.2)) {
        put(plan, 'blossom_tree', { p: [x, 0, z + lot.side * 0.3], ry: rand() * 6.28, s: 0.6 + rand() * 0.06 });
        keep.push({ x, z, r: 1.0 });
      } else if (kind === 2 && clear(keep, x, z, 0.8)) {
        put(plan, 'blossom_planter', { p: [x, 0, z], ry: rand() * 6.28, s: 0.82 });
      } else if (clear(keep, x, lot.side * 2.45, 0.6)) {
        put(plan, n % 2 ? 'pot_cluster' : 'potted_plant', { p: [x, 0, lot.side * 2.45], ry: lot.side > 0 ? Math.PI : 0, s: 0.95 });
      }
    }
  });

  // Overhead: strings zigzag across the street, alternating bulbs and lanterns,
  // high enough (≥ 3.4 m at their lowest) to clear the walking camera.
  let k = 0;
  for (let x = x0; x < x1 - 2; x += 3.6, k++) {
    const s: Span = { a: [x, 4.7, k % 2 ? 2.05 : -2.05], b: [x + 2.6, 4.5, k % 2 ? -2.05 : 2.05], sag: 0.55 };
    if (k % 2) plan.lanterns.push({ ...s, a: [s.a[0], 4.9, s.a[2]], b: [s.b[0], 4.8, s.b[2]], sag: 0.4 });
    else plan.bulbs.push(s);
  }
  return plan;
}

/**
 * Night-market dressing: trees in the gaps between the hobby buildings,
 * plants and pot clusters along the shopfronts, chōchin on the stalls,
 * AC units and pipes on the side walls, and bulb festoons along the fronts.
 */
export function planCozyMarket({
  buildings,
  stalls,
  streetZ,
  x0,
  x1,
  keep,
}: {
  buildings: { x: number; z: number; w: number; d: number; h: number }[];
  stalls: { x: number; z: number; w: number; d: number; h: number }[];
  streetZ: number;
  x0: number;
  x1: number;
  keep: Keepout[];
}): CozyPlan {
  const plan = emptyPlan();
  const rand = mulberry32(977);
  const sorted = [...buildings].sort((a, b) => a.x - b.x);
  sorted.forEach((b, i) => {
    const front = b.z + b.d / 2;
    // Plants at both corners of the shopfront, a pot cluster at one.
    for (const sx of [-1, 1]) {
      const x = b.x + sx * (b.w / 2 - 0.45);
      if (clear(keep, x, front + 0.3, 0.5)) put(plan, 'potted_plant', { p: [x, 0, front + 0.3], ry: rand() * 6.28 });
    }
    const cx = b.x + (i % 2 ? -1 : 1) * (b.w / 2 - 1.5);
    if (clear(keep, cx, front + 0.3, 0.6)) put(plan, 'pot_cluster', { p: [cx, 0, front + 0.28], ry: 0, s: 0.9 });
    // Side walls into the gaps: AC units and a pipe run.
    put(plan, 'ac_pair', { p: [b.x + b.w / 2, 3.1, b.z + b.d / 2 - 1.6], ry: Math.PI / 2 });
    // The outer wall gets a pipe run; walls facing a gap get an outdoor stair up to the first floor.
    if (i === 0) put(plan, 'pipe_run', { p: [b.x - b.w / 2, 0, b.z + b.d / 2 - 1.2], ry: -Math.PI / 2 });
    else put(plan, 'outdoor_stair', { p: [b.x - b.w / 2, 0, b.z - 0.6], ry: -Math.PI / 2 });
    // A tree in the gap after this building, set back from the street.
    const next = sorted[i + 1];
    if (next) {
      const gx = (b.x + b.w / 2 + (next.x - next.w / 2)) / 2;
      put(plan, 'blossom_tree', { p: [gx, 0, front - 0.6], ry: rand() * 6.28, s: 0.82 });
    }
  });
  // Stalls: a chōchin at each front corner, a plant between neighbours, ivy over the eaves.
  stalls.forEach((s, i) => {
    const front = s.z + s.d / 2;
    for (const sx of [-1, 1]) put(plan, 'lantern_red', { p: [s.x + sx * (s.w / 2 - 0.15), 2.75, front + 0.15], ry: 0 });
    if (i % 2 === 0) put(plan, 'ivy_drape', { p: [s.x, s.h - 0.02, front + 0.02], ry: 0, s: 0.85 });
    const between = s.x + s.w / 2 + 0.3;
    if (i < stalls.length - 1 && clear(keep, between, front + 0.1, 0.4)) put(plan, 'potted_plant', { p: [between, 0, front + 0.1], ry: rand() * 6.28, s: 0.8 });
  });
  if (stalls.length) {
    const last = [...stalls].sort((a, b) => b.x - a.x)[0];
    put(plan, 'blossom_tree', { p: [last.x + last.w / 2 + 1.6, 0, last.z + last.d / 2 + 0.2], ry: 1.3, s: 0.75 });
  }
  // The near side of the street: young cherries and pot clusters, a tree at each end.
  const near = streetZ + 2.6;
  let n = 0;
  for (let x = x0 + 3; x < x1 - 2.5; x += 3.4, n++) {
    if (!clear(keep, x, near, 0.9)) continue;
    put(plan, n % 2 ? 'pot_cluster' : 'blossom_planter', { p: [x, 0, near], ry: Math.PI + (rand() - 0.5) * 0.5, s: n % 2 ? 1 : 0.85 });
  }
  for (const x of [x0 + 1.4, x1 - 1.4]) if (clear(keep, x, near + 0.6, 1.2)) put(plan, 'blossom_tree', { p: [x, 0, near + 0.6], ry: rand() * 6.28, s: 0.8 });
  // Bulb festoons along the shopfronts (the existing lantern strings run over the street).
  for (let x = x0 + 1; x < x1 - 1; x += 4.6) {
    const z = streetZ - 2.3;
    plan.bulbs.push({ a: [x, 5.1, z], b: [Math.min(x + 4.6, x1 - 1), 5.1, z], sag: 0.4 });
  }
  // Lantern strings crossing the street at both ends.
  for (const x of [x0 + 3.2, x1 - 3.2]) plan.lanterns.push({ a: [x, 4.9, streetZ - 2.25], b: [x + 1.2, 4.9, streetZ + 2.25], sag: 0.45 });
  return plan;
}
