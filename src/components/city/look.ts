/**
 * Drag to look around (docs/DESIGN.md §12a), like Street View: click-and-drag
 * on the city turns the camera, a full 360° of yaw and pitch within limits.
 * On release the view stays where it was left; the camera rig eases it back
 * to the way of travel once the camera moves again.
 *
 * Mouse and pen can look any time; plain moves and clicks stay free for the
 * scene's hotspots, and a drag never ends in a click. A finger only looks
 * while the camera waits at a stop (the stage then takes `touch-action:
 * none`); a quick vertical flick there moves to the next or previous stop.
 */

export interface Look {
  /** Offsets from the path's own view, in radians. +yaw turns left, +pitch looks up. */
  yaw: number;
  pitch: number;
  dragging: boolean;
}

/** Who may look right now. */
export type LookAllowed = 'none' | 'mouse' | 'all';

interface Options {
  el: HTMLElement;
  look: Look;
  allowed: () => LookAllowed;
  /** Radians turned per pixel dragged, by mouse or by finger. */
  rate: (touch: boolean) => number;
  /** A finger flicked up (1: on to the next stop) or down (-1: back). */
  onFlick: (dir: 1 | -1) => void;
}

/** Movement before a press counts as a drag (and its click is swallowed). */
const DRAG_PX = { mouse: 4, touch: 8 };

export function attachDragLook({ el, look, allowed, rate, onFlick }: Options): () => void {
  let id: number | null = null;
  let touch = false;
  let x0 = 0;
  let y0 = 0;
  let lastX = 0;
  let lastY = 0;
  let t0 = 0;
  let yaw0 = 0;
  let pitch0 = 0;
  /** Until when the click that ends a drag is swallowed (it can arrive a task or two after pointerup). */
  let swallowUntil = 0;

  const down = (e: PointerEvent) => {
    if (id !== null || !e.isPrimary) return;
    const who = allowed();
    touch = e.pointerType === 'touch';
    if (who === 'none' || (touch && who !== 'all')) return;
    if (!touch && e.button !== 0) return;
    // No text selection while dragging across the page.
    if (!touch) e.preventDefault();
    id = e.pointerId;
    x0 = lastX = e.clientX;
    y0 = lastY = e.clientY;
    t0 = performance.now();
    yaw0 = look.yaw;
    pitch0 = look.pitch;
    swallowUntil = 0;
  };

  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (!look.dragging) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < (touch ? DRAG_PX.touch : DRAG_PX.mouse)) return;
      look.dragging = true;
    }
    // Grab the world: it follows the pointer.
    const r = rate(touch);
    look.yaw = wrap(look.yaw + dx * r);
    look.pitch += dy * r;
  };

  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    const wasDrag = look.dragging;
    look.dragging = false;
    if (touch && wasDrag && e.type === 'pointerup') {
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      const quick = performance.now() - t0 < 350;
      if (quick && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.5) {
        // A swipe, not a look: put the view back and move on.
        look.yaw = yaw0;
        look.pitch = pitch0;
        onFlick(dy < 0 ? 1 : -1);
      }
    }
    // The click that follows this pointerup is swallowed below.
    if (wasDrag) swallowUntil = performance.now() + 250;
  };

  const click = (e: MouseEvent) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    e.stopPropagation();
    e.preventDefault();
  };

  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('click', click, true);
  return () => {
    el.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    window.removeEventListener('click', click, true);
    look.dragging = false;
  };
}

/** Into (-π, π], so easing back to 0 takes the short way round. */
export function wrap(a: number): number {
  const t = Math.PI * 2;
  return a - t * Math.round(a / t);
}
