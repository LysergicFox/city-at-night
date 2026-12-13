"""Kei car, retrofitted: a tall boxy two-tone hatch with LED light bars,
a roof box, wheel-hub light rings and a faint pink underglow. Faces -Y."""

import math

import ui
import vehicles as v

TEX = 1024


def build(k):
    paint = k.shell("paint", "#e8dcc0", rough=0.32, wear=0.3, under="#9a9ca2", clear=0.3)
    accent = k.shell("accent", "#2a7a80", rough=0.35, wear=0.3, under="#9a9ca2")
    glass = k.glass("glass", "#0e141c", rough=0.05)
    trim = k.rubber("trim", "#141418", rough=0.5)
    tire = k.rubber("tire", "#111114", rough=0.85)
    hub = k.metal("hub", "#a8acb2", rough=0.3)
    head = k.neon("head", "#e8f6ff", strength=6.0)
    tail = k.neon("tail", "#ff2a3a", strength=5.0)
    pink = k.neon("under", "#ff3ab0", strength=2.5)
    cyan = k.neon("cyan", "#46e8ff", strength=5.0)

    L, W = 3.3, 1.46
    prof = [(-L / 2, 0.28), (L / 2, 0.28), (L / 2, 1.68), (L / 2 - 0.1, 1.76), (-0.75, 1.76), (-1.2, 1.02), (-L / 2, 0.95)]
    k.prism("body", prof, W, (0, 0, 0), paint, bev=0.06, segs=3)
    k.box_minmax("band", (-W / 2 - 0.006, -L / 2 + 0.03, 0.3), (W / 2 + 0.006, L / 2 - 0.03, 0.62), accent, bev=0.04)
    for y in (-1.05, 1.1):
        k.cyl(f"arch{y}", 0.33, W + 0.016, (0, y, 0.28), trim, rotation=(0, math.pi / 2, 0), verts=24, bev=0.01)
        for s in (-1, 1):
            v.wheel(k, f"wheel{y}{s}", s * (W / 2 - 0.08), y, 0.28, 0.17, tire, hub, glow=cyan)

    # Glass.
    v.slope_panel(k, "windscreen", W - 0.16, (-1.2, 1.02), (-0.75, 1.76), glass)
    v.side_panels(k, "side_win", W / 2 + 0.002, -0.68, 1.45, 1.08, 1.62, glass)
    for s in (-1, 1):
        k.box(f"pillar{s}", (0.014, 0.08, 0.58), (s * (W / 2 + 0.004), 0.38, 1.35), trim, bev=0)
    k.panel("rear_win", W - 0.26, 0.44, (0, L / 2 + 0.002, 1.38), rotation=(0, 0, math.pi), mat=glass)

    # Front: LED headlight bars, cyan running light, grille, bumper.
    fy = -L / 2
    for s in (-1, 1):
        k.box(f"headlight{s}", (0.32, 0.014, 0.06), (s * 0.48, fy - 0.004, 0.84), head, bev=0)
        k.box(f"mirror{s}", (0.13, 0.05, 0.08), (s * (W / 2 + 0.07), -0.78, 1.12), trim, bev=0.015)
        k.box(f"tail{s}", (0.06, 0.014, 0.4), (s * 0.62, L / 2 + 0.004, 1.02), tail, bev=0)
    k.box("drl", (0.5, 0.012, 0.016), (0, fy - 0.004, 0.74), cyan, bev=0)
    k.box("grille", (0.52, 0.012, 0.12), (0, fy - 0.003, 0.56), trim, bev=0.01)
    k.box_minmax("bumper_f", (-W / 2, fy - 0.05, 0.26), (W / 2, fy + 0.06, 0.42), trim, bev=0.03)
    k.box_minmax("bumper_b", (-W / 2, L / 2 - 0.06, 0.26), (W / 2, L / 2 + 0.05, 0.42), trim, bev=0.03)
    k.box("tail_bar", (W - 0.3, 0.012, 0.02), (0, L / 2 + 0.004, 0.72), tail, bev=0)
    v.plates(k, ui, "kei", "12-34", fy - 0.05, L / 2 + 0.05, 0.36)

    # Roof rack with a cargo box, and a soft underglow.
    for y in (0.05, 1.15):
        k.box(f"rack{y}", (W - 0.2, 0.04, 0.04), (0, y, 1.8), trim, bev=0.008)
    k.box("cargo", (0.95, 1.2, 0.22), (0, 0.6, 1.93), accent, bev=0.06, segs=3)
    k.box("cargo_glow", (0.96, 0.02, 0.016), (0, 0.0, 1.9), cyan, bev=0)
    k.tube("underglow", [(-0.6, -1.4, 0.22), (0.6, -1.4, 0.22), (0.6, 1.4, 0.22), (-0.6, 1.4, 0.22)], 0.012, pink, resolution=1, bevel_res=1, closed=True)
