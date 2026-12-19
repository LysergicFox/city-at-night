import * as THREE from 'three';
import { JA_SANS, JA_SERIF, mulberry32 } from '../../city/textures';

/** Canvas textures for the sample street (dev only, quick stand-ins for baked art). */

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Kawara roof tiles: rounded rows in slate blue. */
export const roofTiles = () =>
  canvasTex(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#3c3a5a';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        const grad = g.createLinearGradient(x, 0, x + 16, 0);
        grad.addColorStop(0, '#2a2846');
        grad.addColorStop(0.5, '#5a5880');
        grad.addColorStop(1, '#2a2846');
        g.fillStyle = grad;
        g.fillRect(x + 2, 0, 12, h);
      }
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = '#1e1c34';
        g.fillRect(0, y, w, 3);
      }
    },
    [1, 1],
  );

/** Dark cedar planks, vertical. */
export const planks = (tone = '#4a3024') =>
  canvasTex(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = tone;
      g.fillRect(0, 0, w, h);
      const rand = mulberry32(5);
      for (let x = 0; x < w; x += 21) {
        g.fillStyle = `rgba(0,0,0,${0.15 + rand() * 0.2})`;
        g.fillRect(x, 0, 2, h);
        g.fillStyle = `rgba(255,220,180,${0.03 + rand() * 0.05})`;
        g.fillRect(x + 3 + rand() * 8, 0, 4, h);
      }
    },
    [1, 1],
  );

/** Soft plaster with stains, for the neighbours. */
export const plaster = (tone: string, seed = 2) =>
  canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = tone;
      g.fillRect(0, 0, w, h);
      const rand = mulberry32(seed);
      for (let i = 0; i < 90; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 8 + rand() * 40;
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        const a = rand() * 0.08;
        grd.addColorStop(0, rand() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
    [1, 1],
  );

/** A facade of windows: warm and lit, some with curtains or plants; the rest dark. */
export function windows(cols: number, rows: number, seed: number, lit = 0.6) {
  const rand = mulberry32(seed);
  const colours = ['#ffcf8a', '#ffb070', '#ffd9a8', '#ff9ec4', '#c9a8ff'];
  return canvasTex(cols * 64, rows * 80, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, cols * 64, rows * 80);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = c * 64 + 14;
        const y = r * 80 + 18;
        if (rand() > lit) {
          g.fillStyle = '#120c1c';
          g.fillRect(x, y, 36, 46);
          continue;
        }
        g.fillStyle = colours[Math.floor(rand() * colours.length)];
        g.fillRect(x, y, 36, 46);
        g.fillStyle = 'rgba(60,20,40,0.55)';
        if (rand() > 0.5) g.fillRect(x, y, 10 + rand() * 8, 46); // curtain
        if (rand() > 0.6) {
          g.fillStyle = 'rgba(30,60,30,0.8)'; // a plant on the sill
          g.beginPath();
          g.arc(x + 28, y + 40, 8, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillRect(x + 17, y, 2, 46);
      }
  });
}

/** Shoji: warm paper behind a wooden grid. */
export const shoji = () =>
  canvasTex(128, 160, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h * 0.6, 10, w / 2, h * 0.6, h);
    grd.addColorStop(0, '#ffe2b0');
    grd.addColorStop(1, '#ff9e5e');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2418';
    for (let x = 0; x <= w; x += w / 4) g.fillRect(x - 2, 0, 4, h);
    for (let y = 0; y <= h; y += h / 6) g.fillRect(0, y - 2, w, 4);
    g.fillRect(0, 0, 6, h);
    g.fillRect(w - 6, 0, 6, h);
  });

/** A cosy lit interior seen through the shop front: shelves, lamps, steam. */
export const interior = (seed = 1) =>
  canvasTex(512, 256, (g, w, h) => {
    const rand = mulberry32(seed);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ff9a52');
    bg.addColorStop(1, '#b2462e');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // Shelves of jars and cups.
    for (let s = 0; s < 3; s++) {
      const y = 40 + s * 48;
      g.fillStyle = '#5a2a1a';
      g.fillRect(20, y + 30, w - 40, 5);
      for (let x = 30; x < w - 40; x += 18 + rand() * 14) {
        g.fillStyle = ['#ffe0b0', '#7a3a24', '#ffd27a', '#4a6a5a', '#ffc4d0'][Math.floor(rand() * 5)];
        const hh = 12 + rand() * 16;
        g.fillRect(x, y + 30 - hh, 10 + rand() * 6, hh);
      }
    }
    // Pendant lamps.
    for (let x = 80; x < w; x += 140) {
      g.fillStyle = '#3a1a10';
      g.fillRect(x, 0, 2, 26);
      const l = g.createRadialGradient(x, 34, 2, x, 34, 40);
      l.addColorStop(0, '#fff4d0');
      l.addColorStop(0.3, 'rgba(255,220,150,0.7)');
      l.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = l;
      g.fillRect(x - 40, 0, 80, 80);
    }
    // The counter.
    g.fillStyle = '#4a2214';
    g.fillRect(0, h - 70, w, 70);
    g.fillStyle = '#e0a070';
    g.fillRect(0, h - 74, w, 6);
  });

/** Text on a board; vertical for blade signs and lanterns. */
export function signTex(text: string, opts: { bg: string; fg: string; glow?: string; vertical?: boolean; w?: number; h?: number; font?: string; size?: number }) {
  const w = opts.w ?? (opts.vertical ? 128 : 512);
  const h = opts.h ?? (opts.vertical ? 512 : 160);
  return canvasTex(w, h, (g) => {
    g.fillStyle = opts.bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = opts.fg;
    g.globalAlpha = 0.6;
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.globalAlpha = 1;
    g.fillStyle = opts.fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (opts.glow) {
      g.shadowColor = opts.glow;
      g.shadowBlur = 18;
    }
    const font = opts.font ?? JA_SANS;
    if (opts.vertical) {
      const chars = [...text];
      const px = Math.min(w * 0.7, (h * 0.86) / chars.length);
      g.font = `700 ${px}px ${font}`;
      chars.forEach((ch, i) => g.fillText(ch, w / 2, h / 2 + (i - (chars.length - 1) / 2) * px * 1.02));
    } else {
      g.font = `700 ${(opts.size ?? 0.55) * h}px ${font}`;
      g.fillText(text, w / 2, h / 2, w * 0.9);
    }
  });
}

/** Noren curtain: indigo, a moon crest and a character, slits between panels. */
export const noren = () =>
  canvasTex(384, 192, (g, w, h) => {
    g.fillStyle = '#2b2a6a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f3e9ff';
    g.beginPath();
    g.arc(w / 2, h * 0.42, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2b2a6a';
    g.beginPath();
    g.arc(w / 2 + 14, h * 0.38, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f3e9ff';
    g.font = `700 54px ${JA_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('茶', w / 2 - 110, h * 0.5);
    g.fillText('処', w / 2 + 110, h * 0.5);
    g.fillStyle = '#ff6a8a';
    g.fillRect(0, h - 16, w, 6);
  });

export { JA_SANS, JA_SERIF };
