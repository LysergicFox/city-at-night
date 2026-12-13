import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Block, CityLayout } from '../../data/layout';
import { url } from '../../lib/url';
import { mulberry32 } from './textures';
import { cityFillers, crossStreetX, placeSigns, type Filler } from './density';

/**
 * The building kit (tools/blender/props/kit) dressed onto the city's boxes:
 * storefronts, entrances, balconies, AC units, fire escapes, ledges and
 * parapets on the facades; stair houses, water tanks, condensers and masts
 * on the roofs; frames behind the blade signs and rooftop billboards.
 *
 * Every kit piece is one InstancedMesh per material for the whole city, so
 * the lot is a few dozen draw calls. Placement is seeded, so the city looks
 * the same on every visit.
 */

const STOREY = 3;

type KitName =
  | 'storefront_shop'
  | 'storefront_shutter'
  | 'entrance'
  | 'balcony'
  | 'ac_unit'
  | 'fire_escape'
  | 'ledge'
  | 'parapet'
  | 'roof_stairhouse'
  | 'water_tank'
  | 'roof_hvac'
  | 'antenna_mast'
  | 'billboard_frame'
  | 'blade_sign_frame';

const NAMES: KitName[] = [
  'storefront_shop',
  'storefront_shutter',
  'entrance',
  'balcony',
  'ac_unit',
  'fire_escape',
  'ledge',
  'parapet',
  'roof_stairhouse',
  'water_tank',
  'roof_hvac',
  'antenna_mast',
  'billboard_frame',
  'blade_sign_frame',
];

/** A building footprint: centre, size, height. */
interface Box {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** One face of a box. Kit pieces face +z at ry = 0 (wall behind them). */
interface Face {
  /** Centre of the face at ground level. */
  x: number;
  z: number;
  ry: number;
  /** Length along the face. */
  len: number;
  /** Unit vector along the face (the piece's local +x). */
  ax: number;
  az: number;
}

function faces(b: Box): Record<'px' | 'nx' | 'pz' | 'nz', Face> {
  return {
    pz: { x: b.x, z: b.z + b.d / 2, ry: 0, len: b.w, ax: 1, az: 0 },
    nz: { x: b.x, z: b.z - b.d / 2, ry: Math.PI, len: b.w, ax: -1, az: 0 },
    px: { x: b.x + b.w / 2, z: b.z, ry: Math.PI / 2, len: b.d, ax: 0, az: -1 },
    nx: { x: b.x - b.w / 2, z: b.z, ry: -Math.PI / 2, len: b.d, ax: 0, az: 1 },
  };
}

/** Pieces with a neon edge also come unlit, so not every roof and floor line glows. */
type Variant = KitName | 'parapet_dim' | 'ledge_dim';
const VARIANTS: Variant[] = [...NAMES, 'parapet_dim', 'ledge_dim'];
const modelOf = (v: Variant) => v.replace('_dim', '') as KitName;

type Plan = Record<Variant, THREE.Matrix4[]> & { beacons: THREE.Vector3[] };

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function planKit(layout: CityLayout, count: number, high: boolean): Plan {
  const plan = Object.fromEntries(VARIANTS.map((n) => [n, [] as THREE.Matrix4[]])) as unknown as Plan;
  plan.beacons = [];
  const put = (name: Variant, x: number, y: number, z: number, ry: number, s: [number, number, number] = [1, 1, 1]) => {
    plan[name].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), new THREE.Vector3(...s)));
  };
  /** A point `along` the face and `out` from it, at height y. */
  const onFace = (f: Face, along: number, y: number, out = 0): [number, number, number] => {
    const nx = Math.sin(f.ry);
    const nz = Math.cos(f.ry);
    return [f.x + f.ax * along + nx * out, y, f.z + f.az * along + nz * out];
  };

  const { fillers, removed, kept } = cityFillers(layout, count);
  const { boards: boardList, blades } = placeSigns(fillers, removed);
  const boardFillers = new Set(boardList.map((b) => b.filler));
  const ms = layout.mainStreet;
  const cx = crossStreetX(layout);

  /** Which faces of a filler front a street or a camera (get shops and balconies). */
  const fronts = (f: Filler): ('px' | 'nx' | 'pz' | 'nz')[] => {
    const out: ('px' | 'nx' | 'pz' | 'nz')[] = ['pz', 'px'];
    const onMain = f.x + f.w / 2 > ms.x0 - 2 && f.x - f.w / 2 < ms.x1 + 2 && Math.abs(f.z) < 9;
    if (onMain && f.z > 0) out.push('nz');
    if (Math.abs(f.x - cx) < 8 && f.x > cx) out.push('nx');
    return out;
  };

  const dress = (b: Box, seed: number, opts: { shops: ('px' | 'nx' | 'pz' | 'nz')[]; fronts: ('px' | 'nx' | 'pz' | 'nz')[]; roof: boolean }) => {
    const rand = mulberry32(seed);
    const n = Math.max(1, Math.floor(b.h / STOREY));
    const F = faces(b);
    // Parapets all round the roof, ledges at some floor lines; only some lit.
    const parapet = rand() < 0.35 ? 'parapet' : 'parapet_dim';
    for (const f of Object.values(F)) {
      put(parapet, ...onFace(f, 0, b.h), f.ry, [f.len / 2, 1, 1]);
    }
    const ledgeEvery = rand() < 0.5 ? 1 : 2;
    const ledge = rand() < 0.4 ? 'ledge' : 'ledge_dim';
    for (let k = 1; k < n; k++) {
      if (k % ledgeEvery) continue;
      for (const f of Object.values(F)) put(ledge, ...onFace(f, 0, k * STOREY), f.ry, [(f.len + 0.4) / 2, 1, 1]);
    }
    // Ground floor: shop bays on the street-facing sides.
    if (b.h >= 3.4) {
      for (const key of opts.shops) {
        const f = F[key];
        const bays = Math.min(2, Math.floor((f.len - 0.2) / 2.4));
        for (let i = 0; i < bays; i++) {
          const along = (i - (bays - 1) / 2) * 2.4;
          const r = rand();
          put(r < 0.25 ? 'storefront_shop' : r < 0.7 ? 'storefront_shutter' : 'entrance', ...onFace(f, along, 0), f.ry);
        }
      }
    }
    // Upper floors: balconies and AC units on the fronts, AC units on the backs.
    for (const [key, f] of Object.entries(F) as [keyof typeof F, Face][]) {
      const front = opts.fronts.includes(key);
      const slots = Math.max(1, Math.floor(f.len / 2.4));
      for (let k = 1; k < n; k++) {
        for (let i = 0; i < slots; i++) {
          const along = (i - (slots - 1) / 2) * (f.len / slots);
          const r = rand();
          if (front && f.len >= 2.4 && r < 0.22) put('balcony', ...onFace(f, along, k * STOREY), f.ry);
          else if (r < (front ? 0.5 : 0.3)) put('ac_unit', ...onFace(f, along + (rand() - 0.5) * 0.8, k * STOREY + 0.9 + rand() * 0.8), f.ry);
        }
      }
    }
    // A fire escape up one side of taller buildings.
    if (n >= 3 && rand() < 0.4) {
      const key = rand() < 0.5 ? 'nx' : 'px';
      const f = F[key];
      if (f.len >= 2.6) for (let k = 1; k < n; k++) put('fire_escape', ...onFace(f, 0, k * STOREY), f.ry);
    }
    // Roof: up to two items in opposite corners, plus a mast on tall ones.
    if (opts.roof && b.h >= 3) {
      const items: { name: KitName; hw: number; hd: number }[] = [];
      if (b.w >= 3.4 && b.d >= 3.2 && rand() < 0.45) items.push({ name: 'roof_stairhouse', hw: 1.25, hd: 1.15 });
      if (rand() < 0.4) items.push({ name: 'water_tank', hw: 1.0, hd: 1.3 });
      if (items.length < 2 && rand() < 0.6) items.push({ name: 'roof_hvac', hw: 1.1, hd: 0.9 });
      items.slice(0, 2).forEach((it, i) => {
        const sx = i ? 1 : -1;
        const qx = b.w / 2 - it.hw - 0.3;
        const qz = b.d / 2 - it.hd - 0.3;
        if (qx < -0.1 || qz < -0.1) return;
        put(it.name, b.x + sx * Math.max(0, qx), b.h, b.z + sx * Math.max(0, qz), i ? 0 : Math.PI);
      });
      if (b.h > 8 && rand() < 0.45) {
        const x = b.x + (rand() - 0.5) * Math.max(0, b.w - 1.4);
        const z = b.z + (rand() - 0.5) * Math.max(0, b.d - 1.4);
        put('antenna_mast', x, b.h, z, rand() * Math.PI);
        plan.beacons.push(new THREE.Vector3(x, b.h + 4.6, z));
      }
    }
  };

  // Fillers. Phones get the facade dressing on the nearer half only.
  kept.forEach((f, i) => {
    if (!high && i % 2) return;
    dress(f, 9000 + i, { shops: fronts(f), fronts: fronts(f), roof: !boardFillers.has(f) });
  });
  // Hero blocks: no shops (their signs sit at door height), everything else.
  layout.blocks
    .filter((b: Block) => b.kind === 'job' || b.kind === 'project')
    .forEach((b, i) => dress(b, 7000 + i, { shops: [], fronts: ['pz', 'px'], roof: true }));

  // Sign frames.
  for (const s of blades) put('blade_sign_frame', s.x, s.y, s.z, s.ry, [1, s.sy, s.sz]);
  for (const b of boardList) put('billboard_frame', b.fx, b.fy, b.fz, b.fry, [b.s, b.s, b.s]);
  return plan;
}

/* ================================================================ instancing */

/**
 * Plain float copies of a geometry's attributes. The models are quantised
 * (tools/compress-models.mjs): positions are 16-bit, normalised to ±1 with the
 * real scale on the node, so baking the node transform in needs floats.
 */
function toFloat(g: THREE.BufferGeometry) {
  for (const [name, a] of Object.entries(g.attributes)) {
    if (a.array instanceof Float32Array && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  return g;
}

/** A kit model's meshes with their node transforms baked into the geometry. */
function useKitParts(name: KitName, dim: boolean) {
  const gltf = useGLTF(url(`models/kit/${name}.glb`));
  return useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const parts: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const geometry = toFloat(mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld);
      const dimmed = (m: THREE.Material) => {
        if (!dim) return m;
        const c = (m as THREE.MeshStandardMaterial).clone();
        c.emissiveIntensity *= 0.08;
        return c;
      };
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map(dimmed);
      if (mats.length === 1) parts.push({ geometry, material: mats[0] });
      else for (const g of geometry.groups) {
        const sub = geometry.clone();
        sub.clearGroups();
        sub.setDrawRange(g.start, g.count);
        parts.push({ geometry: sub, material: mats[g.materialIndex ?? 0] });
      }
    });
    return parts;
  }, [gltf.scene, dim]);
}

function KitInstances({ name, matrices }: { name: Variant; matrices: THREE.Matrix4[] }) {
  const parts = useKitParts(modelOf(name), name.endsWith('_dim'));
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    for (const mesh of refs.current) {
      if (!mesh) continue;
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.count = matrices.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [parts, matrices]);
  if (!matrices.length) return null;
  return (
    <>
      {parts.map((p, i) => (
        <instancedMesh key={i} ref={(m) => void (refs.current[i] = m)} args={[p.geometry, p.material, matrices.length]} />
      ))}
    </>
  );
}

/** The masts' red beacons, blinking in two groups out of step. */
function Beacons({ points }: { points: THREE.Vector3[] }) {
  const groups = useMemo(() => [points.filter((_, i) => i % 2 === 0), points.filter((_, i) => i % 2 === 1)], [points]);
  const mats = useMemo(() => [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#ff2a3a', toneMapped: false })), []);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    groups.forEach((g, gi) => {
      const mesh = refs.current[gi];
      if (!mesh) return;
      g.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
      mesh.count = g.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [groups]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.forEach((m, i) => {
      const on = Math.sin(t * 2.2 + i * Math.PI) > 0.2;
      m.color.setRGB(on ? 3 : 0.15, on ? 0.25 : 0.01, on ? 0.35 : 0.02);
    });
  });
  const geo = useMemo(() => new THREE.SphereGeometry(0.07, 8, 6), []);
  return (
    <>
      {groups.map((g, i) => (
        <instancedMesh key={i} ref={(m) => void (refs.current[i] = m)} args={[geo, mats[i], Math.max(1, g.length)]} />
      ))}
    </>
  );
}

export function BuildingKit({ layout, count, high }: { layout: CityLayout; count: number; high: boolean }) {
  const plan = useMemo(() => planKit(layout, count, high), [layout, count, high]);
  return (
    <group>
      {VARIANTS.map((n) => (
        <Suspense key={n} fallback={null}>
          <KitInstances name={n} matrices={plan[n]} />
        </Suspense>
      ))}
      <Beacons points={plan.beacons} />
    </group>
  );
}
