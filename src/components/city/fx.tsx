import { createContext, useContext, useEffect, useMemo } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { wrapEffect } from '@react-three/postprocessing';
import { Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';

/**
 * The cinematic rendering pass (on by default, ?fx=0 to disable; see src/lib/fx.ts):
 * shared flags, height fog, ink outlines and the anime colour grade (style A,
 * docs/DESIGN.md §12a; the cel shading itself is toon.ts), the older split-tone
 * grade and neon environment map (kept for the dev look samples), and cheap
 * volumetric-looking light beams and light pools.
 */

/* ------------------------------------------------------------ context */

export interface Fx {
  /** Cinematic pass on. */
  on: boolean;
  /** On the high tier: the expensive extras (AO, depth of field) are allowed. */
  high: boolean;
}

export const FxContext = createContext<Fx>({ on: false, high: false });
export const useFx = () => useContext(FxContext);

/* ------------------------------------------------------------ height fog */

let fogPatched = false;

/**
 * Turns FogExp2 into a height fog: thin with distance everywhere, plus a
 * denser layer that pools near the ground, so neon reads through haze.
 * Patches three's shared fog shader chunks, so it must run before any
 * material compiles. Linear Fog (used without fx) is left untouched.
 */
export function patchHeightFog() {
  if (fogPatched) return;
  fogPatched = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  #ifdef FOG_EXP2
    varying float vFogHeight;
  #endif
#endif
`;
  C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  #ifdef FOG_EXP2
    // World height of the vertex: the view matrix is a rotation R and a
    // translation t, so world = Rᵀ(view - t), and its y is column 1 of the
    // view matrix dotted with (view - t). Cheaper than inverse() per vertex.
    vFogHeight = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz - viewMatrix[ 3 ].xyz );
  #endif
#endif
`;
  C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  #ifdef FOG_EXP2
    uniform float fogDensity;
    varying float vFogHeight;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`;
  C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogDist = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    // Ground layer: strongest at street level, gone by ~6 units up.
    float fogGround = ( 1.0 - exp( - vFogDepth * 0.03 ) ) * exp( - max( vFogHeight, 0.0 ) * 0.4 ) * 0.6;
    float fogFactor = clamp( fogDist + fogGround * ( 1.0 - fogDist ), 0.0, 1.0 );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;
}

/* ------------------------------------------------------------ colour grade */

const gradeFragment = /* glsl */ `
uniform vec3 shadows;
uniform vec3 highlights;
uniform float amount;
uniform float saturation;
uniform float exposure;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Runs before tone mapping (HDR): AgX is darker than no tone mapping, so lift first.
  vec3 c = inputColor.rgb * exposure;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Split-tone: violet shadows, warm highlights (mid-grey 0.5 = neutral).
  vec3 tint = mix(shadows, highlights, smoothstep(0.05, 0.65, l));
  c = mix(c, c * tint * 2.0, amount);
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, saturation);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}
`;

class GradeEffect extends Effect {
  constructor({
    shadows = '#7563a8',
    highlights = '#9c8270',
    amount = 0.4,
    saturation = 1.15,
    exposure = 1.4,
  }: { shadows?: string; highlights?: string; amount?: number; saturation?: number; exposure?: number } = {}) {
    super('GradeEffect', gradeFragment, {
      uniforms: new Map<string, THREE.Uniform>([
        ['shadows', new THREE.Uniform(new THREE.Color(shadows))],
        ['highlights', new THREE.Uniform(new THREE.Color(highlights))],
        ['amount', new THREE.Uniform(amount)],
        ['saturation', new THREE.Uniform(saturation)],
        ['exposure', new THREE.Uniform(exposure)],
      ]),
    });
  }
}

/** Exposure lift and split-tone colour grade; place it before ToneMapping. */
export const Grade = wrapEffect(GradeEffect);

/* ------------------------------------------------------------ ink outlines */

const inkFragment = /* glsl */ `
uniform vec3 ink;
uniform float thickness;
uniform float strength;
uniform vec2 fade;

float dist(vec2 uv) {
  return max(-getViewZ(readDepth(uv)), 1e-3);
}

float inkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float inkNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(inkHash(i), inkHash(i + vec2(1, 0)), u.x), mix(inkHash(i + vec2(0, 1)), inkHash(i + vec2(1, 1)), u.x), u.y);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float c = dist(uv);

  // Creases (thin, lighter): where the surface's plane changes. 1/distance is
  // linear across a flat face on screen, so its second derivative is zero
  // there and spikes where two faces meet: a normal edge, found from depth
  // alone (no extra normal pass and its draw calls).
  vec2 o = texelSize * thickness * 0.75;
  float w = 1.0 / c;
  float bend = 0.0;
  float a, b;
  a = dist(uv + vec2(-o.x, 0.0)); b = dist(uv + vec2(o.x, 0.0)); bend = max(bend, abs(1.0 / a + 1.0 / b - 2.0 * w));
  a = dist(uv + vec2(0.0, -o.y)); b = dist(uv + vec2(0.0, o.y)); bend = max(bend, abs(1.0 / a + 1.0 / b - 2.0 * w));
  a = dist(uv + vec2(-o.x, -o.y)); b = dist(uv + vec2(o.x, o.y)); bend = max(bend, abs(1.0 / a + 1.0 / b - 2.0 * w));
  a = dist(uv + vec2(-o.x, o.y)); b = dist(uv + vec2(o.x, -o.y)); bend = max(bend, abs(1.0 / a + 1.0 / b - 2.0 * w));
  bend /= w;
  float crease = smoothstep(0.006, 0.016, bend);

  // Silhouettes (heavy): a jump in distance, relative to how far away it is,
  // looked for further out so the line comes out thick. The reach wobbles
  // along the stroke like a brush pen and grows for things close by.
  vec2 px = uv * resolution;
  float wobble = 0.7 + 0.6 * inkNoise(px / 23.0);
  float near = c;
  float jump = 0.0;
  for (int i = 0; i < 8; i++) {
    float ang = float(i) * 0.7853982;
    vec2 dir = vec2(cos(ang), sin(ang));
    float n = dist(uv + dir * texelSize * thickness * 1.7 * wobble * mix(1.35, 0.8, smoothstep(4.0, 30.0, c)));
    near = min(near, n);
    jump = max(jump, abs(n - c));
  }
  jump /= near;
  float outline = smoothstep(0.02, 0.05, jump);

  float edge = max(outline, crease * 0.6);
  // Lighter far lines, like an artist would draw them (and less scribble on
  // distant rails and cables).
  edge *= mix(1.0, 0.4, smoothstep(fade.x, fade.y, near));
  // The moon and the brightest neon cores keep their light.
  float glow = max(inputColor.r, max(inputColor.g, inputColor.b));
  edge *= 1.0 - smoothstep(1.6, 2.4, glow);
  outputColor = vec4(mix(inputColor.rgb, ink, edge * strength), inputColor.a);
}
`;

class InkEffect extends Effect {
  constructor({ ink = '#140a22', thickness = 1.5, strength = 0.95, fade = [16, 50] as [number, number] } = {}) {
    super('InkEffect', inkFragment, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['ink', new THREE.Uniform(new THREE.Color(ink))],
        ['thickness', new THREE.Uniform(thickness)],
        ['strength', new THREE.Uniform(strength)],
        ['fade', new THREE.Uniform(new THREE.Vector2(...fade))],
      ]),
    });
  }
}

/**
 * Hand-inked outlines from the depth buffer, in one full-screen pass with no
 * extra draw calls (style A plus the Borderlands note: heavy, varying weight).
 * Silhouettes are thick and wobble in width like a brush pen, thicker close
 * up; creases (where faces meet) are thin and lighter. `thickness` is in
 * buffer pixels (scale it with the pixel ratio); lines lighten to 40 % over
 * the distance range `fade`. 17 depth reads a pixel.
 */
export const Ink = wrapEffect(InkEffect);

/* ------------------------------------------------------------ anime grade */

const animeGradeFragment = /* glsl */ `
uniform vec3 low;
uniform vec3 mid;
uniform vec3 high;
uniform float amount;
uniform float saturation;
uniform float exposure;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb * exposure;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Gradient map: shadows go violet, mids magenta, highlights peach.
  float t = clamp(l / (l + 0.6), 0.0, 1.0);
  vec3 ramp = t < 0.5 ? mix(low, mid, t * 2.0) : mix(mid, high, t * 2.0 - 1.0);
  c = mix(c, ramp * (l + 0.03) * 1.6, amount);
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, saturation);
  outputColor = vec4(max(c, 0.0), inputColor.a);
}
`;

class AnimeGradeEffect extends Effect {
  constructor({
    low = '#2a1a6e',
    mid = '#d0408f',
    high = '#ffe0b8',
    amount = 0.12,
    saturation = 1.3,
    exposure = 1.35,
  }: { low?: string; mid?: string; high?: string; amount?: number; saturation?: number; exposure?: number } = {}) {
    super('AnimeGradeEffect', animeGradeFragment, {
      uniforms: new Map<string, THREE.Uniform>([
        ['low', new THREE.Uniform(new THREE.Color(low))],
        ['mid', new THREE.Uniform(new THREE.Color(mid))],
        ['high', new THREE.Uniform(new THREE.Color(high))],
        ['amount', new THREE.Uniform(amount)],
        ['saturation', new THREE.Uniform(saturation)],
        ['exposure', new THREE.Uniform(exposure)],
      ]),
    });
  }
}

/**
 * The anime look's grade: an exposure lift, a light violet → magenta → peach
 * gradient map and extra saturation. Place it before ToneMapping (neutral,
 * which keeps colours bright where AgX greys them).
 */
export const AnimeGrade = wrapEffect(AnimeGradeEffect);

/* ------------------------------------------------------------ environment */

/**
 * A night environment built from glowing panels (no HDRI download): gives
 * metal, glass and the wet street something neon to reflect.
 */
export function NeonEnvironment({ intensity = 0.45 }: { intensity?: number }) {
  return (
    <Environment frames={1} resolution={256} environmentIntensity={intensity}>
      <color attach="background" args={['#05040b']} />
      {/* Horizon glow and a few big signs around the city */}
      <Lightformer form="rect" color="#ff3ea5" intensity={2.2} scale={[40, 4, 1]} position={[0, 3, -30]} />
      <Lightformer form="rect" color="#6b4cff" intensity={1.8} scale={[40, 4, 1]} position={[0, 4, 30]} rotation-y={Math.PI} />
      <Lightformer form="rect" color="#ffb347" intensity={1.4} scale={[6, 14, 1]} position={[-25, 8, 0]} rotation-y={Math.PI / 2} />
      <Lightformer form="rect" color="#3d8bff" intensity={1.2} scale={[6, 10, 1]} position={[25, 6, 6]} rotation-y={-Math.PI / 2} />
      <Lightformer form="circle" color="#c9b8ff" intensity={0.8} scale={8} position={[0, 30, 0]} rotation-x={Math.PI / 2} />
    </Environment>
  );
}

/* ------------------------------------------------------------ light beams */

const beamVertex = /* glsl */ `
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  vY = uv.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalV = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const beamFragment = /* glsl */ `
uniform vec3 color;
uniform float opacity;
varying float vY;
varying vec3 vNormalV;
varying vec3 vViewDir;
void main() {
  // Bright near the source (top, uv.y = 1), fading to nothing at the floor.
  // pow() of 0 can be NaN on ANGLE/D3D, and bloom spreads one NaN pixel everywhere.
  float along = pow(max(vY, 1e-4), 1.6);
  // Soft edges: faces seen edge-on (the cone's silhouette) fade out.
  float facing = pow(max(abs(dot(normalize(vNormalV), vViewDir)), 1e-4), 1.4);
  gl_FragColor = vec4(color * along * facing * opacity, 1.0);
}
`;

/** A soft cone of light, as if through haze. `position` is the light source. */
export function LightBeam({
  position,
  length = 3,
  radius = 1,
  color = '#ffb36b',
  opacity = 0.35,
}: {
  position: [number, number, number];
  length?: number;
  radius?: number;
  color?: string;
  opacity?: number;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    [color, opacity],
  );
  return (
    <mesh position={[position[0], position[1] - length / 2, position[2]]} material={material}>
      <cylinderGeometry args={[radius * 0.12, radius, length, 32, 1, true]} />
    </mesh>
  );
}

/* ------------------------------------------------------------ light pools */

const poolVertex = /* glsl */ `
attribute vec3 tint;
varying vec2 vUv;
varying vec3 vTint;
void main() {
  vUv = uv;
  vTint = tint;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const poolFragment = /* glsl */ `
varying vec2 vUv;
varying vec3 vTint;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(clamp(1.0 - d, 1e-4, 1.0), 2.2);
  gl_FragColor = vec4(vTint * a, 1.0);
}
`;

/**
 * One material for every pool, the colour × opacity baked into the vertices:
 * additive and without depth writes, so draw order doesn't matter and
 * <Static> can merge all the pools of a building or street into one draw call
 * (userData.orderFree).
 */
let poolMaterial: THREE.ShaderMaterial | null = null;
function sharedPoolMaterial() {
  return (poolMaterial ??= new THREE.ShaderMaterial({
    vertexShader: poolVertex,
    fragmentShader: poolFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    userData: { orderFree: true },
  }));
}

/**
 * A soft glow of light spilled on a surface: cheaper and softer than another
 * real light. Lies flat (facing +y) unless rotated; `scale` stretches it.
 */
export function LightPool({
  position,
  size = 2,
  scale = [1, 1],
  color = '#ff3ea5',
  opacity = 0.5,
  rotation = [-Math.PI / 2, 0, 0],
}: {
  position: [number, number, number];
  size?: number;
  scale?: [number, number];
  color?: string;
  opacity?: number;
  rotation?: [number, number, number];
}) {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size);
    const c = new THREE.Color(color).multiplyScalar(opacity);
    const tint = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < tint.length; i += 3) tint.set([c.r, c.g, c.b], i);
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    return g;
  }, [size, color, opacity]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh position={position} rotation={rotation} scale={[scale[0], scale[1], 1]} material={sharedPoolMaterial()} geometry={geometry} />;
}

/** Renders children only when the cinematic pass is on. */
export function FxOnly({ children }: { children: React.ReactNode }) {
  return useFx().on ? <>{children}</> : null;
}
