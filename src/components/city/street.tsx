import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Static } from './Static';
import type { Block, CityLayout } from '../../data/layout';
import { url } from '../../lib/url';
import { CROSS_HALF, crossStreetX, cityFillers, type Filler } from './density';
import { FxOnly, LightPool } from './fx';
import { useBudgetSpots } from './lights';
import { Prop } from './Prop';
import { setPos, sound } from '../../lib/sound/engine';
import { honk, playAt, vend } from '../../lib/sound/sfx';
import { discover } from '../../lib/eggs';
import { Warm } from './warm';
import { CozyDressing, planCozyStreet, useCozyLevel, type Keepout } from './cozy';
import { popup, useHotspot, useSoundReady, worldPos } from './toys';

/**
 * Street level (Blender props from tools/blender/props/street): lamps, wall
 * lamps, awnings, bollards, utility poles with cables, traffic signals,
 * vending machines, parked and moving vehicles, and pedestrians, along main
 * street, the cross street at its start, the project plazas and the market.
 *
 * Light: every lamp spills light pools on the ground and walls (with fx), and
 * a small pool of real point lights follows the camera to the nearest lamps,
 * so walls, cars and people near the camera are actually lit.
 *
 * Models load once the camera first comes down to street level (`detail`);
 * until then, the overview shows simple lamp posts.
 */

type V3 = [number, number, number];
const WARM = '#ffd9a0';
const COOL = '#cfe6ff';

/* ================================================================ plan */

interface Placed {
  x: number;
  y?: number;
  z: number;
  ry: number;
  sx?: number;
}
interface Spot {
  p: V3;
  color: string;
  intensity: number;
  distance: number;
}
interface Pool {
  p: V3;
  size: number;
  scale?: [number, number];
  color: string;
  opacity: number;
  rotation?: V3;
}
interface Walk {
  from: [number, number];
  to: [number, number];
  speed: number;
  phase: number;
}
interface Standing {
  src: string;
  x: number;
  z: number;
  ry: number;
}

interface Plan {
  lamps: Placed[];
  wallLamps: Placed[];
  awnings: Placed[];
  bollards: Placed[];
  poles: Placed[];
  signals: Placed[];
  vending: Placed[];
  parked: (Placed & { src: string })[];
  standing: Standing[];
  walks: Walk[];
  spots: Spot[];
  pools: Pool[];
  cables: V3[][];
}

/** Rotate a local offset by ry about Y and add it to (x, z). */
function at(x: number, z: number, ry: number, local: V3): V3 {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return [x + local[0] * c + local[2] * s, local[1], z - local[0] * s + local[2] * c];
}

/** Facing a direction (dx, dz) in the xz plane: models face +z at ry = 0. */
const facing = (dx: number, dz: number) => Math.atan2(dx, dz);

function planStreet(layout: CityLayout, kept: Filler[], high: boolean): Plan {
  const plan: Plan = {
    lamps: [],
    wallLamps: [],
    awnings: [],
    bollards: [],
    poles: [],
    signals: [],
    vending: [],
    parked: [],
    standing: [],
    walks: [],
    spots: [],
    pools: [],
    cables: [],
  };
  const cx = crossStreetX(layout);
  const jobs = layout.blocks.filter((b) => b.kind === 'job').sort((a, b) => a.x - b.x);
  const payphone = layout.blocks.find((b) => b.kind === 'payphone');
  const jx0 = jobs.length ? jobs[0].x : 0;
  const jx1 = jobs.length ? jobs[jobs.length - 1].x : 0;
  const endX = payphone ? payphone.x : jx1 + 6;

  const lamp = (x: number, z: number, ry: number) => {
    plan.lamps.push({ x, z, ry });
    plan.spots.push({ p: at(x, z, ry, [0, 4.3, 1.2]), color: WARM, intensity: 22, distance: 14 });
    const head = at(x, z, ry, [0, 0.02, 1.2]);
    plan.pools.push({ p: head, size: 6, color: '#ffc98a', opacity: 0.34 });
    plan.pools.push({ p: at(x, z, ry, [0, 0.02, -0.5]), size: 2.6, color: '#ffcf8a', opacity: 0.22 });
  };
  /** Wall lamp on a facade whose outward normal is ry. */
  const wallLamp = (x: number, y: number, z: number, ry: number) => {
    plan.wallLamps.push({ x, y, z, ry });
    const bulb = at(x, z, ry, [0, y - 0.09, 0.3]);
    plan.spots.push({ p: bulb, color: '#ffcf8a', intensity: 3.5, distance: 5 });
    plan.pools.push({ p: at(x, z, ry, [0, y - 0.2, 0.02]), size: 1.8, scale: [1, 1.5], color: '#ffb36b', opacity: 0.32, rotation: [0, ry, 0] });
    plan.pools.push({ p: at(x, z, ry, [0, 0.02, 0.6]), size: 2.2, color: '#ffcf8a', opacity: 0.18 });
  };
  const awning = (x: number, y: number, z: number, ry: number, sx: number) => {
    plan.awnings.push({ x, y, z, ry, sx });
    plan.spots.push({ p: at(x, z, ry, [0, y - 0.3, 0.55]), color: '#fff0d8', intensity: 5, distance: 6 });
    plan.pools.push({ p: at(x, z, ry, [0, 0.02, 0.8]), size: 2.6, scale: [sx * 1.3, 0.8], color: '#ffd9a0', opacity: 0.42 });
    plan.pools.push({ p: at(x, z, ry, [0, y - 1.1, 0.02]), size: 2.4, scale: [sx * 1.1, 1], color: '#ffc98a', opacity: 0.28, rotation: [0, ry, 0] });
  };
  const bollard = (x: number, z: number) => {
    plan.bollards.push({ x, z, ry: 0 });
    plan.pools.push({ p: [x, 0.02, z], size: 1.5, color: '#ffd9a0', opacity: 0.3 });
  };
  const vending = (x: number, z: number, ry: number) => {
    plan.vending.push({ x, z, ry });
    plan.spots.push({ p: at(x, z, ry, [0, 1.2, 0.7]), color: COOL, intensity: 2.5, distance: 4 });
    plan.pools.push({ p: at(x, z, ry, [0, 0.02, 0.8]), size: 2, scale: [0.9, 1], color: '#bfe2ff', opacity: 0.4 });
  };
  const pole = (x: number, z: number, ry: number) => {
    plan.poles.push({ x, z, ry });
    plan.spots.push({ p: at(x, z, ry, [0, 4.8, 1.12]), color: WARM, intensity: 12, distance: 11 });
    plan.pools.push({ p: at(x, z, ry, [0, 0.02, 1.12]), size: 4.5, color: '#ffc98a', opacity: 0.28 });
  };

  /* ---------------------------------------------- main street */
  // A narrow street with no kerbs: lamps on its edges, people walk the road.
  const LZ = 1.85;
  const sideOf = (b: Block) => Math.sign(b.z); // -1: south side (-z)
  const lampXs: { x: number; side: number }[] = [{ x: cx + CROSS_HALF + 0.6, side: 1 }];
  jobs.forEach((j, i) => {
    lampXs.push({ x: j.x, side: -sideOf(j) });
    if (i < jobs.length - 1) lampXs.push({ x: j.x + 3.5, side: i % 2 ? 1 : -1 });
  });
  lampXs.push({ x: jx1 + 3.2, side: jobs.length % 2 ? -1 : 1 });
  for (const l of lampXs) lamp(l.x, l.side * LZ, l.side > 0 ? Math.PI : 0);

  // Job storefronts: a wall lamp either side of the door.
  for (const j of jobs) {
    const face = j.z - sideOf(j) * (j.d / 2);
    const ry = sideOf(j) > 0 ? Math.PI : 0;
    for (const dx of [-1.55, 1.55]) wallLamp(j.x + dx, 2.35, face, ry);
  }

  // Fillers fronting main street: awnings, wall lamps, one vending machine.
  const front = kept
    .filter((f) => f.x + f.w / 2 > cx + CROSS_HALF + 1 && f.x - f.w / 2 < endX)
    .map((f) => ({ f, face: f.z > 0 ? f.z - f.d / 2 : f.z + f.d / 2 }))
    .filter(({ face }) => Math.abs(face) > 2.8 && Math.abs(face) < 5.5)
    .sort((a, b) => a.f.x - b.f.x);
  let vended = false;
  front.forEach(({ f, face }, i) => {
    const ry = face > 0 ? Math.PI : 0;
    const x = THREE.MathUtils.clamp(f.x, cx + CROSS_HALF + 1.6, endX - 1);
    if (i % 2 === 0 && f.w >= 2.2) awning(x, 2.8, face, ry, Math.min(1, (f.w - 0.3) / 2.4));
    else wallLamp(x, 2.4, face, ry);
    if (!vended && f.w >= 2.4) {
      vended = true;
      const vx = x + (f.w / 2 - 0.9) * (ry ? 1 : -1);
      vending(vx, face + Math.sign(-face) * 0.4, ry);
      plan.standing.push({ src: 'pedestrian_phone', x: vx + (ry ? -0.9 : 0.9), z: face + Math.sign(-face) * 1.0, ry: ry + (ry ? 0.6 : -0.6) });
    }
  });

  // Utility poles across the street from each other, cables between them.
  const poleA = { x: cx + CROSS_HALF + 1.4, z: 2.35, ry: Math.PI };
  const poleB = { x: jx1 + 4.8, z: -2.35, ry: 0 };
  pole(poleA.x, poleA.z, poleA.ry);
  pole(poleB.x, poleB.z, poleB.ry);
  // Payphone end: bollards and someone on the phone; a scooter by the first job.
  plan.parked.push({ src: 'scooter', x: jx0 + 3.7, z: -1.75, ry: Math.PI / 2 });
  for (const dz of [-1.2, 1.2]) bollard(endX + 1.4, dz);
  plan.standing.push({ src: 'pedestrian_phone', x: endX - 0.1, z: 0.95, ry: Math.PI + 0.3 });
  // The payphone's neon roof lights the end of the street.
  plan.spots.push({ p: [endX, 2.7, 0], color: '#ffc857', intensity: 6, distance: 7 });
  plan.pools.push({ p: [endX, 0.02, 0], size: 3.6, color: '#ffc857', opacity: 0.35 });

  // People walking main street: toward the camera on the north side, away on the south.
  const wn = high ? 2 : 1;
  for (let i = 0; i < wn; i++) {
    plan.walks.push({ from: [endX - 1.6, 1.4], to: [cx + CROSS_HALF + 0.4, 1.4], speed: 1.25, phase: i / wn });
    plan.walks.push({ from: [cx + CROSS_HALF + 0.4, -1.3], to: [endX - 1.6, -1.3], speed: 1.35, phase: (i + 0.5) / wn });
  }

  /* ---------------------------------------------- cross street */
  const CZ = CROSS_HALF + 0.25;
  // Signals on the far side of the junction, one for each direction.
  plan.signals.push({ x: cx + CZ + 0.1, z: CZ + 0.9, ry: -Math.PI / 2 });
  plan.signals.push({ x: cx - CZ - 0.1, z: -CZ - 0.9, ry: Math.PI / 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bollard(cx + sx * (CZ + 0.15), sz * (CZ + 0.35));
  plan.standing.push({ src: 'pedestrian_phone', x: cx + CZ + 0.55, z: -CZ - 0.3, ry: -Math.PI / 2 - 0.3 });
  [-36, -26, -16, -6.5, 6.5, 16, 26, 36].forEach((z, i) => {
    const side = i % 2 ? 1 : -1;
    lamp(cx + side * CZ, z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
  });
  pole(cx - CZ - 0.5, 11, Math.PI / 2);
  pole(cx - CZ - 0.5, -12, Math.PI / 2);
  // Fillers fronting the cross street.
  kept
    .map((f) => ({ f, face: f.x > cx ? f.x - f.w / 2 : f.x + f.w / 2 }))
    .filter(({ f, face }) => Math.abs(face - cx) < 4.5 && Math.abs(f.z) > 3.5 && Math.abs(f.z) < 38)
    .forEach(({ f, face }, i) => {
      const ry = face > cx ? -Math.PI / 2 : Math.PI / 2;
      if (i % 3 === 0 && f.d >= 2.2 && Math.abs(face - cx) > 2.9) awning(face, 2.8, f.z, ry, Math.min(1, (f.d - 0.3) / 2.4));
      else if (i % 3 === 1) wallLamp(face, 2.4, f.z, ry);
    });

  /* ---------------------------------------------- project plazas */
  const projects = layout.blocks.filter((b) => b.kind === 'project');
  const rides = ['kei_car', 'delivery_van', 'scooter', 'taxi'];
  projects.forEach((b, i) => {
    const face = b.z + b.d / 2;
    for (const dx of [-1, 1]) {
      lamp(b.x + dx * (b.w / 2 + 0.6), face + 3.2, Math.PI);
      wallLamp(b.x + dx * (b.w / 2 - 0.35), 1.9, face, 0);
      bollard(b.x + dx * 1.3, face + 1.3);
    }
    // Parked beside the building, nose out, clear of the camera's view of the door.
    plan.parked.push({ src: rides[i % rides.length], x: b.x - b.w / 2 - 2.1, z: face + 1.6, ry: 0 });
    plan.standing.push({ src: 'pedestrian_phone', x: b.x - 2.6, z: face + 2.4, ry: 0.5 });
    if (high) plan.walks.push({ from: [b.x - 9, face + 4.0], to: [b.x + 9, face + 4.0], speed: 1.2, phase: i * 0.37 });
  });

  /* ---------------------------------------------- market */
  const marketBlocks = layout.blocks.filter((b) => b.district === 'market');
  const market = layout.districts.find((d) => d.slug === 'market');
  if (market && marketBlocks.length) {
    const mx0 = Math.min(...marketBlocks.map((b) => b.x - b.w / 2)) - 3;
    const mx1 = Math.max(...marketBlocks.map((b) => b.x + b.w / 2)) + 3;
    const streetZ = market.z + 6.5;
    for (const s of marketBlocks.filter((b) => b.kind === 'stall')) {
      for (const dx of [-1.3, 1.3]) wallLamp(s.x + dx, 2.3, s.z + s.d / 2, 0);
    }
    for (const dz of [-1.9, 1.9]) bollard(mx0 + 0.15, streetZ + dz);
    plan.parked.push({ src: 'scooter', x: mx1 - 4.8, z: market.z + 4.6, ry: -Math.PI / 2 + 0.2 });
    plan.standing.push({ src: 'pedestrian_phone', x: mx0 + 1.9, z: streetZ + 1.25, ry: Math.PI });
    plan.standing.push({ src: 'pedestrian_phone', x: mx1 - 1.3, z: market.z + 3.5, ry: Math.PI - 0.3 });
    for (const vx of [mx1 - 2.05, mx1 - 0.5]) vending(vx, market.z + 2.4, 0);
    const n = high ? 3 : 2;
    for (let i = 0; i < n; i++) {
      plan.walks.push({ from: [mx0 + 0.8, streetZ - 0.9], to: [mx1 - 0.8, streetZ - 0.9], speed: 1.1, phase: i / n });
      plan.walks.push({ from: [mx1 - 0.8, streetZ + 0.9], to: [mx0 + 0.8, streetZ + 0.9], speed: 1.2, phase: (i + 0.4) / n });
    }
  }

  /* ---------------------------------------------- cables */
  // Insulator tips of a pole's top and lower crossarm (see utility_pole.py).
  const tips = (p: Placed, y: number, half: number) => [at(p.x, p.z, p.ry, [-half, y, 0.05]), at(p.x, p.z, p.ry, [half, y, 0.05])];
  const span = (a: Placed, b: Placed) => {
    for (const [y, half] of [[7.81, 0.62], [7.01, 0.38]] as const) {
      const [a0, a1] = tips(a, y, half);
      const [b0, b1] = tips(b, y, half);
      // Pair the tips nearest each other so cables don't cross.
      const d = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[2] - q[2]);
      if (d(a0, b0) + d(a1, b1) <= d(a0, b1) + d(a1, b0)) plan.cables.push([a0, b0], [a1, b1]);
      else plan.cables.push([a0, b1], [a1, b0]);
    }
    // Two fat telecom cables lower down, from the pole shafts.
    for (const y of [5.3, 5.0]) plan.cables.push([at(a.x, a.z, a.ry, [0, y, 0.16]), at(b.x, b.z, b.ry, [0, y, 0.16])]);
  };
  span(plan.poles[0], plan.poles[1]);
  span(plan.poles[2], plan.poles[3]);
  // Drops from the main-street poles to the nearest facades.
  for (const p of plan.poles.slice(0, 2)) {
    const side = Math.sign(p.z);
    plan.cables.push([at(p.x, p.z, p.ry, [0, 5.6, 0]), [p.x + 3, 4.2, side * 3.2]]);
    plan.cables.push([at(p.x, p.z, p.ry, [0, 5.0, 0]), [p.x - 2.5, 3.8, side * 3.1]]);
  }
  return plan;
}

/* ================================================================ lights */

/** The lamps' and windows' lights compete for the scene's light budget (lights.tsx). */
function StreetLights({ spots }: { spots: Spot[] }) {
  useBudgetSpots(spots);
  return null;
}

/* ================================================================ fading models */

/** A clone of a street model whose materials can fade (for things that come and go). */
function useFadingModel(src: string) {
  const gltf = useGLTF(url(`models/street/${src}.glb`));
  return useMemo(() => {
    const object = gltf.scene.clone(true);
    const mats: THREE.Material[] = [];
    object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const swap = (m: THREE.Material) => {
        const c = m.clone();
        c.transparent = true;
        mats.push(c);
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    return { object, mats };
  }, [gltf.scene]);
}

function setOpacity(mats: THREE.Material[], o: number) {
  if (mats.length && Math.abs(mats[0].opacity - o) < 0.01) return;
  for (const m of mats) m.opacity = o;
}

/** Fade over the first and last `edge` units of a path of length L. */
const edgeFade = (s: number, L: number, edge: number) => Math.min(1, s / edge, (L - s) / edge);

/* ================================================================ pedestrians */

function Walker({ walk, src }: { walk: Walk; src: string }) {
  const { object, mats } = useFadingModel(src);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const [fx, fz] = walk.from;
  const dx = walk.to[0] - fx;
  const dz = walk.to[1] - fz;
  const L = Math.hypot(dx, dz);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = ((t * walk.speed) / L + walk.phase) % 1;
    const g = group.current;
    if (!g || !body.current) return;
    g.position.set(fx + dx * s, 0, fz + dz * s);
    // A gentle step bob and sway in place of a walk cycle.
    const step = t * walk.speed * 2.6 + walk.phase * 9;
    body.current.position.y = Math.abs(Math.sin(step)) * 0.035;
    body.current.rotation.z = Math.sin(step) * 0.025;
    setOpacity(mats, edgeFade(s * L, L, 1.2));
  });
  return (
    <group ref={group} rotation={[0, facing(dx, dz), 0]}>
      <group ref={body}>
        <primitive object={object} />
      </group>
    </group>
  );
}

/** Someone standing still, swaying a little. */
function Stander({ p }: { p: Standing }) {
  const body = useRef<THREE.Group>(null);
  const seed = p.x * 1.7 + p.z;
  useFrame(({ clock }) => {
    if (body.current) body.current.rotation.z = Math.sin(clock.elapsedTime * 0.7 + seed) * 0.012;
  });
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, p.ry, 0]}>
      <group ref={body}>
        <Prop src={`street/${p.src}.glb`} />
      </group>
    </group>
  );
}

/* ================================================================ vending */

const DRINKS = ['ガコン！', 'ガコン！', 'ゴトン！'];

/** Easter egg: click a vending machine and a can drops into the tray. */
function VendingMachine({ v }: { v: Placed }) {
  const ref = useRef<THREE.Group>(null);
  const busy = useRef(false);
  const { handlers } = useHotspot(() => {
    if (busy.current) return;
    busy.current = true;
    discover('vending');
    const p = worldPos(ref.current, 0.5);
    playAt(vend, p.x, p.y, p.z, { ref: 2 });
    window.setTimeout(() => {
      popup(DRINKS[Math.floor(Math.random() * DRINKS.length)], worldPos(ref.current, 0.9), '#7ff6ff');
      busy.current = false;
    }, 600);
  });
  return (
    <group ref={ref} position={[v.x, 0, v.z]} rotation={[0, v.ry, 0]} {...handlers}>
      <Prop src="street/vending_machine.glb" />
    </group>
  );
}

/* ================================================================ traffic */

/** Cross-street signal: green for traffic, then amber, then red (seconds). */
const CYCLE = { green: 10, amber: 2.5, red: 7 };
const CYCLE_T = CYCLE.green + CYCLE.amber + CYCLE.red;
function signalState(t: number): 'green' | 'amber' | 'red' {
  const c = t % CYCLE_T;
  return c < CYCLE.green ? 'green' : c < CYCLE.green + CYCLE.amber ? 'amber' : 'red';
}

const CAR_LEN: Record<string, number> = { taxi: 4.6, kei_car: 3.4, delivery_van: 3.5, scooter: 1.7 };
const LANE_LEN = 130;

interface CarState {
  src: string;
  s: number;
  v: number;
  vmax: number;
}

function Car({ src, register }: { src: string; register: (g: THREE.Group | null, mats: THREE.Material[]) => void }) {
  const { object, mats } = useFadingModel(src);
  const ref = useRef<THREE.Group>(null);
  // Easter egg: click a car and it toots its horn.
  const { handlers } = useHotspot(() => {
    const p = worldPos(ref.current, 1.0);
    playAt(honk, p.x, p.y, p.z, { ref: 3 });
    discover('honk');
    popup(src === 'scooter' ? 'ピッ' : 'プップー', p.add(new THREE.Vector3(0, 0.8, 0)), '#ffd06a');
  });
  useEffect(() => {
    register(ref.current, mats);
    return () => register(null, []);
  }, [register, mats]);
  return (
    <group ref={ref}>
      {/* Clicks on the body only, not its light on the road */}
      <group {...handlers}>
        <primitive object={object} />
      </group>
      <FxOnly>
        {/* Headlights on the wet road ahead, tail lights behind. */}
        <LightPool position={[0, 0.03, CAR_LEN[src] / 2 + 2.6]} size={4} scale={[0.6, 1.3]} color="#dfefff" opacity={0.32} />
        <LightPool position={[0, 0.03, -CAR_LEN[src] / 2 - 0.7]} size={1.8} scale={[0.8, 0.6]} color="#ff2a3a" opacity={0.3} />
      </FxOnly>
    </group>
  );
}

/**
 * Traffic on the cross street, keeping left, both ways. Cars follow the car
 * ahead and stop for the signal at the main-street junction.
 */
function Traffic({ cx, perLane, wet }: { cx: number; perLane: number; wet: boolean }) {
  const types = ['taxi', 'kei_car', 'delivery_van', 'scooter', 'taxi', 'kei_car'];
  const lanes = useMemo(
    () =>
      [1, -1].map((dir, li) => ({
        dir,
        // Keep left: heading +z is the +x side of the road.
        x: cx + dir * 0.85,
        // Stop line, in path distance from the lane start.
        stop: LANE_LEN / 2 - (CROSS_HALF + 1.9),
        cars: Array.from({ length: perLane }, (_, i): CarState => ({
          src: types[(i * 2 + li) % types.length],
          s: (i / perLane) * LANE_LEN + li * 9,
          v: 6,
          vmax: 7 + ((i * 3 + li) % 3),
        })),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cx, perLane],
  );
  const handles = useRef(new Map<CarState, { g: THREE.Group; mats: THREE.Material[] }>());
  const registers = useMemo(
    () =>
      lanes.flatMap((l) =>
        l.cars.map((c) => (g: THREE.Group | null, mats: THREE.Material[]) => {
          if (g) handles.current.set(c, { g, mats });
          else handles.current.delete(c);
        }),
      ),
    [lanes],
  );

  const voices = useEngineVoices(lanes);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const light = signalState(clock.elapsedTime);
    const audible = sound.running;
    for (const lane of lanes) {
      const order = [...lane.cars].sort((a, b) => a.s - b.s);
      order.forEach((c, i) => {
        const ahead = order[(i + 1) % order.length];
        const gapRaw = ahead === c ? Infinity : (ahead.s - c.s + LANE_LEN) % LANE_LEN;
        const gap = gapRaw - (CAR_LEN[ahead.src] + CAR_LEN[c.src]) / 2;
        let want = Math.min(c.vmax, Math.max(0, (gap - 1.8) / 1.1));
        // The front of the car relative to the stop line.
        const toLine = lane.stop - (c.s + CAR_LEN[c.src] / 2);
        if (light !== 'green' && toLine > -0.2 && toLine < 30) {
          const canStop = light === 'red' || toLine > (c.v * c.v) / 8;
          if (canStop) want = Math.min(want, Math.max(0, (toLine - 0.3) / 1.4));
        }
        const dv = want - c.v;
        c.v = Math.max(0, c.v + THREE.MathUtils.clamp(dv, -7 * dt, 2.5 * dt));
        c.s = (c.s + c.v * dt) % LANE_LEN;
        const h = handles.current.get(c);
        if (!h) return;
        const z = lane.dir * (c.s - LANE_LEN / 2);
        h.g.position.set(lane.x, 0, z);
        h.g.rotation.y = lane.dir > 0 ? 0 : Math.PI;
        const fade = edgeFade(c.s, LANE_LEN, 6);
        setOpacity(h.mats, fade);
        const voice = audible && voices.current.get(c);
        if (voice) voice.update(lane.x, z, c.v, fade, wet);
      });
    }
  });

  const cars = lanes.flatMap((l) => l.cars);
  return (
    <>
      {cars.map((c, i) => (
        <Suspense key={i} fallback={null}>
          <Car src={c.src} register={registers[i]} />
        </Suspense>
      ))}
    </>
  );
}

/** Lamp overlays on a signal model: green and amber glow when on, red dims when off. */
function SignalLamps() {
  const red = useRef<THREE.Mesh>(null);
  const amber = useRef<THREE.Mesh>(null);
  const green = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const s = signalState(clock.elapsedTime);
    if (red.current) red.current.visible = s !== 'red';
    if (amber.current) amber.current.visible = s === 'amber';
    if (green.current) green.current.visible = s === 'green';
  });
  const disc = useMemo(() => new THREE.CircleGeometry(0.115, 20), []);
  const mats = useMemo(
    () => ({
      off: new THREE.MeshStandardMaterial({ color: '#1a0606', roughness: 0.2 }),
      amber: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb020').multiplyScalar(4), toneMapped: false }),
      green: new THREE.MeshBasicMaterial({ color: new THREE.Color('#1affc8').multiplyScalar(4), toneMapped: false }),
    }),
    [],
  );
  // Lamp centres in the model (traffic_light.py): facing -x, along z.
  const lampAt = (z: number): V3 => [-0.153, 5.1, z];
  return (
    <group>
      <mesh ref={red} geometry={disc} material={mats.off} position={lampAt(2.89)} rotation={[0, -Math.PI / 2, 0]} />
      <mesh ref={amber} geometry={disc} material={mats.amber} position={lampAt(2.55)} rotation={[0, -Math.PI / 2, 0]} />
      <mesh ref={green} geometry={disc} material={mats.green} position={lampAt(2.21)} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  );
}

/**
 * Each car's engine and tyre hiss, placed at the car: a low saw whose pitch
 * follows its speed, and wet-road noise that grows as it goes faster.
 */
function useEngineVoices(lanes: { cars: CarState[] }[]) {
  const ready = useSoundReady();
  const voices = useRef(new Map<CarState, { update: (x: number, z: number, v: number, fade: number, wet: boolean) => void }>());
  useEffect(() => {
    if (!ready) return;
    const ctx = sound.ctx!;
    const stops: (() => void)[] = [];
    for (const c of lanes.flatMap((l) => l.cars)) {
      const pan = sound.panner(0, 0.5, 0, { ref: 2.5, rolloff: 1.3, bus: sound.amb });
      const scooter = c.src === 'scooter';
      const o = ctx.createOscillator();
      o.type = scooter ? 'square' : 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = scooter ? 500 : 240;
      const eg = ctx.createGain();
      eg.gain.value = 0;
      o.connect(lp).connect(eg).connect(pan);
      const n = ctx.createBufferSource();
      n.buffer = sound.noise.pink;
      n.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300;
      bp.Q.value = 0.6;
      const hg = ctx.createGain();
      hg.gain.value = 0;
      n.connect(bp).connect(hg).connect(pan);
      o.start();
      n.start(0, Math.random() * 3);
      voices.current.set(c, {
        update(x, z, v, fade, wet) {
          const t = ctx.currentTime;
          setPos(pan, x, 0.5, z, true);
          o.frequency.setTargetAtTime((scooter ? 70 : 34) + v * (scooter ? 14 : 6), t, 0.15);
          eg.gain.setTargetAtTime((0.035 + v * 0.004) * fade, t, 0.1);
          hg.gain.setTargetAtTime(v * (wet ? 0.014 : 0.005) * fade, t, 0.1);
        },
      });
      stops.push(() => {
        o.stop();
        n.stop();
        pan.disconnect();
      });
    }
    return () => {
      stops.forEach((f) => f());
      voices.current.clear();
    };
  }, [ready, lanes]);
  return voices;
}

/* ================================================================ road */

function CrossStreetRoad({ cx, wet }: { cx: number; wet: boolean }) {
  const marks = useMemo(() => {
    const out: { p: V3; s: [number, number] }[] = [];
    // Centre dashes, skipping the junction.
    for (let z = -64; z < 64; z += 3) if (Math.abs(z + 0.75) > CROSS_HALF + 2) out.push({ p: [cx, 0.012, z + 0.75], s: [0.08, 1.5] });
    // Zebra crossings across the cross street, either side of the junction.
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 6; i++) out.push({ p: [cx - CROSS_HALF + 0.3 + i * 0.52, 0.012, sz * (CROSS_HALF + 1.0)], s: [0.3, 1.3] });
      // Stop line for the lane approaching the junction from this side.
      out.push({ p: [cx - sz * 0.8, 0.012, sz * (CROSS_HALF + 1.9)], s: [1.5, 0.14] });
    }
    // Zebra across main street at the junction, and edge lines along it.
    for (let i = 0; i < 6; i++) out.push({ p: [cx + CROSS_HALF + 1.0, 0.012, -CROSS_HALF + 0.3 + i * 0.52], s: [1.3, 0.3] });
    return out;
  }, [cx]);
  const paint = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d8d4e0', roughness: 0.6, emissive: '#2a2830' }), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0.004, 0]}>
        <planeGeometry args={[CROSS_HALF * 2, LANE_LEN]} />
        {wet ? (
          <meshStandardMaterial color="#141024" roughness={0.35} transparent opacity={0.5} depthWrite={false} />
        ) : (
          <meshStandardMaterial color="#141024" roughness={0.5} />
        )}
      </mesh>
      {marks.map((m, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={m.p} material={paint}>
          <planeGeometry args={m.s} />
        </mesh>
      ))}
    </group>
  );
}

/** Sagging cables between points. */
function Cables({ spans }: { spans: V3[][] }) {
  const geometry = useMemo(() => {
    const parts: THREE.BufferGeometry[] = spans.map(([a, b]) => {
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const sag = 0.04 * len + 0.1;
      const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), mid, new THREE.Vector3(...b));
      return new THREE.TubeGeometry(curve, 16, 0.014, 4, false);
    });
    return mergeGeometries(parts);
  }, [spans]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#08070c" roughness={0.7} />
    </mesh>
  );
}

/** Concatenates non-indexed copies of geometries (position + normal only). */
function mergeGeometries(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((g) => g.toNonIndexed());
  const n = flat.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

/** Overview stand-ins until the models load: a pole and a glowing head per lamp. */
function LampStandIns({ lamps }: { lamps: Placed[] }) {
  const pole = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    lamps.forEach((l, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.ry);
      m.compose(new THREE.Vector3(l.x, 2.2, l.z), q, new THREE.Vector3(0.12, 4.4, 0.12));
      pole.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(...at(l.x, l.z, l.ry, [0, 4.42, 0.8])), q, new THREE.Vector3(0.25, 0.08, 1.0));
      head.current?.setMatrixAt(i, m);
    });
    for (const r of [pole, head]) {
      if (!r.current) continue;
      r.current.instanceMatrix.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
  }, [lamps]);
  const n = Math.max(1, lamps.length);
  return (
    <>
      <instancedMesh ref={pole} args={[undefined, undefined, n]}>
        <boxGeometry />
        <meshStandardMaterial color="#1a1726" roughness={0.5} metalness={0.6} />
      </instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, n]}>
        <boxGeometry />
        <meshBasicMaterial color={new THREE.Color(WARM).multiplyScalar(3)} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

/* ================================================================ cozy dressing */

/** Inputs for the cozy set on main street: storefronts, filler faces, roofs, and what to keep clear. */
function planCozy(layout: CityLayout, plan: Plan) {
  const cx = crossStreetX(layout);
  const jobs = layout.blocks.filter((b) => b.kind === 'job').sort((a, b) => a.x - b.x);
  const payphone = layout.blocks.find((b) => b.kind === 'payphone');
  const start = cx + CROSS_HALF + 0.6;
  const endX = payphone ? payphone.x : (jobs.length ? jobs[jobs.length - 1].x : 0) + 6;
  const face = (z: number, d: number) => z - Math.sign(z) * (d / 2);
  const jobFronts = jobs.map((j) => ({ x0: j.x - j.w / 2, x1: j.x + j.w / 2, face: face(j.z, j.d), h: j.h, d: j.d, ry: j.z > 0 ? Math.PI : 0 }));
  // Open pavement along each side: the street minus the storefronts on it.
  const lots: { x0: number; x1: number; side: number }[] = [];
  for (const side of [-1, 1]) {
    let from = start + 0.6;
    for (const j of jobs.filter((b) => Math.sign(b.z) === side)) {
      if (j.x - j.w / 2 - 0.3 > from) lots.push({ x0: from, x1: j.x - j.w / 2 - 0.3, side });
      from = Math.max(from, j.x + j.w / 2 + 0.3);
    }
    if (endX - 1.5 > from) lots.push({ x0: from, x1: endX - 1.5, side });
  }
  const keep: Keepout[] = [
    ...plan.lamps.map((p) => ({ x: p.x, z: p.z, r: 0.6 })),
    ...plan.poles.map((p) => ({ x: p.x, z: p.z, r: 0.6 })),
    ...plan.vending.map((p) => ({ x: p.x, z: p.z, r: 1.0 })),
    ...plan.bollards.map((p) => ({ x: p.x, z: p.z, r: 0.4 })),
    ...plan.signals.map((p) => ({ x: p.x, z: p.z, r: 0.6 })),
    ...plan.parked.map((p) => ({ x: p.x, z: p.z, r: 1.1 })),
    ...plan.standing.map((p) => ({ x: p.x, z: p.z, r: 0.6 })),
    ...(payphone ? [{ x: payphone.x, z: payphone.z, r: 1.6 }] : []),
  ];
  return planCozyStreet({
    jobs: jobFronts,
    lots,
    keep,
    x0: start + 1,
    x1: endX - 1,
  });
}

/* ================================================================ all */

export function Street({
  layout,
  count,
  high,
  detail,
  wet,
}: {
  layout: CityLayout;
  /** Filler count, to match DenseCity. */
  count: number;
  high: boolean;
  /** Load and show the models (true once the camera has been to street level). */
  detail: boolean;
  wet: boolean;
}) {
  const cx = crossStreetX(layout);
  const plan = useMemo(() => planStreet(layout, cityFillers(layout, count).kept, high), [layout, count, high]);
  const cozyLevel = useCozyLevel(high);
  const cozy = useMemo(() => planCozy(layout, plan), [layout, plan]);
  return (
    <group>
      {detail && <CozyDressing plan={cozy} level={cozyLevel} />}
      <Static>
        <CrossStreetRoad cx={cx} wet={wet} />
        <Cables spans={plan.cables} />
        <StreetLights spots={plan.spots} />
        <FxOnly>
          {plan.pools.map((p, i) => (
            <LightPool key={i} position={p.p} size={p.size} scale={p.scale} color={p.color} opacity={p.opacity} rotation={p.rotation} />
          ))}
        </FxOnly>
        {!detail && <LampStandIns lamps={plan.lamps} />}
        {detail && (
          <Warm fallback={<LampStandIns lamps={plan.lamps} />}>
            {plan.lamps.map((l, i) => (
              <Prop key={`l${i}`} src="street/street_lamp.glb" position={[l.x, 0, l.z]} rotation={[0, l.ry, 0]} />
            ))}
            {plan.poles.map((p, i) => (
              <Prop key={`p${i}`} src="street/utility_pole.glb" position={[p.x, 0, p.z]} rotation={[0, p.ry, 0]} />
            ))}
            {plan.wallLamps.map((w, i) => (
              <Prop key={`w${i}`} src="street/wall_lamp.glb" position={[w.x, w.y!, w.z]} rotation={[0, w.ry, 0]} />
            ))}
            {plan.awnings.map((a, i) => (
              <group key={`a${i}`} position={[a.x, a.y!, a.z]} rotation={[0, a.ry, 0]} scale={[a.sx ?? 1, 1, 1]}>
                <Prop src="street/awning.glb" />
              </group>
            ))}
            {plan.bollards.map((b, i) => (
              <Prop key={`b${i}`} src="street/bollard.glb" position={[b.x, 0, b.z]} />
            ))}
            {plan.vending.map((v, i) => (
              <VendingMachine key={`v${i}`} v={v} />
            ))}
            {plan.signals.map((s, i) => (
              <group key={`s${i}`} position={[s.x, 0, s.z]} rotation={[0, s.ry, 0]}>
                <Prop src="street/traffic_light.glb" />
                <SignalLamps />
              </group>
            ))}
            {plan.parked.map((c, i) => (
              <Prop key={`c${i}`} src={`street/${c.src}.glb`} position={[c.x, 0, c.z]} rotation={[0, c.ry, 0]} />
            ))}
            {plan.standing.map((p, i) => (
              <Stander key={`st${i}`} p={p} />
            ))}
            {plan.walks.map((w, i) => (
              <Suspense key={`wk${i}`} fallback={null}>
                <Walker walk={w} src="pedestrian_umbrella" />
              </Suspense>
            ))}
            <Traffic cx={cx} perLane={high ? 3 : 2} wet={wet} />
          </Warm>
        )}
      </Static>
    </group>
  );
}

