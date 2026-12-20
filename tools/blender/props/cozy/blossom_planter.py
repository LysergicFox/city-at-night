"""A young cherry in a wooden planter box, for narrow pavements and shop
fronts: a slim trunk with a few limbs under puffs of blossom, a skirt of
green round its foot and petals fallen on the soil. About 2.9 m tall;
origin at the middle of the planter's base."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    rng = c.rng_for(k)
    box = c.hard(k, "planter", "#c98a5a", shadow="#7a4630", ao=0.35)
    trim = c.cel(k, "trim", "#8e5238", rough=0.6)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)

    # Slatted planter box, 0.8 m square.
    W, H = 0.8, 0.46
    k.box("box", (W, W, H - 0.04), (0, 0, (H - 0.04) / 2), box, bev=0.012)
    for i in range(4):
        z = 0.06 + i * 0.105
        for sx, sy, rot in ((0, -1, 0), (0, 1, 0), (-1, 0, math.pi / 2), (1, 0, math.pi / 2)):
            k.box(f"slat{i}{sx}{sy}", (W + 0.01, 0.012, 0.016), (sx * W / 2, sy * W / 2, z), trim, rotation=(0, 0, rot), bev=0)
    k.box("cap", (W + 0.06, W + 0.06, 0.05), (0, 0, H - 0.02), trim, bev=0.01)
    k.box("soil", (W - 0.06, W - 0.06, 0.02), (0, 0, H - 0.02), soil, bev=0)
    for x in (-1, 1):
        for y in (-1, 1):
            k.box(f"foot{x}{y}", (0.08, 0.08, 0.05), (x * 0.33, y * 0.33, -0.0), trim, bev=0.006)

    bark = c.cel(k, "bark", "#5b3444", shadow="#2a1424", ao=0.4, rough=0.85)
    limbs = c.Batch(k, "limbs", bark)
    base = Vector((0, 0, H))
    top = Vector((0.06, -0.03, H + 1.2))
    limbs.limb(base, top, 0.075, 0.06, segs=8)
    tips = []
    for i in range(4):
        a = i / 4 * math.tau + rng.random() * 0.6
        d = Vector((math.cos(a), math.sin(a), 0.7 + rng.random() * 0.4)).normalized()
        mid = top + d * 0.45
        limbs.limb(top, mid, 0.055, 0.035, segs=6)
        for j in range(2):
            b = a + (j - 0.5) * 0.9
            d2 = Vector((math.cos(b), math.sin(b), 0.45 + rng.random() * 0.3)).normalized()
            end = mid + d2 * (0.4 + rng.random() * 0.15)
            limbs.limb(mid, end, 0.032, 0.018, segs=5)
            tips.append(end)
    limbs.done()

    bloom = c.Palette(k, "bloom", c.PINKS, shadow="#c03a78", ao=0.55, dist=0.35, emit=0.18, smooth=True)
    for t in tips:
        for _ in range(3):
            off = Vector(((rng.random() - 0.5) * 0.4, (rng.random() - 0.5) * 0.4, (rng.random() - 0.3) * 0.25))
            bloom.pick(rng).puff(t + off, 0.21 + rng.random() * 0.1, scale=(1, 1, 0.78), rot=(0, 0, rng.random() * 3))
    bloom.pick(rng).puff(top + Vector((0, 0, 0.35)), 0.32, scale=(1, 1, 0.8))
    bloom.done()

    # Groundcover spilling over the planter's rim, petals on the soil.
    green = c.Palette(k, "cover", c.GREENS[:3], shadow="#1f4a34", ao=0.4)
    for i in range(14):
        a = i / 14 * math.tau
        p = Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, H + 0.02))
        green.pick(rng).ico(p, 0.08 + rng.random() * 0.04, subdiv=1, scale=(1, 1, 0.6))
    green.done()
    petals = c.Palette(k, "fallen", ["#ffc2dc", "#ffe0ec"], ao=0)
    for _ in range(30):
        p = Vector(((rng.random() - 0.5) * 0.7, (rng.random() - 0.5) * 0.7, H + 0.003))
        s = 0.022
        petals.pick(rng).ngon_disc(p, [s, s * 0.7, s * 0.9, s * 0.6, s * 0.8], rot=(0, 0, rng.random() * 6))
    petals.done()
