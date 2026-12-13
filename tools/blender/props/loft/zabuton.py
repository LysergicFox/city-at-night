"""Zabuton floor cushion: a plump indigo square with a printed hemp-leaf
style lattice, a tufted centre and corner tassels."""

import math

import ui

TEX = 512


def top_image():
    u = ui.UI("zabuton_top", 256, 256, bg="#1c2a4a")
    s = 32
    for gx in range(0, 256 + s, s):
        for gy in range(0, 256 + s, s):
            u.poly([(gx, gy - 10), (gx + 10, gy), (gx, gy + 10), (gx - 10, gy)], "#2e4470")
            u.poly([(gx, gy - 4), (gx + 4, gy), (gx, gy + 4), (gx - 4, gy)], "#ff7ad0")
    u.frame(6, 6, 244, 244, 5, "#ff7ad0")
    return u.render()


def build(k):
    fabric = k.plastic("fabric", "#22345a", rough=0.95, dirt=0.3, scuff=0.0)
    thread = k.flat("thread", "#ff7ad0", rough=0.8)
    top = k.decal("top", top_image(), rough=0.95)

    S, T = 0.6, 0.09
    k.box("cushion", (S, S, T), (0, 0, T / 2), fabric, bev=0.035, segs=4)
    k.panel("top", S - 0.08, S - 0.08, (0, 0, T + 0.0006), rotation=(-math.pi / 2, 0, 0), mat=top)
    k.cyl("tuft", 0.014, 0.008, (0, 0, T + 0.002), thread, verts=12, bev=0.003)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (S / 2 - 0.015), sy * (S / 2 - 0.015)
            k.poly_tube(f"tassel{sx}{sy}", [(x, y, T / 2), (x + sx * 0.03, y + sy * 0.03, T / 2 - 0.02)], 0.005, thread, bevel_res=1)
