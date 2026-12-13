/**
 * Browser-safe types and pickers for Kinoko-dō, the mushroom building
 * (docs/DESIGN.md §4.2), shared by the HTML widgets and the 3D scene.
 */

export type Evidence = 'strong' | 'early-human' | 'lab' | 'traditional';
export type Goal = 'focus' | 'immunity' | 'energy' | 'calm' | 'heart';
export type Kind = 'cultivated' | 'wild' | 'both' | 'research';

export interface Source {
  label: string;
  url: string;
}

export interface Species {
  id: string;
  name: string;
  latin: string;
  ja?: string;
  kind: Kind;
  colour: string;
  difficulty?: number;
  compounds: string[];
  goals: Goal[];
  benefits: { claim: string; evidence: Evidence; note?: string; source: Source }[];
  grow?: { substrate: string; temp: string; days: string; note?: string };
  wild?: { season: string; habitat: string; identify: string; lookalike: { name: string; latin: string; danger: 'deadly' | 'poisonous' | 'harmless' | 'none' } };
  safety?: string;
  safetySource?: Source;
  grown: boolean;
  note: string;
  draft: boolean;
}

export interface MushroomData {
  species: Species[];
}

/** The tonic machine's five buttons, left to right (tonic_machine.py GOALS). */
export const GOALS: { id: Goal; ja: string; en: string; colour: string }[] = [
  { id: 'focus', ja: '集中', en: 'Focus', colour: '#7fd6ff' },
  { id: 'immunity', ja: '免疫', en: 'Immunity', colour: '#7fff9a' },
  { id: 'energy', ja: '活力', en: 'Energy', colour: '#ffb03a' },
  { id: 'calm', ja: '安眠', en: 'Calm', colour: '#b48cff' },
  { id: 'heart', ja: '心臓', en: 'Heart', colour: '#ff6a8a' },
];

export const EVIDENCE: Record<Evidence, { label: string; short: string; colour: string }> = {
  strong: { label: 'Strong human trials', short: 'Strong', colour: '#7fff9a' },
  'early-human': { label: 'Early human studies', short: 'Early', colour: '#ffd24a' },
  lab: { label: 'Lab or animal only', short: 'Lab', colour: '#ff9a5a' },
  traditional: { label: 'Traditional use', short: 'Trad.', colour: '#b48cff' },
};

/** Species on the jar wall: everything except lab-only research. */
export function jarSpecies(list: Species[]): Species[] {
  return list.filter((s) => s.kind !== 'research');
}

/** Species a tonic goal picks, in catalogue order. */
export function goalSpecies(list: Species[], goal: Goal): Species[] {
  return list.filter((s) => s.goals.includes(goal) && s.kind !== 'research');
}

/** The strongest rated benefit, for one-line summaries. */
export function topBenefit(s: Species) {
  const rank: Evidence[] = ['strong', 'early-human', 'lab', 'traditional'];
  return [...s.benefits].sort((a, b) => rank.indexOf(a.evidence) - rank.indexOf(b.evidence))[0];
}

/**
 * Mushroom of the day: a deterministic pick from the jar species for a
 * calendar day, so every visitor sees the same one and it changes at midnight.
 */
export function speciesOfDay(list: Species[], date: Date): Species | undefined {
  const jars = jarSpecies(list);
  if (jars.length === 0) return undefined;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return jars[(day * 7919 + 3) % jars.length];
}
