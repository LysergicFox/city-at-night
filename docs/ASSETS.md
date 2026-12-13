# Third-party assets

Status: **downloaded 2026-12-12 and in use**, approved by the site owner. Everything below is CC0 (public domain).
Licence, author, triangle count and file size were checked against each
model's Poly Pizza page and a HEAD request on 2026-12-12. CC0 needs no credit,
but this file keeps one anyway.

Models are single web-ready `.glb` files from
`https://static.poly.pizza/<resource-id>.glb`, saved to
`public/models/japanese/<file>`. Each one is
`https://poly.pizza/m/<page-id>`.

The sizes below are as downloaded. Every model in `public/models` (these and the
Blender-built ones) is since compressed in place by `npm run models:compress`
(`tools/compress-models.mjs`): quantised, meshopt-compressed geometry, about half
the original size. The cat is skinned and stays as downloaded. Their textures
are left as they are (rules for all models: `docs/MODEL_GUIDELINES.md`). `npm run models`
compresses what it exports, and drei's `useGLTF` decodes meshopt with a bundled
decoder.

Shaped by the four photos in `Inspiration/`:
- A tall, cluttered building with AC units, pipes and cables, vines, potted plants, antennas, and a water tank on the roof.
- A ramen counter with bowls, chopsticks, soy, stools, a steamer basket and CRT screens.
- Shoji/lattice panels.
- A cosy study corner.

## Izakaya: food and counter (10 · 783 KB)

| File | Model | Author | Tris | Size | Page id | Resource id |
|---|---|---|---|---|---|---|
| ramen.glb | Ramen | Quaternius | 5,582 | 197 KB | DTOzkHhvDK | 9be6aee1-5998-452d-ad1a-333b5c0ab03c |
| udon.glb | Udon | Quaternius | 4,244 | 154 KB | 8eOp8bismL | f75dacfd-05fb-450d-b094-71742ac4dd5a |
| gyoza.glb | Gyoza | Quaternius | 832 | 34 KB | vzyXB3ztpQ | bf7f7f4d-c97f-4b97-a806-995e1e64cde2 |
| dango.glb | Dango | Quaternius | 1,956 | 49 KB | c4iK3MOB3A | 080178d0-b264-453e-b217-e5c29a15de92 |
| rice-ball.glb | Rice Ball | Quaternius | 320 | 14 KB | fypjA2rfqS | b5a216d3-bb9e-42bd-b0a7-a447adab52f6 |
| steamer.glb | Chukaman Steamer | Quaternius | 6,364 | 251 KB | 40XM5hLr4Y | 7a75423d-7947-4daf-bfb4-f352fe5ff453 |
| chopsticks.glb | Chopsticks | Quaternius | 440 | 25 KB | UOhOqQvF9y | e7d2bea8-920d-422b-a339-fb17c2672393 |
| soy.glb | Soy | Kenney | 68 | 8 KB | t3mJ20Q4YH | 1d9a7303-2313-4257-bfff-ca64afb79d37 |
| pot-filled.glb | Pot Filled | Quaternius | 644 | 33 KB | kXCojdgsiN | fc368b24-c812-44fe-b72b-e11c81096239 |
| stool.glb | Stool | Quaternius | 452 | 18 KB | TvaOenUAni | 6ee9a20a-99f8-4c05-a30c-248b102a16ec |

## Izakaya: walls and screens (7 · 161 KB)

| File | Model | Author | Tris | Size | Page id | Resource id |
|---|---|---|---|---|---|---|
| shoji-wall.glb | Shoji Wall | Quaternius | 418 | 30 KB | YQu7UD8YIS | 1a47bc55-c516-4866-93df-f24396c15a11 |
| shoji-interior.glb | Shoji Interior | Quaternius | 120 | 15 KB | JHWjGn5rtL | f30c28c4-9b10-4f57-a54a-8debadafad67 |
| japanese-door.glb | Japanese Door | Quaternius | 106 | 14 KB | t4otyljz8K | f7199ae6-9931-42db-a087-0ab9247397b8 |
| tv-vintage.glb | Television Vintage | Kenney | 560 | 39 KB | aSmz6H8aeu | 143e03b7-3ca1-4f18-a7b4-85143ce1e174 |
| tv-a.glb | TV | Quaternius | 312 | 27 KB | mBGTVozH1u | a7137235-d218-45f8-ae8d-5c78e5cc75eb |
| tv-b.glb | TV | Quaternius | 336 | 28 KB | tdXTODKZlx | ca849cc2-09f7-49f9-a0e1-b821bac32cc2 |
| cable.glb | Cable | Quaternius | 384 | 9 KB | aoNcGMnNiG | 6a159a24-2595-42fa-a823-c83a9e836498 |

## Exterior clutter (9 · 249 KB)

| File | Model | Author | Tris | Size | Page id | Resource id |
|---|---|---|---|---|---|---|
| ac-a.glb | Air Conditioner | Quaternius | 946 | 39 KB | amFuyE3IF6 | 75029333-e7b5-4170-8183-a75dfa0b54e6 |
| ac-b.glb | Air Conditioner | Quaternius | 924 | 33 KB | 0MdE89Ijtt | 84fe2fe4-9b0b-48ef-ba8e-84bfbcaebac0 |
| ac-stacked.glb | Ac Stacked | Quaternius | 776 | 32 KB | vzpyRsDOP1 | 8a1d40cf-1cf5-4d10-978c-01dcb8b31fdb |
| pipes.glb | Pipes | Quaternius | 688 | 21 KB | GB6AFkoiZb | ab52d5ee-95b3-4842-b2b8-27151a67275b |
| pipe.glb | Pipe | Quaternius | 556 | 31 KB | CpCnSuo786 | a666bc66-b9c0-4850-a463-8a8735ceed8f |
| antenna.glb | Antenna | Quaternius | 412 | 15 KB | OuHQCigiUR | 08f832ca-e268-4834-9711-d03986f042e8 |
| satellite-dish.glb | Satellite Dish | Kenney | 390 | 28 KB | IDRrztoAMB | fe210307-ac7b-48b1-a891-c3f41f76fb2b |
| water-tank.glb | Water Tank | Quaternius | 864 | 35 KB | XVB8vUbnZb | 90ce7828-ec94-4b41-9e44-e524af7aafa5 |
| cable-long.glb | Cable Long | Quaternius | 768 | 16 KB | WNfAG8VSD5 | 7ac8f75d-bebb-40ae-af99-088261cd94f6 |

## Plants (6 · 256 KB)

| File | Model | Author | Tris | Size | Page id | Resource id |
|---|---|---|---|---|---|---|
| pothos-large.glb | Pothos Vine Large C | Isa Lousberg | 952 | 60 KB | BLebrBKjcH | 39fa4cba-8b1f-4802-b64f-2f461b0dc82d |
| pothos-medium.glb | Pothos Vine Medium C | Isa Lousberg | 824 | 55 KB | AmbISJLEpc | a0ecd1ae-ca60-4550-8458-0b2e01390c99 |
| pothos-small.glb | Pothos Vine Small | Isa Lousberg | 456 | 41 KB | r7OrBbIPSk | 7725211d-732a-494e-907d-f4eb73a6f578 |
| vines.glb | Vines | Quaternius | 1,410 | 70 KB | EVS4viM9BL | 92825e3a-bd92-4617-8c05-8bf99e55069a |
| houseplant.glb | Houseplant | Quaternius | 324 | 18 KB | Kr4kr7OCCQ | c087694b-eda0-426e-a5d6-a1f9b9d57a28 |
| potted-plant.glb | Potted Plant | Kenney | 104 | 12 KB | 23Dx9CC95C | 6482596c-6423-415d-bfd5-e66bcc546642 |

## Study loft (6 · 341 KB)

| File | Model | Author | Tris | Size | Page id | Resource id |
|---|---|---|---|---|---|---|
| books.glb | Books | Kenney | 124 | 15 KB | M2cJ5sVUgJ | a3d65818-0da5-4ac0-ab39-87846fa3458f |
| open-book.glb | Open Book | Quaternius | 464 | 25 KB | JEDMpG0UIR | 64810c3b-57be-44be-aaba-926b56a0cebc |
| table-lamp.glb | Table Lamp | Quaternius | 244 | 10 KB | 9Mo3JruPHY | dabc8a0b-f94e-4d9b-8e55-10d0d6327c44 |
| cup-tea.glb | Cup Tea | Kenney | 136 | 11 KB | M2sVC8jbmi | 1a3b3f0c-c4af-464f-9cfa-de5117a615c4 |
| kettle.glb | Kettle | Isa Lousberg | 587 | 40 KB | vhYEWaQZvT | 40fe822f-4f0d-4361-b313-d84219ba511c |
| cat.glb | Cat (animated) | Quaternius | 2,448 | 239 KB | qKICY6xla2 | 67f5e3fe-37ee-4c86-95c8-d269d8c9f8ba |

**Models total: 38 files, ~1.79 MB, ~44k triangles.** They load lazily with the
Japanese building, never on the overview.

## Texture (Poly Haven, CC0)

"Japanese Cedar Planks" (scan by Charlotte Baglioni, processing by Rico
Cilliers), 1k JPGs from `dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/japanese_cedar_planks/`:
`_diff_1k.jpg` (704 KB), `_nor_gl_1k.jpg` (746 KB), `_arm_1k.jpg` (693 KB).
Downloaded at ~2.1 MB, then re-encoded to 512 px WebP and committed as
`public/textures/cedar_{diff,nor_gl,arm}.webp` (23 KB + 3 KB + 7 KB). It's used on
the interior walls, floor and counter, with UVs in world units so the planks
keep their size.

## Considered and left out

- Maple Trees / Twisted Tree (Quaternius): 3.1–3.4 MB each. The cherry tree will be built in code.
- Flower Petal: 532 KB for 15 tris. Petals will be particles in code.
- Bookcase with Books: 11k tris and 589 KB. The code-built shelf plus Kenney Books is enough.
- Cyberpunk Signs: generic English signage. The project's own bilingual signs fit better.

## Built in code instead (no download)

- Chōchin paper lanterns (ribbed lathe geometry)
- Neon cloud signs (tube along a curve, as in the "General" photo)
- Cherry blossom tree with falling petals
- Kumiko lattice wall
- Red under-counter glow strip
- Noren and posters (canvas text)

## Where things are used

All placement lives in `src/components/city/JapaneseBuilding.tsx`:
- `ExteriorClutter`: facade, side walls and roof; also the shoji-wall screen behind the cherry tree.
- `IzakayaProps`: counter food, stools, TVs and plants.
- `LoftProps`: desk, chabudai, cat, shoji panel, closet door and plants.

Models load through `Prop.tsx`, which fits each one to a size and anchor at
runtime. They load only once the visitor heads to the Night Market or this
building (`near`), never on the overview: 0 requests there, 41 (~1.8 MB) on
the market.
