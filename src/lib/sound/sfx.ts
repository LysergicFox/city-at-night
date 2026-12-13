import { sound, type Noise } from './engine';
import { purrSamples } from './purr';

/**
 * One-shot effects for the city's easter eggs, all synthesised. Each takes an
 * output node (usually a panner at the object, from sound.panner) and returns
 * how long it lasts in seconds.
 */

type Fx = (ctx: AudioContext, out: AudioNode, noise: Noise) => number;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function env(g: AudioParam, t: number, peak: number, attack: number, decay: number) {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(peak, t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(ctx: AudioContext, out: AudioNode, type: OscillatorType, f: number, t: number, peak: number, attack: number, decay: number) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  const g = ctx.createGain();
  env(g.gain, t, peak, attack, decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
  return o;
}

function burst(ctx: AudioContext, out: AudioNode, noise: Noise, t: number, type: BiquadFilterType, f: number, q: number, peak: number, attack: number, decay: number) {
  const s = ctx.createBufferSource();
  s.buffer = noise.white;
  const bf = ctx.createBiquadFilter();
  bf.type = type;
  bf.frequency.value = f;
  bf.Q.value = q;
  const g = ctx.createGain();
  env(g.gain, t, peak, attack, decay);
  s.connect(bf).connect(g).connect(out);
  s.start(t, Math.random() * 3);
  s.stop(t + attack + decay + 0.05);
  return bf;
}

/** A cat's "mi-a-ow": a buzzy source through two moving vowel formants. */
export const meow: Fx = (ctx, out) => {
  const t = ctx.currentTime + 0.02;
  const p = rand(0.85, 1.2);
  const dur = rand(0.55, 0.85);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(480 * p, t);
  o.frequency.exponentialRampToValueAtTime(760 * p, t + dur * 0.3);
  o.frequency.exponentialRampToValueAtTime(420 * p, t + dur);
  const vib = ctx.createOscillator();
  vib.frequency.value = 6;
  const vibD = ctx.createGain();
  vibD.gain.value = 12;
  vib.connect(vibD).connect(o.frequency);
  const mixG = ctx.createGain();
  const formant = (f0: number, f1: number, f2: number, q: number, a: number) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.35);
    bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    g.gain.value = a;
    o.connect(bp).connect(g).connect(mixG);
  };
  formant(650, 1100, 500, 6, 1); // "i" → "a" → "u"
  formant(2200, 1700, 900, 8, 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.06);
  g.gain.setValueAtTime(0.5, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  mixG.connect(g).connect(out);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
  return dur;
};

/** A contented purr, two breaths long (the samples come from purr.ts). */
export const purr: Fx = (ctx, out) => {
  const samples = purrSamples(ctx.sampleRate);
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.getChannelData(0).set(samples);
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = 0.9;
  s.connect(g).connect(out);
  s.start(ctx.currentTime + 0.02);
  return buf.duration;
};

/** A light switch / button: a tiny two-part click. */
export const click: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  burst(ctx, out, noise, t, 'highpass', 2500, 0.7, 0.35, 0.001, 0.012);
  tone(ctx, out, 'square', 1800, t + 0.025, 0.05, 0.001, 0.015);
  return 0.06;
};

/** Vending machine: the button chime, the can dropping, a rattle in the tray. */
export const vend: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.02;
  [1319, 1568, 2093].forEach((f, i) => tone(ctx, out, 'sine', f, t + i * 0.09, 0.12, 0.005, 0.12));
  const drop = t + 0.6;
  const thud = ctx.createOscillator();
  thud.frequency.setValueAtTime(110, drop);
  thud.frequency.exponentialRampToValueAtTime(48, drop + 0.15);
  const tg = ctx.createGain();
  env(tg.gain, drop, 0.8, 0.003, 0.25);
  thud.connect(tg).connect(out);
  thud.start(drop);
  thud.stop(drop + 0.3);
  burst(ctx, out, noise, drop, 'lowpass', 900, 0.7, 0.5, 0.002, 0.12);
  // The can rolling to a stop: metallic ticks closing in.
  let at = drop + 0.18;
  for (let i = 0; i < 6; i++) {
    tone(ctx, out, 'triangle', rand(1900, 2600), at, 0.05 * (1 - i / 7), 0.001, 0.05);
    at += 0.11 * Math.pow(0.8, i);
  }
  return 1.4;
};

/** The mini fridge: the door seal letting go, a soft thump, then a can opening ("pshh"). */
export const fridge: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.02;
  // The seal: a short suck of air.
  const seal = burst(ctx, out, noise, t, 'bandpass', 500, 1.2, 0.12, 0.04, 0.16);
  seal.frequency.setValueAtTime(380, t);
  seal.frequency.exponentialRampToValueAtTime(1300, t + 0.18);
  tone(ctx, out, 'sine', 70, t + 0.03, 0.25, 0.005, 0.18);
  // The can, a moment later: a sharp hiss and some fizz.
  const can = t + 0.85;
  tone(ctx, out, 'triangle', 2300, can, 0.04, 0.001, 0.03);
  burst(ctx, out, noise, can + 0.01, 'highpass', 3500, 0.7, 0.22, 0.004, 0.35);
  burst(ctx, out, noise, can + 0.1, 'bandpass', 6500, 2, 0.05, 0.05, 0.9);
  return 2;
};

/** A small car's horn: "pu-puu". */
export const honk: Fx = (ctx, out) => {
  const t = ctx.currentTime + 0.02;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2000;
  lp.connect(out);
  for (const [at, len] of [
    [0, 0.12],
    [0.2, 0.42],
  ]) {
    for (const f of [415, 523]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(0.1, t + at + 0.015);
      g.gain.setValueAtTime(0.1, t + at + len - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(g).connect(lp);
      o.start(t + at);
      o.stop(t + at + len + 0.02);
    }
  }
  return 0.7;
};

/** Tuning between stations / changing a TV channel: a burst of static and a whistle. */
export const tune: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  const bf = burst(ctx, out, noise, t, 'bandpass', 2000, 0.6, 0.25, 0.01, 0.32);
  bf.frequency.setValueAtTime(3500, t);
  bf.frequency.exponentialRampToValueAtTime(900, t + 0.3);
  const o = tone(ctx, out, 'sine', 2400, t, 0.025, 0.02, 0.28);
  o.frequency.setValueAtTime(2800, t);
  o.frequency.exponentialRampToValueAtTime(700, t + 0.3);
  return 0.35;
};

/** The ticket machine: a confirm beep, then the printer whirring a ticket out. */
export const ticket: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  tone(ctx, out, 'sine', 1760, t, 0.14, 0.003, 0.09);
  const w = t + 0.15;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = 140;
  const am = ctx.createGain();
  am.gain.value = 0.5;
  const rate = ctx.createOscillator();
  rate.frequency.value = 32;
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  rate.connect(depth).connect(am.gain);
  const lp = ctx.createBiquadFilter();
  lp.type = 'bandpass';
  lp.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, w);
  g.gain.exponentialRampToValueAtTime(0.18, w + 0.04);
  g.gain.setValueAtTime(0.18, w + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, w + 0.6);
  o.connect(am).connect(lp).connect(g).connect(out);
  o.start(w);
  rate.start(w);
  o.stop(w + 0.65);
  rate.stop(w + 0.65);
  burst(ctx, out, noise, w + 0.55, 'highpass', 3000, 0.7, 0.15, 0.002, 0.04);
  return 0.8;
};

/**
 * The counter phone: pick up, dial tone, a number, ringing, and someone
 * answers with a click. Returns its length; `stop` hangs up early.
 */
export function phoneCall(ctx: AudioContext, out: AudioNode, noise: Noise) {
  const line = ctx.createGain();
  // Through a phone earpiece: thin and a little gritty.
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1100;
  bp.Q.value = 0.6;
  line.connect(bp).connect(out);
  const t = ctx.currentTime + 0.02;
  click(ctx, out, noise);
  // Dial tone (400 Hz in Japan).
  tone(ctx, line, 'sine', 400, t + 0.15, 0.12, 0.02, 0.9);
  // DTMF digits.
  const keys: [number, number][] = [
    [941, 1336], [697, 1209], [770, 1336], [852, 1477], [697, 1336], [770, 1209], [852, 1336],
  ];
  keys.forEach(([lo, hi], i) => {
    const at = t + 1.2 + i * 0.16;
    tone(ctx, line, 'sine', lo, at, 0.08, 0.005, 0.09);
    tone(ctx, line, 'sine', hi, at, 0.08, 0.005, 0.09);
  });
  // Ringback: 400 Hz warbled at 16 Hz, one second on, two off.
  for (let r = 0; r < 2; r++) {
    const at = t + 2.6 + r * 2;
    const o = ctx.createOscillator();
    o.frequency.value = 400;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const wob = ctx.createOscillator();
    wob.frequency.value = 16;
    const d = ctx.createGain();
    d.gain.value = 0.5;
    wob.connect(d).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.1, at + 0.02);
    g.gain.setValueAtTime(0.1, at + 0.98);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1);
    o.connect(am).connect(g).connect(line);
    o.start(at);
    wob.start(at);
    o.stop(at + 1.05);
    wob.stop(at + 1.05);
  }
  // Picked up at the other end.
  const answer = t + 5.4;
  burst(ctx, line, noise, answer, 'highpass', 1500, 0.7, 0.2, 0.001, 0.03);
  return {
    answerIn: answer - ctx.currentTime,
    stop: () => {
      line.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      click(ctx, out, noise);
    },
  };
}

/* ------------------------------------------------------------ Kinoko-dō */

/** The puffball, poked: a soft "pff" of spores. */
export const puff: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  const f = burst(ctx, out, noise, t, 'lowpass', 1400, 0.7, 0.35, 0.01, 0.5);
  f.frequency.exponentialRampToValueAtTime(260, t + 0.45);
  tone(ctx, out, 'sine', 95, t, 0.22, 0.005, 0.14);
  return 0.7;
};

/** The golden mushroom: a rising run of bell tones. */
export const sparkle: Fx = (ctx, out) => {
  const t = ctx.currentTime + 0.02;
  [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => {
    tone(ctx, out, 'sine', f, t + i * 0.07, 0.11, 0.004, 0.9);
    tone(ctx, out, 'triangle', f * 2.01, t + i * 0.07, 0.025, 0.004, 0.4);
  });
  return 1.5;
};

/** A block flushing: a soft wet pop and a quick rising squelch. */
export const flush: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  const o = tone(ctx, out, 'sine', 170, t, 0.3, 0.004, 0.14);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.1);
  const b = burst(ctx, out, noise, t + 0.03, 'bandpass', 600, 3, 0.1, 0.03, 0.45);
  b.frequency.exponentialRampToValueAtTime(1800, t + 0.45);
  return 0.7;
};

/** A jar slid off the shelf: a little wood scrape, then a glass clink. */
export const clink: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.01;
  burst(ctx, out, noise, t, 'bandpass', 900, 1.5, 0.05, 0.03, 0.22);
  [2900, 4400, 6100].forEach((f, i) => tone(ctx, out, 'sine', f * rand(1, 1.02), t + 0.24, 0.06 / (i + 1), 0.002, 0.5));
  return 0.9;
};

/** The tonic brewer: bubbling, a pour, then the card printing. */
export const brew: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.02;
  for (let i = 0; i < 14; i++) {
    const s = t + i * 0.06 + Math.random() * 0.04;
    const o = tone(ctx, out, 'sine', rand(250, 480), s, 0.07, 0.003, 0.06);
    o.frequency.exponentialRampToValueAtTime(rand(700, 1200), s + 0.06);
  }
  burst(ctx, out, noise, t + 0.9, 'bandpass', 1400, 0.8, 0.07, 0.08, 0.7);
  for (let i = 0; i < 8; i++) burst(ctx, out, noise, t + 1.7 + i * 0.05, 'bandpass', 3200, 4, 0.05, 0.003, 0.03);
  return 2.3;
};

/** The sleeping portal stirring: a low whoosh with a shimmer on top. */
export const whoosh: Fx = (ctx, out, noise) => {
  const t = ctx.currentTime + 0.02;
  const b = burst(ctx, out, noise, t, 'bandpass', 150, 1.2, 0.28, 0.6, 1.4);
  b.frequency.exponentialRampToValueAtTime(1600, t + 0.7);
  b.frequency.exponentialRampToValueAtTime(220, t + 2);
  const o = tone(ctx, out, 'sine', 55, t, 0.25, 0.4, 1.6);
  o.frequency.exponentialRampToValueAtTime(110, t + 1.2);
  [880, 1320, 1760].forEach((f, i) => tone(ctx, out, 'triangle', f, t + 0.4 + i * 0.12, 0.025, 0.2, 1.0));
  return 2.3;
};

/** Plays an effect at a world position, if sound is on. */
export function playAt(fx: Fx, x: number, y: number, z: number, opts?: { ref?: number }) {
  if (!sound.running) return 0;
  const ctx = sound.ctx!;
  const p = sound.panner(x, y, z, opts);
  const len = fx(ctx, p, sound.noise);
  window.setTimeout(() => p.disconnect(), (len + 1) * 1000);
  return len;
}

/**
 * Vinyl crackle for the record player: a quiet hiss and a few soft ticks.
 * Kept gentle on purpose: sharp, loud pops read as the audio clipping.
 */
export function crackle(ctx: AudioContext) {
  const sr = ctx.sampleRate;
  const secs = 6;
  const buf = ctx.createBuffer(1, sr * secs, sr);
  const d = buf.getChannelData(0);
  let hiss = 0;
  for (let i = 0; i < d.length; i++) {
    hiss = hiss * 0.85 + (Math.random() * 2 - 1) * 0.15;
    d[i] = hiss * 0.012;
  }
  // Each tick is a small rounded bump (no instant edge), mostly very quiet.
  for (let k = 0; k < secs * 5; k++) {
    const len = Math.floor(sr * (0.0006 + Math.random() * 0.0012));
    const at = Math.floor(Math.random() * (d.length - len - 1));
    const a = (0.01 + Math.pow(Math.random(), 3) * 0.05) * (Math.random() < 0.5 ? -1 : 1);
    for (let i = 0; i < len; i++) d[at + i] += a * Math.sin((Math.PI * i) / len);
  }
  // Blend the end into the start so the loop has no seam.
  const fade = 512;
  for (let i = 0; i < fade; i++) {
    const j = d.length - fade + i;
    d[j] = d[j] * (1 - i / fade) + d[i] * (i / fade);
  }
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  return s;
}

/** A small speaker's sound: narrow band, slightly overdriven. */
export function speaker(ctx: AudioContext, lo = 180, hi = 5000, drive = 1.6) {
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = lo;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = hi;
  // A wave shaper clamps anything past ±1, which is a hard click: scale the
  // input down into the curve so loud peaks saturate softly instead.
  const HEADROOM = 4;
  const pre = ctx.createGain();
  pre.gain.value = 1 / HEADROOM;
  const ws = ctx.createWaveShaper();
  const n = 4096;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * HEADROOM;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  ws.curve = curve;
  ws.oversample = '2x';
  hp.connect(pre).connect(ws).connect(lp);
  return { input: hp, output: lp };
}
