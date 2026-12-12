import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * One content source drives all three rendering layers (docs/DESIGN.md §8):
 * semantic HTML pages, the 2D map, and the 3D city.
 */

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    /** One-liner shown on the block label in the overview (the recruiter skim). */
    tagline: z.string(),
    district: z.enum(['apps', 'arcade', 'security']),
    year: z.number(),
    stack: z.array(z.string()).default([]),
    links: z
      .array(z.object({ label: z.string(), href: z.string() }))
      .default([]),
    /** Order within the district. */
    order: z.number().default(0),
    /** Placeholder entries render as dark "coming soon" storefronts. */
    draft: z.boolean().default(false),
  }),
});

const jobs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/jobs' }),
  schema: z.object({
    role: z.string(),
    org: z.string(),
    start: z.string(),
    end: z.string().default('Present'),
    summary: z.string(),
    skills: z.array(z.string()).default([]),
    /** Chronological position on main street: 0 = earliest (dusk). */
    order: z.number(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects, jobs };
