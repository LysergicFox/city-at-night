import { wrapEffect } from '@react-three/postprocessing';
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';

/**
 * Post effects and material swaps for the look samples (dev only). Each is a
 * candidate for the site's pipeline if its style is picked.
 */

export type Look = 'anime' | 'current' | 'painterly';

/* ------------------------------------------------------------ toon materials */

/** A 3-tone ramp: shadow, mid, lit. Nearest filtering keeps the bands hard. */
export function toonRamp(tones = [0.32, 0.62, 1]) {
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((t, i) => data.set([t * 255, t * 255, t * 255, 255], i * 4));
  const tex = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Swap lit materials for toon ones (same colour, maps and glow), so light
 * falls off in flat bands like a cel-shaded background. Unlit materials
 * (neon, lanterns, sky) are left alone.
 */
export function toToon(m: THREE.Material, ramp: THREE.Texture): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  if (!(s.isMeshStandardMaterial || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial)) return m;
  const t = new THREE.MeshToonMaterial({
    name: s.name,
    color: s.color,
    map: s.map,
    emissive: s.emissive,
    emissiveMap: s.emissiveMap,
    emissiveIntensity: s.emissiveIntensity,
    alphaMap: s.alphaMap,
    alphaTest: s.alphaTest,
    transparent: s.transparent,
    opacity: s.opacity,
    side: s.side,
    vertexColors: s.vertexColors,
    depthWrite: s.depthWrite,
    gradientMap: ramp,
  });
  t.userData = { ...s.userData, toon: true };
  return t;
}

/* ------------------------------------------------------------ ink outlines */

const inkFragment = /* glsl */ `
uniform vec3 ink;
uniform float thickness;
uniform float strength;
uniform float debug;

float dist(vec2 uv) {
  return max(-getViewZ(readDepth(uv)), 1e-3);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 o = texelSize * thickness;
  float c = dist(uv);
  // Eight neighbours: thicker, steadier lines than four.
  float n[8];
  n[0] = dist(uv + vec2(-o.x, 0.0)); n[1] = dist(uv + vec2(o.x, 0.0));
  n[2] = dist(uv + vec2(0.0, -o.y)); n[3] = dist(uv + vec2(0.0, o.y));
  n[4] = dist(uv + vec2(-o.x, -o.y)); n[5] = dist(uv + vec2(o.x, o.y));
  n[6] = dist(uv + vec2(-o.x, o.y)); n[7] = dist(uv + vec2(o.x, -o.y));
  float near = c;
  float jump = 0.0;
  for (int i = 0; i < 8; i++) { near = min(near, n[i]); }
  for (int i = 0; i < 8; i++) { jump = max(jump, abs(n[i] - c)); }
  // Silhouettes: a jump in distance, relative to how far away it is.
  jump /= near;
  // Creases: 1/distance is linear across a flat face on screen, so its
  // second derivative is zero there and spikes where two faces meet.
  float w = 1.0 / c;
  float bend = 0.0;
  for (int i = 0; i < 8; i += 2) { bend = max(bend, abs(1.0 / n[i] + 1.0 / n[i + 1] - 2.0 * w)); }
  bend /= w;
  float edge = max(smoothstep(0.02, 0.05, jump), smoothstep(0.006, 0.016, bend));
  // Lighter far lines, like an artist would draw them.
  edge *= mix(1.0, 0.45, smoothstep(16.0, 50.0, near));
  // The moon and the brightest neon cores keep their light.
  float glow = max(inputColor.r, max(inputColor.g, inputColor.b));
  edge *= 1.0 - smoothstep(1.6, 2.4, glow);
  outputColor = vec4(mix(inputColor.rgb, ink, edge * strength), inputColor.a);
  if (debug > 0.5) outputColor = vec4(vec3(edge), 1.0);
}
`;

class InkEffect extends Effect {
  constructor({ ink = '#1d1030', thickness = 1.5, strength = 0.9 } = {}) {
    super('InkEffect', inkFragment, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['ink', new THREE.Uniform(new THREE.Color(ink))],
        ['thickness', new THREE.Uniform(thickness)],
        ['strength', new THREE.Uniform(strength)],
        ['debug', new THREE.Uniform(new URLSearchParams(location.search).has('inkdebug') ? 1 : 0)],
      ]),
    });
  }
}
/** Ink lines from the depth buffer: silhouettes and creases, one full-screen pass, no extra draw calls. */
export const Ink = wrapEffect(InkEffect);

/* ------------------------------------------------------------ Kuwahara brush */

const kuwaharaFragment = /* glsl */ `
uniform float radius;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Classic 4-quadrant Kuwahara: each pixel takes the mean of whichever
  // neighbouring square is flattest, which smears colour into brush-like dabs
  // while keeping edges.
  vec3 m[4];
  vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }
  const int R = 4;
  for (int j = -R; j <= 0; j++) {
    for (int i = -R; i <= 0; i++) {
      vec2 st = texelSize * radius / float(R);
      vec3 c0 = texture2D(inputBuffer, uv + vec2(i, j) * st).rgb;
      vec3 c1 = texture2D(inputBuffer, uv + vec2(-i, j) * st).rgb;
      vec3 c2 = texture2D(inputBuffer, uv + vec2(i, -j) * st).rgb;
      vec3 c3 = texture2D(inputBuffer, uv + vec2(-i, -j) * st).rgb;
      m[0] += c0; s[0] += c0 * c0;
      m[1] += c1; s[1] += c1 * c1;
      m[2] += c2; s[2] += c2 * c2;
      m[3] += c3; s[3] += c3 * c3;
    }
  }
  float n = float((R + 1) * (R + 1));
  float best = 1e9;
  vec3 col = inputColor.rgb;
  for (int k = 0; k < 4; k++) {
    vec3 mean = m[k] / n;
    vec3 v = abs(s[k] / n - mean * mean);
    float sigma = v.r + v.g + v.b;
    if (sigma < best) { best = sigma; col = mean; }
  }
  outputColor = vec4(col, inputColor.a);
}
`;

class KuwaharaEffect extends Effect {
  constructor({ radius = 4 } = {}) {
    super('KuwaharaEffect', kuwaharaFragment, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([['radius', new THREE.Uniform(radius)]]),
    });
  }
}
/** Painterly brush filter (Kuwahara): 100 texture reads a pixel. */
export const Kuwahara = wrapEffect(KuwaharaEffect);

/* ------------------------------------------------------------ gradient grade */

const gradeFragment = /* glsl */ `
uniform vec3 low;
uniform vec3 mid;
uniform vec3 high;
uniform float amount;
uniform float saturation;
uniform float exposure;
uniform float paper;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb * exposure;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Gradient map: shadows go violet, mids magenta, highlights peach.
  float t = clamp(l / (l + 0.6), 0.0, 1.0);
  vec3 ramp = t < 0.5 ? mix(low, mid, t * 2.0) : mix(mid, high, t * 2.0 - 1.0);
  c = mix(c, ramp * (l + 0.03) * 1.6, amount);
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, saturation);
  // Paper / canvas tooth: a fixed fibre pattern, so it reads as a surface rather than film grain.
  vec2 px = uv * resolution;
  float fibre = noise(px * vec2(0.9, 0.12)) * 0.5 + noise(px * vec2(0.13, 0.8)) * 0.5;
  c *= 1.0 + (fibre - 0.5) * paper;
  outputColor = vec4(max(c, 0.0), inputColor.a);
}
`;

class GradientGradeEffect extends Effect {
  constructor({
    low = '#2a1a5e',
    mid = '#c0408f',
    high = '#ffd2a8',
    amount = 0.25,
    saturation = 1.25,
    exposure = 1.3,
    paper = 0,
  }: { low?: string; mid?: string; high?: string; amount?: number; saturation?: number; exposure?: number; paper?: number } = {}) {
    super('GradientGradeEffect', gradeFragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['low', new THREE.Uniform(new THREE.Color(low))],
        ['mid', new THREE.Uniform(new THREE.Color(mid))],
        ['high', new THREE.Uniform(new THREE.Color(high))],
        ['amount', new THREE.Uniform(amount)],
        ['saturation', new THREE.Uniform(saturation)],
        ['exposure', new THREE.Uniform(exposure)],
        ['paper', new THREE.Uniform(paper)],
      ]),
    });
  }
}
/** Gradient-map colour grade with optional paper texture; before tone mapping. */
export const GradientGrade = wrapEffect(GradientGradeEffect);
