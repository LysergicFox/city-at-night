"""Public phone booth for the end of main street (the contact page), 1.0 x
1.0 x 2.45 m: a steel frame with glass walls, a gold neon roof outline, a
lit 公衆電話 (public phone) sign, and inside a mustard phone with a
dot-matrix screen under a warm light. Door side faces -Y; origin at floor
centre."""

import math

import ui

TEX = 1024
S, H = 1.0, 2.3


def sign_image():
    u = ui.UI("booth_sign", 256, 64, bg="#1a1408")
    u.text("公衆電話", 92, 32, 30, "#ffe3a0", align="CENTER", font=ui.JA)
    u.text("PHONE", 206, 32, 22, "#ffc857", align="CENTER", font=ui.MONO)
    return u.render(glow=0.3)


def screen_image():
    u = ui.UI("booth_screen", 128, 64, bg="#0a1408")
    u.text("CALL ME", 64, 22, 18, "#7dff9a", align="CENTER", font=ui.MONO)
    u.text("¥10 / 1min", 64, 46, 14, "#7dff9a", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def build(k):
    frame = k.shell("frame", "#22212a", rough=0.38, wear=0.35, under="#8a8c92")
    glass = k.shell("glass", "#3a4a5a", rough=0.3, wear=0.2, under="#8a8c92")
    phone = k.shell("phone", "#e0a42c", rough=0.35, wear=0.35, under="#8a8c92", metallic_under=False)
    dark = k.rubber("dark", "#141418", rough=0.5)
    gold = k.neon("gold", "#ffc857", strength=5.0)
    warm = k.neon("warm", "#ffe3b0", strength=4.0)
    sign = k.screen_img("sign", sign_image(), strength=1.8)
    screen = k.screen_img("screen", screen_image(), strength=1.5)

    k.box("base", (S + 0.06, S + 0.06, 0.08), (0, 0, 0.04), frame, bev=0.01)
    for x in (-1, 1):
        for y in (-1, 1):
            k.box(f"post{x}{y}", (0.06, 0.06, H), (x * S / 2, y * S / 2, H / 2 + 0.08), frame, bev=0.01)
    # Open glazing (the code adds the clear glass): a solid lower back panel,
    # glazing bars on every side.
    k.panel("back", S - 0.06, 0.85, (0, S / 2 - 0.01, 0.5), rotation=(0, 0, math.pi), mat=glass)
    for z in (0.5, 1.7):
        for s in (-1, 1):
            k.box(f"bar_x{z}{s}", (0.025, S, 0.025), (s * S / 2, 0, z), frame, bev=0.004, segs=1)
        k.box(f"bar_y{z}", (S, 0.025, 0.025), (0, S / 2, z), frame, bev=0.004, segs=1)
    k.box("door_handle", (0.03, 0.04, 0.4), (S / 2 - 0.12, -S / 2 - 0.03, 1.1), frame, bev=0.008)
    k.box("door_stile", (0.04, 0.04, H), (S / 2 - 0.08, -S / 2, H / 2 + 0.08), frame, bev=0.006, segs=1)
    for y in (-1, 1):
        k.box(f"waist{y}", (S, 0.04, 0.05), (0, y * S / 2, 0.95), frame, bev=0.006)
    # Roof with a lit sign on each face and a gold outline.
    k.box("roof", (S + 0.12, S + 0.12, 0.26), (0, 0, H + 0.08 + 0.13), frame, bev=0.02)
    for r in (0, math.pi / 2, math.pi, -math.pi / 2):
        c, s_ = math.cos(r), math.sin(r)
        k.panel(f"sign{r:.2f}", S - 0.04, (S - 0.04) / 4, (0.561 * s_, -0.561 * c, H + 0.21), rotation=(0, 0, r), mat=sign)
    z = H + 0.35
    k.tube("outline", [(-S / 2 - 0.06, -S / 2 - 0.06, z), (S / 2 + 0.06, -S / 2 - 0.06, z), (S / 2 + 0.06, S / 2 + 0.06, z), (-S / 2 - 0.06, S / 2 + 0.06, z)], 0.012, gold, resolution=1, bevel_res=1, closed=True)
    k.box("ceiling_light", (0.5, 0.5, 0.02), (0, 0, H + 0.07), warm, bev=0.01)
    # The phone on the back wall: body, handset, screen, keypad, shelf.
    k.box("shelf", (0.6, 0.3, 0.03), (0, S / 2 - 0.17, 0.95), frame, bev=0.006)
    k.box("phone", (0.32, 0.12, 0.46), (0, S / 2 - 0.09, 1.35), phone, bev=0.03)
    k.panel("screen", 0.2, 0.1, (0, S / 2 - 0.152, 1.5), mat=screen)
    for r in range(3):
        for c in range(3):
            k.box(f"key{r}{c}", (0.04, 0.01, 0.03), (-0.06 + c * 0.06, S / 2 - 0.152, 1.38 - r * 0.05), dark, bev=0.004)
    k.box("handset", (0.07, 0.07, 0.3), (-0.2, S / 2 - 0.13, 1.33), phone, bev=0.03)
    k.tube("cord", [(-0.2, S / 2 - 0.13, 1.18), (-0.24, S / 2 - 0.18, 1.0), (-0.1, S / 2 - 0.15, 1.05), (0.0, S / 2 - 0.1, 1.15)], 0.008, dark, resolution=4, bevel_res=1)
