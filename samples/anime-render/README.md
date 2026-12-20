# Anime render: before / after (2026-12-20)

The live site before (commit 2629ff1) and after the render restyle on branch
`claude/anime-render-215e14`: style A from the look samples (cel shading,
ink outlines, bloom, grade, grain, pink/violet sky with a big moon) plus the
Borderlands note, technique only (heavy brush-weight silhouettes, thin
crease lines, hard comic bands, hatching in dim light).

All at the `high` rung, 1600×900, headless Edge, intro skipped. Same camera
stops in each pair; only the render changed (no model or placement changes).
`street-late-moon.jpg` is the end of the main-street walk, under the moon.

Regenerate: `npm run dev -- --port 4361`, then
`node tools/city-shots.mjs <out-dir> http://localhost:4361 high`.

## Warm pass (`warm/`)

The user found the first pass too violet: walls, floors and shadows all went
purple, so amber only survived on the lanterns. `warm/*-warm.jpg` compare
9d5d250 (left) with the warm pass (right). The cel bands, ink, hatching, pink
sky and moon are unchanged. Violet now belongs to the sky and the neon;
surfaces sit on a neutral slate, and amber comes from lamps, windows and wood
(closer to `Inspiration/`). The loft's left half is from 8eebe1d.

- Fill: warm cream ambient (0.45), slate sky / warm-umber ground hemisphere,
  a paler, less blue moon.
- `toon.ts` albedo floor: neutral slate instead of deep violet.
- Haze, the city's base boxes, the main-street strip and the wet ground:
  dusky grey instead of violet.
- Grade (`AnimeGrade`): slate → soft amber → peach, saturation 1.4 → 1.2.
- Ink: a warm near-black instead of violet-black.
- Window tones: the lilac tone is swapped for another amber.
- Izakaya: the cedar tints were pushing the orange texture to crimson; lighter
  tints make it read as amber wood. The pink back-wall light is halved and the
  amber ceiling light raised.
