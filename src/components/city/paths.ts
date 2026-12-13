import * as THREE from 'three';

/**
 * Scroll-driven camera paths through building interiors (docs/DESIGN.md §4.1).
 * Keyframe positions are relative to the building's origin (ground-floor centre;
 * the front door faces +z).
 */

export interface PathKey {
  t: number;
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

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
export const JAPANESE_SECTIONS: { floor: string; t: number }[] = [
  { floor: 'outside', t: 0 },
  { floor: 'izakaya', t: 0.22 },
  { floor: 'loft', t: 0.58 },
];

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

export const KINOKO_SECTIONS: { floor: string; t: number }[] = [
  { floor: 'outside', t: 0 },
  { floor: 'apothecary', t: 0.18 },
  { floor: 'farm', t: 0.54 },
  { floor: 'racks', t: 0.95 },
];

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Sample a path at t ∈ [0,1]; writes position/look (relative) and returns the fov. */
export function samplePath(keys: PathKey[], t: number, pos: THREE.Vector3, look: THREE.Vector3): number {
  const clamped = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < keys.length - 2 && clamped > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const u = smooth((clamped - a.t) / (b.t - a.t || 1));
  pos.set(...a.pos).lerp(new THREE.Vector3(...b.pos), u);
  look.set(...a.look).lerp(new THREE.Vector3(...b.look), u);
  return THREE.MathUtils.lerp(a.fov, b.fov, u);
}

/**
 * Map the page's scroll position to path progress, pinning each [data-floor]
 * section to its keyframe so the panel text and the camera stay in sync.
 * Falls back to plain scroll fraction if the sections aren't on the page.
 */
export function sectionProgress(sections: { floor: string; t: number }[]): number {
  const docMax = document.documentElement.scrollHeight - window.innerHeight;
  const tops = sections.map((s) => {
    const el = document.querySelector<HTMLElement>(`[data-floor="${s.floor}"]`);
    return el ? el.getBoundingClientRect().top + window.scrollY : null;
  });
  if (tops.some((v) => v === null) || docMax <= 0) {
    return docMax > 0 ? Math.min(1, window.scrollY / docMax) : 0;
  }
  // Probe a point 40% down the viewport; the first section starts at scroll 0.
  const probe = window.scrollY + window.innerHeight * 0.4;
  const starts = (tops as number[]).map((top, i) => (i === 0 ? window.innerHeight * 0.4 : top));
  const end = docMax + window.innerHeight * 0.4;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (probe >= starts[i]) {
      const next = i + 1 < sections.length ? starts[i + 1] : end;
      const tNext = i + 1 < sections.length ? sections[i + 1].t : 1;
      const f = Math.min(1, (probe - starts[i]) / Math.max(1, next - starts[i]));
      return THREE.MathUtils.lerp(sections[i].t, tNext, f);
    }
  }
  return 0;
}
