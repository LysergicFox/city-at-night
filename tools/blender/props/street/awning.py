"""Shop awning, 2.4 m: striped canvas on a steel frame sloping out from the
wall, a printed valance with an invented shop name, a warm LED strip under
the front edge and three downlights that wash the pavement. Wall at +Y;
origin at the top of the wall line."""

import math

import ui

TEX = 1024
W, OUT, DROP = 2.4, 0.95, 0.32


def canvas_image():
    u = ui.UI("awning_canvas", 512, 256, bg="#f2e6cf")
    for i in range(0, 512, 64):
        u.rect(i, 0, 32, 256, "#2a7a80")
    return u.render()


def valance_image():
    u = ui.UI("awning_valance", 512, 64, bg="#2a7a80")
    for i in range(0, 512, 64):
        u.rect(i + 32, 0, 32, 64, "#f2e6cf")
    u.rect(150, 6, 212, 52, "#14101e")
    u.text("喫茶 ほたる", 256, 32, 30, "#ffd06a", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    steel = k.shell("steel", "#1e1d26", rough=0.38, wear=0.3, under="#8a8c92")
    canvas = k.decal("canvas", canvas_image(), rough=0.9)
    valance = k.decal("valance", valance_image(), rough=0.9)
    warm = k.neon("warm", "#ffd9a0", strength=6.0)
    down = k.neon("down", "#fff0d8", strength=7.0)
    under = k.flat("under", "#d8ccb4", rough=0.9)

    slope = math.atan2(DROP, OUT)
    L = math.hypot(OUT, DROP)
    mid = (-OUT / 2, -DROP / 2)
    # Canvas: a thin slab with the stripes printed on top.
    k.box("canvas", (W, L, 0.02), (0, mid[0], mid[1]), under, rotation=(slope, 0, 0), bev=0.005, segs=1)
    nrm = (-math.sin(slope), math.cos(slope))  # top-surface normal in (y, z)
    k.panel("canvas_top", W - 0.01, L - 0.01, (0, mid[0] + nrm[0] * 0.0105, mid[1] + nrm[1] * 0.0105), rotation=(slope - math.pi / 2, 0, 0), mat=canvas)
    # Valance and its frame bar.
    k.box("front_bar", (W + 0.04, 0.04, 0.04), (0, -OUT, -DROP), steel, bev=0.008)
    k.panel("valance", W, 0.16, (0, -OUT - 0.022, -DROP - 0.1), mat=valance)
    k.box("valance_back", (W, 0.005, 0.16), (0, -OUT - 0.017, -DROP - 0.1), under, bev=0)
    # Side arms, wall rail and brackets.
    k.box("wall_rail", (W + 0.04, 0.04, 0.05), (0, -0.02, 0), steel, bev=0.008)
    for s in (-1, 1):
        k.box(f"arm{s}", (0.03, L, 0.03), (s * (W / 2 + 0.01), mid[0], mid[1]), steel, rotation=(slope, 0, 0), bev=0.005)
        k.poly_tube(f"strut{s}", [(s * (W / 2 + 0.01), -0.01, -0.45), (s * (W / 2 + 0.01), -OUT * 0.7, -DROP * 0.7 - 0.02)], 0.012, steel)
    # Light: an LED strip under the front edge and three downlights.
    k.box("strip", (W - 0.1, 0.02, 0.012), (0, -OUT + 0.03, -DROP - 0.03), warm, bev=0)
    for x in (-0.8, 0, 0.8):
        y = -OUT * 0.55
        k.cyl(f"can{x}", 0.05, 0.03, (x, y, -DROP * 0.55 - 0.02), steel, verts=16, bev=0.006)
        k.cyl(f"downlight{x}", 0.035, 0.006, (x, y, -DROP * 0.55 - 0.036), down, verts=16, bev=0)
