import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { Block } from '../../data/layout';
import { kanjiOfDay, menuWords, type JapaneseBuildingData } from '../../data/japanese/pick';
import { url } from '../../lib/url';
import { JA_SANS, JA_SERIF, mulberry32, textTexture } from './textures';
import { Label } from './Label';
import { Prop } from './Prop';
import { CherryTree, Chochin, KumikoWall, NeonCloud, Poster } from './JapaneseDecor';
import { FxOnly, LightBeam, LightPool } from './fx';
import { playAt, ticket } from '../../lib/sound/sfx';
import { discover } from '../../lib/eggs';
import { useHotspot, useToy, worldPos } from './toys';
import { CounterPhone, CrtTv, Fridge, Radio, RecordPlayer, StudyCat, SwitchLamp } from './japaneseToys';

/**
 * The Japanese-learning building (docs/DESIGN.md §4.1): an izakaya on the
 * ground floor and a kissaten-style study loft upstairs, built in code.
 *
 * Coordinates are relative to the building origin: ground-floor centre,
 * footprint x ∈ [-3.5, 3.5], z ∈ [-4, 4], front door facing +z.
 * Ground floor y ∈ [0, 3.4]; loft floor at y = 3.6; roof at y = 7.2.
 *
 * Hotspots drive the HTML widgets in the content panel (one source of state):
 * the kanji sign toggles the <details> card, ticket buttons check the radios.
 */

const W = 3.5; // half width
const D = 4; // half depth
const LOFT_Y = 3.6;
const ROOF_Y = 7.2;
/**
 * The loft's paper lantern (x, z): over the cat's cushion, where the camera
 * looks at the end of the page. It hangs LANTERN_DROP below the model's own
 * cord so it sits in frame rather than up by the ceiling.
 */
const LANTERN: [number, number] = [0.4, -0.75];
const LANTERN_DROP = 0.9;
const NEON = '#ff5a36';
const WARM = '#ffb347';
// Interior accents from the inspiration photos: magenta and violet neon.
const PINK = '#ff3ea5';
const VIOLET = '#b04dff';

interface Props {
  block: Block;
  data: JapaneseBuildingData;
  showLabel: boolean;
  labelLayer: React.RefObject<HTMLDivElement>;
  /**
   * True once the visitor heads to the market or this building. Models and
   * textures load only then, never on the overview (docs/ASSETS.md).
   */
  near: boolean;
  /** The camera is inside (the interior route): the easter eggs can be clicked. */
  inside: boolean;
}

/** Cedar planks (Poly Haven, CC0), re-encoded to 512 px WebP. */
function useCedar(load: boolean) {
  return useMemo(() => {
    if (!load) return null;
    const loader = new THREE.TextureLoader();
    const get = (m: string, srgb: boolean) => {
      const t = loader.load(url(`textures/cedar_${m}.webp`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    // arm = AO/roughness/metalness packed; roughness reads the green channel.
    return { map: get('diff', true), normalMap: get('nor_gl', false), roughnessMap: get('arm', false) };
  }, [load]);
}

export function JapaneseBuilding({ block: b, data, showLabel, labelLayer, near, inside }: Props) {
  // Latch: once loaded, keep the detail so it doesn't pop out on the way back.
  const [detail, setDetail] = useState(near);
  useEffect(() => {
    if (near) setDetail(true);
  }, [near]);
  const cedar = useCedar(detail);

  const mats = useMemo(
    () => ({
      exterior: new THREE.MeshStandardMaterial({ color: '#1d1418', roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: '#2b1c14', roughness: 0.8 }),
      woodWall: new THREE.MeshStandardMaterial({ color: cedar ? '#b98a66' : '#6b4428', roughness: 0.85, ...(cedar ?? {}) }),
      plaster: new THREE.MeshStandardMaterial({ color: '#d8c8a6', roughness: 0.95 }),
      floor: new THREE.MeshStandardMaterial({ color: cedar ? '#7a5238' : '#4a2f1d', roughness: 0.7, ...(cedar ?? {}) }),
      tatami: new THREE.MeshStandardMaterial({ color: '#a7a46a', roughness: 0.95 }),
      counter: new THREE.MeshStandardMaterial({ color: cedar ? '#e0a878' : '#8a5a32', roughness: 0.6, ...(cedar ?? {}) }),
      dark: new THREE.MeshStandardMaterial({ color: '#191213', roughness: 0.8 }),
      glass: new THREE.MeshStandardMaterial({
        color: '#ffcf8a',
        transparent: true,
        opacity: 0.18,
        roughness: 0.1,
        side: THREE.DoubleSide,
      }),
      neon: new THREE.MeshBasicMaterial({ color: NEON, toneMapped: false }),
      lantern: new THREE.MeshBasicMaterial({ color: '#ff3b1f', toneMapped: false }),
      warmGlow: new THREE.MeshBasicMaterial({ color: '#ffd59a', toneMapped: false }),
      andon: new THREE.MeshBasicMaterial({ color: '#c98a4a', toneMapped: false }),
      cushion: new THREE.MeshStandardMaterial({ color: '#7a1e1a', roughness: 1 }),
      pinkNeon: new THREE.MeshBasicMaterial({ color: '#ff2a6a', toneMapped: false }),
    }),
    [cedar],
  );

  return (
    <group position={[b.x, 0, b.z]}>
      <Shell mats={mats} />
      <Exterior data={data} mats={mats} detail={detail} />
      <Izakaya data={data} mats={mats} detail={detail} inside={inside} live={near} />
      <Stairs mats={mats} />
      <Loft data={data} mats={mats} detail={detail} inside={inside} live={near} />
      <Label block={b} y={ROOF_Y + 1.6} visible={showLabel} portal={labelLayer} />
    </group>
  );
}

type Mats = Record<
  | 'exterior'
  | 'trim'
  | 'woodWall'
  | 'plaster'
  | 'floor'
  | 'tatami'
  | 'counter'
  | 'dark'
  | 'glass'
  | 'neon'
  | 'lantern'
  | 'warmGlow'
  | 'andon'
  | 'cushion'
  | 'pinkNeon',
  THREE.Material
>;

/* ------------------------------------------------------------ primitives */

type V3 = [number, number, number];

/** Axis-aligned box from min/max corners. */
function Box({ min, max, material, ...rest }: { min: V3; max: V3; material: THREE.Material } & Omit<
  React.ComponentProps<'mesh'>,
  'material'
>) {
  const [sx, sy, sz] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const geometry = useMemo(() => worldUvBox(sx, sy, sz), [sx, sy, sz]);
  return <mesh position={pos} material={material} geometry={geometry} {...rest} />;
}

/** A box whose UVs are in world units (one texture tile per 1.6 units), so planks keep their size on every wall. */
function worldUvBox(sx: number, sy: number, sz: number) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  const TILE = 1.6;
  for (let i = 0; i < uv.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [nx, ny] = [Math.abs(nrm.getX(i)), Math.abs(nrm.getY(i))];
    // Planks run vertically on walls; the floor uses x/z.
    const [u, v] = nx > 0.5 ? [z, y] : ny > 0.5 ? [x, z] : [x, y];
    uv.setXY(i, u / TILE, v / TILE);
  }
  return g;
}

/**
 * A wall with different materials outside and inside: two thin layers, so the
 * street sees dark plaster and the room sees wood or cream plaster.
 * `axis` is the wall's normal; `at` the outer surface; `out` the outward sign.
 */
function Wall({
  axis,
  at,
  out,
  a,
  y,
  outer,
  inner,
}: {
  axis: 'x' | 'z';
  at: number;
  out: 1 | -1;
  a: [number, number];
  y: [number, number];
  outer: THREE.Material;
  inner: THREE.Material;
}) {
  const layer = (from: number, to: number, material: THREE.Material) => {
    const n0 = at - out * from;
    const n1 = at - out * to;
    const lo = Math.min(n0, n1);
    const hi = Math.max(n0, n1);
    return axis === 'z' ? (
      <Box min={[a[0], y[0], lo]} max={[a[1], y[1], hi]} material={material} />
    ) : (
      <Box min={[lo, y[0], a[0]]} max={[hi, y[1], a[1]]} material={material} />
    );
  };
  return (
    <>
      {layer(0, 0.1, outer)}
      {layer(0.1, 0.18, inner)}
    </>
  );
}

/* ------------------------------------------------------------ shell */

function Shell({ mats }: { mats: Mats }) {
  const lantern = useToy('lantern');
  const ground: [number, number] = [0, LOFT_Y];
  const upper: [number, number] = [LOFT_Y, ROOF_Y];
  return (
    <group>
      {/* Floors */}
      <Box min={[-W, 0, -D]} max={[W, 0.02, D]} material={mats.floor} />
      {/* Loft floor, with an opening over the stairs (x < -2.2, z ∈ [-1.6, 2.8]) */}
      <Box min={[-2.2, LOFT_Y - 0.2, -D]} max={[W, LOFT_Y, D]} material={mats.floor} />
      <Box min={[-W, LOFT_Y - 0.2, -D]} max={[-2.2, LOFT_Y, -1.6]} material={mats.floor} />
      <Box min={[-W, LOFT_Y - 0.2, 2.8]} max={[-2.2, LOFT_Y, D]} material={mats.floor} />
      <Box min={[-1.6, LOFT_Y + 0.001, -2.6]} max={[2.4, LOFT_Y + 0.02, 2.2]} material={mats.tatami} />
      {/* Roof */}
      <Box min={[-W - 0.2, ROOF_Y, -D - 0.2]} max={[W + 0.2, ROOF_Y + 0.25, D + 0.4]} material={mats.trim} />

      {/* Back and side walls */}
      <Wall axis="z" at={-D} out={-1} a={[-W, W]} y={ground} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="z" at={-D} out={-1} a={[-W, W]} y={upper} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="x" at={-W} out={-1} a={[-D, D]} y={ground} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="x" at={-W} out={-1} a={[-D, D]} y={upper} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="x" at={W} out={1} a={[-D, D]} y={ground} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="x" at={W} out={1} a={[-D, D]} y={upper} outer={mats.exterior} inner={mats.plaster} />

      {/* Front wall: a door (|x| < 1.2, y < 2.6) downstairs, a window upstairs */}
      <Wall axis="z" at={D} out={1} a={[-W, -1.2]} y={ground} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="z" at={D} out={1} a={[1.2, W]} y={ground} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="z" at={D} out={1} a={[-1.2, 1.2]} y={[2.6, LOFT_Y]} outer={mats.exterior} inner={mats.woodWall} />
      <Wall axis="z" at={D} out={1} a={[-W, -2]} y={upper} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[2, W]} y={upper} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[-2, 2]} y={[LOFT_Y, 4.5]} outer={mats.exterior} inner={mats.plaster} />
      <Wall axis="z" at={D} out={1} a={[-2, 2]} y={[6.4, ROOF_Y]} outer={mats.exterior} inner={mats.plaster} />
      <mesh position={[0, 5.45, D - 0.09]} material={mats.glass}>
        <planeGeometry args={[4, 1.9]} />
      </mesh>
      {/* Window frame mullions */}
      <Box min={[-0.03, 4.5, D - 0.12]} max={[0.03, 6.4, D - 0.06]} material={mats.trim} />
      <Box min={[-2, 5.42, D - 0.12]} max={[2, 5.48, D - 0.06]} material={mats.trim} />

      {/* Lights: warm izakaya downstairs, softer lamp light upstairs */}
      <pointLight position={[0.8, 3.0, -0.5]} color="#ffb36b" intensity={18} distance={11} decay={2} />
      <pointLight position={[LANTERN[0], LOFT_Y + 2.2, LANTERN[1]]} color="#ffd9a0" intensity={lantern ? 14 : 2} distance={9} decay={2} />
    </group>
  );
}

/* ------------------------------------------------------------ exterior */

function Exterior({ data, mats, detail }: { data: JapaneseBuildingData; mats: Mats; detail: boolean }) {
  const shop = data.sign.shop?.ja ?? 'ことば屋';
  const open = data.sign.open?.ja ?? '営業中';
  // One texture for the whole curtain; each of the three panels shows a third.
  const norenPanels = useMemo(() => {
    const full = textTexture([{ text: shop, size: 0.42, color: '#f4efe6', font: JA_SERIF }], {
      width: 512,
      height: 160,
      bg: '#1c2a4a',
    });
    return [0, 1, 2].map((i) => {
      const t = full.clone();
      t.repeat.set(1 / 3, 1);
      t.offset.set(i / 3, 0);
      t.needsUpdate = true;
      return t;
    });
  }, [shop]);
  const kanbanTex = useMemo(
    () =>
      textTexture([{ text: shop, size: 0.17, color: '#fff3e6', font: JA_SANS, weight: '700' }], {
        width: 128,
        height: 640,
        bg: '#2a0d08',
        vertical: true,
        glow: NEON,
      }),
    [shop],
  );
  const openTex = useMemo(
    () =>
      textTexture([{ text: open, size: 0.5, color: '#2a1d14', font: JA_SERIF }], {
        width: 256,
        height: 96,
        bg: '#e8dcc2',
      }),
    [open],
  );

  return (
    <group>
      {/* Noren: split cloth curtain over the door; the camera walks through it */}
      {[-0.8, 0, 0.8].map((x, i) => (
        <mesh key={x} position={[x, 2.22, D + 0.06]}>
          <planeGeometry args={[0.76, 0.75]} />
          <meshStandardMaterial map={norenPanels[i]} side={THREE.DoubleSide} roughness={1} />
        </mesh>
      ))}
      <Box min={[-1.3, 2.58, D]} max={[1.3, 2.64, D + 0.12]} material={mats.trim} />

      {/* Chōchin lanterns either side of the door */}
      {[-1.6, 1.6].map((x) => (
        <Chochin key={x} position={[x, 2.3, D + 0.3]} height={0.85} color="#ff4a2a" text={data.sign.lantern?.ja} />
      ))}

      <FxOnly>
        {[-1.6, 1.6].map((x) => (
          <LightPool key={x} position={[x, 0.02, D + 0.9]} size={2.4} color="#ff5a2a" opacity={0.55} />
        ))}
        <LightPool position={[0, 0.02, D + 1.3]} size={2.2} scale={[1.5, 1]} color="#ffb36b" opacity={0.45} />
      </FxOnly>

      {/* "Open" plaque beside the door */}
      <mesh position={[1.75, 1.5, D + 0.02]}>
        <planeGeometry args={[0.5, 0.19]} />
        <meshStandardMaterial map={openTex} roughness={1} />
      </mesh>

      {/* Vertical neon kanban on the corner */}
      <group position={[W - 0.25, 5.1, D + 0.3]}>
        <mesh>
          <boxGeometry args={[0.5, 2.5, 0.14]} />
          <meshBasicMaterial map={kanbanTex} toneMapped={false} />
        </mesh>
        <Box min={[-0.27, -1.27, -0.08]} max={[0.27, 1.27, -0.06]} material={mats.neon} />
      </group>

      {/* Roof neon trim */}
      <Box min={[-W - 0.2, ROOF_Y + 0.25, D + 0.38]} max={[W + 0.2, ROOF_Y + 0.33, D + 0.46]} material={mats.neon} />
      <Box min={[-W - 0.25, ROOF_Y + 0.25, -D - 0.25]} max={[-W - 0.17, ROOF_Y + 0.33, D + 0.46]} material={mats.neon} />
      <Box min={[W + 0.17, ROOF_Y + 0.25, -D - 0.25]} max={[W + 0.25, ROOF_Y + 0.33, D + 0.46]} material={mats.neon} />

      {/* Window planter: a ledge of trailing plants, as on the inspiration balconies */}
      <Box min={[-2.05, 4.32, D]} max={[2.05, 4.48, D + 0.32]} material={mats.trim} />

      {detail && <ExteriorClutter />}
    </group>
  );
}

/**
 * Lived-in clutter (Inspiration/Japanese Building.jpg): AC units, pipes and
 * cables on the walls, tanks and antennas on the roof, vines, and a cherry
 * tree in the side alley. CC0 models (docs/ASSETS.md) plus code-built pieces.
 */
function ExteriorClutter() {
  const roof = ROOF_Y + 0.25;
  return (
    <group>
      {/* Facade, left of the window: AC unit under a small neon cloud */}
      <Prop src="japanese/ac-a.glb" fit={0.8} axis="x" anchor="back" position={[-2.75, 3.95, D]} />
      <NeonCloud position={[-2.75, 5.55, D + 0.06]} scale={0.42} color={PINK} />
      {/* Vines spilling from the roof edge */}
      <Prop src="japanese/vines.glb" fit={2.0} axis="x" anchor="top" position={[-2.55, ROOF_Y, D + 0.15]} />
      {/* Planter plants (pots sit on the ledge, vines hang below) */}
      <Prop src="japanese/pothos-medium.glb" fit={1.0} axis="y" anchor="pivot" position={[-1.2, 4.48, D + 0.16]} />
      <Prop src="japanese/pothos-small.glb" fit={0.42} axis="y" anchor="bottom" position={[-0.1, 4.48, D + 0.16]} />
      <Prop src="japanese/pothos-large.glb" fit={1.2} axis="y" anchor="pivot" position={[1.1, 4.48, D + 0.16]} />
      {/* A cable dropping from the roof past the kanban */}
      <Prop src="japanese/cable-long.glb" fit={2.4} axis="y" anchor="top" position={[2.45, ROOF_Y, D + 0.3]} />

      {/* Side walls */}
      <Prop src="japanese/ac-b.glb" fit={1.0} axis="x" anchor="back" position={[-W, 5.5, -1.5]} rotation={[0, -Math.PI / 2, 0]} />
      <Prop
        src="japanese/pipes.glb"
        fit={3.4}
        axis="y"
        orient={[-Math.PI / 2, 0, 0]}
        position={[-W - 0.42, 0, 2.6]}
      />
      <Prop src="japanese/ac-stacked.glb" fit={1.1} axis="y" position={[W + 0.35, 0, 0.6]} rotation={[0, Math.PI / 2, 0]} />

      {/* Roof */}
      <Prop src="japanese/water-tank.glb" fit={2.0} axis="y" position={[2.1, roof, -2.0]} />
      <Prop src="japanese/antenna.glb" fit={0.9} position={[-2.3, roof, -2.2]} />
      <Prop src="japanese/satellite-dish.glb" fit={1.0} position={[-0.6, roof, 2.6]} />
      <Prop src="japanese/pipe.glb" fit={0.7} position={[0.4, roof, -2.8]} />

      {/* Side alley: a cherry tree in bloom in front of a shoji screen */}
      <CherryTree position={[-5.4, 0, 0.6]} />
      <Prop src="japanese/shoji-wall.glb" fit={2.4} axis="y" position={[-5.6, 0, -1.9]} />
    </group>
  );
}

/* ------------------------------------------------------------ ground floor: izakaya */

// Counter modules (tools/blender/props/izakaya/counter.py) are 1.6 m long and
// meet the right wall's inner face (x = W - 0.18); each has two seats.
const COUNTER_X = [-0.68, 0.92, 2.52];
const COUNTER_Z = -1.97;
const SEATS = COUNTER_X.flatMap((x) => [x - 0.4, x + 0.4]);
const SLAB_Y = 1.055; // counter top
const LEDGE_Y = 1.2; // raised pass ledge along the back of the counter
const LEDGE_Z = -2.22;
const FOOD_Z = -1.95; // behind the order tablets

function Izakaya({ data, mats, detail, inside, live }: { data: JapaneseBuildingData; mats: Mats; detail: boolean; inside: boolean; live: boolean }) {
  const menu = menuWords(data.words);

  return (
    <group>
      {/* Stand-in counter until the Blender props load (docs/ASSETS.md) */}
      {!detail && (
        <>
          <Box min={[-1.48, 0, -2.33]} max={[3.32, 1.0, -1.65]} material={mats.counter} />
          <Box min={[-1.48, 1.0, -2.33]} max={[3.32, SLAB_Y, -1.55]} material={mats.trim} />
          <Box min={[-1.48, 0.95, -1.57]} max={[3.32, 0.99, -1.54]} material={mats.pinkNeon} />
        </>
      )}

      <MenuPlaques words={menu.map((w) => w.text)} />
      <KanjiSign3D data={data} mats={mats} />
      <TicketMachine3D data={data} mats={mats} detail={detail} />

      {/* A row of paper lanterns along the ceiling, white and red */}
      {Array.from({ length: 7 }, (_, i) => (
        <Chochin key={i} position={[-2.6 + i * 0.95, 3.12, -0.6]} height={0.3} color={i % 2 ? '#ff4a2a' : '#ffe6c8'} />
      ))}

      {/* Neon clouds on the back wall, either side of the menu */}
      <NeonCloud position={[-2.35, 2.75, -3.76]} scale={0.55} color={PINK} />
      <NeonCloud position={[2.55, 2.95, -3.76]} scale={0.38} color={VIOLET} />
      {/* Kumiko lattice with lanterns glowing behind it, on the left wall behind the counter */}
      <KumikoWall position={[-W + 0.2, 1.75, -2.8]} rotation={[0, Math.PI / 2, 0]} width={2.3} height={3.1} />
      <pointLight position={[-1.6, 2.6, -2.4]} color={PINK} intensity={7} distance={6} decay={2} />
      {/* Cyan spill from the counter's light channels onto the stools */}
      <pointLight position={[0.9, 0.6, -1.2]} color="#46e8ff" intensity={2.5} distance={3.5} decay={2} />
      <FxOnly>
        <LightBeam position={[0.3, LOFT_Y - 0.2, -1.95]} length={2.3} radius={0.8} color="#ffb36b" opacity={0.2} />
        <LightBeam position={[1.8, LOFT_Y - 0.2, -1.95]} length={2.3} radius={0.8} color="#ffb36b" opacity={0.2} />
        <LightPool position={[0.92, 0.015, -1.2]} size={2} scale={[2.4, 0.55]} color="#ff2a6a" opacity={0.5} />
        <LightPool position={[0.92, 0.015, -1.45]} size={2} scale={[2.4, 0.3]} color="#46e8ff" opacity={0.3} />
        <LightPool position={[-2.9, 0.015, -2.8]} size={2} scale={[0.5, 1.3]} color={PINK} opacity={0.4} />
      </FxOnly>

      {detail && <IzakayaProps data={data} inside={inside} live={live} />}
    </group>
  );
}

/**
 * Furniture built in Blender (public/models/izakaya, built to scale by
 * tools/blender), plus food, plants and posters (CC0 models, docs/ASSETS.md).
 */
function IzakayaProps({ data, inside, live }: { data: JapaneseBuildingData; inside: boolean; live: boolean }) {
  const poster = (id: string, fallback: string) => data.sign[id]?.ja ?? fallback;
  const sway = [0.3, -0.5, 0.1, 0.9, -0.2, 0.6];
  return (
    <group>
      {COUNTER_X.map((x) => (
        <Prop key={x} src="izakaya/counter.glb" position={[x, 0, COUNTER_Z]} />
      ))}
      {SEATS.map((x, i) => (
        <Prop key={x} src="izakaya/stool.glb" position={[x, 0, -1.08 + (i % 2) * 0.05]} rotation={[0, sway[i], 0]} />
      ))}

      {/* The counter phone, between the first two modules' tablets: click to make a call */}
      <CounterPhone position={[(SEATS[1] + SEATS[2]) / 2, SLAB_Y, -1.83]} rotation={[0, 0.08, 0]} enabled={inside} />
      {/* On the counter: a dish at a few seats, chopsticks beside */}
      <Prop src="japanese/gyoza.glb" fit={0.3} position={[SEATS[0], SLAB_Y, FOOD_Z]} rotation={[0, Math.PI / 2, 0]} />
      <Prop src="japanese/rice-ball.glb" fit={0.22} position={[SEATS[2], SLAB_Y, FOOD_Z]} />
      <Prop src="japanese/ramen.glb" fit={0.36} position={[SEATS[3], SLAB_Y, FOOD_Z]} />
      <Prop src="japanese/chopsticks.glb" fit={0.24} axis="z" position={[SEATS[3] + 0.22, SLAB_Y, FOOD_Z]} />
      <Prop src="japanese/udon.glb" fit={0.34} position={[SEATS[4], SLAB_Y, FOOD_Z]} />
      <Prop src="japanese/chopsticks.glb" fit={0.24} axis="z" position={[SEATS[4] + 0.21, SLAB_Y, FOOD_Z]} />
      <Prop src="japanese/dango.glb" fit={0.3} position={[SEATS[5], SLAB_Y, FOOD_Z]} />
      {/* On the pass ledge: plant, soy, the radio, steamers */}
      <Prop src="japanese/pothos-small.glb" fit={0.3} axis="y" position={[-1.3, LEDGE_Y, LEDGE_Z]} />
      <Prop src="japanese/soy.glb" fit={0.1} position={[-0.5, LEDGE_Y, LEDGE_Z]} />
      {/* The radio plays 夜行FM; click to change station */}
      <Radio position={[0.95, LEDGE_Y, LEDGE_Z + 0.03]} rotation={[0, -0.06, 0]} enabled={inside} live={live} />
      <Prop src="japanese/steamer.glb" fit={0.2} position={[2.95, LEDGE_Y, LEDGE_Z]} />
      <Prop src="japanese/steamer.glb" fit={0.2} position={[2.95, LEDGE_Y + 0.077, LEDGE_Z]} rotation={[0, 0.4, 0]} />

      {/* Behind the counter: the sake wall and a stack of crates */}
      <Prop src="izakaya/sake_shelf.glb" position={[-2.35, 1.0, -D + 0.18 + 0.12]} />
      <Prop src="izakaya/beer_crates.glb" position={[2.85, 0, -3.35]} rotation={[0, -0.25, 0]} />

      {/* Screens hung from the ceiling over the counter: click to change channel */}
      <CrtTv position={[2.55, LOFT_Y - 0.2 - 1.04, -1.3]} rotation={[0, -0.5, 0]} enabled={inside} />
      <CrtTv position={[-0.95, LOFT_Y - 0.2 - 1.04, -1.25]} rotation={[0, 0.45, 0]} enabled={inside} />

      {/* Plants by the door */}
      <Prop src="japanese/potted-plant.glb" fit={0.95} axis="y" position={[-2.95, 0, 3.45]} />
      <Prop src="japanese/houseplant.glb" fit={0.8} axis="y" position={[2.95, 0, 3.45]} />

      {/* Posters on the right wall */}
      <Poster
        position={[W - 0.19, 1.95, -0.75]}
        rotation={[0, -Math.PI / 2, 0]}
        bg="#2a0f3a"
        lines={[
          { text: poster('poster-ramen', 'ラーメン'), size: 0.13, color: '#ff8ad8', font: JA_SANS, weight: '800' },
          { text: data.sign['poster-ramen']?.en ?? 'Ramen', size: 0.06, color: '#ffe3f4', font: 'ui-sans-serif, sans-serif' },
        ]}
      />
      <Poster
        position={[W - 0.19, 1.85, 0.55]}
        rotation={[0, -Math.PI / 2, 0]}
        bg="#f2e6cf"
        size={[0.62, 0.9]}
        lines={[
          { text: poster('poster-study', '毎日少しずつ'), size: 0.085, color: '#2a1d14', font: JA_SERIF },
          { text: data.sign['poster-study']?.en ?? 'A little every day', size: 0.05, color: '#b8432a', font: 'ui-sans-serif, sans-serif' },
        ]}
      />
    </group>
  );
}

/** Wooden menu plaques with vertical text, hung on the back wall. */
function MenuPlaques({ words }: { words: string[] }) {
  const textures = useMemo(
    () =>
      words.slice(0, 9).map((w) =>
        textTexture([{ text: w, size: 0.16, color: '#1a1008', font: JA_SERIF }], {
          width: 96,
          height: 384,
          bg: '#d9b98a',
          vertical: true,
        }),
      ),
    [words],
  );
  return (
    <group>
      {textures.map((tex, i) => (
        <mesh key={i} position={[-1.0 + i * 0.42, 1.78, -3.8]}>
          <planeGeometry args={[0.24, 0.84]} />
          <meshStandardMaterial map={tex} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/** Neon kanji-of-the-day sign. Click to flip; mirrors the HTML <details>. */
function KanjiSign3D({ data, mats }: { data: JapaneseBuildingData; mats: Mats }) {
  const today = useMemo(() => kanjiOfDay(data.words, new Date()), [data.words]);
  const [flipped, setFlipped] = useState(false);
  const label = data.sign['kanji-sign']?.ja ?? '今日の漢字';

  // Follow the HTML card's open state (the user may flip it there instead).
  const frame = useRef(0);
  useFrame(() => {
    if (++frame.current % 10) return;
    const open = document.querySelector<HTMLDetailsElement>('.kanji-sign')?.open ?? false;
    if (open !== flipped) setFlipped(open);
  });

  const tex = useMemo(() => {
    if (!today) return null;
    const lines = flipped
      ? [
          { text: today.reading, size: 0.2, color: WARM },
          { text: today.meaning, size: 0.13, color: '#fff3e6', font: 'ui-sans-serif, system-ui, sans-serif' },
        ]
      : [
          { text: label, size: 0.1, color: WARM },
          { text: today.text, size: 0.5, color: '#ffe2d6' },
        ];
    return textTexture(lines, { width: 512, height: 340, bg: '#1a0705', glow: NEON });
  }, [today, flipped, label]);

  const { hovered, handlers } = useHotspot(() => {
    const card = document.querySelector<HTMLDetailsElement>('.kanji-sign');
    if (card) card.open = !card.open;
    else setFlipped((f) => !f);
  });

  if (!tex) return null;
  return (
    <group position={[0.85, 2.78, -3.79]}>
      <mesh {...handlers}>
        <planeGeometry args={[1.5, 1.0]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* Neon frame, brighter on hover */}
      {(
        [
          [[-0.79, 0.53, 0], [0.79, 0.57, 0.05]],
          [[-0.79, -0.57, 0], [0.79, -0.53, 0.05]],
          [[-0.79, -0.57, 0], [-0.75, 0.57, 0.05]],
          [[0.75, -0.57, 0], [0.79, 0.57, 0.05]],
        ] as [V3, V3][]
      ).map(([min, max], i) => (
        <Box key={i} min={min} max={max} material={hovered ? mats.warmGlow : mats.neon} />
      ))}
    </group>
  );
}

/**
 * The ticket machine (食券機): the Blender kiosk (izakaya/ticket_machine.glb)
 * with a live 6 × 2 tile screen laid over its baked one. Tiles check the HTML
 * radios; a ticket prints from the dispense bay. Unused tiles read 売切.
 */
const TILE_COLORS = ['#ffb04a', '#ff7a4a', '#ffd06a', '#a8e07a', '#7ff6ff', '#9ad0ff', '#ff9ad8', '#ff4a5a'];

function TicketMachine3D({ data, mats, detail }: { data: JapaneseBuildingData; mats: Mats; detail: boolean }) {
  const items = useMemo(() => menuWords(data.words), [data.words]);
  const cols = 6;
  const rows = 2;
  const [printed, setPrinted] = useState<string | null>(null);
  const ticketRef = useRef<THREE.Group>(null);
  const printT = useRef(1);
  const machine = useRef<THREE.Group>(null);

  const panelTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = cols * 128;
    c.height = rows * 144;
    const g = c.getContext('2d')!;
    g.fillStyle = '#06050a';
    g.fillRect(0, 0, c.width, c.height);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < cols * rows; i++) {
      const w = items[i];
      const x = (i % cols) * 128;
      const y = Math.floor(i / cols) * 144;
      const on = !!w && printed === w.id;
      const col = w ? TILE_COLORS[i % TILE_COLORS.length] : '#3a3440';
      g.fillStyle = on ? '#3a2410' : '#120e1a';
      g.fillRect(x + 6, y + 6, 116, 132);
      g.fillStyle = on ? '#ffd9a0' : col;
      g.fillRect(x + 6, y + 6, 116, on ? 10 : 6);
      if (w) {
        g.fillStyle = on ? '#ffe9c8' : '#ffffff';
        g.font = `700 34px ${JA_SANS}`;
        g.fillText(w.text, x + 64, y + 72, 108);
        g.font = '600 16px ui-monospace, monospace';
        g.fillStyle = col;
        g.fillText(String(i + 1).padStart(2, '0'), x + 64, y + 118);
      } else {
        g.font = `700 26px ${JA_SANS}`;
        g.fillStyle = '#ff4a5a';
        g.fillText('売切', x + 64, y + 62);
        g.font = '600 15px ui-monospace, monospace';
        g.fillStyle = '#8a8494';
        g.fillText('SOLD OUT', x + 64, y + 96);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [items, printed]);

  const ticketTex = useMemo(() => {
    const w = items.find((i) => i.id === printed);
    if (!w) return null;
    return textTexture(
      [
        { text: w.text, size: 0.3, color: '#2a1d14', font: JA_SERIF },
        { text: w.reading, size: 0.15, color: '#b8432a' },
        { text: w.meaning, size: 0.13, color: '#2a1d14', font: 'ui-sans-serif, system-ui, sans-serif' },
      ],
      { width: 384, height: 256, bg: '#fffdf6' },
    );
  }, [items, printed]);

  // Follow the HTML radios (pressed here or in the panel); event delegation
  // survives page swaps.
  useEffect(() => {
    const sync = () => {
      const checked = document.querySelector<HTMLInputElement>('.ticket-radio:checked');
      const id = checked ? checked.id.replace(/^ticket-/, '') : null;
      setPrinted((prev) => {
        if (id && id !== prev) printT.current = 0;
        return id;
      });
    };
    // A ticket being bought (not a page load restoring one) whirrs out of the printer.
    const buy = (e: Event) => {
      if (!(e.target as Element | null)?.classList?.contains('ticket-radio')) return;
      sync();
      const p = worldPos(machine.current, 0.6);
      playAt(ticket, p.x, p.y, p.z);
    };
    document.addEventListener('change', buy);
    document.addEventListener('astro:page-load', sync);
    return () => {
      document.removeEventListener('change', buy);
      document.removeEventListener('astro:page-load', sync);
    };
  }, []);

  // Ticket slides out of the slot.
  useFrame((_, dt) => {
    if (!ticketRef.current) return;
    printT.current = Math.min(1, printT.current + dt * 1.6);
    const s = printT.current;
    ticketRef.current.position.set(-0.145, 0.57 - (1 - s) * 0.06, 0.275 + s * 0.05);
    ticketRef.current.scale.set(1, Math.max(0.01, s), 1);
  });

  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  const press = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!e.uv) return;
    const col = Math.min(cols - 1, Math.floor(e.uv.x * cols));
    const row = Math.min(rows - 1, Math.floor((1 - e.uv.y) * rows));
    const word = items[row * cols + col];
    if (!word) return;
    // Buying from the 3D machine itself (not the panel) is an easter egg.
    discover('ticket');
    const radio = document.getElementById(`ticket-${word.id}`) as HTMLInputElement | null;
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      printT.current = 0;
      setPrinted(word.id);
    }
  };

  return (
    // Back against the right wall by the door; local +z (its front) faces into the room.
    <group ref={machine} position={[W - 0.18 - 0.25, 0, 2.4]} rotation-y={-Math.PI / 2}>
      {detail ? (
        <Prop src="izakaya/ticket_machine.glb" />
      ) : (
        <Box min={[-0.31, 0, -0.25]} max={[0.31, 1.5, 0.25]} material={mats.dark} />
      )}
      {/* Live tiles over the kiosk's baked tile screen (between its mullions) */}
      <mesh
        position={[0, 0.95, 0.2835]}
        onClick={press}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[0.54, 0.3]} />
        <meshBasicMaterial map={panelTex} toneMapped={false} color={hovered ? '#ffffff' : '#cfcfd8'} />
      </mesh>
      {/* The printed ticket, out of the dispense bay */}
      {ticketTex && (
        <group ref={ticketRef}>
          <mesh position-y={-0.08}>
            <planeGeometry args={[0.24, 0.16]} />
            <meshBasicMaterial map={ticketTex} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/* ------------------------------------------------------------ stairs */

function Stairs({ mats }: { mats: Mats }) {
  const steps = 10;
  const rise = LOFT_Y / steps;
  return (
    <group>
      {Array.from({ length: steps }, (_, i) => {
        const y = (i + 1) * rise;
        const z = 2.5 - i * 0.4;
        return <Box key={i} min={[-3.32, y - 0.07, z - 0.4]} max={[-2.4, y, z]} material={mats.counter} />;
      })}
      {/* Stringer along the open side */}
      <mesh
        position={[-2.36, LOFT_Y / 2, 0.5]}
        rotation-x={Math.atan2(LOFT_Y, 4)}
        material={mats.trim}
      >
        <boxGeometry args={[0.06, 0.2, Math.hypot(LOFT_Y, 4) + 0.2]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------ upstairs: study loft */

function Loft({ data, mats, detail, inside, live }: { data: JapaneseBuildingData; mats: Mats; detail: boolean; inside: boolean; live: boolean }) {
  const y = LOFT_Y;
  const deskLamp = useToy('deskLamp');
  const lantern = useToy('lantern');
  const statsTex = useMemo(() => {
    const title = data.sign.stats?.ja ?? '勉強の記録';
    return textTexture(
      [
        { text: title, size: 0.11, color: '#ffe9c2', font: JA_SERIF },
        { text: `Level ${data.stats.level}`, size: 0.08, color: '#f4efe6', font: 'ui-sans-serif, sans-serif' },
        ...data.stats.items.map((s) => ({
          text: `${s.labelJa ?? ''}  ${s.label}: ${s.value.toLocaleString('en-US')}`,
          size: 0.065,
          color: '#e8f0e4',
        })),
      ],
      { width: 640, height: 420, bg: '#20352a' },
    );
  }, [data]);

  const books = useMemo(() => {
    const rand = mulberry32(9);
    const colors = ['#8a2f1c', '#1f4a6b', '#c9a24a', '#2f5d3a', '#e8dcc2', '#5a2a5c'];
    const out: { x: number; y: number; z: number; h: number; w: number; color: string }[] = [];
    for (let shelf = 0; shelf < 3; shelf++) {
      let z = -0.4;
      while (z < 0.85) {
        const w = 0.05 + rand() * 0.06;
        const h = 0.28 + rand() * 0.14;
        out.push({ x: W - 0.32, y: y + 0.32 + shelf * 0.55 + h / 2, z: z + w / 2, h, w, color: colors[Math.floor(rand() * colors.length)] });
        z += w + 0.01;
      }
    }
    return out;
  }, [y]);

  const { hovered, handlers } = useHotspot(() => {
    document.querySelector('.stats')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  return (
    <group>
      {/* Stats screen on the back wall: click to jump to the stats panel */}
      <group position={[-1.1, y + 1.5, -3.79]}>
        <mesh {...handlers}>
          <planeGeometry args={[1.9, 1.25]} />
          <meshStandardMaterial map={statsTex} roughness={0.95} emissive="#ffffff" emissiveMap={statsTex} emissiveIntensity={hovered ? 0.5 : 0.25} />
        </mesh>
        {detail ? (
          <Prop src="loft/stats_board.glb" />
        ) : (
          <Box min={[-1.0, -0.68, -0.02]} max={[1.0, 0.68, 0]} material={mats.trim} />
        )}
      </group>

      {/* Desk lamp glow (the desk and lamp are models, below) */}
      <pointLight position={[1.1, y + 1.05, -3.35]} color="#ffcf8a" intensity={deskLamp ? 3 : 0} distance={3} decay={2} />
      <FxOnly>
        {deskLamp && <LightBeam position={[1.08, y + 1.08, -3.4]} length={0.32} radius={0.32} color="#ffcf8a" opacity={0.3} />}
        {deskLamp && <LightPool position={[1.25, y + 0.745, -3.35]} size={1.2} color="#ffcf8a" opacity={0.35} />}
        {lantern && <LightPool position={[LANTERN[0], y + 0.025, LANTERN[1]]} size={3} color="#ffd9a0" opacity={0.18} />}
        <LightPool position={[0.4, y + 0.02, 0.4]} size={1.5} color="#46e8ff" opacity={0.15} />
      </FxOnly>

      {/* Stand-ins until the Blender props load (docs/ASSETS.md) */}
      {!detail && (
        <>
          <Box min={[0.7, y, -3.82]} max={[2.6, y + 0.74, -3.12]} material={mats.counter} />
          <mesh position={[0.4, y + 0.17, 0.4]} material={mats.counter}>
            <cylinderGeometry args={[0.6, 0.6, 0.06, 24]} />
          </mesh>
          {[-0.55, 1.35].map((z) => (
            <Box key={z} min={[0.08, y + 0.02, z - 0.3]} max={[0.72, y + 0.1, z + 0.3]} material={mats.cushion} />
          ))}
          <Box min={[W - 0.5, y, -0.5]} max={[W - 0.18, y + 1.9, 0.95]} material={mats.trim} />
          {books.map((bk, i) => (
            <mesh key={i} position={[bk.x, bk.y, bk.z]}>
              <boxGeometry args={[0.22, bk.h, bk.w]} />
              <meshStandardMaterial color={bk.color} roughness={0.9} />
            </mesh>
          ))}
          <Chochin position={[LANTERN[0], ROOF_Y - LANTERN_DROP - 0.6, LANTERN[1]]} height={0.55} color="#ffe6c8" />
        </>
      )}

      {detail && <LoftProps enabled={inside} live={live} />}
    </group>
  );
}

/**
 * Furniture built in Blender (public/models/loft, built to scale by
 * tools/blender), plus books, the cat, shoji and plants (CC0 models,
 * docs/ASSETS.md).
 */
function LoftProps({ enabled, live }: { enabled: boolean; live: boolean }) {
  const y = LOFT_Y;
  const desk = y + 0.74;
  const table = y + 0.2; // chabudai top
  const wallX = W - 0.18; // right wall, inner face
  const faceRoom = [0, -Math.PI / 2, 0] as V3; // a model's front (+z) turned toward -x
  return (
    <group>
      {/* Desk against the back wall, lamp on its left end */}
      <Prop src="loft/study_desk.glb" position={[1.65, y, -D + 0.18 + 0.35]} />
      <SwitchLamp src="loft/desk_lamp.glb" toy="deskLamp" position={[0.95, desk, -3.6]} rotation={[0, 0.5, 0]} enabled={enabled} hit={[[0.26, 0.5, 0.42], [0, 0.25, 0.1]]} />
      <Prop src="japanese/books.glb" fit={0.3} position={[0.88, desk, -3.28]} />
      <Prop src="japanese/open-book.glb" fit={0.36} position={[1.3, desk, -3.3]} rotation={[0, 0.15, 0]} />
      <Prop src="japanese/cup-tea.glb" fit={0.14} position={[2.48, desk, -3.25]} />

      {/* Chabudai on the tatami, a cushion either side, tea on the table */}
      <Prop src="loft/chabudai.glb" position={[0.4, y, 0.4]} />
      <Prop src="loft/zabuton.glb" position={[0.4, y, -0.55]} rotation={[0, 0.12, 0]} />
      <Prop src="loft/zabuton.glb" position={[0.4, y, 1.35]} rotation={[0, -0.08, 0]} />
      <Prop src="loft/kettle_set.glb" position={[0.25, table, 0.3]} rotation={[0, 0.5, 0]} />
      {/* The study cat, idling on the cushion, facing where the camera ends up (-1, 2.4) */}
      <StudyCat position={[0.4, y + 0.09, -0.55]} rotation={[0, -0.5, 0]} enabled={enabled} />

      {/* Right wall: the bookshelf */}
      <Prop src="loft/bookshelf.glb" position={[wallX - 0.16, y, 0.225]} rotation={faceRoom} />

      {/* Back wall, under the stats board (where the camera ends up looking): the record
          cabinet, and the fridge just clear of the board's left edge */}
      <RecordPlayer position={[-1.05, y, -D + 0.18 + 0.2]} enabled={enabled} live={live} />
      <Fridge position={[-2.4, y, -D + 0.18 + 0.25]} rotation={[0, 0.12, 0]} enabled={enabled} live={live} />

      {/* Paper lantern on a long cord, low enough to be in the final view */}
      <mesh position={[LANTERN[0], ROOF_Y - LANTERN_DROP / 2, LANTERN[1]]}>
        <cylinderGeometry args={[0.006, 0.006, LANTERN_DROP, 6]} />
        <meshStandardMaterial color="#1a1410" roughness={0.8} />
      </mesh>
      <SwitchLamp src="loft/lantern.glb" toy="lantern" position={[LANTERN[0], ROOF_Y - LANTERN_DROP, LANTERN[1]]} enabled={enabled} hit={[[0.56, 0.6, 0.56], [0, -0.575, 0]]} />

      {/* Shoji panel on the left wall, a sliding closet door on the right */}
      <Prop src="japanese/shoji-interior.glb" fit={2.5} axis="y" anchor="back" position={[-W + 0.18, y + 1.25, -2.75]} rotation={[0, Math.PI / 2, 0]} />
      <Prop src="japanese/japanese-door.glb" fit={2.4} axis="y" anchor="back" position={[W - 0.18, y + 1.2, -2.45]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Plants: a pothos trailing off the bookshelf, a pot by the window */}
      <Prop src="japanese/pothos-large.glb" fit={1.1} axis="y" anchor="pivot" position={[wallX - 0.16, y + 1.86, 0.65]} />
      <Prop src="japanese/potted-plant.glb" fit={1.0} axis="y" position={[2.95, y, 3.4]} />
    </group>
  );
}
