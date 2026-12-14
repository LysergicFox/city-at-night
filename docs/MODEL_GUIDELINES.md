# Model guidelines: textures and compression

Rules for building new 3D objects (props, rooms, building kit pieces) so they stay
light to download and light on the graphics card. Written for whoever builds the
next building (mostly Claude, from the Blender scripts in `tools/blender/`). Read
this before designing a new set, and check new models against it before committing.

For the scene as a whole (draw calls, lights, triangles per view, the quality ladder),
see [PERFORMANCE.md](PERFORMANCE.md). Kit pieces also go into the packed kit file:
`npm run models -- kit` re-packs it, or run `npm run models:pack`.

The art direction itself (cyberpunk, lived-in, Japanese future objects) is decided
elsewhere and isn't repeated here.

## The short version

1. Build the prop in a Blender script under `tools/blender/props/<set>/<name>.py`.
2. `npm run models -- <set> [name ...]` builds and bakes it, exports a `.glb` to
   `public/models/<set>/`, then compresses it (geometry and textures) automatically.
3. `npm run models:report public/models/<set>` checks triangles, texture sizes,
   detail (px/m) and GPU memory against the budgets below.
4. Look at it on the prop sheet (`/dev/<set>` in `npm run dev`) and in its room.
   For a visible change to an existing prop, compare before and after shots.
5. Commit the `.py` script and the compressed `.glb`. The `.blend` stays local.

## Budgets

### Texture detail, by how close the camera gets

Texture size is set from **texel density**: how many texture pixels cover one metre
of the model's surface (`√(width × height ÷ surface area)`). The compression step
picks the power-of-two size that comes closest to the set's density, between 256
and 1024 px.

| Set | Seen from | Colour and glow maps | Roughness/metal map |
|---|---|---|---|
| Interiors (`izakaya`, `loft`, any new room) | 1–3 m | 400 px/m | 200 px/m |
| Street props (`street`) | 3–15 m | 256 px/m | 128 px/m |
| Building kit (`kit`) | mostly 10 m and more, instanced hundreds of times | 192 px/m | 96 px/m |

- **A new set needs an entry** in `DENSITY` in `tools/compress-models.mjs`.
  Anything not listed gets 400 px/m, the interior rate.
- **Roughness and metal are soft detail**, so they always get half the colour map's
  size. Nobody sees a blurry roughness map; everyone sees blurry text.
- **Never above 1024 px.** If a prop needs more to reach its density, it's too big
  for one atlas: split it into parts that are separate props (e.g. a counter made
  of repeated modules), or accept slightly less detail.
- **GPU memory is the real cost**, not download size. A 1024×1024 texture is only
  about 150 KB to download as WebP, but takes about 5.6 MB on the graphics card
  (4 bytes a pixel, plus mipmaps). A prop with colour, glow and roughness maps at
  1024 costs about 17 MB. The whole city's textures currently need about 430 MB.
  Halving a texture's size cuts its memory by four.

### Triangles

From the current models (`npm run models:report`):

| Set | Typical | Upper limit | Notes |
|---|---|---|---|
| Interior prop | 1,500–6,000 | ~12,000 | One-offs, seen up close: spend triangles on silhouettes. |
| Street prop | 1,500–3,500 | ~8,500 | Vehicles are the heaviest. Many are on screen at once. |
| Kit piece | 150–1,500 | ~3,000 | Instanced on every building, so every triangle counts many times. |

Bevels are what make the props read well: keep them (`kit.bevel`, 2 segments), but
don't bevel things that are far away or tiny.

### Draw calls

One material and one draw call per prop: the bake merges every part onto one atlas.
Screen and label textures (below) add one more material each. Repeated things
(stools, kit pieces, lamps) are instanced in code, so build them as one prop and
place copies, not one big model.

## How a prop's textures are made

The Blender build (`tools/blender/build.py`) joins the parts, unwraps them into one
atlas and bakes it in Cycles:

| Texture | Name | Holds |
|---|---|---|
| Colour | `<name>_color` | Base colour with wear, grime and ambient occlusion baked in |
| Roughness/metal | `<name>_metal-<name>_rough` | Packed by the glTF exporter |
| Glow (only if something glows) | `<name>_emit` | Neon, lit screens, LEDs |

- **Bake big, then let compression scale down.** The bake runs at about 700 px/m
  (`PX_PER_M` × 1.25) or a prop's own `TEX`, up to 2048. The compression step
  then downsizes to the set's density with a high-quality filter, which looks
  cleaner than baking small. Don't lower `TEX` to save space: it would only make
  the textures softer.
- **Text and UI go in their own textures**, named `ui_<name>`: dot-matrix
  readouts, menu tiles, signs, labels. These are "kept" materials on the part's
  `src` UVs (see `final_material`), sized for what they show, not for the model's
  surface area (e.g. 256×96 for a header, 640×360 for a monitor). Compression never
  resizes them, so text stays sharp however small the atlas gets.
- **Screens that move are drawn in code**, as a canvas texture on a plane laid
  over the model (the izakaya radio and TVs, the loft stats board, in
  `japaneseToys.tsx`). Keep those canvases small (the radio's dot matrix is
  120×80) and redraw them only a few times a second.
- **No glass in the bake.** Baked glass comes out opaque. Leave windows and
  screens' glass out of the model and add them in code with a transparent
  material (as the kit phone booth does).
- **Glow that switches off** (lamps, lanterns) uses the emissive map: the `Prop`
  component's `lit` prop dims every emissive material, so keep anything that
  should stay lit when the lamp is off out of that prop.

All textures are WebP (quality 88 from Blender, re-encoded at 88 when resized),
read by three.js through `EXT_texture_webp`.

## How models are compressed

`npm run models:compress [dir or file ...]` (`tools/compress-models.mjs`) runs on
everything `npm run models` exports, and can be run by hand on any folder. Both
steps are safe to run again: compressed geometry is skipped, and textures are only
ever scaled down.

1. **Geometry** is welded, deduplicated, stripped of unused data, quantised and
   meshopt-compressed (`EXT_meshopt_compression`). This halved the download.
   drei's `useGLTF` decodes it with a decoder bundled in the site's JavaScript, so
   nothing is fetched from a CDN.
2. **Textures**: each baked atlas is scaled to its set's density, as above.

Things the compression relies on, or that code has to allow for:

- **Quantised positions are 16-bit numbers between −1 and 1**, with the real scale
  stored on the node. Rendering handles this by itself. **Code that reads or
  merges raw geometry must convert it to floats first**: `buildingKit.tsx` bakes
  node transforms into instanced geometry, and does it through `toFloat()`. Any
  new code that calls `applyMatrix4` on a model's geometry, or copies its
  attribute arrays, needs the same.
- **Skinned (animated) models are skipped**: quantising the cat broke its
  proportions, because the scale moves into the skeleton. They keep their
  original geometry.
- **Material names are kept** (`dedup({ keepUniqueNames: true })`), because
  `Prop`'s `tint` and `glow` options find materials by name. **Every node is
  kept** too, in case code looks one up by name.
- **Unused UV sets are dropped.** Anything a texture uses is kept, but a UV set
  meant for code to use later would be dropped: give it a material that uses it,
  or keep it out of the model.

## Third-party models

The free (CC0) models in `public/models/japanese/` get geometry compression, but
their textures are left alone: they are shared palette atlases (several models
point at the same swatches) and don't follow the bake naming. Each `.glb`
carries its own copy, so the same 1024 px atlas is loaded once per model. When
picking new third-party models, prefer ones with small palette textures (256–512)
and check them with `npm run models:report`. Record each in `docs/ASSETS.md`.

## Checking a new set

- `npm run models:report public/models/<set>`: every texture should be at or under
  its set's density, with `ui_*` textures only where there is text or UI. Check
  the triangle counts against the table.
- The prop sheet, `/dev/<set>`, shows every prop large and evenly lit: the place
  to spot blurry text or a texture that got too small. A new set needs an entry in
  `src/pages/dev/[sheet].astro`.
- In the room, from the camera's real path: compare before and after shots at a
  fixed scroll position for anything that changed.
- If a change could move geometry (new compression settings, code that merges
  meshes), compare each model's bounds before and after; they should match to
  within a fraction of a percent.

## Not done yet: GPU-compressed textures (KTX2)

The next step for GPU memory would be KTX2 (Basis Universal) textures, which stay
compressed on the graphics card: about 4–8 times less memory than WebP, which is
unpacked to full size. The cost:

- It needs the KTX-Software encoder (`toktx`), a separate download, in the build.
- The site has to serve a transcoder (~0.5 MB of WebAssembly) from `public/` and
  register a `KTX2Loader` with `useGLTF`.
- The quality options trade off: ETC1S is small but blocky (bad for text), while
  UASTC looks near-lossless but downloads 3–5 times larger than WebP.

It would make most sense for the big colour and glow atlases, with `ui_*` text
textures left as WebP. Not started; it needs the site owner's go-ahead.
