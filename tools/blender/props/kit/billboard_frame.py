"""Rooftop billboard frame, 4.0 x 2.25 m screen: steel legs and bracing, a
catwalk with a rail, three spotlights angled at the face, a cyan edge
outline and cable runs. The screen face is left dark: the code plays the
animated ads on it. Screen front at y = -0.08, centre z = 2.725, facing
-Y; origin at floor centre."""

import math

TEX = 1024
W, H, Z0 = 4.0, 2.25, 1.6


def build(k):
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.5, under="#8a6a4a")
    face = k.flat("face", "#07060c", rough=0.4)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    warm = k.neon("warm", "#fff0d8", strength=6.0)
    cable = k.rubber("cable", "#101014", rough=0.6)

    zc = Z0 + H / 2
    k.box_minmax("cabinet", (-W / 2, -0.08, Z0), (W / 2, 0.22, Z0 + H), steel, bev=0.02)
    k.panel("screen", W - 0.08, H - 0.08, (0, -0.082, zc), mat=face)
    for z in (Z0, Z0 + H):
        k.box(f"edge_h{z}", (W, 0.014, 0.014), (0, -0.088, z), cyan, bev=0)
    for s in (-1, 1):
        k.box(f"edge_v{s}", (0.014, 0.014, H), (s * W / 2, -0.088, zc), cyan, bev=0)
    # Legs with bracing behind the cabinet.
    for x in (-W / 2 + 0.3, 0, W / 2 - 0.3):
        k.box(f"leg{x}", (0.1, 0.1, Z0 + H * 0.6), (x, 0.5, (Z0 + H * 0.6) / 2), steel, bev=0.004, segs=1)
        k.poly_tube(f"strut{x}", [(x, 0.5, Z0 + 0.4), (x, 0.22, Z0 + 0.9)], 0.025, steel, bevel_res=1)
        k.box(f"foot{x}", (0.3, 0.3, 0.05), (x, 0.5, 0.025), steel, bev=0.004, segs=1)
    for s in (-1, 1):
        k.poly_tube(f"x_brace{s}", [(-W / 2 + 0.3, 0.5, 0.2 if s > 0 else Z0), (W / 2 - 0.3, 0.5, Z0 if s > 0 else 0.2)], 0.018, steel, bevel_res=1)
    # Catwalk under the screen with a rail, and spotlights on arms.
    k.box_minmax("catwalk", (-W / 2, -0.7, Z0 - 0.08), (W / 2, -0.1, Z0 - 0.03), steel, bev=0.004, segs=1)
    k.box("walk_rail", (W, 0.03, 0.03), (0, -0.68, Z0 + 0.45), steel, bev=0.003, segs=1)
    for x in (-W / 2 + 0.05, -W / 6, W / 6, W / 2 - 0.05):
        k.box(f"walk_post{x}", (0.03, 0.03, 0.5), (x, -0.68, Z0 + 0.2), steel, bev=0.003, segs=1)
    for x in (-1.3, 0, 1.3):
        k.poly_tube(f"spot_arm{x}", [(x, -0.3, Z0 - 0.05), (x, -0.75, Z0 + 0.05)], 0.015, steel, bevel_res=1)
        k.box(f"spot{x}", (0.16, 0.2, 0.12), (x, -0.8, Z0 + 0.12), steel, rotation=(-0.7, 0, 0), bev=0.02)
        k.box(f"spot_lens{x}", (0.12, 0.01, 0.08), (x, -0.73, Z0 + 0.2), warm, rotation=(-0.7, 0, 0), bev=0)
    k.tube("cable", [(W / 2 - 0.3, 0.45, 0.05), (W / 2 - 0.3, 0.42, Z0), (W / 2 - 0.5, 0.24, Z0 + 0.3)], 0.02, cable, resolution=3, bevel_res=1)
