"""Pipes up a wall, the kind that knit old buildings together: a fat
drainpipe with a hopper head, a gas line with a meter box and a yellow
valve, and a thin conduit, held by clips and turning into the wall at the
top. Painted soft pastels, no rust. 3.2 m tall; origin at the foot of the
run on the wall face; the wall is behind (+Y)."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512
H = 3.2


def build(k):
    drain = c.hard(k, "drain", "#9ab8c8", shadow="#4a6a80", ao=0.3, rough=0.45)
    gas = c.hard(k, "gas", "#ffd08a", shadow="#b8804a", ao=0.3, rough=0.45)
    conduit = c.hard(k, "conduit", "#f4ecdc", shadow="#9a9488", ao=0.25, rough=0.5)
    clip = c.cel(k, "clip", "#3c4250", rough=0.5, metal=0.2)
    meter = c.hard(k, "meter", "#e8f0f4", shadow="#8a9aa8", ao=0.3, rough=0.4)
    valve = c.cel(k, "valve", "#ffcf30", rough=0.4)
    dial = c.glow(k, "dial", "#9af0ff", strength=1.5)

    # Drainpipe with a hopper head and a kick at the foot.
    k.cyl("drain", 0.07, H - 0.4, (-0.3, -0.08, (H - 0.4) / 2 + 0.18), drain, verts=14, bev=0.004)
    k.cyl("hopper", 0.12, 0.2, (-0.3, -0.1, H - 0.1), drain, verts=4, radius2=0.16, rotation=(0, 0, math.pi / 4), bev=0.01)
    k.tube("shoe", [(-0.3, -0.08, 0.22), (-0.3, -0.1, 0.1), (-0.3, -0.2, 0.05)], 0.07, drain, resolution=4, bevel_res=2)
    # Gas line: up from the ground, through a meter, into the wall at the top.
    k.tube("gas", [(0.05, -0.06, 0.0), (0.05, -0.06, 0.6), (0.05, -0.06, H - 0.3), (0.05, -0.02, H - 0.15), (0.05, 0.0, H - 0.15)], 0.035, gas, resolution=3, bevel_res=2)
    k.box("meter", (0.26, 0.14, 0.34), (0.22, -0.09, 1.25), meter, bev=0.02)
    k.box("meter_glass", (0.16, 0.01, 0.1), (0.22, -0.165, 1.32), dial, bev=0.004)
    k.poly_tube("meter_in", [(0.05, -0.06, 1.12), (0.12, -0.06, 1.12)], 0.02, gas, bevel_res=1)
    k.poly_tube("meter_out", [(0.12, -0.06, 1.38), (0.05, -0.06, 1.38)], 0.02, gas, bevel_res=1)
    k.cyl("valve_stem", 0.012, 0.06, (0.05, -0.1, 0.7), clip, rotation=(math.pi / 2, 0, 0), verts=8, bev=0)
    ring = [(0.05 + 0.04 * math.cos(a), -0.13, 0.7 + 0.04 * math.sin(a)) for a in (i / 12 * math.tau for i in range(12))]
    k.tube("valve", ring, 0.008, valve, resolution=1, bevel_res=1, closed=True)
    # Thin conduit wandering up beside them.
    k.tube("conduit", [(0.42, -0.03, 0.4), (0.42, -0.03, 1.6), (0.36, -0.03, 1.9), (0.36, -0.03, H), (0.36, 0.0, H + 0.05)], 0.02, conduit, resolution=4, bevel_res=1)
    k.box("junction", (0.1, 0.06, 0.12), (0.42, -0.04, 0.4), conduit, bev=0.01)
    # Clips.
    for z in (0.5, 1.2, 1.9, 2.6):
        k.box(f"clip_d{z}", (0.13, 0.05, 0.03), (-0.3, -0.05, z), clip, bev=0.004)
        k.box(f"clip_g{z}", (0.07, 0.05, 0.025), (0.05, -0.04, z + 0.2), clip, bev=0.004)
