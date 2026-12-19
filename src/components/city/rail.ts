import type { RailDef } from './paths';

/**
 * A scroll rail (docs/DESIGN.md §12a): turns the page's scroll position into
 * progress along a camera path that stops at stations.
 *
 * - Each page section in the rail is pinned to a point on the path: when its
 *   top reaches the scroll padding line, the camera is there.
 * - Each stop holds the camera over a stretch of scroll: from the stop's own
 *   offset until one screenful before the next stop. Text longer than the
 *   screen scrolls past while the camera waits; it travels only over the
 *   last screenful.
 * - Scrolling itself stays native (wheel, trackpad, touch, keys, scrollbar).
 *   A scroll that arrives at a stop is caught there until the input goes
 *   quiet, so flings and trackpad momentum don't glide past; a scroll that
 *   comes to rest between stops finishes the trip in the way it was going.
 *   (CSS scroll snapping can't do this: Chrome won't wheel out of a snap area
 *   taller than the screen.)
 */

/** Part of the viewport kept above a stop's section (scroll-padding-top). */
const PAD = 0.22;
/**
 * Phones (the panel's own breakpoint in global.css): the text panel spans the
 * screen, so a window is opened in it above each section that starts a stop
 * (a transparent gap, clipped out of the panel so touches reach the city),
 * and stops sit with the section's top low on the screen, under that window.
 * A stopgap until content at stops becomes in-world signs and cards (§12a).
 */
const PHONE_PX = 700;
const PHONE_PAD = 0.62;
const PHONE_GAP = 0.6;
/** A caught scroll is held at least this long, and until input is quiet for QUIET_MS. */
const HOLD_MS = 320;
const QUIET_MS = 180;
/** Scroll at rest this long between stops: finish the trip. */
const SETTLE_MS = 160;
/** Scrolling within this long of the visitor's wheel, touch or keys is theirs (flings run on after a touch ends). */
const USER_MS = 1200;
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Spacebar']);

export class ScrollRail {
  /** Scroll offset of each stop, and where its hold ends (the last offset the camera still waits there). */
  stopY: number[] = [];
  holdEnd: number[] = [];
  /** Layout may have changed: measure again. */
  dirty = true;
  /** Stops have room of their own (otherwise plain section-pinned scroll, no stops). */
  ok = false;
  private anchors: { y: number; t: number }[] = [{ y: 0, t: 0 }, { y: 1, t: 1 }];
  /** The panel clip last set, to skip rewriting it when nothing moved. */
  private clip = '';

  constructor(readonly def: RailDef) {}

  /** Read the page's layout. Cheap enough to call often. */
  measure(): void {
    this.dirty = false;
    const html = document.documentElement;
    const vh = window.innerHeight;
    const phone = window.innerWidth <= PHONE_PX;
    const pad = Math.round(vh * (phone ? PHONE_PAD : PAD));
    this.windows(phone, vh);
    // Deep links and in-page anchors land on the same line the stops use.
    if (html.style.scrollPaddingTop !== `${pad}px`) html.style.scrollPaddingTop = `${pad}px`;
    const docMax = Math.max(0, html.scrollHeight - vh);
    const tops = this.def.sections.map((s) => {
      const el = document.querySelector<HTMLElement>(s.sel);
      return el ? el.getBoundingClientRect().top + window.scrollY : null;
    });
    if (docMax > 0 && tops.every((v) => v !== null)) {
      let last = 0;
      this.anchors = this.def.sections.map((s, i) => {
        last = i === 0 ? 0 : Math.max(last, Math.min(docMax, (tops[i] as number) - pad));
        return { y: last, t: s.t };
      });
      this.anchors.push({ y: docMax, t: 1 });
    } else {
      this.anchors = [
        { y: 0, t: 0 },
        { y: Math.max(1, docMax), t: 1 },
      ];
    }
    this.stopY = this.def.stops.map((t) => Math.round(this.yOf(t)));
    // Every stop needs some scroll of its own.
    this.ok = docMax > 0 && this.stopY.every((y, i) => i === 0 || y - this.stopY[i - 1] >= 24);
    const travelMax = Math.max(1, vh - pad);
    this.holdEnd = this.stopY.map((y, i) => {
      const next = this.stopY[i + 1];
      return next === undefined ? y : next - Math.min(next - y, travelMax);
    });
  }

  /** Page offsets on this route stop being the rail's. */
  detach(): void {
    document.documentElement.style.scrollPaddingTop = '';
    this.windows(false, 0);
  }

  /** On phones, the windows in the text panel above each section that starts a stop (see PHONE_PX). */
  private windows(phone: boolean, vh: number): void {
    const panel = document.querySelector<HTMLElement>('main.panel');
    if (!phone || !panel) {
      document.querySelectorAll('.rail-gap').forEach((g) => g.remove());
      if (panel && this.clip) panel.style.clipPath = '';
      this.clip = '';
      return;
    }
    const height = `${Math.round(vh * PHONE_GAP)}px`;
    this.def.sections.forEach((s, i) => {
      const el = i > 0 ? document.querySelector<HTMLElement>(s.sel) : null;
      if (!el || el.parentElement !== panel) return;
      let gap = el.previousElementSibling as HTMLElement | null;
      if (!gap?.classList.contains('rail-gap')) {
        gap = document.createElement('div');
        gap.className = 'rail-gap';
        gap.setAttribute('aria-hidden', 'true');
        el.before(gap);
      }
      if (gap.style.height !== height) gap.style.height = height;
    });
    // Cut the windows out of the panel (an even-odd path: the panel, minus each gap).
    const w = panel.offsetWidth;
    const top = panel.clientTop;
    let d = `M0 0H${w}V${panel.offsetHeight}H0Z`;
    panel.querySelectorAll<HTMLElement>(':scope > .rail-gap').forEach((g) => {
      d += `M0 ${g.offsetTop + top}H${w}V${g.offsetTop + top + g.offsetHeight}H0Z`;
    });
    const clip = `path(evenodd, "${d}")`;
    if (clip !== this.clip) panel.style.clipPath = this.clip = clip;
  }

  /** Path progress for a scroll offset: held at a stop, then travel over the last screenful. */
  target(y: number): number {
    const stops = this.def.stops;
    if (!this.ok) return this.rawT(y);
    for (let k = 0; k < stops.length - 1; k++) {
      if (y >= this.stopY[k + 1]) continue;
      if (y <= this.holdEnd[k]) return stops[k];
      const travel = this.stopY[k + 1] - this.holdEnd[k];
      return stops[k] + ((y - this.holdEnd[k]) / travel) * (stops[k + 1] - stops[k]);
    }
    return stops[stops.length - 1];
  }

  /** The stop the camera waits at for this scroll offset, or -1 between stops. */
  stopAt(y: number): number {
    if (!this.ok) return -1;
    return this.stopY.findIndex((s, k) => y >= s - 1 && y <= this.holdEnd[k] + 1);
  }

  /**
   * Where a scroll from `from` to `to` first arrives at a stop, or null.
   * Going down that's a stop's own offset; going up, the end of its hold.
   */
  arrival(from: number, to: number): number | null {
    if (!this.ok || from === to) return null;
    if (to > from) return this.stopY.find((s) => from < s && s <= to) ?? null;
    return [...this.holdEnd].reverse().find((h) => from > h && h >= to) ?? null;
  }

  /** The next place the camera waits, on from y (dir 1) or back (dir -1), or null. */
  next(y: number, dir: 1 | -1): number | null {
    if (!this.ok) return null;
    if (dir > 0) return this.stopY.find((s) => s > y + 2) ?? null;
    return [...this.holdEnd].reverse().find((h) => h < y - 2) ?? null;
  }

  /** Between stops, the place to finish the trip: the way the scroll went, else the nearer. */
  settle(y: number, dir: number): number | null {
    if (!this.ok || this.stopAt(y) >= 0) return null;
    const k = this.stopY.findIndex((_, i) => y > this.holdEnd[i] && y < (this.stopY[i + 1] ?? Infinity));
    if (k < 0 || k + 1 >= this.stopY.length) return null;
    const back = this.holdEnd[k];
    const on = this.stopY[k + 1];
    if (dir > 0) return on;
    if (dir < 0) return back;
    return y - back < on - y ? back : on;
  }

  /** Scroll offset ↔ progress by the pinned sections alone (no stops). */
  private rawT(y: number): number {
    const a = this.anchors;
    for (let i = a.length - 2; i >= 0; i--) {
      if (y >= a[i].y) {
        const f = Math.min(1, (y - a[i].y) / Math.max(1, a[i + 1].y - a[i].y));
        return a[i].t + f * (a[i + 1].t - a[i].t);
      }
    }
    return 0;
  }

  private yOf(t: number): number {
    const a = this.anchors;
    for (let i = 0; i < a.length - 1; i++) {
      if (t <= a[i + 1].t) {
        const f = (t - a[i].t) / (a[i + 1].t - a[i].t || 1);
        return a[i].y + Math.max(0, Math.min(1, f)) * (a[i + 1].y - a[i].y);
      }
    }
    return a[a.length - 1].y;
  }
}

/**
 * Catch and hold the page's scroll at the rail's stops (see above). Returns
 * a function that stops it.
 */
export function attachStops(rail: ScrollRail, onScroll?: () => void): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastY = window.scrollY;
  let dir = 0;
  let held: number | null = null;
  let holdSince = 0;
  let inputAt = 0;
  // Our own scrolls (catching, finishing a trip) aren't the visitor's.
  let ours = false;
  let settleTimer = 0;
  let releaseTimer = 0;
  // Only scrolls the visitor is driving are caught: not jumps to an anchor,
  // Home/End, or a scroll the page asks for.
  let userAt = -Infinity;
  const user = () => (userAt = performance.now());
  const key = (e: KeyboardEvent) => {
    if (SCROLL_KEYS.has(e.key)) user();
    else if (e.key === 'Home' || e.key === 'End') userAt = -Infinity;
  };

  const scrollTo = (top: number, smooth: boolean) => {
    ours = !smooth && Math.abs(window.scrollY - top) > 0.5;
    window.scrollTo({ top, behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
  };

  // Held: input that would scroll on is swallowed until it goes quiet.
  const block = (e: Event) => {
    inputAt = performance.now();
    if (held !== null && e.cancelable) e.preventDefault();
  };
  const hold = (y: number) => {
    if (held === null) {
      // Non-passive only while holding, so ordinary scrolling stays on the fast path.
      window.addEventListener('wheel', block, { passive: false });
      window.addEventListener('touchmove', block, { passive: false });
    }
    held = y;
    holdSince = inputAt = performance.now();
    scrollTo(y, false);
    clearTimeout(releaseTimer);
    releaseTimer = window.setTimeout(release, HOLD_MS);
  };
  const release = () => {
    const now = performance.now();
    const wait = Math.max(holdSince + HOLD_MS - now, inputAt + QUIET_MS - now);
    if (wait > 0) {
      releaseTimer = window.setTimeout(release, wait);
      return;
    }
    held = null;
    window.removeEventListener('wheel', block);
    window.removeEventListener('touchmove', block);
  };

  const settle = () => {
    const y = window.scrollY;
    const to = rail.settle(y, dir);
    if (to !== null && Math.abs(to - y) > 1) scrollTo(to, true);
  };

  const scroll = () => {
    onScroll?.();
    if (rail.dirty) rail.measure();
    const y = window.scrollY;
    if (ours) {
      ours = false;
      lastY = y;
      return;
    }
    if (held !== null) {
      // Momentum the wheel block can't stop (a touch fling, a scrollbar drag).
      if (y !== held) scrollTo(held, false);
      lastY = held;
      return;
    }
    if (y !== lastY) dir = Math.sign(y - lastY);
    const from = lastY;
    lastY = y;
    if (performance.now() - userAt > USER_MS) return;
    const at = rail.arrival(from, y);
    if (at !== null) {
      hold(at);
      return;
    }
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, SETTLE_MS);
  };

  window.addEventListener('scroll', scroll, { passive: true });
  window.addEventListener('wheel', user, { passive: true });
  window.addEventListener('touchmove', user, { passive: true });
  window.addEventListener('touchend', user, { passive: true });
  window.addEventListener('keydown', key);
  return () => {
    window.removeEventListener('scroll', scroll);
    window.removeEventListener('wheel', user);
    window.removeEventListener('touchmove', user);
    window.removeEventListener('touchend', user);
    window.removeEventListener('keydown', key);
    window.removeEventListener('wheel', block);
    window.removeEventListener('touchmove', block);
    clearTimeout(settleTimer);
    clearTimeout(releaseTimer);
  };
}
