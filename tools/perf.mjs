// Check the city against its performance budget: `npm run build && npm run perf`.
//
// Serves the built site (dist/), opens each view below in headless Edge at the
// `laptop` quality rung, reads the frame counters (window.__cityStats, from
// src/components/city/Stats.tsx) and fails if any budget in
// docs/PERFORMANCE.md is exceeded. The counters (draw calls, triangles,
// lights, shader programs) don't depend on the graphics card, so this works
// on any machine; frame rate isn't checked (headless frame rates mean little).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

/** Keep in step with docs/PERFORMANCE.md. */
export const BUDGETS = {
  overview: { calls: 300, triangles: 600_000, lights: 8, programs: 70 },
  street: { calls: 700, triangles: 1_350_000, lights: 8, programs: 95 },
  interior: { calls: 620, triangles: 1_100_000, lights: 8, programs: 95 },
};
/** The 3D script chunk, minified (before gzip). */
const CHUNK_BUDGET = 1.5 * 1024 * 1024;

const VIEWS = [
  { name: 'overview', path: '/', kind: 'overview' },
  { name: 'main street', path: '/resume', kind: 'street' },
  { name: 'night market', path: '/districts/market', kind: 'street' },
  { name: 'izakaya (door)', path: '/interests/japanese', kind: 'interior' },
  { name: 'izakaya (inside)', path: '/interests/japanese', kind: 'interior', scroll: 0.35 },
  { name: 'kinoko-dō (door)', path: '/interests/mushrooms', kind: 'interior' },
  { name: 'kinoko farm', path: '/interests/mushrooms', kind: 'interior', scroll: 0.8 },
];
const VIEWPORT = { width: 1536, height: 864 };
const PORT = 4330;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('No dist/: run `npm run build` first.');
  process.exit(1);
}

let failed = false;
const fail = (msg) => {
  failed = true;
  return `  ✗ ${msg}`;
};

// The biggest script chunk is the 3D scene (three.js and friends).
const chunks = readdirSync(join(root, 'dist', '_astro'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => ({ f, size: statSync(join(root, 'dist', '_astro', f)).size }))
  .sort((a, b) => b.size - a.size);
const big = chunks[0];
console.log(`3D chunk  ${big.f}  ${(big.size / 1024 / 1024).toFixed(2)} MB${big.size > CHUNK_BUDGET ? fail(`over ${CHUNK_BUDGET / 1024 / 1024} MB`) : ''}`);

const server = await serve(PORT);
const browser = await chromium
  .launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  .catch(() => chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }));
try {
  const head = `${'view'.padEnd(18)} ${'draws'.padStart(6)} ${'tris'.padStart(8)} ${'lights'.padStart(6)} ${'progs'.padStart(6)}`;
  console.log(`\nlaptop rung, ${VIEWPORT.width}×${VIEWPORT.height}\n${head}`);
  for (const v of VIEWS) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    await page.goto(`http://localhost:${PORT}${v.path}?quality=laptop&intro=0`);
    await page.waitForFunction(() => window.__cityStats && window.__cityStats().fps > 0, null, { timeout: 120000 });
    if (v.scroll) await page.evaluate((f) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), v.scroll);
    // Camera flight, lazy models and merges settle.
    await page.waitForTimeout(8000);
    // The worst of a few samples.
    const s = { calls: 0, triangles: 0, lights: 0, programs: 0 };
    for (let i = 0; i < 5; i++) {
      const now = await page.evaluate(() => window.__cityStats());
      for (const k of Object.keys(s)) s[k] = Math.max(s[k], now[k]);
      await page.waitForTimeout(400);
    }
    await page.close();
    const b = BUDGETS[v.kind];
    const over = Object.keys(b).filter((k) => s[k] > b[k]);
    console.log(
      `${v.name.padEnd(18)} ${String(s.calls).padStart(6)} ${`${Math.round(s.triangles / 1000)}k`.padStart(8)} ${String(s.lights).padStart(6)} ${String(s.programs).padStart(6)}` +
        (over.length ? fail(over.map((k) => `${k} over ${b[k]}`).join(', ')) : ''),
    );
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(failed ? '\nOver budget (docs/PERFORMANCE.md).' : '\nWithin budget.');
process.exit(failed ? 1 : 0);

async function serve(port) {
  const astro = join(root, 'node_modules', 'astro', 'bin', 'astro.mjs');
  const child = spawn(process.execPath, [astro, 'preview', '--port', String(port)], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://localhost:${port}/`)).ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('astro preview did not start');
}
