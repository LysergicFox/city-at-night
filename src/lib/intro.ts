/**
 * The cinematic intro on the home page (src/components/Intro.astro): shown on
 * the first page of a visit when that page is `/` and the device gets the 3D
 * city, once per browser session. While it's up, <html data-intro> is set:
 * the camera holds a slow orbit behind the blur and the quality ladder waits.
 *
 *   ?intro=1  show it even if it was seen this session
 *   ?intro=0  skip it (tools/perf.mjs)
 */

/** sessionStorage key: set once the visitor has entered. */
export const INTRO_KEY = 'city-intro';
/** Fired by the 3D scene once its first frames are on screen. */
export const READY_EVENT = 'city:ready';

declare global {
  interface Window {
    /** The 3D city has drawn its first frames. */
    __cityReady?: boolean;
  }
}

/** The intro is covering the city. */
export function introActive(): boolean {
  return !!document.documentElement.dataset.intro;
}
