# Mushroom building data

Everything Kinoko-dō (`/interests/mushrooms`, docs/DESIGN.md §4.2) shows about each mushroom comes from `species.json`.

| Field | What |
|---|---|
| `kind` | `cultivated`, `wild`, `both` or `research`. Research species (psilocybin) appear in the lab only, never on the farm or the tonic machine. |
| `benefits[]` | Each claim has an `evidence` badge and a `source`. **strong**: pooled randomised trials. **early-human**: small or few human trials. **lab**: cells or animals only. **traditional**: historical use. |
| `goals` | Which tonic machine buttons (focus, immunity, energy, calm, heart) pick this species. |
| `grow` / `wild` | Farm rack notes / forest card (season, habitat, identification and the dangerous lookalike). |
| `grown`, `note` | Yours: whether you've grown or found it, and your own words. |

**Drafted by Claude (2026-12-13) with real citations and conservative ratings.** Every entry is `draft: true`. Check the claims, correct anything, fill in `grown` and `note`, then set `draft: false`. Health claims stay rated and sourced; the building also says this isn't medical advice.
