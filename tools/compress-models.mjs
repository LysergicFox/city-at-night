// Compress the site's .glb models in place: `npm run models:compress [dir or file ...]`
// (default: everything under public/models). The Blender build (`npm run models`)
// runs it on what it exports. The rules behind it are in docs/MODEL_GUIDELINES.md.
//
// Two steps, each safe to run again:
//
// 1. Geometry: quantised and meshopt-compressed (EXT_meshopt_compression), which
//    drei's useGLTF decodes with a bundled decoder (no CDN). Skipped for files
//    already compressed, and for skinned (animated) models.
// 2. Textures: each baked atlas (a Blender prop's `<name>_color`, `_emit` and
//    `_metal-…_rough`) is scaled to the detail its set needs, measured as texture
//    pixels per metre of the model's surface. Only ever scaled down, so a texture
//    already at its size is left alone. Screen and label textures (`ui_*`) and
//    third-party models' textures are never touched.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { modelStats, textureStats } from './model-stats.mjs';

/**
 * Texture pixels per metre of surface for each set (public/models/<set>), by how
 * close the camera gets: interiors are seen from a metre or two, the street from
 * a few metres, the building kit mostly from far off.
 */
export const DENSITY = { izakaya: 400, loft: 400, kinoko: 400, street: 256, kit: 192, cozy: 192 };
const DEFAULT_DENSITY = 400;
/** Roughness/metalness is soft detail: half the colour map's resolution. */
const ROUGHNESS_SCALE = 0.5;
const MIN_SIZE = 256;
const MAX_SIZE = 1024;
const WEBP_QUALITY = 88;
/** Textures the Blender bake makes, one set per prop. */
const BAKED = /_(color|emit|rough)$/;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modelsDir = join(root, 'public', 'models');
const targets = process.argv.slice(2);
const files = (targets.length ? targets : [modelsDir]).flatMap(walk);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

let before = 0;
let after = 0;
let gpuBefore = 0;
let gpuAfter = 0;
for (const file of files) {
  const size = statSync(file).size;
  const doc = await io.read(file);
  const name = relative(root, file);
  const notes = [];

  const geometry = await compressGeometry(doc);
  if (geometry) notes.push(geometry);
  const tex = await fitTextures(doc, setOf(file));
  gpuBefore += tex.gpuBefore;
  gpuAfter += tex.gpuAfter;
  if (tex.changed.length) notes.push(`textures ${tex.changed.join(', ')}`);

  if (!notes.length) continue;
  await io.write(file, doc);
  const now = statSync(file).size;
  before += size;
  after += now;
  console.log(`${kb(size).padStart(8)} → ${kb(now).padStart(8)}  ${name}  (${notes.join('; ')})`);
}
if (before) console.log(`\nfiles changed: ${kb(before)} → ${kb(after)} (${Math.round((1 - after / before) * 100)}% smaller)`);
if (gpuBefore !== gpuAfter) console.log(`texture GPU memory: ${mb(gpuBefore)} → ${mb(gpuAfter)}`);

/** Returns a note if it compressed the geometry, or null if there was nothing to do. */
async function compressGeometry(doc) {
  if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) return null;
  // Quantising a skinned mesh (the cat) moves its scale into the skeleton's bind
  // matrices; leave animated characters alone rather than risk them.
  if (doc.getRoot().listSkins().length) return null;
  await doc.transform(
    // Materials are matched by name in code (Prop's tint/glow): keep them apart.
    dedup({ keepUniqueNames: true }),
    weld(),
    // Drop what nothing uses (e.g. UV sets no texture reads), but keep every node.
    prune({ keepLeaves: true, keepAttributes: false }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return 'geometry';
}

/** Scales baked atlases down to their set's density. */
async function fitTextures(doc, set) {
  const { area } = modelStats(doc);
  const density = DENSITY[set] ?? DEFAULT_DENSITY;
  const changed = [];
  let gpuBefore = 0;
  let gpuAfter = 0;
  for (const t of textureStats(doc, area)) {
    gpuBefore += t.gpu;
    const largest = Math.max(t.width, t.height);
    const want = targetSize(t, area, density);
    if (!BAKED.test(t.name) || !want || largest <= want || t.texture.getMimeType() !== 'image/webp') {
      gpuAfter += t.gpu;
      continue;
    }
    const scale = want / largest;
    const w = Math.max(1, Math.round(t.width * scale));
    const h = Math.max(1, Math.round(t.height * scale));
    const image = await sharp(Buffer.from(t.texture.getImage()))
      .resize(w, h, { kernel: 'lanczos3' })
      .webp({ quality: WEBP_QUALITY, alphaQuality: 100, effort: 5 })
      .toBuffer();
    t.texture.setImage(new Uint8Array(image));
    gpuAfter += w * h * 4 * (4 / 3);
    changed.push(`${t.name.replace(/^.*_(color|emit|rough)$/, '$1')} ${largest}→${want}`);
  }
  return { changed, gpuBefore, gpuAfter };
}

/** The power-of-two size (MIN_SIZE–MAX_SIZE) that gives the set's density over the surface. */
export function targetSize(t, area, density) {
  if (!(area > 0)) return 0;
  const roughOnly = t.slots.length > 0 && t.slots.every((s) => s === 'metalRough' || s === 'occlusion');
  const px = density * (roughOnly ? ROUGHNESS_SCALE : 1) * Math.sqrt(area);
  const pot = 2 ** Math.round(Math.log2(px));
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, pot));
}

function setOf(file) {
  return relative(modelsDir, file).split(sep)[0];
}

function walk(p) {
  if (statSync(p).isDirectory()) return readdirSync(p).flatMap((f) => walk(join(p, f)));
  return p.endsWith('.glb') ? [p] : [];
}

function kb(n) {
  return `${(n / 1024).toFixed(0)} KB`;
}

function mb(n) {
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
