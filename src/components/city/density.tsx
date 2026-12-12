import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CityLayout } from '../../data/layout';
import { JA_SANS, mulberry32, windowTexture } from './textures';
import { FxOnly, LightPool } from './fx';

/**
 * City density: the filler buildings between the hero blocks, a distant
 * skyline, rooftop clutter, neon signs, billboards and street lamps.
 * Everything here is instanced: a dozen draw calls for the whole city.
 */

/* ================================================================ placement */

export interface Filler {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/**
 * Filler building footprints. The first random draws match the original
 * FillerCity exactly, so the city keeps its shape; decor uses its own seed.
 */
export function placeFillers(layout: CityLayout, count: number): Filler[] {
  const rand = mulberry32(1337);
  const occupied = (x: number, z: number, r: number) =>
    (Math.abs(z) < 3 + r && x > layout.mainStreet.x0 - 2 && x < layout.mainStreet.x1 + 2) ||
    // Keep a plaza around each hero building so it reads clearly; the market
    // street in front of each district needs room too.
    layout.blocks.some((b) => {
      if (Math.abs(b.x - x) >= b.w / 2 + r + 3) return false;
      // Market buildings are seen from the south (+z), so keep a long
      // corridor clear in front of them for the street-level cameras.
      if (b.district === 'market') return z > b.z - b.d / 2 - r - 3 && z < b.z + 26 + r;
      return Math.abs(b.z - z) < b.d / 2 + r + 7;
    });

  const out: Filler[] = [];
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const x = (rand() - 0.5) * 110;
    const z = (rand() - 0.5) * 90;
    const w = 2 + rand() * 3;
    if (occupied(x, z, w / 2)) continue;
    const h = 2 + Math.pow(rand(), 2) * 16;
    out.push({ x, z, w, h, d: 2 + rand() * 3 });
  }
  return out;
}

/* ================================================================ windows */

/**
 * Instanced boxes share one window texture; this sizes it per face from the
 * instance's scale (one tile per 4×8 units, like the hero blocks), offsets
 * it per building, and keeps roofs dark.
 */
function patchWindowUvs(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #if defined( USE_INSTANCING ) && defined( USE_EMISSIVEMAP )
        vec3 iScale = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
        float faceW = abs( normal.x ) > 0.5 ? iScale.z : iScale.x;
        vec2 jitter = floor( fract( instanceMatrix[3].xz * 0.1373 ) * 8.0 ) / 8.0;
        vEmissiveMapUv = abs( normal.y ) > 0.5 ? vec2( 0.01 ) : uv * vec2( faceW / 4.0, iScale.y / 8.0 ) + jitter;
      #endif`,
    );
  };
  material.customProgramCacheKey = () => 'instanced-windows';
}

function windowMaterial(seed: number, emissive: string, intensity: number, color = '#0a0812') {
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveMap: windowTexture(seed),
    emissiveIntensity: intensity,
    roughness: 0.85,
  });
  patchWindowUvs(m);
  return m;
}

/** Fills an InstancedMesh from a list of boxes. */
function useBoxes(ref: React.RefObject<THREE.InstancedMesh | null>, boxes: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry?: number }[]) {
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    boxes.forEach((b, i) => {
      q.setFromEuler(e.set(0, b.ry ?? 0, 0));
      m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.sx, b.sy, b.sz));
      mesh.setMatrixAt(i, m);
    });
    mesh.count = boxes.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, boxes]);
}

function Boxes({ boxes, material }: { boxes: Parameters<typeof useBoxes>[1]; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useBoxes(ref, boxes);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, boxes.length)]} material={material}>
      <boxGeometry />
    </instancedMesh>
  );
}

/* ================================================================ buildings */

/** Three window palettes so the filler city isn't one uniform yellow. */
const PALETTES = [
  { seed: 7, emissive: '#ffffff', intensity: 0.5 },
  { seed: 11, emissive: '#a9c8ff', intensity: 0.55 },
  { seed: 13, emissive: '#ffb0d8', intensity: 0.45 },
];

function FillerBuildings({ fillers }: { fillers: Filler[] }) {
  const groups = useMemo(() => {
    const rand = mulberry32(4242);
    const sets = PALETTES.map(() => [] as Parameters<typeof useBoxes>[1]);
    for (const f of fillers) {
      const set = sets[Math.floor(rand() * sets.length)];
      set.push({ x: f.x, y: f.h / 2, z: f.z, sx: f.w, sy: f.h, sz: f.d });
      // Tall buildings sometimes step back into a narrower crown.
      if (f.h > 9 && rand() < 0.5) {
        const ch = f.h * (0.18 + rand() * 0.2);
        set.push({ x: f.x, y: f.h + ch / 2, z: f.z, sx: f.w * 0.62, sy: ch, sz: f.d * 0.62 });
      }
    }
    return sets;
  }, [fillers]);
  const materials = useMemo(() => PALETTES.map((p) => windowMaterial(p.seed, p.emissive, p.intensity)), []);
  return (
    <>
      {groups.map((boxes, i) => (
        <Boxes key={i} boxes={boxes} material={materials[i]} />
      ))}
    </>
  );
}

/** Roof clutter: AC units, water tanks and antennas with blinking beacons. */
function Rooftops({ fillers }: { fillers: Filler[] }) {
  const { units, tanks, masts, beacons } = useMemo(() => {
    const rand = mulberry32(99);
    const units: Parameters<typeof useBoxes>[1] = [];
    const tanks: Parameters<typeof useBoxes>[1] = [];
    const masts: Parameters<typeof useBoxes>[1] = [];
    const beacons: [Parameters<typeof useBoxes>[1], Parameters<typeof useBoxes>[1]] = [[], []];
    for (const f of fillers) {
      const n = Math.floor(rand() * 4);
      for (let i = 0; i < n; i++) {
        const s = 0.3 + rand() * 0.4;
        units.push({
          x: f.x + (rand() - 0.5) * (f.w - s),
          y: f.h + s * 0.35,
          z: f.z + (rand() - 0.5) * (f.d - s),
          sx: s,
          sy: s * 0.7,
          sz: s * 0.8,
          ry: Math.floor(rand() * 4) * (Math.PI / 2),
        });
      }
      if (rand() < 0.25) {
        tanks.push({ x: f.x + (rand() - 0.5) * f.w * 0.4, y: f.h + 0.6, z: f.z + (rand() - 0.5) * f.d * 0.4, sx: 0.8, sy: 1.2, sz: 0.8 });
      }
      if (f.h > 8 && rand() < 0.45) {
        const mh = 1.5 + rand() * 3;
        const x = f.x + (rand() - 0.5) * f.w * 0.5;
        const z = f.z + (rand() - 0.5) * f.d * 0.5;
        masts.push({ x, y: f.h + mh / 2, z, sx: 0.06, sy: mh, sz: 0.06 });
        beacons[masts.length % 2].push({ x, y: f.h + mh + 0.08, z, sx: 0.16, sy: 0.16, sz: 0.16 });
      }
    }
    return { units, tanks, masts, beacons };
  }, [fillers]);

  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d1a2a', roughness: 0.6, metalness: 0.4 }), []);
  const tankMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a2233', roughness: 0.8 }), []);
  const blink = useMemo(
    () => [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#ff2a3a', toneMapped: false })),
    [],
  );
  useFrame(({ clock }) => {
    // Two groups blinking out of step, like real aircraft-warning lights.
    const t = clock.elapsedTime;
    blink.forEach((m, i) => {
      const on = Math.sin(t * 2.2 + i * Math.PI) > 0.2;
      m.color.setRGB(on ? 3 : 0.15, on ? 0.25 : 0.01, on ? 0.35 : 0.02);
    });
  });

  const tankRef = useRef<THREE.InstancedMesh>(null);
  useBoxes(tankRef, tanks);
  return (
    <>
      <Boxes boxes={units} material={metal} />
      <Boxes boxes={masts} material={metal} />
      <instancedMesh ref={tankRef} args={[undefined, undefined, Math.max(1, tanks.length)]} material={tankMat}>
        <cylinderGeometry args={[0.5, 0.5, 1, 12]} />
      </instancedMesh>
      <Boxes boxes={beacons[0]} material={blink[0]} />
      <Boxes boxes={beacons[1]} material={blink[1]} />
    </>
  );
}

/* ================================================================ skyline */

/**
 * A ring of tall, dim towers far beyond the city, so street-level views end
 * in skyline instead of empty sky. The sector the overview camera sits in
 * (+x +z) stays clear so nothing comes between it and the city.
 */
function Skyline({ count }: { count: number }) {
  const boxes = useMemo(() => {
    const rand = mulberry32(555);
    const camDir = new THREE.Vector2(1, 1).normalize();
    const out: Parameters<typeof useBoxes>[1] = [];
    for (let tries = 0; out.length < count && tries < count * 10; tries++) {
      const a = rand() * Math.PI * 2;
      const dir = new THREE.Vector2(Math.cos(a), Math.sin(a));
      if (dir.dot(camDir) > 0.55) continue;
      const r = 72 + rand() * 80;
      const w = 4 + rand() * 7;
      const h = 12 + Math.pow(rand(), 1.6) * 42;
      out.push({ x: dir.x * r, y: h / 2, z: dir.y * r, sx: w, sy: h, sz: 4 + rand() * 7 });
    }
    return out;
  }, [count]);
  const material = useMemo(() => windowMaterial(21, '#c9b8ff', 0.4, '#07060d'), []);
  return <Boxes boxes={boxes} material={material} />;
}

/* ================================================================ signs */

const H_SIGNS = [
  'ラーメン', 'カラオケ', '居酒屋', '寿司', '喫茶', 'ホテル', '薬局', '焼き鳥',
  'BAR', 'NOODLES', '24H', 'OPEN', 'CAFE', 'ARCADE', '書店', '電脳',
];
const V_SIGNS = ['ラーメン', '居酒屋', '寿司', '酒', '薬局', '本屋', '焼肉', '銭湯'];
const SIGN_COLORS = ['#ff3ea5', '#3df2ff', '#ffc857', '#b04dff', '#46ff9a', '#ff5a2a', '#6b8bff'];

/** Atlas of glowing sign faces (white text on dark, tinted per instance). */
function signAtlas(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  const cell = (x: number, y: number, w: number, h: number, text: string, vertical: boolean) => {
    g.fillStyle = '#0d0a14';
    g.fillRect(x + 4, y + 4, w - 8, h - 8);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 5;
    g.strokeRect(x + 12, y + 12, w - 24, h - 24);
    g.fillStyle = '#ffffff';
    g.shadowColor = '#ffffff';
    g.shadowBlur = 14;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (vertical) {
      const chars = [...text];
      const size = Math.min(w * 0.62, (h - 60) / chars.length);
      g.font = `700 ${size}px ${JA_SANS}`;
      chars.forEach((ch, i) => {
        g.fillText(ch, x + w / 2, y + h / 2 + (i - (chars.length - 1) / 2) * size * 1.05);
      });
    } else {
      let size = h * 0.55;
      g.font = `700 ${size}px ${JA_SANS}`;
      const tw = g.measureText(text).width;
      if (tw > w - 70) size *= (w - 70) / tw;
      g.font = `700 ${size}px ${JA_SANS}`;
      g.fillText(text, x + w / 2, y + h / 2 + size * 0.04);
    }
    g.shadowBlur = 0;
  };
  // Top half: 16 horizontal cells (2 × 8, 512 × 64). Bottom half: 8 vertical (8 × 1, 128 × 512).
  H_SIGNS.forEach((t, i) => cell((i % 2) * 512, Math.floor(i / 2) * 64, 512, 64, t, false));
  V_SIGNS.forEach((t, i) => cell(i * 128, 512, 128, 512, t, true));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const signVertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aCell;   // atlas rect: x, y, w, h (0..1)
attribute vec3 aTint;
attribute vec2 aFlicker; // on, rate
uniform float uTime;
varying vec2 vUv;
varying vec3 vTint;
varying float vBright;
void main() {
  vUv = aCell.xy + uv * aCell.zw;
  vTint = aTint;
  vBright = 1.0;
  if (aFlicker.x > 0.5) {
    float n = fract(sin(floor(uTime * aFlicker.y) * 12.9898 + aFlicker.y) * 43758.5453);
    vBright = n < 0.18 ? 0.12 : 1.0;
  }
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const signFragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec3 vTint;
varying float vBright;
void main() {
  vec3 t = texture2D(uAtlas, vUv).rgb;
  // White strokes glow in the tint; the dark backing stays a dark tinted panel.
  vec3 c = mix(vec3(0.012, 0.008, 0.02), vTint * 2.4 * vBright, t.r);
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
}
`;

interface Sign {
  x: number;
  y: number;
  z: number;
  ry: number;
  w: number;
  h: number;
  cell: [number, number, number, number];
  tint: THREE.Color;
  flicker: [number, number];
}

function hCell(i: number): [number, number, number, number] {
  // Texture v runs bottom-up: row r of 8 at the top of the canvas.
  return [(i % 2) * 0.5, 1 - (Math.floor(i / 2) + 1) / 16, 0.5, 1 / 16];
}
function vCell(i: number): [number, number, number, number] {
  return [i / 8, 0, 1 / 8, 0.5];
}

function placeSigns(fillers: Filler[]): { signs: Sign[]; boards: Sign[] } {
  const rand = mulberry32(31337);
  const signs: Sign[] = [];
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  for (const f of fillers) {
    if (f.h < 3.5 || rand() > 0.6) continue;
    const tint = new THREE.Color(pick(SIGN_COLORS));
    const flicker: [number, number] = rand() < 0.12 ? [1, 6 + rand() * 10] : [0, 0];
    // Most signs face +z (the street cameras) or +x (main street / overview).
    const faceX = rand() < 0.35;
    const vertical = rand() < 0.5;
    const top = Math.min(f.h - 0.6, 9);
    if (vertical) {
      const h = Math.min(2.8, top - 0.8);
      if (h < 1.2) continue;
      const w = h / 4;
      const y = 0.8 + h / 2 + rand() * Math.max(0, top - h - 0.8);
      if (rand() < 0.5) {
        // Projecting blade sign at the front corner, seen down the street:
        // two single-sided faces back to back so neither reads mirrored.
        const x = f.x + (rand() < 0.5 ? -1 : 1) * (f.w / 2 - 0.25);
        const cell = vCell(Math.floor(rand() * V_SIGNS.length));
        const z = f.z + f.d / 2 + w / 2 + 0.05;
        signs.push({ x: x + 0.01, y, z, ry: Math.PI / 2, w, h, cell, tint, flicker });
        signs.push({ x: x - 0.01, y, z, ry: -Math.PI / 2, w, h, cell, tint, flicker });
      } else if (faceX) {
        signs.push({ x: f.x + f.w / 2 + 0.04, y, z: f.z + (rand() - 0.5) * (f.d - w), ry: Math.PI / 2, w, h, cell: vCell(Math.floor(rand() * V_SIGNS.length)), tint, flicker });
      } else {
        signs.push({ x: f.x + (rand() - 0.5) * (f.w - w), y, z: f.z + f.d / 2 + 0.04, ry: 0, w, h, cell: vCell(Math.floor(rand() * V_SIGNS.length)), tint, flicker });
      }
    } else {
      const span = faceX ? f.d : f.w;
      const w = Math.min(span * 0.85, 3.2);
      const h = w / 8;
      const y = 1.2 + rand() * Math.max(0, top - 1.6);
      const cell = hCell(Math.floor(rand() * H_SIGNS.length));
      if (faceX) signs.push({ x: f.x + f.w / 2 + 0.04, y, z: f.z, ry: Math.PI / 2, w, h, cell, tint, flicker });
      else signs.push({ x: f.x, y, z: f.z + f.d / 2 + 0.04, ry: 0, w, h, cell, tint, flicker });
    }
  }

  // Billboards: big screens high on a few of the tallest buildings.
  const tall = [...fillers].filter((f) => f.h > 10).sort((a, b) => b.h - a.h).slice(0, 6);
  const boards: Sign[] = tall.map((f, i) => {
    const faceX = i % 2 === 1;
    const span = faceX ? f.d : f.w;
    const w = Math.max(2.4, span * 0.9);
    const h = w * 0.56;
    const y = f.h - h / 2 - 0.4;
    const cell = hCell(Math.floor(rand() * H_SIGNS.length));
    const tint = new THREE.Color(SIGN_COLORS[i % SIGN_COLORS.length]);
    return faceX
      ? { x: f.x + f.w / 2 + 0.05, y, z: f.z, ry: Math.PI / 2, w, h, cell, tint, flicker: [0, i] }
      : { x: f.x, y, z: f.z + f.d / 2 + 0.05, ry: 0, w, h, cell, tint, flicker: [0, i] };
  });
  return { signs, boards };
}

/** Writes sign instances into an InstancedMesh with the sign attributes. */
function useSignInstances(ref: React.RefObject<THREE.InstancedMesh | null>, list: Sign[]) {
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const cells = new Float32Array(list.length * 4);
    const tints = new Float32Array(list.length * 3);
    const flick = new Float32Array(list.length * 2);
    list.forEach((s, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry);
      m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.w, s.h, 1));
      mesh.setMatrixAt(i, m);
      cells.set(s.cell, i * 4);
      tints.set([s.tint.r, s.tint.g, s.tint.b], i * 3);
      flick.set(s.flicker, i * 2);
    });
    const geo = mesh.geometry;
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 4));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    geo.setAttribute('aFlicker', new THREE.InstancedBufferAttribute(flick, 2));
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, list]);
}

const boardFragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uAtlas;
uniform float uTime;
varying vec2 vUv;
varying vec2 vLocal;
varying vec3 vTint;
varying float vPhase;
void main() {
  float t = uTime * 0.35 + vPhase * 1.7;
  // Slow gradient sweep in the board's colour and its complement.
  vec3 a = vTint;
  vec3 b = vec3(1.0) - vTint * 0.8;
  vec3 bg = mix(a, b, 0.5 + 0.5 * sin(vLocal.x * 3.0 + t * 2.0 + vLocal.y * 2.0)) * 0.35;
  // The ad: one sign from the atlas, cycling every few seconds.
  float slot = floor(mod(t * 0.4, 8.0));
  float idx = mod(slot * 3.0 + vPhase, 16.0);
  vec2 cellOrigin = vec2(mod(idx, 2.0) * 0.5, 1.0 - (floor(idx / 2.0) + 1.0) / 16.0);
  vec2 inner = (vLocal - vec2(0.05, 0.3)) / vec2(0.9, 0.4);
  float text = 0.0;
  if (inner.x > 0.0 && inner.x < 1.0 && inner.y > 0.0 && inner.y < 1.0) {
    text = texture2D(uAtlas, cellOrigin + inner * vec2(0.5, 1.0 / 16.0)).r;
  }
  float scan = 0.85 + 0.15 * sin(vLocal.y * 220.0);
  vec3 c = (bg + vec3(text) * 1.6) * scan * 2.0;
  // Dark bezel.
  vec2 e = min(vLocal, 1.0 - vLocal);
  c *= step(0.02, min(e.x, e.y * 1.6));
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
}
`;
const boardVertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 aCell;
attribute vec3 aTint;
attribute vec2 aFlicker;
varying vec2 vUv;
varying vec2 vLocal;
varying vec3 vTint;
varying float vPhase;
void main() {
  vUv = aCell.xy + uv * aCell.zw;
  vLocal = uv;
  vTint = aTint;
  vPhase = aFlicker.y;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

function signMaterial(vertexShader: string, fragmentShader: string, atlas: THREE.Texture) {
  const m = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uAtlas: { value: null }, uTime: { value: 0 } }]),
    fog: true,
  });
  m.uniforms.uAtlas.value = atlas;
  return m;
}

function Signs({ fillers }: { fillers: Filler[] }) {
  const { signs, boards } = useMemo(() => placeSigns(fillers), [fillers]);
  const atlas = useMemo(() => signAtlas(), []);
  const [signMat, boardMat] = useMemo(() => {
    return [signMaterial(signVertex, signFragment, atlas), signMaterial(boardVertex, boardFragment, atlas)];
  }, [atlas]);
  useFrame(({ clock }) => {
    signMat.uniforms.uTime.value = clock.elapsedTime;
    boardMat.uniforms.uTime.value = clock.elapsedTime;
  });
  const signRef = useRef<THREE.InstancedMesh>(null);
  const boardRef = useRef<THREE.InstancedMesh>(null);
  useSignInstances(signRef, signs);
  useSignInstances(boardRef, boards);
  return (
    <>
      <instancedMesh ref={signRef} args={[undefined, undefined, Math.max(1, signs.length)]} material={signMat} frustumCulled={false}>
        <planeGeometry />
      </instancedMesh>
      <instancedMesh ref={boardRef} args={[undefined, undefined, Math.max(1, boards.length)]} material={boardMat} frustumCulled={false}>
        <planeGeometry />
      </instancedMesh>
    </>
  );
}

/* ================================================================ street lamps */

function StreetLamps({ layout }: { layout: CityLayout }) {
  const { x0, x1 } = layout.mainStreet;
  const spots = useMemo(() => {
    const out: { x: number; z: number; s: number }[] = [];
    let i = 0;
    for (let x = x0 + 1; x <= x1 - 1; x += 5, i++) {
      // Staggered on both sides of the street; the head overhangs the road.
      out.push({ x, z: i % 2 ? 1.95 : -1.95, s: i % 2 ? -1 : 1 });
    }
    return out;
  }, [x0, x1]);
  const poles = useMemo(
    () =>
      spots.flatMap((p) => [
        { x: p.x, y: 1.6, z: p.z, sx: 0.08, sy: 3.2, sz: 0.08 },
        { x: p.x, y: 3.15, z: p.z + p.s * 0.35, sx: 0.06, sy: 0.06, sz: 0.7 },
      ]),
    [spots],
  );
  const heads = useMemo(() => spots.map((p) => ({ x: p.x, y: 3.08, z: p.z + p.s * 0.65, sx: 0.3, sy: 0.06, sz: 0.16 })), [spots]);
  const pole = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1a1726', roughness: 0.5, metalness: 0.6 }), []);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(3), toneMapped: false }), []);
  return (
    <group>
      <Boxes boxes={poles} material={pole} />
      <Boxes boxes={heads} material={lamp} />
      <FxOnly>
        {spots.map((p) => (
          <LightPool key={p.x} position={[p.x, 0.02, p.z + p.s * 0.65]} size={3.4} color="#ffc98a" opacity={0.32} />
        ))}
      </FxOnly>
    </group>
  );
}

/* ================================================================ all */

export function DenseCity({ layout, count, high }: { layout: CityLayout; count: number; high: boolean }) {
  const fillers = useMemo(() => placeFillers(layout, count), [layout, count]);
  return (
    <group>
      <FillerBuildings fillers={fillers} />
      <Rooftops fillers={fillers} />
      <Signs fillers={fillers} />
      <Skyline count={high ? 160 : 80} />
      <StreetLamps layout={layout} />
    </group>
  );
}
