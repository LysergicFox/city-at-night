# City at Night

A portfolio and interactive resume told as a scroll through a cyberpunk city at night.
See [docs/DESIGN.md](docs/DESIGN.md) for the full design.

## Develop

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # type-check + static build into dist/
npm run preview
```

Force a rendering tier to test fallbacks: `?quality=high`, `?quality=medium` or `?quality=low`
(remembered in localStorage until you pass another one).

## Where things live

| Path | What |
|---|---|
| `src/content/projects/*.md` | One file per project storefront (district, tagline, stack, case study) |
| `src/content/jobs/*.md` | Work history on main street (`order` 0 = earliest / dusk) |
| `src/data/site.ts` | Name, role, contact links, resume PDF path |
| `src/data/districts.ts` | Districts, neon palette, positions |
| `src/data/layout.ts` | Turns content into the city layout shared by the 2D map and 3D city |
| `src/components/CityMap.astro` | Layer 2: static isometric SVG map |
| `src/components/city/` | Layer 3: the persistent React Three Fiber city |
| `src/lib/url.ts` | `url()`: **use for every link and asset** (GitHub Pages sub-path) |

## Deploy

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`.
In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

The workflow passes the Pages URL and sub-path to Astro, so links work under `/<repo>/`.
Moving to a custom domain later needs no code changes.
