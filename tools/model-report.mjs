// Report on the site's models: `npm run models:report [dir or file ...]`
// (default: everything under public/models).
//
// Per model: file size, size in metres, surface area, and each texture's
// resolution, bytes and GPU memory, plus its texel density: how many texture
// pixels cover a metre of surface (see docs/MODEL_GUIDELINES.md).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelStats, textureStats } from './model-stats.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const files = (targets.length ? targets : [join(root, 'public', 'models')]).flatMap(walk);

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

let fileBytes = 0;
let texBytes = 0;
let gpuBytes = 0;
const rows = [];
for (const file of files) {
  const doc = await io.read(file);
  const { size, area, tris } = modelStats(doc);
  const textures = textureStats(doc, area);
  const bytes = statSync(file).size;
  fileBytes += bytes;
  for (const t of textures) {
    texBytes += t.bytes;
    gpuBytes += t.gpu;
  }
  rows.push({ name: relative(join(root, 'public', 'models'), file), bytes, size, area, tris, textures });
}

for (const r of rows) {
  console.log(`${r.name}  ${kb(r.bytes)}  ${r.size.toFixed(2)} m  ${r.area.toFixed(2)} m²  ${r.tris} tris`);
  for (const t of r.textures) {
    const density = t.density ? `${Math.round(t.density)} px/m` : '';
    console.log(`    ${t.width}×${t.height}  ${kb(t.bytes).padStart(7)}  gpu ${mb(t.gpu).padStart(7)}  ${density.padStart(9)}  ${t.slots.join(',')}  ${t.name}`);
  }
}
console.log(`\n${rows.length} models: ${mb(fileBytes)} on disk, of which textures ${mb(texBytes)}; textures need about ${mb(gpuBytes)} of GPU memory.`);

function walk(p) {
  if (statSync(p).isDirectory()) return readdirSync(p).flatMap((f) => walk(join(p, f)));
  return p.endsWith('.glb') ? [p] : [];
}
function kb(n) {
  return `${Math.round(n / 1024)} KB`;
}
function mb(n) {
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
