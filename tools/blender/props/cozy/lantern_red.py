"""A red chōchin: a glowing barrel of red paper with painted dark ribs,
lacquered caps, 祭 printed on both sides and a red tassel. The workhorse
lantern for shop fronts and festival strings; light enough (~600
triangles) to hang by the dozen. 0.62 m tall; origin at the hook."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402
import ui  # noqa: E402

TEX = 256
H, R = 0.42, 0.17
RED = "#ff3a1a"
GLOW = 1.0


def r_at(z):
    return 0.07 + (R - 0.07) * max(0.0, math.sin(math.pi * z / H)) ** 0.6


def kanji_image():
    u = ui.UI("cozy_matsuri", 128, 192, bg=RED)
    for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (0, 0)):
        u.text("祭", 64 + dx, 96 + dy, 300, "#2a060c", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    """Hybrid style: wavering ink ribs, inked caps and tassel, chunky caps."""
    top = -0.06
    z0 = top - H
    paper = c.ribbed_paper(k, "paper", RED, c.INK, 7, z0, top, strength=GLOW, width=0.13, wobble=0.35)
    cap = c.hard(k, "cap", "#3a2a2a", rough=0.35, crease=0.02, hatch=0.6, freq=30.0)
    tassel = c.hard(k, "tassel", "#e8303a", rough=0.8, crease=0.02, hatch=0.6, freq=30.0)
    C = 1.2  # chunky caps
    kanji = k.screen_img("matsuri", kanji_image(), strength=GLOW)

    k.cyl("hook", 0.006, 0.06, (0, 0, -0.03), cap, verts=6, bev=0)
    steps = 10
    prof = [(r_at(H * i / steps), z0 + H * i / steps) for i in range(steps + 1)]
    k.lathe("paper", prof, paper, verts=20)
    for z, name in ((z0 - 0.01, "bottom"), (top + 0.005, "top")):
        k.cyl(f"cap_{name}", 0.075 * C, 0.03 * C, (0, 0, z), cap, verts=16, bev=0.004)
    k.cyl("tassel_cord", 0.005, 0.05, (0, 0, z0 - 0.05), tassel, verts=6, bev=0)
    k.cyl("tassel", 0.018 * C, 0.09 * C, (0, 0, z0 - 0.12), tassel, verts=8, radius2=0.008, bev=0)
    for facing in (-90, 90):
        k.wrap(f"kanji{facing}", R + 0.003, 0.2, (0, 0, z0 + H / 2), arc=60, mat=kanji, segs=8, facing=facing)
