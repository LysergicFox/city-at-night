"""Wall-hung outdoor AC unit on a steel bracket: a fan grille, side vents,
pipes taped together running into the wall and a rusty drip stain under it.
Wall at +Y; origin at the wall, at the unit's centre height."""

import math

import ui

TEX = 512


def stain_image():
    u = ui.UI("ac_stain", 64, 256, bg="#000000")
    u.rect(24, 0, 16, 256, "#3a2a1a")
    u.rect(28, 0, 8, 200, "#5a3a1c")
    return u.render()


def build(k):
    body = k.shell("body", "#d8d6ce", rough=0.4, wear=0.45, under="#8a8c92", metallic_under=False)
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.5, under="#8a6a4a")
    grille = k.rubber("grille", "#141418", rough=0.6)
    tape = k.plastic("tape", "#e8e4dc", rough=0.6, dirt=0.6)
    stain = k.decal("stain", stain_image(), rough=0.9)
    cyan = k.neon("cyan", "#46e8ff", strength=3.0)

    k.box("body", (0.8, 0.3, 0.56), (0, -0.2, 0), body, bev=0.02)
    k.cyl("fan_well", 0.21, 0.01, (-0.08, -0.351, 0), grille, rotation=(math.pi / 2, 0, 0), verts=24, bev=0)
    # Fan guard: rings in the front plane and a hub.
    for r in (0.2, 0.135, 0.07):
        pts = [(-0.08 + r * math.cos(i * math.pi / 10), -0.36, r * math.sin(i * math.pi / 10)) for i in range(20)]
        k.tube(f"ring{r}", pts, 0.005, body, resolution=1, bevel_res=1, closed=True)
    for i in range(4):
        a = i * math.pi / 4
        k.poly_tube(f"spoke{i}", [(-0.08 - 0.2 * math.cos(a), -0.36, -0.2 * math.sin(a)), (-0.08 + 0.2 * math.cos(a), -0.36, 0.2 * math.sin(a))], 0.004, body, bevel_res=1)
    k.cyl("hub", 0.035, 0.02, (-0.08, -0.36, 0), body, rotation=(math.pi / 2, 0, 0), verts=12, bev=0.004)
    for i in range(5):
        k.box(f"vent{i}", (0.16, 0.006, 0.012), (0.27, -0.352, -0.15 + i * 0.07), grille, bev=0)
    k.box("status", (0.03, 0.006, 0.008), (0.3, -0.352, 0.22), cyan, bev=0)
    # Bracket arms under the unit.
    for x in (-0.3, 0.3):
        k.box(f"arm{x}", (0.04, 0.42, 0.04), (x, -0.21, -0.3), steel, bev=0.004, segs=1)
        k.poly_tube(f"brace{x}", [(x, -0.4, -0.3), (x, -0.02, -0.62)], 0.012, steel, bevel_res=1)
    # Taped pipes into the wall.
    k.tube("pipes", [(0.4, -0.15, -0.1), (0.5, -0.12, -0.12), (0.52, -0.06, 0.05), (0.52, -0.03, 0.25)], 0.03, tape, resolution=3, bevel_res=1)
    k.panel("stain", 0.06, 0.5, (0, -0.002, -0.55), mat=stain)
