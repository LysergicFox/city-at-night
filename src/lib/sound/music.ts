import type { Noise } from './engine';

/**
 * Generative music, synthesised live: three stations for the izakaya radio
 * (夜行FM) and a jazz record for the loft's turntable. Each is a 16-step
 * pattern over a chord loop, with a little seeded variation every bar so it
 * doesn't sound like a four-second loop.
 *
 * All names are invented.
 */

export interface Station {
  freq: string;
  name: string;
  /** Short label for the radio's dot-matrix screen. */
  label: string;
  song: Song;
}

interface Song {
  bpm: number;
  /** 0 = straight 16ths, 0.33 = triplet swing. */
  swing: number;
  /** Steps per loop (16 per bar). */
  length: number;
  /** Final filter over the whole song, Hz. */
  tone: number;
  play(step: number, t: number, v: Voices): void;
}

const m2f = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** Deterministic random per (bar, salt): the same bar varies the same way. */
function rng(bar: number, salt: number) {
  let s = (bar * 9301 + salt * 49297 + 233280) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------- instruments */

export class Voices {
  constructor(
    readonly ctx: AudioContext,
    readonly out: AudioNode,
    readonly noise: Noise,
    /** Seconds per 16th step. */
    readonly step: number,
    /** The lowest frequency the output can play (a small speaker's low cut), 0 for full range. */
    readonly lo = 0,
  ) {}

  // Attacks are linear: an exponential ramp up from near-silence stays quiet
  // for most of its time and then jumps, which is a click on every note.
  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private osc(type: OscillatorType, f: number, t: number, stop: number) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.start(t);
    o.stop(stop);
    return o;
  }

  /** Electric piano: two-operator FM with a bell-like attack. */
  ep(t: number, notes: number[], dur: number, vel = 0.5) {
    for (const n of notes) {
      const f = m2f(n);
      const end = t + dur + 0.6;
      const car = this.osc('sine', f, t, end);
      const mod = this.osc('sine', f, t, end);
      const idx = this.ctx.createGain();
      idx.gain.setValueAtTime(f * 1.8, t);
      idx.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.5);
      mod.connect(idx).connect(car.frequency);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((vel * 0.16) / Math.sqrt(notes.length), t + 0.006);
      g.gain.exponentialRampToValueAtTime((vel * 0.07) / Math.sqrt(notes.length), t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      car.connect(g).connect(this.out);
    }
  }

  /** Round bass: sine plus a filtered triangle for the pluck. */
  bass(t: number, n: number, dur: number, vel = 0.6) {
    const f = m2f(n);
    const end = t + dur + 0.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(vel * 0.16, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 8, t);
    lp.frequency.exponentialRampToValueAtTime(f * 2, t + 0.15);
    this.osc('sine', f, t, end).connect(g);
    this.osc('triangle', f, t, end).connect(lp).connect(g);
    g.connect(this.out);
  }

  /** Plucked string (koto-ish): bright attack, quick decay. */
  pluck(t: number, n: number, vel = 0.5) {
    const f = m2f(n);
    const end = t + 1.6;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(f * 10, t);
    lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.4);
    const g = this.ctx.createGain();
    this.env(g, t, vel * 0.12, 0.003, 1.5);
    this.osc('sawtooth', f, t, end).connect(lp);
    lp.connect(g).connect(this.out);
  }

  /** Soft pad: detuned saws, slow swell. */
  pad(t: number, notes: number[], dur: number, vel = 0.4) {
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.05, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    for (const n of notes) {
      for (const d of [-7, 7]) {
        const o = this.osc('sawtooth', m2f(n), t, t + dur + 0.9);
        o.detune.value = d;
        o.connect(lp);
      }
    }
    lp.connect(g).connect(this.out);
  }

  /** Square lead through a closing filter (arps). */
  lead(t: number, n: number, dur: number, vel = 0.4) {
    const f = m2f(n);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 4;
    lp.frequency.setValueAtTime(f * 6, t);
    lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + dur);
    const g = this.ctx.createGain();
    this.env(g, t, vel * 0.05, 0.004, dur);
    this.osc('square', f, t, t + dur + 0.05).connect(lp);
    lp.connect(g).connect(this.out);
  }

  private noiseHit(t: number, type: BiquadFilterType, f: number, q: number, peak: number, attack: number, decay: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise.white;
    const bf = this.ctx.createBiquadFilter();
    bf.type = type;
    bf.frequency.value = f;
    bf.Q.value = q;
    const g = this.ctx.createGain();
    this.env(g, t, peak, attack, decay);
    s.connect(bf).connect(g).connect(this.out);
    s.start(t, Math.random() * 3);
    s.stop(t + attack + decay + 0.05);
  }

  kick(t: number, vel = 0.8) {
    // A small speaker can't play a sub kick: its body is cut and only the
    // attack gets through, as a pop on every beat. Tune it up into the band.
    const small = this.lo > 60;
    const f0 = small ? this.lo * 1.5 : 130;
    const f1 = small ? this.lo * 0.95 : 42;
    const o = this.osc('sine', f0, t, t + 0.4);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
    const g = this.ctx.createGain();
    this.env(g, t, vel * (small ? 0.27 : 0.55), small ? 0.006 : 0.003, small ? 0.22 : 0.32);
    o.connect(g).connect(this.out);
  }

  snare(t: number, vel = 0.6) {
    this.noiseHit(t, 'bandpass', 1900, 0.8, vel * 0.22, 0.002, 0.16);
    const o = this.osc('triangle', 190, t, t + 0.12);
    const g = this.ctx.createGain();
    this.env(g, t, vel * 0.12, 0.002, 0.08);
    o.connect(g).connect(this.out);
  }

  /** Lo-fi rimshot / clap stand-in. */
  rim(t: number, vel = 0.5) {
    this.noiseHit(t, 'bandpass', 3200, 3, vel * 0.16, 0.001, 0.05);
  }

  hat(t: number, vel = 0.4, open = false) {
    this.noiseHit(t, 'highpass', 7500, 0.7, vel * 0.08, 0.001, open ? 0.22 : 0.04);
  }

  /** Jazz ride: a metallic ping over a wash. */
  ride(t: number, vel = 0.4) {
    this.noiseHit(t, 'bandpass', 6500, 1.5, vel * 0.05, 0.002, 0.5);
    for (const f of [3150, 4610]) {
      const o = this.osc('sine', f, t, t + 0.6);
      const g = this.ctx.createGain();
      this.env(g, t, vel * 0.008, 0.002, 0.5);
      o.connect(g).connect(this.out);
    }
  }

  /** Brushes on a snare: a soft swish. */
  brush(t: number, vel = 0.4) {
    this.noiseHit(t, 'bandpass', 2600, 0.5, vel * 0.06, 0.03, 0.22);
  }
}

/* ------------------------------------------------------------- songs */

const KEEP = (steps: number[]) => (s: number) => steps.includes(s);

/** Station 1: slow lo-fi beats, dusty keys. */
const LOFI: Song = {
  bpm: 76,
  swing: 0.2,
  length: 64,
  tone: 2400,
  play(step, t, v) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chords = [
      [53, 57, 60, 64, 67], // Fmaj9
      [52, 55, 59, 62], // Em7
      [50, 53, 57, 60, 64], // Dm9
      [48, 52, 55, 59, 62], // Cmaj9
    ];
    const roots = [41, 40, 38, 36];
    const r = rng(bar, 1);
    const ch = chords[bar % 4];
    if (s === 0) v.ep(t, ch, v.step * 9, 0.55);
    if (s === 10 && r() < 0.6) v.ep(t, ch.slice(1), v.step * 5, 0.3);
    if (KEEP([0, 7, 10])(s)) v.bass(t, roots[bar % 4] + (s === 7 ? 12 : 0), v.step * 3, s === 7 ? 0.4 : 0.6);
    if (KEEP([0, 9])(s) || (s === 7 && r() < 0.3)) v.kick(t, 0.7);
    if (s === 4 || s === 12) v.snare(t, 0.45);
    if (s % 2 === 0) v.hat(t, s % 4 === 2 ? 0.45 : 0.25);
    // A few melody notes from F major pentatonic.
    if ((s === 2 || s === 6 || s === 14) && r() < 0.35) {
      const scale = [72, 74, 77, 79, 81, 84];
      v.ep(t, [scale[Math.floor(r() * scale.length)]], v.step * 3, 0.3);
    }
  },
};

/** Station 2: bright city pop, the 王道進行 (IV–V–iii–vi). */
const CITYPOP: Song = {
  bpm: 108,
  swing: 0,
  length: 64,
  tone: 5200,
  play(step, t, v) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chords = [
      [53, 57, 60, 64], // Fmaj7
      [55, 59, 62, 65], // G7
      [52, 55, 59, 62], // Em7
      [57, 60, 64, 67], // Am7
    ];
    const roots = [41, 43, 40, 45];
    const ch = chords[bar % 4];
    const root = roots[bar % 4];
    // Octave-bouncing bass on 8ths.
    if (s % 2 === 0) v.bass(t, root + (s % 4 === 2 ? 12 : 0), v.step * 1.6, 0.5);
    if (s % 4 === 0) v.kick(t, 0.65);
    if (s === 4 || s === 12) v.snare(t, 0.55);
    if (s % 4 === 2) v.hat(t, 0.4, true);
    else if (s % 2 === 1) v.hat(t, 0.2);
    // Keys on the off-beats, a 16th arp on top.
    if (s === 2 || s === 6 || s === 11) v.ep(t, ch, v.step * 1.5, 0.4);
    const arp = [...ch, ch[1] + 12, ch[2] + 12];
    if (bar % 8 >= 4) v.lead(t, arp[(s * 3) % arp.length] + 12, v.step * 0.9, 0.35);
  },
};

/** Station 3: late-night ambient, a pad and a koto-like pluck in a Japanese scale. */
const QUIET: Song = {
  bpm: 66,
  swing: 0,
  length: 64,
  tone: 3000,
  play(step, t, v) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const pads = [
      [50, 57, 60, 65], // D sus
      [46, 53, 58, 62], // Bb
      [48, 55, 58, 63], // C m-ish
      [45, 52, 57, 62], // A sus
    ];
    if (s === 0) v.pad(t, pads[bar % 4], v.step * 16, 0.5);
    if (s === 0) v.bass(t, pads[bar % 4][0] - 12, v.step * 12, 0.35);
    // In-scale plucks (D, Eb, G, A, Bb: miyako-bushi).
    const scale = [62, 63, 67, 69, 70, 74, 75, 79];
    const r = rng(bar, 3 + s);
    if (r() < (s % 4 === 0 ? 0.45 : 0.12)) v.pluck(t, scale[Math.floor(r() * scale.length)], 0.5);
  },
};

/** The record: a swinging jazz trio (ii–V–I with a turnaround). */
const JAZZ: Song = {
  bpm: 128,
  swing: 0.33,
  length: 128,
  tone: 3600,
  play(step, t, v) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    // Dm7 | G7 | Cmaj7 | A7 | Dm7 | G7 | Em7 A7 | Dm7 G7
    const prog: [number, number[]][][] = [
      [[38, [53, 57, 60, 64]]],
      [[43, [53, 57, 59, 64]]],
      [[36, [52, 55, 59, 62]]],
      [[45, [55, 59, 61, 64]]],
      [[38, [53, 57, 60, 64]]],
      [[43, [53, 57, 59, 64]]],
      [
        [40, [50, 55, 59, 62]],
        [45, [55, 59, 61, 64]],
      ],
      [
        [38, [53, 57, 60, 64]],
        [43, [53, 57, 59, 64]],
      ],
    ];
    const bars = prog[bar % 8];
    const half = s >= 8 && bars.length > 1 ? 1 : 0;
    const [root, voicing] = bars[half];
    const nextRoot = prog[(bar + 1) % 8][0][0];
    const r = rng(bar, 7);
    // Walking bass, one note a beat: root, a chord tone, a passing note, a step into the next root.
    if (s % 4 === 0) {
      const beat = s / 4;
      const walk = bars.length > 1 ? [root, root + 7, nextRoot === root ? root + 3 : root + (half ? 4 : 7), nextRoot - 1] : [root, root + 4 + (r() < 0.5 ? 0 : 3), root + 7, nextRoot + (r() < 0.5 ? -1 : 1)];
      v.bass(t, walk[beat], v.step * 3.5, beat === 0 ? 0.6 : 0.5);
    }
    // Ride: ding, ding-a, ding, ding-a.
    if (s % 4 === 0 || s === 6 || s === 14) v.ride(t, s % 4 === 0 ? 0.5 : 0.3);
    if (s === 4 || s === 12) v.hat(t, 0.25);
    if (s % 4 === 0) v.brush(t, 0.35);
    // Piano comping on syncopated hits.
    const hits = [[0, 6], [2, 10], [6, 14], [4, 11]][Math.floor(r() * 4)];
    if (hits.includes(s)) v.ep(t, voicing, v.step * (r() < 0.5 ? 2 : 4), 0.38);
    // Now and then, a little right-hand line.
    if (bar % 4 === 3 && s % 2 === 0 && r() < 0.5) v.ep(t, [voicing[Math.floor(r() * 4)] + 12], v.step * 1.5, 0.28);
  },
};

export const STATIONS: Station[] = [
  { freq: '88.4', name: '夜行FM', label: 'LO-FI NIGHT', song: LOFI },
  { freq: '76.1', name: 'ネオンFM', label: 'CITY POP', song: CITYPOP },
  { freq: '81.3', name: '静FM', label: 'AMBIENT', song: QUIET },
];
export const RECORD: Song = JAZZ;

/* ------------------------------------------------------------- player */

/** Seconds of music scheduled ahead of the clock. */
const LOOKAHEAD = 0.4;

/**
 * Plays a song into `out` with a short look-ahead scheduler. Stopping fades
 * its own gain out, so notes already scheduled die quietly.
 */
export class Player {
  private gain: GainNode;
  private timer = 0;
  private next = 0;
  private stepN = 0;
  private voices: Voices;

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
    noise: Noise,
    private song: Song,
    level = 1,
    /** The speaker's low cut, so the drums can be voiced for it. */
    lo = 0,
  ) {
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = song.tone;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0001;
    this.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.15);
    tone.connect(this.gain).connect(out);
    this.voices = new Voices(ctx, tone, noise, 60 / song.bpm / 4, lo);
    this.next = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.tick(), 50);
  }

  private tick() {
    const ctx = this.ctx;
    if (ctx.state !== 'running') {
      this.next = ctx.currentTime + 0.1;
      return;
    }
    // After a long pause (hidden tab), don't play the backlog.
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    const dur = this.voices.step;
    // Schedule well ahead: the 3D scene can hold up the main thread (loading a
    // room's models), and a note started late jumps in mid-envelope as a pop.
    while (this.next < ctx.currentTime + LOOKAHEAD) {
      const swing = this.stepN % 2 === 1 ? this.song.swing * dur : 0;
      const at = this.next + swing;
      // Already late: drop the note rather than click it in.
      if (at > ctx.currentTime + 0.01) this.song.play(this.stepN % this.song.length, at, this.voices);
      this.next += dur;
      this.stepN++;
    }
  }

  stop() {
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    // Hold where it is (it may still be fading in), then fade from there.
    const g0 = this.gain.gain;
    if (g0.cancelAndHoldAtTime) g0.cancelAndHoldAtTime(t);
    else g0.cancelScheduledValues(t);
    this.gain.gain.setTargetAtTime(0.0001, t, 0.05);
    const g = this.gain;
    window.setTimeout(() => g.disconnect(), 1500);
  }
}
