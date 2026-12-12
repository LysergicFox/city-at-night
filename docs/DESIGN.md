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

Main street blends the district colors as the career progresses.

## 4. Interiors

- **Every project gets a unique, hand-made interior.** This is deliberate and the single biggest scope driver — keep the project count small.
- v1 launches with **3–4 projects, one per district**.
- Security interior: tooling shown on in-room screens, write-ups as "case files" on a desk.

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

**Tiered quality:**

| Tier | Who | Gets |
|---|---|---|
| High | Desktop / strong GPUs | Everything: reflections, rain, full bloom |
| Medium | Capable phones/tablets | 3D with reduced effects (no reflections, light rain, cheaper bloom) |
| Low | Weak devices, no WebGL, reduced motion, save-data | 2D map + HTML |

## 9. Routing

Real, shareable routes — each is a crawlable HTML page and, when 3D is active, opens with the camera already at that location:

- `/` — overview
- `/projects/<slug>` — a project's building interior
- `/districts/<slug>` — a district
- `/resume` — main street / work history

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
- 3D city, time-of-night, main street, 4 districts, 3–4 unique interiors
- All three fallback layers + tiered quality
- Real routes, HUD, payphone, audio, district palettes + typography

**v2+ — signature features** (one per update)
- Hidden CTF flag hunt (source comments, headers, Morse-flickering signs, etc.)
- Playable arcade cabinet running a mini bullet-hell in the browser
- Guide character that leads the tour
- Hackable terminal in the alley (`ls`, `cat resume.txt`, `lights off`, `rain on`)

## 13. Open questions

- Exact project list for v1 (one per district).
- Signature typeface and monogram design.
- Final district palette values.
- Guide character identity (v2).
- CTF flag hunt reward (v2).
