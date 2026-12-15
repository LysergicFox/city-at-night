/**
 * How much of the city a device gets (docs/PERFORMANCE.md, docs/DESIGN.md §8).
 *
 *  - 'low' (2D map + HTML): no WebGL2, reduced motion, save-data, 2G, very weak
 *    hardware, or the visitor chose the 2D map.
 *  - '3d': the live city, on a rung of the quality ladder below. The rung starts
 *    from the graphics card's name and the device's last result, then the scene
 *    steps it up or down from measured frame times (components/city/Ladder.tsx).
 *
 * Overrides (remembered in localStorage until cleared):
 *   ?quality=ultra|high|medium|laptop|lean|minimal  pin a rung (no adapting)
 *   ?quality=low                                     the 2D map
 *   ?quality=auto                                    clear the pin
 */
export type Mode = '3d' | 'low';

/** Best first. */
export const RUNGS = ['ultra', 'high', 'medium', 'laptop', 'lean', 'minimal'] as const;
export type Rung = (typeof RUNGS)[number];

export interface RungSettings {
  /** Highest device pixel ratio rendered. */
  dpr: number;
  /** MSAA samples in the effect composer (0 = off). */
  msaa: number;
  /** Ambient occlusion. */
  ao: boolean;
  /** Depth of field at street level. */
  dof: boolean;
  /** Chromatic aberration. */
  ca: boolean;
  /** Wet-ground mirror: everything, only what glows, or none (fake streaks). */
  reflection: 'full' | 'neon' | 'off';
  /** Reflection render target size (px). */
  reflectionRes: number;
  rain: boolean;
  /** Background buildings and street dressing: all, or about half. */
  density: 'full' | 'half';
  /** Real point lights in the light budget (components/city/lights.tsx). */
  lights: number;
  /** Scales the building kit's near/far and clutter cull distances. */
  lod: number;
}

export const SETTINGS: Record<Rung, RungSettings> = {
  ultra: { dpr: 2, msaa: 4, ao: true, dof: true, ca: true, reflection: 'full', reflectionRes: 512, rain: true, density: 'full', lights: 12, lod: 1.4 },
  high: { dpr: 1.5, msaa: 4, ao: false, dof: true, ca: true, reflection: 'neon', reflectionRes: 512, rain: true, density: 'full', lights: 10, lod: 1.2 },
  medium: { dpr: 1.25, msaa: 0, ao: false, dof: false, ca: false, reflection: 'neon', reflectionRes: 384, rain: true, density: 'full', lights: 8, lod: 1 },
  laptop: { dpr: 1, msaa: 0, ao: false, dof: false, ca: false, reflection: 'neon', reflectionRes: 256, rain: true, density: 'full', lights: 7, lod: 0.85 },
  lean: { dpr: 1, msaa: 0, ao: false, dof: false, ca: false, reflection: 'off', reflectionRes: 256, rain: false, density: 'full', lights: 7, lod: 0.75 },
  minimal: { dpr: 1, msaa: 0, ao: false, dof: false, ca: false, reflection: 'off', reflectionRes: 256, rain: false, density: 'half', lights: 5, lod: 0.6 },
};

export const isRung = (v: unknown): v is Rung => typeof v === 'string' && (RUNGS as readonly string[]).includes(v);

export interface Quality {
  mode: Mode;
  /** Where the ladder starts. */
  start: Rung;
  /** Set when the visitor pinned a rung: the ladder doesn't move. */
  pinned: Rung | null;
  /** Never step up past this rung on this device (a probe up failed before). */
  ceiling: Rung;
  /** The graphics card's name, as WebGL reports it ('' if hidden). */
  gpu: string;
}

const PIN_KEY = 'city-quality-v2';
const LADDER_KEY = 'city-ladder';

export function detectQuality(): Quality {
  const pin = readPin();
  const probe = probeWebGL();
  const base = { start: 'laptop' as Rung, pinned: null, ceiling: 'ultra' as Rung, gpu: probe.gpu };
  if (pin === 'low') return { ...base, mode: 'low' };
  if (isRung(pin)) return probe.ok ? { ...base, mode: '3d', start: pin, pinned: pin } : { ...base, mode: 'low' };

  if (!probe.ok) return { ...base, mode: 'low' };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return { ...base, mode: 'low' };

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return { ...base, mode: 'low' };
  if (nav.connection?.effectiveType && /(^|-)2g$/.test(nav.connection.effectiveType)) return { ...base, mode: 'low' };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  if (cores <= 2 || memory <= 2) return { ...base, mode: 'low' };

  const remembered = readLadder(probe.gpu);
  if (remembered) return { ...base, mode: '3d', start: remembered.rung, ceiling: remembered.ceiling };
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  return { ...base, mode: '3d', start: startRung(probe.gpu, coarse, cores) };
}

/**
 * A first guess from the graphics card's name. Only a starting point: the
 * ladder corrects it within a few seconds either way.
 */
export function startRung(gpu: string, coarse: boolean, cores: number): Rung {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|basic render|software/.test(g)) return 'minimal';
  if (coarse) return 'laptop';
  // Integrated graphics. "AMD Radeon(TM) Graphics" / "Radeon Vega" are APUs;
  // discrete Radeons carry a model (RX 7800, Pro W6800).
  if (/intel|iris|uhd graphics|hd graphics|radeon\(tm\) graphics|radeon graphics|vega|adreno|mali|powervr|apple gpu/.test(g) && !/arc a\d|arc\(tm\) a\d/.test(g)) {
    return 'laptop';
  }
  if (/apple m\d (pro|max|ultra)/.test(g)) return 'high';
  if (/apple/.test(g)) return 'medium';
  if (/nvidia|geforce|quadro|rtx|radeon.*(rx|pro)|arc/.test(g)) return 'ultra';
  return cores <= 4 ? 'laptop' : 'high';
}

/* ------------------------------------------------------------- memory */

interface LadderMemory {
  gpu: string;
  rung: Rung;
  ceiling: Rung;
}

function readLadder(gpu: string): { rung: Rung; ceiling: Rung } | null {
  try {
    const m = JSON.parse(localStorage.getItem(LADDER_KEY) ?? 'null') as LadderMemory | null;
    if (m && m.gpu === gpu && isRung(m.rung) && isRung(m.ceiling)) return { rung: m.rung, ceiling: m.ceiling };
  } catch {}
  return null;
}

/** Remember where the ladder settled on this device (keyed by graphics card). */
export function saveLadder(gpu: string, rung: Rung, ceiling: Rung) {
  try {
    localStorage.setItem(LADDER_KEY, JSON.stringify({ gpu, rung, ceiling } satisfies LadderMemory));
  } catch {}
}

/** What the detail picker (Hud.astro) can choose: let the site decide, a rung, or the 2D map. */
export type DetailChoice = 'auto' | Rung | 'low';
/** The picker asks for a detail level; CityStage applies it. */
export const DETAIL_EVENT = 'city:detail';
/** The scene's current rung changed (or the city switched mode); the picker re-reads it. */
export const RUNG_EVENT = 'city:rung';

declare global {
  interface Window {
    /** The rung the 3D city is drawing at now, for the detail picker. */
    __cityRung?: Rung;
  }
}

/** The visitor's pinned choice, or 'auto'. */
export function detailChoice(): DetailChoice {
  try {
    const v = localStorage.getItem(PIN_KEY);
    if (v === 'low' || isRung(v)) return v;
  } catch {}
  return 'auto';
}

/**
 * Pin a detail level (remembered on this device), or 'auto' to clear the pin.
 * Drops any ?quality= from the address so a reload keeps the choice.
 */
export function pinDetail(choice: DetailChoice) {
  try {
    if (choice === 'auto') localStorage.removeItem(PIN_KEY);
    else localStorage.setItem(PIN_KEY, choice);
  } catch {}
  const u = new URL(location.href);
  if (u.searchParams.has('quality')) {
    u.searchParams.delete('quality');
    history.replaceState(history.state, '', u);
  }
}

/** The visitor chose the 2D map (from the slow-device offer). */
export function chooseMap() {
  try {
    localStorage.setItem(PIN_KEY, 'low');
  } catch {}
}

/* ------------------------------------------------------------- overrides */

function readPin(): Rung | 'low' | null {
  const valid = (v: unknown): v is Rung | 'low' => v === 'low' || isRung(v);
  const q = new URLSearchParams(location.search).get('quality');
  try {
    localStorage.removeItem('city-quality'); // v1 tiers (high/medium/low)
    if (q === 'auto') localStorage.removeItem(PIN_KEY);
    else if (valid(q)) localStorage.setItem(PIN_KEY, q);
  } catch {}
  if (valid(q)) return q;
  if (q === 'auto') return null;
  try {
    const stored = localStorage.getItem(PIN_KEY);
    if (valid(stored)) return stored;
  } catch {}
  return null;
}

/** `?stats` shows the stats overlay; remembered until `?stats=0`. */
export function statsWanted(): boolean {
  const q = new URLSearchParams(location.search).get('stats');
  try {
    if (q === '0') localStorage.removeItem('city-stats');
    else if (q !== null) localStorage.setItem('city-stats', '1');
    return localStorage.getItem('city-stats') === '1';
  } catch {
    return q !== null && q !== '0';
  }
}

/* ------------------------------------------------------------- webgl */

function probeWebGL(): { ok: boolean; gpu: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return { ok: false, gpu: '' };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true, gpu };
  } catch {
    return { ok: false, gpu: '' };
  }
}
