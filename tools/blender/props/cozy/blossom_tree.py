"""Cherry tree in full bloom: a leaning plum-brown trunk that forks into wide,
umbrella-like limbs under faceted clouds of pink blossom, on a round iron
tree grate with a carpet of fallen petals. Falling petals are code
(cozy.tsx). About 4.6 m tall and 4.6 m across; origin at the trunk's foot."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def grow(rng, limbs, tips, mids, start, direction, length, r, depth):
    end = start + direction * length
    limbs.limb(start, end, r, r * 0.7, segs=7 if r > 0.06 else 5)
    if r > 0.05:
        limbs.puff(end, r * 0.72, segs=7, rings=4)  # knuckle hides the joint
    if depth == 0:
        tips.append((end, direction))
        return
    if depth == 1:
        mids.append(end)
    kids = 3 if depth >= 2 else 2
    yaw0 = rng.random() * math.tau
    for i in range(kids):
        yaw = yaw0 + i / kids * math.tau + (rng.random() - 0.5) * 0.9
        # Spread wide and flat, like a cherry: low elevation, more so further out.
        elev = 0.12 + rng.random() * 0.3 + depth * 0.12
        d = Vector((math.cos(yaw), math.sin(yaw), elev)).normalized()
        d = (d + direction * 0.25).normalized()
        grow(rng, limbs, tips, mids, end, d, length * (0.72 + rng.random() * 0.14), r * 0.64, depth - 1)


def build(k, ink=False):
    """`ink`: the inked comic variant (blossom_tree_inked): painted ink and
    hatching, a chunkier trunk and fatter clouds."""
    rng = c.rng_for(k)
    F = 1.3 if ink else 1.0  # trunk chunkiness
    P = 1.12 if ink else 1.0  # cloud size
    bark = c.paint(k, "bark", "#5b3444", shadow="#2a1424", ao=0.45, dist=0.2, rough=0.85, ink=dict(edge=0, crease=0.08, freq=12.0) if ink else None)
    limbs = c.Batch(k, "limbs", bark)
    tips, mids = [], []
    # A kinked trunk that forks low into a few heavy limbs.
    knee = Vector((0.1, 0.04, 0.7))
    trunk_top = Vector((-0.05, 0.08, 1.3))
    limbs.limb((0, 0, 0), knee, 0.21 * F, 0.18 * F, segs=9)
    limbs.ico(knee, 0.18 * F, subdiv=1)
    limbs.limb(knee, trunk_top, 0.18 * F, 0.15 * F, segs=9)
    limbs.limb((0, 0, 0), (0, 0, 0.22), 0.28 * F, 0.2 * F, segs=9)  # flared foot
    grow(rng, limbs, tips, mids, trunk_top, Vector((0.0, 0.0, 1)), 1.2, 0.15 * F, 3)
    limbs.done()

    bloom = c.Palette(k, "bloom", c.PINKS, shadow="#c03a78", ao=0.55, dist=0.5, rough=0.8, emit=0.18, smooth=True, ink=dict(puff=True, edge=0, crease=0.1, hatch=1.0, freq=8.0) if ink else None)
    # Clouds round each branch tip, one hanging lower to scallop the
    # underside, and smaller ones along the inner limbs.
    for tip, d in tips:
        for j in range(3):
            off = Vector(((rng.random() - 0.5) * 0.8, (rng.random() - 0.5) * 0.8, (rng.random() - 0.3) * 0.35))
            if j == 2:
                off.z -= 0.35
            r = 0.38 + rng.random() * 0.2
            bloom.pick(rng).puff(tip + off + d * 0.08, r * P, scale=(1, 1, 0.75), rot=(0, 0, rng.random() * 3))
    for m in mids:
        for _ in range(2):
            off = Vector(((rng.random() - 0.5) * 0.4, (rng.random() - 0.5) * 0.4, 0.1 + rng.random() * 0.15))
            bloom.pick(rng).puff(m + off, (0.28 + rng.random() * 0.1) * P, scale=(1, 1, 0.75))
    # A domed crown over the middle, so the canopy reads as one big cloud.
    top = max(t.z for t, _ in tips)
    for i in range(8):
        a = i / 8 * math.tau + rng.random() * 0.4
        rr = 0.4 + rng.random() * 0.9
        bloom.pick(rng).puff((math.cos(a) * rr, math.sin(a) * rr, top + 0.1 - rr * 0.2), (0.42 + rng.random() * 0.12) * P, scale=(1, 1, 0.7))
    bloom.done()

    # Tree grate and a carpet of fallen petals.
    iron = c.paint(k, "grate", "#3a2f4a", rough=0.5, metal=0.3, ink=dict(edge=0.015, hatch=0) if ink else None)
    k.cyl("grate", 0.62, 0.03, (0, 0, 0.015), iron, verts=24, bev=0.006)
    stone = c.paint(k, "kerb", "#b9a9c6", shadow="#6b5a82", ao=0.3, ink=dict(edge=0, crease=0.05) if ink else None)
    ring = [(0.66 * math.cos(a), 0.66 * math.sin(a), 0.04) for a in (i / 24 * math.tau for i in range(24))]
    k.tube("kerb", ring, 0.05, stone, resolution=2, bevel_res=1, closed=True)
    petals = c.Palette(k, "fallen", ["#ffc2dc", "#ffe0ec", "#ff9cc8"], ao=0)
    for _ in range(140):
        a = rng.random() * math.tau
        rr = 0.55 + rng.random() ** 1.6 * 2.0
        p = Vector((math.cos(a) * rr, math.sin(a) * rr, 0.006 + rng.random() * 0.004))
        s = 0.03 + rng.random() * 0.025
        petals.pick(rng).ngon_disc(p, [s, s * 0.7, s * 0.9, s * 0.6, s * 0.8], rot=(0, 0, rng.random() * 6))
    petals.done()
