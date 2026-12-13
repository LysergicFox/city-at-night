// Compress the site's .glb models in place: `npm run models:compress [dir or file ...]`
// (default: everything under public/models). The Blender build (`npm run models`)
// runs it on what it exports.
//
// Geometry is quantised and meshopt-compressed (EXT_meshopt_compression), which
// drei's useGLTF decodes with a bundled decoder (no CDN). Textures are left as
// they are (WebP from the Blender export). Files already compressed are skipped,
// so it is safe to run again. Skinned (animated) models are left as they are.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = process.argv.slice(2);
const files = (targets.length ? targets : [join(root, 'public', 'models')]).flatMap(walk);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

let before = 0;
let after = 0;
for (const file of files) {
  const size = statSync(file).size;
  const doc = await io.read(file);
  const name = relative(root, file);
  if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) {
    console.log(`skip  ${name} (already compressed)`);
    continue;
  }
  // Quantising a skinned mesh (the cat) moves its scale into the skeleton's bind
  // matrices; leave animated characters alone rather than risk them.
  if (doc.getRoot().listSkins().length) {
    console.log(`skip  ${name} (skinned)`);
    continue;
  }
  await doc.transform(
    // Materials are matched by name in code (Prop's tint/glow): keep them apart.
    dedup({ keepUniqueNames: true }),
    weld(),
    // Drop what nothing uses (e.g. UV sets no texture reads), but keep every node.
    prune({ keepLeaves: true, keepAttributes: false }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(file, doc);
  const now = statSync(file).size;
  before += size;
  after += now;
  console.log(`${kb(size).padStart(8)} → ${kb(now).padStart(8)}  ${name}`);
}
if (before) console.log(`\n${kb(before)} → ${kb(after)} (${Math.round((1 - after / before) * 100)}% smaller)`);

function walk(p) {
  if (statSync(p).isDirectory()) return readdirSync(p).flatMap((f) => walk(join(p, f)));
  return p.endsWith('.glb') ? [p] : [];
}

function kb(n) {
  return `${(n / 1024).toFixed(0)} KB`;
}
