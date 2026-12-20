// Screenshot the live city's main views, for before/after comparisons of a
// look change.
//
//   npm run dev -- --port 4361      (or `npm run preview`)
//   node tools/city-shots.mjs <out-dir> [http://localhost:4361] [rung]
//
// Each view is opened fresh (intro skipped, rung pinned, default `high`),
// given time for the camera flight and lazy models, then captured at
// 1600×900 with its frame counters printed beside it.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/city-shots.mjs <out-dir> [base-url] [rung]');
  process.exit(1);
}
const base = (process.argv[3] ?? 'http://localhost:4361').replace(/\/$/, '');
const rung = process.argv[4] ?? 'high';
const only = process.env.VIEWS?.split(',');
mkdirSync(out, { recursive: true });

export const VIEWS = [
  { key: 'overview', path: '/' },
  { key: 'street', path: '/resume' },
  { key: 'market', path: '/districts/market' },
  { key: 'izakaya-door', path: '/interests/japanese' },
  { key: 'izakaya', path: '/interests/japanese', scroll: 0.2 },
  { key: 'loft', path: '/interests/japanese', scroll: 1 },
  { key: 'kinoko', path: '/interests/mushrooms' },
  { key: 'kinoko-farm', path: '/interests/mushrooms', scroll: 0.8 },
  { key: 'street-late', path: '/resume', scroll: 0.85 },
];

const browser = await chromium
  .launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  .catch(() => chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }));
try {
  for (const v of VIEWS) {
    if (only && !only.includes(v.key)) continue;
    // PHONE=1: a phone-sized touch screen at 3× (what the ladder starts phones on).
    const page = await browser.newPage(
      process.env.PHONE ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 900 } },
    );
    page.on('pageerror', (e) => console.error(`  ${v.key}: page error: ${e.message}`));
    await page.goto(`${base}${v.path}?quality=${rung}&intro=0${process.env.QUERY ? `&${process.env.QUERY}` : ''}`);
    await page.waitForFunction(() => window.__cityStats && window.__cityStats().fps > 0, null, { timeout: 120_000 });
    if (v.scroll) await page.evaluate((f) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), v.scroll);
    await page.waitForTimeout(9000);
    const s = await page.evaluate(() => window.__cityStats());
    await page.screenshot({ path: join(out, `${v.key}.jpg`), type: 'jpeg', quality: 90 });
    console.log(`${v.key.padEnd(12)} draws ${String(s.calls).padStart(4)}  tris ${String(Math.round(s.triangles / 1000)).padStart(5)}k  progs ${s.programs}  fps ${Math.round(s.fps)}`);
    await page.close();
  }
} finally {
  await browser.close();
}
