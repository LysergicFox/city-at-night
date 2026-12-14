// Build Blender props headlessly: `npm run models -- <set> [name ...] [--preview DIR]`.
// Blender comes from BLENDER_PATH, else the portable install in ~/Tools.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.env.BLENDER_PATH,
  join(homedir(), 'Tools', 'blender-5.3.1-windows-x64', 'blender.exe'),
  '/Applications/Blender.app/Contents/MacOS/Blender',
  'blender',
].filter(Boolean);
const blender = candidates.find((p) => p === 'blender' || existsSync(p));
const args = process.argv.slice(2);
if (!args.length) {
  console.error('usage: npm run models -- <set> [name ...] [--preview DIR]');
  process.exit(1);
}
const r = spawnSync(blender, ['-b', '--factory-startup', '--python', join(here, 'build.py'), '--', ...args], {
  stdio: ['ignore', 'pipe', 'inherit'],
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
const out = r.stdout ?? '';
for (const line of out.split('\n')) if (/^\[props\]|^REPORT|Error|Traceback|^\s+File "|^\w+Error/.test(line)) console.log(line);
if (r.status !== 0) process.exit(r.status ?? 1);

// Compress what was just exported (tools/compress-models.mjs skips anything already done).
const set = args.find((a) => !a.startsWith('--'));
const c = spawnSync(process.execPath, [join(here, '..', 'compress-models.mjs'), join(here, '..', '..', 'public', 'models', set)], { stdio: 'inherit' });
if (c.status !== 0 || set !== 'kit') process.exit(c.status ?? 1);
// The city loads the kit as one packed file with far LODs (tools/pack-kit.mjs).
const p = spawnSync(process.execPath, [join(here, '..', 'pack-kit.mjs')], { stdio: 'inherit' });
process.exit(p.status ?? 1);
