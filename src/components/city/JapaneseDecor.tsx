import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BudgetLight } from './lights';
import { JA_SERIF, mulberry32, textTexture } from './textures';
import { FxOnly, LightPool } from './fx';

/**
 * Code-built set dressing for the Japanese building, drawn from the photos in
 * Inspiration/ (docs/ASSETS.md, "Built in code instead"): chōchin lanterns,
 * neon cloud signs, a cherry tree, a kumiko lattice wall and posters.
 */

type V3 = [number, number, number];

/* ------------------------------------------------------------ chōchin */

/** A ribbed paper lantern with black caps; optional vertical text. */
export function Chochin({
  position,
  height = 0.6,
  color = '#ff4a2a',
  text,
}: {
  position: V3;
  height?: number;
  color?: string;
  text?: string;
}) {
  const geometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const n = 48;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Barrel shape with shallow ribs from the bamboo frame.
      const r = 0.36 * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 0.7) * (1 - 0.035 * Math.abs(Math.sin(t * Math.PI * 11)));
      pts.push(new THREE.Vector2(r, t - 0.5));
    }
    return new THREE.LatheGeometry(pts, 24);
  }, []);
  const map = useMemo(() => {
    if (!text) return null;
    // The lathe wraps u around the lantern; print the text twice so it reads from any side.
    const one = textTexture([{ text, size: 0.32, color: '#1a0a06', font: JA_SERIF, weight: '700' }], {
      width: 128,
      height: 320,
      bg: color,
      vertical: true,
    });
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    const img = one.image as HTMLCanvasElement;
    g.drawImage(img, 64, 0);
    g.drawImage(img, 320, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text, color]);
  return (
    // The lathe starts its texture at +x; turn the printed side to face +z.
    <group position={position} scale={height} rotation-y={-Math.PI / 2}>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={map ? '#ffffff' : color} map={map ?? undefined} toneMapped={false} />
      </mesh>
      {[0.5, -0.5].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.2, 0.2, 0.08, 16]} />
          <meshStandardMaterial color="#141010" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ neon cloud */

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return new THREE.Vector3(cx + r * Math.cos(a), cy + r * Math.sin(a), 0);
  });

/** A neon "auspicious cloud" (瑞雲) sign: a bent glass tube, about 2.4 × 1 units. */
export function NeonCloud({
  position,
  rotation,
  scale = 1,
  color = '#ff3ea5',
}: {
  position: V3;
  rotation?: V3;
  scale?: number;
  color?: string;
}) {
  const geometries = useMemo(() => {
    const d = Math.PI / 180;
    // Outline: left curl, two bumps, right curl, back along the base.
    const outline = [
      ...arc(-1.0, 0.25, 0.25, -90 * d, -270 * d, 10),
      ...arc(-0.55, 0.5, 0.45, 180 * d, 0, 16),
      ...arc(0.35, 0.5, 0.45, 180 * d, 0, 16),
      ...arc(1.0, 0.25, 0.32, 128.7 * d, -51.3 * d, 12),
      new THREE.Vector3(0.6, -0.02, 0),
      new THREE.Vector3(-0.2, 0.0, 0),
    ];
    // Inner spirals, the cloud's signature curls.
    const spiral = (cx: number, cy: number, r0: number) =>
      Array.from({ length: 28 }, (_, i) => {
        const t = i / 27;
        const a = Math.PI * 0.9 - t * Math.PI * 2.2;
        const r = r0 * (1 - 0.75 * t);
        return new THREE.Vector3(cx + r * Math.cos(a), cy + r * Math.sin(a), 0);
      });
    return [
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true, 'centripetal'), 220, 0.035, 6, true),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral(0.35, 0.52, 0.26)), 60, 0.03, 6, false),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral(-0.55, 0.52, 0.22)), 60, 0.03, 6, false),
    ];
  }, []);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------ cherry tree */

/** A cherry tree in bloom, lit from below, shedding petals. */
export function CherryTree({ position, seed = 3 }: { position: V3; seed?: number }) {
  const { branches, blossoms } = useMemo(() => {
    const rand = mulberry32(seed);
    const branches: { from: THREE.Vector3; to: THREE.Vector3; r: number }[] = [];
    const tips: THREE.Vector3[] = [];
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, len);
      branches.push({ from, to, r });
      if (depth === 0) {
        tips.push(to);
        return;
      }
      const kids = depth === 3 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const yaw = (k / kids) * Math.PI * 2 + rand() * 1.2;
        const d = new THREE.Vector3(Math.cos(yaw) * 0.8, 0.7 + rand() * 0.4, Math.sin(yaw) * 0.8).normalize();
        grow(to, d.lerp(dir, 0.35).normalize(), len * (0.62 + rand() * 0.15), r * 0.62, depth - 1);
      }
    };
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 1, 0).normalize(), 2.0, 0.17, 3);
    const blossoms: { p: THREE.Vector3; s: number; c: THREE.Color }[] = [];
    const shades = ['#ffb7d5', '#ff9cc8', '#ffd1e3', '#f78fbf'].map((c) => new THREE.Color(c));
    for (const tip of tips) {
      for (let i = 0; i < 4; i++) {
        blossoms.push({
          p: tip.clone().add(new THREE.Vector3((rand() - 0.5) * 0.9, (rand() - 0.3) * 0.6, (rand() - 0.5) * 0.9)),
          s: 0.32 + rand() * 0.3,
          c: shades[Math.floor(rand() * shades.length)],
        });
      }
    }
    return { branches, blossoms };
  }, [seed]);

  const canopy = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = canopy.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    blossoms.forEach((b, i) => {
      m.compose(b.p, new THREE.Quaternion(), new THREE.Vector3(b.s, b.s * 0.8, b.s));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, b.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [blossoms]);

  return (
    <group position={position}>
      {branches.map((b, i) => {
        const mid = b.from.clone().add(b.to).multiplyScalar(0.5);
        const len = b.from.distanceTo(b.to);
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          b.to.clone().sub(b.from).normalize(),
        );
        return (
          <mesh key={i} position={mid} quaternion={q}>
            <cylinderGeometry args={[b.r * 0.7, b.r, len, 6]} />
            <meshStandardMaterial color="#2a1a1c" roughness={0.9} />
          </mesh>
        );
      })}
      <instancedMesh ref={canopy} args={[undefined, undefined, blossoms.length]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.9} emissive="#ff5fa8" emissiveIntensity={0.35} />
      </instancedMesh>
      <BudgetLight position={[0, 1.2, 0.6]} color="#ff7ab8" intensity={5} distance={6} decay={2} />
      <Petals height={3.6} radius={1.8} />
      <FxOnly>
        <LightPool position={[0, 0.02, 0]} size={4.5} color="#ff7ab8" opacity={0.35} />
      </FxOnly>
    </group>
  );
}

/** Petals drifting down and looping. */
function Petals({ height, radius, count = 90 }: { height: number; radius: number; count?: number }) {
  const ref = useRef<THREE.Points>(null);
  const seeds = useMemo(() => {
    const rand = mulberry32(77);
    return Array.from({ length: count }, () => ({
      a: rand() * Math.PI * 2,
      r: Math.sqrt(rand()) * radius,
      y: rand() * height,
      speed: 0.25 + rand() * 0.25,
      sway: rand() * Math.PI * 2,
    }));
  }, [count, height, radius]);
  const positions = useMemo(() => new Float32Array(count * 3), [count]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      s.y -= s.speed * Math.min(dt, 0.1);
      if (s.y < 0) s.y += height;
      const drift = Math.sin(t * 0.8 + s.sway) * 0.25;
      positions[i * 3] = Math.cos(s.a) * s.r + drift + (height - s.y) * 0.15;
      positions[i * 3 + 1] = s.y + 0.6;
      positions[i * 3 + 2] = Math.sin(s.a) * s.r + drift * 0.5;
    });
    const attr = ref.current?.geometry.getAttribute('position');
    if (attr) attr.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffc4dd" size={0.07} sizeAttenuation transparent opacity={0.9} depthWrite={false} />
    </points>
  );
}

/* ------------------------------------------------------------ kumiko lattice */

/**
 * A kumiko wooden lattice in front of a glowing backdrop of lanterns.
 * Lies in the local x/y plane, facing +z, centred on `position`.
 */
export function KumikoWall({
  position,
  rotation,
  width,
  height,
  cell = 0.3,
}: {
  position: V3;
  rotation?: V3;
  width: number;
  height: number;
  cell?: number;
}) {
  const backdrop = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.round((256 * height) / width);
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, '#3a0f2e');
    bg.addColorStop(1, '#6a1f2a');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    const rand = mulberry32(12);
    for (let i = 0; i < 14; i++) {
      const x = rand() * c.width;
      const y = c.height * (0.25 + rand() * 0.6);
      const r = 14 + rand() * 16;
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 2.4);
      glow.addColorStop(0, rand() > 0.4 ? '#ffb070' : '#ff6a8a');
      glow.addColorStop(0.35, 'rgba(255,120,80,0.55)');
      glow.addColorStop(1, 'rgba(255,80,80,0)');
      g.fillStyle = glow;
      g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [width, height]);

  const bars = useMemo(() => {
    const out: { p: V3; s: V3 }[] = [];
    for (let x = -width / 2; x <= width / 2 + 1e-3; x += cell) out.push({ p: [x, 0, 0.04], s: [0.035, height, 0.05] });
    for (let y = -height / 2; y <= height / 2 + 1e-3; y += cell) out.push({ p: [0, y, 0.04], s: [width, 0.035, 0.05] });
    return out;
  }, [width, height, cell]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    bars.forEach((b, i) => {
      m.compose(new THREE.Vector3(...b.p), new THREE.Quaternion(), new THREE.Vector3(...b.s));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [bars]);

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={backdrop} toneMapped={false} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, bars.length]}>
        <boxGeometry />
        <meshStandardMaterial color="#3b2416" roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

/* ------------------------------------------------------------ posters */

export function Poster({
  position,
  rotation,
  lines,
  bg,
  size = [0.7, 1.0],
}: {
  position: V3;
  rotation?: V3;
  lines: { text: string; size: number; color: string; font?: string; weight?: string }[];
  bg: string;
  size?: [number, number];
}) {
  const tex = useMemo(
    () => textTexture(lines, { width: 280, height: Math.round((280 * size[1]) / size[0]), bg }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(lines), bg, size[0], size[1]],
  );
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={tex} roughness={0.85} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.18} />
    </mesh>
  );
}
