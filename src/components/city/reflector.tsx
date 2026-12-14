import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { extend, useFrame, useThree } from '@react-three/fiber';
import { BlurPass } from '@react-three/drei/materials/BlurPass';
import { MeshReflectorMaterial as MeshReflectorMaterialImpl } from '@react-three/drei/materials/MeshReflectorMaterial';
import * as THREE from 'three';

/**
 * The wet ground's mirror: drei's MeshReflectorMaterial, forked to render the
 * reflection with a camera *layer mask* (docs/PERFORMANCE.md).
 *
 *  - mode 'full': the reflection sees what the main camera sees (a second
 *    render of the whole city; the `ultra` rung only).
 *  - mode 'neon': it sees only REFLECT_LAYER: what glows (lights, neon signs,
 *    lit windows, emissive props, the sky). On wet asphalt that is what a
 *    reflection actually shows, for a few dozen draw calls instead of the city.
 *
 * Objects are put on the layer automatically (tagGlow, about once a second),
 * so building code doesn't have to. `userData.reflect = true | false` on a mesh
 * overrides the guess.
 */
export const REFLECT_LAYER = 5;

/** Instanced meshes heavier than this per copy stay out of the neon pass (the building kit's bodies). */
const MAX_INSTANCE_TRIS = 300;
/** Single meshes heavier than this stay out too (a street lamp's whole pole, for its little bulb). */
const MAX_MESH_TRIS = 2500;

extend({ MeshReflectorMaterialImpl });

/**
 * Does a texture have anything bright in it? Baked props all carry an emissive
 * map, mostly black; only the ones with lit screens, signs or bulbs glow.
 * Measured once per texture on a 64 px copy (null while it's still loading).
 */
const bright = new WeakMap<THREE.Texture, boolean>();
let probe: CanvasRenderingContext2D | null = null;
function hasBrightPixels(t: THREE.Texture): boolean | null {
  const known = bright.get(t);
  if (known !== undefined) return known;
  const img = t.image as CanvasImageSource & { width?: number; height?: number };
  if (!img || !img.width || !img.height) return null;
  try {
    probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!probe) return true;
    const N = 64;
    probe.canvas.width = N;
    probe.canvas.height = N;
    probe.clearRect(0, 0, N, N);
    probe.drawImage(img, 0, 0, N, N);
    const d = probe.getImageData(0, 0, N, N).data;
    let lit = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 > 100) lit++;
    const result = lit / (N * N) > 0.003;
    bright.set(t, result);
    return result;
  } catch {
    bright.set(t, true); // can't read it (cross-origin): assume it glows
    return true;
  }
}

function glows(m: THREE.Material): boolean {
  if (m.userData.reflect !== undefined) return !!m.userData.reflect;
  const basic = m as THREE.MeshBasicMaterial;
  if (basic.isMeshBasicMaterial) {
    const c = basic.color;
    return !basic.transparent || basic.opacity > 0.3 ? c.r + c.g + c.b > 0.15 : false;
  }
  const std = m as THREE.MeshStandardMaterial;
  if (std.emissive && std.emissiveIntensity > 0) {
    const e = std.emissive;
    if ((e.r + e.g + e.b) * std.emissiveIntensity <= 0.15) return false;
    return std.emissiveMap ? hasBrightPixels(std.emissiveMap) === true : true;
  }
  return false;
}

function tris(g: THREE.BufferGeometry): number {
  return (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
}

/** Put everything that glows on REFLECT_LAYER. Cheap enough to re-run as props load. */
export function tagGlow(scene: THREE.Object3D) {
  scene.traverse((o) => {
    if ((o as THREE.Light).isLight) {
      o.layers.enable(REFLECT_LAYER);
      return;
    }
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // Hidden by <Static> (merged into another mesh): leave its layers alone.
    if (mesh.userData.merged) return;
    let want: boolean;
    if (mesh.userData.reflect !== undefined) want = !!mesh.userData.reflect;
    else {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      want = mats.some((m) => m && !(m as THREE.ShaderMaterial).isShaderMaterial && glows(m));
      const limit = (mesh as THREE.InstancedMesh).isInstancedMesh ? MAX_INSTANCE_TRIS : MAX_MESH_TRIS;
      if (want && tris(mesh.geometry) > limit) want = false;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) want = false;
    }
    if (want) mesh.layers.enable(REFLECT_LAYER);
    else mesh.layers.disable(REFLECT_LAYER);
  });
}

export interface ReflectorProps {
  mode: 'full' | 'neon';
  /** Keep the last reflection instead of rendering a new one (the camera is indoors). */
  paused?: boolean;
  resolution?: number;
  blur?: [number, number];
  mixBlur?: number;
  mixStrength?: number;
  mirror?: number;
  minDepthThreshold?: number;
  maxDepthThreshold?: number;
  depthScale?: number;
  depthToBlurRatioBias?: number;
  distortion?: number;
  mixContrast?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export const ReflectorMaterial = forwardRef<THREE.Material, ReflectorProps>(function ReflectorMaterial(
  {
    mode,
    paused = false,
    mixBlur = 0,
    mixStrength = 1,
    resolution = 256,
    blur: blurIn = [0, 0],
    minDepthThreshold = 0.9,
    maxDepthThreshold = 1,
    depthScale = 0,
    depthToBlurRatioBias = 0.25,
    mirror = 0,
    distortion = 1,
    mixContrast = 1,
    ...props
  },
  ref,
) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const [blurX, blurY] = blurIn;
  const hasBlur = blurX + blurY > 0;
  const materialRef = useRef<THREE.Material & { parent?: THREE.Object3D; __r3f?: any }>(null!);
  useImperativeHandle(ref, () => materialRef.current, []);
  const [s] = useState(() => ({
    plane: new THREE.Plane(),
    normal: new THREE.Vector3(),
    reflectorPos: new THREE.Vector3(),
    cameraPos: new THREE.Vector3(),
    rotation: new THREE.Matrix4(),
    lookAt: new THREE.Vector3(0, 0, -1),
    clipPlane: new THREE.Vector4(),
    view: new THREE.Vector3(),
    target: new THREE.Vector3(),
    q: new THREE.Vector4(),
    textureMatrix: new THREE.Matrix4(),
    camera: new THREE.PerspectiveCamera(),
  }));
  const tagTimer = useRef(0);

  const parentOf = () => materialRef.current?.parent ?? materialRef.current?.__r3f?.parent?.object;

  /** Places the mirrored camera (drei's code, unchanged). Returns false when looking at the back. */
  const beforeRender = useCallback(() => {
    const parent = parentOf();
    if (!parent) return false;
    const v = s.camera;
    s.reflectorPos.setFromMatrixPosition(parent.matrixWorld);
    s.cameraPos.setFromMatrixPosition(camera.matrixWorld);
    s.rotation.extractRotation(parent.matrixWorld);
    s.normal.set(0, 0, 1).applyMatrix4(s.rotation);
    s.view.subVectors(s.reflectorPos, s.cameraPos);
    if (s.view.dot(s.normal) > 0) return false;
    s.view.reflect(s.normal).negate().add(s.reflectorPos);
    s.rotation.extractRotation(camera.matrixWorld);
    s.lookAt.set(0, 0, -1).applyMatrix4(s.rotation).add(s.cameraPos);
    s.target.subVectors(s.reflectorPos, s.lookAt).reflect(s.normal).negate().add(s.reflectorPos);
    v.position.copy(s.view);
    v.up.set(0, 1, 0).applyMatrix4(s.rotation).reflect(s.normal);
    v.lookAt(s.target);
    v.far = camera.far;
    v.updateMatrixWorld();
    v.projectionMatrix.copy(camera.projectionMatrix);
    s.textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    s.textureMatrix.multiply(v.projectionMatrix).multiply(v.matrixWorldInverse).multiply(parent.matrixWorld);
    // Oblique near plane at the mirror (terathon.com/lengyel/Lengyel-Oblique.pdf).
    s.plane.setFromNormalAndCoplanarPoint(s.normal, s.reflectorPos).applyMatrix4(v.matrixWorldInverse);
    s.clipPlane.set(s.plane.normal.x, s.plane.normal.y, s.plane.normal.z, s.plane.constant);
    const p = v.projectionMatrix.elements;
    s.q.set((Math.sign(s.clipPlane.x) + p[8]) / p[0], (Math.sign(s.clipPlane.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    s.clipPlane.multiplyScalar(2 / s.clipPlane.dot(s.q));
    p[2] = s.clipPlane.x;
    p[6] = s.clipPlane.y;
    p[10] = s.clipPlane.z + 1;
    p[14] = s.clipPlane.w;
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  const [fbo1, fbo2, blurpass, reflectorProps] = useMemo(() => {
    const parameters = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType };
    const fbo1 = new THREE.WebGLRenderTarget(resolution, resolution, parameters);
    fbo1.depthBuffer = true;
    fbo1.depthTexture = new THREE.DepthTexture(resolution, resolution);
    fbo1.depthTexture.format = THREE.DepthFormat;
    fbo1.depthTexture.type = THREE.UnsignedShortType;
    const fbo2 = new THREE.WebGLRenderTarget(resolution, resolution, parameters);
    const blurpass = new BlurPass({ gl, resolution, width: blurX, height: blurY, minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias });
    const reflectorProps = {
      mirror,
      textureMatrix: s.textureMatrix,
      mixBlur,
      tDiffuse: fbo1.texture,
      tDepth: fbo1.depthTexture,
      tDiffuseBlur: fbo2.texture,
      hasBlur,
      mixStrength,
      minDepthThreshold,
      maxDepthThreshold,
      depthScale,
      depthToBlurRatioBias,
      distortion,
      mixContrast,
      'defines-USE_BLUR': hasBlur ? '' : undefined,
      'defines-USE_DEPTH': depthScale > 0 ? '' : undefined,
    };
    return [fbo1, fbo2, blurpass, reflectorProps] as const;
  }, [gl, blurX, blurY, resolution, mirror, hasBlur, mixBlur, mixStrength, minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias, distortion, mixContrast, s]);

  useEffect(
    () => () => {
      fbo1.dispose();
      fbo2.dispose();
    },
    [fbo1, fbo2],
  );

  useFrame((_, dt) => {
    const parent = parentOf();
    if (!parent || paused) return;
    if (mode === 'neon') {
      tagTimer.current -= dt;
      if (tagTimer.current <= 0) {
        tagTimer.current = 1;
        tagGlow(scene);
      }
      s.camera.layers.set(REFLECT_LAYER);
    } else {
      s.camera.layers.mask = camera.layers.mask;
    }
    if (!beforeRender()) return;
    parent.visible = false;
    gl.setRenderTarget(fbo1);
    gl.state.buffers.depth.setMask(true);
    if (!gl.autoClear) gl.clear();
    gl.render(scene, s.camera);
    if (hasBlur) blurpass.render(gl, fbo1, fbo2);
    parent.visible = true;
    gl.setRenderTarget(null);
  });

  return (
    <meshReflectorMaterialImpl
      attach="material"
      // Defines can't change on a live material, so a new one is made instead.
      key={'key' + reflectorProps['defines-USE_BLUR'] + reflectorProps['defines-USE_DEPTH']}
      ref={materialRef}
      {...reflectorProps}
      {...props}
    />
  );
});
