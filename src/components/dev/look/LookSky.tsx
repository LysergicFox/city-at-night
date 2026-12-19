import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Look } from './lookFx';

/**
 * The new sky for the samples: pink and violet, a big moon, lit clouds.
 * One shader, three treatments: soft and physical (current), hard-edged
 * painted cel clouds with halo rings (anime), and soft brushy streaks
 * (painterly).
 */

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform int uStyle; // 0 current, 1 anime, 2 painterly
uniform vec3 uMoonDir;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, 0.0, 1.0);

  // Pink horizon, violet middle, deep indigo overhead.
  vec3 horizon = vec3(1.0, 0.46, 0.62);
  vec3 midSky = vec3(0.42, 0.16, 0.62);
  vec3 zenith = vec3(0.07, 0.04, 0.2);
  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.22, up));
  col = mix(col, zenith, smoothstep(0.18, 0.75, up));
  if (uStyle == 1) {
    // Painted bands instead of a smooth gradient.
    float b = floor(smoothstep(0.0, 0.7, up) * 6.0) / 6.0;
    col = mix(mix(horizon, midSky, smoothstep(0.0, 0.35, b)), zenith, smoothstep(0.3, 1.0, b));
  }

  // Moon: big (about 4.5 degrees across) and a little warm.
  float m = dot(d, normalize(uMoonDir));
  float rMoon = 0.9969;
  vec3 moonCol = vec3(1.0, 0.95, 0.86);
  vec2 mp = (d - normalize(uMoonDir) * m).xy * 40.0;
  float maria = smoothstep(0.55, 0.75, fbm(mp * 1.3 + 3.0));

  // Clouds: a layer projected onto the view direction, drifting slowly.
  vec2 cuv = d.xz / (up + 0.1) * 0.9 + vec2(uTime * 0.008, 0.0);
  float n = fbm(cuv);
  float cloud;
  vec3 cloudCol;
  vec3 lit = vec3(1.0, 0.62, 0.82);
  vec3 dark = vec3(0.34, 0.16, 0.48);
  if (uStyle == 1) {
    // Cel clouds: a hard edge, a lit rim on top, a darker belly.
    cloud = step(0.56, n) * smoothstep(0.02, 0.06, up);
    float rim = step(0.56, fbm(cuv + vec2(0.0, -0.05))) ;
    cloudCol = mix(lit, dark, step(0.66, n));
    cloudCol = mix(vec3(1.0, 0.86, 0.94), cloudCol, rim);
  } else if (uStyle == 2) {
    // Brushy: stretched sideways, soft edges.
    vec2 bu = cuv * vec2(0.45, 1.8);
    n = fbm(bu) * 0.7 + fbm(bu * 3.1) * 0.3;
    cloud = smoothstep(0.46, 0.66, n) * smoothstep(0.02, 0.12, up);
    cloudCol = mix(dark, lit, smoothstep(0.5, 0.75, n) * (1.0 - up * 0.6));
  } else {
    cloud = smoothstep(0.45, 0.75, n) * smoothstep(0.02, 0.15, up);
    cloudCol = mix(dark, lit, smoothstep(0.45, 0.8, n) * exp(-up * 2.0));
  }
  // Clouds near the moon catch its light.
  cloudCol += moonCol * pow(max(m, 0.0), 40.0) * 0.6;
  col = mix(col, cloudCol, cloud * 0.92);

  // Stars in the gaps.
  vec3 sp = d * 220.0;
  float s = hash3(floor(sp));
  if (s > 0.996) {
    float dist = length(fract(sp) - 0.5);
    float tw = 0.6 + 0.4 * sin(uTime * (1.5 + s * 30.0) + s * 90.0);
    col += vec3(1.0, 0.92, 1.0) * smoothstep(0.3, 0.0, dist) * tw * (1.0 - cloud) * smoothstep(0.2, 0.5, up) * 1.6;
  }

  // Moon disc and glow, drawn over the clouds (it's in front in the painting).
  float disc = uStyle == 1 ? step(rMoon, m) : smoothstep(rMoon - 0.00012, rMoon + 0.00004, m);
  vec3 face = moonCol * (1.0 - maria * 0.14) * 1.5;
  float halo = pow(max(m, 0.0), 220.0) * 0.55 + pow(max(m, 0.0), 24.0) * 0.18;
  if (uStyle == 1) {
    // Anime halo: two flat rings of light.
    halo = step(0.9955, m) * 0.22 + step(0.9935, m) * 0.12;
  }
  col += vec3(1.0, 0.8, 0.9) * halo;
  col = mix(col, face, disc);

  gl_FragColor = vec4(col, 1.0);
}
`;

export function LookSky({ look }: { look: Look }) {
  const { camera } = useThree();
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uTime: { value: 0 },
          uStyle: { value: look === 'anime' ? 1 : look === 'painterly' ? 2 : 0 },
          uMoonDir: { value: new THREE.Vector3(-0.08, 0.56, -1).normalize() },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: true,
      }),
    [look],
  );
  useFrame(({ clock }) => {
    mesh.current?.position.copy(camera.position);
    material.uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh ref={mesh} material={material} renderOrder={1000} frustumCulled={false} userData={{ keep: true }}>
      <sphereGeometry args={[400, 48, 24]} />
    </mesh>
  );
}
