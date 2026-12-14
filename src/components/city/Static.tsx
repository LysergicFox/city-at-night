import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merges the parts of its subtree that never change into one mesh per
 * material, so a building made of a few hundred boxes costs a handful of draw
 * calls (docs/PERFORMANCE.md). Write the building as normal JSX inside it.
 *
 * "Per material" means per *look*: separate material objects that are set up
 * the same (as JSX <meshBasicMaterial color=…> makes one per mesh) share one
 * merged mesh. A material whose settings change at runtime (a flickering
 * sign) is noticed at the next scan and from then on only merges with meshes
 * using that very same material object.
 *
 * Left out, automatically:
 *  - anything under an object with pointer/click handlers (hotspots);
 *  - transparent, instanced, skinned and multi-material meshes, and meshes
 *    with a renderOrder (their draw order matters), except transparent ones
 *    whose material says draw order doesn't matter (userData.orderFree:
 *    additive glows without depth writes, like LightPool);
 *  - anything that moves: a mesh must sit still for a scan before it's merged,
 *    and is un-merged for good the frame it moves;
 *  - anything marked `userData={{ dynamic: true }}` (and its children), for
 *    a mesh whose material or geometry is swapped at runtime.
 *
 * The originals stay in the scene graph (React owns them) but are taken off
 * every camera layer while merged; each frame they're checked for a move, a
 * visibility change, a new material or geometry, or new handlers, any of which
 * rebuilds the merge before that frame draws. New children (lazy props,
 * detail swapped in) are picked up by a scan every half second.
 */

type Owned = {
  mesh: THREE.Mesh;
  /** Its matrix relative to the Static root when merged. */
  rel: THREE.Matrix4;
  world: THREE.Matrix4;
  material: THREE.Material;
  geometry: THREE.BufferGeometry;
  mask: number;
};

const SCAN = 0.5;

const fnIds = new WeakMap<object, number>();
let fnCount = 0;
const fnId = (f: unknown) => {
  if (typeof f !== 'function') return 0;
  let id = fnIds.get(f);
  if (!id) fnIds.set(f, (id = ++fnCount));
  return id;
};
const COLORS = ['color', 'emissive', 'specular', 'sheenColor', 'attenuationColor'];
const NUMBERS = ['emissiveIntensity', 'roughness', 'metalness', 'envMapIntensity', 'aoMapIntensity', 'lightMapIntensity', 'opacity', 'alphaTest', 'side', 'blending', 'bumpScale', 'clearcoat', 'transmission', 'reflectivity'];
const FLAGS = ['toneMapped', 'fog', 'vertexColors', 'flatShading', 'depthWrite', 'depthTest', 'colorWrite', 'wireframe', 'dithering'];
const MAPS = ['map', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'aoMap', 'alphaMap', 'lightMap', 'bumpMap', 'envMap', 'displacementMap', 'specularMap'];

/** What a material looks like, as a string: equal strings draw the same. */
function fingerprint(m: THREE.Material): string {
  // Custom shaders carry their own uniforms: only the object itself is the same.
  if ((m as THREE.ShaderMaterial).isShaderMaterial) return m.uuid;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = m as any;
  const parts: unknown[] = [m.type, fnId(m.onBeforeCompile), JSON.stringify(m.userData), JSON.stringify(a.defines ?? null)];
  for (const k of COLORS) if (a[k]?.isColor) parts.push(a[k].r, a[k].g, a[k].b);
  for (const k of NUMBERS) parts.push(a[k]);
  for (const k of FLAGS) parts.push(a[k]);
  for (const k of MAPS) parts.push(a[k]?.uuid ?? '');
  if (a.normalScale?.isVector2) parts.push(a.normalScale.x, a.normalScale.y);
  return parts.join('|');
}
const _inv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();

function hasHandlers(o: THREE.Object3D): boolean {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r3f = (o as any).__r3f;
  if (!r3f) return false;
  if (r3f.eventCount > 0) return true;
  return !!r3f.handlers && Object.keys(r3f.handlers).length > 0;
}

/** Visible, still under `root`, and no handlers on the way up. */
function mergeable(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    if (p === root) return true;
    if (!p.visible || p.userData.dynamic || hasHandlers(p)) return false;
  }
  return false; // detached
}

function candidate(m: THREE.Mesh): boolean {
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  if (Array.isArray(m.material) || !m.material) return false;
  if (m.material.transparent && !m.material.userData.orderFree) return false;
  if (m.renderOrder !== 0 || m.userData.staticMerged) return false;
  const g = m.geometry;
  if (!g || !g.attributes.position || Object.keys(g.morphAttributes).length) return false;
  return true;
}

/** Plain float, non-normalised attributes with the matrix baked in. */
function baked(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  if (g.index) out.setIndex(Array.from(g.index.array as ArrayLike<number>));
  const { start, count } = g.drawRange;
  if (start !== 0 || count !== Infinity) {
    // A sub-range of a shared buffer: keep just that range.
    const idx = out.index ? out.index.array : null;
    if (idx) out.setIndex(Array.from(idx).slice(start, start + Math.min(count, idx.length - start)));
  }
  out.applyMatrix4(m);
  return out;
}

const signatureOf = (g: THREE.BufferGeometry) =>
  (g.index ? 'i:' : 'n:') +
  Object.entries(g.attributes)
    .map(([n, a]) => `${n}${a.itemSize}`)
    .sort()
    .join(',');

export function Static({ children }: { children: ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const st = useRef({
    timer: 0,
    owned: [] as Owned[],
    merged: [] as THREE.Mesh[],
    key: '',
    /** Last scan's relative matrices: a mesh merges once it held still for a scan. */
    seen: new Map<THREE.Mesh, Float32Array>(),
    moved: new WeakSet<THREE.Mesh>(),
    /** Each material's look at the last scan; a change marks it volatile. */
    looks: new WeakMap<THREE.Material, string>(),
    volatile: new WeakSet<THREE.Material>(),
  });

  const unmerge = () => {
    const s = st.current;
    for (const o of s.owned) {
      o.mesh.layers.mask = o.mask;
      delete o.mesh.userData.merged;
    }
    for (const m of s.merged) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    s.owned = [];
    s.merged = [];
    s.key = '';
  };

  useEffect(() => unmerge, []);

  useFrame((_, dt) => {
    const r = root.current;
    if (!r) return;
    const s = st.current;

    // Every frame: has anything merged changed? Then rebuild before drawing.
    _inv.copy(r.matrixWorld).invert();
    for (const o of s.owned) {
      const m = o.mesh;
      const moved = !m.matrixWorld.equals(o.world) && !_rel.multiplyMatrices(_inv, m.matrixWorld).equals(o.rel);
      if (moved) s.moved.add(m);
      if (moved || m.material !== o.material || m.geometry !== o.geometry || !mergeable(m, r)) {
        unmerge();
        s.timer = 0;
        break;
      }
    }

    s.timer -= dt;
    if (s.timer > 0) return;
    s.timer = SCAN;

    // Scan: what could merge now?
    const found: THREE.Mesh[] = [];
    const seen = new Map<THREE.Mesh, Float32Array>();
    const walk = (o: THREE.Object3D) => {
      if (o !== r && (o.userData.dynamic || o.userData.staticRoot || !o.visible || hasHandlers(o))) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && candidate(m) && !s.moved.has(m)) {
        const rel = _rel.multiplyMatrices(_inv, m.matrixWorld).elements;
        const prev = s.seen.get(m);
        const still = !!prev && prev.every((v, i) => Math.abs(v - rel[i]) < 1e-6);
        if (prev && !still) s.moved.add(m);
        else {
          seen.set(m, Float32Array.from(rel));
          if (still) found.push(m);
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(r);
    s.seen = seen;

    // Group by look and vertex layout; only groups of 2+ are worth merging.
    const groups = new Map<string, THREE.Mesh[]>();
    const lookOf = (mat: THREE.Material) => {
      const now = fingerprint(mat);
      const before = s.looks.get(mat);
      if (before !== undefined && before !== now) s.volatile.add(mat);
      s.looks.set(mat, now);
      return s.volatile.has(mat) ? mat.uuid : now;
    };
    for (const m of found) {
      const k = `${lookOf(m.material as THREE.Material)}|${signatureOf(m.geometry)}|${m.castShadow}${m.receiveShadow}`;
      const list = groups.get(k);
      if (list) list.push(m);
      else groups.set(k, [m]);
    }
    const take = [...groups.values()].filter((g) => g.length > 1);
    const key = take
      .map((g) => g.map((m) => `${m.id}:${(m.material as THREE.Material).id}:${m.geometry.id}`).join(','))
      .join('|');
    if (key === s.key) return;

    unmerge();
    s.key = key;
    for (const list of take) {
      const parts = list.map((m) => baked(m.geometry, _rel.multiplyMatrices(_inv, m.matrixWorld)));
      const geometry = mergeGeometries(parts, false);
      parts.forEach((p) => p.dispose());
      if (!geometry) continue;
      const first = list[0];
      const mesh = new THREE.Mesh(geometry, first.material);
      mesh.userData.staticMerged = true;
      mesh.castShadow = first.castShadow;
      mesh.receiveShadow = first.receiveShadow;
      r.add(mesh);
      s.merged.push(mesh);
      for (const m of list) {
        s.owned.push({
          mesh: m,
          rel: _rel.multiplyMatrices(_inv, m.matrixWorld).clone(),
          world: m.matrixWorld.clone(),
          material: m.material as THREE.Material,
          geometry: m.geometry,
          mask: m.layers.mask,
        });
        m.userData.merged = true;
        m.layers.disableAll();
      }
    }
  });

  return (
    <group ref={root} userData={{ staticRoot: true }}>
      {children}
    </group>
  );
}
