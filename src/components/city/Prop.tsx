import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { url } from '../../lib/url';

/**
 * A CC0 model from public/models (credits in docs/ASSETS.md), fitted on load:
 * packs come in very different scales and pivots, so each prop is measured
 * and scaled to `fit` world units along `axis`, then anchored.
 *
 *   anchor 'bottom' — sits on y = 0, centred in x/z (furniture, food)
 *   anchor 'top'    — hangs from y = 0, centred in x/z (cables, hanging vines)
 *   anchor 'back'   — back face on z = 0, centred in x/y (wall-mounted)
 *   anchor 'pivot'  — the model's own origin (pots whose vines hang below)
 *
 * Models built to scale in Blender (tools/blender, public/models/izakaya)
 * omit `fit`: they keep their own size and origin.
 *
 * Loads lazily and renders nothing until ready; never blocks the scene.
 */

type V3 = [number, number, number];

export interface PropProps {
  /** File in public/models/, e.g. 'japanese/ramen.glb'. */
  src: string;
  /** Size along `axis`; omit to keep the model's own scale and origin. */
  fit?: number;
  axis?: 'x' | 'y' | 'z' | 'max';
  anchor?: 'bottom' | 'top' | 'back' | 'pivot';
  /** Rotate the model itself before measuring (e.g. stand a pipe upright). */
  orient?: V3;
  position?: V3;
  rotation?: V3;
  /** Play the first animation whose name contains this (e.g. 'Idle'). */
  animation?: string;
  /** Recolour by material name (substring match). */
  tint?: Record<string, string>;
  /** Make materials with these name substrings glow, e.g. screens. */
  glow?: Record<string, string>;
  /** Switchable glow: false dims every emissive material (a lamp turned off). */
  lit?: boolean;
}

export function Prop(props: PropProps) {
  return (
    <Suspense fallback={null}>
      <PropInner {...props} />
    </Suspense>
  );
}

function PropInner({ src, fit, axis = 'max', anchor = fit === undefined ? 'pivot' : 'bottom', orient, position, rotation, animation, tint, glow, lit }: PropProps) {
  const switchable = lit !== undefined;
  const gltf = useGLTF(url(`models/${src}`));
  const tintKey = JSON.stringify(tint ?? {}) + JSON.stringify(glow ?? {}) + JSON.stringify(orient ?? []) + switchable;

  const { object, scale, offset } = useMemo(() => {
    // SkeletonUtils.clone handles skinned meshes (the cat) as well as static ones.
    const object = cloneSkinned(gltf.scene);
    if (tint || glow) {
      object.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const swap = (m: THREE.Material) => {
          const std = m as THREE.MeshStandardMaterial;
          const tintHit = Object.entries(tint ?? {}).find(([k]) => m.name.includes(k));
          const glowHit = Object.entries(glow ?? {}).find(([k]) => m.name.includes(k));
          if (!tintHit && !glowHit) return m;
          const c = std.clone();
          if (tintHit) c.color.set(tintHit[1]);
          if (glowHit) {
            c.emissive.set(glowHit[1]);
            c.emissiveIntensity = 0.55;
            c.toneMapped = false;
          }
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
      });
    }
    if (switchable) {
      // Own copies, so switching this one off leaves other copies of the model alone.
      object.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const own = (m: THREE.Material) => {
          const c = m.clone() as THREE.MeshStandardMaterial;
          c.userData.emissiveOn = c.emissiveIntensity ?? 1;
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
      });
    }
    if (orient) object.rotation.set(...orient);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const along = axis === 'max' ? Math.max(size.x, size.y, size.z) : size[axis];
    const scale = fit !== undefined && along > 0 ? fit / along : 1;
    const c = box.getCenter(new THREE.Vector3());
    const offset: V3 =
      anchor === 'bottom'
        ? [-c.x, -box.min.y, -c.z]
        : anchor === 'top'
          ? [-c.x, -box.max.y, -c.z]
          : anchor === 'back'
            ? [-c.x, -c.y, -box.min.z]
            : [0, 0, 0];
    return { object, scale, offset: offset.map((v) => v * scale) as V3 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf.scene, fit, axis, anchor, tintKey]);

  useEffect(() => {
    if (!switchable) return;
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
        if (m.userData.emissiveOn !== undefined) m.emissiveIntensity = lit ? m.userData.emissiveOn : 0.03;
      }
    });
  }, [object, lit, switchable]);

  const ref = useRef<THREE.Group>(null);
  const { actions, names } = useAnimations(gltf.animations, ref);
  useEffect(() => {
    if (!animation) return;
    const name = names.find((n) => n.endsWith(`|${animation}`)) ?? names.find((n) => n.includes(animation));
    const action = name ? actions[name] : undefined;
    action?.reset().fadeIn(0.3).play();
    return () => {
      action?.fadeOut(0.3);
    };
  }, [actions, names, animation]);

  return (
    <group position={position} rotation={rotation}>
      <group position={offset} scale={scale}>
        <primitive ref={ref} object={object} />
      </group>
    </group>
  );
}
