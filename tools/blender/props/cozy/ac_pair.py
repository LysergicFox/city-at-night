"""Two outdoor AC units stacked on a wall bracket, soft and clean for the
anime look: rounded cream cases, big round fan grilles, mint pipe covers
running up into the wall and a little potted cactus someone left on top.
Wall at +Y; origin on the wall at the middle of the lower unit."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    body = c.hard(k, "body", "#f4ecdc", shadow="#9a9488", ao=0.35, rough=0.4)
    grille = c.cel(k, "grille", "#3c4250", rough=0.6)
    mint = c.hard(k, "mint", "#7fd6c0", shadow="#3a8a80", ao=0.3, rough=0.45)
    steel = c.cel(k, "steel", "#4a5260", rough=0.5, metal=0.2)

    for name, z in (("low", 0.0), ("high", 0.66)):
        x = 0.0
        k.box(name, (0.78, 0.28, 0.54), (x, -0.2, z), body, bev=0.035)
        k.cyl(f"{name}_well", 0.2, 0.012, (x - 0.1, -0.345, z), grille, rotation=(math.pi / 2, 0, 0), verts=24, bev=0)
        for r in (0.195, 0.13, 0.065):
            pts = [(x - 0.1 + r * math.cos(a), -0.355, z + r * math.sin(a)) for a in (i / 20 * math.tau for i in range(20))]
            k.tube(f"{name}_ring{r}", pts, 0.006, body, resolution=1, bevel_res=1, closed=True)
        k.cyl(f"{name}_hub", 0.035, 0.02, (x - 0.1, -0.355, z), body, rotation=(math.pi / 2, 0, 0), verts=12, bev=0.004)
        for i in range(5):
            k.box(f"{name}_vent{i}", (0.15, 0.006, 0.014), (x + 0.25, -0.343, z - 0.14 + i * 0.07), grille, bev=0)
        # Bracket under each unit.
        for bx in (-0.28, 0.28):
            k.box(f"{name}_arm{bx}", (0.04, 0.4, 0.04), (bx, -0.2, z - 0.29), steel, bev=0.004, segs=1)
            k.poly_tube(f"{name}_brace{bx}", [(bx, -0.38, z - 0.29), (bx, -0.02, z - 0.6)], 0.012, steel, bevel_res=1)
    # Pipe covers from each unit up the wall.
    k.box("cover_v", (0.1, 0.08, 1.9), (0.55, -0.04, 0.95), mint, bev=0.012)
    for z in (0.0, 0.66):
        k.box(f"cover_h{z}", (0.2, 0.08, 0.1), (0.45, -0.1, z + 0.12), mint, bev=0.012)
    k.box("cover_cap", (0.14, 0.1, 0.06), (0.55, -0.05, 1.9), mint, bev=0.012)

    # A little cactus in a pot on top.
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    pot = c.hard(k, "pot", "#ff9a7a", shadow="#b04a50", ao=0.3)
    c.pot(k, "pot", pot, 0.06, 0.05, 0.09, location=(-0.2, -0.22, 0.93), soil=soil, verts=12)
    cactus = c.cel(k, "cactus", "#5ab87a", shadow="#2a6a4a", ao=0.3)
    k.cyl("cactus", 0.035, 0.12, (-0.2, -0.22, 1.08), cactus, verts=10, radius2=0.03, bev=0.012)
    k.cyl("cactus_arm", 0.018, 0.06, (-0.17, -0.22, 1.1), cactus, rotation=(0, 0.5, 0), verts=8, bev=0.006)
    k.cyl("flower", 0.016, 0.01, (-0.2, -0.22, 1.145), c.cel(k, "flower", "#ff6aa8"), verts=8, bev=0)
