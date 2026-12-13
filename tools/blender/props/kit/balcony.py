"""Apartment balcony, 2.2 m wide, 0.9 m deep: a concrete slab with frosted
railing panels, an outdoor AC unit, a laundry pole with two towels, a
little LED strip under the slab and a warm light by the window.
Wall at +Y; origin at the slab's top surface at the wall line."""

import math

TEX = 1024
W, D = 2.2, 0.9


def build(k):
    concrete = k.paint("concrete", "#8a8890", under="#5a5860", rough=0.85, wear=0.3, metal_under=False, chips=0.15, dirt=0.55)
    rail = k.shell("rail", "#2a2a32", rough=0.4, wear=0.35, under="#8a8c92")
    frosted = k.glass("frosted", "#a8b8c8", rough=0.45)
    ac = k.shell("ac", "#d8d8d2", rough=0.4, wear=0.4, under="#8a8c92", metallic_under=False)
    grille = k.rubber("grille", "#1a1a1e", rough=0.6)
    towel_a = k.plastic("towel_a", "#e8a8c0", rough=0.95, dirt=0.1, scuff=0.0)
    towel_b = k.plastic("towel_b", "#a8d8e8", rough=0.95, dirt=0.1, scuff=0.0)
    cyan = k.neon("cyan", "#46e8ff", strength=3.5)
    warm = k.neon("warm", "#ffcf8a", strength=4.0)

    k.box_minmax("slab", (-W / 2, -D, -0.16), (W / 2, 0, 0), concrete, bev=0.012)
    k.box("strip", (W - 0.1, 0.015, 0.012), (0, -D + 0.03, -0.165), cyan, bev=0)
    # Railing: posts, top rail and three frosted panels.
    for x in (-W / 2 + 0.03, -W / 6, W / 6, W / 2 - 0.03):
        k.box(f"post{x:.2f}", (0.04, 0.04, 1.0), (x, -D + 0.04, 0.5), rail, bev=0.006, segs=1)
    k.box("top_rail", (W, 0.06, 0.04), (0, -D + 0.04, 1.0), rail, bev=0.008)
    for s in (-1, 1):
        k.box(f"side_rail{s}", (0.04, D, 0.04), (s * (W / 2 - 0.03), -D / 2, 1.0), rail, bev=0.006, segs=1)
    for i in range(3):
        x = -W / 3 + i * W / 3
        k.box(f"panel{i}", (W / 3 - 0.08, 0.012, 0.72), (x, -D + 0.04, 0.52), frosted, bev=0.003, segs=1)
    # AC unit on the slab.
    k.box("ac", (0.76, 0.28, 0.56), (-0.55, -0.26, 0.28), ac, bev=0.02)
    k.cyl("ac_fan", 0.2, 0.01, (-0.6, -0.405, 0.3), grille, rotation=(math.pi / 2, 0, 0), verts=20, bev=0)
    k.tube("ac_pipe", [(-0.2, -0.2, 0.4), (-0.1, -0.1, 0.6), (-0.1, -0.02, 0.9)], 0.02, grille, resolution=3, bevel_res=1)
    # Laundry pole across the balcony with two towels.
    k.cyl("pole", 0.015, W - 0.2, (0, -D + 0.2, 1.55), rail, rotation=(0, math.pi / 2, 0), verts=8, bev=0.002)
    for s in (-1, 1):
        k.box(f"pole_hook{s}", (0.02, 0.02, 0.6), (s * (W / 2 - 0.1), -D + 0.2, 1.27), rail, bev=0.002, segs=1)
    k.box("towel_a", (0.4, 0.02, 0.55), (0.15, -D + 0.2, 1.28), towel_a, bev=0.008)
    k.box("towel_b", (0.32, 0.02, 0.45), (0.65, -D + 0.2, 1.33), towel_b, bev=0.008)
    # A warm wall light beside the window.
    k.box("lamp", (0.1, 0.06, 0.16), (0.95, -0.03, 1.8), warm, bev=0.02)
