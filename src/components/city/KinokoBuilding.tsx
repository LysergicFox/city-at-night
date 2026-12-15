import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Static } from './Static';
import { BudgetLight } from './lights';
import type { Block } from '../../data/layout';
import {
  EVIDENCE,
  GOALS,
  goalSpecies,
  jarSpecies,
  speciesOfDay,
  topBenefit,
  type Goal,
  type MushroomData,
  type Species,
} from '../../data/mushrooms/pick';
import { JA_SANS, JA_SERIF, textTexture } from './textures';
import { Label } from './Label';
import { Prop } from './Prop';
import { Warm } from './warm';
import { Box, Wall, type V3 } from './primitives';
import { FxOnly, LightPool } from './fx';
import { discover } from '../../lib/eggs';
import { brew, clink, flush, playAt, puff, sparkle, whoosh } from '../../lib/sound/sfx';
import { HitBox, popup, useEmitter, useHotspot, worldPos } from './toys';

/**
 * Kinoko-dō きのこ堂, the mushroom building (docs/DESIGN.md §4.2): an
 * apothecary at street level and a grow farm in the basement, down a
 * stairwell in the back right corner.
 *
 * Coordinates are relative to the building origin: shop-floor centre,
 * footprint x ∈ [-3.5, 3.5], z ∈ [-4, 4], front door facing +z.
 * Shop y ∈ [0, 3.6]; the farm floor is at y = FARM_Y.
 *
 * The 3D pieces drive the HTML widgets in the content panel (one source of
 * state): jars open the jar cards, tonic buttons check the radios, the day
 * sign flips its <details>, rack species open their rack cards.
 */

const W = 3.5;
const D = 4;
const UPPER_Y = 3.6;
const ROOF_Y = 7.2;
export const FARM_Y = -3.6;
const SLAB = 0.2;
const IN = 0.18; // wall thickness: inner faces at ±(W - IN), ±(D - IN)
const TEAL = '#38f0d0';
const VIOLET = '#a46bff';
const SANS = 'ui-sans-serif, system-ui, sans-serif';

/** The stairwell down to the farm, cut out of the shop floor (and the street's ground plane). */
export const KINOKO_STAIRWELL = { x: [2.3, W - IN] as [number, number], z: [-D + IN, 0.2] as [number, number] };

interface Props {
  block: Block;
  data: MushroomData;
  showLabel: boolean;
  labelLayer: React.RefObject<HTMLDivElement>;
  /** The visitor is heading to the market or this building: load the shop's models. */
  near: boolean;
  /** The camera is inside (the interior route): hotspots work, the farm loads. */
  inside: boolean;
}

const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function KinokoBuilding({ block: b, data, showLabel, labelLayer, near, inside }: Props) {
  // Latches, so nothing pops out on the way back out.
  const [detail, setDetail] = useState(near);
  useEffect(() => {
    if (near) setDetail(true);
  }, [near]);
  const [farm, setFarm] = useState(inside);
  useEffect(() => {
    if (inside) setFarm(true);
  }, [inside]);

  const mats = useMemo(
    () => ({
      exterior: std('#161a1c', 0.9),
      trim: std('#1c1410', 0.8),
      plaster: std('#2e4437', 0.95),
      wainscot: std('#3a2416', 0.6),
      floor: std('#40291a', 0.6),
      ceiling: std('#16120f', 0.9),
      concrete: std('#33373a', 0.95),
      farmFloor: std('#232a27', 0.45, 0.1),
      steel: std('#8a9096', 0.4, 0.7),
      brass: std('#c9a24a', 0.35, 0.9),
      stair: std('#7a5232', 0.6),
      awning: std('#16362e', 0.9),
      glass: new THREE.MeshStandardMaterial({ color: '#bff8ec', transparent: true, opacity: 0.16, roughness: 0.1, side: THREE.DoubleSide }),
      teal: glow(TEAL),
      violet: glow(VIOLET),
      warm: glow('#ffd59a'),
      led: glow('#eafff8'),
    }),
    [],
  );

  return (
    <group position={[b.x, 0, b.z]}>
      <Static>
        <Shell mats={mats} />
        <Exterior mats={mats} detail={detail} />
        <Apothecary data={data} mats={mats} detail={detail} inside={inside} live={near} />
        <Stairwell mats={mats} />
        <Farm data={data} mats={mats} detail={farm} inside={inside} />
        <Label block={b} y={ROOF_Y + 1.6} visible={showLabel} portal={labelLayer} />
      </Static>
    </group>
  );
}

type Mats = Record<
  | 'exterior'
  | 'trim'
  | 'plaster'
  | 'wainscot'
  | 'floor'
  | 'ceiling'
  | 'concrete'
  | 'farmFloor'
  | 'steel'
  | 'brass'
  | 'stair'
  | 'awning'
  | 'glass'
  | 'teal'
  | 'violet'
  | 'warm'
  | 'led',
  THREE.Material
>;

/** A canvas texture drawn by hand (wrapped text and the like). */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Draws text wrapped to `width`; returns the y after the last line. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lh: number, maxLines = 6) {
  const words = text.split(' ');
  let line = '';
  let n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > width && line) {
      g.fillText(line, x, y);
      y += lh;
      line = w;
      if (++n >= maxLines - 1) break;
    } else line = test;
  }
  if (line) {
    g.fillText(line, x, y);
    y += lh;
  }
  return y;
}

/* ------------------------------------------------------------ shell */

function Shell({ mats }: { mats: Mats }) {
  const S = KINOKO_STAIRWELL;
  const shop: [number, number] = [0, UPPER_Y];
  const upper: [number, number] = [UPPER_Y, ROOF_Y];
  const farm: [number, number] = [FARM_Y, -SLAB];
  const growTex = useMemo(
    () =>
      canvasTex(256, 192, (g) => {
        const grad = g.createLinearGradient(0, 0, 0, 192);
        grad.addColorStop(0, '#d8a0ff');
        grad.addColorStop(1, '#7a2ab8');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 192);
        // Shelves of blocks behind the glass, in silhouette.
        for (let r = 0; r < 3; r++) {
          const y = 52 + r * 56;
          g.fillStyle = '#1a0a22';
          g.fillRect(0, y, 256, 6);
          for (let i = 0; i < 7; i++) {
            g.fillStyle = '#f2e8ff';
            g.fillRect(14 + i * 34 + (r % 2) * 10, y - 26, 20, 26);
          }
        }
      }),
    [],
  );
  return (
    <group>
      {/* Shop floor, with the stairwell cut out of the back right corner */}
      <Box min={[-W, -SLAB, -D]} max={[S.x[0], 0.02, D]} material={mats.floor} />
      <Box min={[S.x[0], -SLAB, S.z[1]]} max={[W, 0.02, D]} material={mats.floor} />
      {/* Ceiling (the closed upper floor) and roof */}
      <Box min={[-W, UPPER_Y - 0.2, -D]} max={[W, UPPER_Y, D]} material={mats.ceiling} />
      <Box min={[-W - 0.2, ROOF_Y, -D - 0.2]} max={[W + 0.2, ROOF_Y + 0.25, D + 0.4]} material={mats.trim} />

      {/* Back and side walls */}
      <Wall axis="z" at={-D} out={-1} a={[-W, W]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={-D} out={-1} a={[-W, W]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      <Wall axis="x" at={-W} out={-1} a={[-D, D]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="x" at={-W} out={-1} a={[-D, D]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      <Wall axis="x" at={W} out={1} a={[-D, D]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="x" at={W} out={1} a={[-D, D]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      {/* Wainscot */}
      <Box min={[-W + IN, 0, -D + IN]} max={[-W + IN + 0.02, 1.0, D - IN]} material={mats.wainscot} />
      <Box min={[-W + IN, 0, -D + IN]} max={[S.x[0], 1.0, -D + IN + 0.02]} material={mats.wainscot} />
      <Box min={[W - IN - 0.02, 0, S.z[1]]} max={[W - IN, 1.0, D - IN]} material={mats.wainscot} />

      {/* Front: a door (|x| < 1), a shop window on the right; two grow-lit windows upstairs */}
      <Wall axis="z" at={D} out={1} a={[-W, -1]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[-1, 1]} y={[2.6, UPPER_Y]} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[1, 1.4]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[3, W]} y={shop} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[1.4, 3]} y={[0, 0.9]} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[1.4, 3]} y={[2.4, UPPER_Y]} outer={mats.exterior} inner={mats.plaster} />
      <mesh position={[2.2, 1.65, D - 0.09]} material={mats.glass}>
        <planeGeometry args={[1.6, 1.5]} />
      </mesh>
      <Wall axis="z" at={D} out={1} a={[-W, -2.6]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      <Wall axis="z" at={D} out={1} a={[-0.6, 0.6]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      <Wall axis="z" at={D} out={1} a={[2.6, W]} y={upper} outer={mats.exterior} inner={mats.exterior} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Wall axis="z" at={D} out={1} a={s < 0 ? [-2.6, -0.6] : [0.6, 2.6]} y={[UPPER_Y, 4.6]} outer={mats.exterior} inner={mats.exterior} />
          <Wall axis="z" at={D} out={1} a={s < 0 ? [-2.6, -0.6] : [0.6, 2.6]} y={[6.2, ROOF_Y]} outer={mats.exterior} inner={mats.exterior} />
          <mesh position={[s * 1.6, 5.4, D - 0.14]}>
            <planeGeometry args={[2, 1.6]} />
            <meshBasicMaterial map={growTex} toneMapped={false} color="#c8a0e0" />
          </mesh>
          <Box min={[s * 1.6 - 0.03, 4.6, D - 0.12]} max={[s * 1.6 + 0.03, 6.2, D - 0.06]} material={mats.trim} />
        </group>
      ))}

      {/* The basement farm: concrete walls and a sealed floor */}
      <Box min={[-W, FARM_Y - 0.1, -D]} max={[W, FARM_Y, D]} material={mats.farmFloor} />
      <Box min={[-W, farm[0], -D]} max={[-W + IN, farm[1], D]} material={mats.concrete} />
      <Box min={[W - IN, farm[0], -D]} max={[W, farm[1], D]} material={mats.concrete} />
      <Box min={[-W, farm[0], -D]} max={[W, farm[1], -D + IN]} material={mats.concrete} />
      <Box min={[-W, farm[0], D - IN]} max={[W, farm[1], D]} material={mats.concrete} />
    </group>
  );
}

/* ------------------------------------------------------------ exterior */

function Exterior({ mats, detail }: { mats: Mats; detail: boolean }) {
  const signTex = useMemo(
    () =>
      textTexture([{ text: 'きのこ堂', size: 0.6, color: '#e6fff8', font: JA_SERIF, weight: '700' }], {
        width: 640,
        height: 160,
        bg: '#06120f',
        glow: TEAL,
      }),
    [],
  );
  const kanbanTex = useMemo(
    () =>
      textTexture([{ text: '菌活・生薬', size: 0.16, color: '#f2e8ff', font: JA_SANS, weight: '700' }], {
        width: 128,
        height: 640,
        bg: '#140a1e',
        vertical: true,
        glow: VIOLET,
      }),
    [],
  );
  const openTex = useMemo(
    () => textTexture([{ text: '営業中', size: 0.5, color: '#2a1d14', font: JA_SERIF }], { width: 256, height: 96, bg: '#e8dcc2' }),
    [],
  );
  return (
    <group>
      {/* Neon shop sign over the awning */}
      <mesh position={[0, 3.12, D + 0.08]}>
        <planeGeometry args={[2.4, 0.6]} />
        <meshBasicMaterial map={signTex} toneMapped={false} />
      </mesh>
      {(
        [
          [[-1.24, 2.8, D + 0.05], [1.24, 2.84, D + 0.1]],
          [[-1.24, 3.4, D + 0.05], [1.24, 3.44, D + 0.1]],
          [[-1.24, 2.8, D + 0.05], [-1.2, 3.44, D + 0.1]],
          [[1.2, 2.8, D + 0.05], [1.24, 3.44, D + 0.1]],
        ] as [V3, V3][]
      ).map(([min, max], i) => (
        <Box key={i} min={min} max={max} material={mats.teal} />
      ))}
      {/* Canvas awning over the door and window */}
      <mesh position={[0.95, 2.6, D + 0.42]} rotation-x={0.32} material={mats.awning}>
        <boxGeometry args={[4.5, 0.04, 0.9]} />
      </mesh>
      <Box min={[-1.3, 2.38, D + 0.82]} max={[3.2, 2.44, D + 0.86]} material={mats.teal} />

      {/* Vertical kanban left of the door */}
      <group position={[-2.3, 1.75, D + 0.12]}>
        <mesh>
          <boxGeometry args={[0.42, 1.9, 0.1]} />
          <meshBasicMaterial map={kanbanTex} toneMapped={false} />
        </mesh>
        <Box min={[-0.23, -0.97, -0.07]} max={[0.23, 0.97, -0.05]} material={mats.violet} />
      </group>
      <mesh position={[1.2, 1.2, D + 0.02]}>
        <planeGeometry args={[0.36, 0.14]} />
        <meshStandardMaterial map={openTex} roughness={1} />
      </mesh>

      {/* Neon mushroom between the upstairs windows */}
      <NeonMushroom position={[0, 5.15, D + 0.08]} mats={mats} />

      {/* Roof trim */}
      <Box min={[-W - 0.2, ROOF_Y + 0.25, D + 0.38]} max={[W + 0.2, ROOF_Y + 0.33, D + 0.46]} material={mats.teal} />
      <Box min={[-W - 0.25, ROOF_Y + 0.25, -D - 0.25]} max={[-W - 0.17, ROOF_Y + 0.33, D + 0.46]} material={mats.violet} />
      <Box min={[W + 0.17, ROOF_Y + 0.25, -D - 0.25]} max={[W + 0.25, ROOF_Y + 0.33, D + 0.46]} material={mats.violet} />

      <FxOnly>
        <LightPool position={[0, 0.02, D + 1.2]} size={2.4} scale={[1.6, 1]} color={TEAL} opacity={0.4} />
        <LightPool position={[2.2, 0.02, D + 1.0]} size={2} scale={[1.2, 0.8]} color="#ffb36b" opacity={0.35} />
      </FxOnly>

      {detail && (
        <Warm>
          {/* Logs and a planter by the door */}
          <Prop src="kinoko/shiitake.glb" position={[-1.45, 0, D + 0.45]} rotation={[0, 0.5, 0]} />
          <Prop src="kinoko/reishi.glb" position={[3.15, 0, D + 0.4]} rotation={[0, -0.4, 0]} />
          <GlowCaps position={[-1.75, 0, D + 0.25]} count={5} />
          <GlowCaps position={[3.3, 0, D + 0.7]} count={4} color={VIOLET} seed={4} />
        </Warm>
      )}
    </group>
  );
}

/** A neon outline of a mushroom: cap and gills in teal, stem in violet. */
function NeonMushroom({ position, mats }: { position: V3; mats: Mats }) {
  const geos = useMemo(() => {
    const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const cap: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (Math.PI * i) / 24;
      cap.push(V(-Math.cos(a) * 0.55, 0.1 + Math.sin(a) * 0.42));
    }
    const tube = (pts: THREE.Vector3[], r = 0.022) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 6, false);
    return {
      cap: [tube(cap), tube([V(-0.55, 0.1), V(-0.3, 0.04), V(0, 0.07), V(0.3, 0.04), V(0.55, 0.1)])],
      stem: [
        tube([V(-0.12, 0.05), V(-0.15, -0.35), V(-0.2, -0.62)]),
        tube([V(0.12, 0.05), V(0.15, -0.35), V(0.2, -0.62)]),
        tube([V(-0.28, -0.62), V(0.28, -0.62)]),
      ],
      spots: [
        [-0.25, 0.32, 0.06],
        [0.12, 0.42, 0.07],
        [0.32, 0.22, 0.05],
      ] as [number, number, number][],
    };
  }, []);
  return (
    <group position={position}>
      {geos.cap.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.teal} />
      ))}
      {geos.stem.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.violet} />
      ))}
      {geos.spots.map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0]} material={mats.violet}>
          <torusGeometry args={[r, 0.015, 6, 20]} />
        </mesh>
      ))}
    </group>
  );
}

/** A little cluster of glowing mushrooms (bioluminescent accents). */
function GlowCaps({ position, count = 5, color = TEAL, seed = 1, scale = 1 }: { position: V3; count?: number; color?: string; seed?: number; scale?: number }) {
  const caps = useMemo(() => {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: count }, () => {
      const r = 0.02 + rnd() * 0.035;
      return { x: (rnd() - 0.5) * 0.25, z: (rnd() - 0.5) * 0.25, r, h: r * (1.2 + rnd() * 1.6), tilt: (rnd() - 0.5) * 0.5 };
    });
  }, [count, seed]);
  const cap = useMemo(() => new THREE.MeshBasicMaterial({ color, toneMapped: false }), [color]);
  const stem = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d8fff4', toneMapped: false }), []);
  return (
    <group position={position} scale={scale}>
      {caps.map((c, i) => (
        <group key={i} position={[c.x, 0, c.z]} rotation-z={c.tilt}>
          <mesh position-y={c.h / 2} material={stem}>
            <cylinderGeometry args={[c.r * 0.18, c.r * 0.24, c.h, 6]} />
          </mesh>
          <mesh position-y={c.h} material={cap}>
            <sphereGeometry args={[c.r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ the apothecary */

// The jar cabinet (kinoko/jar_cabinet.py) stands against the back wall.
const CAB: V3 = [-0.8, 0, -D + IN + 0.23];
const SLOT_X = [-0.7875, -0.2625, 0.2625, 0.7875];
const SHELF_Y = [1.25, 1.72, 2.19];

function Apothecary({ data, mats, detail, inside, live }: { data: MushroomData; mats: Mats; detail: boolean; inside: boolean; live: boolean }) {
  return (
    <group>
      {!detail && <Box min={[CAB[0] - 1.1, 0, -D + IN]} max={[CAB[0] + 1.1, 2.5, -D + IN + 0.42]} material={mats.wainscot} />}
      <DaySign3D data={data} mats={mats} enabled={inside} />
      {/* A short counter under the sign */}
      <Box min={[0.55, 0, -D + IN]} max={[2.1, 0.92, -D + IN + 0.5]} material={mats.wainscot} />
      <Box min={[0.5, 0.92, -D + IN]} max={[2.15, 0.97, -D + IN + 0.56]} material={mats.trim} />
      <Railing mats={mats} />
      {/* Pendant lamps */}
      {[
        [-0.8, -1.6],
        [1.3, 0.9],
      ].map(([x, z]) => (
        <group key={x} position={[x, UPPER_Y - 0.2, z]}>
          <mesh position-y={-0.35} material={mats.trim}>
            <cylinderGeometry args={[0.006, 0.006, 0.7, 4]} />
          </mesh>
          <mesh position-y={-0.78} material={mats.brass}>
            <coneGeometry args={[0.2, 0.18, 20, 1, true]} />
          </mesh>
          <mesh position-y={-0.84} material={mats.warm}>
            <sphereGeometry args={[0.07, 12, 8]} />
          </mesh>
        </group>
      ))}
      <GlowCaps position={[-W + IN + 0.25, 0, 1.4]} count={6} />
      <GlowCaps position={[0.75, 0.97, -D + IN + 0.25]} count={4} color={VIOLET} seed={7} scale={0.7} />
      <BudgetLight position={[0, 2.9, 0.4]} color="#ffb36b" intensity={live ? 22 : 0} distance={11} decay={2} />
      <BudgetLight position={[-1.6, 2.2, -1.8]} color={TEAL} intensity={live ? 5 : 0} distance={5} decay={2} />
      <FxOnly>
        <LightPool position={[CAB[0], 0.015, -2.9]} size={2} scale={[1.4, 0.6]} color={TEAL} opacity={0.35} />
        <LightPool position={[-2.5, 0.015, -0.6]} size={2} scale={[0.8, 1.3]} color={VIOLET} opacity={0.35} />
      </FxOnly>

      {detail && (
        <Warm>
          <Prop src="kinoko/jar_cabinet.glb" position={CAB} />
          <JarWall3D data={data} enabled={inside} />
          <Puffball position={[CAB[0] + 0.78, 1.0, CAB[2] + 0.05]} enabled={inside} />
          <TonicMachine3D data={data} enabled={inside} live={live} />
          <Portal3D enabled={inside} live={live} />
          {/* On the counter: cordyceps under glass and a spare jar */}
          <group position={[0.85, 0.97, -D + IN + 0.28]}>
            <Prop src="kinoko/cordyceps.glb" />
            <GlassJar r={0.06} h={0.14} />
          </group>
          <group position={[1.85, 1.01, -D + IN + 0.28]} rotation-y={0.4}>
            <Prop src="kinoko/apothecary_jar.glb" />
            <GlassJar r={0.078} h={0.26} />
          </group>
        </Warm>
      )}
    </group>
  );
}

/** A glass jar wall drawn in code (no glass in bakes: docs/MODEL_GUIDELINES.md). */
function GlassJar({ r, h, tint = '#dff8f0' }: { r: number; h: number; tint?: string }) {
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: tint,
        transparent: true,
        opacity: 0.2,
        roughness: 0.05,
        clearcoat: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [tint],
  );
  return (
    <mesh position-y={h / 2} material={mat} raycast={() => null}>
      <cylinderGeometry args={[r, r, h, 24, 1, true]} />
    </mesh>
  );
}

/** Brass railing along the open side of the stairwell. */
function Railing({ mats }: { mats: Mats }) {
  const S = KINOKO_STAIRWELL;
  const x = S.x[0] - 0.03;
  const zs = [S.z[0] + 0.05, -2.4, -1.1, S.z[1]];
  return (
    <group>
      {zs.map((z) => (
        <mesh key={z} position={[x, 0.48, z]} material={mats.brass}>
          <cylinderGeometry args={[0.02, 0.02, 0.96, 8]} />
        </mesh>
      ))}
      <Box min={[x - 0.03, 0.94, S.z[0]]} max={[x + 0.03, 0.99, S.z[1] + 0.02]} material={mats.brass} />
    </group>
  );
}

/* ------------------------------------------------------------ mushroom of the day */

function DaySign3D({ data, mats, enabled }: { data: MushroomData; mats: Mats; enabled: boolean }) {
  const today = useMemo(() => speciesOfDay(data.species, new Date()), [data.species]);
  const [flipped, setFlipped] = useState(false);
  const frame = useRef(0);
  useFrame(() => {
    if (++frame.current % 10) return;
    const open = document.querySelector<HTMLDetailsElement>('.day-sign')?.open ?? false;
    if (open !== flipped) setFlipped(open);
  });
  const tex = useMemo(() => {
    if (!today) return null;
    if (!flipped) {
      return textTexture(
        [
          { text: '今日のきのこ', size: 0.1, color: VIOLET },
          { text: today.ja ?? today.name, size: Math.min(0.3, 1.1 / [...(today.ja ?? today.name)].length), color: '#e6fff8' },
          { text: today.name, size: 0.11, color: TEAL, font: SANS },
        ],
        { width: 512, height: 340, bg: '#06120f', glow: TEAL },
      );
    }
    const b = topBenefit(today);
    return canvasTex(512, 340, (g) => {
      g.fillStyle = '#06120f';
      g.fillRect(0, 0, 512, 340);
      g.textAlign = 'center';
      g.shadowColor = TEAL;
      g.shadowBlur = 10;
      g.fillStyle = TEAL;
      g.font = `700 34px ${SANS}`;
      g.fillText(today.name, 256, 56);
      g.fillStyle = '#e6fff8';
      g.font = `26px ${SANS}`;
      const y = wrap(g, b?.claim ?? "A forager's find: see its card for how to identify it.", 256, 118, 440, 34, 5);
      if (b) {
        g.fillStyle = EVIDENCE[b.evidence].colour;
        g.font = `600 22px ${SANS}`;
        g.fillText(EVIDENCE[b.evidence].label, 256, Math.min(310, y + 18));
      }
    });
  }, [today, flipped]);
  const { hovered, handlers } = useHotspot(() => {
    const card = document.querySelector<HTMLDetailsElement>('.day-sign');
    if (card) card.open = !card.open;
    else setFlipped((f) => !f);
  }, enabled);
  if (!tex) return null;
  return (
    <group position={[1.33, 2.25, -D + IN + 0.01]}>
      <mesh {...handlers}>
        <planeGeometry args={[1.4, 0.93]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {(
        [
          [[-0.74, 0.47, 0], [0.74, 0.51, 0.05]],
          [[-0.74, -0.51, 0], [0.74, -0.47, 0.05]],
          [[-0.74, -0.51, 0], [-0.7, 0.51, 0.05]],
          [[0.7, -0.51, 0], [0.74, 0.51, 0.05]],
        ] as [V3, V3][]
      ).map(([min, max], i) => (
        <Box key={i} min={min} max={max} material={hovered ? mats.warm : mats.violet} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ the jar wall */

/** Jars opened from the shelf this visit (all of them finds an egg). */
const jarsOpened = new Set<string>();

function JarWall3D({ data, enabled }: { data: MushroomData; enabled: boolean }) {
  const jars = useMemo(() => jarSpecies(data.species), [data.species]);
  // Which jar cards are open in the panel: those jars stand pulled out.
  const [open, setOpen] = useState('');
  const frame = useRef(0);
  useFrame(() => {
    if (++frame.current % 10) return;
    const ids = [...document.querySelectorAll<HTMLDetailsElement>('.jar-card[open]')].map((d) => d.id.replace(/^jar-/, '')).join(',');
    if (ids !== open) setOpen(ids);
  });
  const openSet = useMemo(() => new Set(open.split(',')), [open]);
  // Bottom shelf first, then up; spare slots get unlabelled jars.
  const slots = SHELF_Y.flatMap((y) => SLOT_X.map((x) => [CAB[0] + x, y + 0.042, CAB[2] + 0.01] as V3));
  return (
    <group>
      {slots.map((p, i) =>
        jars[i] ? (
          <Jar key={jars[i].id} s={jars[i]} position={p} out={openSet.has(jars[i].id)} enabled={enabled} total={jars.length} />
        ) : (
          <group key={i} position={p}>
            <Prop src="kinoko/apothecary_jar.glb" />
            <GlassJar r={0.078} h={0.26} />
          </group>
        ),
      )}
    </group>
  );
}

function Jar({ s, position, out, enabled, total }: { s: Species; position: V3; out: boolean; enabled: boolean; total: number }) {
  const ref = useRef<THREE.Group>(null);
  const label = useMemo(
    () =>
      textTexture(
        [
          { text: s.ja ?? s.name, size: s.ja && s.ja.length > 4 ? 0.22 : 0.3, color: '#2a1d14', font: JA_SERIF },
          { text: s.name, size: 0.13, color: '#6a3a1a', font: SANS, weight: '700' },
        ],
        { width: 192, height: 160, bg: '#efe4c8' },
      ),
    [s],
  );
  const fill = useMemo(() => new THREE.MeshStandardMaterial({ color: s.colour, roughness: 0.9 }), [s.colour]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.exp(-dt * 8);
    g.position.z += ((out ? 0.3 : 0) - g.position.z) * k;
    g.position.y += ((out ? 0.08 : 0) - g.position.y) * k;
  });
  const { handlers } = useHotspot(() => {
    const p = worldPos(ref.current, 0.35);
    const card = document.getElementById(`jar-${s.id}`) as HTMLDetailsElement | null;
    const opening = !(card?.open ?? out);
    if (card) card.open = opening;
    if (opening) {
      playAt(clink, p.x, p.y, p.z, { ref: 0.6 });
      popup(s.ja ?? s.name, p, s.colour, 0.035);
      jarsOpened.add(s.id);
      if (jarsOpened.size >= total) discover('jars');
    }
  }, enabled);
  return (
    <group position={position}>
      <group ref={ref} {...handlers}>
        <Prop src="kinoko/apothecary_jar.glb" />
        <mesh position-y={0.075} material={fill}>
          <cylinderGeometry args={[0.068, 0.068, 0.11, 20]} />
        </mesh>
        <GlassJar r={0.078} h={0.26} tint={s.colour} />
        <mesh position={[0, 0.16, 0.081]}>
          <planeGeometry args={[0.1, 0.083]} />
          <meshStandardMaterial map={label} roughness={0.95} />
        </mesh>
        <HitBox size={[0.18, 0.3, 0.18]} position={[0, 0.13, 0]} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------ the puffball */

function Puffball({ position, enabled }: { position: V3; enabled: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const squash = useRef(1);
  const [clouds, setClouds] = useState<number[]>([]);
  const { handlers } = useHotspot(() => {
    discover('puffball');
    squash.current = 0;
    const p = worldPos(ref.current, 0.3);
    playAt(puff, p.x, p.y, p.z, { ref: 0.6 });
    popup('ぽふっ', p, '#f2ead8', 0.035);
    setClouds((c) => [...c.slice(-2), Date.now()]);
  }, enabled);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    squash.current = Math.min(1, squash.current + dt * 2.5);
    const s = squash.current;
    // Squashes flat, then springs back with a wobble.
    const y = s < 0.15 ? 1 - s * 2 : 1 - 0.3 * Math.exp(-(s - 0.15) * 6) * Math.cos((s - 0.15) * 30);
    g.scale.set(1 + (1 - y) * 0.4, y, 1 + (1 - y) * 0.4);
  });
  return (
    <group position={position}>
      <group ref={ref} {...handlers}>
        <Prop src="kinoko/puffball.glb" />
        <HitBox size={[0.3, 0.25, 0.3]} position={[0, 0.12, 0]} />
      </group>
      {clouds.map((id) => (
        <SporeCloud key={id} origin={[0, 0.22, 0]} onDone={() => setClouds((c) => c.filter((x) => x !== id))} />
      ))}
    </group>
  );
}

/** A puff of spores drifting up and out, fading away. */
function SporeCloud({ origin, color = '#efe6c8', count = 80, onDone }: { origin: V3; color?: string; count?: number; onDone: () => void }) {
  const age = useRef(0);
  const { geo, vel } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 0.08;
      pos[i * 3 + 1] = Math.random() * 0.04;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
      vel[i * 3] = (Math.random() - 0.5) * 0.7;
      vel[i * 3 + 1] = 0.15 + Math.random() * 0.6;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo, vel };
  }, [count]);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color, size: 0.018, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
    [color],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame((_, dt) => {
    age.current += dt;
    const a = age.current / 2.4;
    if (a >= 1) {
      onDone();
      return;
    }
    const p = geo.attributes.position.array as Float32Array;
    const drag = Math.exp(-dt * 2.2);
    for (let i = 0; i < p.length; i++) {
      p[i] += vel[i] * dt;
      vel[i] *= drag;
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 0.9 * (1 - a);
  });
  return <points geometry={geo} material={mat} position={origin} raycast={() => null} />;
}

/* ------------------------------------------------------------ the tonic brewer */

// Against the right wall by the door, facing into the shop (tonic_machine.py).
const TONIC_X = [-0.24, -0.12, 0, 0.12, 0.24];

function TonicMachine3D({ data, enabled, live }: { data: MushroomData; enabled: boolean; live: boolean }) {
  const machine = useRef<THREE.Group>(null);
  const card = useRef<THREE.Group>(null);
  const globe = useRef<THREE.Mesh>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const printT = useRef(1);
  const g = GOALS.find((x) => x.id === goal);

  // Follow the HTML radios (pressed here or in the panel).
  useEffect(() => {
    const sync = () => {
      const checked = document.querySelector<HTMLInputElement>('.tonic-radio:checked');
      setGoal(checked ? (checked.id.replace(/^tonic-/, '') as Goal) : null);
    };
    const pick = (e: Event) => {
      if (!(e.target as Element | null)?.classList?.contains('tonic-radio')) return;
      sync();
      printT.current = 0;
      const p = worldPos(machine.current, 0.8);
      playAt(brew, p.x, p.y, p.z);
    };
    sync();
    document.addEventListener('change', pick);
    document.addEventListener('astro:page-load', sync);
    return () => {
      document.removeEventListener('change', pick);
      document.removeEventListener('astro:page-load', sync);
    };
  }, []);

  const screenTex = useMemo(
    () =>
      canvasTex(384, 160, (c) => {
        c.fillStyle = '#06080c';
        c.fillRect(0, 0, 384, 160);
        c.textAlign = 'center';
        c.shadowBlur = 12;
        if (!g) {
          c.shadowColor = c.fillStyle = TEAL;
          c.font = `700 36px ${JA_SANS}`;
          c.fillText('目的をえらぶ', 192, 66);
          c.font = `600 22px ${SANS}`;
          c.fillText('CHOOSE A GOAL', 192, 112);
          return;
        }
        c.shadowColor = c.fillStyle = g.colour;
        c.font = `700 52px ${JA_SANS}`;
        c.fillText(g.ja, 192, 72);
        c.font = `600 24px ${SANS}`;
        c.fillText(`${g.en.toUpperCase()} TONIC`, 192, 120);
      }),
    [g],
  );
  const cardTex = useMemo(() => {
    if (!g) return null;
    const list = goalSpecies(data.species, g.id).slice(0, 4);
    return canvasTex(256, 352, (c) => {
      c.fillStyle = '#fffdf6';
      c.fillRect(0, 0, 256, 352);
      c.fillStyle = g.colour;
      c.fillRect(0, 0, 256, 10);
      c.textAlign = 'center';
      c.fillStyle = '#2a1d14';
      c.font = `700 40px ${JA_SERIF}`;
      c.fillText(g.ja, 128, 62);
      c.font = `600 18px ${SANS}`;
      c.fillText(`${g.en} tonic`, 128, 90);
      c.textAlign = 'left';
      list.forEach((s, i) => {
        const y = 134 + i * 46;
        const b = topBenefit(s);
        c.fillStyle = '#2a1d14';
        c.font = `700 19px ${SANS}`;
        c.fillText(s.name, 20, y);
        if (b) {
          c.fillStyle = EVIDENCE[b.evidence].colour;
          c.fillRect(20, y + 8, 10, 10);
          c.fillStyle = '#6a5a4a';
          c.font = `15px ${SANS}`;
          c.fillText(EVIDENCE[b.evidence].label, 36, y + 18);
        }
      });
      c.textAlign = 'center';
      c.fillStyle = '#8a6a4a';
      c.font = `14px ${SANS}`;
      c.fillText('Not medical advice', 128, 336);
    });
  }, [g, data.species]);

  useFrame(({ clock }, dt) => {
    printT.current = Math.min(1, printT.current + dt * 0.7);
    const t = printT.current;
    if (card.current) card.current.scale.y = Math.max(0.01, THREE.MathUtils.smoothstep(t, 0.55, 1));
    const m = globe.current?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = 0.1 + (t < 0.6 ? 0.2 + 0.12 * Math.sin(clock.elapsedTime * 18) : 0.05 * Math.sin(clock.elapsedTime * 2));
  });

  const press = (id: Goal) => {
    discover('tonic');
    const radio = document.getElementById(`tonic-${id}`) as HTMLInputElement | null;
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      setGoal(id);
      printT.current = 0;
    }
  };

  return (
    <group ref={machine} position={[W - IN - 0.24, 0, 2.4]} rotation-y={-Math.PI / 2}>
      <Prop src="kinoko/tonic_machine.glb" />
      {GOALS.map((x, i) => (
        <TonicButton key={x.id} position={[TONIC_X[i], 0.62, 0.245]} enabled={enabled} onPress={() => press(x.id)} />
      ))}
      <mesh position={[0, 0.82, 0.249]}>
        <planeGeometry args={[0.4, 0.167]} />
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
      {/* The globe takes on the goal's colour */}
      <mesh ref={globe} position={[0, 1.15, -0.03]} raycast={() => null}>
        <sphereGeometry args={[0.168, 24, 16]} />
        <meshBasicMaterial color={g?.colour ?? TEAL} transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {cardTex && (
        <group ref={card} position={[-0.2, 0.34, 0.255]}>
          <mesh position-y={-0.11}>
            <planeGeometry args={[0.16, 0.22]} />
            <meshBasicMaterial map={cardTex} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
      <TonicBubbles live={live} />
    </group>
  );
}

function TonicButton({ position, enabled, onPress }: { position: V3; enabled: boolean; onPress: () => void }) {
  const { hovered, handlers } = useHotspot(onPress, enabled);
  return (
    <group position={position} {...handlers}>
      <HitBox size={[0.1, 0.1, 0.05]} />
      {hovered && (
        <mesh position-z={0.012}>
          <ringGeometry args={[0.04, 0.048, 24]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/** The tonic globe bubbles away quietly. */
function TonicBubbles({ live }: { live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useEmitter(
    ref,
    live,
    (ctx, input) => {
      let timer = 0;
      const blip = () => {
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(200 + Math.random() * 250, t);
        o.frequency.exponentialRampToValueAtTime(600 + Math.random() * 700, t + 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.02 + Math.random() * 0.02, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.connect(g).connect(input);
        o.start(t);
        o.stop(t + 0.08);
        timer = window.setTimeout(blip, 90 + Math.random() * (Math.random() < 0.2 ? 900 : 300));
      };
      blip();
      return () => window.clearTimeout(timer);
    },
    [],
    { bus: 'amb', ref: 0.5, rolloff: 2.2 },
  );
  return <group ref={ref} position={[0, 1.15, 0]} />;
}

/* ------------------------------------------------------------ the portal (dormant in phase 1) */

const PORTAL_VERT = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const PORTAL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying vec2 vPos;
void main() {
  vec2 p = vec2(vPos.x, vPos.y - 1.15);
  float r = length(p);
  float a = atan(p.y, p.x);
  float spin = uTime * (0.35 + uPower * 3.0);
  float bands = 0.5 + 0.5 * sin(a * 3.0 + r * 7.0 - spin * 2.0);
  bands = smoothstep(0.35, 1.0, bands);
  vec3 teal = vec3(0.13, 0.94, 0.78);
  vec3 violet = vec3(0.55, 0.3, 1.0);
  vec3 col = mix(teal, violet, 0.5 + 0.5 * sin(r * 3.5 - uTime * 0.7));
  float edge = smoothstep(1.5, 0.2, r);
  float lum = (0.08 + 0.3 * bands) * edge * (0.45 + uPower * 2.2);
  gl_FragColor = vec4(col * lum + vec3(0.01, 0.0, 0.02), 1.0);
}`;

function Portal3D({ enabled, live }: { enabled: boolean; live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const shape = useMemo(() => {
    // The arch's inner opening: straight sides, then a pointed top.
    const s = new THREE.Shape();
    const x0 = 0.64;
    s.moveTo(-x0, 0.08);
    s.lineTo(-x0, 1.5);
    for (let i = 1; i <= 16; i++) {
      const u = i / 16;
      const ang = (u * Math.PI) / 2;
      s.lineTo(-x0 * Math.pow(Math.cos(ang), 0.9), 1.5 + 0.82 * Math.sin(ang));
    }
    for (let i = 15; i >= 0; i--) {
      const u = i / 16;
      const ang = (u * Math.PI) / 2;
      s.lineTo(x0 * Math.pow(Math.cos(ang), 0.9), 1.5 + 0.82 * Math.sin(ang));
    }
    s.lineTo(x0, 0.08);
    return new THREE.ShapeGeometry(s, 4);
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
        vertexShader: PORTAL_VERT,
        fragmentShader: PORTAL_FRAG,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const power = useRef(0);
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
    power.current = Math.max(0, power.current - dt * 0.45);
    mat.uniforms.uPower.value = power.current;
  });
  const { handlers } = useHotspot(() => {
    discover('portal');
    power.current = 1.3;
    const p = worldPos(ref.current, 1.4);
    playAt(whoosh, p.x, p.y, p.z);
    window.setTimeout(() => popup('まだ… not yet', p, '#c8a8ff', 0.04), 700);
  }, enabled);
  return (
    // Against the left wall, facing into the shop.
    <group ref={ref} position={[-W + IN + 0.35, 0, -0.6]} rotation-y={Math.PI / 2}>
      <Prop src="kinoko/portal.glb" />
      <mesh geometry={shape} material={mat} {...handlers} />
      <PortalHum live={live} />
    </group>
  );
}

/** A low, slow hum from behind the portal. */
function PortalHum({ live }: { live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useEmitter(
    ref,
    live,
    (ctx, input, noise) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 55;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = 82.6;
      const s = ctx.createBufferSource();
      s.buffer = noise.white;
      s.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 400;
      bp.Q.value = 6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 250;
      lfo.connect(lfoG).connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = 0.04;
      const gn = ctx.createGain();
      gn.gain.value = 0.05;
      o.connect(g);
      o2.connect(g);
      g.connect(input);
      s.connect(bp).connect(gn).connect(input);
      [o, o2, s, lfo].forEach((n) => n.start());
      return () => [o, o2, s, lfo].forEach((n) => n.stop());
    },
    [],
    { bus: 'amb', ref: 0.6, rolloff: 2.5 },
  );
  return <group ref={ref} position={[0, 1.2, 0]} />;
}

/* ------------------------------------------------------------ stairs */

function Stairwell({ mats }: { mats: Mats }) {
  const S = KINOKO_STAIRWELL;
  const steps = 10;
  const rise = -FARM_Y / steps;
  const run = (S.z[1] - S.z[0]) / steps;
  const len = Math.hypot(-FARM_Y, S.z[1] - S.z[0]);
  return (
    <group>
      {Array.from({ length: steps - 1 }, (_, i) => {
        const top = -(i + 1) * rise;
        const z1 = S.z[1] - i * run;
        return <Box key={i} min={[S.x[0] + 0.04, top - 0.06, z1 - run]} max={[S.x[1], top, z1]} material={mats.stair} />;
      })}
      {/* Stringer along the open side */}
      <mesh position={[S.x[0] + 0.03, FARM_Y / 2 - 0.12, (S.z[0] + S.z[1]) / 2]} rotation-x={-Math.atan2(-FARM_Y, S.z[1] - S.z[0])} material={mats.trim}>
        <boxGeometry args={[0.06, 0.24, len]} />
      </mesh>
      {/* A glowing handrail on the wall lights the way down */}
      <mesh position={[S.x[1] - 0.03, FARM_Y / 2 + 0.9, (S.z[0] + S.z[1]) / 2]} rotation-x={-Math.atan2(-FARM_Y, S.z[1] - S.z[0])} material={mats.teal}>
        <boxGeometry args={[0.03, 0.03, len]} />
      </mesh>
      <GlowCaps position={[S.x[0] + 0.3, -2 * rise, S.z[1] - 1.5 * run]} count={4} seed={11} scale={0.8} />
    </group>
  );
}

/* ------------------------------------------------------------ the grow farm */

/**
 * The grow cycle along the left wall, front to back: the camera comes down
 * the stairs at the back, crosses to the front and walks back along the
 * wall, so the stations read 01 → 05 left to right.
 */
interface Station {
  id: string;
  n: string;
  ja: string;
  en: string;
  z: number;
  /** Distance from the model's origin to its back, so it sits on the wall. */
  back: number;
  src?: string;
}
const STATIONS: Station[] = [
  { id: 'culture', n: '01', ja: '培養', en: 'CULTURE', z: 2.85, back: 0.35, src: 'flow_hood' },
  { id: 'substrate', n: '02', ja: '培地', en: 'SUBSTRATE', z: 1.4, back: 0.41, src: 'substrate_prep' },
  { id: 'colonise', n: '03', ja: '菌糸', en: 'COLONISING', z: 0.05, back: 0.21, src: 'incubation_shelf' },
  { id: 'fruit', n: '04', ja: '発生', en: 'FRUITING', z: -1.25, back: 0.25 },
  { id: 'harvest', n: '05', ja: '収穫', en: 'HARVEST', z: -2.85, back: 0.35, src: 'harvest_table' },
];
// Grain jars on the flow-hood bench (flow_hood.py JARS), local to the model.
const GRAIN_JARS: V3[] = [0, 1, 2, 3].map((i) => [-0.55 + 0.13 * i, 0.9, -0.12]);
const RACK_SHELF = [0.42, 0.85, 1.28, 1.71];
/** Species on the two racks along the right wall, bottom shelf to top. */
const RACKS: { z: number; items: (string | null)[] }[] = [
  { z: 1.35, items: ['reishi', 'lions-mane', 'turkey-tail', 'oyster'] },
  { z: 2.85, items: ['shiitake', 'enoki', 'cordyceps', null] },
];
const MODEL: Record<string, { src: string; h: number }> = {
  'lions-mane': { src: 'lions_mane', h: 0.3 },
  oyster: { src: 'oyster', h: 0.46 },
  reishi: { src: 'reishi', h: 0.455 },
  'turkey-tail': { src: 'turkey_tail', h: 0.16 },
  cordyceps: { src: 'cordyceps', h: 0.14 },
  shiitake: { src: 'shiitake', h: 0.464 },
  enoki: { src: 'enoki', h: 0.32 },
};

function Farm({ data, mats, detail, inside }: { data: MushroomData; mats: Mats; detail: boolean; inside: boolean }) {
  const faceRoomL = [0, Math.PI / 2, 0] as V3; // a model's front (+z) toward +x
  const faceRoomR = [0, -Math.PI / 2, 0] as V3;
  return (
    <group>
      {/* Ceiling services: a duct, a pipe and two LED tubes */}
      <Box min={[-0.6, -SLAB - 0.32, -D + IN]} max={[0.2, -SLAB, D - IN]} material={mats.steel} />
      <mesh position={[1.3, -SLAB - 0.12, 0]} rotation-x={Math.PI / 2} material={mats.steel}>
        <cylinderGeometry args={[0.05, 0.05, 2 * (D - IN), 10]} />
      </mesh>
      {[-1.8, 1.9].map((x) => (
        <Box key={x} min={[x - 0.03, -SLAB - 0.06, -3.2]} max={[x + 0.03, -SLAB - 0.02, 3.2]} material={mats.led} />
      ))}
      <BudgetLight position={[-1.6, -1.0, -0.4]} color="#9ff8e8" intensity={inside ? 9 : 0} distance={7} decay={2} />
      <BudgetLight position={[1.8, -1.2, 2.1]} color="#ffc8f0" intensity={inside ? 8 : 0} distance={6} decay={2} />
      <FxOnly>
        <LightPool position={[-2.2, FARM_Y + 0.015, 0]} size={2} scale={[1.2, 3.4]} color={TEAL} opacity={0.3} />
        <LightPool position={[2.4, FARM_Y + 0.015, 2.1]} size={2} scale={[1, 1.6]} color="#ff8ad8" opacity={0.3} />
      </FxOnly>

      {detail && (
        <Warm>
          {STATIONS.map((s) => (
            <group key={s.id}>
              <StationSign s={s} />
              {s.src && (
                <group position={[-W + IN + s.back, FARM_Y, s.z]} rotation={faceRoomL}>
                  <Prop src={`kinoko/${s.src}.glb`} />
                  {s.id === 'culture' &&
                    GRAIN_JARS.map((p, i) => (
                      <group key={i} position={p}>
                        <GlassJar r={0.05} h={0.14} />
                      </group>
                    ))}
                </group>
              )}
            </group>
          ))}
          <FruitingRack position={[-W + IN + 0.25, FARM_Y, -1.25]} rotation={faceRoomL} enabled={inside} />
          {RACKS.map((r) => (
            <group key={r.z} position={[W - IN - 0.25, FARM_Y, r.z]} rotation={faceRoomR}>
              <Prop src="kinoko/grow_rack.glb" />
              {r.items.map((id, i) => {
                const s = id ? data.species.find((x) => x.id === id) : undefined;
                return s ? (
                  <RackSpecies key={id} s={s} position={[-0.22, RACK_SHELF[i], 0]} top={i === RACK_SHELF.length - 1} enabled={inside} />
                ) : (
                  <Prop key={i} src="kinoko/fruiting_block.glb" position={[-0.22, RACK_SHELF[i], 0]} />
                );
              })}
              {r.items.slice(0, 3).map((_, i) => (
                <Prop key={`b${i}`} src="kinoko/fruiting_block.glb" position={[0.3, RACK_SHELF[i], 0]} rotation={[0, (i - 1) * 0.3, 0]} />
              ))}
            </group>
          ))}
          <GoldenMushroom position={[W - IN - 0.4, FARM_Y, D - IN - 0.25]} enabled={inside} />
          <GlowCaps position={[-0.4, FARM_Y, -D + IN + 0.3]} count={6} seed={3} />
          <GlowCaps position={[1.2, FARM_Y, D - IN - 0.3]} count={5} color={VIOLET} seed={5} />
          <FarmAir live={inside} />
        </Warm>
      )}
    </group>
  );
}

function StationSign({ s }: { s: Station }) {
  const tex = useMemo(
    () =>
      textTexture(
        [
          { text: `${s.n}  ${s.ja}`, size: 0.36, color: '#e6fff8', font: JA_SANS, weight: '700' },
          { text: s.en, size: 0.2, color: TEAL, font: SANS, weight: '700' },
        ],
        { width: 320, height: 128, bg: '#06120f', glow: TEAL },
      ),
    [s],
  );
  return (
    <mesh position={[-W + IN + 0.01, FARM_Y + 2.35, s.z]} rotation-y={Math.PI / 2}>
      <planeGeometry args={[0.75, 0.3]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

/** Blocks flushed this visit (all six finds an egg). */
const flushed = new Set<number>();
const FRUIT_BLOCKS: V3[] = [0, 1, 2].flatMap((i) => [-0.28, 0.28].map((x) => [x, RACK_SHELF[i], 0.02] as V3));

/** Station 4: a grow rack in a fruiting tent, its blocks ready to flush. */
function FruitingRack({ position, rotation, enabled }: { position: V3; rotation: V3; enabled: boolean }) {
  const tent = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f2f6f4',
        transparent: true,
        opacity: 0.14,
        roughness: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [],
  );
  return (
    <group position={position} rotation={rotation}>
      <Prop src="kinoko/grow_rack.glb" />
      <mesh position={[0, 1.06, 0.02]} material={tent} raycast={() => null}>
        <boxGeometry args={[1.3, 2.12, 0.6]} />
      </mesh>
      {FRUIT_BLOCKS.map((p, i) => (
        <FruitingBlock key={i} i={i} position={p} enabled={enabled} />
      ))}
    </group>
  );
}

function FruitingBlock({ i, position, enabled }: { i: number; position: V3; enabled: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const cluster = useRef<THREE.Group>(null);
  const [grown, setGrown] = useState(flushed.has(i));
  const t = useRef(grown ? 1 : 0);
  useFrame((_, dt) => {
    t.current = THREE.MathUtils.clamp(t.current + (grown ? dt * 0.8 : -dt * 2.5), 0, 1);
    const s = t.current;
    // Grows with a little overshoot.
    const k = s <= 0 ? 0.001 : s < 1 ? s * (1 + 0.35 * Math.sin(s * Math.PI)) : 1;
    cluster.current?.scale.setScalar(Math.max(0.001, k * 1.5));
  });
  const { handlers } = useHotspot(() => {
    const p = worldPos(ref.current, 0.25);
    if (!grown) {
      setGrown(true);
      flushed.add(i);
      playAt(flush, p.x, p.y, p.z, { ref: 0.6 });
      popup('ぽこっ', p, '#ffd419', 0.035);
      if (flushed.size === FRUIT_BLOCKS.length) {
        discover('flush');
        window.setTimeout(() => popup('初収穫！ First flush!', worldPos(ref.current, 0.6), '#ffd419', 0.045), 500);
      }
    } else {
      setGrown(false);
      popup(`+${120 + Math.floor(Math.random() * 90)} g`, p, '#9aff7a', 0.03);
    }
  }, enabled);
  return (
    <group ref={ref} position={position} {...handlers}>
      <Prop src="kinoko/fruiting_block.glb" />
      <group ref={cluster} position={[0, 0.15, 0.072]} scale={0.001}>
        <Prop src="kinoko/golden_cluster.glb" />
      </group>
      <HitBox size={[0.22, 0.32, 0.2]} position={[0, 0.15, 0]} />
    </group>
  );
}

/** A species on a rack: click it and it flushes (and its card opens). */
function RackSpecies({ s, position, top, enabled }: { s: Species; position: V3; top: boolean; enabled: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const m = MODEL[s.id];
  const base = top ? 1 : Math.min(1, 0.38 / m.h);
  const t = useRef(1);
  const [clouds, setClouds] = useState<number[]>([]);
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + dt * 1.2);
    const u = t.current;
    const k = u < 1 ? 0.35 + 0.65 * u + 0.25 * Math.sin(u * Math.PI) * (1 - u) : 1;
    ref.current?.scale.setScalar(base * k);
  });
  const { handlers } = useHotspot(() => {
    t.current = 0;
    const p = worldPos(ref.current, m.h * base + 0.05);
    playAt(flush, p.x, p.y, p.z, { ref: 0.6 });
    popup(s.ja ?? s.name, p, s.colour, 0.035);
    setClouds((c) => [...c.slice(-2), Date.now()]);
    const card = document.getElementById(`rack-${s.id}`) as HTMLDetailsElement | null;
    if (card) card.open = true;
  }, enabled);
  return (
    <group position={position}>
      <group ref={ref} scale={base} {...handlers}>
        <Prop src={`kinoko/${m.src}.glb`} />
        {s.id === 'cordyceps' && <GlassJar r={0.06} h={0.14} />}
        <HitBox size={[0.3, m.h, 0.3]} position={[0, m.h / 2, 0]} />
      </group>
      {clouds.map((id) => (
        <SporeCloud key={id} origin={[0, m.h * base * 0.8, 0.05]} color={s.colour} count={50} onDone={() => setClouds((c) => c.filter((x) => x !== id))} />
      ))}
    </group>
  );
}

/** The hidden golden mushroom, in the corner past the racks. */
function GoldenMushroom({ position, enabled }: { position: V3; enabled: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const { handlers } = useHotspot(() => {
    discover('golden');
    spin.current = 1;
    const p = worldPos(ref.current, 0.12);
    playAt(sparkle, p.x, p.y, p.z, { ref: 0.6 });
    popup('金のきのこ！', p, '#ffd24a', 0.04);
  }, enabled);
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    spin.current = Math.max(0, spin.current - dt * 0.7);
    g.rotation.y += dt * (0.3 + spin.current * 12);
    g.position.y = spin.current * 0.06 * Math.sin(spin.current * Math.PI);
    const halo = g.children[1] as THREE.Mesh | undefined;
    const m = halo?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = 0.18 + 0.08 * Math.sin(clock.elapsedTime * 2.5) + spin.current * 0.4;
  });
  return (
    <group position={position}>
      <group ref={ref} {...handlers}>
        <Prop src="kinoko/golden_mushroom.glb" />
        <mesh position-y={0.05} raycast={() => null}>
          <sphereGeometry args={[0.07, 16, 12]} />
          <meshBasicMaterial color="#ffcc33" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
        <HitBox size={[0.16, 0.14, 0.16]} position={[0, 0.06, 0]} />
      </group>
    </group>
  );
}

/** The farm's air: a humidifier's hiss, an extractor fan's hum, and the odd drip. */
function FarmAir({ live }: { live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useEmitter(
    ref,
    live,
    (ctx, input, noise) => {
      const hiss = ctx.createBufferSource();
      hiss.buffer = noise.white;
      hiss.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 0.6;
      const hg = ctx.createGain();
      hg.gain.value = 0.025;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lg = ctx.createGain();
      lg.gain.value = 0.01;
      lfo.connect(lg).connect(hg.gain);
      hiss.connect(bp).connect(hg).connect(input);
      const fan = ctx.createOscillator();
      fan.type = 'sawtooth';
      fan.frequency.value = 58;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      const fg = ctx.createGain();
      fg.gain.value = 0.035;
      fan.connect(lp).connect(fg).connect(input);
      let timer = 0;
      const drip = () => {
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(1400 + Math.random() * 600, t);
        o.frequency.exponentialRampToValueAtTime(500, t + 0.07);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g).connect(input);
        o.start(t);
        o.stop(t + 0.15);
        timer = window.setTimeout(drip, 1500 + Math.random() * 3500);
      };
      timer = window.setTimeout(drip, 1200);
      [hiss, lfo, fan].forEach((n) => n.start());
      return () => {
        window.clearTimeout(timer);
        [hiss, lfo, fan].forEach((n) => n.stop());
      };
    },
    [],
    { bus: 'amb', ref: 1.2, rolloff: 1.5 },
  );
  return <group ref={ref} position={[-1.2, FARM_Y + 1.6, 0.8]} />;
}
