"""A patch of ivy climbing a wall from the pavement: thick at the foot,
thinning into reaching runners, with a few tiny white flowers. About
1.5 m wide and 2.6 m tall. Origin at the foot, on the wall face; the wall
is behind (+Y), the leaves lie just in front of it (-Y)."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    rng = c.rng_for(k)
    greens = c.Palette(k, "leaf", c.GREENS, shadow="#173e2c", ao=0.45, dist=0.12)
    vine = c.Batch(k, "vine", c.cel(k, "vine", "#4a3a2a"))
    # Runners: wandering paths up the wall, leaves along them.
    for i in range(14):
        x = (rng.random() - 0.5) * 1.0
        p = Vector((x, -0.015, 0.0))
        h = 0.9 + rng.random() * 1.7 if i % 3 else 2.2 + rng.random() * 0.4
        drift = (rng.random() - 0.5) * 0.9
        n = int(h / 0.06)
        prev = p.copy()
        for j in range(n):
            t = j / n
            q = Vector((x + drift * t + math.sin(t * 9 + i) * 0.07, -0.015, t * h))
            if j % 3 == 0:
                vine.limb(prev, q, 0.006, 0.005, segs=3)
                prev = q
            s = (0.09 + rng.random() * 0.05) * (1.15 - t * 0.5)
            side = 1 if j % 2 else -1
            nrm = Vector(((rng.random() - 0.5) * 0.8, -1, (rng.random() - 0.3) * 0.6))
            up = Vector((side * 0.8, 0, 0.6 + rng.random() * 0.4))
            greens.pick(rng).leaf(q + Vector((0, -0.01 - rng.random() * 0.03, 0)), nrm, up, s, s * 0.6, fold=0.3)
    # A dense mound at the foot.
    for _ in range(44):
        a = rng.random() * math.pi
        p = Vector((math.cos(a) * 0.75 * rng.random() ** 0.5, -0.05 - rng.random() * 0.12, rng.random() * 0.45))
        nrm = Vector(((rng.random() - 0.5), -1, 0.4))
        up = Vector(((rng.random() - 0.5) * 2, 0, 1))
        s = 0.1 + rng.random() * 0.05
        greens.pick(rng).leaf(p, nrm, up, s, s * 0.6, fold=0.3)
    greens.done()
    vine.done()
    blooms = c.Batch(k, "bloom", c.cel(k, "bloom", "#fff4f8"))
    for _ in range(12):
        blooms.ico(((rng.random() - 0.5) * 0.9, -0.06, rng.random() * 1.8), 0.018, subdiv=0)
    blooms.done()
