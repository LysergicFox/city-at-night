/**
 * Browser-safe types and pickers for the Japanese building (no zod, no JSON
 * imports), shared by the HTML widgets' scripts and the 3D scene.
 */

export interface JapaneseWord {
  id: string;
  type: 'kanji' | 'word';
  text: string;
  reading: string;
  meaning: string;
  note?: string;
  menu: boolean;
}

export interface JapaneseBuildingData {
  words: JapaneseWord[];
  sign: Record<string, { ja: string; en: string }>;
  /** Summary for the study loft's wall board. */
  stats: { level: string; items: { label: string; labelJa?: string; value: number }[] };
}

/** Ticket machine buttons: words flagged `menu`, max 12. */
export function menuWords(words: JapaneseWord[]): JapaneseWord[] {
  return words.filter((w) => w.menu).slice(0, 12);
}

/**
 * Kanji of the day: a deterministic pick from the 'kanji' entries for a given
 * calendar day, so every visitor sees the same one and it changes at midnight.
 */
export function kanjiOfDay(words: JapaneseWord[], date: Date): JapaneseWord | undefined {
  const kanji = words.filter((w) => w.type === 'kanji');
  if (kanji.length === 0) return undefined;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  // Multiply by a prime so consecutive days don't walk the list in order.
  return kanji[(day * 7919) % kanji.length];
}
