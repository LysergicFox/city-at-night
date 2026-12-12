# Japanese building data

Everything the Japanese building (`/interests/japanese`) shows comes from these files.

| File | What | Who maintains it |
|---|---|---|
| `words.json` | Words and kanji **you've learned**. `type: "kanji"` entries rotate on the kanji-of-the-day sign; `menu: true` entries become ticket machine buttons (up to 12). | You. **The current entries are samples: replace them.** |
| `stats.json` | Progress shown on the study loft wall. Manual for now; shaped so a MaruMori export can fill `stats[].value` later. | You |
| `signage.json` | Every Japanese sign in the building, with English. Drafted by Claude: correct anything, then set `reviewed: true`. | You review |

The why & how write-up lives in `src/content/interests/japanese.md`.
