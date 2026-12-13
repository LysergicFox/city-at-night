"""Rooftop mast, 4.5 m: a triangular lattice tower on a ballast base with
cell panel antennas, two small dishes, a cable ladder and a red beacon at
the top (the code blinks it). Origin at floor centre."""

import math

TEX = 512
H = 4.5


def build(k):
    steel = k.shell("steel", "#3a3a42", rough=0.45, wear=0.45, under="#8a6a4a")
    panel = k.shell("panel", "#d8d8d2", rough=0.45, wear=0.35, under="#8a8c92", metallic_under=False)
    ballast = k.paint("ballast", "#6a6a6e", under="#4a4a4e", rough=0.9, wear=0.3, metal_under=False, chips=0.2, dirt=0.7)
    cable = k.rubber("cable", "#101014", rough=0.6)
    red = k.neon("red", "#ff2a3a", strength=6.0)

    k.box("ballast", (0.9, 0.9, 0.25), (0, 0, 0.125), ballast, bev=0.02)
    r = 0.22
    corners = [(r * math.cos(a), r * math.sin(a)) for a in (math.pi / 2, math.pi / 2 + 2 * math.pi / 3, math.pi / 2 + 4 * math.pi / 3)]
    for i, (x, y) in enumerate(corners):
        k.cyl(f"chord{i}", 0.025, H - 0.25, (x, y, 0.25 + (H - 0.25) / 2), steel, verts=8, bev=0.002)
    # Zig-zag lacing on each face.
    n = 9
    for i in range(3):
        a, b = corners[i], corners[(i + 1) % 3]
        pts = []
        for j in range(n + 1):
            z = 0.3 + (H - 0.4) * j / n
            p = a if j % 2 == 0 else b
            pts.append((p[0], p[1], z))
        k.poly_tube(f"lace{i}", pts, 0.008, steel, bevel_res=1)
    # Three cell panels near the top, two dishes lower down.
    for i in range(3):
        a = math.pi / 2 + i * 2 * math.pi / 3 + math.pi / 3
        k.box(f"cell{i}", (0.18, 0.08, 0.9), (0.38 * math.cos(a), 0.38 * math.sin(a), H - 0.8), panel, rotation=(0, 0, a + math.pi / 2), bev=0.02)
    for z, a in ((2.4, -math.pi / 2), (3.0, math.pi * 0.15)):
        x, y = 0.38 * math.cos(a), 0.38 * math.sin(a)
        dish = k.lathe(f"dish{z}", [(0.0, 0.0), (0.12, 0.03), (0.22, 0.09), (0.215, 0.1), (0.0, 0.012)], panel, location=(x, y, z), verts=16)
        dish.rotation_euler = (math.pi / 2, 0, a + math.pi / 2)
    k.tube("cables", [(0.0, -0.25, 0.25), (0.0, -0.26, H - 0.5)], 0.02, cable, resolution=1, bevel_res=1)
    k.cyl("beacon_base", 0.05, 0.05, (0, 0, H + 0.02), steel, verts=12, bev=0.006)
    k.cyl("beacon", 0.04, 0.08, (0, 0, H + 0.09), red, verts=12, bev=0.02)
