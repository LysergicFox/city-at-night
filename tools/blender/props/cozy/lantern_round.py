"""A round paper lantern for strings over the street: a warm cream globe
with painted ribs and small dark caps. Code tints copies amber, peach and
pink (instance colour), so one model dresses a whole string; about 400
triangles. 0.36 m tall; origin at the hook it hangs from."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 256
R = 0.15


def build(k):
    z0 = -0.04 - 2 * R
    paper = c.ribbed_paper(k, "paper", "#ffe6bc", c.INK, 6, z0, z0 + 2 * R, strength=0.75, width=0.1, wobble=0.35)
    cap = c.hard(k, "cap", "#2a1a1e", rough=0.4)
    prof = [(0.045, z0)]
    steps = 10
    for i in range(1, steps):
        a = math.pi * i / steps
        prof.append((max(0.045, R * math.sin(a)), z0 + R - R * math.cos(a)))
    prof.append((0.045, z0 + 2 * R))
    k.lathe("paper", prof, paper, verts=16)
    for z in (z0 - 0.005, z0 + 2 * R + 0.005):
        k.cyl(f"cap{z}", 0.05, 0.022, (0, 0, z), cap, verts=12, bev=0)
    k.cyl("hook", 0.005, 0.04, (0, 0, -0.02), cap, verts=6, bev=0)
