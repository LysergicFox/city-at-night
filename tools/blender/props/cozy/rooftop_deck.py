"""A rooftop hideaway: a raised wooden deck with a cream rail, a bench
with cushions, big pots of greenery, a folded parasol, a little shed and
a string of warm bulbs on two poles. 3.2 x 2.6 m; origin at the middle of
the deck's base (it stands on a flat roof)."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 1024
W, D = 3.2, 2.6


def build(k):
    rng = c.rng_for(k)
    deck = c.hard(k, "deck", "#c98a5a", shadow="#7a4630", ao=0.35)
    joist = c.cel(k, "joist", "#8e5238", rough=0.6)
    rail = c.hard(k, "rail", "#fff0dc", shadow="#a89a88", ao=0.25, rough=0.45)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    terracotta = c.hard(k, "terracotta", "#e07a52", shadow="#9a3e34", ao=0.35)
    teal = c.hard(k, "teal", "#3fb6b0", shadow="#1d6e7a", ao=0.35, rough=0.3)
    cushion = c.cel(k, "cushion", "#ff8ab8", shadow="#b04a78", ao=0.3)
    shed = c.hard(k, "shed", "#7fa8e0", shadow="#3a5a9a", ao=0.35)
    roof = c.hard(k, "roof", "#e8505a", shadow="#9a2a3a", ao=0.3)
    greens = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#7cc46a", "#2f7a48"], shadow="#1a4a32", ao=0.45, dist=0.15)

    # Deck boards over joists.
    for y in (-D / 2 + 0.2, 0, D / 2 - 0.2):
        k.box(f"joist{y}", (W, 0.1, 0.12), (0, y, 0.06), joist, bev=0.006)
    boards = c.Batch(k, "boards", deck)
    n = 18
    for i in range(n):
        x = -W / 2 + (i + 0.5) * W / n
        boards.box((x, 0, 0.14), (W / n - 0.015, D, 0.04))
    boards.done()

    # Rail on three sides (open at the back, where the stair house would be).
    rl = c.Batch(k, "rail", rail)
    Z = 0.16
    for y in (-D / 2 + 0.03,):
        rl.box((0, y, Z + 0.9), (W, 0.05, 0.05))
        rl.box((0, y, Z + 0.45), (W, 0.03, 0.03))
        for i in range(9):
            rl.box((-W / 2 + 0.03 + i * (W - 0.06) / 8, y, Z + 0.46), (0.05, 0.05, 0.92))
    for s in (-1, 1):
        x = s * (W / 2 - 0.03)
        rl.box((x, 0, Z + 0.9), (0.05, D, 0.05))
        rl.box((x, 0, Z + 0.45), (0.03, D, 0.03))
        for j in range(7):
            rl.box((x, -D / 2 + 0.03 + j * (D - 0.06) / 6, Z + 0.46), (0.05, 0.05, 0.92))
    rl.done()

    # Bench with cushions along the left side.
    k.box("bench", (0.45, 1.5, 0.06), (-W / 2 + 0.35, 0.1, Z + 0.42), deck, bev=0.01)
    for y in (-0.5, 0.7):
        k.box(f"bench_leg{y}", (0.4, 0.06, 0.4), (-W / 2 + 0.35, y, Z + 0.2), joist, bev=0.006)
    for i, y in enumerate((-0.3, 0.15, 0.6)):
        k.box(f"cushion{i}", (0.4, 0.42, 0.1), (-W / 2 + 0.36, y, Z + 0.5), cushion, bev=0.035)

    # Shed at the back right, with a little red roof.
    k.box("shed", (0.9, 0.7, 1.4), (W / 2 - 0.6, D / 2 - 0.45, Z + 0.7), shed, bev=0.015)
    k.prism("shed_roof", [(-0.45, 0), (0.45, 0.18), (0.45, 0.24), (-0.45, 0.06)], 1.0, location=(W / 2 - 0.6, D / 2 - 0.45, Z + 1.4), mat=roof, bev=0.01)
    k.box("shed_door", (0.5, 0.02, 1.1), (W / 2 - 0.6, D / 2 - 0.81, Z + 0.6), c.cel(k, "door", "#fff0dc"), bev=0.008)

    # Pots of greenery round the edges.
    for i, (x, y, r, m) in enumerate(((W / 2 - 0.35, -D / 2 + 0.35, 0.22, terracotta), (0.4, -D / 2 + 0.3, 0.16, teal), (-0.4, D / 2 - 0.35, 0.18, terracotta), (-W / 2 + 0.35, -D / 2 + 0.35, 0.15, teal))):
        c.pot(k, f"pot{i}", m, r, r * 0.8, r * 1.7, location=(x, y, Z), soil=soil, verts=16)
        c.bush(greens, rng, (x, y, Z + r * 1.7 + r * 0.9), r * 0.95, 10 if r > 0.18 else 7, r=(r * 0.42, r * 0.6))
    # A little potted palm: fronds radiating from a short trunk.
    fr = greens[1]
    c.rosette(fr, rng, (W / 2 - 0.35, -D / 2 + 0.35, Z + 0.95), 9, 0.45, 0.09, tilt=1.0, curl=0.5)
    greens.done()

    # Folded parasol by the bench.
    pole = c.cel(k, "pole", "#fff0dc", rough=0.4)
    k.cyl("parasol_pole", 0.02, 2.1, (-W / 2 + 0.75, -0.55, Z + 1.05), pole, verts=8, bev=0)
    k.cyl("parasol", 0.12, 1.0, (-W / 2 + 0.75, -0.55, Z + 1.55), c.cel(k, "parasol", "#6fc8b8", shadow="#2f7a7a", ao=0.2), verts=8, radius2=0.03, bev=0)
    k.cyl("parasol_base", 0.18, 0.06, (-W / 2 + 0.75, -0.55, Z + 0.03), joist, verts=14, bev=0.01)

    # Two poles and a string of warm bulbs between them.
    for x in (-W / 2 + 0.03, W / 2 - 0.03):
        k.cyl(f"light_pole{x}", 0.03, 2.2, (x, -D / 2 + 0.03, Z + 1.1), rail, verts=8, bev=0.004)
    a = Vector((-W / 2 + 0.03, -D / 2 + 0.03, Z + 2.15))
    b = Vector((W / 2 - 0.03, -D / 2 + 0.03, Z + 2.15))
    pts = [a.lerp(b, t) - Vector((0, 0, 0.35 * 4 * t * (1 - t))) for t in (i / 12 for i in range(13))]
    k.tube("wire", pts, 0.006, c.cel(k, "wire", "#2a2030"), resolution=2, bevel_res=1)
    bulbs = c.Batch(k, "bulbs", c.glow(k, "bulb", "#ffcf7a", strength=4.0))
    for i in range(1, 12):
        p = pts[i]
        bulbs.ico(p - Vector((0, 0, 0.05)), 0.03, subdiv=1, scale=(1, 1, 1.25))
    bulbs.done()
