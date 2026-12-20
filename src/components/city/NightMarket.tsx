import { useMemo } from 'react';
import * as THREE from 'three';
import { Static } from './Static';
import { BudgetLight } from './lights';
import type { Block, CityLayout } from '../../data/layout';
import { JA_SANS, textTexture } from './textures';
import { FxOnly, LightPool } from './fx';
import { Prop } from './Prop';
import { CozyDressing, planCozyMarket, useCozyLevel } from './cozy';

/**
 * Night market set dressing (docs/DESIGN.md §3): shuttered stalls for future
 * hobbies, lantern strings over the market street, a food cart, vending
 * machines and a neon 夜市 sign. Atmosphere only: no content lives here.
 */

const NEON = '#ff5a36';
const WARM = '#ffb347';

interface Props {
  layout: CityLayout;
  sign: Record<string, { ja: string; en: string }>;
  /** Street-level models (the Blender food cart; vending machines come from street.tsx). */
  detail: boolean;
}

export function NightMarket({ layout, sign, detail }: Props) {
  const market = layout.districts.find((d) => d.slug === 'market');
  const marketBlocks = layout.blocks.filter((b) => b.district === 'market');
  if (!market || marketBlocks.length === 0) return null;

  const stalls = marketBlocks.filter((b) => b.kind === 'stall');
  const x0 = Math.min(...marketBlocks.map((b) => b.x - b.w / 2)) - 3;
  const x1 = Math.max(...marketBlocks.map((b) => b.x + b.w / 2)) + 3;
  const streetZ = market.z + 6.5;

  return (
    <group>
      {detail && <MarketCozy market={market} marketBlocks={marketBlocks} x0={x0} x1={x1} streetZ={streetZ} />}
      <Static>
        {/* Market street paving */}
        <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.005, streetZ]}>
          <planeGeometry args={[x1 - x0, 4.5]} />
          <meshStandardMaterial color="#1e1013" roughness={0.55} metalness={0.2} />
        </mesh>
        <LanternString from={[x0 + 0.5, streetZ - 1.8]} to={[x1 - 0.5, streetZ - 1.8]} />
        <LanternString from={[x0 + 0.5, streetZ + 1.8]} to={[x1 - 0.5, streetZ + 1.8]} />
        {stalls.map((s) => (
          <Stall key={s.id} block={s} closedText={sign.closed?.ja ?? '準備中'} />
        ))}
        <FoodCart position={[x0 + 1.6, 0, streetZ + 0.2]} detail={detail} />
        {!detail && (
          <>
            <VendingMachine position={[x1 - 0.9, 0, market.z + 2.4]} color="#5ad1ff" />
            <VendingMachine position={[x1 - 1.9, 0, market.z + 2.4]} color="#ff8ad8" />
          </>
        )}
        <MarketSign position={[x0 + 0.4, 0, streetZ + 2.6]} text={sign.market?.ja ?? '夜市'} />
      </Static>
    </group>
  );
}

/** The cozy set on the market street (trees, plants, chōchin, festoons). */
function MarketCozy({ market, marketBlocks, x0, x1, streetZ }: { market: { z: number }; marketBlocks: Block[]; x0: number; x1: number; streetZ: number }) {
  const level = useCozyLevel(true);
  const plan = useMemo(
    () =>
      planCozyMarket({
        buildings: marketBlocks.filter((b) => b.kind !== 'stall'),
        stalls: marketBlocks.filter((b) => b.kind === 'stall'),
        streetZ,
        x0,
        x1,
        // The food cart, the market sign and the vending machines.
        keep: [
          { x: x0 + 1.6, z: streetZ + 0.2, r: 1.4 },
          { x: x0 + 0.4, z: streetZ + 2.6, r: 1.0 },
          { x: x1 - 1.4, z: market.z + 2.4, r: 1.4 },
        ],
      }),
    [marketBlocks, streetZ, x0, x1, market.z],
  );
  return <CozyDressing plan={plan} level={level} />;
}

/** A sagging string of lanterns between two poles. */
function LanternString({ from, to }: { from: [number, number]; to: [number, number] }) {
  const count = Math.max(4, Math.round((to[0] - from[0]) / 1.1));
  const top = 4.2;
  const sag = 0.5;
  return (
    <group>
      {[from, to].map(([x, z]) => (
        <mesh key={x} position={[x, top / 2, z]}>
          <cylinderGeometry args={[0.05, 0.06, top, 6]} />
          <meshStandardMaterial color="#1a1214" />
        </mesh>
      ))}
      {Array.from({ length: count }, (_, i) => {
        const f = (i + 0.5) / count;
        const x = THREE.MathUtils.lerp(from[0], to[0], f);
        const z = THREE.MathUtils.lerp(from[1], to[1], f);
        const y = top - 0.15 - sag * 4 * f * (1 - f);
        return (
          <group key={i}>
            <mesh position={[x, y, z]} scale={[0.1, 0.14, 0.1]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshBasicMaterial color={i % 2 ? WARM : NEON} toneMapped={false} />
            </mesh>
            {i % 5 === 2 && (
              <FxOnly>
                <LightPool position={[x, 0.02, z]} size={3.2} color={WARM} opacity={0.1} />
              </FxOnly>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** A small stall with its shutter down, reserved for a future hobby. */
function Stall({ block: b, closedText }: { block: Block; closedText: string }) {
  const shutter = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d')!;
    for (let y = 0; y < c.height; y += 8) {
      g.fillStyle = y % 16 ? '#3a3640' : '#2c2930';
      g.fillRect(0, y, c.width, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const signTex = useMemo(
    () =>
      textTexture([{ text: closedText, size: 0.5, color: '#6b5a52', font: JA_SANS }], {
        width: 256,
        height: 96,
        bg: '#1a1214',
      }),
    [closedText],
  );
  return (
    <group position={[b.x, 0, b.z]}>
      <mesh position-y={b.h / 2}>
        <boxGeometry args={[b.w, b.h, b.d]} />
        <meshStandardMaterial color="#17121a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.15, b.d / 2 + 0.01]}>
        <planeGeometry args={[b.w * 0.86, 2.0]} />
        <meshStandardMaterial map={shutter} roughness={0.6} metalness={0.4} />
      </mesh>
      {/* Awning */}
      <mesh position={[0, b.h + 0.05, b.d / 2 + 0.35]} rotation-x={0.35}>
        <boxGeometry args={[b.w + 0.2, 0.06, 0.9]} />
        <meshStandardMaterial color="#4a1a14" roughness={0.9} />
      </mesh>
      {/* Unlit sign: 準備中 ("getting ready") */}
      <mesh position={[0, b.h - 0.35, b.d / 2 + 0.02]}>
        <planeGeometry args={[1.2, 0.45]} />
        <meshStandardMaterial map={signTex} roughness={1} />
      </mesh>
    </group>
  );
}

function FoodCart({ position, detail }: { position: [number, number, number]; detail: boolean }) {
  const light = (
    <>
      <BudgetLight position={[0, 1.5, 0.8]} color={WARM} intensity={6} distance={5} decay={2} />
      <FxOnly>
        <LightPool position={[0, 0.02, 0.7]} size={3.4} color={WARM} opacity={0.45} />
      </FxOnly>
    </>
  );
  if (detail) {
    return (
      <group position={position}>
        <Prop src="street/food_cart.glb" />
        {light}
      </group>
    );
  }
  return (
    <group position={position}>
      <mesh position-y={0.55}>
        <boxGeometry args={[1.8, 0.9, 0.9]} />
        <meshStandardMaterial color="#5a3420" roughness={0.8} />
      </mesh>
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.22, 0.46]} rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.2, 0.04, 6, 16]} />
          <meshStandardMaterial color="#1a1214" />
        </mesh>
      ))}
      {[-0.85, 0.85].map((x) => (
        <mesh key={x} position={[x, 1.45, -0.35]}>
          <cylinderGeometry args={[0.03, 0.03, 1.1, 6]} />
          <meshStandardMaterial color="#2b1c14" />
        </mesh>
      ))}
      <mesh position={[0, 2.0, 0]} rotation-x={-0.25}>
        <boxGeometry args={[2.0, 0.06, 1.3]} />
        <meshStandardMaterial color="#9a1c12" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.7, 0.42]} scale={[0.16, 0.22, 0.16]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial color={NEON} toneMapped={false} />
      </mesh>
      {light}
    </group>
  );
}

function VendingMachine({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position-y={0.9}>
        <boxGeometry args={[0.8, 1.8, 0.6]} />
        <meshStandardMaterial color="#d8dde6" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, 1.2, 0.31]}>
        <planeGeometry args={[0.66, 0.8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.5, 0.31]}>
        <planeGeometry args={[0.5, 0.12]} />
        <meshBasicMaterial color="#20242c" />
      </mesh>
      <FxOnly>
        <LightPool position={[0, 0.02, 0.9]} size={1.8} scale={[0.8, 1]} color={color} opacity={0.5} />
      </FxOnly>
    </group>
  );
}

/** Neon 夜市 sign on a pole at the market's entrance. */
function MarketSign({ position, text }: { position: [number, number, number]; text: string }) {
  const tex = useMemo(
    () =>
      textTexture([{ text, size: 0.3, color: '#ffe2d6', font: JA_SANS, weight: '700' }], {
        width: 128,
        height: 320,
        bg: '#2a0d08',
        vertical: true,
        glow: NEON,
      }),
    [text],
  );
  return (
    <group position={position}>
      <mesh position-y={1.6}>
        <cylinderGeometry args={[0.06, 0.07, 3.2, 6]} />
        <meshStandardMaterial color="#1a1214" />
      </mesh>
      <mesh position={[0, 3.6, 0]}>
        <boxGeometry args={[0.6, 1.5, 0.1]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}
