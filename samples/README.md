# Look samples (2026-12-19)

Samples for the open choices in docs/DESIGN.md §12a. Every image is rendered by the
site's own three.js / React Three Fiber renderer at 1600×900, on dev-only routes
(`npm run dev`, then `/dev/look/anime`, `/dev/look/current`, `/dev/look/painterly`,
add `?shot=cast` for the characters or `?card=paper|neon|clean` for a card over the
scene; `/dev/look/cards` and `/dev/look/paper` for the cards). Regenerate with
`node tools/look-samples.mjs http://localhost:<port>`. The live site is unchanged.

The street is a quick code-built stand-in (tea house, stair block, shop, cherry
tree, ~30 paper lanterns, vines, AC units, cables, stacked signs, pink/violet sky
with a big moon), plus a few of the site's own models (AC units, vending machine,
awning, utility pole, plants, the cat). It's the same set in every style: only the
materials, shadows and post effects change. A look test, not final art.

| File | What |
|---|---|
| `compare-styles.jpg` | The three render styles side by side (`style-*.jpg` full size) |
| `compare-characters.jpg` | 2D sprite (left) vs 3D chibi (right), in each style (`cast-*.jpg`) |
| `cards-side-by-side.jpg` | The three card styles |
| `compare-cards-in-scene.jpg` | Each card opened over the street (`card-*.jpg`) |
| `cards-paper-family.jpg` | The paper style per kind of building: receipt, flyer, menu |
| `perf.json` | Frame counters per style (below) |

## Render styles

Cost: draw calls and triangles counted over the whole frame, including the shadow pass.
Frame time: 40 frames rendered back to back on this machine's GPU in headless
Edge, waiting for the GPU after each. Compare the three numbers with each other,
not with the site's budgets.

| | A · Illustrated / anime | B · Current look | C · Painterly middle |
|---|---|---|---|
| What it is | Toon materials (3 flat light bands), hard moon shadows, ink lines found from the depth buffer, bloom, neutral tone mapping, fine grain, a banded sky with cel clouds | The site's top quality rung as it is: PBR materials, no shadow maps, ambient occlusion (N8AO), bloom, split-tone grade, AgX, chromatic aberration, grain | PBR materials, soft blurred moon shadows, AO, a Kuwahara brush filter, wide bloom, a gradient-map grade with paper texture |
| Draw calls / triangles | 942 / 205k | 535 / 130k | 985 / 205k |
| Frame time | **~3.1 ms** (cheapest) | ~4.1 ms | ~6.2 ms (about 1.5× B) |
| Closest to the inspiration images | Yes: reads like a moving anime background | Least: realistic light greys the colours | Partly: soft and dreamy, but less crisp |
| Text on signs | Sharp | Sharp | Smeared by the brush filter: signs would need bigger text, or to be drawn after the filter |
| Work to restyle the existing art | Most: baked grime and rust fight flat bands, so the baked textures need cleaner colours. Lines need tuning so thin rails and cables don't turn to scribble far away | None | Some: everything gets a little blurrier, and small details melt |
| Where the cost goes | The moon's shadow map is ~400 of the draw calls; drop it or fake it and A falls to about B's count. Toon materials are cheaper than PBR. Ink is one full-screen pass with no extra draw calls | Mostly N8AO | Kuwahara reads 100 texels per pixel, so it grows with screen size (could run at half resolution); soft shadows add a blurred shadow pass |

## Characters

The same original character ("Yuzu", a tea-house kid) drawn both ways.

| | 2D sprite | 3D chibi |
|---|---|---|
| Cost each | 1 draw call, 2 triangles, a 800×1280 texture (could be an atlas of many) | ~40 draw calls as built in code (one per part), ~3k triangles; one call once baked in Blender |
| Fits | A best: its own ink lines match. In B and C it's unlit, so it reads as pasted on | All three: lit by the scene, outlined automatically in A |
| 360° look-around | Always turns to face you, so it never shows a side or back | Real from every angle |
| Animation | Hand-drawn frames per action; squash-and-stretch is easy and very anime | A rig and clips; can turn, walk, wave from any angle |
| Note | Easy to draw many varied townsfolk | AO in B and C darkened the face under the fringe; it needed a little self-light (most games do this) |

## Info cards

| | 1 · Paper (receipt / flyer / menu) | 2 · Neon rack | 3 · Clean panel |
|---|---|---|---|
| Strength | The most in-world and the most charming; each kind of building prints its own | Matches the intro sign, the favourite part | Fastest to read; best for recruiters and phones |
| Weakness | Monospace and dotted leaders are slower to read; three templates to keep | Glowing text tires the eye in longer paragraphs | Least personality |
| Cost | All plain HTML/CSS, accessible text, no 3D cost | Same; heavier CSS shadows | Same; the frosted-glass blur costs a little on weak phones |

A mix also works: the in-world card as the first thing you see, with the clean panel as
the "full story" page or the reduced-motion / phone version.
