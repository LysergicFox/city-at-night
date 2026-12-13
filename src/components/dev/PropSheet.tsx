import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { FxContext, Grade, NeonEnvironment } from '../city/fx';
import { url } from '../../lib/url';

/**
 * Dev-only style sheet: the Blender-built props for one set, rendered by the
 * site's own pipeline (neon environment, bloom, grade, AGX) in the izakaya's
 * light, each slowly swaying so its sides show.
 */

export interface SheetItem {
  file: string;
  label: string;
  note: string;
  /** Glass the model leaves to code (docs/MODEL_GUIDELINES.md): a clear cylinder of radius r and height h, in metres. */
  glass?: { r: number; h: number; tint?: string };
}

const COLS = 4;
const CELL = 2.2; // world units per cell

function Item({ item, index, rows }: { item: SheetItem; index: number; rows: number }) {
  const gltf = useGLTF(url(`models/${item.file}`));
  const group = useRef<THREE.Group>(null);
  const model = useMemo(() => {
    const m = gltf.scene.clone(true);
    if (item.glass) {
      const { r, h, tint = '#ffffff' } = item.glass;
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, h, 40, 1, true),
        new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
      );
      glass.position.y = h / 2;
      m.add(glass);
    }
    return m;
  }, [gltf.scene, item.glass]);
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const cx = (col - (COLS - 1) / 2) * CELL;
  const cy = ((rows - 1) / 2 - row) * CELL;

  useLayoutEffect(() => {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = (CELL * 0.72) / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(s);
    const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
    model.position.set(-c.x, -c.y, -c.z);
  }, [model]);

  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = -0.6 + Math.sin(clock.elapsedTime * 0.35 + index) * 0.55;
  });

  return (
    <group position={[cx, cy + 0.12, 0]}>
      <group ref={group} rotation={[0.18, 0, 0]}>
        <primitive object={model} />
      </group>
    </group>
  );
}

function Rig({ rows }: { rows: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const w = COLS * CELL;
    const h = rows * CELL;
    cam.zoom = Math.min(size.width / w, size.height / h);
    cam.position.set(0, 0, 20);
    cam.updateProjectionMatrix();
  }, [camera, size, rows]);
  return null;
}

export default function PropSheet({ items }: { items: SheetItem[] }) {
  const rows = Math.ceil(items.length / COLS);
  return (
    <div className="sheet" style={{ aspectRatio: `${COLS} / ${rows}` }}>
      <Canvas orthographic dpr={[1, 2]} gl={{ antialias: true }} camera={{ near: 0.1, far: 100 }}>
        <FxContext.Provider value={{ on: true, high: true }}>
          <color attach="background" args={['#0b0812']} />
          <Rig rows={rows} />
          <NeonEnvironment />
          <ambientLight intensity={0.15} />
          <hemisphereLight args={['#6b4cff', '#0a0614', 0.35]} />
          {/* Izakaya light: warm key from above-front, pink neon rim from behind-left, cool fill. */}
          <directionalLight position={[3, 5, 6]} intensity={1.6} color="#ffc48a" />
          <directionalLight position={[-6, 2, -4]} intensity={1.4} color="#ff4fa0" />
          <directionalLight position={[6, -1, 3]} intensity={0.35} color="#7a8cff" />
          <Suspense fallback={null}>
            {items.map((it, i) => (
              <Item key={it.file} item={it} index={i} rows={rows} />
            ))}
          </Suspense>
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={1.6} luminanceThreshold={0.6} />
            <Grade />
            <ToneMapping mode={ToneMappingMode.AGX} />
            <Vignette offset={0.35} darkness={0.4} />
          </EffectComposer>
        </FxContext.Provider>
      </Canvas>
      <ol className="labels" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
        {items.map((it) => (
          <li key={it.file}>
            <strong>{it.label}</strong>
            <span>{it.note}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
