import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { Block } from '../../data/layout';
import { kanjiOfDay, menuWords, type JapaneseBuildingData } from '../../data/japanese/pick';
import { JA_SANS, JA_SERIF, mulberry32, textTexture } from './textures';
import { Label } from './Label';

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
const NEON = '#ff5a36';
const WARM = '#ffb347';

interface Props {
  block: Block;
  data: JapaneseBuildingData;
  showLabel: boolean;
  labelLayer: React.RefObject<HTMLDivElement>;
}

export function JapaneseBuilding({ block: b, data, showLabel, labelLayer }: Props) {
  const mats = useMemo(
    () => ({
      exterior: new THREE.MeshStandardMaterial({ color: '#1d1418', roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: '#2b1c14', roughness: 0.8 }),
      woodWall: new THREE.MeshStandardMaterial({ color: '#6b4428', roughness: 0.85 }),
      plaster: new THREE.MeshStandardMaterial({ color: '#d8c8a6', roughness: 0.95 }),
      floor: new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.7 }),
      tatami: new THREE.MeshStandardMaterial({ color: '#a7a46a', roughness: 0.95 }),
      counter: new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.6 }),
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
    }),
    [],
  );

  return (
    <group position={[b.x, 0, b.z]}>
      <Shell mats={mats} />
      <Exterior data={data} mats={mats} />
      <Izakaya data={data} mats={mats} />
      <Stairs mats={mats} />
      <Loft data={data} mats={mats} />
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
  | 'cushion',
  THREE.Material
>;

/* ------------------------------------------------------------ primitives */

type V3 = [number, number, number];

/** Axis-aligned box from min/max corners. */
function Box({ min, max, material, ...rest }: { min: V3; max: V3; material: THREE.Material } & Omit<
  React.ComponentProps<'mesh'>,
  'material'
>) {
  const size: V3 = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return (
    <mesh position={pos} material={material} {...rest}>
      <boxGeometry args={size} />
    </mesh>
  );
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

/** Pointer cursor while hovering a hotspot. */
function useHotspot(onClick: () => void) {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);
  return {
    hovered,
    handlers: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
      },
      onPointerOut: () => setHovered(false),
      onClick: (e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onClick();
      },
    },
  };
}

/* ------------------------------------------------------------ shell */

function Shell({ mats }: { mats: Mats }) {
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
      <pointLight position={[0.3, 6.5, 0.3]} color="#ffd9a0" intensity={14} distance={9} decay={2} />
    </group>
  );
}

/* ------------------------------------------------------------ exterior */

function Exterior({ data, mats }: { data: JapaneseBuildingData; mats: Mats }) {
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

      {/* Chochin lanterns either side of the door */}
      {[-1.6, 1.6].map((x) => (
        <group key={x} position={[x, 2.3, D + 0.3]}>
          <mesh scale={[0.28, 0.4, 0.28]} material={mats.lantern}>
            <sphereGeometry args={[1, 16, 12]} />
          </mesh>
          <Box min={[-0.16, 0.38, -0.16]} max={[0.16, 0.44, 0.16]} material={mats.dark} />
          <Box min={[-0.16, -0.44, -0.16]} max={[0.16, -0.38, 0.16]} material={mats.dark} />
        </group>
      ))}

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
    </group>
  );
}

/* ------------------------------------------------------------ ground floor: izakaya */

function Izakaya({ data, mats }: { data: JapaneseBuildingData; mats: Mats }) {
  const menu = menuWords(data.words);
  const bottles = useMemo(() => {
    const rand = mulberry32(42);
    const colors = ['#2f6b3a', '#7a4a16', '#d8e6e0', '#3a2a5c', '#8a2a1c'];
    return Array.from({ length: 14 }, (_, i) => ({
      x: -1.1 + i * 0.3 + rand() * 0.06,
      h: 0.28 + rand() * 0.16,
      color: colors[Math.floor(rand() * colors.length)],
    }));
  }, []);

  return (
    <group>
      {/* Counter and stools */}
      <Box min={[-1.3, 0, -2.35]} max={[3.0, 1.0, -1.65]} material={mats.counter} />
      <Box min={[-1.35, 1.0, -2.4]} max={[3.05, 1.06, -1.55]} material={mats.trim} />
      {[-0.7, 0.3, 1.3, 2.3].map((x) => (
        <group key={x} position={[x, 0, -1.05]}>
          <mesh position-y={0.36} material={mats.dark}>
            <cylinderGeometry args={[0.05, 0.08, 0.72, 8]} />
          </mesh>
          <mesh position-y={0.74} material={mats.counter}>
            <cylinderGeometry args={[0.21, 0.21, 0.06, 16]} />
          </mesh>
        </group>
      ))}

      {/* Bottle shelf behind the counter */}
      <Box min={[-1.3, 1.22, -3.82]} max={[3.0, 1.26, -3.55]} material={mats.trim} />
      {bottles.map((bt, i) => (
        <mesh key={i} position={[bt.x, 1.26 + bt.h / 2, -3.68]}>
          <cylinderGeometry args={[0.05, 0.06, bt.h, 8]} />
          <meshStandardMaterial color={bt.color} roughness={0.2} metalness={0.1} />
        </mesh>
      ))}

      <MenuPlaques words={menu.map((w) => w.text)} />
      <KanjiSign3D data={data} mats={mats} />
      <TicketMachine3D data={data} mats={mats} />

      {/* String of small lanterns along the ceiling */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[-2.6 + i * 0.95, 3.2, -0.6]} scale={[0.08, 0.11, 0.08]} material={mats.lantern}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}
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

/** The ticket machine (食券機): buttons check the HTML radios; a ticket prints. */
function TicketMachine3D({ data, mats }: { data: JapaneseBuildingData; mats: Mats }) {
  const items = useMemo(() => menuWords(data.words), [data.words]);
  const cols = 3;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const [printed, setPrinted] = useState<string | null>(null);
  const ticketRef = useRef<THREE.Group>(null);
  const printT = useRef(1);

  const panelTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 96 * rows;
    const g = c.getContext('2d')!;
    g.fillStyle = '#20242c';
    g.fillRect(0, 0, c.width, c.height);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    items.forEach((w, i) => {
      const x = (i % cols) * 128;
      const y = Math.floor(i / cols) * 96;
      g.fillStyle = printed === w.id ? '#ffd9a0' : '#f4efe6';
      g.fillRect(x + 6, y + 8, 116, 80);
      g.fillStyle = '#2a1d14';
      g.font = `600 30px ${JA_SANS}`;
      g.fillText(w.text, x + 64, y + 50, 108);
      g.font = '14px ui-sans-serif, sans-serif';
      g.fillStyle = '#8a7a66';
      g.fillText(String(i + 1).padStart(2, '0'), x + 64, y + 22);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [items, rows, printed]);

  const headerTex = useMemo(
    () =>
      textTexture([{ text: data.sign['ticket-machine']?.ja ?? '食券', size: 0.6, color: '#ffd9a0' }], {
        width: 256,
        height: 96,
        bg: '#8a1c12',
      }),
    [data.sign],
  );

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
    document.addEventListener('change', sync);
    document.addEventListener('astro:page-load', sync);
    return () => {
      document.removeEventListener('change', sync);
      document.removeEventListener('astro:page-load', sync);
    };
  }, []);

  // Ticket slides out of the slot.
  useFrame((_, dt) => {
    if (!ticketRef.current) return;
    printT.current = Math.min(1, printT.current + dt * 1.6);
    const s = printT.current;
    ticketRef.current.position.set(0, 0.74 - (1 - s) * 0.12, 0.31 + s * 0.05);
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
    const radio = document.getElementById(`ticket-${word.id}`) as HTMLInputElement | null;
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      printT.current = 0;
      setPrinted(word.id);
    }
  };

  const panelH = 0.22 * rows;
  return (
    // Against the right wall by the door; local +z (its front) faces into the room.
    <group position={[W - 0.48, 0, 2.4]} rotation-y={-Math.PI / 2}>
      <Box min={[-0.45, 0, -0.3]} max={[0.45, 1.85, 0.3]} material={mats.dark} />
      <mesh position={[0, 1.72, 0.305]}>
        <planeGeometry args={[0.8, 0.22]} />
        <meshBasicMaterial map={headerTex} toneMapped={false} />
      </mesh>
      <mesh
        position={[0, 1.55 - panelH / 2, 0.305]}
        onClick={press}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[0.8, panelH]} />
        <meshBasicMaterial map={panelTex} toneMapped={false} color={hovered ? '#ffffff' : '#d8d8d8'} />
      </mesh>
      {/* Slot and the printed ticket */}
      <Box min={[-0.2, 0.8, 0.29]} max={[0.2, 0.84, 0.32]} material={mats.trim} />
      {ticketTex && (
        <group ref={ticketRef}>
          <mesh position-y={-0.12}>
            <planeGeometry args={[0.42, 0.28]} />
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

function Loft({ data, mats }: { data: JapaneseBuildingData; mats: Mats }) {
  const y = LOFT_Y;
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
      while (z < 2.3) {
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
      {/* Stats chalkboard on the back wall: click to jump to the stats panel */}
      <group position={[-1.1, y + 1.5, -3.79]}>
        <mesh {...handlers}>
          <planeGeometry args={[1.9, 1.25]} />
          <meshStandardMaterial map={statsTex} roughness={0.95} emissive="#ffffff" emissiveMap={statsTex} emissiveIntensity={hovered ? 0.5 : 0.25} />
        </mesh>
        <Box min={[-1.0, -0.68, -0.02]} max={[1.0, 0.68, 0]} material={mats.trim} />
      </group>

      {/* Study desk: books, a notebook, coffee, and a lamp */}
      <Box min={[0.7, y, -3.75]} max={[2.6, y + 0.74, -3.05]} material={mats.counter} />
      <Box min={[0.85, y + 0.74, -3.6]} max={[1.15, y + 0.94, -3.3]} material={mats.dark} />
      <Box min={[0.85, y + 0.94, -3.58]} max={[1.13, y + 1.0, -3.32]} material={mats.woodWall} />
      <mesh position={[1.7, y + 0.745, -3.35]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.42, 0.3]} />
        <meshStandardMaterial color="#f7f1e3" roughness={1} />
      </mesh>
      <mesh position={[2.25, y + 0.8, -3.3]} material={mats.plaster}>
        <cylinderGeometry args={[0.05, 0.045, 0.11, 12]} />
      </mesh>
      <group position={[2.4, y + 0.74, -3.6]}>
        <mesh position-y={0.2} material={mats.dark}>
          <cylinderGeometry args={[0.015, 0.015, 0.4, 6]} />
        </mesh>
        <mesh position-y={0.42} material={mats.warmGlow}>
          <coneGeometry args={[0.12, 0.14, 12, 1, true]} />
        </mesh>
        <pointLight position={[0, 0.35, 0.1]} color="#ffcf8a" intensity={3} distance={3} decay={2} />
      </group>

      {/* Low table (chabudai) with cushions and tea */}
      <mesh position={[0.4, y + 0.17, 0.4]} material={mats.counter}>
        <cylinderGeometry args={[0.6, 0.6, 0.06, 24]} />
      </mesh>
      <mesh position={[0.4, y + 0.08, 0.4]} material={mats.trim}>
        <cylinderGeometry args={[0.05, 0.05, 0.16, 8]} />
      </mesh>
      {[
        [0.4, -0.55],
        [0.4, 1.35],
      ].map(([x, z]) => (
        <Box key={z} min={[x - 0.32, y + 0.02, z - 0.32]} max={[x + 0.32, y + 0.1, z + 0.32]} material={mats.cushion} />
      ))}
      <mesh position={[0.55, y + 0.24, 0.35]} material={mats.plaster}>
        <cylinderGeometry args={[0.045, 0.04, 0.08, 12]} />
      </mesh>

      {/* Bookshelf on the right wall */}
      <Box min={[W - 0.5, y, -0.5]} max={[W - 0.18, y + 1.9, 2.4]} material={mats.trim} />
      {books.map((bk, i) => (
        <mesh key={i} position={[bk.x, bk.y, bk.z]}>
          <boxGeometry args={[0.22, bk.h, bk.w]} />
          <meshStandardMaterial color={bk.color} roughness={0.9} />
        </mesh>
      ))}

      {/* Paper lantern (andon) hanging from the ceiling */}
      <mesh position={[0.3, y + 3.0, 0.4]} scale={[0.22, 0.28, 0.22]} material={mats.andon}>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
    </group>
  );
}
