import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Building primitives shared by the hand-built interiors (JapaneseBuilding,
 * KinokoBuilding): boxes from corners with world-unit UVs, and two-layer walls.
 */

export type V3 = [number, number, number];

/** Axis-aligned box from min/max corners. */
export function Box({ min, max, material, ...rest }: { min: V3; max: V3; material: THREE.Material } & Omit<
  React.ComponentProps<'mesh'>,
  'material'
>) {
  const [sx, sy, sz] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const geometry = useMemo(() => worldUvBox(sx, sy, sz), [sx, sy, sz]);
  return <mesh position={pos} material={material} geometry={geometry} {...rest} />;
}

/** A box whose UVs are in world units (one texture tile per 1.6 units), so planks keep their size on every wall. */
export function worldUvBox(sx: number, sy: number, sz: number) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  const TILE = 1.6;
  for (let i = 0; i < uv.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [nx, ny] = [Math.abs(nrm.getX(i)), Math.abs(nrm.getY(i))];
    // Planks run vertically on walls; the floor uses x/z.
    const [u, v] = nx > 0.5 ? [z, y] : ny > 0.5 ? [x, z] : [x, y];
    uv.setXY(i, u / TILE, v / TILE);
  }
  return g;
}

/**
 * A wall with different materials outside and inside: two thin layers, so the
 * street sees dark plaster and the room sees wood or cream plaster.
 * `axis` is the wall's normal; `at` the outer surface; `out` the outward sign.
 */
export function Wall({
  axis,
  at,
  out,
  a,
  y,
  outer,
  inner,
}: {
  axis: 'x' | 'z';
  at: number;
  out: 1 | -1;
  a: [number, number];
  y: [number, number];
  outer: THREE.Material;
  inner: THREE.Material;
}) {
  const layer = (from: number, to: number, material: THREE.Material) => {
    const n0 = at - out * from;
    const n1 = at - out * to;
    const lo = Math.min(n0, n1);
    const hi = Math.max(n0, n1);
    return axis === 'z' ? (
      <Box min={[a[0], y[0], lo]} max={[a[1], y[1], hi]} material={material} />
    ) : (
      <Box min={[lo, y[0], a[0]]} max={[hi, y[1], a[1]]} material={material} />
    );
  };
  return (
    <>
      {layer(0, 0.1, outer)}
      {layer(0.1, 0.18, inner)}
    </>
  );
}
