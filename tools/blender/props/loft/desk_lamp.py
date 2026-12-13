"""Articulated desk lamp: a weighted base with a pink light ring and a little
colour-temperature readout, twin-rod arms with brass knuckles and springs,
and a shallow shade with a warm ring light, angled down over the desk."""

import math

import ui

TEX = 512


def lcd_image():
    u = ui.UI("lamp_lcd", 160, 64, bg="#05060a")
    u.text("3200K", 80, 32, 34, "#ffd9a0", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def build(k):
    body = k.shell("body", "#1e1e24", rough=0.35, wear=0.3, under="#8a8c92")
    brass = k.metal("brass", "#c9a24a", rough=0.3, dirt=0.4)
    spring = k.metal("spring", "#9a9ca2", rough=0.3)
    warm = k.neon("warm", "#ffd9a0", strength=4.5)
    pink = k.neon("pink", "#ff3ab0", strength=4.0)
    lcd = k.screen_img("lcd", lcd_image(), strength=1.6)

    # Base.
    k.cyl("base", 0.085, 0.025, (0, 0, 0.0125), body, verts=32, bev=0.006)
    k.tube("base_ring", k.ring_pts(0.084, 0.005, 24), 0.003, pink, closed=True)
    k.panel("lcd", 0.05, 0.02, (0, -0.05, 0.0256), rotation=(-math.pi / 2, 0, 0), mat=lcd)
    k.cyl("hub", 0.024, 0.035, (0, 0.02, 0.042), brass, verts=16, bev=0.004)

    # Arms: twin rods, brass knuckles, a spring on each.
    j0, j1, j2 = (0, 0.02, 0.06), (0, 0.1, 0.31), (0, -0.16, 0.44)
    for a, b in ((j0, j1), (j1, j2)):
        for dx in (-0.012, 0.012):
            k.poly_tube(f"rod{a[2]}{dx}", [(dx, a[1], a[2]), (dx, b[1], b[2])], 0.0045, body, bevel_res=1)
        mid = [(a[i] + b[i]) / 2 for i in range(3)]
        k.poly_tube(f"spring{a[2]}", [(0.0, a[1] * 0.8 + mid[1] * 0.2, a[2] * 0.8 + mid[2] * 0.2 + 0.012), (0.0, mid[1], mid[2] + 0.012)], 0.0055, spring, bevel_res=1)
    for j in (j0, j1, j2):
        k.cyl(f"knuckle{j[2]}", 0.014, 0.04, j, brass, rotation=(0, math.pi / 2, 0), verts=16, bev=0.003)

    # Shade with a warm ring light, built pointing down and then tilted forward.
    shade = k.lathe("shade", [(0.0, 0.065), (0.02, 0.064), (0.036, 0.055), (0.075, 0.009), (0.078, 0.0), (0.072, 0.0), (0.069, 0.006), (0.032, 0.05), (0.0, 0.053)], body, verts=32)
    ring = k.tube("ring", k.ring_pts(0.058, 0.012, 28), 0.0045, warm, closed=True)
    disc = k.cyl("bulb", 0.03, 0.006, (0, 0, 0.045), warm, verts=20, bev=0)
    neck = k.cyl("neck", 0.012, 0.04, (0, 0, 0.08), brass, verts=12, bev=0.002)
    k.group("head", [shade, ring, disc, neck], location=(0, -0.2, 0.37), rotation=(-0.55, 0, 0))
    k.poly_tube("head_link", [j2, (0, -0.19, 0.43)], 0.006, body)
