// Screenshot the look samples (src/pages/dev/look/) into samples/, with
// side-by-side composites and the frame counters for each style.
//
//   npm run dev            (in another terminal; note the port)
//   node tools/look-samples.mjs [http://localhost:4321]
//
// The counters (draw calls, triangles, shader programs) don't depend on the
// graphics card. Frame times are from this machine's GPU in headless Edge:
// measured by rendering 40 frames back to back and waiting for the GPU after
// each, so they include CPU time; only good for comparing the styles.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const base = (process.argv[2] ?? 'http://localhost:4321').replace(/\/$/, '');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'samples');
mkdirSync(out, { recursive: true });
const VIEWPORT = { width: 1600, height: 900 };

const STYLES = [
  { key: 'anime', label: 'A  ·  Illustrated / anime' },
  { key: 'current', label: 'B  ·  Current look' },
  { key: 'painterly', label: 'C  ·  Painterly middle' },
];
const CARDS = [
  { key: 'paper', label: '1  ·  In-world paper (receipt)' },
  { key: 'neon', label: '2  ·  Neon / retro UI' },
  { key: 'clean', label: '3  ·  Clean panel' },
];

const browser = await chromium
  .launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  .catch(() => chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }));
const page = await browser.newPage({ viewport: VIEWPORT });
page.on('pageerror', (e) => console.error('page error:', e.message));

async function shoot(path, file) {
  await page.goto(`${base}${path}${path.includes('?') ? '&' : '?'}shots`, { waitUntil: 'load' });
  const scene = !/^\/dev\/look\/(cards|paper)/.test(path);
  if (scene) await page.waitForFunction(() => window.__lookReady === true, null, { timeout: 120_000 });
  else await page.waitForTimeout(800);
  // Let the frame-time window fill after the models are in.
  if (scene) await page.waitForTimeout(2500);
  const stats = scene ? await page.evaluate(() => ({ ...window.__lookStats, frameMs: Math.min(window.__lookBench(40), window.__lookBench(40)) })) : null;
  await page.screenshot({ path: join(out, file), type: 'jpeg', quality: 92 });
  console.log(`${file}${stats ? `  calls ${stats.calls}  tris ${stats.triangles}  programs ${stats.programs}  ~${stats.frameMs} ms/frame` : ''}`);
  return stats;
}

const perf = {};
for (const s of STYLES) {
  perf[s.key] = await shoot(`/dev/look/${s.key}`, `style-${s.key}.jpg`);
  await shoot(`/dev/look/${s.key}?shot=cast`, `cast-${s.key}.jpg`);
}
for (const c of CARDS) await shoot(`/dev/look/current?card=${c.key}`, `card-${c.key}.jpg`);
await shoot('/dev/look/cards', 'cards-side-by-side.jpg');
await shoot('/dev/look/paper', 'cards-paper-family.jpg');
await browser.close();
writeFileSync(join(out, 'perf.json'), JSON.stringify(perf, null, 2) + '\n');

/** Images side by side (or stacked) with a caption strip over each. */
async function composite(files, labels, name, { cols = files.length, width = 1100 } = {}) {
  const height = Math.round((width * VIEWPORT.height) / VIEWPORT.width);
  const rows = Math.ceil(files.length / cols);
  const gap = 12;
  const tiles = await Promise.all(
    files.map(async (f, i) => {
      const img = await sharp(join(out, f)).resize(width, height).toBuffer();
      const caption = Buffer.from(
        `<svg width="${width}" height="52"><rect width="100%" height="100%" fill="#0b0614" fill-opacity="0.72"/>` +
          `<text x="20" y="34" font-family="Segoe UI, sans-serif" font-size="24" font-weight="600" fill="#f2ecff" letter-spacing="1">${labels[i]}</text></svg>`,
      );
      return { input: await sharp(img).composite([{ input: caption, top: 0, left: 0 }]).toBuffer(), left: (i % cols) * (width + gap), top: Math.floor(i / cols) * (height + gap) };
    }),
  );
  await sharp({ create: { width: cols * width + (cols - 1) * gap, height: rows * height + (rows - 1) * gap, channels: 3, background: '#0b0614' } })
    .composite(tiles)
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(join(out, name));
  console.log(name);
}

await composite(STYLES.map((s) => `style-${s.key}.jpg`), STYLES.map((s) => s.label), 'compare-styles.jpg');
await composite(STYLES.map((s) => `cast-${s.key}.jpg`), STYLES.map((s) => `${s.label}  —  sprite (left) vs 3D chibi (right)`), 'compare-characters.jpg');
await composite(CARDS.map((c) => `card-${c.key}.jpg`), CARDS.map((c) => c.label), 'compare-cards-in-scene.jpg');
