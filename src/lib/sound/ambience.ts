import type { Noise } from './engine';

/**
 * The city's background, all synthesised: rain (a hiss plus droplets),
 * a low city rumble, wind that grows with height, cars swishing past on wet
 * roads, and now and then a distant ambulance, a level crossing or thunder.
 *
 * The scene calls setMix() as the camera moves: indoors everything outside
 * is muffled; high over the city the wind takes over from the street.
 */

export interface Mix {
  /** 0 = inside a building, 1 = outdoors. */
  outdoor: number;
  /** 1 = at street level, 0 = high above it. */
  street: number;
  /** 0 = street level, 1 = the overview, far above. */
  altitude: number;
  /** It's raining (the cinematic pass draws rain). */
  wet: boolean;
}

export interface Ambience {
  setMix(m: Mix): void;
  /** Thunder for a lightning flash; `delay` seconds later. */
  thunder(delay?: number): void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function startAmbience(ctx: AudioContext, out: AudioNode, noise: Noise): Ambience {
  const loop = (buf: AudioBuffer, rate = 1) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate;
    // Start each loop somewhere random so layers never line up.
    s.start(0, Math.random() * buf.duration);
    return s;
  };
  const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const gain = (v = 0) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const chain = (...nodes: AudioNode[]) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  };

  // What's outside goes through one "wall" filter: open outdoors, muffled inside.
  const wall = filter('lowpass', 8000, 0.5);
  wall.connect(out);

  // Rain: a pink hiss and a loop of droplets.
  const rainG = gain();
  chain(loop(noise.pink), filter('highpass', 450), filter('lowpass', 6500), rainG, wall);
  const patterG = gain();
  chain(loop(droplets(ctx)), filter('highpass', 900), patterG, wall);

  // The city's rumble: brown noise, very low, and a faint mains buzz.
  const rumbleG = gain();
  chain(loop(noise.brown, 0.8), filter('lowpass', 160), rumbleG, wall);
  const buzzG = gain();
  const buzz = ctx.createOscillator();
  buzz.type = 'sawtooth';
  buzz.frequency.value = 100;
  buzz.start();
  chain(buzz, filter('bandpass', 380, 1.2), buzzG, wall);

  // Wind up high: pink noise through a slowly wandering band-pass.
  const windG = gain();
  const windBand = filter('bandpass', 500, 0.9);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoDepth = gain(260);
  lfo.connect(lfoDepth).connect(windBand.frequency);
  lfo.start();
  chain(loop(noise.pink, 0.6), windBand, windG, out);

  // A quiet room tone indoors (outside the wall filter).
  const roomG = gain();
  chain(loop(noise.brown, 0.5), filter('lowpass', 110), roomG, out);

  let mix: Mix = { outdoor: 1, street: 0, altitude: 1, wet: true };
  const ease = (p: AudioParam, v: number, tc = 0.35) => p.setTargetAtTime(v, ctx.currentTime, tc);

  const setMix = (m: Mix) => {
    mix = m;
    const { outdoor, street, altitude } = m;
    const rain = m.wet ? 1 : 0;
    ease(wall.frequency, 650 + outdoor * outdoor * 7500);
    // Kept low: a bed under everything, not the main event.
    ease(rainG.gain, rain * (0.075 * outdoor + 0.035 * (1 - outdoor)) * (0.6 + 0.4 * street));
    ease(patterG.gain, rain * (0.16 * street * outdoor + 0.08 * (1 - outdoor)));
    ease(rumbleG.gain, (0.15 + 0.1 * street) * (0.3 + 0.7 * outdoor));
    ease(buzzG.gain, 0.004 * street * outdoor);
    ease(windG.gain, 0.05 + 0.2 * altitude * outdoor);
    ease(roomG.gain, 0.08 * (1 - outdoor));
  };
  setMix(mix);

  // Occasional events, each on its own timer. Skipped while the clock is stopped.
  const every = (min: number, max: number, fn: () => void) => {
    const next = () =>
      window.setTimeout(() => {
        if (ctx.state === 'running') fn();
        next();
      }, rand(min, max) * 1000);
    next();
  };

  // A car swishing past on the wet road somewhere nearby.
  every(2.5, 7, () => {
    const level = mix.street * (0.35 + 0.65 * mix.outdoor) * (mix.wet ? 1 : 0.6);
    if (level < 0.15) return;
    const t = ctx.currentTime;
    const dur = rand(2.2, 3.8);
    const s = ctx.createBufferSource();
    s.buffer = noise.pink;
    const bp = filter('bandpass', 300, 0.8);
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(rand(900, 1500), t + dur * 0.5);
    bp.frequency.exponentialRampToValueAtTime(280, t + dur);
    const g = gain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14 * level, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pan = ctx.createStereoPanner();
    const dir = Math.random() < 0.5 ? -1 : 1;
    pan.pan.setValueAtTime(-0.8 * dir, t);
    pan.pan.linearRampToValueAtTime(0.8 * dir, t + dur);
    chain(s, bp, g, pan, wall);
    s.start(t, Math.random() * 3);
    s.stop(t + dur + 0.1);
  });

  // A distant ambulance: the two-tone "pii-poo", drifting past.
  every(80, 170, () => {
    const t = ctx.currentTime;
    const dur = 9;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    for (let i = 0; i * 0.62 < dur; i++) o.frequency.setValueAtTime(i % 2 ? 770 : 960, t + i * 0.62);
    // A touch of Doppler as it passes.
    o.detune.setValueAtTime(40, t);
    o.detune.linearRampToValueAtTime(-60, t + dur);
    const g = gain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.018, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(rand(-1, 0), t);
    pan.pan.linearRampToValueAtTime(rand(0, 1), t + dur);
    chain(o, filter('lowpass', 1600), g, pan, wall);
    o.start(t);
    o.stop(t + dur + 0.1);
  });

  // A level crossing far off: "kan kan kan", then a train rumbling through.
  every(150, 260, () => {
    const t = ctx.currentTime;
    const bell = gain();
    const pan = ctx.createStereoPanner();
    pan.pan.value = rand(-0.7, 0.7);
    chain(bell, filter('lowpass', 2200), pan, wall);
    for (let i = 0; i < 16; i++) {
      const at = t + i * 0.48;
      for (const [f, a] of [
        [720, 1],
        [1730, 0.4],
        [2610, 0.2],
      ] as const) {
        const o = ctx.createOscillator();
        o.frequency.value = f * (i % 2 ? 1 : 1.04);
        const g = gain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.012 * a, at + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
        o.connect(g).connect(bell);
        o.start(at);
        o.stop(at + 0.5);
      }
    }
    // The train: low rumble with the clack of wheels over joints.
    const start = t + 3.5;
    const dur = 7;
    const s = ctx.createBufferSource();
    s.buffer = noise.brown;
    const g = gain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.16, start + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    const clack = gain(0.6);
    const am = ctx.createOscillator();
    am.type = 'square';
    am.frequency.value = 3.4;
    const amDepth = gain(0.4);
    am.connect(amDepth).connect(clack.gain);
    chain(s, filter('lowpass', 380), clack, g, wall);
    s.start(start);
    am.start(start);
    s.stop(start + dur + 0.1);
    am.stop(start + dur + 0.1);
  });

  const thunder = (delay = rand(1.2, 3.5)) => {
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime + delay;
    const dur = rand(4.5, 7);
    const lp = filter('lowpass', 1400, 0.4);
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + dur);
    const g = gain();
    // A crack, then rolls that come and go.
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.08);
    let at = t + 0.3;
    while (at < t + dur - 0.6) {
      g.gain.exponentialRampToValueAtTime(rand(0.07, 0.22), at);
      at += rand(0.3, 0.9);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const s = ctx.createBufferSource();
    s.buffer = noise.brown;
    chain(s, lp, g, wall);
    s.start(t, Math.random());
    s.stop(t + dur + 0.1);
  };

  return { setMix, thunder };
}

/** Eight seconds of droplets: tiny bright ticks at random, some on hard things. */
function droplets(ctx: AudioContext) {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(2, sr * 8, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    const n = 8 * 90;
    for (let k = 0; k < n; k++) {
      const at = Math.floor(Math.random() * (d.length - sr * 0.05));
      const amp = Math.pow(Math.random(), 3) * 0.3;
      const decay = 0.002 + Math.random() * 0.012;
      // A ringing tick: a decaying sine at a random pitch.
      const f = 1500 + Math.random() * 4500;
      const len = Math.floor(decay * sr * 5);
      for (let i = 0; i < len; i++) {
        const tt = i / sr;
        const e = Math.exp(-tt / decay);
        // A short fade-in so each drop doesn't start with a click.
        const fadeIn = Math.min(1, i / 24);
        d[at + i] += amp * e * fadeIn * Math.sin(2 * Math.PI * f * tt);
      }
    }
  }
  return buf;
}
