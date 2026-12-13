"""Enoki grown the commercial way: two white polypropylene bottles with
cardboard collars, tall bundles of thin white stems with tiny caps
crowding up out of them (grown in the dark, high CO2)."""

import math

import fungi

TEX = 512


def bundle(k, name, cx, cy, top_z, n, mat, rng):
    for i in range(n):
        a = rng.uniform(0, 2 * math.pi)
        r = math.sqrt(rng.uniform(0, 1)) * 0.031
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        h = rng.uniform(0.13, 0.17)
        splay = 0.15 + r / 0.03 * 0.35
        dx, dy = math.cos(a) * splay * 0.03, math.sin(a) * splay * 0.03
        wx, wy = rng.uniform(-0.004, 0.004), rng.uniform(-0.004, 0.004)
        pts = [(x, y, top_z - 0.02), (x + dx * 0.25 + wx, y + dy * 0.25 + wy, top_z + h * 0.45), (x + dx * 0.7 - wx, y + dy * 0.7 - wy, top_z + h * 0.85), (x + dx, y + dy, top_z + h)]
        rr = rng.uniform(0.0014, 0.0019)
        fungi.sweep(f"{name}{i}", pts, [rr, rr, rr * 1.1, rr * 1.55], mat, sides=4, steps=1)


def build(k):
    rng = k.rng
    bottle = k.plastic("bottle", "#ecece6", rough=0.35, dirt=0.3, scuff=0.3)
    collar = k.paper("collar", "#c8a478", rough=0.85, age=0.2)
    stem = fungi.fungus("stem", "#f6efd8", dark="#d8cba4", light="#fffbef", rough=0.55, speckle=0.0)
    lid_ring = k.plastic("ring", "#2a8a9a", rough=0.4)

    for b, (cx, cy) in enumerate(((-0.045, 0.0), (0.05, 0.02))):
        prof = [(0.0, 0.0), (0.04, 0.0), (0.043, 0.01), (0.043, 0.11), (0.036, 0.135), (0.034, 0.15), (0.0, 0.15)]
        k.lathe(f"bottle{b}", prof, bottle, location=(cx, cy, 0), verts=28)
        k.cyl(f"ring{b}", 0.036, 0.008, (cx, cy, 0.146), lid_ring, verts=24, bev=0.002)
        # A cone-shaped cardboard collar, open at the top.
        cprof = [(0.034, 0.15), (0.05, 0.25), (0.049, 0.25), (0.033, 0.152)]
        k.lathe(f"collar{b}", cprof, collar, location=(cx, cy, 0), verts=24)
        # A solid core of fused stems so the bundle reads as one dense mass.
        k.lathe(f"core{b}", [(0.0, 0.14), (0.03, 0.14), (0.034, 0.2), (0.042, 0.27), (0.0, 0.27)], stem, location=(cx, cy, 0), verts=20)
        bundle(k, f"st{b}_", cx, cy, 0.15, 120, stem, rng)
