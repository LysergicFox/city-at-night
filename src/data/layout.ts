import { districts, districtBySlug, type DistrictSlug } from './districts';

/**
 * Turns content entries into a plain, serializable city layout. The same layout
 * feeds the 2D map (CityMap.astro) and the 3D city (CityCanvas.tsx), so all
 * rendering layers stay in sync (docs/DESIGN.md §8).
 */

export interface ProjectInput {
  id: string;
  title: string;
  tagline: string;
  district: Exclude<DistrictSlug, 'downtown'>;
  order: number;
  draft: boolean;
}

export interface JobInput {
  id: string;
  role: string;
  org: string;
  order: number;
  draft: boolean;
}

export interface Block {
  id: string;
  kind: 'project' | 'job' | 'payphone';
  label: string;
  sublabel: string;
  /** Site-relative route (no base), e.g. 'projects/kindred'. */
  route: string;
  district: DistrictSlug;
  neon: string;
  x: number;
  z: number;
  /** Footprint and height in world units. */
  w: number;
  d: number;
  h: number;
  draft: boolean;
}

export interface CityLayout {
  blocks: Block[];
  districts: { slug: DistrictSlug; name: string; tagline: string; neon: string; x: number; z: number }[];
  mainStreet: { x0: number; x1: number };
}

const JOB_SPACING = 7;

export function buildLayout(projects: ProjectInput[], jobs: JobInput[]): CityLayout {
  const blocks: Block[] = [];
  const downtown = districtBySlug.downtown;

  // Main street: jobs in chronological order along +x, alternating sides.
  const sortedJobs = [...jobs].sort((a, b) => a.order - b.order);
  const x0 = -((sortedJobs.length - 1) * JOB_SPACING) / 2;
  sortedJobs.forEach((job, i) => {
    blocks.push({
      id: `job-${job.id}`,
      kind: 'job',
      label: job.org,
      sublabel: job.role,
      route: `resume#${job.id}`,
      district: 'downtown',
      neon: downtown.neon,
      x: x0 + i * JOB_SPACING,
      z: i % 2 === 0 ? -4 : 4,
      w: 4,
      d: 4,
      // Later in the career = taller (the city grows denser toward late night).
      h: 5 + i * 2.5,
      draft: job.draft,
    });
  });
  const x1 = x0 + Math.max(0, sortedJobs.length - 1) * JOB_SPACING;

  // The payphone closes main street (docs/DESIGN.md §7).
  blocks.push({
    id: 'payphone',
    kind: 'payphone',
    label: 'Payphone',
    sublabel: 'Get in touch',
    route: 'contact',
    district: 'downtown',
    neon: downtown.neon,
    x: x1 + 6,
    z: 0,
    w: 1,
    d: 1,
    h: 2.4,
    draft: false,
  });

  // Districts: projects clustered around each district centre.
  for (const district of districts) {
    if (district.slug === 'downtown') continue;
    const inDistrict = projects
      .filter((p) => p.district === district.slug)
      .sort((a, b) => a.order - b.order);
    inDistrict.forEach((project, i) => {
      blocks.push({
        id: `project-${project.id}`,
        kind: 'project',
        label: project.title,
        sublabel: project.tagline,
        route: `projects/${project.id}`,
        district: district.slug,
        neon: district.neon,
        x: district.center.x + (i % 2) * 7 - (inDistrict.length > 1 ? 3.5 : 0),
        z: district.center.z + Math.floor(i / 2) * 7,
        w: 5,
        d: 5,
        h: 7 + ((i * 3) % 5),
        draft: project.draft,
      });
    });
  }

  return {
    blocks,
    districts: districts.map((d) => ({
      slug: d.slug,
      name: d.name,
      tagline: d.tagline,
      neon: d.neon,
      x: d.center.x,
      z: d.center.z,
    })),
    mainStreet: { x0: x0 - 4, x1: x1 + 8 },
  };
}

/** Camera focus for a site-relative route; null means the isometric overview. */
export function focusFor(layout: CityLayout, route: string): { x: number; z: number; h: number } | null {
  const path = route.split('#')[0];
  if (!path) return null;
  const block = layout.blocks.find((b) => b.route.split('#')[0] === path && b.kind !== 'job');
  if (block) return { x: block.x, z: block.z, h: block.h };
  if (path === 'resume') return { x: layout.mainStreet.x0, z: 0, h: 4 };
  const districtMatch = path.match(/^districts\/(.+)$/);
  if (districtMatch) {
    const d = layout.districts.find((dd) => dd.slug === districtMatch[1]);
    if (d) return { x: d.x, z: d.z, h: 6 };
  }
  return null;
}
