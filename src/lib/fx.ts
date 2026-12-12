/**
 * Cinematic rendering pass, behind a flag while it's being evaluated.
 *
 *   ?fx=1  turn it on    ?fx=0  turn it off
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

const KEY = 'city-fx';

export function detectFx(): FxState {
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
  return { on: false, comparing: false };
}
