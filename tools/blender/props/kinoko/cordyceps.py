"""Cordyceps militaris in a jar: a cake of orange-colonised brown rice with
bright orange club-tipped fingers reaching up toward the light, under a
metal band lid with a filter. The glass is added in code (see
docs/MODEL_GUIDELINES.md: no glass in the bake)."""

import math

import fungi

TEX = 512

JAR_R, JAR_H = 0.055, 0.13  # code draws the glass at this size


def build(k):
    rng = k.rng
    rice = fungi.substrate("rice", "#e8a04a", "#b86a20", myc=0.25)
    orange = fungi.fungus("finger", "#ff7a1a", dark="#d04a0a", light="#ffb04a", rough=0.6, speckle=0.15)
    band = k.metal("band", "#c8ccd2", rough=0.3)
    filt = k.flat("filter", "#f2ece0", rough=0.9)
    glass_base = k.glass("glass_base", "#2a3a34")

    # Thick glass base and the band lid (the walls are drawn in code).
    k.cyl("base", JAR_R, 0.008, (0, 0, 0.004), glass_base, verts=32, bev=0.003)
    k.cyl("rice", JAR_R - 0.003, 0.04, (0, 0, 0.028), rice, verts=32, bev=0.004)
    k.cyl("band", JAR_R + 0.003, 0.014, (0, 0, JAR_H - 0.005), band, verts=32, bev=0.002)
    k.cyl("lid", JAR_R - 0.002, 0.003, (0, 0, JAR_H + 0.003), band, verts=32, bev=0.001)
    k.cyl("filter", 0.018, 0.002, (0, 0, JAR_H + 0.005), filt, verts=16, bev=0)

    # Fingers: 34 of them, leaning toward the light (front-left), clubbed tips.
    for i in range(26):
        a = rng.uniform(0, 2 * math.pi)
        r = math.sqrt(rng.uniform(0, 1)) * (JAR_R - 0.012)
        x, y = r * math.cos(a), r * math.sin(a)
        hgt = rng.uniform(0.045, 0.07)
        lean = (-0.006 + rng.uniform(-0.005, 0.005), -0.006 + rng.uniform(-0.005, 0.005))
        pts = [(x, y, 0.046), (x + lean[0] * 0.3, y + lean[1] * 0.3, 0.046 + hgt * 0.5), (x + lean[0], y + lean[1], 0.046 + hgt)]
        rr = rng.uniform(0.0032, 0.0042)
        fungi.sweep(f"finger{i}", pts, [rr, rr * 1.1, rr * 1.7], orange, sides=7, steps=3)
