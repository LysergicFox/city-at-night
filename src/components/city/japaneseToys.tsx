import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sound } from '../../lib/sound/engine';
import { Player, RECORD, STATIONS } from '../../lib/sound/music';
import { click, crackle, fridge, meow, phoneCall, playAt, purr, speaker, tune } from '../../lib/sound/sfx';
import { discover } from '../../lib/eggs';
import { JA_SANS } from './textures';
import { Prop } from './Prop';
import { HitBox, popup, setToy, useEmitter, useHotspot, useToy, worldPos } from './toys';

/**
 * The Japanese building's easter eggs (toys.tsx has the shared parts):
 *
 *   izakaya  the radio changes station, the hanging TVs change channel,
 *            the counter phone makes a call
 *   loft     the cat meows (and sometimes purrs), the desk lamp and paper
 *            lantern switch, the turntable plays a jazz record, the fridge hums
 *
 * `enabled` turns the hotspots on (only while inside, so they can't be
 * clicked through the walls from the street); `live` lets music play
 * (while the visitor is at the building or the market).
 */

type V3 = [number, number, number];

interface ToyProps {
  position: V3;
  rotation?: V3;
  enabled: boolean;
}

/* ------------------------------------------------------------ canvas screens */

/** A canvas texture redrawn at a few frames a second while visible. */
function useScreen(w: number, h: number, draw: (g: CanvasRenderingContext2D, t: number) => void, fps = 10) {
  const { canvas, tex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { canvas, tex };
  }, [w, h]);
  const g = useMemo(() => canvas.getContext('2d')!, [canvas]);
  const last = useRef(-1);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (t - last.current < 1 / fps) return;
    last.current = t;
    draw(g, t);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/**
 * Dot-matrix: draw on a small canvas, then copy each lit pixel as a square
 * dot with a gap, like the props' baked screens (tools/blender/ui.py).
 */
function dotMatrix(src: CanvasRenderingContext2D, dst: CanvasRenderingContext2D, dot: number, bg: string) {
  const { width: w, height: h } = src.canvas;
  const img = src.getImageData(0, 0, w, h).data;
  dst.fillStyle = bg;
  dst.fillRect(0, 0, dst.canvas.width, dst.canvas.height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (img[i + 3] < 40) continue;
      dst.fillStyle = `rgb(${img[i]},${img[i + 1]},${img[i + 2]})`;
      dst.fillRect(x * dot, y * dot, dot - 1, dot - 1);
    }
  }
}

/* ------------------------------------------------------------ floors */

/** Loft floor height (JapaneseBuilding.tsx), a little below it for the camera. */
const UPSTAIRS_Y = 3.5;

/**
 * Muffles a source while the listener is on the other floor: returns a
 * function that inserts a low-pass and gain in front of `out`.
 */
function useFloor(onLoft: boolean) {
  const nodes = useRef<{ lp: BiquadFilterNode; g: GainNode } | null>(null);
  const same = useRef<boolean | null>(null);
  useFrame(({ camera }) => {
    const n = nodes.current;
    if (!n) return;
    const now = camera.position.y > UPSTAIRS_Y === onLoft;
    if (now === same.current) return;
    same.current = now;
    const t = n.lp.context.currentTime;
    n.lp.frequency.setTargetAtTime(now ? 18000 : 650, t, 0.25);
    n.g.gain.setTargetAtTime(now ? 1 : 0.35, t, 0.25);
  });
  return (ctx: AudioContext, out: AudioNode) => {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 18000;
    const g = ctx.createGain();
    lp.connect(g).connect(out);
    nodes.current = { lp, g };
    same.current = null;
    return lp;
  };
}

/* ------------------------------------------------------------ izakaya radio */

/** The kitchen radio's little speaker has no bass below this (Hz). */
const RADIO_LO = 180;

/** The red kitchen radio (radio_cassette.py): click to change station, then off. */
export function Radio({ position, rotation, enabled, live }: ToyProps & { live: boolean }) {
  const station = useToy('radio');
  const ref = useRef<THREE.Group>(null);
  const small = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 80;
    return c.getContext('2d', { willReadFrequently: true })!;
  }, []);
  const bars = useRef(new Array(10).fill(0.3));
  const floor = useFloor(false);

  // The screen: frequency, station and a bouncing equaliser; a clock when off.
  const tex = useScreen(480, 320, (g, t) => {
    small.clearRect(0, 0, 120, 80);
    small.textBaseline = 'top';
    if (!station) {
      const d = new Date();
      small.fillStyle = '#2a5a66';
      small.font = '700 26px ui-monospace, monospace';
      small.fillText(`${String(d.getHours()).padStart(2, '0')}${t % 1 < 0.5 ? ':' : ' '}${String(d.getMinutes()).padStart(2, '0')}`, 22, 26);
    } else {
      const s = STATIONS[station - 1];
      small.fillStyle = '#ffd06a';
      small.font = '700 11px ui-monospace, monospace';
      small.fillText(s.label, 4, 3);
      small.fillStyle = '#7ff6ff';
      small.font = `700 20px ${JA_SANS}`;
      small.fillText(`${s.name} ${s.freq}`, 4, 17);
      bars.current = bars.current.map((b) => b + (0.2 + Math.random() * 0.8 - b) * 0.5);
      bars.current.forEach((b, i) => {
        const hgt = Math.round(b * 30);
        small.fillStyle = '#7ff6ff';
        small.fillRect(4 + i * 11.2, 77 - hgt, 8, hgt);
        small.fillStyle = '#ff4fa0';
        small.fillRect(4 + i * 11.2, 74 - hgt, 8, 2);
      });
    }
    dotMatrix(small, g, 4, '#04060a');
  });

  useEmitter(
    ref,
    live && station > 0,
    (ctx, input, noise) => {
      const spk = speaker(ctx, RADIO_LO);
      spk.output.connect(floor(ctx, input));
      const player = new Player(ctx, spk.input, noise, STATIONS[station - 1].song, 1.4, RADIO_LO);
      return () => player.stop();
    },
    [station],
    { bus: 'music', ref: 1.6, rolloff: 1.0 },
  );

  const { handlers } = useHotspot(() => {
    const next = (station + 1) % (STATIONS.length + 1);
    setToy('radio', next);
    discover('radio');
    const p = worldPos(ref.current, 0.18);
    playAt(next ? tune : click, p.x, p.y, p.z);
    popup(next ? `${STATIONS[next - 1].name} ${STATIONS[next - 1].freq}` : 'OFF', p.add(new THREE.Vector3(0, 0.1, 0.1)), '#7ff6ff');
  }, enabled);

  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src="izakaya/radio_cassette.glb" />
      {/* Over the baked screen (radio_cassette.py: 0.24 × 0.16, left of centre) */}
      <mesh position={[-0.085, 0.175, 0.0856]}>
        <planeGeometry args={[0.24, 0.16]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------ hanging TVs */

const CHANNELS = ['', 'weather', 'catcam', 'bars'] as const;

/** A hanging screen (crt_tv.py): click to flick through channels. Channel 0 is its baked picture. */
export function CrtTv({ position, rotation, enabled }: ToyProps) {
  const ref = useRef<THREE.Group>(null);
  const [ch, setCh] = useState(0);
  const switched = useRef(-10);
  const clock = useRef(0);
  const noise = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 96;
    return c.getContext('2d')!;
  }, []);

  const tex = useScreen(
    512,
    384,
    (g, t) => {
      clock.current = t;
      if (!ch) return; // its own baked picture shows
      const W = 512;
      const H = 384;
      // Static for a moment after each switch.
      if (t - switched.current < 0.35) {
        const img = noise.createImageData(128, 96);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.random() * 255;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        noise.putImageData(img, 0, 0);
        g.imageSmoothingEnabled = false;
        g.drawImage(noise.canvas, 0, 0, W, H);
        return;
      }
      const kind = CHANNELS[ch];
      g.textBaseline = 'middle';
      if (kind === 'weather') {
        g.fillStyle = '#0a1a3a';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#1e4a8a';
        g.fillRect(0, 0, W, 70);
        g.fillStyle = '#ffffff';
        g.font = `700 40px ${JA_SANS}`;
        g.fillText('今夜の天気', 24, 36);
        g.font = `700 120px ${JA_SANS}`;
        g.fillText('☂', 40, 200);
        g.font = `700 64px ${JA_SANS}`;
        g.fillText('雨', 220, 170);
        g.fillStyle = '#7ff6ff';
        g.font = '700 56px ui-monospace, monospace';
        g.fillText('90%', 220, 250);
        // Rain streaks.
        g.strokeStyle = '#7fb6ff88';
        g.lineWidth = 3;
        for (let i = 0; i < 14; i++) {
          const x = (i * 37 + t * 140) % W;
          const y = 90 + ((i * 53 + t * 260) % (H - 110));
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - 8, y + 22);
          g.stroke();
        }
        g.fillStyle = '#ffd06a';
        g.fillRect(0, H - 50, W, 50);
        g.fillStyle = '#0a1a3a';
        g.font = `700 28px ${JA_SANS}`;
        const ticker = '傘をお忘れなく  ·  DON’T FORGET YOUR UMBRELLA  ·  ';
        const tw = g.measureText(ticker).width;
        g.fillText(ticker + ticker, -((t * 90) % tw), H - 25);
      } else if (kind === 'catcam') {
        // The loft cat, live (a little drawing of it on its cushion).
        g.fillStyle = '#1a1712';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#5a1a18';
        g.fillRect(150, 250, 220, 50);
        g.fillStyle = '#e0a060';
        const breathe = 1 + Math.sin(t * 2) * 0.02;
        g.beginPath();
        g.ellipse(260, 235, 95 * breathe, 45 * breathe, 0, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(340, 195, 38, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.moveTo(315, 170);
        g.lineTo(322, 135);
        g.lineTo(338, 160);
        g.moveTo(345, 160);
        g.lineTo(362, 135);
        g.lineTo(368, 172);
        g.fill();
        g.strokeStyle = '#e0a060';
        g.lineWidth = 14;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(170, 250);
        g.quadraticCurveTo(130, 230 + Math.sin(t * 3) * 15, 150, 190);
        g.stroke();
        g.fillStyle = '#1a1712';
        g.fillRect(325, 192, 8, t % 4 < 0.15 ? 2 : 8);
        g.fillRect(350, 192, 8, t % 4 < 0.15 ? 2 : 8);
        // Camera overlay.
        g.fillStyle = '#ffffff';
        g.font = '700 30px ui-monospace, monospace';
        g.fillText('CAM 2F', 24, 36);
        g.font = `700 30px ${JA_SANS}`;
        g.fillText('ねこカメラ', 24, H - 30);
        if (t % 1 < 0.6) {
          g.fillStyle = '#ff3a3a';
          g.beginPath();
          g.arc(W - 110, 36, 10, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#ffffff';
        g.font = '700 26px ui-monospace, monospace';
        g.fillText('LIVE', W - 92, 37);
        // Scanlines.
        g.fillStyle = '#00000033';
        for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
      } else {
        const cols = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
        cols.forEach((c, i) => {
          g.fillStyle = c;
          g.fillRect((i * W) / 7, 0, W / 7 + 1, H * 0.7);
        });
        g.fillStyle = '#101018';
        g.fillRect(0, H * 0.7, W, H * 0.3);
        g.fillStyle = '#ffffff';
        g.font = `700 36px ${JA_SANS}`;
        g.textAlign = 'center';
        g.fillText('信号なし  NO SIGNAL', W / 2, H * 0.85);
        g.textAlign = 'left';
      }
    },
    12,
  );

  const { handlers } = useHotspot(() => {
    const next = (ch + 1) % CHANNELS.length;
    setCh(next);
    discover('tv');
    if (CHANNELS[next] === 'catcam') discover('catcam');
    switched.current = clock.current;
    const p = worldPos(ref.current, 0.4);
    playAt(tune, p.x, p.y, p.z);
  }, enabled);

  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src="izakaya/crt_tv.glb" />
      {/* Over the baked screen (crt_tv.py: 0.4 × 0.3, tilted 8° down) */}
      <mesh position={[0, 0.405, 0.0835]} rotation={[-0.1396, 0, 0]} visible={ch > 0}>
        <planeGeometry args={[0.4, 0.3]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------ counter phone */

/** The mustard counter phone (payphone.py): click to call someone; click again to hang up. */
export function CounterPhone({ position, rotation, enabled }: ToyProps) {
  const ref = useRef<THREE.Group>(null);
  const call = useRef<{ stop: () => void; timers: number[] } | null>(null);

  const hangUp = () => {
    call.current?.stop();
    call.current?.timers.forEach(clearTimeout);
    call.current = null;
  };
  useEffect(() => hangUp, []);

  const { handlers } = useHotspot(() => {
    const p = worldPos(ref.current, 0.35);
    if (call.current) {
      hangUp();
      popup('ガチャ', p, '#ffd06a');
      return;
    }
    discover('phone');
    let stop = () => {};
    let answerIn = 3;
    if (sound.running) {
      const pan = sound.panner(p.x, p.y, p.z);
      const c = phoneCall(sound.ctx!, pan, sound.noise);
      answerIn = c.answerIn;
      stop = () => {
        c.stop();
        window.setTimeout(() => pan.disconnect(), 500);
      };
    }
    const timers = [
      window.setTimeout(() => popup('プルルル…', p, '#ffd06a'), (answerIn - 2.6) * 1000),
      window.setTimeout(() => popup('もしもし？', p, '#ffffff'), (answerIn + 0.3) * 1000),
      window.setTimeout(() => (call.current = null), (answerIn + 1) * 1000),
    ];
    call.current = { stop, timers };
  }, enabled);

  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src="izakaya/payphone.glb" />
    </group>
  );
}

/* ------------------------------------------------------------ loft cat */

const MEOWS = ['にゃ〜', 'にゃっ', 'ニャー', 'みゃ〜', 'にゃ？'];

/** The study cat: click to say hello. Every sixth time it purrs instead. */
export function StudyCat({ position, rotation, enabled }: ToyProps) {
  const ref = useRef<THREE.Group>(null);
  const [anim, setAnim] = useState('Idle');
  const pets = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const { handlers } = useHotspot(() => {
    const p = worldPos(ref.current, 0.45);
    pets.current++;
    if (pets.current % 6 === 0) {
      playAt(purr, p.x, p.y, p.z, { ref: 0.6 });
      discover('purr');
      popup('ゴロゴロ…', p, '#ffb0d8');
      return;
    }
    playAt(meow, p.x, p.y, p.z);
    discover('cat');
    popup(MEOWS[Math.floor(Math.random() * MEOWS.length)], p, '#ffb0d8');
    setAnim('Headbutt');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAnim('Idle'), 700);
  }, enabled);

  return (
    <group ref={ref} position={position}>
      <Prop src="japanese/cat.glb" fit={0.55} rotation={rotation} animation={anim} />
      <HitBox size={[0.6, 0.45, 0.6]} position={[0, 0.2, 0]} {...handlers} />
    </group>
  );
}

/* ------------------------------------------------------------ lamps */

/** A lamp model whose glow switches with a click (lights that go with it read the same toy). */
export function SwitchLamp({
  src,
  toy,
  position,
  rotation,
  enabled,
  hit,
}: ToyProps & { src: string; toy: 'deskLamp' | 'lantern'; /** Forgiving click area: size and centre. */ hit: [V3, V3] }) {
  const on = useToy(toy);
  const ref = useRef<THREE.Group>(null);
  const { handlers } = useHotspot(() => {
    setToy(toy, !on);
    discover(toy === 'deskLamp' ? 'lamp' : 'lantern');
    const p = worldPos(ref.current);
    playAt(click, p.x, p.y, p.z);
  }, enabled);
  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src={src} lit={on} />
      <HitBox size={hit[0]} position={hit[1]} />
    </group>
  );
}

/* ------------------------------------------------------------ record player */

/** The hi-fi cabinet (hifi_cabinet.py): click to play the record; the disc spins. */
export function RecordPlayer({ position, rotation, enabled, live }: ToyProps & { live: boolean }) {
  const playing = useToy('record');
  const ref = useRef<THREE.Group>(null);
  const disc = useRef<THREE.Mesh>(null);
  const speed = useRef(0);
  const floor = useFloor(true);

  // The record's face: grooves, a sheen, and the pink 夜 label.
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0a0a0c';
    g.beginPath();
    g.arc(128, 128, 128, 0, Math.PI * 2);
    g.fill();
    for (let r = 46; r < 126; r += 2.5) {
      g.strokeStyle = r % 10 < 2.5 ? '#1c1c22' : '#121216';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(128, 128, r, 0, Math.PI * 2);
      g.stroke();
    }
    // A sheen that shows the spin.
    const sheen = g.createLinearGradient(30, 30, 226, 226);
    sheen.addColorStop(0.35, '#ffffff00');
    sheen.addColorStop(0.5, '#ffffff22');
    sheen.addColorStop(0.65, '#ffffff00');
    g.fillStyle = sheen;
    g.beginPath();
    g.arc(128, 128, 126, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff3ab0';
    g.beginPath();
    g.arc(128, 128, 40, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#14101e';
    g.font = `700 44px ${JA_SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('夜', 128, 124);
    g.beginPath();
    g.arc(128, 128, 3, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);

  // 33⅓ rpm, spinning up and down like a real platter.
  useFrame((_, dt) => {
    const target = playing ? (33.3 / 60) * Math.PI * 2 : 0;
    speed.current += (target - speed.current) * Math.min(1, dt * (playing ? 1.5 : 0.8));
    // The disc lies flat (rotated about x), so it spins about its own z.
    if (disc.current) disc.current.rotation.z += speed.current * dt;
  });

  useEmitter(
    ref,
    live && playing,
    (ctx, input, noise) => {
      const spk = speaker(ctx, 60, 9000, 1.1);
      spk.output.connect(floor(ctx, input));
      const player = new Player(ctx, spk.input, noise, RECORD, 0.45);
      // The crackle skips the speaker's drive and is softened, so it never spikes.
      const crack = crackle(ctx);
      const soft = ctx.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 3500;
      const cg = ctx.createGain();
      cg.gain.value = 0.6;
      crack.connect(soft).connect(cg).connect(spk.output);
      crack.start();
      return () => {
        player.stop();
        crack.stop(ctx.currentTime + 0.1);
      };
    },
    [],
    { bus: 'music', ref: 2, rolloff: 1.0 },
  );

  const { handlers } = useHotspot(() => {
    setToy('record', !playing);
    discover('record');
    const p = worldPos(ref.current, 0.75);
    playAt(click, p.x, p.y, p.z);
    if (!playing) popup('♪', p, '#ff3ab0');
  }, enabled);

  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src="loft/hifi_cabinet.glb" />
      {/* Over the baked record (hifi_cabinet.py: r 0.145, centre x −0.03, top 0.628) */}
      <mesh ref={disc} position={[-0.03, 0.6295, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.146, 48]} />
        <meshStandardMaterial map={tex} roughness={0.35} metalness={0.1} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------ fridge hum */

/** The loft's mini fridge hums quietly (you only hear it up close). */
/** The mini fridge (mini_fridge.py): click it to grab a drink. Hums when you're close. */
export function Fridge({ position, rotation, enabled, live }: ToyProps & { live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const { handlers } = useHotspot(() => {
    discover('fridge');
    const p = worldPos(ref.current, 0.6);
    playAt(fridge, p.x, p.y, p.z, { ref: 0.8 });
    window.setTimeout(() => popup(DRINKS[Math.floor(Math.random() * DRINKS.length)], p, '#9fffe0'), 850);
  }, enabled);
  return (
    <group ref={ref} position={position} rotation={rotation} {...handlers}>
      <Prop src="loft/mini_fridge.glb" />
      <HitBox size={[0.56, 1.0, 0.56]} position={[0, 0.5, 0]} />
      <FridgeHum position={[0, 0.4, 0]} live={live} />
    </group>
  );
}
const DRINKS = ['プシュッ！', 'ラムネ！', 'お茶〜', 'プシュッ！'];

export function FridgeHum({ position, live }: { position: V3; live: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useEmitter(
    ref,
    live,
    (ctx, input) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 50;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 170;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      o.connect(lp).connect(g).connect(input);
      o.start();
      return () => o.stop();
    },
    [],
    { bus: 'amb', ref: 0.4, rolloff: 2.5 },
  );
  return <group ref={ref} position={position} />;
}
