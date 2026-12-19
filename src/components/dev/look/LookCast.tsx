import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Chochin } from '../../city/JapaneseDecor';
import type { V3 } from '../../city/primitives';

/**
 * One original townsfolk character, drawn two ways so they can be compared
 * side by side in the street: a flat 2D anime sprite (an SVG painted with
 * ink lines and one cel shadow, billboarded) and a low-poly 3D chibi of the
 * same design. "Yuzu": a tea-house kid with navy twin buns, an orange happi
 * coat and a paper lantern on a stick.
 */

const INK = '#2a1838';
const HAIR = '#38326e';
const HAIR_HI = '#6d66c4';
const SKIN = '#ffe3d2';
const SKIN_SH = '#f4b9a8';
const COAT = '#ff9a3c';
const COAT_SH = '#d9672a';
const BAND = '#fff4e6';
const DARK = '#2b2440';

/** The sprite, 400 × 640, 2.5 heads tall. */
const SPRITE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 640" width="800" height="1280">
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffd27a" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="iris" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#241a5a"/>
      <stop offset="1" stop-color="#8a5cf0"/>
    </linearGradient>
  </defs>
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <!-- buns and back hair -->
    <circle cx="86" cy="112" r="48" fill="${HAIR}"/>
    <circle cx="314" cy="112" r="48" fill="${HAIR}"/>
    <path d="M70 230 Q60 110 200 88 Q340 110 330 230 L322 300 Q300 250 290 240 L110 240 Q100 250 78 300 Z" fill="${HAIR}"/>
    <!-- legs and sandals -->
    <path d="M162 548 L166 600 L192 600 L194 548 Z" fill="${SKIN}"/>
    <path d="M206 548 L208 600 L234 600 L238 548 Z" fill="${SKIN}"/>
    <path d="M156 598 H198 V614 H156 Z" fill="${DARK}"/>
    <path d="M202 598 H244 V614 H202 Z" fill="${DARK}"/>
    <!-- coat -->
    <path d="M128 352 Q112 450 120 556 L280 556 Q288 450 272 352 Q200 326 128 352 Z" fill="${COAT}"/>
  </g>
  <!-- coat shadow (cel), no outline -->
  <path d="M236 346 Q270 350 272 352 Q288 450 280 556 L238 556 Q258 450 236 346 Z" fill="${COAT_SH}"/>
  <path d="M120 520 L280 520 L280 556 L120 556 Z" fill="${COAT_SH}" opacity="0.45"/>
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <path d="M128 352 Q112 450 120 556 L280 556 Q288 450 272 352"/>
    <!-- collar bands in a V -->
    <path d="M160 340 L200 452 L240 340" stroke="${BAND}" stroke-width="22"/>
    <path d="M148 342 L200 470 L252 342"/>
    <!-- belt -->
    <path d="M124 468 H276 V492 H124 Z" fill="${DARK}"/>
    <!-- hem waves -->
    <path d="M130 536 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0 t24 0" stroke="${BAND}" stroke-width="5"/>
  </g>
  <!-- left arm, hanging -->
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
    <path d="M132 356 Q96 380 86 452 L126 462 Q132 410 150 390 Z" fill="${COAT}"/>
    <circle cx="104" cy="470" r="20" fill="${SKIN}"/>
  </g>
  <!-- lantern on a stick, right hand -->
  <circle cx="352" cy="392" r="80" fill="url(#glow)"/>
  <g stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M314 442 L356 306" fill="none" stroke-width="7"/>
    <path d="M356 306 L356 344" fill="none" stroke-width="4"/>
    <ellipse cx="356" cy="392" rx="36" ry="46" fill="#ffc35a"/>
    <path d="M326 374 Q356 380 386 374 M322 394 Q356 400 390 394 M326 414 Q356 420 386 414" fill="none" stroke="#d9672a" stroke-width="3"/>
    <rect x="336" y="340" width="40" height="10" rx="3" fill="${DARK}"/>
    <rect x="336" y="434" width="40" height="10" rx="3" fill="${DARK}"/>
  </g>
  <ellipse cx="346" cy="380" rx="12" ry="16" fill="#fff6d8" opacity="0.8"/>
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
    <path d="M268 356 Q300 368 316 420 L284 436 Q274 400 252 386 Z" fill="${COAT}"/>
    <circle cx="312" cy="438" r="20" fill="${SKIN}"/>
  </g>
  <!-- head -->
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="200" cy="218" rx="120" ry="110" fill="${SKIN}"/>
  </g>
  <!-- shade under the fringe -->
  <path d="M90 196 Q200 160 310 196 Q300 222 200 214 Q100 222 90 196 Z" fill="${SKIN_SH}" opacity="0.7"/>
  <!-- eyes -->
  <g stroke="${INK}" stroke-width="6">
    <ellipse cx="150" cy="238" rx="23" ry="31" fill="url(#iris)"/>
    <ellipse cx="250" cy="238" rx="23" ry="31" fill="url(#iris)"/>
  </g>
  <circle cx="142" cy="224" r="9" fill="#fff"/>
  <circle cx="242" cy="224" r="9" fill="#fff"/>
  <circle cx="158" cy="252" r="4" fill="#fff"/>
  <circle cx="258" cy="252" r="4" fill="#fff"/>
  <path d="M124 200 Q150 190 172 198 M228 198 Q250 190 276 200" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <!-- blush, mouth -->
  <ellipse cx="118" cy="276" rx="22" ry="10" fill="#ff7fa0" opacity="0.55"/>
  <ellipse cx="282" cy="276" rx="22" ry="10" fill="#ff7fa0" opacity="0.55"/>
  <path d="M186 278 Q200 296 214 278 Q200 284 186 278 Z" fill="#c2405a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <!-- fringe -->
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
    <path d="M78 232 Q74 106 200 96 Q326 106 322 232 Q306 176 280 160 Q274 196 246 200 Q244 168 222 152 Q212 190 184 196 Q180 164 160 156 Q138 190 118 204 Q104 178 98 196 Q88 210 78 232 Z" fill="${HAIR}"/>
    <path d="M80 220 Q70 280 92 318 Q100 286 104 250 Z" fill="${HAIR}"/>
    <path d="M320 220 Q330 280 308 318 Q300 286 296 250 Z" fill="${HAIR}"/>
  </g>
  <path d="M120 130 Q170 110 210 116" stroke="${HAIR_HI}" stroke-width="9" fill="none" stroke-linecap="round"/>
  <path d="M70 100 Q80 80 100 76" stroke="${HAIR_HI}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M300 76 Q320 80 330 100" stroke="${HAIR_HI}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <!-- hair ties -->
  <g stroke="${INK}" stroke-width="5">
    <rect x="112" y="136" width="22" height="16" rx="5" fill="#ff5a8a" transform="rotate(-35 123 144)"/>
    <rect x="266" y="136" width="22" height="16" rx="5" fill="#ff5a8a" transform="rotate(35 277 144)"/>
  </g>
</svg>`;

function useSpriteTexture() {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 1280;
      c.getContext('2d')!.drawImage(img, 0, 0, 800, 1280);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex(t);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SPRITE_SVG)}`;
  }, []);
  return tex;
}

/** The 2D sprite: a camera-facing card (turns about y only), with a soft contact shadow. */
export function SpriteYuzu({ position, height = 1.15 }: { position: V3; height?: number }) {
  const tex = useSpriteTexture();
  const card = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  useFrame(({ clock }) => {
    const g = card.current;
    if (!g) return;
    const p = g.getWorldPosition(new THREE.Vector3());
    g.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    // A little hop-and-breathe idle, squash and stretch like 2D animation.
    const t = clock.elapsedTime;
    const b = Math.abs(Math.sin(t * 2.2));
    if (body.current) {
      body.current.scale.set(1 + (1 - b) * 0.03, 1 - (1 - b) * 0.03, 1);
      body.current.position.y = (height / 2) * body.current.scale.y + b * 0.03;
    }
  });
  const w = height * 0.625;
  return (
    <group position={position}>
      <Shadow />
      <group ref={card}>
        {tex && (
          <mesh ref={body} position-y={height / 2} userData={{ sprite: true }}>
            <planeGeometry args={[w, height]} />
            <meshBasicMaterial map={tex} alphaTest={0.5} transparent={false} toneMapped color="#f4e8ff" side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
      <pointLight position={[0.35, 0.75, 0.1]} color="#ffb860" intensity={0.08} distance={1.0} decay={2} />
    </group>
  );
}

function Shadow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(10,4,20,0.65)');
    grd.addColorStop(1, 'rgba(10,4,20,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.012} userData={{ noInk: true }}>
      <planeGeometry args={[0.8, 0.5]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

/** The 3D chibi: big head, tiny body, about 300 triangles a part, flat-shaded. */
export function ChibiYuzu({ position, height = 1.15 }: { position: V3; height?: number }) {
  const mats = useMemo(() => {
    const s = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...o });
    return {
      hair: s(HAIR, { roughness: 0.5, flatShading: false }),
      // A touch of self-light, as game characters usually get, so they read at night and under AO.
      skin: s(SKIN, { flatShading: false, emissive: SKIN, emissiveIntensity: 0.22 }),
      coat: s(COAT, { emissive: COAT, emissiveIntensity: 0.12 }),
      band: s(BAND),
      dark: s(DARK),
      eye: s('#2a1f62', { roughness: 0.2, flatShading: false }),
      shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      blush: new THREE.MeshBasicMaterial({ color: '#ff8fb0', transparent: true, opacity: 0.6 }),
      tie: s('#ff5a8a'),
    };
  }, []);
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (root.current) root.current.position.y = Math.abs(Math.sin(t * 2.2 + 1)) * 0.025;
    if (head.current) head.current.rotation.z = Math.sin(t * 1.1) * 0.06;
  });
  const k = height / 1.15;
  // Head centre at 0.78, radius 0.3: the head is ~55% of the height.
  const onHead = (dir: V3, r = 0.3) => new THREE.Vector3(...dir).normalize().multiplyScalar(r).toArray() as V3;
  return (
    <group position={position}>
      <Shadow />
      <group ref={root} scale={k} rotation-y={-0.25}>
        {/* Legs and sandals. */}
        {[-0.06, 0.06].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.1, 0]} material={mats.skin}>
              <cylinderGeometry args={[0.04, 0.035, 0.16, 8]} />
            </mesh>
            <mesh position={[x, 0.02, 0.02]} material={mats.dark}>
              <boxGeometry args={[0.08, 0.035, 0.14]} />
            </mesh>
          </group>
        ))}
        {/* Coat: a flared barrel, with belt, collar and hem band. */}
        <mesh position={[0, 0.33, 0]} material={mats.coat}>
          <cylinderGeometry args={[0.13, 0.19, 0.34, 10]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={mats.dark}>
          <cylinderGeometry args={[0.172, 0.176, 0.05, 10]} />
        </mesh>
        <mesh position={[0, 0.175, 0]} material={mats.band}>
          <cylinderGeometry args={[0.188, 0.192, 0.025, 10]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.045, 0.43, 0.115]} rotation={[0.25, 0, s * 0.45]} material={mats.band}>
            <boxGeometry args={[0.035, 0.17, 0.02]} />
          </mesh>
        ))}
        {/* Arms: one hanging, one raised holding the lantern pole. */}
        <mesh position={[-0.17, 0.38, 0]} rotation-z={-0.5} material={mats.coat}>
          <cylinderGeometry args={[0.045, 0.07, 0.2, 8]} />
        </mesh>
        <mesh position={[-0.22, 0.28, 0]} material={mats.skin}>
          <sphereGeometry args={[0.04, 8, 6]} />
        </mesh>
        <mesh position={[0.18, 0.42, 0.04]} rotation={[0.3, 0, 0.9]} material={mats.coat}>
          <cylinderGeometry args={[0.045, 0.07, 0.2, 8]} />
        </mesh>
        <mesh position={[0.26, 0.46, 0.08]} material={mats.skin}>
          <sphereGeometry args={[0.04, 8, 6]} />
        </mesh>
        <mesh position={[0.31, 0.62, 0.08]} rotation-z={-0.3} material={mats.dark}>
          <cylinderGeometry args={[0.01, 0.01, 0.4, 5]} />
        </mesh>
        <Chochin position={[0.38, 0.66, 0.08]} height={0.16} color="#ffc35a" />
        <pointLight position={[0.5, 0.66, 0.1]} color="#ffb860" intensity={0.08} distance={1.2} decay={2} />
        {/* Head. */}
        <group ref={head} position={[0, 0.78, 0]}>
          <mesh material={mats.skin} scale={[1.05, 0.95, 0.95]}>
            <icosahedronGeometry args={[0.3, 2]} />
          </mesh>
          {/* Hair: a cap tilted back, a fringe of locks over the brow, side locks, buns with ties. */}
          <mesh material={mats.hair} position={[0, 0.02, -0.02]} rotation-x={-0.3} scale={[1.08, 1.02, 1.04]}>
            <sphereGeometry args={[0.31, 20, 12, 0, Math.PI * 2, 0, 1.8]} />
          </mesh>
          {[-0.2, -0.1, 0, 0.1, 0.2].map((x, i) => (
            <mesh key={x} material={mats.hair} position={[x, 0.1 - Math.abs(x) * 0.25, Math.sqrt(0.098 - x * x) + 0.005]} rotation={[Math.PI + 0.35, 0, (i - 2) * 0.18]}>
              <coneGeometry args={[0.07, 0.17, 6]} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh material={mats.hair} position={[s * 0.27, -0.06, 0.02]} rotation-z={s * 0.1}>
                <capsuleGeometry args={[0.05, 0.18, 3, 6]} />
              </mesh>
              <mesh material={mats.hair} position={[s * 0.25, 0.24, -0.04]}>
                <icosahedronGeometry args={[0.12, 1]} />
              </mesh>
              <mesh material={mats.tie} position={[s * 0.19, 0.19, -0.02]} rotation-z={s * 0.6}>
                <boxGeometry args={[0.06, 0.04, 0.05]} />
              </mesh>
            </group>
          ))}
          {/* Face: big eyes with two shines, blush, a small smile. */}
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh material={mats.eye} position={onHead([s * 0.33, -0.12, 0.94], 0.272)} scale={[0.055, 0.075, 0.03]}>
                <sphereGeometry args={[1, 12, 8]} />
              </mesh>
              <mesh material={mats.shine} position={onHead([s * 0.33 - 0.06, -0.04, 0.94], 0.3)} scale={0.018}>
                <sphereGeometry args={[1, 8, 6]} />
              </mesh>
              <mesh material={mats.blush} position={onHead([s * 0.56, -0.36, 0.78], 0.285)} rotation-y={s * 0.6} scale={[0.05, 0.022, 0.01]}>
                <sphereGeometry args={[1, 10, 6]} />
              </mesh>
            </group>
          ))}
          <mesh position={onHead([0, -0.42, 0.9], 0.277)} rotation={[0.45, 0, Math.PI]} material={mats.dark}>
            <torusGeometry args={[0.03, 0.008, 4, 10, Math.PI]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
