import { getCollection } from 'astro:content';
import type { MushroomData, Species } from '../data/mushrooms/pick';

/** Load Kinoko-dō's species catalogue from the content collection (build time). */
export async function loadMushrooms(): Promise<MushroomData> {
  const entries = await getCollection('mushroomSpecies');
  const species: Species[] = entries.map((e) => ({ id: e.id, ...e.data }));
  return { species };
}

/**
 * The slice of the catalogue the 3D scene needs (names, colours, goals, the
 * claims and their ratings). It is serialised into every page, so the
 * sources, grow notes and safety text stay in the HTML panel only.
 */
export async function loadMushroomsForScene(): Promise<MushroomData> {
  const { species } = await loadMushrooms();
  return {
    species: species.map((s) => ({
      id: s.id,
      name: s.name,
      latin: s.latin,
      ja: s.ja,
      kind: s.kind,
      colour: s.colour,
      compounds: [],
      goals: s.goals,
      benefits: s.benefits.map((b) => ({ claim: b.claim, evidence: b.evidence, source: { label: '', url: '' } })),
      grown: s.grown,
      note: '',
      draft: s.draft,
    })),
  };
}
