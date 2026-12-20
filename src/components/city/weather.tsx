import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from './textures';

/**
 * Rain for the cinematic pass: falling streaks and splash rings that follow
 * whatever the camera is looking at, plus a puddle mask for the wet street.
 * All of it is drawn in a handful of instanced draw calls.
 */

/** Rain volume in local units; the whole group scales up with camera distance. */
const W = 28;
const H = 14;
const D = 28;

/* ------------------------------------------------------------ rain */

const rainVertex = /* glsl */ `
attribute vec4 aSeed;      // x, z, phase, speed
uniform float uTime;
uniform vec3 uCenter;      // group centre, in local units (world / scale)
uniform vec3 uBox;
uniform vec2 uWind;
uniform float uLen;
uniform float uWidth;
varying float vEnd;
varying float vEdge;
varying float vSide;

void main() {
  float speed = mix(15.0, 21.0, aSeed.w);
  float y = fract(aSeed.z - uTime * speed / uBox.y) * uBox.y;
  // World-anchored horizontally: drops don't slide when the camera pans.
  float x = mod(aSeed.x * uBox.x - uCenter.x, uBox.x) - uBox.x * 0.5;
  float z = mod(aSeed.y * uBox.z - uCenter.z, uBox.z) - uBox.z * 0.5;
  vec3 head = vec3(x, y, z);
  vec3 dir = normalize(vec3(uWind.x, -1.0, uWind.y));
  vec3 tail = head - dir * uLen * mix(0.7, 1.2, aSeed.w);

  // Camera-facing quad along the streak.
  vec4 hv = modelViewMatrix * vec4(head, 1.0);
  vec4 tv = modelViewMatrix * vec4(tail, 1.0);
  vec3 along = normalize(tv.xyz - hv.xyz);
  vec3 side = normalize(cross(along, normalize(-hv.xyz))) * uWidth;
  vec4 p = mix(hv, tv, position.y);
  p.xyz += side * position.x;
  gl_Position = projectionMatrix * p;

  vEnd = position.y;
  vSide = position.x;
  // Fade at the volume's sides and near the ground so the box never shows.
  vec2 r = abs(vec2(x / uBox.x, z / uBox.z)) * 2.0;
  vEdge = (1.0 - smoothstep(0.6, 1.0, max(r.x, r.y))) * smoothstep(0.0, 0.6, y);
  // Drops right by the lens would be huge bright bars: fade them out.
  vEdge *= smoothstep(2.0, 6.0, -hv.z);
}
`;

const rainFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vEnd;
varying float vEdge;
varying float vSide;
void main() {
  // Bright head (vEnd = 0), fading tail; soft across the width.
  float a = (1.0 - vEnd) * (1.0 - vSide * vSide) * vEdge * uOpacity;
  gl_FragColor = vec4(uColor * a, 1.0);
}
`;

/* ------------------------------------------------------------ splashes */

const splashVertex = /* glsl */ `
attribute vec3 aSeed;      // rate, phase, size
uniform float uTime;
uniform vec3 uBox;
varying vec2 vUv;
varying float vT;
varying float vEdge;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
  float cycle = uTime * mix(1.4, 2.4, aSeed.x) + aSeed.y;
  float n = floor(cycle) + aSeed.y * 97.0;
  vT = fract(cycle);
  // A new random spot every cycle.
  vec2 at = (vec2(hash(n), hash(n + 17.3)) - 0.5) * uBox.xz;
  vec2 r = abs(at / uBox.xz) * 2.0;
  vEdge = 1.0 - smoothstep(0.5, 1.0, max(r.x, r.y));
  float size = mix(0.18, 0.36, aSeed.z);
  vec3 p = vec3(at.x + position.x * size, 0.03, at.y + position.y * size);
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const splashFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vT;
varying float vEdge;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float ring = smoothstep(vT - 0.25, vT, r) * (1.0 - smoothstep(vT, vT + 0.08, r));
  float a = ring * (1.0 - vT) * vEdge * uOpacity;
  gl_FragColor = vec4(uColor * a, 1.0);
}
`;

function additive(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

/**
 * Rain around `target` (the point the camera looks at). Fades out inside
 * buildings. `high` gets denser rain.
 */
export function Rain({ target, inside, high }: { target: THREE.Vector3; inside: boolean; high: boolean }) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  // A light shower, not a storm: the cosy look (docs/DESIGN.md §12a).
  const drops = high ? 3500 : 1600;
  const splashes = high ? 500 : 200;

  const { rainGeo, splashGeo, rainMat, splashMat } = useMemo(() => {
    const rand = mulberry32(2024);
    const quad = (geo: THREE.InstancedBufferGeometry, pts: number[]) => {
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      geo.setIndex([0, 1, 2, 2, 1, 3]);
    };

    const rainGeo = new THREE.InstancedBufferGeometry();
    // x: side (-1..1), y: 0 = head, 1 = tail
    quad(rainGeo, [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]);
    const rs = new Float32Array(drops * 4);
    for (let i = 0; i < rs.length; i++) rs[i] = rand();
    rainGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(rs, 4));
    rainGeo.instanceCount = drops;

    const splashGeo = new THREE.InstancedBufferGeometry();
    quad(splashGeo, [-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]);
    const ss = new Float32Array(splashes * 3);
    for (let i = 0; i < ss.length; i++) ss[i] = rand();
    splashGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(ss, 3));
    splashGeo.instanceCount = splashes;

    const box = new THREE.Vector3(W, H, D);
    const rainMat = additive(rainVertex, rainFragment, {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uBox: { value: box },
      uWind: { value: new THREE.Vector2(0.12, 0.05) },
      uLen: { value: 0.55 },
      uWidth: { value: 0.0065 },
      uColor: { value: new THREE.Color('#e2c6ff') },
      uOpacity: { value: 0 },
    });
    const splashMat = additive(splashVertex, splashFragment, {
      uTime: { value: 0 },
      uBox: { value: box },
      uColor: { value: new THREE.Color('#f0c8ff') },
      uOpacity: { value: 0 },
    });
    return { rainGeo, splashGeo, rainMat, splashMat };
  }, [drops, splashes]);

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    // Bigger, sparser rain for wide shots so the overview still reads as wet.
    const dist = camera.position.distanceTo(target);
    const scale = THREE.MathUtils.clamp(dist / 14, 1, 6);
    g.position.set(target.x, 0, target.z);
    g.scale.setScalar(scale);

    const t = clock.elapsedTime;
    rainMat.uniforms.uTime.value = t;
    splashMat.uniforms.uTime.value = t;
    rainMat.uniforms.uCenter.value.set(target.x / scale, 0, target.z / scale);

    // Indoors (camera close to an interior target), the rain fades away.
    const goal = inside && dist < 8 ? 0 : 1;
    const k = 1 - Math.exp(-dt * 3);
    const o = THREE.MathUtils.lerp(rainMat.uniforms.uOpacity.value, goal * 0.22, k);
    rainMat.uniforms.uOpacity.value = o;
    splashMat.uniforms.uOpacity.value = o * 2.2;
    g.visible = o > 0.01;
  });

  return (
    <group ref={group}>
      <mesh geometry={rainGeo} material={rainMat} frustumCulled={false} />
      <mesh geometry={splashGeo} material={splashMat} frustumCulled={false} />
    </group>
  );
}

/* ------------------------------------------------------------ puddles */

/** World units covered by one tile of the puddle textures. */
export const PUDDLE_TILE = 40;

/**
 * Tileable puddle masks for the wet street:
 *  - `color`: dry asphalt darker, puddles lighter (the reflector multiplies
 *    its reflection into the base colour, so puddles reflect more)
 *  - `roughness`: dry rough, puddles near-mirror (the reflector also uses
 *    this to pick sharp vs blurred reflection)
 */
export function puddleTextures(): { color: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const S = 512;
  const mask = document.createElement('canvas');
  mask.width = mask.height = S;
  const g = mask.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  const rand = mulberry32(77);
  // Soft blobs, drawn wrapped so the texture tiles.
  for (let i = 0; i < 70; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 10 + Math.pow(rand(), 2) * 55;
    const sx = 0.6 + rand() * 1.2;
    const a = rand() * Math.PI;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        g.save();
        g.translate(x + ox, y + oy);
        g.rotate(a);
        g.scale(sx, 1);
        const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
  }

  const src = g.getImageData(0, 0, S, S).data;
  const make = (fn: (wet: number) => number) => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const cg = c.getContext('2d')!;
    const img = cg.createImageData(S, S);
    for (let i = 0; i < src.length; i += 4) {
      // Threshold the blobs into puddles with a short soft edge.
      const wet = THREE.MathUtils.smoothstep(src[i] / 255, 0.42, 0.55);
      const v = Math.round(fn(wet) * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    cg.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  };
  // Linear multipliers (no colour space): dry 0.5, puddle 1.0.
  const color = make((wet) => 0.5 + wet * 0.5);
  const roughness = make((wet) => 1 - wet * 0.9);
  return { color, roughness };
}

/**
 * drei's MeshReflectorMaterial mixes its reflection into the albedo, so it
 * only shows where the ground is lit: at night, barely at all. This adds the
 * reflection as emitted light too, scaled by wetness (low roughness = puddle),
 * so puddles mirror the neon whatever the lighting.
 */
export function makePuddlesReflect(material: THREE.Material, strength = 1.1) {
  const m = material as THREE.Material & { __puddles?: boolean };
  if (m.__puddles) return;
  m.__puddles = true;
  const original = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    original(shader, renderer);
    const anchor = 'diffuseColor.rgb = diffuseColor.rgb * ((1.0 - min(1.0, mirror)) + newMerge.rgb * mixStrength);';
    if (!shader.fragmentShader.includes(anchor)) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      anchor,
      `${anchor}
      float puddle = smoothstep(0.35, 0.8, 1.0 - roughnessFactor);
      totalEmissiveRadiance += max(merge.rgb, 0.0) * ${strength.toFixed(2)} * puddle;`,
    );
  };
  m.needsUpdate = true;
}
