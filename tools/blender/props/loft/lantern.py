"""Hanging paper lantern, retrofitted: a glowing barrel of paper on dark
ribs with steel caps, a pink neon ring round the bottom and 夜 printed on
both sides, on a cable from a ceiling plate. Origin at the ceiling."""

import math

import ui

TEX = 512
H, R = 0.55, 0.26


def r_at(z):
    return 0.09 + (R - 0.09) * math.sin(math.pi * z / H) ** 0.5


def kanji_image():
    u = ui.UI("lantern_kanji", 160, 240, bg="#ffe0b0")
    u.text("夜", 80, 112, 150, "#3a1408", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    paper = k.neon("paper", "#ffd9a8", strength=0.55)
    rib = k.flat("rib", "#2a2024", rough=0.6)
    steel = k.shell("cap", "#1e1d24", rough=0.38, wear=0.3, under="#8a8c92")
    pink = k.neon("pink", "#ff3ab0", strength=6.0)
    cable = k.rubber("cable", "#121216", rough=0.6)
    ink = k.screen_img("kanji", kanji_image(), strength=0.6)

    top = -0.3
    z0 = top - H  # lantern bottom
    k.cyl("plate", 0.05, 0.015, (0, 0, -0.0075), steel, verts=20, bev=0.003)
    k.cyl("cable", 0.004, 0.3, (0, 0, -0.15), cable, verts=8, bev=0)

    steps = 14
    prof = [(r_at(H * i / steps), z0 + H * i / steps) for i in range(steps + 1)]
    k.lathe("paper", prof, paper, verts=32)
    for i in range(1, 8):
        z = H * i / 8
        k.tube(f"rib{i}", k.ring_pts(r_at(z) + 0.002, z0 + z, 28), 0.0025, rib, resolution=1, bevel_res=1, closed=True)
    for z, name in ((z0, "bottom"), (top, "top")):
        k.cyl(f"cap_{name}", 0.1, 0.035, (0, 0, z), steel, verts=28, bev=0.006)
    k.tube("neon", k.ring_pts(0.104, z0 - 0.005, 28), 0.005, pink, closed=True)
    for facing in (-90, 90):
        k.wrap(f"kanji{facing}", R + 0.004, 0.16, (0, 0, z0 + H / 2), arc=44, mat=ink, segs=8, facing=facing)
