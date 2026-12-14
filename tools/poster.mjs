// Re-make the overview poster: `npm run build && npm run poster`.
//
// The poster is what a visitor sees the moment the page loads, before the live
// city is ready to cross-fade over it (docs/PERFORMANCE.md). This serves the
// built site (dist/), opens the overview in headless Edge at the top quality
// rung with the page's UI hidden (?poster), lets the camera settle, and writes
// public/poster/overview-wide.webp and overview-tall.webp. Commit them.
// Re-run when the skyline changes noticeably.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'poster');
const PORT = 4329;
const SHOTS = [
  { name: 'overview-wide', width: 1600, height: 900, scale: 1 },
  { name: 'overview-tall', width: 430, height: 932, scale: 1.5 },
];
const QUALITY = 62;

if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('No dist/: run `npm run build` first.');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const server = await serve(PORT);
const browser = await launch();
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: shot.scale });
    await page.goto(`http://localhost:${PORT}/?quality=ultra&poster`);
    const gpu = await waitForCity(page);
    // Let the camera finish its fly-in and the merges settle.
    await page.waitForTimeout(7000);
    const png = await page.screenshot({ type: 'png' });
    const file = join(outDir, `${shot.name}.webp`);
    const info = await sharp(png).webp({ quality: QUALITY, effort: 6 }).toFile(file);
    console.log(`${shot.name}.webp  ${info.width}×${info.height}  ${Math.round(info.size / 1024)} KB  (${gpu})`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

/** Headless Edge with the real graphics card if it can, else software WebGL (slow but fine). */
async function launch() {
  try {
    return await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  } catch {
    return await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  }
}

async function waitForCity(page) {
  await page.waitForFunction(() => window.__cityStats && window.__cityStats().fps > 0, null, { timeout: 120000 });
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'no webgl';
  });
}

/** `astro preview` on the built site; resolves once it answers. */
async function serve(port) {
  const astro = join(root, 'node_modules', 'astro', 'bin', 'astro.mjs');
  const child = spawn(process.execPath, [astro, 'preview', '--port', String(port)], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://localhost:${port}/`);
      if (r.ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('astro preview did not start');
}
