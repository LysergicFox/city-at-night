import { getCollection } from 'astro:content';
import { japaneseStats, sign, type JapaneseBuildingData, type JapaneseWord } from '../data/japanese';

/** Load the Japanese building's data from content collections (build time). */
export async function loadJapanese(): Promise<JapaneseBuildingData> {
  const entries = await getCollection('japaneseWords');
  const words: JapaneseWord[] = entries.map((e) => ({
    id: e.id,
    type: e.data.type,
    text: e.data.text,
    reading: e.data.reading,
    meaning: e.data.meaning,
    note: e.data.note,
    menu: e.data.menu,
  }));
  return {
    words,
    sign,
    stats: {
      level: japaneseStats.level,
      items: japaneseStats.stats.map(({ label, labelJa, value }) => ({ label, labelJa, value })),
    },
  };
}
