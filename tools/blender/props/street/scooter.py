"""Delivery scooter: a rounded step-through with a little windscreen, LED
headlight, and a 夜便 (YOBIN) delivery box with a glowing logo on the back.
Faces -Y."""

import math

import ui

TEX = 512


def box_image():
    u = ui.UI("scooter_box", 256, 256, bg="#141020")
    u.frame(8, 8, 240, 240, 6, "#46e8ff")
    u.text("夜便", 128, 110, 96, "#ff3ab0", align="CENTER", font=ui.JA)
    u.text("YOBIN 24h", 128, 196, 30, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render(glow=0.3)


def build(k):
    paint = k.shell("paint", "#c8202a", rough=0.3, wear=0.35, under="#8a8c92", clear=0.3)
    dark = k.shell("dark", "#1a1a20", rough=0.4, wear=0.3, under="#8a8c92")
    tire = k.rubber("tire", "#111114", rough=0.85)
    hub = k.metal("hub", "#a8acb2", rough=0.3)
    seat = k.vinyl("seat", "#1a1416", rough=0.4)
    glass = k.glass("glass", "#4a5a66", rough=0.05)
    head = k.neon("head", "#e8f6ff", strength=6.0)
    tail = k.neon("tail", "#ff2a3a", strength=5.0)
    logo = k.screen_img("logo", box_image(), strength=1.4)

    for y in (-0.6, 0.58):
        k.cyl(f"tire{y}", 0.22, 0.1, (0, y, 0.22), tire, rotation=(0, math.pi / 2, 0), verts=24, bev=0.02)
        for s in (-1, 1):
            k.cyl(f"hub{y}{s}", 0.11, 0.02, (s * 0.05, y, 0.22), hub, rotation=(0, math.pi / 2, 0), verts=16, bev=0.004)
    # Front fork and apron, floorboard, rear body and seat.
    k.poly_tube("fork", [(0, -0.6, 0.22), (0, -0.52, 0.6), (0, -0.48, 1.0)], 0.025, dark)
    k.box("fender", (0.14, 0.4, 0.05), (0, -0.62, 0.47), paint, rotation=(0.15, 0, 0), bev=0.02)
    k.box("apron", (0.38, 0.09, 0.62), (0, -0.42, 0.68), paint, rotation=(-0.18, 0, 0), bev=0.04, segs=3)
    k.box("floor", (0.32, 0.55, 0.07), (0, -0.1, 0.34), dark, bev=0.02)
    k.box("rear", (0.36, 0.62, 0.32), (0, 0.38, 0.5), paint, bev=0.1, segs=4)
    k.box("seat", (0.3, 0.56, 0.08), (0, 0.3, 0.7), seat, bev=0.035, segs=3)
    # Handlebars, headlight, mirrors, windscreen.
    k.poly_tube("bars", [(-0.33, -0.47, 1.02), (0, -0.5, 1.0), (0.33, -0.47, 1.02)], 0.016, dark)
    k.box("head_cowl", (0.24, 0.14, 0.14), (0, -0.55, 0.98), paint, bev=0.05)
    k.box("headlight", (0.16, 0.012, 0.05), (0, -0.623, 0.98), head, bev=0)
    for s in (-1, 1):
        k.poly_tube(f"mirror_stem{s}", [(s * 0.22, -0.47, 1.03), (s * 0.27, -0.45, 1.2)], 0.006, dark)
        k.box(f"mirror{s}", (0.1, 0.02, 0.06), (s * 0.28, -0.45, 1.22), dark, bev=0.01)
    k.box("screen", (0.3, 0.008, 0.25), (0, -0.56, 1.17), glass, rotation=(-0.3, 0, 0), bev=0.01)
    k.box("taillight", (0.16, 0.012, 0.04), (0, 0.692, 0.55), tail, bev=0)

    # Delivery box on a rack.
    k.box("rack", (0.36, 0.36, 0.03), (0, 0.55, 0.75), dark, bev=0.005)
    bz = 0.75 + 0.015 + 0.21
    k.box("box", (0.44, 0.42, 0.42), (0, 0.55, bz), dark, bev=0.03)
    k.panel("logo_back", 0.36, 0.36, (0, 0.55 + 0.2115, bz), rotation=(0, 0, math.pi), mat=logo)
    for s in (-1, 1):
        k.panel(f"logo_side{s}", 0.34, 0.34, (s * 0.2215, 0.55, bz), rotation=(0, 0, s * math.pi / 2), mat=logo)
