"""A window or balcony flower box: a painted wooden trough of mounded
greens, pink and yellow flowers and a few trailing strands over the front.
1.0 m long; hangs on a rail or sill. Origin at the middle of the box's base;
the wall or railing is behind (+Y)."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    rng = c.rng_for(k)
    paint = c.hard(k, "paint", "#e86a7a", shadow="#9a3050", ao=0.3, rough=0.4)
    trim = c.hard(k, "trim", "#fff0dc", rough=0.4)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    iron = c.cel(k, "bracket", "#34363e", rough=0.5, metal=0.3)

    L, D, H = 1.0, 0.2, 0.17
    k.box("box", (L, D, H), (0, 0, H / 2), paint, bev=0.012)
    k.box("rim", (L + 0.03, D + 0.03, 0.025), (0, 0, H), trim, bev=0.006)
    k.box("soil", (L - 0.04, D - 0.04, 0.02), (0, 0, H - 0.01), soil, bev=0)
    for x in (-0.36, 0.36):
        k.poly_tube(f"bracket{x}", [(x, D / 2 + 0.02, H - 0.02), (x, D / 2 + 0.02, -0.06), (x, -D / 2 + 0.03, 0.0)], 0.01, iron, bevel_res=1)
    # Little scalloped trim on the front.
    for i in range(9):
        k.cyl(f"dot{i}", 0.016, 0.01, (-0.4 + i * 0.1, -D / 2 - 0.004, H * 0.45), trim, rotation=(math.pi / 2, 0, 0), verts=10, bev=0)

    greens = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#7cc46a"], shadow="#1a4a32", ao=0.45, dist=0.12)
    for i in range(16):
        x = -0.44 + i * 0.058 + (rng.random() - 0.5) * 0.03
        greens.pick(rng).ico((x, (rng.random() - 0.5) * 0.08, H + 0.05 + rng.random() * 0.03), 0.06 + rng.random() * 0.025, subdiv=1, scale=(1, 1, 0.7))
    for i in range(6):
        x = -0.42 + i * 0.17 + (rng.random() - 0.5) * 0.05
        c.strand(None, rng, (x, -D / 2 - 0.01, H + 0.02), 0.2 + rng.random() * 0.25, sway=0.03, step=0.045, size=(0.035, 0.055), out=(0, -1, 0), wall=0.0, palette=greens)
    greens.done()

    flowers = c.Palette(k, "flower", ["#ff6aa8", "#ffd35a", "#ffffff", "#ff9a5a", "#c88aff"], ao=0)
    centres = c.Batch(k, "centre", c.cel(k, "centre", "#ffcf40"))
    for i in range(20):
        x = -0.45 + rng.random() * 0.9
        p = Vector((x, (rng.random() - 0.6) * 0.12, H + 0.1 + rng.random() * 0.06))
        b = flowers.pick(rng)
        # Five round petals and a centre.
        for j in range(5):
            a = j / 5 * math.tau
            b.ico(p + Vector((math.cos(a) * 0.018, -0.004, math.sin(a) * 0.018)), 0.016, subdiv=0, scale=(1, 0.5, 1))
        centres.ico(p + Vector((0, -0.01, 0)), 0.01, subdiv=0)
    flowers.done()
    centres.done()
