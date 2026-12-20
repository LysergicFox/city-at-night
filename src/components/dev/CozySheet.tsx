import { Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { FxContext } from '../city/fx';
import { url } from '../../lib/url';
import { GradientGrade, Ink, toToon, toonRamp } from './look/lookFx';
import { Cozy, LightStrings, Petals, Wires, lanternsAlong, type Span } from '../city/cozy';

/**
 * Dev-only prop sheet for the cozy set (tools/blender/props/cozy), drawn in
 * the chosen anime look (docs/DESIGN.md §12a): toon materials, ink outlines
 * from depth, bloom, a pink/violet grade and grain. Each prop is scaled to
 * its cell (real size in the label) and sways so its sides show.
 * Route: /dev/cozy/sheet (?only=tree,lantern for close-ups).
 */

export interface CozyItem {
  /** A model in public/models/, or a code-built piece. */
  file?: string;
  node?: ReactNode;
  /** World size of a code-built piece (for fitting). */
  size?: number;
  label: string;
  note: string;
  /** Turn the model before swaying (wall pieces face the camera). */
  turn?: number;
}

const ITEMS: CozyItem[] = [
  { file: 'cozy/blossom_tree.glb', label: 'Cherry tree', note: '4.7 m across · tree grate, fallen petals' },
  { file: 'cozy/blossom_tree_inked.glb', label: 'Cherry tree (inked)', note: 'Comic variant · inked contours, hatching, fatter trunk' },
  { file: 'cozy/blossom_planter.glb', label: 'Young cherry', note: '2.6 m · slatted planter for narrow pavements' },
  { file: 'cozy/potted_plant.glb', label: 'Shop-door plant', note: '0.8 m · glazed teal pot, broad leaves' },
  { file: 'cozy/potted_plant_inked.glb', label: 'Shop-door plant (inked)', note: 'Comic variant · outlined leaves, midribs' },
  { file: 'cozy/pot_cluster.glb', label: 'Doorstep garden', note: 'Snake plant, pothos, succulents, watering can' },
  { file: 'cozy/flower_box.glb', label: 'Flower box', note: '1 m · for sills and balcony rails' },
  { file: 'cozy/ivy_drape.glb', label: 'Hanging ivy', note: 'Spills over ledges and roof edges', turn: 0.45 },
  { file: 'cozy/ivy_climb.glb', label: 'Climbing ivy', note: '2.4 m up a wall from the pavement', turn: 0.45 },
  { file: 'cozy/lantern_red.glb', label: 'Red chōchin', note: '祭 both sides · shop fronts and strings' },
  { file: 'cozy/lantern_red_inked.glb', label: 'Red chōchin (inked)', note: 'Comic variant · wavering ink ribs, chunkier caps' },
  { file: 'cozy/lantern_round.glb', label: 'Round lantern', note: 'Tinted per copy in code · strings' },
  { file: 'cozy/balcony_garden.glb', label: 'Balcony garden', note: 'Pots, flower box, blind, laundry', turn: 0.3 },
  { file: 'cozy/outdoor_stair.glb', label: 'Outdoor stair', note: 'One storey up a facade, pots on the steps', turn: 0.3 },
  { file: 'cozy/ac_pair.glb', label: 'AC units', note: 'Stacked pair, pipe covers, a cactus', turn: 0.3 },
  { file: 'cozy/pipe_run.glb', label: 'Pipe run', note: 'Drainpipe, gas meter, conduit', turn: 0.3 },
  { file: 'cozy/sign_stack.glb', label: 'Stacked signs', note: '喫茶 · 湯 · ラーメン · BAR 夜 · カラオケ', turn: 0.3 },
  { file: 'cozy/rooftop_deck.glb', label: 'Rooftop deck', note: 'Bench, shed, pots, parasol, bulb string' },
  { node: <StringDemo />, size: 3.6, label: 'Lantern and bulb strings', note: 'Code: instanced, tinted per lantern' },
  { node: <PetalDemo />, size: 3, label: 'Falling petals', note: 'Code: one draw call, fewer on phones' },
  { node: <CableDemo />, size: 3.6, label: 'Overhead cables', note: 'Code: merged into one mesh per street' },
];

const POLE: [number, number, number][] = [[-2.2, 0, 0], [2.2, 0, 0]];
function Poles() {
  return (
    <>
      {POLE.map((p, i) => (
        <mesh key={i} position={[p[0], 1.6, 0]}>
          <cylinderGeometry args={[0.06, 0.07, 3.2, 8]} />
          <meshStandardMaterial color="#5a4a6a" />
        </mesh>
      ))}
    </>
  );
}
const STRING_A: Span[] = [{ a: [-2.2, 3.0, 0], b: [2.2, 3.0, 0], sag: 0.5 }];
const STRING_B: Span[] = [{ a: [-2.2, 2.3, 0], b: [2.2, 2.3, 0], sag: 0.45 }];
function StringDemo() {
  const lanterns = lanternsAlong(STRING_B, 0.75);
  return (
    <group position={[0, -1.6, 0]}>
      <Poles />
      <LightStrings spans={STRING_A} />
      <Wires spans={STRING_B} radius={0.01} />
      <Cozy src="lantern_round" at={lanterns.filter((_, i) => i % 3 !== 1)} glow={1.3} />
      <Cozy src="lantern_red" at={lanterns.filter((_, i) => i % 3 === 1).map((l) => ({ ...l, tint: undefined }))} glow={1.2} />
    </group>
  );
}
const PETAL_SRC = [{ p: [0, -1.6, 0] as [number, number, number], r: 1.6, h: 3.2 }];
function PetalDemo() {
  return <Petals sources={PETAL_SRC} perTree={160} />;
}
const CABLES: Span[] = [
  { a: [-2.2, 3.1, 0], b: [2.2, 2.9, 0], sag: 0.35 },
  { a: [-2.2, 3.0, 0.05], b: [2.2, 3.0, -0.05], sag: 0.5 },
  { a: [-2.2, 2.7, 0], b: [2.2, 2.8, 0], sag: 0.6 },
  { a: [-2.2, 2.5, 0.08], b: [2.2, 3.1, 0], sag: 0.4 },
];
function CableDemo() {
  return (
    <group position={[0, -1.6, 0]}>
      <Poles />
      <Wires spans={CABLES} radius={0.022} />
    </group>
  );
}

const COLS = 5;
/** Columns in use (fewer when ?only= picks a few). */
let cols = COLS;
const CELL = 2.4;
const FOV = 22;

function Fitted({ object, index, rows, turn = 0 }: { object: THREE.Object3D; index: number; rows: number; turn?: number }) {
  const group = useRef<THREE.Group>(null);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const cx = (col - (cols - 1) / 2) * CELL;
  const cy = ((rows - 1) / 2 - row) * CELL;
  useLayoutEffect(() => {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const s = (CELL * 0.66) / Math.max(size.x, size.y, size.z);
    object.scale.setScalar(s);
    const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
    object.position.set(-c.x, -c.y, -c.z);
  }, [object]);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = turn - 0.45 + Math.sin(clock.elapsedTime * 0.3 + index) * 0.4;
  });
  return (
    <group position={[cx, cy + 0.14, 0]}>
      <group ref={group} rotation={[0.16, 0, 0]}>
        <primitive object={object} />
      </group>
    </group>
  );
}

function ModelItem({ item, index, rows }: { item: CozyItem; index: number; rows: number }) {
  const gltf = useGLTF(url(`models/${item.file}`));
  const object = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return <Fitted object={object} index={index} rows={rows} turn={item.turn} />;
}

function NodeItem({ item, index, rows }: { item: CozyItem; index: number; rows: number }) {
  const s = (CELL * 0.66) / (item.size ?? 1);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = -0.35 + Math.sin(clock.elapsedTime * 0.3 + index) * 0.3;
  });
  return (
    <group position={[(col - (cols - 1) / 2) * CELL, ((rows - 1) / 2 - row) * CELL + 0.14, 0]}>
      <group ref={group} rotation={[0.16, 0, 0]} scale={s}>
        {item.node}
      </group>
    </group>
  );
}

/** Toon materials on everything that streams in. */
function Stylize() {
  const { scene } = useThree();
  const ramp = useMemo(() => toonRamp(), []);
  const cache = useMemo(() => new Map<THREE.Material, THREE.Material>(), []);
  const frame = useRef(0);
  useFrame(() => {
    if (frame.current++ % 15) return;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.styled) return;
      mesh.userData.styled = true;
      const swap = (m: THREE.Material) => {
        let t = cache.get(m);
        if (!t) cache.set(m, (t = toToon(m, ramp)));
        return t;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
  });
  return null;
}

function Rig({ rows }: { rows: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const w = cols * CELL;
    const h = rows * CELL;
    const aspect = size.width / size.height;
    const half = Math.max(h / 2, w / 2 / aspect);
    cam.fov = FOV;
    cam.position.set(0, 0, half / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    cam.near = 1;
    cam.far = 200;
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size, rows]);
  return null;
}

export default function CozySheet() {
  // ?only=lantern,ivy shows just the matching items (close-ups).
  // ?cols=2 sets the column count (side-by-side comparisons).
  const q = new URLSearchParams(location.search);
  const only = q.get('only')?.toLowerCase().split(',');
  const items = only ? ITEMS.filter((it) => only.some((o) => it.label.toLowerCase().includes(o))) : ITEMS;
  cols = Math.min(Number(q.get('cols')) || COLS, items.length);
  const rows = Math.ceil(items.length / cols);
  return (
    <div className="sheet" style={{ aspectRatio: `${cols} / ${rows}` }}>
      <Canvas dpr={[1, 2]} gl={{ antialias: false, preserveDrawingBuffer: true }} camera={{ fov: FOV }}>
        <FxContext.Provider value={{ on: true, high: true }}>
          <color attach="background" args={['#2a1840']} />
          <Rig rows={rows} />
          <ambientLight intensity={0.25} />
          <hemisphereLight args={['#c08cff', '#2a1430', 0.9]} />
          {/* Moonlight from the upper left, a warm lantern key front-right, a pink rim. */}
          <directionalLight position={[-6, 8, 8]} intensity={1.1} color="#c9b8ff" />
          <directionalLight position={[5, 3, 8]} intensity={1.4} color="#ffc48a" />
          <directionalLight position={[2, 4, -8]} intensity={1.0} color="#ff5fa8" />
          <Suspense fallback={null}>
            {items.map((it, i) =>
              it.file ? <ModelItem key={it.label} item={it} index={i} rows={rows} /> : <NodeItem key={it.label} item={it} index={i} rows={rows} />,
            )}
          </Suspense>
          <Stylize />
          <EffectComposer multisampling={4}>
            <Ink />
            <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.72} radius={0.75} />
            <GradientGrade amount={0.12} saturation={1.3} exposure={1.35} low="#2a1a6e" mid="#d0408f" high="#ffe0b8" />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
            <Vignette offset={0.4} darkness={0.3} />
            <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.18} />
          </EffectComposer>
        </FxContext.Provider>
      </Canvas>
      <ol className="labels" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {items.map((it) => (
          <li key={it.label}>
            <strong>{it.label}</strong>
            <span>{it.note}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
