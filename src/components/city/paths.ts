import * as THREE from 'three';
import type { CityLayout } from '../../data/layout';

/**
 * Scroll-driven camera paths (docs/DESIGN.md §4.1, §12a). Interior keyframe
 * positions are relative to the building's origin (ground-floor centre; the
 * front door faces +z); main street's are in world space.
 *
 * Each path has stops: the t values where scrolling snaps and the camera
 * waits (rail.ts). Every section start is a stop, so the panel's text and the
 * camera arrive together.
 */

export interface PathKey {
  t: number;
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

/** A page element pinned to a point on the path (its top arrives with the camera). */
export interface Section {
  sel: string;
  t: number;
}

/** A path, the page sections pinned along it, and where it stops. */
export interface RailDef {
  keys: PathKey[];
  sections: Section[];
  /** Ascending t values, 0 and 1 included. */
  stops: number[];
}

const floor = (name: string) => `[data-floor="${name}"]`;

/** Street → noren → izakaya (kanji sign, ticket machine) → stairs → study loft. */
export const JAPANESE_PATH: PathKey[] = [
  { t: 0.0, pos: [0, 2.2, 13], look: [0, 2.6, 0], fov: 50 },
  { t: 0.12, pos: [0, 1.7, 6.5], look: [0, 1.8, 0], fov: 55 },
  // Izakaya section begins: inside, facing the counter and the kanji sign.
  { t: 0.22, pos: [0.3, 1.65, 2.8], look: [0.3, 2.3, -4], fov: 60 },
  { t: 0.34, pos: [0.3, 1.65, 1.2], look: [0.3, 2.6, -4], fov: 60 },
  // Turn right to the ticket machine.
  { t: 0.46, pos: [1.0, 1.6, 2.4], look: [3.4, 1.3, 3.2], fov: 60 },
  // Loft section begins: the foot of the stairs.
  { t: 0.58, pos: [-1.4, 1.6, 3.3], look: [-2.9, 2.6, 0], fov: 62 },
  { t: 0.72, pos: [-2.9, 3.4, 1.4], look: [-2.9, 4.9, -2.5], fov: 62 },
  { t: 0.84, pos: [-2.4, 5.25, -1.0], look: [1, 4.9, -3.9], fov: 62 },
  // End on the loft, framed so the stats board and desk sit left of the panel.
  { t: 1.0, pos: [-1.0, 5.3, 2.4], look: [1.4, 4.6, -3.9], fov: 62 },
];

/** Where each HTML section ([data-floor]) starts along the path. */
export const JAPANESE_SECTIONS: Section[] = [
  { sel: floor('outside'), t: 0 },
  { sel: floor('izakaya'), t: 0.22 },
  { sel: floor('loft'), t: 0.58 },
];
/** The door, the counter and kanji sign, the ticket machine, the stairs, the loft. */
export const JAPANESE_STOPS = [0, 0.22, 0.46, 0.58, 1];

/**
 * Kinoko-dō: street → door → apothecary (jar wall and day sign, the tonic
 * brewer, the portal) → down the stairwell → across to the front, then back
 * along the grow-cycle stations on the left wall → ending on the species racks.
 */
export const KINOKO_PATH: PathKey[] = [
  { t: 0.0, pos: [0, 2.2, 13], look: [0, 2.6, 0], fov: 50 },
  { t: 0.1, pos: [0, 1.7, 6.5], look: [0, 1.8, 0], fov: 55 },
  // Apothecary section begins: inside, facing the jar wall and the day sign.
  { t: 0.18, pos: [0.3, 1.65, 3.0], look: [-0.3, 1.8, -4], fov: 60 },
  { t: 0.28, pos: [0.1, 1.6, 0.9], look: [-0.6, 1.65, -4], fov: 60 },
  // Turn right to the tonic brewer.
  { t: 0.38, pos: [0.9, 1.55, 1.9], look: [3.4, 1.05, 2.6], fov: 60 },
  // Then left to the portal.
  { t: 0.46, pos: [0.8, 1.6, 0.6], look: [-3.5, 1.4, -0.7], fov: 60 },
  // Farm section begins: the top of the stairs.
  { t: 0.54, pos: [2.8, 1.65, 1.8], look: [2.8, 0.2, -2.2], fov: 62 },
  { t: 0.62, pos: [2.8, 0.2, -1.2], look: [2.6, -1.8, -4], fov: 62 },
  // The foot of the stairs: turn into the room, then cross to the culture bench.
  { t: 0.68, pos: [2.2, -2.0, -3.0], look: [-1.0, -2.2, 2.0], fov: 62 },
  { t: 0.75, pos: [0.7, -2.0, 1.9], look: [-3.5, -2.5, 2.3], fov: 62 },
  { t: 0.81, pos: [0.7, -2.0, 0.9], look: [-3.5, -2.5, 0.8], fov: 62 },
  { t: 0.87, pos: [0.7, -2.0, -0.5], look: [-3.5, -2.4, -0.6], fov: 62 },
  { t: 0.93, pos: [0.6, -2.0, -1.9], look: [-3.5, -2.6, -2.2], fov: 62 },
  // End facing the racks on the right wall, framed left of the panel.
  { t: 1.0, pos: [-0.4, -1.9, 1.5], look: [3.5, -2.55, 3.0], fov: 62 },
];

export const KINOKO_SECTIONS: Section[] = [
  { sel: floor('outside'), t: 0 },
  { sel: floor('apothecary'), t: 0.18 },
  { sel: floor('farm'), t: 0.54 },
  { sel: floor('racks'), t: 0.95 },
];
/**
 * The door; the jar wall, the tonic brewer and the portal; the top of the
 * stairs; the four grow-cycle stations; the racks.
 */
export const KINOKO_STOPS = [0, 0.18, 0.38, 0.46, 0.54, 0.75, 0.81, 0.87, 0.93, 1];

const smooth = (x: number) => x * x * (3 - 2 * x);
const tmp = new THREE.Vector3();

/** Sample a path at t ∈ [0,1]; writes position/look (relative) and returns the fov. */
export function samplePath(keys: PathKey[], t: number, pos: THREE.Vector3, look: THREE.Vector3): number {
  const clamped = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < keys.length - 2 && clamped > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const u = smooth((clamped - a.t) / (b.t - a.t || 1));
  pos.set(...a.pos).lerp(tmp.set(...b.pos), u);
  look.set(...a.look).lerp(tmp.set(...b.look), u);
  return THREE.MathUtils.lerp(a.fov, b.fov, u);
}

/**
 * Main street (/resume): a walk along +x with a stop beside each job's
 * storefront, turned toward it, and a last one at the payphone. Between stops
 * the camera faces down the street. Each job's <article id> is pinned to its
 * stop. t follows distance walked, which is also the time of night.
 */
export function mainStreetRail(layout: CityLayout): RailDef {
  const { x0 } = layout.mainStreet;
  type Station = { pos: [number, number, number]; look: [number, number, number]; sel?: string };
  const stations: Station[] = [{ pos: [x0 - 7, 2.2, 0.5], look: [x0 + 6, 3, 0] }];
  const jobs = layout.blocks.filter((b) => b.kind === 'job').sort((a, b) => a.x - b.x);
  for (const j of jobs) {
    const side = Math.sign(j.z) || 1;
    // Stand back along the street, on the far side, and look at the shopfront.
    stations.push({
      pos: [j.x - 7, 2.2, -side * 1.2],
      look: [j.x + 0.5, Math.min(j.h * 0.45, 3), j.z - side * (j.d / 2)],
      sel: `[id="${j.route.split('#')[1] ?? ''}"]`,
    });
  }
  const phone = layout.blocks.find((b) => b.kind === 'payphone');
  if (phone) stations.push({ pos: [phone.x - 5.5, 1.9, 0.6], look: [phone.x, 1.3, 0] });
  const first = stations[0].pos[0];
  const span = Math.max(1, stations[stations.length - 1].pos[0] - first);
  const tOf = (x: number) => (x - first) / span;

  const keys: PathKey[] = [];
  const sections: Section[] = [{ sel: 'main.panel', t: 0 }];
  const stops: number[] = [];
  stations.forEach((s, i) => {
    if (i > 0) {
      // Halfway there, facing the way we're walking.
      const prev = stations[i - 1].pos;
      const mid: [number, number, number] = [(prev[0] + s.pos[0]) / 2, 2.2, (prev[2] + s.pos[2]) / 2];
      keys.push({ t: tOf(mid[0]), pos: mid, look: [mid[0] + 12, 2.8, mid[2] * 0.5], fov: 55 });
    }
    const t = i === stations.length - 1 ? 1 : tOf(s.pos[0]);
    keys.push({ t, pos: s.pos, look: s.look, fov: 55 });
    stops.push(t);
    if (s.sel) sections.push({ sel: s.sel, t });
  });
  return { keys, sections, stops };
}
