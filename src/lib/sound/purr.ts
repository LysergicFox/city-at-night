/**
 * A cat's purr, as samples. A purr is the larynx flicking open and shut about
 * 25 times a second: a train of short, pitched flutters (not noise), louder on
 * the out-breath and softer, a little faster and brighter on the in-breath.
 * Each flutter rings a few body and throat resonances, so the purr still
 * comes through on small speakers that can't play 25 Hz itself.
 *
 * Pure maths with no imports, so it can also be rendered outside the browser.
 */
export function purrSamples(sampleRate: number, breaths = 2): Float32Array {
  const sr = sampleRate;
  // Out-breath then in-breath: [length s, flutters per second, level, brightness].
  const OUT = [0.95, 24, 1, 0] as const;
  const IN = [0.7, 27, 0.55, 1] as const;
  const GAP = 0.06;
  const total = 0.05 + breaths * (OUT[0] + IN[0] + 2 * GAP) + 0.1;
  const d = new Float32Array(Math.ceil(total * sr));

  let at = 0.05;
  for (let b = 0; b < breaths; b++) {
    for (const [len, rate, level, bright] of [OUT, IN]) {
      let t = at;
      while (t < at + len) {
        const phase = (t - at) / len;
        // Swells in and out over the breath, with a little unevenness per flutter.
        const env = Math.pow(Math.sin(Math.PI * phase), 0.6) * level * (0.8 + 0.35 * Math.random());
        flutter(d, Math.floor(t * sr), env, bright, sr);
        t += (1 / rate) * (0.94 + 0.12 * Math.random());
      }
      at += len + GAP;
    }
  }

  // Round off the top end, then set the peak.
  const a = 1 - Math.exp((-2 * Math.PI * 2200) / sr);
  let y = 0;
  let peak = 0;
  for (let i = 0; i < d.length; i++) {
    y += a * (d[i] - y);
    d[i] = y;
    peak = Math.max(peak, Math.abs(y));
  }
  if (peak > 0) for (let i = 0; i < d.length; i++) d[i] *= 0.6 / peak;
  return d;
}

/** One flutter: decaying resonances (chest, throat, mouth) with a soft start and a breath of air. */
function flutter(d: Float32Array, i0: number, amp: number, bright: number, sr: number) {
  const modes: [number, number, number][] = [
    // frequency Hz, decay s, level
    [150 + 20 * Math.random(), 0.011, 1],
    [430 + 40 * Math.random(), 0.006, 0.55],
    [1000 + 300 * bright, 0.0035, 0.3 + 0.15 * bright],
  ];
  const n = Math.floor(sr * 0.04);
  const attack = sr * 0.002;
  for (let i = 0; i < n && i0 + i < d.length; i++) {
    const t = i / sr;
    let v = 0;
    for (const [f, decay, level] of modes) v += level * Math.exp(-t / decay) * Math.sin(2 * Math.PI * f * t);
    v += (Math.random() * 2 - 1) * 0.08 * Math.exp(-t / 0.005);
    d[i0 + i] += amp * v * Math.min(1, i / attack);
  }
}
