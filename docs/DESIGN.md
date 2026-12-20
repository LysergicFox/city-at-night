# City at Night — Portfolio & Interactive Resume

Design decisions from the 2026-12-12 design session. Treat these as settled unless explicitly revisited.

## 1. Goals & audience

A portfolio that is genuinely fun to explore **and** lets a recruiter get the facts in under 30 seconds.

| Audience | Needs | Served by |
|---|---|---|
| Recruiters / hiring managers | Name, role, skills, resume PDF, contact — fast, often on a phone | Isometric overview with labeled blocks, always-on HUD, plain HTML layer |
| Developers / security peers | Craft, depth, things to poke at | Street-level interiors, per-project case studies, v2 easter eggs |

## 2. Concept

A **scroll-driven story through a cyberpunk / synthwave city at night**.

- **Opening shot — isometric overview.** The whole city as a glowing diorama. Every block is labeled with its project name and a one-liner. *This shot is the recruiter skim.*
- **Swoop to street level.** Arriving at a storefront, the camera drops from the isometric view to eye level in one continuous move.
- **Step inside.** Each project's details live inside its building.

## 3. City layout

```
                 ┌──────── Arcade district (games) ────────┐
                 │                                          │
  DUSK ═══════ MAIN STREET (work history, chronological) ═══════ LATE NIGHT ── ☎ payphone
                 │                                          │
                 └── App row (mobile) ──┐      ┌── Security back-alley ──┘
```

- **Main street = the resume.** Scrolling walks it in chronological order. This is the default, linear experience.
- **Time-of-night progression.** As the scroll advances through your career, the clock moves from dusk to late night; the city grows denser, brighter, and busier.
- **Side-street districts are opt-in.** Clicking a district sign leaves main street; scrolling there explores the district; a return affordance brings you back to where you left main street.
- **Overview click-to-fly.** Clicking any labeled block in the overview flies straight to it.

### Districts (v1 has one project each)

| District | Content | Neon palette (placeholder) |
|---|---|---|
| Downtown / main street | Work history, education | Gold / warm white |
| App row | Mobile & app projects (e.g. Kindred) | Electric blue |
| Arcade | Game dev (e.g. Unity bullet-hell prototype) | Hot pink |
| Security back-alley | Lab / CTF write-ups + security tooling (**no NDA'd bug bounty findings**) | Toxic green |
| Night market (夜市) | Interests & hobbies (first: learning Japanese) | Lantern red-orange `#ff5a36` + warm `#ffb347` |

Main street blends the district colors as the career progresses.

### Night market district (added 2026-12-12)

A **futuristic, cozy night market**: still cyberpunk, but warmer and more personal than the tech districts. Hobbies live here; their routes are `/interests/<slug>`.

- **Set dressing:** lantern strings, food carts, vending machines, holographic signs: atmosphere only, no content.
- **Shuttered stalls:** a couple of unlit, shutters-down stalls reserved for future hobbies.

## 4. Interiors

- **Every project gets a unique, hand-made interior.** This is deliberate and the single biggest scope driver — keep the project count small.
- v1 launches with **3–4 projects, one per district**.
- Security interior: tooling shown on in-room screens, write-ups as "case files" on a desk.

### 4.1 First vertical slice: the Japanese-learning building

The first interior built, proving the interior pipeline before the arcade and the others.

**Two floors:**

| Floor | Room | Content |
|---|---|---|
| Ground | **Izakaya** counter facing the market (noren curtain, lanterns, menu boards) | The **play** floor: bilingual menu boards, a **neon kanji-of-the-day sign** over the counter (tap to flip to reading + meaning), and a **ticket machine (shokken-ki)** by the door: press a button, a vocab ticket prints. |
| Upstairs | **Study loft** (retro kissaten: coffee, textbooks, flashcards) | The **study** floor: progress stats on the wall, and the **why & how** write-up (why I'm learning, methods, resources) on the desk. |

**Navigation:** scroll drives a guided camera path: street → through the noren → across the izakaya → up the stairs → the loft, with the content panel scrolling in sync. Along the way, the kanji sign, ticket machine and other props are **clickable hotspots**.

**Content sources:**
- **Words and kanji:** a curated list of words *I've actually learned* (data file, with my own notes). Feeds both the kanji sign and the ticket machine. "Of the day" rotates by date client-side; the HTML fallback shows the build-day pick.
- **Progress stats:** a **manual** data file for now. Its schema should be easy to fill from a **MaruMori** stat export later.
- **Japanese signage:** Claude drafts natural Japanese with English glosses; I review and correct. Every sign shows its English on hover.

**Fallbacks:** the ticket machine and the kanji sign also exist as **HTML widgets** (CSS-only flip/reveal so they work with JS off); the 3D props use the same data.

**Models:** **CC0 asset packs** (e.g. Kenney, Quaternius, Poly Pizza) for general furniture, with exact downloads listed for approval first, plus **code-built** Japanese-specific props (ticket machine, noren, lanterns, neon kanji signs).

### 4.2 Second interest: the mushroom building, Kinoko-dō (きのこ堂)

Decided 2026-12-13. Mushroom cultivation, foraging and the research on their health benefits. Route `/interests/mushrooms`, next to the Japanese building in the night market row.

**Four spaces:**

| Space | On the path? | Content |
|---|---|---|
| **Apothecary** (street level) | Main path, start | Health benefits, the friendly overview. A **jar wall** (one glowing jar per species: click to slide it out and show its card), a **mushroom-of-the-day** neon sign over the counter (rotates by date, click to flip), and a **tonic brewing machine** (pick a goal, it brews a glowing tonic and prints the matching species' card with its evidence badge). The portal stands in the shop. |
| **Underground grow farm** (down a stairwell) | Main path, end | Cultivation. One wall is the **grow cycle** in order (agar and grain spawn → substrate prep → colonising bags → fruiting tent → harvest table), each station a step of the write-up; click a fruiting block to make it flush. The other wall is **racks by species**, tagged from the catalogue, with each species' grow notes. Cultivated, legal species only. |
| **Lab** (through the portal) | Optional | The science deep-dive: compounds, studies and sources on screens, under microscopes and on a whiteboard. **Psilocybin appears here only, as clinical research** (depression, PTSD trials), never as something grown. |
| **Pocket forest** (through the portal) | Optional | Foraging, a fantasy forest floor outside the city. Wild mushrooms glow faintly on logs and trees: find and click one to see its card (season, habitat, identification) beside its **dangerous lookalike** with a warning. |

**The portal:** one gateway in the apothecary, grown over with glowing mycelium threads and bioluminescent mushrooms, with two symbols on it (a flask for the lab, a leaf for the forest). Going through plays a short psychedelic trip: a kaleidoscope of colour and fractal mushroom shapes, then you land in the chosen space. Lab and forest are reached only through it (off the main scroll); each needs a way back to the shop.

**Content: a species catalogue** (data file, the building's equivalent of the word list). One entry per species: name, Latin name, key compounds, benefits each with an **evidence badge** (strong human trials / early human studies / lab or animal only / traditional use) and a source link, grow difficulty, cultivated or foraged (with season, habitat and lookalikes for wild ones), and whether I've grown it. It feeds the jars, the day sign, the tonic machine, the rack tags, the lab screens and the forest cards. **Claude drafts the research with real citations and conservative ratings, marked as drafts; I review and add my own notes.** A short "not medical advice" line sits on the tonic machine and in the write-up.

**Starting species:** lion's mane; the oyster family (pink, blue, golden, king); reishi; turkey tail; cordyceps (militaris); shiitake; enoki; wild species such as chicken of the woods (others to pick when drafting); psilocybin (lab research only).

**Look:** sign きのこ堂 ("mushroom hall"). Bioluminescent accents, ghostly teal-green and soft violet, with warm amber jar light in the apothecary; the portal trip goes full rainbow. Mushrooms are **scripted in Blender as stylised but recognisable shapes** (oyster shelves in clusters, shaggy lion's mane, orange cordyceps fingers, lacquered reishi fans), reviewed on a mushroom prop sheet first. Follow `docs/MODEL_GUIDELINES.md`.

**Sound and eggs:** synthesised ambience per space (shop: clinking jars, soft hum; farm: humidifier mist, fans, drips; lab: bubbling, equipment beeps; forest: wind, birds), a shimmering whoosh for the portal, and about 4–6 new easter eggs on the counter (e.g. poke a puffball for a spore cloud, a hidden golden mushroom).

**Phases** (each with its own prop sheet review and push):
1. Exterior, apothecary and farm, the species catalogue, jar wall, day sign and tonic machine. The portal is there but dormant.
2. The portal opens: the trip effect and the lab.
3. The pocket forest.

## 5. Visual identity

- Cyberpunk / synthwave base: emissive neon, bloom, fog, wet reflective streets, rain.
- **Per-district neon palettes** (above) so the look isn't stock magenta/cyan.
- **Signature typeface + personal monogram** used on all signage, the HUD, and the 2D map; the monogram recurs as a neon sign across the city.

## 6. Audio

- Ambient bed (rain, traffic, sign buzz, synth hum) **plus** UI sounds (hover, swoop, door).
- **Off by default**; speaker toggle in the HUD. Never autoplays.

## 7. Contact & resume

- **HUD** (always visible, every layer): email, GitHub, LinkedIn, Resume PDF.
- **Payphone** at the end of main street opens the contact panel — the story's closing beat.

## 8. Rendering layers & fallbacks

Progressive enhancement, all three layers rendered from **one content source**:

1. **Semantic HTML** (always present) — every route is a real static page. SEO, screen readers, JS-off, link previews.
2. **2D illustrated city map** — static SVG/image with clickable labeled blocks and the same detail panels. For low-power devices, no WebGL, or `prefers-reduced-motion`.
3. **Full 3D city** — loaded on top only for capable devices.

**Quality:** weak devices, no WebGL2, reduced motion and save-data get the 2D
map + HTML. Everyone else gets the 3D city on a rung of an adaptive quality
ladder (`ultra` → `minimal`) that measures frame times and steps up or down;
see [PERFORMANCE.md](PERFORMANCE.md) for the rungs, budgets and overrides
(`?quality=…`, `?stats`).

## 9. Routing

Real, shareable routes — each is a crawlable HTML page and, when 3D is active, opens with the camera already at that location:

- `/` — overview
- `/projects/<slug>` — a project's building interior
- `/districts/<slug>` — a district
- `/resume` — main street / work history
- `/interests/<slug>` — a hobby building in the night market (e.g. `/interests/japanese`)

## 10. Tech stack

- **Astro** — static HTML per route (layer 1), content collections in Markdown/MDX.
- **React Three Fiber** (+ drei, postprocessing) — one persistent 3D island; Astro View Transitions keep the canvas mounted across route changes.
- **Assets:** procedural city/skyline/neon in code; **interiors kitbashed from CC0/purchased asset packs**, exported as compressed glTF/GLB (Draco/Meshopt + KTX2 textures).

## 11. Hosting

- **Now:** GitHub Pages from a named repo, served under a sub-path.
  - **Rule:** every asset/link URL goes through Astro's `base` (`import.meta.env.BASE_URL` / the `url()` helper). No hardcoded leading `/`.
- **Later:** Cloudflare Pages + custom domain. Migration = set `site`, drop `base` to `/`, point DNS. No refactor.

## 12. Roadmap

**v1 — polished city**
- 3D city, time-of-night, main street, 5 districts (incl. night market), 4–5 unique interiors — **Japanese building first**, then the arcade
- All three fallback layers + tiered quality
- Real routes, HUD, payphone, audio, district palettes + typography

**v2+ — signature features** (one per update)
- Hidden CTF flag hunt (source comments, headers, Morse-flickering signs, etc.)
- Playable arcade cabinet running a mini bullet-hell in the browser
- Guide character that leads the tour
- Hackable terminal in the alley (`ls`, `cat resume.txt`, `lights off`, `rain on`)

## 12a. Direction revision (2026-12-19)

A grill-me session on "it's cool but not quite right". Where this section conflicts with earlier sections, this section wins.

**Diagnosis.** The biggest problem is how visitors move through the city (on-rails scroll). The second is mood. The `Inspiration/` images are cozy, lush, cute-anime Japan (blossoms, vines, paper lanterns, pink/violet glow), while the build followed a gritty industrial cyberpunk brief. The target is **both**: a cyberpunk city with that cozy, lived-in, cute-anime warmth.

**Keep and build around:** the intro neon sign and the isometric overview (the favourites). Interiors and street level are fine.

### Navigation (the top fix)
- **Scroll stays, with more agency.** Fallbacks if it doesn't land: point-and-click fixed scenes, or a poke-able diorama.
- **Stop points everywhere:** scroll snaps and pauses at each storefront, job, project and interior station.
- **360° drag-to-look everywhere, interiors included.** Click-and-drag turns the camera all the way around. On release the view **stays** where it was left, so you can click objects there. When scrolling resumes, the camera eases back to face the direction of travel.
- **Phones:** while moving, swipes only scroll. Once snapped to a stop, any drag looks around until you swipe forward to move on. Tap interacts.
- **Content at stops:** a short in-world sign says what the place is; clicking it opens a full card or page. Card style is chosen from mockups.
- **Recruiter fast path:** all three. An always-on HUD (name, role, résumé PDF, contact), an overview readable at a glance, and a plain "just the résumé" exit near the intro or top.

### Mood and world
- **Render style:** undecided. Render the same scene in 2–3 styles (illustrated/anime with ink outlines, the current realistic light, a painterly middle) and pick from those.
- **Add:** blossoms and greenery (cherry trees, falling petals, vines, potted plants; this overturns the "avoid organics" rule), many more lanterns with warm light, a pink/violet sky with a big moon, and vertical clutter (stairs, balconies, AC units, pipes, cables, stacked signs).
- **Alive and busy in a cute anime way:** chibi townsfolk, animals, a shopkeeper at every counter, and ambient motion (steam, laundry, petals, drones, traffic). Characters are either 2D sprites in 3D or low-poly 3D chibis, decided from the samples. A performance pass is needed before or alongside this (to be discussed).
- **Themed hero buildings:** no generic kit boxes. Kinoko-dō looks mystical, as if it belongs in a swamp. The Japanese building is a tea house, dojo or similar.
- **Job and project buildings:** a mix. Each is a playful shop for what was done there (security → locksmith, mobile → phone stall), flavoured by an invented take on the company. No real logos.
- **Districts:** front-yard pockets now (pond, moss and fog around the mushroom house; gate, stone lanterns and blossom tree at the tea house). Later, side streets gradually turn into full mini-biomes.
- **Existing art:** once a render style is picked, restyle the izakaya, the loft, the street props and the building kit to it. Less rust and fewer hazard decals, softer shapes, warmer colours.
- **Music:** only from in-world sources (radio, jukebox, shop speakers) for now. A toggleable lo-fi soundtrack is possible later.

### Sample picks (2026-12-19, same day)
From the samples on branch `claude/style-samples-edce77` (`samples/`, dev routes `/dev/look/*`):
- **Render style: A, illustrated/anime.** Cel shading, ink outlines, bloom, fine grain. Closest to `Inspiration/` and the cheapest of the three to render. About 400 of its draw calls were moon shadows that can be dropped. The baked grime on existing art fights flat shading, so the restyle strips it.
  - **Plus Borderlands-style inking** (added the same day): heavy hand-inked outlines of varying weight, a comic cel ramp with 2–3 hard bands, sparse hatching in shadows, ink linework and stylised scuffs painted into textures, and bold saturated colour. It blends with the cozy anime warmth rather than replacing it. It informs technique only: no assets, logos or characters from those games.
  - **Restyle picks (2026-12-20), from in-site comparisons:**
    - **Render:** warm pass approved. Violet stays in the sky and neon, walls and shadows sit on a neutral slate, and amber comes from lamps, windows and wood.
    - **Existing props:** rebuilt in anime style A with a neutral palette. Greys become slate or cream, neon keeps its hue, and wood stays warm. Ink baked into textures (B) was dropped, because the render's own ink covers it and it muddies small details.
    - **Cozy props:** a hybrid. Leaves and blossoms stay plain, and painted ink is used only on hard surfaces (pot hatching, lantern ribs and caps).
- **Characters: 2D anime sprites** standing in the 3D world, one draw call each. With 360° look they face the camera, so they can read as flat from some angles.
- **Info cards: neon,** built from the intro sign's bent-glass tubes and metal rack. Watch readability: glowing paragraphs tire the eyes, so keep body text plain.
- **360° look: dress both sides.** Turning round at any stop must show a finished street or room, never bare ground or sky. Each stop's far side gets built.

Navigation rework (stop points, drag-look, phone rules) is on branch `claude/nav-rework-e927f6`. Known gap: on phones the text panel still hides the city at stops partway through a section, until the sign-plus-card design replaces the panel.

### Order
In parallel: (1) the navigation rework, which doesn't depend on looks; (2) style samples: 2–3 render styles of one scene including blossoms and lanterns, one sprite character next to one 3D chibi, and 2–3 info-card mockups. After the samples: themed hero exteriors, restyle the existing art, add life, then performance.

## 13. Open questions

- Exact project list for v1 (one per district).
- MaruMori stat export format (to automate the Japanese progress stats).
- The why & how write-up and the curated word list for the Japanese building (mine to write).
- Signature typeface and monogram design.
- Final district palette values.
- Guide character identity (v2).
- CTF flag hunt reward (v2).
