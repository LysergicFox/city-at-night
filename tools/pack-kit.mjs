// Pack the building kit into one file with far LODs: `npm run models:pack`.
//
// Reads each kit piece the city instances (public/models/kit/<name>.glb), adds
// a simplified copy for far away (meshoptimizer, about a quarter of the
// triangles, sharing the same materials and textures), and writes them all to
// public/models/kit.pack.glb, one root node per piece: `<name>` and
// `<name>__far`. src/components/city/buildingKit.tsx loads that one file.
// Re-run after changing a kit piece (docs/PERFORMANCE.md).
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, dequantize, mergeDocuments, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The pieces BuildingKit instances (phone_booth is placed on its own as a Prop). */
export const KIT = [
  'storefront_shop',
  'storefront_shutter',
  'entrance',
  'balcony',
  'ac_unit',
  'fire_escape',
  'ledge',
  'parapet',
  'roof_stairhouse',
  'water_tank',
  'roof_hvac',
  'antenna_mast',
  'billboard_frame',
  'blade_sign_frame',
];
/** Share of the triangles the far copy keeps, and how far (fraction of size) it may drift. */
const FAR_RATIO = 0.25;
const FAR_ERROR = 0.02;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const kitDir = join(root, 'public', 'models', 'kit');
const out = join(root, 'public', 'models', 'kit.pack.glb');

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const pack = new Document();
pack.createBuffer();
const scene = pack.createScene('kit');
pack.getRoot().setDefaultScene(scene);

const triangles = (doc) => {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  return n;
};

let inputBytes = 0;
for (const name of KIT) {
  const file = join(kitDir, `${name}.glb`);
  inputBytes += statSync(file).size;
  for (const far of [false, true]) {
    const doc = await io.read(file);
    await doc.transform(dequantize());
    const before = triangles(doc);
    if (far) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: FAR_RATIO, error: FAR_ERROR }));
    const label = far ? `${name}__far` : name;
    if (far) console.log(`${name.padEnd(20)} ${String(before).padStart(6)} → ${String(triangles(doc)).padStart(6)} tris far`);
    // One root node per piece, holding the piece's own root nodes.
    const src = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
    const holder = doc.createNode(label);
    for (const n of src.listChildren()) holder.addChild(n);
    src.addChild(holder);
    mergeDocuments(pack, doc);
  }
}

// Every merged document brought its own scene and buffer: gather them into one.
const buffer = pack.getRoot().listBuffers()[0];
for (const s of pack.getRoot().listScenes()) {
  if (s === scene) continue;
  for (const n of s.listChildren()) scene.addChild(n);
  s.dispose();
}
for (const a of pack.getRoot().listAccessors()) a.setBuffer(buffer);
for (const b of pack.getRoot().listBuffers()) if (b !== buffer) b.dispose();

await pack.transform(
  // Near and far copies read the same textures and materials: keep one of each.
  dedup(),
  prune({ keepLeaves: true, keepAttributes: false }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(out, pack);
const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`\n${KIT.length} pieces (${kb(inputBytes)}) → ${kb(statSync(out).size)}  public/models/kit.pack.glb`);
