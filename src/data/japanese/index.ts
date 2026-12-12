import { z } from 'astro/zod';
import statsJson from './stats.json';
import signageJson from './signage.json';

// Browser-safe pieces live in pick.ts; re-exported here for server code.
export * from './pick';

const statsSchema = z.object({
  source: z.string(),
  updated: z.string(),
  level: z.string(),
  goal: z.string(),
  stats: z.array(
    z.object({ id: z.string(), label: z.string(), labelJa: z.string().optional(), value: z.number() }),
  ),
  studying: z.array(z.string()).default([]),
});

const signageSchema = z.array(
  z.object({ id: z.string(), ja: z.string(), en: z.string(), reviewed: z.boolean() }),
);

/** Validated at build time: a malformed stats.json or signage.json fails the build. */
export const japaneseStats = statsSchema.parse(statsJson);
const signage = signageSchema.parse(signageJson);

/** Sign text by id (src/data/japanese/signage.json). */
export const sign = Object.fromEntries(signage.map((s) => [s.id, { ja: s.ja, en: s.en }])) as Record<
  string,
  { ja: string; en: string }
>;
