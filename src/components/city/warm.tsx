import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import * as THREE from 'three';

/*
 * Shader and texture warm-up, so nothing freezes the first frame it's drawn.
 *
 * three compiles a material's shader the first time it's drawn and waits for
 * the GPU to finish, which on a laptop can hold a frame for a second. These
 * helpers do that work ahead of time with compileAsync (the browser's parallel
 * compile, where it has one) and upload textures before they're needed.
 */

// The frames draw into the effect composer's buffer, not the screen, and three
// builds a different shader for that (linear, not tone mapped). Compiling with
// any render target bound builds the one the frames will actually use.
let probe: THREE.WebGLRenderTarget | null = null;

/** Compiles `object`'s shaders for `scene`'s lights and uploads its textures. Resolves when done (or after `max` ms). */
export function prewarm(gl: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, max = 8000) {
  probe ??= new THREE.WebGLRenderTarget(1, 1);
  const prev = gl.getRenderTarget();
  let compiling: Promise<unknown>;
  gl.setRenderTarget(probe);
  try {
    compiling = gl.compileAsync(object, camera, scene);
  } catch {
    compiling = Promise.resolve();
  } finally {
    gl.setRenderTarget(prev);
  }
  const seen = new Set<THREE.Texture>();
  object.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) {
      for (const v of Object.values(mat)) {
        if (v instanceof THREE.Texture && !seen.has(v) && v.image) {
          seen.add(v);
          gl.initTexture(v);
        }
      }
    }
  });
  return Promise.race([compiling.catch(() => {}), new Promise((r) => setTimeout(r, max))]).then(() => {});
}

/** Warms materials that aren't in the scene yet (one throwaway box each). Their shaders are shared with any material set up the same way. */
export function prewarmMaterials(gl: THREE.WebGLRenderer, materials: THREE.Material[], camera: THREE.Camera, scene: THREE.Scene) {
  const box = new THREE.BoxGeometry();
  const group = new THREE.Group();
  for (const m of materials) group.add(new THREE.Mesh(box, m));
  return prewarm(gl, group, camera, scene).then(() => box.dispose());
}

/** Resolves once no model has been loading for a few checks in a row (or after `max` ms). */
export function modelsSettled(max = 6000) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    let quiet = 0;
    const t = setInterval(() => {
      quiet = useProgress.getState().active ? 0 : quiet + 1;
      if ((quiet >= 3 && performance.now() - start > 300) || performance.now() - start > max) {
        clearInterval(t);
        resolve();
      }
    }, 100);
  });
}

/**
 * Mounts its children hidden, waits for their models, compiles their shaders
 * and uploads their textures in the background, then shows them. For detail
 * that mounts as the camera heads somewhere (a building's props), so its first
 * frame doesn't stall the flight in. `fallback` (simple stand-ins) shows
 * until then.
 */
export function Warm({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const [shown, setShown] = useState(false);
  const store = useThree((s) => s.get);
  useEffect(() => {
    let live = true;
    void modelsSettled().then(() => {
      const { gl, camera, scene } = store();
      if (!live || !ref.current) return;
      return prewarm(gl, ref.current, camera, scene).then(() => {
        if (live) setShown(true);
      });
    });
    return () => {
      live = false;
    };
  }, [store]);
  return (
    <>
      {!shown && fallback}
      <group ref={ref} visible={shown}>
        {children}
      </group>
    </>
  );
}
