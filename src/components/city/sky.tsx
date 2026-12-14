import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { thunder } from './SoundScape';
import * as THREE from 'three';

/**
 * The night sky for the cinematic pass: a dome that follows the camera with
 * a zenith-to-horizon gradient, the city's light glowing up from the
 * horizon, a rain-heavy cloud layer lit from below, a few stars in the gaps,
 * a moon diffused through the clouds and, rarely, distant lightning.
 *
 * `time.night` (0 = dusk, 1 = late night) is driven by the camera rig; it's
 * what scrolling main street changes.
 */

export interface SkyTime {
  night: number;
}

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  // Direction from the camera (the dome is centred on it).
  vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform float uNight;
uniform float uFlash;
uniform vec3 uHorizon;     // matches the fog, so distant towers melt into it
uniform vec3 uZenithDusk;
uniform vec3 uZenithNight;
uniform vec3 uGlowDusk;
uniform vec3 uGlowNight;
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
  float h = d.y;
  float up = clamp(h, 0.0, 1.0);

  // Gradient: fog-coloured horizon up to a deep zenith.
  vec3 zenith = mix(uZenithDusk, uZenithNight, uNight);
  vec3 col = mix(uHorizon, zenith, smoothstep(0.0, 0.55, up));

  // Light pollution: the city glowing up into the haze at the horizon.
  vec3 glow = mix(uGlowDusk, uGlowNight, uNight);
  col += glow * exp(-up * 9.0) * mix(0.55, 0.38, uNight);

  // Clouds: a flat layer overhead, projected onto the view direction.
  vec2 cuv = d.xz / (up + 0.12) * 1.3 + vec2(uTime * 0.012, uTime * 0.004);
  float n = fbm(cuv);
  float cloud = smoothstep(0.42, 0.78, n) * smoothstep(0.02, 0.2, up);
  // Lit from below by the city: brightest low in the sky, dark overhead.
  vec3 under = glow * (0.32 * exp(-up * 3.0) + 0.04) + zenith * 0.6;
  under += vec3(0.75, 0.8, 1.0) * uFlash * (0.4 + 0.6 * n);
  col = mix(col, under, cloud * 0.85);

  // Stars: only in the gaps, only higher up, fewer as dusk lingers.
  vec3 sp = d * 260.0;
  vec3 cell = floor(sp);
  float s = hash3(cell);
  if (s > 0.9965) {
    float dist = length(fract(sp) - 0.5);
    float twinkle = 0.6 + 0.4 * sin(uTime * (1.5 + s * 40.0) + s * 100.0);
    float star = smoothstep(0.28, 0.0, dist) * twinkle;
    col += vec3(0.85, 0.88, 1.0) * star * (1.0 - cloud) * smoothstep(0.12, 0.45, up) * mix(0.25, 1.0, uNight) * 1.4;
  }

  // Moon: a soft disc whose glow spreads wider behind cloud.
  float m = dot(d, normalize(uMoonDir));
  float cloudAtMoon = smoothstep(0.42, 0.78, n);
  float disc = smoothstep(0.99955, 0.9997, m) * (1.0 - cloudAtMoon * 0.75);
  float halo = pow(max(m, 0.0), 300.0) * 0.22 + pow(max(m, 0.0), 30.0) * 0.08 * (0.5 + cloudAtMoon);
  col += vec3(0.9, 0.92, 1.0) * (disc * 1.25 + halo);

  gl_FragColor = vec4(col, 1.0);
}
`;

export function Sky({ time }: { time: SkyTime }) {
  const { camera, scene } = useThree();
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0.75 },
          uFlash: { value: 0 },
          uHorizon: { value: new THREE.Color('#1c1030') },
          uZenithDusk: { value: new THREE.Color('#2b1a5c') },
          uZenithNight: { value: new THREE.Color('#04030c') },
          uGlowDusk: { value: new THREE.Color('#ff7a59') },
          uGlowNight: { value: new THREE.Color('#a02f70') },
          // Ahead and to the left on the main-street walk (that camera looks along +x).
          uMoonDir: { value: new THREE.Vector3(1, 0.42, -0.42).normalize() },
        },
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        fog: false,
      }),
    [],
  );

  // Lightning: a rare double flicker somewhere in the clouds.
  const flash = useRef({ next: 18 + Math.random() * 20, t: -1 });

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(camera.position);
    const t = clock.elapsedTime;
    const u = material.uniforms;
    u.uTime.value = t;
    u.uNight.value = time.night;
    if (scene.fog) u.uHorizon.value.copy(scene.fog.color);

    const f = flash.current;
    if (t > f.next) {
      f.t = t;
      thunder();
      f.next = t + 25 + Math.random() * 35;
    }
    const since = t - f.t;
    u.uFlash.value =
      since >= 0 && since < 0.6 ? Math.max(0, Math.exp(-since * 14) * 0.9, since > 0.18 ? Math.exp(-(since - 0.18) * 10) * 0.6 : 0) : 0;
  });

  return (
    // Drawn after the opaque scene: at the far plane it then only shades
    // pixels nothing else covered (depth test rejects the rest early).
    <mesh ref={mesh} material={material} renderOrder={1000} frustumCulled={false} userData={{ reflect: true }}>
      {/* Inside the camera's far plane (500); the shader pins it to the far plane anyway. */}
      <sphereGeometry args={[400, 48, 24]} />
    </mesh>
  );
}
