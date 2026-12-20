import * as THREE from 'three';

/** Shared procedural textures and helpers for the 3D city. */

export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Warm lamplight, peach, paper and a little pink and lilac: cosy windows (docs/DESIGN.md §12a). */
const WINDOW_TONES = [
  [255, 207, 138],
  [255, 176, 112],
  [255, 217, 168],
  [255, 158, 196],
  [201, 168, 255],
];

/** A grid of randomly lit windows, tiled across a facade. */
export function windowTexture(seed: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const rand = mulberry32(seed);
  for (let y = 2; y < c.height - 2; y += 4) {
    for (let x = 2; x < c.width - 2; x += 4) {
      if (rand() < 0.35) {
        const v = 0.55 + rand() * 0.45;
        const [r, gr, b] = WINDOW_TONES[Math.floor(rand() * WINDOW_TONES.length)];
        g.fillStyle = `rgb(${Math.floor(r * v)},${Math.floor(gr * v)},${Math.floor(b * v)})`;
        g.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** System font stacks that include Japanese glyphs (no font files to ship). */
export const JA_SANS = '"Hiragino Sans","Yu Gothic UI","Yu Gothic","Meiryo","Noto Sans JP",sans-serif';
export const JA_SERIF = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","MS Mincho",serif';

export interface TextLine {
  text: string;
  /** Font size as a fraction of the canvas height. */
  size: number;
  color: string;
  font?: string;
  weight?: string;
}

/**
 * Draw centred lines of text onto a canvas texture. `vertical` stacks each
 * line's characters top-to-bottom (tategaki), for hanging menu plaques.
 */
export function textTexture(
  lines: TextLine[],
  opts: { width: number; height: number; bg?: string; vertical?: boolean; glow?: string },
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = opts.width;
  c.height = opts.height;
  const g = c.getContext('2d')!;
  if (opts.bg) {
    g.fillStyle = opts.bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (opts.glow) {
    g.shadowColor = opts.glow;
    g.shadowBlur = c.height * 0.04;
  }

  if (opts.vertical) {
    // Each line is a column, right to left, as in Japanese vertical writing.
    const colW = c.width / lines.length;
    lines.forEach((line, col) => {
      const px = line.size * c.height;
      g.font = `${line.weight ?? '600'} ${px}px ${line.font ?? JA_SERIF}`;
      g.fillStyle = line.color;
      const chars = [...line.text];
      const total = chars.length * px * 1.05;
      const x = c.width - colW * (col + 0.5);
      chars.forEach((ch, i) => g.fillText(ch, x, (c.height - total) / 2 + px * 1.05 * (i + 0.5)));
    });
  } else {
    const heights = lines.map((l) => l.size * c.height * 1.2);
    const total = heights.reduce((a, b) => a + b, 0);
    let y = (c.height - total) / 2;
    lines.forEach((line, i) => {
      g.font = `${line.weight ?? '600'} ${line.size * c.height}px ${line.font ?? JA_SANS}`;
      g.fillStyle = line.color;
      g.fillText(line.text, c.width / 2, y + heights[i] / 2, c.width * 0.94);
      y += heights[i];
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
