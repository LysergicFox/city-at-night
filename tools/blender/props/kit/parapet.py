"""Roof parapet, 2.0 m long (tile it round a roof edge): a low wall with a
coping cap, a steel safety rail with a cyan edge light, and a drain spout.
The outer face is at y = 0 facing -Y; origin at roof level there."""

import math

TEX = 512
L = 2.0


def build(k):
    concrete = k.paint("concrete", "#7a7880", under="#5a5860", rough=0.85, wear=0.35, metal_under=False, chips=0.2, dirt=0.65)
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.45, under="#8a6a4a")
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)

    k.box_minmax("wall", (-L / 2, 0, 0), (L / 2, 0.18, 0.55), concrete, bev=0.008, segs=1)
    k.box_minmax("coping", (-L / 2, -0.03, 0.55), (L / 2, 0.21, 0.61), concrete, bev=0.01, segs=1)
    k.box("edge", (L, 0.012, 0.012), (0, -0.036, 0.6), cyan, bev=0)
    for x in (-L / 2 + 0.1, L / 2 - 0.1):
        k.box(f"post{x}", (0.035, 0.035, 0.55), (x, 0.1, 0.885), steel, bev=0.004, segs=1)
    k.box("rail", (L, 0.035, 0.035), (0, 0.1, 1.15), steel, bev=0.004, segs=1)
    k.box("mid_rail", (L, 0.03, 0.03), (0, 0.1, 0.88), steel, bev=0.003, segs=1)
    # Drain spout poking out through the wall.
    k.box("spout", (0.08, 0.22, 0.06), (0.5, -0.05, 0.08), steel, rotation=(0.15, 0, 0), bev=0.006)
