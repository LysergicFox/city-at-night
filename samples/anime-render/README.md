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
