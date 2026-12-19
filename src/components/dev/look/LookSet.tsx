import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { url } from '../../../lib/url';
import { mulberry32 } from '../../city/textures';
import { Chochin, NeonCloud } from '../../city/JapaneseDecor';
import { LightPool } from '../../city/fx';
import { Box, type V3 } from '../../city/primitives';
import { interior, noren, planks, plaster, roofTiles, shoji, signTex, windows, JA_SERIF } from './lookTextures';

/**
 * The sample street (dev only): a night-market corner with the new mood.
 * A two-storey tea house in the middle, a stair-climbed block on the left
 * with stacked signs, AC units and cables, a small shop on the right, a
 * cherry tree in bloom, many paper lanterns and a city fading into a pink
 * sky. Quick code-built stand-ins (plus a few of the site's own models):
 * a look test, not final art.
 *
 * Street runs along x; the shop fronts face +z at z = 0; the pavement is
 * z ∈ [0, 2.4], y = 0.14.
 */

const PAVE = 0.14;

/* ------------------------------------------------------------ helpers */

function useMats() {
  return useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
    const tiles = roofTiles();
    return {
      wood: std({ map: planks('#5a3828'), roughness: 0.75 }),
      darkWood: std({ map: planks('#2e1c16'), roughness: 0.7 }),
      post: std({ color: '#3a2219', roughness: 0.6 }),
      roof: std({ map: tiles, roughness: 0.55, metalness: 0.15 }),
      ridge: std({ color: '#262442', roughness: 0.5 }),
      plasterL: std({ map: plaster('#6f5b86', 3) }),
      plasterR: std({ map: plaster('#7d5f74', 8) }),
      plasterTea: std({ map: plaster('#d9c7b4', 4) }),
      stone: std({ color: '#8a8094', roughness: 0.9 }),
      pave: std({ color: '#5a4f68', roughness: 0.7 }),
      street: std({ color: '#2a2236', roughness: 0.32, metalness: 0.25 }),
      metal: std({ color: '#3d3a4a', roughness: 0.45, metalness: 0.6 }),
      rail: std({ color: '#26232f', roughness: 0.5, metalness: 0.5 }),
      cable: std({ color: '#140f18', roughness: 0.7 }),
      leaf: std({ color: '#4f9a5a', roughness: 0.8 }),
      leafDark: std({ color: '#2f6a44', roughness: 0.8 }),
      pot: std({ color: '#b0603e', roughness: 0.8 }),
      cloth: std({ color: '#f2d7e6', roughness: 0.9, side: THREE.DoubleSide }),
    };
  }, []);
}
type Mats = ReturnType<typeof useMats>;

/** A model from public/models, scaled to a height (or width), base on the ground. */
function Fit({ file, h, w, position, rotation }: { file: string; h?: number; w?: number; position: V3; rotation?: V3 }) {
  const gltf = useGLTF(url(`models/${file}`));
  const model = useMemo(() => {
    const m = cloneSkinned(gltf.scene) as THREE.Object3D;
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    const s = h ? h / size.y : w! / size.x;
    const c = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    m.position.set(-c.x, -box.min.y, -c.z);
    holder.add(m);
    holder.scale.setScalar(s);
    return holder;
  }, [gltf.scene, h, w]);
  return (
    <group position={position} rotation={rotation}>
      <primitive object={model} />
    </group>
  );
}

/** A sagging cable between two points. */
function Cable({ a, b, sag = 0.6, r = 0.018, mat }: { a: V3; b: V3; sag?: number; r?: number; mat: THREE.Material }) {
  const geo = useMemo(() => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const pts = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23;
      return A.clone().lerp(B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 5);
  }, [a, b, sag, r]);
  return <mesh geometry={geo} material={mat} />;
}

/** Points along a sagging line (for lantern strings). */
function along(a: V3, b: V3, sag: number, n: number) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return A.clone().lerp(B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
  });
}

function Plane({ position, size, map, rotation, basic = false, emissive = 1 }: { position: V3; size: [number, number]; map: THREE.Texture; rotation?: V3; basic?: boolean; emissive?: number }) {
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      {basic ? (
        <meshBasicMaterial map={map} toneMapped={false} color={new THREE.Color(emissive, emissive, emissive)} />
      ) : (
        <meshStandardMaterial map={map} emissive="#ffffff" emissiveMap={map} emissiveIntensity={emissive} roughness={0.8} />
      )}
    </mesh>
  );
}

/* ------------------------------------------------------------ ground */

function Ground({ m }: { m: Mats }) {
  return (
    <group>
      <Box min={[-40, -0.2, 2.4]} max={[40, 0, 40]} material={m.street} />
      <Box min={[-40, -0.2, -40]} max={[40, PAVE, 2.4]} material={m.pave} />
      <Box min={[-40, 0, 2.3]} max={[40, PAVE + 0.02, 2.5]} material={m.stone} />
      {/* Paving joints: a few darker strips. */}
      {Array.from({ length: 14 }, (_, i) => (
        <Box key={i} min={[-12 + i * 1.8, PAVE, 0.05]} max={[-12 + i * 1.8 + 0.03, PAVE + 0.002, 2.3]} material={m.rail} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ the tea house */

function TeaHouse({ m }: { m: Mats }) {
  const tex = useMemo(
    () => ({
      inside: interior(2),
      shoji: shoji(),
      noren: noren(),
      kanban: signTex('月見茶屋', { bg: '#2a1810', fg: '#ffd9a0', font: JA_SERIF, w: 512, h: 128, size: 0.62 }),
      blade: signTex('甘味処', { bg: '#a3182e', fg: '#fff1d6', glow: '#ffb070', vertical: true, font: JA_SERIF }),
    }),
    [],
  );
  const roof = useMemo(() => {
    // A flared gable roof: profile in (z, y), extruded along x.
    const s = new THREE.Shape();
    s.moveTo(0.9, 6.15);
    s.quadraticCurveTo(0.1, 6.3, -2.6, 7.9);
    s.quadraticCurveTo(-5.3, 6.3, -6.1, 6.15);
    s.lineTo(-6.1, 6.0);
    s.quadraticCurveTo(-5.3, 6.15, -2.6, 7.7);
    s.quadraticCurveTo(0.1, 6.15, 0.9, 6.0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 7.6, bevelEnabled: false, curveSegments: 12 });
    g.rotateY(-Math.PI / 2);
    g.translate(3.8, 0, 0);
    // Tiles run down the slope.
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.2, (pos.getY(i) - pos.getZ(i) * 0.2) / 1.2);
    return g;
  }, []);
  const eave = useMemo(() => {
    const g = new THREE.BoxGeometry(7.4, 0.08, 1.5);
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.2, pos.getZ(i) / 1.2);
    return g;
  }, []);

  return (
    <group>
      {/* Stone plinth and side walls. */}
      <Box min={[-3.1, PAVE, -5]} max={[3.1, 0.3, 0.1]} material={m.stone} />
      <Box min={[-3.1, 0.3, -5]} max={[-2.9, 3.3, 0]} material={m.plasterTea} />
      <Box min={[2.9, 0.3, -5]} max={[3.1, 3.3, 0]} material={m.plasterTea} />
      {/* The lit interior behind the front. */}
      <Plane position={[0, 1.7, -2.4]} size={[5.8, 2.9]} map={tex.inside} basic emissive={1.25} />
      <Box min={[-2.9, 0.3, -2.6]} max={[2.9, 3.3, -2.5]} material={m.darkWood} />
      <Box min={[-2.9, 0.3, -2.5]} max={[2.9, 0.32, 0]} material={m.wood} />
      <Box min={[-2.9, 3.0, -2.5]} max={[2.9, 3.3, 0]} material={m.darkWood} />
      {/* Posts and the header beam. */}
      {[-3.0, -1.15, 1.15, 3.0].map((x) => (
        <Box key={x} min={[x - 0.1, 0.3, -0.12]} max={[x + 0.1, 3.3, 0.08]} material={m.post} />
      ))}
      <Box min={[-3.1, 2.55, -0.12]} max={[3.1, 3.3, 0.1]} material={m.wood} />
      <Plane position={[0, 2.92, 0.11]} size={[2.6, 0.62]} map={tex.kanban} emissive={0.55} />
      {/* Left bay: koshi lattice over warm light. */}
      {Array.from({ length: 13 }, (_, i) => (
        <Box key={i} min={[-2.88 + i * 0.13, 0.3, -0.05]} max={[-2.84 + i * 0.13, 2.55, 0.0]} material={m.darkWood} />
      ))}
      <Box min={[-2.9, 1.2, -0.06]} max={[-1.25, 1.26, 0.02]} material={m.darkWood} />
      {/* Right bay: an open counter window. */}
      <Box min={[1.25, 0.3, -0.4]} max={[2.9, 1.05, 0.15]} material={m.wood} />
      <Box min={[1.2, 1.05, -0.45]} max={[2.95, 1.12, 0.3]} material={m.darkWood} />
      {/* Noren over the door: three panels, slit. */}
      {[-0.68, 0, 0.68].map((x, i) => (
        <mesh key={x} position={[x, 2.12, 0.13]}>
          <planeGeometry args={[0.64, 0.86]} />
          <meshStandardMaterial
            map={tex.noren}
            side={THREE.DoubleSide}
            roughness={0.95}
            onUpdate={(mat) => {
              mat.map = tex.noren.clone();
              mat.map.repeat.set(1 / 3, 1);
              mat.map.offset.set(i / 3, 0);
              mat.map.needsUpdate = true;
            }}
          />
        </mesh>
      ))}
      {/* Lower eave (hisashi), sloping out over the pavement. */}
      <mesh geometry={eave} material={m.roof} position={[0, 3.32, 0.62]} rotation-x={0.32} />
      <Box min={[-3.7, 3.02, 1.28]} max={[3.7, 3.12, 1.38]} material={m.ridge} />
      {/* Upper floor, set back, with lit shoji. */}
      <Box min={[-3.0, 3.3, -5]} max={[3.0, 6.1, -0.9]} material={m.plasterTea} />
      <Box min={[-3.05, 3.3, -0.95]} max={[-2.85, 6.1, -0.8]} material={m.post} />
      <Box min={[2.85, 3.3, -0.95]} max={[3.05, 6.1, -0.8]} material={m.post} />
      <Box min={[-3.05, 5.75, -0.95]} max={[3.05, 5.95, -0.8]} material={m.post} />
      {[-1.9, 1.9].map((x) => (
        <Plane key={x} position={[x, 4.6, -0.88]} size={[1.5, 1.9]} map={tex.shoji} emissive={1.0} />
      ))}
      <Plane position={[0, 4.35, -0.88]} size={[1.1, 1.9]} map={tex.shoji} emissive={0.8} />
      <NeonCloud position={[-0.1, 5.55, -0.78]} scale={0.32} color="#ff6ab8" />
      {/* Balcony: deck, rail, posts. */}
      <Box min={[-3.0, 3.3, -0.9]} max={[3.0, 3.42, 0.25]} material={m.darkWood} />
      <Box min={[-3.0, 4.2, 0.15]} max={[3.0, 4.28, 0.25]} material={m.wood} />
      {Array.from({ length: 21 }, (_, i) => (
        <Box key={i} min={[-2.98 + i * 0.295, 3.42, 0.17]} max={[-2.94 + i * 0.295, 4.2, 0.22]} material={m.darkWood} />
      ))}
      {/* Roof. */}
      <mesh geometry={roof} material={m.roof} />
      <Box min={[-3.85, 7.68, -2.75]} max={[3.85, 7.88, -2.45]} material={m.ridge} />
      {/* Blade sign on the corner. */}
      <Box min={[-3.42, 3.6, 0.35]} max={[-3.38, 3.65, 0.95]} material={m.metal} />
      <Plane position={[-3.25, 4.75, 0.65]} size={[0.5, 2.1]} map={tex.blade} rotation={[0, Math.PI / 2, 0]} emissive={1.1} />
      <Plane position={[-3.25, 4.75, 0.65]} size={[0.5, 2.1]} map={tex.blade} rotation={[0, -Math.PI / 2, 0]} emissive={1.1} />
      {/* Lanterns: a red row under the eave, white ones on the balcony, a big one by the door. */}
      {[-2.4, -1.6, 1.6, 2.4].map((x, i) => (
        <Chochin key={x} position={[x, 2.62, 0.75]} height={0.5} color={i % 2 ? '#ff4a2a' : '#ff6a3a'} text={i % 2 ? '団子' : '茶'} />
      ))}
      <Chochin position={[-1.45, 1.55, 0.55]} height={0.85} color="#ffd9a0" text="月見" />
      {[-2.2, 0, 2.2].map((x) => (
        <Chochin key={x} position={[x, 5.1, -0.2]} height={0.45} color="#ffe8c4" />
      ))}
      {/* Plants: on the balcony, in pots by the door, vines over the eave. */}
      <Suspense fallback={null}>
        <Fit file="japanese/potted-plant.glb" h={0.8} position={[-2.5, 3.42, -0.45]} />
        <Fit file="japanese/houseplant.glb" h={0.7} position={[2.5, 3.42, -0.45]} />
        <Fit file="japanese/pothos-medium.glb" h={0.5} position={[1.1, 4.28, 0.2]} />
        <Fit file="japanese/potted-plant.glb" h={1.0} position={[-1.0, PAVE, 0.55]} />
        <Fit file="japanese/houseplant.glb" h={0.85} position={[2.6, PAVE, 0.6]} />
      </Suspense>
      {/* Vines spilling over the balcony rail and down the eave. */}
      <Vines from={[-2.9, 4.25, 0.24]} to={[-0.4, 4.25, 0.24]} n={9} length={[0.6, 1.5]} seed={1} />
      <Vines from={[0.9, 4.25, 0.24]} to={[2.9, 4.25, 0.24]} n={7} length={[0.5, 1.3]} seed={2} />
      <Vines from={[-3.0, 3.1, 1.3]} to={[-2.2, 3.1, 1.3]} n={4} length={[0.4, 0.9]} seed={3} />
      <LightPool position={[0, PAVE + 0.01, 0.9]} size={5} scale={[1.6, 0.6]} color="#ffb070" opacity={0.45} />
    </group>
  );
}

/* ------------------------------------------------------------ the stair block (left) */

function Stairs({ m, from, to, z }: { m: Mats; from: [number, number]; to: [number, number]; z: [number, number] }) {
  // Open metal treads between two stringers, with a rail on the street side.
  const n = Math.round((to[1] - from[1]) / 0.18);
  const run = (to[0] - from[0]) / n;
  const rise = (to[1] - from[1]) / n;
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const mid: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0];
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const x = from[0] + run * (i + 0.5);
        const y = from[1] + rise * (i + 1);
        return <Box key={i} min={[x - Math.abs(run) / 2, y - 0.05, z[0]]} max={[x + Math.abs(run) / 2, y, z[1]]} material={m.metal} />;
      })}
      {[z[0], z[1]].map((zz) => (
        <mesh key={zz} position={[mid[0], mid[1] - 0.05, zz]} rotation-z={ang} material={m.rail}>
          <boxGeometry args={[len, 0.16, 0.05]} />
        </mesh>
      ))}
      <mesh position={[mid[0], mid[1] + 0.92, z[1]]} rotation-z={ang} material={m.rail}>
        <boxGeometry args={[len, 0.05, 0.05]} />
      </mesh>
      {Array.from({ length: Math.ceil(n / 3) + 1 }, (_, i) => {
        const k = Math.min(i * 3, n);
        const x = from[0] + run * k;
        const y = from[1] + rise * k;
        return <Box key={i} min={[x - 0.02, y, z[1] - 0.02]} max={[x + 0.02, y + 0.94, z[1] + 0.02]} material={m.rail} />;
      })}
    </group>
  );
}

function StairBlock({ m }: { m: Mats }) {
  const tex = useMemo(
    () => ({
      win: windows(5, 3, 21, 0.7),
      signs: [
        signTex('カラオケ', { bg: '#2a0f3a', fg: '#ff7ad9', glow: '#ff3ea5', w: 384, h: 192, size: 0.42 }),
        signTex('BAR 夜', { bg: '#0d1a33', fg: '#7af0ff', glow: '#46e8ff', w: 384, h: 192, size: 0.48 }),
        signTex('ラーメン', { bg: '#ffb347', fg: '#5a1a08', w: 384, h: 192, size: 0.42 }),
        signTex('♨ 湯', { bg: '#1c2a5a', fg: '#ffe6f4', glow: '#ff9ec4', w: 384, h: 192, size: 0.5 }),
        signTex('喫茶', { bg: '#f4e6d0', fg: '#7a2a1a', w: 384, h: 192, size: 0.5 }),
      ],
      door: signTex('2F', { bg: '#3a2a4a', fg: '#ffd9a0', w: 128, h: 128, size: 0.5 }),
    }),
    [],
  );
  return (
    <group>
      <Box min={[-11, PAVE, -6]} max={[-3.2, 10.2, -0.2]} material={m.plasterL} />
      <Box min={[-11.1, 10.2, -6.1]} max={[-3.1, 10.5, -0.1]} material={m.ridge} />
      <Plane position={[-7.1, 6.8, -0.18]} size={[7.0, 6.2]} map={tex.win} emissive={1.1} />
      {/* Doors at each landing. */}
      <Box min={[-4.3, 3.45, -0.22]} max={[-3.5, 5.4, -0.16]} material={m.darkWood} />
      <Plane position={[-3.9, 5.6, -0.15]} size={[0.3, 0.3]} map={tex.door} emissive={0.8} />
      <Box min={[-10.6, 6.7, -0.22]} max={[-9.8, 8.6, -0.16]} material={m.darkWood} />
      {/* Ground floor: a shuttered garage with a glow underneath. */}
      <Box min={[-9.0, PAVE, -0.25]} max={[-5.0, 2.6, -0.18]} material={m.metal} />
      <Plane position={[-7.0, 0.3, -0.16]} size={[4.0, 0.3]} map={tex.signs[2]} emissive={0.7} />
      {/* Switchback stairs up the front. */}
      <Stairs m={m} from={[-9.6, PAVE]} to={[-4.6, 3.42]} z={[-0.15, 0.95]} />
      <Box min={[-4.6, 3.32, -0.15]} max={[-3.3, 3.42, 0.95]} material={m.metal} />
      <Stairs m={m} from={[-4.6, 3.42]} to={[-9.6, 6.7]} z={[-0.15, 0.95]} />
      <Box min={[-10.8, 6.6, -0.15]} max={[-9.6, 6.7, 0.95]} material={m.metal} />
      <Box min={[-3.32, 3.42, 0.9]} max={[-3.28, 4.36, 0.94]} material={m.rail} />
      {/* Stacked signs on a pole at the corner. */}
      <Box min={[-3.62, 4.6, 1.15]} max={[-3.54, 10.0, 1.23]} material={m.rail} />
      {tex.signs.map((t, i) => (
        <group key={i} position={[-4.15, 5.1 + i * 0.95, 1.3]}>
          <mesh material={m.metal}>
            <boxGeometry args={[1.25, 0.66, 0.16]} />
          </mesh>
          <Plane position={[0, 0, 0.085]} size={[1.18, 0.6]} map={t} emissive={1.3} />
        </group>
      ))}
      <Vines from={[-10.8, 10.2, 0.0]} to={[-6.4, 10.2, 0.0]} n={14} length={[0.8, 3.2]} seed={4} />
      <Vines from={[-5.4, 10.2, 0.0]} to={[-3.3, 10.2, 0.0]} n={6} length={[0.6, 2.0]} seed={5} />
      {/* Pipes and cables down the wall. */}
      <Box min={[-10.7, PAVE, -0.2]} max={[-10.55, 10.2, -0.05]} material={m.metal} />
      <Box min={[-6.0, 7.2, -0.2]} max={[-5.9, 10.2, -0.1]} material={m.metal} />
      <Suspense fallback={null}>
        <Fit file="japanese/ac-stacked.glb" h={1.5} position={[-6.8, 7.0, -0.05]} />
        <Fit file="japanese/ac-a.glb" h={0.6} position={[-8.6, 9.0, -0.05]} />
        <Fit file="japanese/ac-a.glb" h={0.6} position={[-5.0, 1.6, -0.05]} />
        <Fit file="japanese/water-tank.glb" h={1.8} position={[-8.5, 10.5, -3]} />
        <Fit file="japanese/pothos-large.glb" h={0.7} position={[-4.4, 3.42, 0.4]} />
        <Fit file="japanese/potted-plant.glb" h={0.6} position={[-9.6, PAVE, 0.6]} />
        <Fit file="japanese/houseplant.glb" h={0.7} position={[-8.9, PAVE, 0.7]} />
        <Fit file="japanese/cat.glb" h={0.32} position={[-3.75, 3.42, 0.45]} rotation={[0, 0.5, 0]} />
        <Fit file="street/wall_lamp.glb" h={0.45} position={[-4.9, 4.9, -0.18]} />
      </Suspense>
    </group>
  );
}

/* ------------------------------------------------------------ the shop (right) */

function ShopBlock({ m }: { m: Mats }) {
  const tex = useMemo(
    () => ({
      inside: interior(9),
      win: windows(4, 2, 33, 0.8),
      blade: signTex('BAR月', { bg: '#0b1530', fg: '#9af6ff', glow: '#46e8ff', vertical: true }),
      fascia: signTex('おにぎり · 夜食', { bg: '#fff0dc', fg: '#a3182e', w: 512, h: 96, size: 0.6 }),
    }),
    [],
  );
  const laundry = useMemo(() => {
    const rand = mulberry32(4);
    return Array.from({ length: 5 }, (_, i) => ({ x: 4.2 + i * 0.75, c: ['#ffd1e3', '#bfe3ff', '#fff4c9', '#d7c8ff', '#ffffff'][i], h: 0.45 + rand() * 0.3 }));
  }, []);
  return (
    <group>
      <Box min={[3.2, PAVE, -6]} max={[11, 7.4, -0.3]} material={m.plasterR} />
      <Box min={[3.1, 7.4, -6.1]} max={[11.1, 7.7, -0.2]} material={m.ridge} />
      <Plane position={[5.7, 1.45, -0.28]} size={[4.4, 2.3]} map={tex.inside} basic emissive={1.1} />
      <Box min={[3.4, 2.6, -0.3]} max={[8.0, 3.05, -0.1]} material={m.darkWood} />
      <Plane position={[5.7, 2.82, -0.09]} size={[4.4, 0.4]} map={tex.fascia} emissive={0.9} />
      <Plane position={[6.9, 5.3, -0.28]} size={[6.6, 3.0]} map={tex.win} emissive={1.0} />
      {/* Balcony with laundry. */}
      <Box min={[3.4, 3.4, -0.3]} max={[10.6, 3.52, 0.8]} material={m.stone} />
      <Box min={[3.4, 3.52, 0.7]} max={[10.6, 4.4, 0.78]} material={m.metal} />
      <Vines from={[3.4, 7.4, -0.15]} to={[6.0, 7.4, -0.15]} n={8} length={[0.6, 2.2]} seed={6} />
      <Vines from={[3.5, 4.4, 0.8]} to={[4.4, 4.4, 0.8]} n={4} length={[0.5, 1.2]} seed={7} />
      <Cable a={[3.9, 4.9, 0.4]} b={[8.0, 4.9, 0.4]} sag={0.15} mat={m.cable} />
      {laundry.map((l) => (
        <mesh key={l.x} position={[l.x, 4.85 - l.h / 2, 0.4]}>
          <planeGeometry args={[0.5, l.h]} />
          <meshStandardMaterial color={l.c} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ))}
      <Plane position={[10.85, 5.0, 0.6]} size={[0.5, 2.4]} map={tex.blade} rotation={[0, -Math.PI / 2, 0]} emissive={1.3} />
      <Suspense fallback={null}>
        <Fit file="street/awning.glb" w={4.6} position={[5.7, 2.3, 0.1]} />
        <Fit file="street/vending_machine.glb" h={1.85} position={[9.0, PAVE, 0.4]} />
        <Fit file="kit/ac_unit.glb" h={0.7} position={[9.6, 3.52, 0.1]} />
        <Fit file="japanese/pothos-small.glb" h={0.45} position={[8.6, 3.52, 0.4]} />
        <Fit file="japanese/potted-plant.glb" h={0.7} position={[3.8, 3.52, 0.3]} />
        <Fit file="japanese/satellite-dish.glb" h={0.7} position={[7.5, 7.7, -1]} />
      </Suspense>
      <LightPool position={[5.7, PAVE + 0.01, 1.0]} size={4} scale={[1.4, 0.6]} color="#ffd08a" opacity={0.4} />
    </group>
  );
}

/* ------------------------------------------------------------ cherry tree */

export function BlossomTree({ position, seed = 7, scale = 1 }: { position: V3; seed?: number; scale?: number }) {
  const { branches, puffs } = useMemo(() => {
    const rand = mulberry32(seed);
    const branches: { from: THREE.Vector3; to: THREE.Vector3; r: number }[] = [];
    const tips: THREE.Vector3[] = [];
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, len);
      branches.push({ from, to, r });
      if (depth === 0) return tips.push(to);
      for (let k = 0; k < (depth >= 3 ? 3 : 2); k++) {
        const yaw = (k / 3) * Math.PI * 2 + rand() * 1.4;
        const d = new THREE.Vector3(Math.cos(yaw), 0.32 + rand() * 0.3, Math.sin(yaw) * 0.6).normalize();
        grow(to, d.lerp(dir, 0.3).normalize(), len * (0.66 + rand() * 0.15), r * 0.64, depth - 1);
      }
    };
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.15, 1, 0.05).normalize(), 2.2, 0.24, 4);
    const puffs: { p: THREE.Vector3; s: number; c: THREE.Color }[] = [];
    const shades = ['#ffc2dc', '#ff9cc8', '#ffe0ec', '#f584b8', '#ffb0d2'].map((c) => new THREE.Color(c));
    for (const tip of tips)
      for (let i = 0; i < 10; i++)
        puffs.push({
          p: tip.clone().add(new THREE.Vector3((rand() - 0.5) * 1.5, (rand() - 0.45) * 0.7, (rand() - 0.5) * 1.2)),
          s: 0.13 + rand() * 0.2,
          c: shades[Math.floor(rand() * shades.length)],
        });
    return { branches, puffs };
  }, [seed]);
  const canopy = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = canopy.current!;
    const mtx = new THREE.Matrix4();
    puffs.forEach((b, i) => {
      mtx.compose(b.p, new THREE.Quaternion(), new THREE.Vector3(b.s, b.s * 0.75, b.s));
      mesh.setMatrixAt(i, mtx);
      mesh.setColorAt(i, b.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [puffs]);
  return (
    <group position={position} scale={scale}>
      {branches.map((b, i) => {
        const mid = b.from.clone().add(b.to).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.to.clone().sub(b.from).normalize());
        return (
          <mesh key={i} position={mid} quaternion={q}>
            <cylinderGeometry args={[b.r * 0.66, b.r, b.from.distanceTo(b.to), 7]} />
            <meshStandardMaterial color="#3a2228" roughness={0.9} />
          </mesh>
        );
      })}
      <instancedMesh ref={canopy} args={[undefined, undefined, puffs.length]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.85} flatShading emissive="#ff5fa8" emissiveIntensity={0.25} />
      </instancedMesh>
      {/* A ring of stones round the trunk. */}
      <mesh position={[0, 0.08, 0]}>
        <torusGeometry args={[0.55, 0.1, 6, 14]} />
        <meshStandardMaterial color="#8a8094" roughness={0.9} />
      </mesh>
      <Petals height={5.2} radius={3.4} />
      <LightPool position={[0, 0.02, 0.6]} size={6} color="#ff7ab8" opacity={0.3} />
    </group>
  );
}

function Petals({ height, radius, count = 220 }: { height: number; radius: number; count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rand = mulberry32(77);
    return Array.from({ length: count }, () => ({
      x: (rand() - 0.5) * radius * 2.6,
      z: (rand() - 0.3) * radius * 1.8,
      y: rand() * height,
      speed: 0.22 + rand() * 0.25,
      phase: rand() * Math.PI * 2,
      spin: 1 + rand() * 3,
    }));
  }, [count, height, radius]);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      s.y -= s.speed * Math.min(dt, 0.1);
      if (s.y < 0.15) s.y += height;
      tmp.position.set(s.x + Math.sin(t * 0.7 + s.phase) * 0.35 + (height - s.y) * 0.25, s.y + 0.4, s.z + Math.cos(t * 0.5 + s.phase) * 0.2);
      tmp.rotation.set(t * s.spin + s.phase, t * s.spin * 0.7, s.phase);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} userData={{ noInk: true }}>
      <circleGeometry args={[0.045, 5]} />
      <meshBasicMaterial color="#ffc8e0" side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

/* ------------------------------------------------------------ vines */

/**
 * Strands of ivy hanging from a ledge: instanced leaves along wavy lines.
 * One draw call for all the leaves of a run.
 */
function Vines({ from, to, n, length, seed }: { from: V3; to: V3; n: number; length: [number, number]; seed: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const leaves = useMemo(() => {
    const rand = mulberry32(seed * 31 + 7);
    const out: { p: THREE.Vector3; r: THREE.Euler; s: number; c: THREE.Color }[] = [];
    const greens = ["#5fae5a", "#3f8a4e", "#7cc46a", "#2f6a44", "#8fd07a"].map((c) => new THREE.Color(c));
    const A = new THREE.Vector3(...from);
    const B = new THREE.Vector3(...to);
    for (let k = 0; k < n; k++) {
      const top = A.clone().lerp(B, (k + rand() * 0.8) / n);
      const len = length[0] + rand() * (length[1] - length[0]);
      const steps = Math.round(len / 0.07);
      const phase = rand() * 6;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        out.push({
          p: top.clone().add(new THREE.Vector3(Math.sin(t * 7 + phase) * 0.06, -t * len, 0.03 + rand() * 0.04)),
          r: new THREE.Euler(rand() * 0.8 - 0.4, rand() * 1.2 - 0.6, rand() * Math.PI * 2),
          s: (0.07 + rand() * 0.05) * (1 - t * 0.4),
          c: greens[Math.floor(rand() * greens.length)],
        });
      }
    }
    return out;
  }, [from, to, n, length, seed]);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const m4 = new THREE.Matrix4();
    leaves.forEach((l, i) => {
      m4.compose(l.p, new THREE.Quaternion().setFromEuler(l.r), new THREE.Vector3(l.s, l.s * 1.2, l.s));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, l.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [leaves]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, leaves.length]}>
      <circleGeometry args={[0.5, 6]} />
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} />
    </instancedMesh>
  );
}

/* ------------------------------------------------------------ the rest */

function StoneLantern({ position, m }: { position: V3; m: Mats }) {
  return (
    <group position={position}>
      <Box min={[-0.22, 0, -0.22]} max={[0.22, 0.12, 0.22]} material={m.stone} />
      <mesh position={[0, 0.45, 0]} material={m.stone}>
        <cylinderGeometry args={[0.08, 0.1, 0.65, 8]} />
      </mesh>
      <Box min={[-0.24, 0.78, -0.24]} max={[0.24, 0.84, 0.24]} material={m.stone} />
      <mesh position={[0, 0.98, 0]}>
        <boxGeometry args={[0.28, 0.26, 0.28]} />
        <meshBasicMaterial color="#ffc070" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.2, 0]} material={m.stone}>
        <coneGeometry args={[0.32, 0.22, 4]} />
      </mesh>
    </group>
  );
}

function LanternString({ a, b, sag, n, m }: { a: V3; b: V3; sag: number; n: number; m: Mats }) {
  const pts = useMemo(() => along(a, b, sag, n), [a, b, sag, n]);
  const colours = ['#ff4a2a', '#ffd9a0', '#ff7a5a', '#ffb347'];
  return (
    <group>
      <Cable a={a} b={b} sag={sag} r={0.012} mat={m.cable} />
      {pts.map((p, i) => (
        <Chochin key={i} position={[p.x, p.y - 0.25, p.z]} height={0.36} color={colours[i % colours.length]} />
      ))}
    </group>
  );
}

function Backdrop() {
  // Rows of distant buildings with lit windows, fading into the haze.
  const blocks = useMemo(() => {
    const rand = mulberry32(91);
    const out: { p: V3; s: V3; seed: number; neon?: string }[] = [];
    for (let row = 0; row < 3; row++) {
      const z = -12 - row * 9;
      for (let x = -34; x < 34; ) {
        const w = 3 + rand() * 5;
        const h = 6 + rand() * (8 + row * 6);
        out.push({ p: [x + w / 2, h / 2, z - rand() * 3], s: [w, h, 4], seed: Math.floor(rand() * 1000), neon: rand() > 0.6 ? ['#ff3ea5', '#46e8ff', '#ffb347', '#b04dff'][Math.floor(rand() * 4)] : undefined });
        x += w + 0.4 + rand() * 1.5;
      }
    }
    return out;
  }, []);
  const mats = useMemo(
    () =>
      blocks.map((b) => {
        const tex = windows(Math.max(2, Math.round(b.s[0] / 1.2)), Math.max(3, Math.round(b.s[1] / 1.6)), b.seed, 0.45);
        return new THREE.MeshStandardMaterial({ color: '#3a2a52', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.9 });
      }),
    [blocks],
  );
  return (
    <group>
      {blocks.map((b, i) => (
        <group key={i}>
          <mesh position={b.p} material={mats[i]}>
            <boxGeometry args={b.s} />
          </mesh>
          {b.neon && (
            <mesh position={[b.p[0] + b.s[0] / 2 - 0.4, b.p[1] + b.s[1] * 0.15, b.p[2] + 2.05]}>
              <boxGeometry args={[0.3, b.s[1] * 0.45, 0.05]} />
              <meshBasicMaterial color={b.neon} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

export function LookSet() {
  const m = useMats();
  return (
    <group>
      <Ground m={m} />
      <TeaHouse m={m} />
      <StairBlock m={m} />
      <ShopBlock m={m} />
      <BlossomTree position={[4.5, PAVE, 1.55]} />
      <StoneLantern position={[2.55, PAVE, 1.75]} m={m} />
      <Backdrop />
      {/* Strings of lanterns: one across the street towards us, one along the fronts. */}
      <LanternString a={[-3.4, 6.3, 1.3]} b={[7.5, 6.0, 9.5]} sag={0.9} n={9} m={m} />
      <LanternString a={[-11, 5.9, 1.6]} b={[-3.6, 6.1, 1.2]} sag={0.4} n={5} m={m} />
      {/* Cables from the pole. */}
      <Suspense fallback={null}>
        <Fit file="street/utility_pole.glb" h={8.6} position={[-2.75, PAVE, 2.0]} />
      </Suspense>
      <Cable a={[-2.75, 8.2, 2.0]} b={[-10.5, 9.4, -0.1]} sag={0.5} mat={m.cable} />
      <Cable a={[-2.75, 8.0, 2.0]} b={[10.5, 7.0, -0.2]} sag={1.1} mat={m.cable} />
      <Cable a={[-2.75, 7.8, 2.0]} b={[2.0, 9.0, 16]} sag={0.8} mat={m.cable} />
      <Cable a={[-2.75, 8.3, 2.0]} b={[-8.0, 9.5, 18]} sag={1.0} mat={m.cable} />
      <Cable a={[-2.75, 7.4, 2.0]} b={[-3.0, 5.9, -0.8]} sag={0.2} mat={m.cable} />
      {/* Light pools under the string. */}
      {along([-3.4, 6.3, 1.3], [7.5, 6.0, 9.5], 0.9, 9).map((p, i) => (
        <LightPool key={i} position={[p.x, 0.02, p.z]} size={2.2} color="#ffa060" opacity={0.25} />
      ))}
    </group>
  );
}
