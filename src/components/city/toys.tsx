import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { sound, type Noise } from '../../lib/sound/engine';

/**
 * Shared bits for the city's easter eggs: the toys' on/off state (kept for
 * the whole visit, across page swaps), a pointer-cursor hotspot, floating
 * text popups, and positional sound sources.
 *
 * Every toy works with the sound off too: it always shows something.
 */

/* ------------------------------------------------------------ state */

export interface ToyState {
  /** Izakaya radio: 0 = off, else the station number (1-based). */
  radio: number;
  /** Loft turntable playing. */
  record: boolean;
  deskLamp: boolean;
  lantern: boolean;
}

let toys: ToyState = { radio: 1, record: false, deskLamp: true, lantern: true };
const toySubs = new Set<() => void>();

export function setToy<K extends keyof ToyState>(k: K, v: ToyState[K]) {
  toys = { ...toys, [k]: v };
  toySubs.forEach((f) => f());
}

// Dev only: flip toys from the console.
if (import.meta.env.DEV) (window as unknown as { __setToy: typeof setToy }).__setToy = setToy;

export function useToy<K extends keyof ToyState>(k: K): ToyState[K] {
  return useSyncExternalStore(
    (f) => {
      toySubs.add(f);
      return () => toySubs.delete(f);
    },
    () => toys[k],
  );
}

/* ------------------------------------------------------------ sound hooks */

/** True once the audio context exists (the visitor has turned sound on at least once). */
export function useSoundReady() {
  const [ready, setReady] = useState(!!sound.ctx);
  useEffect(() => {
    let alive = true;
    sound.whenReady(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/**
 * A continuous positional source at `ref`'s world position. `build` connects
 * its sources into `input` and returns a cleanup. Runs while `active`.
 */
export function useEmitter(
  ref: React.RefObject<THREE.Object3D | null>,
  active: boolean,
  build: (ctx: AudioContext, input: AudioNode, noise: Noise) => (() => void) | void,
  deps: unknown[],
  opts?: { ref?: number; rolloff?: number; bus?: 'sfx' | 'music' | 'amb' },
) {
  const ready = useSoundReady();
  useEffect(() => {
    const o = ref.current;
    if (!ready || !active || !o) return;
    o.updateWorldMatrix(true, false);
    const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    const bus = opts?.bus ? sound[opts.bus] : sound.sfx;
    const panner = sound.panner(p.x, p.y, p.z, { ref: opts?.ref, rolloff: opts?.rolloff, bus });
    const cleanup = build(sound.ctx!, panner, sound.noise);
    return () => {
      cleanup?.();
      window.setTimeout(() => panner.disconnect(), 400);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, active, ...deps]);
}

/** World position of an object, for one-shot sounds and popups. */
export function worldPos(o: THREE.Object3D | null, lift = 0) {
  const v = new THREE.Vector3();
  if (!o) return v;
  o.updateWorldMatrix(true, false);
  return v.setFromMatrixPosition(o.matrixWorld).add(new THREE.Vector3(0, lift, 0));
}

/* ------------------------------------------------------------ hotspots */

/** Pointer cursor while hovering; click handler that doesn't fall through. */
export function useHotspot(onClick: (e: ThreeEvent<MouseEvent>) => void, enabled = true) {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered || !enabled) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered, enabled]);
  return {
    hovered: hovered && enabled,
    handlers: enabled
      ? {
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHovered(true);
          },
          onPointerOut: () => setHovered(false),
          onClick: (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onClick(e);
          },
        }
      : {},
  };
}

/** An invisible box to click on (more forgiving than a model's own triangles). */
export function HitBox({ size, position, ...handlers }: { size: [number, number, number]; position?: [number, number, number] } & Record<string, unknown>) {
  return (
    <mesh position={position} {...handlers}>
      <boxGeometry args={size} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
  );
}

/* ------------------------------------------------------------ popups */

interface Pop {
  id: number;
  text: string;
  at: THREE.Vector3;
  color: string;
  size: number;
}
let pops: Pop[] = [];
let popId = 0;
const popSubs = new Set<() => void>();

/** Floats a little word up from a point and fades it out (e.g. にゃ〜 over the cat). */
/** `size` is the text height as a fraction of its distance from the camera, so it reads the same near or far. */
export function popup(text: string, at: THREE.Vector3, color = '#ffffff', size = 0.045) {
  pops = [...pops.slice(-6), { id: ++popId, text, at: at.clone(), color, size }];
  popSubs.forEach((f) => f());
}

function removePop(id: number) {
  pops = pops.filter((p) => p.id !== id);
  popSubs.forEach((f) => f());
}

/** Draws the popups; mounted once in the scene. */
export function Popups() {
  const list = useSyncExternalStore(
    (f) => {
      popSubs.add(f);
      return () => popSubs.delete(f);
    },
    () => pops,
  );
  return (
    <>
      {list.map((p) => (
        <PopupSprite key={p.id} pop={p} />
      ))}
    </>
  );
}

const POP_LIFE = 1.6;

function PopupSprite({ pop }: { pop: Pop }) {
  const ref = useRef<THREE.Sprite>(null);
  const age = useRef(0);
  const { material, aspect } = useMemo(() => {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    const font = '700 72px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif';
    g.font = font;
    const w = Math.ceil(g.measureText(pop.text).width) + 48;
    c.width = w;
    c.height = 112;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.strokeStyle = '#0a0612';
    g.lineJoin = 'round';
    g.strokeText(pop.text, w / 2, 58);
    g.shadowColor = pop.color;
    g.shadowBlur = 18;
    g.fillStyle = pop.color;
    g.fillText(pop.text, w / 2, 58);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false });
    return { material, aspect: w / 112 };
  }, [pop.text, pop.color]);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  useFrame(({ camera }, dt) => {
    const s = ref.current;
    if (!s) return;
    age.current += dt;
    const a = age.current / POP_LIFE;
    if (a >= 1) {
      removePop(pop.id);
      return;
    }
    // Pop in with a little overshoot, drift up, fade at the end.
    const grow = Math.min(1, a * 8);
    const h = pop.size * camera.position.distanceTo(pop.at);
    const scale = h * (grow < 1 ? grow * 1.15 : 1);
    s.scale.set(scale * aspect, scale, 1);
    s.position.set(pop.at.x, pop.at.y + a * h * 2.2, pop.at.z);
    material.opacity = a > 0.65 ? 1 - (a - 0.65) / 0.35 : 1;
  });
  return <sprite ref={ref} material={material} renderOrder={2000} scale={0.001} />;
}
