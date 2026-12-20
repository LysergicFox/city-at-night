import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CityLayout } from '../../data/layout';
import { JA_SANS, mulberry32, windowTexture } from './textures';

/**
 * City density: the filler buildings between the hero blocks, a distant
 * skyline, neon signs and billboards (street props: street.tsx; facade and
 * roof detail: buildingKit.tsx).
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

/** X of the cross street at the start of main street (see street.tsx). */
export function crossStreetX(layout: CityLayout) {
  return layout.mainStreet.x0 - 0.5;
}
export const CROSS_HALF = 1.6;

/**
 * Fillers, and the ones cleared for the cross street. The full list keeps
 * every random draw (signs, roofs) where it was; cleared buildings are just
 * skipped when drawing.
 */
export function cityFillers(layout: CityLayout, count: number) {
  const fillers = placeFillers(layout, count);
  const cx = crossStreetX(layout);
  const removed = new Set(fillers.filter((f) => Math.abs(f.x - cx) < f.w / 2 + CROSS_HALF + 0.6));
  return { fillers, removed, kept: fillers.filter((f) => !removed.has(f)) };
}

/* ================================================================ windows */

/**
 * Instanced boxes share one window texture; this sizes it per face from the
 * instance's scale (one tile per 4×8 units, like the hero blocks), offsets
 * it per building, and keeps roofs dark.
 */
function patchWindowUvs(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    grimeShader(shader);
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
  material.customProgramCacheKey = () => 'instanced-windows-grime';
}

/**
 * Wall detail for the building boxes, in world space so it lines up across
 * instances. Softened for the anime look (docs/DESIGN.md §12a: flat colour,
 * no grime): a faint line at every 3 m storey, gentle panel-to-panel tint
 * variation and a little shade at street level. The old concrete joints and
 * rain streaks fought the cel shading. Roofs are left alone.
 */
export function grimeShader(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = 'varying vec3 vGrimeWorld;\nvarying vec3 vGrimeNormal;\n' + shader.vertexShader.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    vec4 grimeP = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      grimeP = instanceMatrix * grimeP;
    #endif
    vGrimeWorld = ( modelMatrix * grimeP ).xyz;
    vGrimeNormal = normalize( mat3( modelMatrix ) * objectNormal );`,
  );
  shader.fragmentShader = 'varying vec3 vGrimeWorld;\nvarying vec3 vGrimeNormal;\n' + shader.fragmentShader.replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    {
      vec3 gn = abs( vGrimeNormal );
      if ( gn.y < 0.5 ) {
        vec3 gw = vGrimeWorld;
        float u = gn.x > 0.5 ? gw.z : gw.x;
        float fy = fract( gw.y / 3.0 );
        float seam = 1.0 - smoothstep( 0.0, 0.04, min( fy, 1.0 - fy ) );
        float fu = fract( u / 1.5 );
        float joint = 1.0 - smoothstep( 0.0, 0.02, min( fu, 1.0 - fu ) );
        vec2 cell = floor( vec2( u / 1.5, gw.y / 3.0 ) );
        float panel = fract( sin( dot( cell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        float col = fract( sin( floor( u * 3.1 ) * 91.7 + cell.y * 13.1 ) * 43758.5453 );
        float streak = smoothstep( 0.55, 1.0, col ) * ( 1.0 - fy ) * ( 1.0 - fy );
        float ground = 1.0 - smoothstep( 0.0, 1.4, gw.y );
        diffuseColor.rgb *= ( 0.94 + 0.12 * panel ) * ( 1.0 - 0.18 * seam - 0.0 * ( joint + streak ) - 0.12 * ground );
      }
    }`,
  );
}

function windowMaterial(seed: number, emissive: string, intensity: number, color = '#14111c') {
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

function FillerBuildings({ fillers, removed }: { fillers: Filler[]; removed: Set<Filler> }) {
  const groups = useMemo(() => {
    const rand = mulberry32(4242);
    const sets = PALETTES.map(() => [] as Parameters<typeof useBoxes>[1]);
    for (const f of fillers) {
      const pick = sets[Math.floor(rand() * sets.length)];
      const set = removed.has(f) ? [] : pick;
      set.push({ x: f.x, y: f.h / 2, z: f.z, sx: f.w, sy: f.h, sz: f.d });
      // Tall buildings sometimes step back into a narrower crown.
      if (f.h > 9 && rand() < 0.5) {
        const ch = f.h * (0.18 + rand() * 0.2);
        set.push({ x: f.x, y: f.h + ch / 2, z: f.z, sx: f.w * 0.62, sy: ch, sz: f.d * 0.62 });
      }
    }
    return sets;
  }, [fillers, removed]);
  const materials = useMemo(() => PALETTES.map((p) => windowMaterial(p.seed, p.emissive, p.intensity)), []);
  return (
    <>
      {groups.map((boxes, i) => (
        <Boxes key={i} boxes={boxes} material={materials[i]} />
      ))}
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

/** A blade sign's frame (blade_sign_frame): origin, and its scale in y and z. */
export interface BladeFrame {
  x: number;
  y: number;
  z: number;
  ry: number;
  sy: number;
  sz: number;
}
/** A billboard on a rooftop frame (billboard_frame), uniformly scaled by s. */
export type Board = Sign & { filler: Filler; fx: number; fy: number; fz: number; fry: number; s: number };

export function placeSigns(fillers: Filler[], removed: Set<Filler>): { signs: Sign[]; boards: Board[]; blades: BladeFrame[] } {
  const rand = mulberry32(31337);
  const kept: Sign[] = [];
  const blades: BladeFrame[] = [];
  let signs = kept;
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  for (const f of fillers) {
    signs = removed.has(f) ? [] : kept;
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
        // The faces sit on a steel frame (blade_sign_frame, 0.6 deep x 2.2 tall).
        const x = f.x + (rand() < 0.5 ? -1 : 1) * (f.w / 2 - 0.25);
        const cell = vCell(Math.floor(rand() * V_SIGNS.length));
        const face = f.z + f.d / 2;
        const z = face + 0.55 * (w / 0.6);
        signs.push({ x: x + 0.066, y, z, ry: Math.PI / 2, w: w * 0.88, h: h * 0.94, cell, tint, flicker });
        signs.push({ x: x - 0.066, y, z, ry: -Math.PI / 2, w: w * 0.88, h: h * 0.94, cell, tint, flicker });
        if (!removed.has(f)) blades.push({ x, y: y - h / 2, z: face, ry: 0, sy: h / 2.2, sz: w / 0.6 });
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

  // Billboards: big screens on rooftop frames (billboard_frame: a 3.92 x 2.17
  // screen centred 2.725 up and 0.09 in front of its origin) on the tallest buildings.
  signs = kept;
  const tall = [...fillers].filter((f) => f.h > 10 && !removed.has(f)).sort((a, b) => b.h - a.h).slice(0, 6);
  const boards: Board[] = tall.map((f, i) => {
    const faceX = i % 2 === 1;
    const span = faceX ? f.d : f.w;
    const w = Math.max(2.4, span * 0.9);
    const s = w / 3.92;
    const h = 2.17 * s;
    const y = f.h + 2.725 * s;
    const cell = hCell(Math.floor(rand() * H_SIGNS.length));
    const tint = new THREE.Color(SIGN_COLORS[i % SIGN_COLORS.length]);
    const flicker: [number, number] = [0, i];
    if (faceX) {
      const fx = f.x + f.w / 2 - 0.1 * s;
      return { x: fx + 0.09 * s, y, z: f.z, ry: Math.PI / 2, w, h, cell, tint, flicker, filler: f, fx, fy: f.h, fz: f.z, fry: Math.PI / 2, s };
    }
    const fz = f.z + f.d / 2 - 0.1 * s;
    return { x: f.x, y, z: fz + 0.09 * s, ry: 0, w, h, cell, tint, flicker, filler: f, fx: f.x, fy: f.h, fz, fry: 0, s };
  });
  return { signs, boards, blades };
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

function Signs({ fillers, removed }: { fillers: Filler[]; removed: Set<Filler> }) {
  const { signs, boards } = useMemo(() => placeSigns(fillers, removed), [fillers, removed]);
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

/* ================================================================ all */

export function DenseCity({ layout, count, high }: { layout: CityLayout; count: number; high: boolean }) {
  const { fillers, removed } = useMemo(() => cityFillers(layout, count), [layout, count]);
  return (
    <group>
      <FillerBuildings fillers={fillers} removed={removed} />
      <Signs fillers={fillers} removed={removed} />
      <Skyline count={high ? 160 : 80} />
    </group>
  );
}
