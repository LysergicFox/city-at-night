"""Cab-over delivery van with a big ad screen down each flank for the
invented 夜便 (YOBIN) night courier, an amber roof light bar and LED head
and tail lights. Faces -Y."""

import math

import ui
import vehicles as v

TEX = 1024


def ad_image():
    u = ui.UI("van_ad", 512, 280, bg="#0e0a1e")
    u.frame(6, 6, 500, 268, 4, "#46e8ff")
    u.text("夜便", 30, 92, 110, "#ff3ab0", font=ui.JA)
    u.text("YOBIN", 34, 176, 40, "#7ff6ff", font=ui.MONO)
    u.text("24h 配達 ・ 雨でも", 34, 232, 26, "#ffffff", font=ui.JA)
    u.rect(330, 120, 130, 100, "#c9a24a")
    u.rect(330, 160, 130, 8, "#8a6a2a")
    u.cat(395, 104, 90, "#ffd06a", eyes="#0e0a1e")
    return u.render(glow=0.25, scan=0.1)


def build(k):
    paint = k.shell("paint", "#d8dce2", rough=0.35, wear=0.35, under="#8a8c92")
    trim = k.rubber("trim", "#141418", rough=0.5)
    glass = k.glass("glass", "#0e141c", rough=0.05)
    tire = k.rubber("tire", "#111114", rough=0.85)
    hub = k.metal("hub", "#a8acb2", rough=0.3)
    head = k.neon("head", "#e8f6ff", strength=6.0)
    tail = k.neon("tail", "#ff2a3a", strength=5.0)
    amber = k.neon("amber", "#ffb04a", strength=5.0)
    ad = k.screen_img("ad", ad_image(), strength=1.5)

    L, W = 3.4, 1.48
    prof = [(-L / 2, 0.3), (L / 2, 0.3), (L / 2, 1.9), (L / 2 - 0.08, 1.96), (-1.45, 1.96), (-L / 2, 1.1)]
    k.prism("body", prof, W, (0, 0, 0), paint, bev=0.05, segs=3)
    k.box_minmax("skirt", (-W / 2 - 0.006, -L / 2 + 0.03, 0.3), (W / 2 + 0.006, L / 2 - 0.03, 0.45), trim, bev=0.03)
    for y in (-1.0, 1.15):
        k.cyl(f"arch{y}", 0.32, W + 0.016, (0, y, 0.28), trim, rotation=(0, math.pi / 2, 0), verts=24, bev=0.01)
        for s in (-1, 1):
            v.wheel(k, f"wheel{y}{s}", s * (W / 2 - 0.08), y, 0.27, 0.17, tire, hub)

    v.slope_panel(k, "windscreen", W - 0.14, (-L / 2 + 0.02, 1.16), (-1.47, 1.9), glass)
    v.side_panels(k, "cab_win", W / 2 + 0.002, -1.38, -0.78, 1.15, 1.75, glass)
    v.side_panels(k, "ad", W / 2 + 0.003, -0.6, 1.6, 0.6, 1.8, ad)
    for s in (-1, 1):
        k.box(f"headlight{s}", (0.26, 0.014, 0.08), (s * 0.5, -L / 2 - 0.004, 0.68), head, bev=0)
        k.box(f"tail{s}", (0.08, 0.014, 0.5), (s * 0.62, L / 2 + 0.004, 0.85), tail, bev=0)
        k.box(f"mirror{s}", (0.12, 0.05, 0.16), (s * (W / 2 + 0.08), -1.4, 1.35), trim, bev=0.015)
    k.box("door_seam", (0.012, 0.012, 1.4), (0, L / 2 + 0.003, 1.1), trim, bev=0)
    k.box_minmax("bumper_f", (-W / 2, -L / 2 - 0.05, 0.28), (W / 2, -L / 2 + 0.05, 0.44), trim, bev=0.03)
    k.box_minmax("bumper_b", (-W / 2, L / 2 - 0.05, 0.28), (W / 2, L / 2 + 0.05, 0.44), trim, bev=0.03)
    v.plates(k, ui, "van", "24-77", -L / 2 - 0.05, L / 2 + 0.05, 0.37)
    # Amber light bar on the cab roof.
    k.box("bar", (0.9, 0.16, 0.06), (0, -1.1, 1.99), trim, bev=0.02)
    k.box("bar_light", (0.84, 0.17, 0.03), (0, -1.1, 2.005), amber, bev=0.01)
