"""Yatai food cart, retrofitted: a wood cart on two big steel-rimmed wheels
with a push handle, a counter, a slatted roof on steel posts, a printed
noren, a glowing red lantern, a warm LED strip under the roof edge, a
steaming stock pot and a little lit menu screen. Customer side -Y."""

import math

import ui

TEX = 1024


def noren_image():
    u = ui.UI("cart_noren", 512, 160, bg="#1c2a4a")
    for x in (170, 340):
        u.rect(x - 3, 30, 6, 130, "#0e1424")
    u.text("ら", 85, 92, 84, "#f4efe6", align="CENTER", font=ui.JA)
    u.text("ー", 256, 92, 84, "#f4efe6", align="CENTER", font=ui.JA)
    u.text("麺", 427, 92, 84, "#f4efe6", align="CENTER", font=ui.JA)
    u.rect(0, 0, 512, 16, "#c41e2e")
    return u.render()


def menu_image():
    u = ui.UI("cart_menu", 256, 192, bg="#070912")
    u.rect(0, 0, 256, 36, "#ff3a8a")
    u.text("今夜", 128, 18, 24, "#ffffff", align="CENTER", font=ui.JA)
    for i, (n, p) in enumerate((("醤油", "800"), ("味噌", "900"), ("おでん", "400"))):
        y = 64 + i * 42
        u.text(n, 16, y, 24, "#e8f6ff", font=ui.JA)
        u.text("¥" + p, 240, y, 22, "#7ff6ff", align="RIGHT", font=ui.MONO)
    return u.render(glow=0.2)


def lantern_image():
    u = ui.UI("cart_lantern", 128, 128, bg="#ff3a1a")
    u.text("酒", 64, 64, 96, "#1a0806", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    wood = k.wood("wood", light="#9a6a3e", dark="#5a3a1e", grain=12, along="X", worn="#c89a6a", wear=0.5, rough=0.55)
    top = k.wood("top", light="#c08e5c", dark="#80562f", grain=10, along="X", worn="#dcb88c", wear=0.5, rough=0.5, varnish=0.2)
    steel = k.shell("steel", "#22212a", rough=0.4, wear=0.35, under="#8a8c92")
    tire = k.rubber("tire", "#111114", rough=0.85)
    pot = k.metal("pot", "#b8bcc2", rough=0.25, dirt=0.5)
    noren = k.decal("noren", noren_image(), rough=0.9)
    menu = k.screen_img("menu", menu_image(), strength=1.5)
    lantern = k.neon("lantern", "#ff3a1a", strength=2.0)
    lantern_ink = k.screen_img("lantern_ink", lantern_image(), strength=1.0)
    warm = k.neon("warm", "#ffd9a0", strength=6.0)
    cap = k.rubber("cap", "#141016", rough=0.6)

    W, D = 1.8, 0.9
    k.box_minmax("cart", (-W / 2, -0.4, 0.3), (W / 2, 0.45, 0.9), wood, bev=0.012)
    for i in range(5):
        x = -W / 2 + 0.18 + i * 0.36
        k.box_minmax(f"slat{i}", (x - 0.008, -0.412, 0.32), (x + 0.008, -0.4, 0.88), steel, bev=0)
    k.box_minmax("counter", (-W / 2 - 0.05, -0.62, 0.9), (W / 2 + 0.05, 0.45, 0.96), top, bev=0.01)
    k.box_minmax("counter_glow", (-W / 2, -0.62, 0.885), (W / 2, -0.605, 0.9), warm, bev=0)
    # Wheels on the short sides, push handle at +X.
    for s in (-1, 1):
        k.cyl(f"wheel{s}", 0.36, 0.08, (s * (W / 2 + 0.06), 0.1, 0.36), tire, rotation=(0, math.pi / 2, 0), verts=28, bev=0.015)
        k.cyl(f"rim{s}", 0.25, 0.09, (s * (W / 2 + 0.06), 0.1, 0.36), steel, rotation=(0, math.pi / 2, 0), verts=24, bev=0.01)
    k.poly_tube("handle", [(W / 2, -0.3, 0.8), (W / 2 + 0.5, -0.3, 0.85), (W / 2 + 0.5, 0.35, 0.85), (W / 2, 0.35, 0.8)], 0.02, steel)
    # Posts and a slatted, sloping roof.
    for x in (-W / 2 + 0.04, W / 2 - 0.04):
        for y in (-0.36, 0.42):
            k.box_minmax(f"post{x:.2f}{y}", (x - 0.025, y - 0.025, 0.96), (x + 0.025, y + 0.025, 2.0 if y > 0 else 1.9), steel, bev=0.004, segs=1)
    roof_slope = math.atan2(0.1, 1.2)
    k.box("roof", (W + 0.3, 1.3, 0.05), (0, 0.0, 1.98), wood, rotation=(roof_slope, 0, 0), bev=0.01)
    for i in range(7):
        x = -W / 2 - 0.1 + i * (W + 0.2) / 6
        k.box(f"rib{i}", (0.03, 1.3, 0.03), (x, 0.0, 2.02), steel, rotation=(roof_slope, 0, 0), bev=0.004, segs=1)
    k.box("roof_strip", (W + 0.1, 0.02, 0.012), (0, -0.6, 1.89), warm, bev=0)
    # Noren hanging from the front edge of the roof.
    k.panel("noren", W, 0.4, (0, -0.63, 1.7), mat=noren)
    # Red lantern at the front corner.
    k.poly_tube("lantern_hook", [(W / 2 - 0.04, -0.36, 1.85), (W / 2 + 0.15, -0.5, 1.85)], 0.008, steel)
    prof = [(0.06, 0.0), (0.12, 0.05), (0.14, 0.15), (0.12, 0.25), (0.06, 0.3)]
    k.lathe("lantern", prof, lantern, location=(W / 2 + 0.15, -0.5, 1.4), verts=20)
    k.wrap("lantern_label", 0.143, 0.1, (W / 2 + 0.15, -0.5, 1.55), arc=60, mat=lantern_ink, segs=6)
    k.cyl("lantern_top", 0.065, 0.03, (W / 2 + 0.15, -0.5, 1.71), cap, verts=16, bev=0.006)
    k.cyl("lantern_bot", 0.065, 0.03, (W / 2 + 0.15, -0.5, 1.39), cap, verts=16, bev=0.006)
    # Stock pot and the menu screen.
    k.cyl("pot", 0.2, 0.3, (-0.45, 0.15, 1.11), pot, verts=28, bev=0.01)
    k.cyl("lid", 0.205, 0.02, (-0.45, 0.15, 1.27), pot, verts=28, bev=0.006)
    k.cyl("lid_knob", 0.03, 0.03, (-0.45, 0.15, 1.29), cap, verts=12, bev=0.008)
    k.box("menu_stand", (0.3, 0.04, 0.24), (0.45, 0.3, 1.08), steel, rotation=(-0.2, 0, 0), bev=0.01)
    k.panel("menu", 0.26, 0.195, (0.45, 0.3 - 0.022, 1.083), rotation=(-0.2, 0, 0), mat=menu)
