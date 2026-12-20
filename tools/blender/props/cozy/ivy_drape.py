"""Ivy spilling over a ledge, balcony or roof edge and hanging in a curtain
of strands down the wall below. 1.2 m wide, strands 0.6 to 1.9 m long.
Origin at the middle of the top edge, on the wall face; the wall is
behind (+Y), so the leaves stand just in front of it (-Y)."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    rng = c.rng_for(k)
    greens = c.Palette(k, "leaf", c.GREENS, shadow="#173e2c", ao=0.45, dist=0.12)
    # The clump that spills over the top.
    for i in range(12):
        x = -0.55 + i * 0.1 + (rng.random() - 0.5) * 0.05
        greens.pick(rng).ico((x, -0.08 - rng.random() * 0.04, 0.02 + rng.random() * 0.05), 0.07 + rng.random() * 0.03, subdiv=1, scale=(1, 0.8, 0.75))
    # Strands of different lengths, longest in the middle.
    for i in range(15):
        x = -0.56 + i * 0.08 + (rng.random() - 0.5) * 0.04
        mid = 1 - abs(x) / 0.6
        L = 0.6 + mid * 0.8 + rng.random() * 0.5
        c.strand(None, rng, (x, -0.02, 0.0), L, sway=0.05, step=0.06, size=(0.08, 0.13), out=(0, -1, 0), wall=0.02, palette=greens)
    greens.done()
