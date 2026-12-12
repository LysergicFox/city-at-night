/**
 * Picks a rendering tier for this device (docs/DESIGN.md §8).
 *  - 'high'   desktop / strong GPU: everything
 *  - 'medium' capable phones/tablets: 3D with reduced effects
 *  - 'low'    no WebGL, reduced motion, save-data, weak hardware: 2D map + HTML
 *
 * A visitor can override with ?quality=high|medium|low (persisted in localStorage).
 */
export type QualityTier = 'high' | 'medium' | 'low';

const KEY = 'city-quality';

export function detectQuality(): QualityTier {
  const forced = readOverride();
  if (forced) return forced;

  if (!hasWebGL2()) return 'low';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'low';

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return 'low';
  if (nav.connection?.effectiveType && /(^|-)2g$/.test(nav.connection.effectiveType)) return 'low';

  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  if (cores <= 2 || memory <= 2) return 'low';

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse || cores <= 4 || memory <= 4) return 'medium';
  return 'high';
}

function readOverride(): QualityTier | null {
  const isTier = (v: unknown): v is QualityTier => v === 'high' || v === 'medium' || v === 'low';
  const fromQuery = new URLSearchParams(location.search).get('quality');
  if (isTier(fromQuery)) {
    try {
      localStorage.setItem(KEY, fromQuery);
    } catch {}
    return fromQuery;
  }
  try {
    const stored = localStorage.getItem(KEY);
    if (isTier(stored)) return stored;
  } catch {}
  return null;
}

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}
