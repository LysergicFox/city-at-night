import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CityLayout } from '../../data/layout';
import { sound } from '../../lib/sound/engine';
import { startAmbience, type Ambience } from '../../lib/sound/ambience';

/**
 * Ties the sound to the 3D scene: the listener follows the camera, and the
 * ambience is mixed by where the camera is (inside the Japanese building,
 * at street level, or high over the city). Draws nothing.
 */

let ambience: Ambience | null = null;

/** Thunder for the sky's lightning (sky.tsx). */
export function thunder() {
  ambience?.thunder();
}

/** The Japanese building's interior, relative to its block (JapaneseBuilding.tsx). */
const INSIDE = { w: 3.5, d: 4, h: 7.2 };

export function SoundScape({ layout, wet }: { layout: CityLayout; wet: boolean }) {
  const jp = useMemo(() => layout.blocks.find((b) => b.id === 'interest-japanese'), [layout]);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);
  const last = useRef({ outdoor: -1, street: -1, altitude: -1, wet: !wet });

  useEffect(() => {
    sound.whenReady((ctx) => {
      if (!ambience) ambience = startAmbience(ctx, sound.amb, sound.noise);
      last.current.outdoor = -1; // force a mix update
    });
  }, []);

  useFrame(({ camera }) => {
    if (!sound.running || !ambience) return;
    const p = camera.position;
    camera.getWorldDirection(fwd);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    sound.setListener(p.x, p.y, p.z, fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);

    const inside = !!jp && Math.abs(p.x - jp.x) < INSIDE.w && Math.abs(p.z - jp.z) < INSIDE.d && p.y < INSIDE.h;
    const m = {
      outdoor: inside ? 0 : 1,
      street: THREE.MathUtils.clamp(1 - (p.y - 3) / 22, 0, 1),
      altitude: THREE.MathUtils.clamp((p.y - 12) / 70, 0, 1),
      wet,
    };
    const l = last.current;
    if (m.outdoor !== l.outdoor || m.wet !== l.wet || Math.abs(m.street - l.street) > 0.03 || Math.abs(m.altitude - l.altitude) > 0.03) {
      last.current = m;
      ambience.setMix(m);
    }
  });
  return null;
}
