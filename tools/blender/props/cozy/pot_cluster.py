"""A doorstep garden: the cluster of mismatched pots every Tokyo stoop grows.
A tall snake plant, a round shrub, a trailing pothos spilling over its rim,
a tray of succulents, a little flowering pot and a watering can, on a low
wooden step. About 1.1 m wide; origin at the middle of the step's base;
the wall is behind (+Y)."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    rng = c.rng_for(k)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    terracotta = c.hard(k, "terracotta", "#e07a52", shadow="#9a3e34", ao=0.35)
    cream = c.hard(k, "cream", "#f3e6c8", shadow="#b09080", ao=0.3, rough=0.35)
    blue = c.hard(k, "blue", "#5a7fd6", shadow="#2e3f8a", ao=0.3, rough=0.3)
    plank = c.hard(k, "plank", "#b37a52", shadow="#6a3e30", ao=0.35)

    # Low step of two planks on blocks.
    for y in (-0.08, 0.08):
        k.box(f"plank{y}", (1.1, 0.15, 0.03), (0, y, 0.095), plank, bev=0.006)
    for x in (-0.45, 0.45):
        k.box(f"block{x}", (0.1, 0.3, 0.08), (x, 0, 0.04), plank, bev=0.006)
    Z = 0.11

    greens = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#7cc46a", "#2f7a48"], shadow="#1a4a32", ao=0.4, dist=0.15)

    # Tall snake plant in a cream pot (back left).
    c.pot(k, "snake_pot", cream, 0.11, 0.09, 0.26, location=(-0.36, 0.06, Z), soil=soil)
    blades = c.Batch(k, "blades", c.cel(k, "blade", "#3f9a5a", shadow="#1f5a3a", ao=0.3))
    edge = c.Batch(k, "blade_edge", c.cel(k, "blade_edge", "#d8e070"))
    for i in range(9):
        a = i / 9 * math.tau + rng.random() * 0.4
        p = Vector((-0.36 + math.cos(a) * 0.04, 0.06 + math.sin(a) * 0.04, Z + 0.24))
        d = Vector((math.cos(a) * 0.18, math.sin(a) * 0.18, 1))
        L = 0.42 + rng.random() * 0.25
        blades.blade(p, d, L, 0.028, bend=0.08, side=(math.cos(a), math.sin(a), 0))
        if i % 3 == 0:
            edge.blade(p + Vector((0, 0, 0.005)), d, L * 0.6, 0.008, bend=0.08, side=(math.cos(a), math.sin(a), 0))
    blades.done()
    edge.done()

    # Round shrub in a terracotta pot (back right).
    c.pot(k, "shrub_pot", terracotta, 0.13, 0.1, 0.22, location=(0.3, 0.07, Z), soil=soil)
    c.bush(greens, rng, (0.3, 0.07, Z + 0.36), 0.12, 14, height=1.0, r=(0.07, 0.1))

    # Pothos in a blue pot (front middle), trailing over the rim and the step.
    c.pot(k, "pothos_pot", blue, 0.1, 0.08, 0.18, location=(-0.02, -0.04, Z), soil=soil)
    c.bush(greens, rng, (-0.02, -0.04, Z + 0.22), 0.07, 7, height=0.6, r=(0.05, 0.07))
    for i in range(4):
        a = -math.pi / 2 + (i - 1.5) * 0.5
        top = Vector((-0.02 + math.cos(a) * 0.1, -0.04 + math.sin(a) * 0.1, Z + 0.18))
        c.strand(None, rng, top, 0.18 + rng.random() * 0.12, sway=0.03, step=0.045, size=(0.04, 0.06), out=(math.cos(a), math.sin(a), 0), wall=0.0, palette=greens)

    # Succulent tray (front left).
    k.box("tray", (0.26, 0.14, 0.06), (-0.36, -0.13, Z + 0.03), terracotta, bev=0.008)
    succ = c.Palette(k, "succ", ["#8ad0a0", "#a9c97a", "#c58ab8"], shadow="#4a6a5a", ao=0.3)
    for i in range(4):
        b = succ.pick(rng)
        c.rosette(b, rng, (-0.45 + i * 0.06, -0.13 + (rng.random() - 0.5) * 0.05, Z + 0.065), 7, 0.045, 0.02, tilt=0.6, curl=0.1)

    # Little flowering pot (front right).
    c.pot(k, "flower_pot", cream, 0.075, 0.06, 0.12, location=(0.26, -0.12, Z), soil=soil)
    c.bush(greens, rng, (0.26, -0.12, Z + 0.15), 0.05, 5, r=(0.04, 0.05))
    flowers = c.Palette(k, "flower", ["#ff7ab8", "#ffd35a"], ao=0)
    for _ in range(7):
        a = rng.random() * math.tau
        flowers.pick(rng).ico((0.26 + math.cos(a) * 0.05, -0.12 + math.sin(a) * 0.05, Z + 0.18 + rng.random() * 0.04), 0.018, subdiv=0)

    # Watering can on the ground beside the step.
    can = c.hard(k, "can", "#ffb03a", shadow="#b8602a", ao=0.25, rough=0.35)
    k.cyl("can", 0.07, 0.15, (0.48, -0.2, 0.075), can, verts=16, bev=0.008)
    k.poly_tube("spout", [(0.42, -0.2, 0.05), (0.32, -0.2, 0.17)], 0.012, can, bevel_res=1)
    k.tube("handle", [(0.53, -0.2, 0.1), (0.55, -0.2, 0.19), (0.48, -0.2, 0.2), (0.43, -0.2, 0.15)], 0.008, can, resolution=4, bevel_res=1)

    greens.done()
    succ.done()
    flowers.done()
