/**
 * Cinematic rendering pass: on by default on the 3D tiers.
 *
 *   ?fx=0  turn it off    ?fx=1  turn it back on
 *
 * The choice is remembered (localStorage), so it survives client-side
 * navigation. Once a visitor has used the flag, the HUD shows an FX toggle so
 * the two looks can be compared on the same page.
 */
export interface FxState {
  /** Cinematic pass enabled. */
  on: boolean;
  /** The flag has been used, so show the comparison toggle. */
  comparing: boolean;
}

// v2: fx became the default, so choices saved while it was opt-in are dropped.
const KEY = 'city-fx-v2';

export function detectFx(): FxState {
  try {
    localStorage.removeItem('city-fx');
  } catch {}
  const q = new URLSearchParams(location.search).get('fx');
  if (q === '1' || q === '0') {
    try {
      localStorage.setItem(KEY, q);
    } catch {}
    return { on: q === '1', comparing: true };
  }
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === '1' || stored === '0') return { on: stored === '1', comparing: true };
  } catch {}
  return { on: true, comparing: false };
}
