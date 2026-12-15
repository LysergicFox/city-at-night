/**
 * The site's sound (docs/DESIGN.md §12): one Web Audio context, muted until
 * the visitor turns it on with the speaker button in the HUD.
 *
 * Everything audible is synthesised in the browser (ambience.ts, music.ts,
 * sfx.ts); nothing is downloaded. This module is small and loads on every
 * page with the HUD; the synths load with the 3D scene.
 *
 * Buses: ambience, music and effects each have a gain, mixed into a gentle
 * compressor so stacked sounds never clip.
 */

type Sub = (on: boolean) => void;

const KEY = 'city-sound';
/** The volume slider's setting, 0–1, kept across visits. */
const VOLUME_KEY = 'city-volume';
const DEFAULT_VOLUME = 0.8;

export interface Noise {
  white: AudioBuffer;
  pink: AudioBuffer;
  brown: AudioBuffer;
}

class SoundEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  amb!: GainNode;
  music!: GainNode;
  sfx!: GainNode;
  noise!: Noise;
  private on = false;
  private subs = new Set<Sub>();
  private ready: ((ctx: AudioContext) => void)[] = [];
  private suspendTimer = 0;
  private armed = false;
  private vol = readVolume();

  /** The volume slider's position, 0–1. */
  get volume() {
    return this.vol;
  }

  /** Sets the volume (0–1); heard straight away if sound is on. */
  setVolume(v: number) {
    this.vol = Math.min(1, Math.max(0, v));
    try {
      localStorage.setItem(VOLUME_KEY, String(this.vol));
    } catch {}
    if (this.on && this.ctx) this.master.gain.setTargetAtTime(this.gainFor(), this.ctx.currentTime, 0.05);
  }

  /**
   * Squared, so the slider feels even to the ear (loudness isn't linear in gain).
   * The default, 0.8, is the level the mix was balanced at; the top of the
   * slider gives about 4 dB more, which the compressor keeps from clipping.
   */
  private gainFor() {
    const v = this.vol / DEFAULT_VOLUME;
    return v * v;
  }

  /** The visitor wants sound (it may still be waiting for a gesture to start). */
  get enabled() {
    return this.on;
  }

  /** Sound is actually playing. */
  get running() {
    return this.on && this.ctx?.state === 'running';
  }

  subscribe(fn: Sub): () => void {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  /** Call from a click or key handler: browsers only start audio from a gesture. */
  setEnabled(on: boolean) {
    this.on = on;
    try {
      sessionStorage.setItem(KEY, on ? '1' : '0');
    } catch {}
    if (on) {
      this.boot();
      const ctx = this.ctx!;
      clearTimeout(this.suspendTimer);
      void ctx.resume();
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(this.gainFor(), ctx.currentTime, 0.25);
    } else if (this.ctx) {
      const ctx = this.ctx;
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      // Fade, then stop the clock: a suspended context costs nothing.
      clearTimeout(this.suspendTimer);
      this.suspendTimer = window.setTimeout(() => !this.on && void ctx.suspend(), 500);
    }
    this.subs.forEach((f) => f(on));
  }

  toggle() {
    // After a reload the button shows "on" while sound waits for a gesture: a
    // click on it then means "start", not "turn off".
    if (this.on && !this.running) this.setEnabled(true);
    else this.setEnabled(!this.on);
  }

  /**
   * Within one visit, a reload keeps the visitor's choice: sound comes back on
   * with their next click or key press (never by itself).
   */
  restore() {
    let saved = false;
    try {
      saved = sessionStorage.getItem(KEY) === '1';
    } catch {}
    if (!saved || this.on || this.armed) return;
    this.armed = true;
    this.on = true;
    this.subs.forEach((f) => f(true));
    const start = (e: Event) => {
      // The speaker button and the intro's buttons handle their own clicks.
      if ((e.target as Element | null)?.closest?.('.sound-toggle, .intro')) return;
      off();
      if (this.on) this.setEnabled(true);
    };
    const off = () => {
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('keydown', start, true);
      this.armed = false;
    };
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('keydown', start, true);
  }

  /** Runs once the context exists: now, or on the first time sound is turned on. */
  whenReady(cb: (ctx: AudioContext) => void) {
    if (this.ctx) cb(this.ctx);
    else this.ready.push(cb);
  }

  /** Positional source: connect into the returned panner, placed in world units. */
  panner(x: number, y: number, z: number, opts: { ref?: number; rolloff?: number; max?: number; bus?: GainNode } = {}) {
    const ctx = this.ctx!;
    const p = ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = opts.ref ?? 1.2;
    p.rolloffFactor = opts.rolloff ?? 1.4;
    p.maxDistance = opts.max ?? 200;
    setPos(p, x, y, z);
    p.connect(opts.bus ?? this.sfx);
    return p;
  }

  /** Moves the ears to the camera (called every frame by the scene). */
  setListener(px: number, py: number, pz: number, fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) {
    const l = this.ctx?.listener;
    if (!l) return;
    if (l.positionX) {
      // Glide rather than jump: a step in position each frame is a step in every
      // panner's gain, which clicks on nearby sources like the radio.
      const t = this.ctx!.currentTime;
      const go = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, GLIDE);
      go(l.positionX, px);
      go(l.positionY, py);
      go(l.positionZ, pz);
      go(l.forwardX, fx);
      go(l.forwardY, fy);
      go(l.forwardZ, fz);
      go(l.upX, ux);
      go(l.upY, uy);
      go(l.upZ, uz);
    } else {
      // Firefox before the AudioParam listener.
      l.setPosition(px, py, pz);
      l.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  private boot() {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx({ latencyHint: 'playback' });
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp);
    const bus = (v: number) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(this.master);
      return g;
    };
    this.amb = bus(0.9);
    this.music = bus(1);
    this.sfx = bus(0.8);
    this.noise = makeNoise(ctx);

    // A hidden tab goes quiet; it comes back when the visitor returns.
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else if (this.on) void this.ctx.resume();
    });

    this.ready.splice(0).forEach((cb) => cb(ctx));
  }
}

function readVolume() {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '');
    if (v >= 0 && v <= 1) return v;
  } catch {}
  return DEFAULT_VOLUME;
}

/** Seconds (time constant) for positions to glide to where they're set. */
const GLIDE = 0.03;

/** Places a panner; `glide` for one that moves every frame (a car), so it doesn't click. */
export function setPos(p: PannerNode, x: number, y: number, z: number, glide = false) {
  if (p.positionX && glide) {
    const t = p.context.currentTime;
    p.positionX.setTargetAtTime(x, t, GLIDE);
    p.positionY.setTargetAtTime(y, t, GLIDE);
    p.positionZ.setTargetAtTime(z, t, GLIDE);
  } else if (p.positionX) {
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
  } else {
    p.setPosition(x, y, z);
  }
}

/** Four-second loops of white, pink and brown noise. */
function makeNoise(ctx: AudioContext): Noise {
  const len = ctx.sampleRate * 4;
  const make = (fill: (d: Float32Array) => void) => {
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) fill(b.getChannelData(c));
    return b;
  };
  return {
    white: make((d) => {
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }),
    pink: make((d) => {
      // Paul Kellet's filter.
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }),
    brown: make((d) => {
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
    }),
  };
}

/** The one engine, shared by the HUD and the 3D scene. */
export const sound = new SoundEngine();

// Dev only: lets the console reach the live engine (levels, state).
if (import.meta.env.DEV) (window as unknown as { __sound: SoundEngine }).__sound = sound;
