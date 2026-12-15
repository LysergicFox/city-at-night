import { sound } from './engine';

/**
 * The two sounds of "Enter with sound" on the intro (src/components/Intro.astro),
 * synthesised like everything else (docs/DESIGN.md §12):
 *
 *  - stinger(): a relay clunk, then a neon tube buzzing on in stutters (it
 *    lines up with the sign's power-on flicker), fading to a low hum.
 *  - swell(): a retro synth chord opening up under the camera's fly-in,
 *    then settling into the city's ambience.
 *
 * Both must be called after sound.setEnabled(true) (from the click). They
 * start STINGER_DELAY in, while the master fade-in is under way.
 */
export const STINGER_DELAY = 0.3;

const m2f = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export function stinger() {
  const ctx = sound.ctx;
  if (!ctx) return;
  const out = sound.sfx;
  const t = ctx.currentTime + STINGER_DELAY;

  // The relay: a falling thump and a short click.
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(110, t);
  thump.frequency.exponentialRampToValueAtTime(40, t + 0.25);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.0001, t);
  tg.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
  tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  thump.connect(tg).connect(out);
  thump.start(t);
  thump.stop(t + 0.4);

  const click = ctx.createBufferSource();
  click.buffer = sound.noise.white;
  const cbp = ctx.createBiquadFilter();
  cbp.type = 'bandpass';
  cbp.frequency.value = 1800;
  cbp.Q.value = 2;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.0001, t);
  cg.gain.exponentialRampToValueAtTime(0.6, t + 0.002);
  cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  click.connect(cbp).connect(cg).connect(out);
  click.start(t, Math.random() * 2);
  click.stop(t + 0.1);

  // The tube: mains hum and its harmonics, plus a little hiss, chopped into
  // the same stutters as the sign's flicker, then holding and fading.
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.Q.value = 3;
  const hum = ctx.createGain();
  hum.gain.value = 0;
  lp.connect(hum).connect(out);
  [60, 120, 180].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f + i * 0.3;
    const g = ctx.createGain();
    g.gain.value = [0.35, 0.25, 0.12][i];
    o.connect(g).connect(lp);
    o.start(t);
    o.stop(t + 5);
  });
  const hiss = ctx.createBufferSource();
  hiss.buffer = sound.noise.white;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6000;
  const hg = ctx.createGain();
  hg.gain.value = 0.05;
  hiss.connect(hp).connect(hg).connect(lp);
  hiss.start(t, Math.random() * 2);
  hiss.stop(t + 5);

  const h = hum.gain;
  const s = t + 0.12;
  for (const [d, v] of [
    [0, 0.5],
    [0.05, 0],
    [0.12, 0.55],
    [0.16, 0.05],
    [0.3, 0.6],
    [0.34, 0.1],
    [0.42, 0.5],
  ]) {
    h.setValueAtTime(v * 0.5, s + d);
  }
  h.setValueAtTime(0.25, s + 1.4);
  h.exponentialRampToValueAtTime(0.0001, s + 4.5);
}

export function swell() {
  const ctx = sound.ctx;
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;

  // A short hall, made from decaying noise.
  const len = Math.round(ctx.sampleRate * 3.5);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  verb.connect(wet).connect(sound.music);

  // F major 9 in detuned saws, through a filter that opens and settles.
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(250, t);
  lp.frequency.exponentialRampToValueAtTime(3200, t + 2.2);
  lp.frequency.exponentialRampToValueAtTime(900, t + 5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.3, t + 1.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
  for (const n of [41, 48, 53, 57, 60, 64, 67]) {
    for (const cents of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = m2f(n);
      o.detune.value = cents;
      const og = ctx.createGain();
      og.gain.value = n < 50 ? 0.16 : 0.08;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + 6);
    }
  }
  lp.connect(g);
  g.connect(sound.music);
  g.connect(verb);
}
