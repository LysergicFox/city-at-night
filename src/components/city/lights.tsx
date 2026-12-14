import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { REFLECT_LAYER } from './reflector';

/**
 * The scene's light budget (docs/PERFORMANCE.md).
 *
 * Every lit pixel pays for every real point light in the scene, so the scene
 * has a fixed handful of them (the count comes from the quality rung; a fixed
 * count also means shaders never recompile as the camera moves). Buildings and
 * the street *register* lights with <BudgetLight> instead of mounting
 * <pointLight>s, and the budget moves its real lights to the registered ones
 * that matter most for the current view, fading each in after a move.
 *
 * "Matters most" = closest to where the camera is looking, relative to the
 * light's reach (distance ÷ range): a district's wide 30-unit wash wins at the
 * overview; a 5-unit desk lamp wins when the camera is at the desk.
 */

export interface VirtualLight {
  /** World position; refreshed from `anchor` when it has one. */
  pos: THREE.Vector3;
  anchor?: THREE.Object3D | null;
  color: THREE.Color;
  intensity: number;
  /** Range (three's `distance`). */
  distance: number;
  decay: number;
  /** > 1 wins over equally placed lights. */
  priority: number;
}

interface Registry {
  lights: Set<VirtualLight>;
}

const BudgetContext = createContext<Registry | null>(null);

const _focus = new THREE.Vector3();
const _fwd = new THREE.Vector3();

/** Owns the real lights; wrap the whole scene in it. */
export function LightBudget({ count, children }: { count: number; children: ReactNode }) {
  const registry = useMemo<Registry>(() => ({ lights: new Set() }), []);
  const real = useRef<(THREE.PointLight | null)[]>([]);
  const slots = useRef<(VirtualLight | null)[]>([]);
  const timer = useRef(0);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    slots.current = Array(count).fill(null);
    timer.current = 0;
  }, [count]);

  useFrame((_, dt) => {
    timer.current -= dt;
    if (timer.current <= 0) {
      timer.current = 0.3;
      camera.getWorldDirection(_fwd);
      _focus.copy(camera.position).addScaledVector(_fwd, 6);
      const scored: { v: VirtualLight; s: number }[] = [];
      for (const v of registry.lights) {
        if (v.intensity <= 0) continue;
        if (v.anchor) {
          if (!visibleInScene(v.anchor)) continue;
          v.anchor.getWorldPosition(v.pos);
        }
        const d = Math.hypot(v.pos.x - _focus.x, (v.pos.y - _focus.y) * 0.5, v.pos.z - _focus.z);
        scored.push({ v, s: d / Math.max(0.5, v.distance) / v.priority });
      }
      scored.sort((a, b) => a.s - b.s);
      const wanted = scored.slice(0, count).map((x) => x.v);
      // Keep lights on the ones still wanted; move only the others.
      const s = slots.current;
      for (let i = 0; i < s.length; i++) if (s[i] && !wanted.includes(s[i]!)) s[i] = null;
      for (const v of wanted) {
        if (s.includes(v)) continue;
        const i = s.indexOf(null);
        if (i < 0) break;
        s[i] = v;
        const l = real.current[i];
        if (l) {
          l.position.copy(v.pos);
          l.intensity = 0;
        }
      }
    }
    const k = Math.min(1, dt * 3);
    real.current.forEach((l, i) => {
      if (!l) return;
      const v = slots.current[i];
      if (v) {
        // Follow live changes (a lamp switched off, a moving anchor).
        l.position.copy(v.pos);
        l.color.copy(v.color);
        l.distance = v.distance;
        l.decay = v.decay;
      }
      l.intensity += ((v ? v.intensity : 0) - l.intensity) * k;
    });
  });

  return (
    <BudgetContext.Provider value={registry}>
      {Array.from({ length: count }, (_, i) => (
        <pointLight key={`${count}-${i}`} ref={(l) => {
            real.current[i] = l;
            // Lit the same in the reflection pass, so shaders match (reflector.tsx).
            l?.layers.enable(REFLECT_LAYER);
          }} intensity={0} decay={2} distance={10} />
      ))}
      {children}
    </BudgetContext.Provider>
  );
}

function visibleInScene(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

type V3 = [number, number, number];

export interface BudgetLightProps {
  position?: V3;
  color?: THREE.ColorRepresentation;
  intensity?: number;
  distance?: number;
  decay?: number;
  priority?: number;
}

/**
 * A point light that competes for the scene's light budget. Same props as a
 * <pointLight> (position is local to the parent, like any child); intensity 0
 * takes it out of the running.
 */
export function BudgetLight({ position = [0, 0, 0], color = '#ffffff', intensity = 1, distance = 10, decay = 2, priority = 1 }: BudgetLightProps) {
  const registry = useContext(BudgetContext);
  const anchor = useRef<THREE.Group>(null);
  const v = useMemo<VirtualLight>(
    () => ({ pos: new THREE.Vector3(), color: new THREE.Color(), intensity: 0, distance: 10, decay: 2, priority: 1 }),
    [],
  );
  // Live props, applied every render.
  v.color.set(color);
  v.intensity = intensity;
  v.distance = distance;
  v.decay = decay;
  v.priority = priority;
  useLayoutEffect(() => {
    if (!registry) return;
    v.anchor = anchor.current;
    registry.lights.add(v);
    return () => {
      registry.lights.delete(v);
    };
  }, [registry, v]);
  return <group ref={anchor} position={position} />;
}

/** Register fixed world-space lights in bulk (the street's lamps and windows). */
export function useBudgetSpots(spots: { p: V3; color: string; intensity: number; distance: number }[]) {
  const registry = useContext(BudgetContext);
  useEffect(() => {
    if (!registry) return;
    const vs = spots.map<VirtualLight>((s) => ({
      pos: new THREE.Vector3(...s.p),
      color: new THREE.Color(s.color),
      intensity: s.intensity,
      distance: s.distance,
      decay: 2,
      priority: 1,
    }));
    vs.forEach((v) => registry.lights.add(v));
    return () => vs.forEach((v) => registry.lights.delete(v));
  }, [registry, spots]);
}
