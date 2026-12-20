import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * The night sky for the cinematic pass, painted like an anime background
 * (docs/DESIGN.md §12a, style A; from the look samples' LookSky): a dome that
 * follows the camera, banded from a pink horizon through violet to deep
 * indigo overhead, hard-edged cel clouds with lit rims and darker bellies,
 * stars in the gaps, and a big warm moon with two flat rings of halo.
 *
 * `time.night` (0 = dusk, 1 = late night) is driven by the camera rig; it's
 * what scrolling main street changes: the sky deepens and the clouds dim.
 */

export interface SkyTime {
  night: number;
}

/** Where the moon is: a little above the rooftops, just right of straight down main street (that camera looks along +x), so the walk ends under it. */
export const MOON_DIR = new THREE.Vector3(1, 0.42, 0.07).normalize();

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
uniform vec3 uHorizon;     // matches the fog, so distant towers melt into it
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

  // Pink horizon, violet middle, deep indigo overhead, in painted bands.
  // Late night is a little deeper and less pink than dusk.
  vec3 horizon = mix(vec3(1.0, 0.5, 0.6), vec3(0.86, 0.36, 0.6), uNight);
  vec3 midSky = mix(vec3(0.48, 0.2, 0.66), vec3(0.36, 0.14, 0.58), uNight);
  vec3 zenith = mix(vec3(0.12, 0.07, 0.3), vec3(0.06, 0.035, 0.19), uNight);
  float b = floor(smoothstep(0.0, 0.7, up) * 6.0) / 6.0;
  vec3 col = mix(mix(horizon, midSky, smoothstep(0.0, 0.35, b)), zenith, smoothstep(0.3, 1.0, b));

  // Moon: big (about 4.5 degrees across) and a little warm.
  vec3 md = normalize(uMoonDir);
  float m = dot(d, md);
  vec3 moonCol = vec3(1.0, 0.95, 0.86);

  // Cel clouds: a layer projected onto the view direction, drifting slowly;
  // a hard edge, a lit rim on top, a darker belly.
  vec2 cuv = d.xz / (up + 0.1) * 0.9 + vec2(uTime * 0.008, 0.0);
  float n = fbm(cuv);
  float cloud = step(0.56, n) * smoothstep(0.02, 0.06, up);
  float rim = step(0.56, fbm(cuv + vec2(0.0, -0.05)));
  vec3 lit = mix(vec3(1.0, 0.62, 0.82), vec3(0.86, 0.48, 0.74), uNight);
  vec3 dark = mix(vec3(0.34, 0.16, 0.48), vec3(0.24, 0.11, 0.38), uNight);
  vec3 cloudCol = mix(lit, dark, step(0.66, n));
  cloudCol = mix(vec3(1.0, 0.86, 0.94), cloudCol, rim);
  // Clouds near the moon catch its light.
  cloudCol += moonCol * pow(max(m, 0.0), 40.0) * 0.6;
  col = mix(col, cloudCol, cloud * 0.92);

  // Stars in the gaps, higher up, more of them late at night.
  vec3 sp = d * 220.0;
  float s = hash3(floor(sp));
  if (s > 0.996) {
    float dist = length(fract(sp) - 0.5);
    float tw = 0.6 + 0.4 * sin(uTime * (1.5 + s * 30.0) + s * 90.0);
    col += vec3(1.0, 0.92, 1.0) * smoothstep(0.3, 0.0, dist) * tw * (1.0 - cloud) * smoothstep(0.2, 0.5, up) * mix(0.8, 1.6, uNight);
  }

  // Moon disc and halo rings, drawn over the clouds (it's in front in the painting).
  float disc = step(0.9969, m);
  vec2 mp = (d - md * m).xy * 40.0;
  float maria = smoothstep(0.55, 0.75, fbm(mp * 1.3 + 3.0));
  vec3 face = moonCol * (1.0 - maria * 0.14) * 1.5;
  float halo = step(0.9955, m) * 0.22 + step(0.9935, m) * 0.12;
  col += vec3(1.0, 0.8, 0.9) * halo;
  col = mix(col, face, disc);

  // At and below the horizon, the haze: distant towers melt into it.
  col = mix(uHorizon, col, smoothstep(-0.02, 0.05, d.y));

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
          uHorizon: { value: new THREE.Color('#4a2a6a') },
          uMoonDir: { value: MOON_DIR.clone() },
        },
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        fog: false,
      }),
    [],
  );

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(camera.position);
    const u = material.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uNight.value = time.night;
    if (scene.fog) u.uHorizon.value.copy(scene.fog.color);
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
