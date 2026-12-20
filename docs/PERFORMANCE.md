# Performance: budgets, the quality ladder, and how to check

The city has to feel good on an ordinary **work laptop**: integrated graphics
(Intel Iris Xe, AMD Radeon Graphics), a 1080p–1440p screen at 125–150 % scaling.
Desktop graphics cards get the full cinematic look on top of that. Read this
before adding a building, a light, an effect or a big batch of props, and check
the numbers before committing (see **How to check** below).

Decided 2026-12-14, after the site ran under 10 fps with a long blank load on a
work laptop. At the time, on a desktop RTX 5060 Ti, the overview drew ~1,380
draw calls a frame with 23 point lights, ~1.5 M triangles of building kit and a
full second render of the city for the wet-ground reflection.

## The quality ladder

The site doesn't guess a tier once and live with it. It starts on a rung picked
from the graphics card's name, measures real frame times, and steps down when
frames are slow or up when there is headroom (`src/lib/quality.ts`,
`src/components/city/Ladder.tsx`). Where it settles is remembered per device
(localStorage), so the next visit starts there.

| Rung | Gets | Starts here |
|---|---|---|
| `ultra` | DPR ≤ 2, MSAA ×4, full mirror reflection (512 px), 12 lights | Desktop graphics cards |
| `high` | DPR ≤ 1.5, MSAA ×4, neon-only reflection (512 px), 10 lights | Unknown graphics |
| `medium` | DPR ≤ 1.25, neon-only reflection (384 px), 8 lights | Apple silicon, strong integrated graphics |
| `laptop` | DPR 1, neon-only reflection (256 px), 7 lights | Integrated graphics, phones and tablets |
| `lean` | as `laptop`, no rain, no reflection (fake light streaks only) | — |
| `minimal` | as `lean`, half the background buildings, 5 lights | Software rendering |

Every rung keeps **the anime look** (style A, docs/DESIGN.md §12a): cel shading,
ink outlines, bloom, the colour grade, grain and the height fog. Ink lines
widen with the pixel ratio, so they read the same on every rung. Since the
anime restyle (2026-12-19) no rung uses ambient occlusion (it darkened small
faces and fights flat colour), depth of field (it blurred the ink) or
chromatic aberration; the `ao`, `dof` and `ca` flags in `src/lib/quality.ts`
are unused by the look.
Rain and full density stay down to `laptop`. If `minimal` still can't hold
~24 fps, the visitor is offered a one-tap switch to the 2D map, remembered for
that device.

Stepping rules: a 2-second window under ~48 fps steps down; three windows at
≥ 57 fps step up one rung to probe. A probe that can't hold ~55 fps is undone
and sets a ceiling for that device. A step down that doesn't help (the frame
rate was capped by something else, such as a battery saver) is undone and the
rung is kept. The `lean` and `minimal` rungs keep the `LightPool` glows on
the ground, which stand in for the reflection.

### Overrides

- The **Detail** button beside the speaker (bottom left; top right on phones)
  picks Auto, a rung or the 2D map, live and remembered on the device. On
  Auto it shows the rung the ladder is on now. Use it to see the lower rungs
  on a fast machine.
- `?quality=ultra|high|medium|laptop|lean|minimal` pins a rung (no adapting).
  `?quality=laptop` is the way to see the laptop look on a desktop.
- `?quality=low` forces the 2D map; `?quality=auto` clears any pin.
- `?stats` shows the stats overlay (below), remembered until `?stats=0`.
  Pins are remembered too, until `?quality=auto`.
- `?fx=0` / `?fx=1` turn the cinematic pass off and on, as before.

## Budgets

Checked by `npm run perf` at the `laptop` rung, 1536 × 864 (the counters don't
depend on the graphics card, so they can be checked anywhere). Draw calls count
every pass of a frame: the city, the reflection and the effects.

| View | Draw calls | Triangles | Point lights | Shader programs |
|---|---|---|---|---|
| Overview `/` | ≤ 300 | ≤ 600 k | ≤ 8 | ≤ 70 |
| Street `/resume`, `/districts/*` | ≤ 700 | ≤ 1.35 M | ≤ 8 | ≤ 95 |
| Interiors `/interests/*` (door and inside) | ≤ 620 | ≤ 1.1 M | ≤ 8 | ≤ 95 |

Plus the 3D script chunk under 1.5 MB (minified, before compression).

These sit just above what the city measured when they were set (2026-12-14),
so they catch a regression rather than describe a goal. Where things stood:

| View | Draws | Triangles |
|---|---|---|
| Overview | 240 | 452 k |
| Main street | 254 | 960 k |
| Night market | 602 | 1.17 M |
| Izakaya door / inside | 536 / 391 | 951 k / 859 k |
| Kinoko-dō door / farm | 474 / 169 | 868 k / 525 k |

Before this work the overview alone drew ~1,230 draw calls and 3.2 M triangles
at the same settings, with 23 point lights.

The heaviest views are the market and the storefronts. What's left there is
mostly (1) props drawn one by one, since each has its own textures and colours
and can't merge without atlasing textures across props, and (2) the street
lamp and wall lamp models (~5 k triangles each). Those are the next levers:
a far LOD for street props like the kit's, and fewer, shared materials in
new props (MODEL_GUIDELINES.md).

## Rules for building things

**Lights.** Don't add `<pointLight>` directly. Use `<BudgetLight>`
(`src/components/city/lights.tsx`): it registers a light with the scene's light
budget, a fixed handful of real lights that move to the registered lights that
matter most where the camera is (and fade in), so shaders never recompile.
Every lit pixel pays for every real light, so the count is fixed per rung.
For glow that doesn't need to light anything, use emissive materials and
`LightPool` / `LightBeam` (`fx.tsx`).

**Static geometry.** Wrap the parts of a building that never move in
`<Static>` (`src/components/city/Static.tsx`). It merges them into one mesh per
look after they mount (separate materials set up the same count as one). It
leaves out by itself anything with a click/hover handler, anything transparent
(except additive glows like `LightPool`), skinned or instanced, and anything
that moves (it watches, and un-merges a mesh the moment it moves). Mark a mesh
`userData={{ dynamic: true }}` to keep it out on purpose, such as one whose
material is swapped at runtime.

**Repeated pieces.** Anything that appears more than ~5 times should be
instanced (one draw call for all copies), like the building kit and street props.

**Building kit.** Each kit piece gets a simplified far version automatically
(`npm run models:pack`), and the whole kit ships as one file,
`public/models/kit.pack.glb`. Kit instances switch to the far version past a
distance, and small clutter (AC units, ledges, masts) is hidden further out.
Re-run `npm run models:pack` after changing a kit piece.

**Reflections.** The wet-ground mirror renders only what glows: lights, neon
signs, lit windows, emissive materials, the sky (`src/components/city/reflector.tsx`).
A mesh is picked up automatically if its material glows; a baked prop counts
only if its emissive texture has bright pixels, and very heavy meshes stay out.
`userData={{ reflect: true | false }}` overrides. It pauses while the camera is
indoors. Only `ultra` reflects the whole city.

**Shading.** Cel shading is a patch to three's shared lighting shader chunks
(`src/components/city/toon.ts`), so every standard and Lambert material gets
it with no material swaps, no extra shaders and no extra draw calls. The
comic hatching in dim light lives in the same patch (a few instructions a
pixel, fading out by ~60 units, so the overview has none). The ink pass reads
the depth buffer 17 times a pixel: heavy silhouettes whose width wobbles like
a brush pen, plus thin crease lines where faces meet. There
are **no shadow maps**: in the look samples the moon's shadow pass was ~400
draw calls. The moonlight is a plain directional light; don't turn on
`castShadow`.

**Effects.** A new full-screen effect costs on every pixel. Put it on the ladder
(`ultra` / `high` only) unless it's part of the look.

## Load

1. Every full load of the home page opens with the **intro** (`src/components/Intro.astro`,
   `src/lib/intro.ts`): a few seconds of title cards while the city loads
   behind a dark blur, then "Enter with sound" / "Enter quietly". If the city
   still isn't ready on Enter, the sign holds until it is. The ladder doesn't
   measure while the intro is up (the blur isn't the city's cost). Other
   pages fade the city in over the night-sky backdrop.
2. Shaders compile in the background (`compileAsync`) before the first frame,
   instead of freezing the page. They're compiled for the effect composer's
   buffer (linear, not tone mapped), the variant the frames actually draw.
   Detail that mounts on the way to a building (its props, the street's
   props, the izakaya's cedar) goes through `<Warm>` (warm.tsx): mounted
   hidden, shaders compiled and textures uploaded in the background, then
   shown, so the first visit doesn't stall the flight in.
3. The building kit is one packed file.

## How to check

- `?stats` on any page: FPS, frame time, current rung, draw calls, triangles,
  lights, shader programs, textures.
- `?quality=laptop&stats` to see the laptop look and its counters.
- `npm run build && npm run perf`: serves `dist/`, opens the overview, two
  street views and both interiors (at the door and inside) in headless Edge at
  the `laptop` rung, and fails if a budget above is exceeded
  (`tools/perf.mjs`; keep its numbers in step with this page).
