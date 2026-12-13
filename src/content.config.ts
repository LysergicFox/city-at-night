import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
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

/** Hobbies & interests: buildings in the night market (routes: /interests/<slug>). */
const interests = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/interests' }),
  schema: z.object({
    title: z.string(),
    /** Japanese (or other) name shown on the building's sign, if any. */
    signName: z.string().optional(),
    tagline: z.string(),
    since: z.string().optional(),
    order: z.number().default(0),
    draft: z.boolean().default(false),
  }),
});

/**
 * Words and kanji I've actually learned (docs/DESIGN.md §4.1). Feeds the
 * kanji-of-the-day sign and the ticket machine in the Japanese building.
 */
const japaneseWords = defineCollection({
  loader: file('src/data/japanese/words.json'),
  schema: z.object({
    /** 'kanji' entries can appear on the kanji-of-the-day sign. */
    type: z.enum(['kanji', 'word']),
    /** As written, e.g. 水 or 勉強. */
    text: z.string(),
    /** Reading in kana, e.g. みず / べんきょう. */
    reading: z.string(),
    meaning: z.string(),
    /** Optional personal note: mnemonic, where I learned it, etc. */
    note: z.string().optional(),
    /** Show this word as a button on the izakaya ticket machine. */
    menu: z.boolean().default(false),
    jlpt: z.enum(['N5', 'N4', 'N3', 'N2', 'N1']).optional(),
    /** Date learned (YYYY-MM-DD), for "recently learned" stats. */
    added: z.string().optional(),
  }),
});


/**
 * The mushroom building's species catalogue (docs/DESIGN.md §4.2). Feeds the
 * jar wall, mushroom-of-the-day sign, tonic machine, farm rack tags, lab
 * screens and forest cards. Drafted by Claude with sources: review, then
 * set `draft: false`.
 */
const source = z.object({ label: z.string(), url: z.string().url() });
const mushroomSpecies = defineCollection({
  loader: file('src/data/mushrooms/species.json'),
  schema: z.object({
    name: z.string(),
    latin: z.string(),
    /** Japanese name, for signs and jar labels. */
    ja: z.string().optional(),
    /** research = shown in the lab only, never grown. */
    kind: z.enum(['cultivated', 'wild', 'both', 'research']),
    /** Jar glow and label accent. */
    colour: z.string(),
    /** 1 (easy) to 5 (hard) to grow. */
    difficulty: z.number().int().min(1).max(5).optional(),
    compounds: z.array(z.string()).default([]),
    /** Tonic machine goals this species answers. */
    goals: z.array(z.enum(['focus', 'immunity', 'energy', 'calm', 'heart'])).default([]),
    benefits: z
      .array(
        z.object({
          claim: z.string(),
          /** strong: pooled randomised trials; early-human: small or few human trials; lab: cells/animals only; traditional: historical use. */
          evidence: z.enum(['strong', 'early-human', 'lab', 'traditional']),
          note: z.string().optional(),
          source,
        }),
      )
      .default([]),
    grow: z.object({ substrate: z.string(), temp: z.string(), days: z.string(), note: z.string().optional() }).optional(),
    wild: z
      .object({
        season: z.string(),
        habitat: z.string(),
        identify: z.string(),
        lookalike: z.object({ name: z.string(), latin: z.string(), danger: z.enum(['deadly', 'poisonous', 'harmless', 'none']) }),
      })
      .optional(),
    safety: z.string().optional(),
    safetySource: source.optional(),
    /** Have I grown (or found) it myself? */
    grown: z.boolean().default(false),
    /** My own note. */
    note: z.string().default(''),
    draft: z.boolean().default(true),
  }),
});

export const collections = { projects, jobs, interests, japaneseWords, mushroomSpecies };
