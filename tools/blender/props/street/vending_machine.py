"""Drink vending machine with its recycling bin: a white cabinet with a blue
header, a lit window of drinks with price tags (つめた～い cold rows in
blue, あったか～い hot in red), a coin and card panel, a dispense flap, a
side graphic and a little bin for empties. Faces -Y."""

import math

import ui

TEX = 1024


def drinks_image():
    u = ui.UI("vend_drinks", 480, 440, bg="#e8f0f8")
    cols = ("#c41e2e", "#1f5a3a", "#ffd23a", "#1c2a4a", "#ff7a4a", "#46c8e8")
    for row in range(3):
        y = 12 + row * 142
        for i in range(6):
            x = 14 + i * 76
            c = cols[(i + row * 3) % len(cols)]
            if (i + row) % 3 == 0:
                u.bottle_icon(x + 30, y + 52, 96, c)
            else:
                u.rect(x + 10, y + 12, 40, 86, c)
                u.rect(x + 10, y + 34, 40, 16, "#ffffff")
            u.rect(x + 4, y + 106, 56, 22, "#1a1a20")
            u.text("¥" + ("130", "160", "120", "150")[(i + row) % 4], x + 32, y + 117, 15, "#ffd06a", align="CENTER", font=ui.MONO)
        band = "#1f6ad8" if row < 2 else "#d82a2a"
        u.rect(0, y + 130, 480, 10, band)
    return u.render(glow=0.2)


def header_image():
    u = ui.UI("vend_header", 512, 96, bg="#1a3a8a")
    u.text("つめた～い", 120, 48, 40, "#7ff6ff", align="CENTER", font=ui.JA)
    u.rect(250, 16, 4, 64, "#ffffff")
    u.text("あったか～い", 384, 48, 40, "#ff8a6a", align="CENTER", font=ui.JA)
    return u.render(glow=0.25)


def side_image():
    u = ui.UI("vend_side", 256, 512, bg="#1a3a8a")
    u.circle(128, 170, 100, "#46c8e8")
    u.bottle_icon(128, 190, 170, "#ffffff")
    u.text("夜", 128, 360, 110, "#ffffff", align="CENTER", font=ui.JA)
    u.text("DRINK", 128, 460, 40, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render()


def bin_image():
    u = ui.UI("vend_bin", 256, 128, bg="#1f6ad8")
    u.text("あきかん・ペットボトル", 128, 46, 22, "#ffffff", align="CENTER", font=ui.JA)
    u.text("CANS / BOTTLES", 128, 92, 22, "#ffffff", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    body = k.shell("body", "#e8eaee", rough=0.3, wear=0.3, under="#9a9ca2", metallic_under=False)
    blue = k.shell("blue", "#1a3a8a", rough=0.35, wear=0.25, under="#9a9ca2")
    dark = k.rubber("dark", "#121218", rough=0.5)
    chrome = k.metal("chrome", "#c8ccd2", rough=0.22, dirt=0.4)
    drinks = k.screen_img("drinks", drinks_image(), strength=1.5)
    header = k.screen_img("header", header_image(), strength=1.8)
    side = k.decal("side", side_image())
    bin_label = k.decal("bin_label", bin_image())
    green = k.neon("green", "#3dff86", strength=5.0)
    white = k.neon("white", "#f0f6ff", strength=4.0)

    W, D, H = 1.0, 0.72, 1.83
    fy = -D / 2
    k.box_minmax("cabinet", (-W / 2, -D / 2, 0.05), (W / 2, D / 2, H), body, bev=0.02)
    k.box_minmax("plinth", (-W / 2 + 0.02, -D / 2 + 0.03, 0), (W / 2 - 0.02, D / 2 - 0.02, 0.06), dark, bev=0.006)
    k.box_minmax("top", (-W / 2 - 0.005, -D / 2 - 0.02, H - 0.16), (W / 2 + 0.005, D / 2, H + 0.01), blue, bev=0.015)
    k.panel("header", W - 0.1, (W - 0.1) * 96 / 512, (0, fy - 0.0205, H - 0.075), mat=header)
    # Drink window: a deep frame, the lit display, and a light strip above it.
    k.box_minmax("window_frame", (-W / 2 + 0.03, fy - 0.03, 0.78), (W / 2 - 0.03, fy + 0.01, H - 0.19), blue, bev=0.012)
    k.panel("drinks", 0.88, 0.88 * 440 / 480, (0, fy - 0.0305, 1.235), mat=drinks)
    k.box("window_light", (0.86, 0.02, 0.012), (0, fy - 0.04, H - 0.205), white, bev=0)
    # Lower panel: coin and card slots, change cup, dispense flap.
    k.box_minmax("coin_panel", (0.18, fy - 0.035, 0.42), (W / 2 - 0.04, fy + 0.01, 0.74), dark, bev=0.01)
    k.box("coin_slot", (0.008, 0.006, 0.05), (0.32, fy - 0.038, 0.66), chrome, bev=0)
    k.box("card", (0.12, 0.006, 0.07), (0.32, fy - 0.038, 0.55), chrome, bev=0.004)
    k.box("card_led", (0.02, 0.004, 0.006), (0.36, fy - 0.042, 0.59), green, bev=0)
    k.box("change", (0.08, 0.03, 0.05), (0.32, fy - 0.045, 0.46), chrome, bev=0.008)
    k.box_minmax("flap_frame", (-W / 2 + 0.06, fy - 0.035, 0.1), (W / 2 - 0.06, fy + 0.01, 0.34), dark, bev=0.01)
    k.box("flap", (W - 0.18, 0.012, 0.18), (0, fy - 0.038, 0.22), blue, rotation=(0.08, 0, 0), bev=0.006)
    for s in (-1, 1):
        k.panel(f"side{s}", 0.56, 1.12, (s * (W / 2 + 0.001), 0.0, 1.0), rotation=(0, 0, s * math.pi / 2), mat=side)

    # Recycling bin to the right.
    bx = W / 2 + 0.25
    k.box_minmax("bin", (bx - 0.18, -0.2, 0), (bx + 0.18, 0.2, 0.72), blue, bev=0.03)
    k.box("bin_top", (0.36, 0.4, 0.04), (bx, 0, 0.74), body, bev=0.012)
    for dx in (-0.08, 0.08):
        k.cyl(f"bin_hole{dx}", 0.045, 0.012, (bx + dx, -0.05, 0.758), dark, verts=16, bev=0)
    k.panel("bin_label", 0.32, 0.16, (bx, -0.2015, 0.5), mat=bin_label)
