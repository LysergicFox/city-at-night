/**
 * Districts of the city (docs/DESIGN.md §3). Palette values are placeholders
 * until the final per-district neon palette is chosen (open question in §13).
 *
 * Coordinates are world units on the ground plane: x runs along main street
 * (dusk at low x → late night at high x), z is across it (negative = "north").
 */
export type DistrictSlug = 'downtown' | 'apps' | 'arcade' | 'security';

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
];

export const districtBySlug = Object.fromEntries(districts.map((d) => [d.slug, d])) as Record<
  DistrictSlug,
  District
>;
