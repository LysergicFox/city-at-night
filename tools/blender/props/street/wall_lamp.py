"""Bracket lamp for building fronts and doorways: a wall plate, a curled
steel arm and a caged warm bulb under a little shade. Wall at +Y; origin
at the wall plate's centre."""

import math

TEX = 512


def build(k):
    steel = k.shell("steel", "#22212a", rough=0.38, wear=0.35, under="#8a8c92")
    brass = k.metal("brass", "#c9a24a", rough=0.3, dirt=0.4)
    warm = k.neon("warm", "#ffcf8a", strength=6.0)

    k.box("plate", (0.12, 0.02, 0.2), (0, -0.01, 0), steel, bev=0.006)
    for z in (-0.07, 0.07):
        k.cyl(f"screw{z}", 0.008, 0.006, (0, -0.022, z), brass, rotation=(math.pi / 2, 0, 0), verts=8, bev=0.001)
    k.tube("arm", [(0, -0.02, 0.02), (0, -0.12, 0.1), (0, -0.24, 0.12), (0, -0.3, 0.08), (0, -0.3, 0.02)], 0.012, steel)
    k.tube("curl", [(0, -0.05, -0.06), (0, -0.12, -0.03), (0, -0.14, 0.04), (0, -0.12, 0.09)], 0.006, steel)
    hy, hz = -0.3, -0.07
    shade = [(0.0, 0.08), (0.02, 0.08), (0.06, 0.05), (0.095, 0.0), (0.09, -0.003), (0.055, 0.044), (0.0, 0.07)]
    k.lathe("shade", shade, steel, location=(0, hy, hz + 0.02), verts=24)
    k.cyl("bulb", 0.04, 0.1, (0, hy, hz - 0.02), warm, verts=16, bev=0.015)
    k.tube("cage_ring", k.ring_pts(0.06, hz - 0.075, 16, 0, hy), 0.004, brass, closed=True)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        x, y = 0.06 * math.cos(a), hy + 0.06 * math.sin(a)
        k.poly_tube(f"cage{i}", [(x * 1.4, hy + (y - hy) * 1.4, hz + 0.02), (x, y, hz - 0.075), (0, hy, hz - 0.1)], 0.003, brass, bevel_res=1)
