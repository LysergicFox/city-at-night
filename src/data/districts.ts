/**
 * Districts of the city (docs/DESIGN.md §3). Palette values are placeholders
 * until the final per-district neon palette is chosen (open question in §13).
 *
 * Coordinates are world units on the ground plane: x runs along main street
 * (dusk at low x → late night at high x), z is across it (negative = "north").
 */
export type DistrictSlug = 'downtown' | 'apps' | 'arcade' | 'security' | 'market';

export interface District {
  slug: DistrictSlug;
  name: string;
  tagline: string;
  /** Neon color used for signs, window glow, the 2D map and UI accents. */
  neon: string;
  /** Centre of the district on the ground plane. */
  center: { x: number; z: number };
}

export const districts: District[] = [
  {
    slug: 'downtown',
    name: 'Main Street',
    tagline: 'Work history, dusk to late night',
    neon: '#ffc857',
    center: { x: 0, z: 0 },
  },
  {
    slug: 'apps',
    name: 'App Row',
    tagline: 'Mobile & app projects',
    neon: '#3d8bff',
    center: { x: -14, z: 14 },
  },
  {
    slug: 'arcade',
    name: 'The Arcade',
    tagline: 'Game dev',
    neon: '#ff3ea5',
    center: { x: 2, z: -14 },
  },
  {
    slug: 'security',
    name: 'Back Alley',
    tagline: 'Security write-ups & tooling',
    neon: '#39ff88',
    center: { x: 16, z: 14 },
  },
  {
    // Interests & hobbies (docs/DESIGN.md §3, night market).
    slug: 'market',
    name: 'Night Market',
    tagline: 'Interests & hobbies',
    neon: '#ff5a36',
    // South edge of the city: open ground in front, so street-level shots
    // aren't blocked by main street.
    center: { x: 1, z: 28 },
  },
];

/** Secondary warm accent for the night market (lantern glow). */
export const MARKET_WARM = '#ffb347';

export const districtBySlug = Object.fromEntries(districts.map((d) => [d.slug, d])) as Record<
  DistrictSlug,
  District
>;
