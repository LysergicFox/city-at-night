import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RUNGS, saveLadder, type Rung } from '../../lib/quality';
import { introActive } from '../../lib/intro';

/**
 * The adaptive quality ladder (docs/PERFORMANCE.md): measures frame rate in
 * 2-second windows and moves the rung.
 *
 *  - Slow window (< 48 fps): step down a rung.
 *  - Three fast windows in a row (≥ 57 fps): step up a rung to probe, unless a
 *    probe up from here failed before (the device's ceiling).
 *  - A probe that can't hold ~55 fps steps back down and sets the ceiling.
 *  - A step down that didn't help (fps capped by something else: a battery
 *    saver, a 30 Hz screen) is undone, and the ladder stops stepping down.
 *  - Slow on the bottom rung twice running: offer the 2D map.
 *
 * Frames right after a change (shaders compiling) and lone over-long frames
 * (tab switches, hitches) aren't counted. The settled rung and ceiling are
 * saved per graphics card for the next visit.
 */
const WINDOW = 2;
const SETTLE = 3;
const LOW = 48;
const HIGH = 57;
const FLOOR = 24;
/** A probe up must hold this, not just stay above LOW, or it's undone. */
const PROBE_OK = 55;

export interface LadderState {
  good: number;
  slowAtFloor: number;
  offered: boolean;
  held: boolean;
  ceiling: Rung;
  /** The last step down: where from, and the fps that prompted it. */
  down: { from: Rung; to: Rung; fps: number } | null;
  /** A step up being tried. */
  probe: { from: Rung; to: Rung; windows: number } | null;
}

export const ladderState = (ceiling: Rung): LadderState => ({
  good: 0,
  slowAtFloor: 0,
  offered: false,
  held: false,
  ceiling,
  down: null,
  probe: null,
});

/** One measured window → what to do. Pure apart from updating `s`. */
export function decide(s: LadderState, rung: Rung, fps: number): { to?: Rung; offer?: boolean } {
  const i = RUNGS.indexOf(rung);
  // A probe up that can't hold: back down, and don't try it again here.
  if (s.probe && s.probe.to === rung && fps < PROBE_OK) {
    s.ceiling = s.probe.from;
    const to = s.probe.from;
    s.probe = null;
    s.good = 0;
    return { to };
  }
  if (fps < LOW) {
    s.good = 0;
    // The last step down didn't help: the frame rate is capped elsewhere.
    if (s.down && s.down.to === rung && fps < s.down.fps * 1.1) {
      const to = s.down.from;
      s.down = null;
      s.held = true;
      return { to };
    }
    if (s.held) return {};
    if (i < RUNGS.length - 1) {
      const to = RUNGS[i + 1];
      s.down = { from: rung, to, fps };
      return { to };
    }
    // Bottom rung and still slow.
    if (fps < FLOOR && ++s.slowAtFloor >= 2 && !s.offered) {
      s.offered = true;
      return { offer: true };
    }
    return {};
  }

  s.slowAtFloor = 0;
  s.down = null;
  if (s.probe) {
    // A probe that holds for a few windows has succeeded.
    if (++s.probe.windows >= 3) s.probe = null;
    return {};
  }
  if (fps >= HIGH) {
    if (++s.good >= 3 && i > RUNGS.indexOf(s.ceiling)) {
      s.good = 0;
      const to = RUNGS[i - 1];
      s.probe = { from: rung, to, windows: 0 };
      return { to };
    }
  } else {
    s.good = 0;
  }
  return {};
}

export function Ladder({
  rung,
  setRung,
  pinned,
  ceiling,
  gpu,
  onSlow,
}: {
  rung: Rung;
  setRung: (r: Rung) => void;
  pinned: boolean;
  ceiling: Rung;
  gpu: string;
  onSlow: () => void;
}) {
  const state = useRef(ladderState(ceiling));
  const win = useRef({ frames: 0, time: 0, settle: SETTLE, long: 0 });

  // Any rung change (ours or not) restarts the measuring.
  useEffect(() => {
    win.current = { frames: 0, time: 0, settle: SETTLE, long: 0 };
  }, [rung]);

  useFrame((_, dt) => {
    // The intro's blur costs frames the city itself doesn't: wait until it lifts.
    if (pinned || document.hidden || introActive()) return;
    const w = win.current;
    if (w.settle > 0) {
      w.settle -= dt;
      return;
    }
    // One very long frame is a hitch (a shader compiling, a tab switch), not a
    // frame rate; several in a row are a frame rate.
    if (dt > 0.5) {
      if (++w.long < 3) return;
    } else w.long = 0;
    w.frames++;
    w.time += dt;
    if (w.time < WINDOW && w.long < 3) return;
    const fps = w.frames / w.time;
    w.frames = 0;
    w.time = 0;
    w.long = 0;

    const s = state.current;
    const { to, offer } = decide(s, rung, fps);
    if (to) setRung(to);
    if (to) saveLadder(gpu, to, s.ceiling);
    if (offer) onSlow();
  });
  return null;
}
