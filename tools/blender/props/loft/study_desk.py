"""The study desk: a warm wood top on a dark steel frame, a drawer pedestal
with light-strip pulls, a monitor on an arm running a flashcard app (sticky
notes on its corner), a backlit keyboard, mouse and pad, headphones on a
hook and a cable down the back. Back to the wall (+Y)."""

import math

import ui

TEX = 1024


def screen_image():
    u = ui.UI("desk_screen", 640, 360, bg="#0a0c16")
    u.rect(0, 0, 640, 40, "#141a30")
    u.text("復習 REVIEW", 16, 20, 22, "#9ad8ff", font=ui.JA)
    u.text("24 / 60", 624, 20, 20, "#ffd06a", align="RIGHT", font=ui.MONO)
    # Level and progress on the left.
    u.text("N5", 70, 90, 40, "#7ff6ff", align="CENTER", font=ui.MONO)
    u.bars(22, 130, 96, 140, [0.9, 0.75, 0.5, 0.3, 0.6], "#7ff6ff", gap=0.3)
    # The card.
    u.rect(150, 58, 340, 224, "#f4efe6")
    u.rect(150, 58, 340, 10, "#ff3a8a")
    u.text("猫", 320, 156, 128, "#1a1410", align="CENTER", font=ui.JA)
    u.text("ねこ ・ cat", 320, 252, 30, "#b8432a", align="CENTER", font=ui.JA)
    # Answer buttons.
    for i, (lab, col) in enumerate((("もう一度", "#ff4a5a"), ("難しい", "#ffb04a"), ("良い", "#7ff6ff"), ("簡単", "#a8e07a"))):
        x = 70 + i * 130
        u.rect(x, 298, 116, 42, "#141a30")
        u.rect(x, 336, 116, 4, col)
        u.text(lab, x + 58, 316, 20, col, align="CENTER", font=ui.JA)
    # Streak with the cat mascot.
    u.cat(565, 140, 70, "#ff9ad8", eyes="#0a0c16")
    u.text("連続", 565, 206, 20, "#ff9ad8", align="CENTER", font=ui.JA)
    u.text("12日", 565, 234, 22, "#ffffff", align="CENTER", font=ui.JA)
    return u.render(scan=0.08, glow=0.2)


def keyboard_image():
    u = ui.UI("desk_keys", 512, 160, bg="#07070b")
    rows = (14, 14, 13, 12)
    for r, n in enumerate(rows):
        kw = 476 / 14
        x0 = 18 + r * kw * 0.3
        for c in range(n):
            u.rect(x0 + c * kw + 2, 12 + r * 30, kw - 4, 24, "#1c1c28")
            u.rect(x0 + c * kw + 2, 34 + r * 30, kw - 4, 2, "#ff3ab0" if (c + r) % 5 else "#46e8ff")
    u.rect(140, 132, 220, 22, "#1c1c28")
    u.rect(140, 152, 220, 2, "#46e8ff")
    return u.render(glow=0.25)


def note_image(i):
    bg, text = (("#ffe86a", "は"), ("#ff9ad8", "を"), ("#7ff6ff", "が"))[i]
    u = ui.UI(f"desk_note{i}", 96, 96, bg=bg)
    u.text(text, 48, 46, 64, "#2a1a10", align="CENTER", font=ui.JA)
    return u.render()


def sticker_image():
    u = ui.UI("desk_sticker", 128, 128, bg="#14101e")
    u.circle(64, 64, 60, "#ff3ab0")
    u.circle(64, 64, 50, "#14101e")
    u.text("頑張", 64, 64, 40, "#ff9ad8", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    top = k.wood("top", light="#b98a5a", dark="#7a5232", grain=12, along="X", worn="#d8b48a", wear=0.45, rough=0.5, varnish=0.15)
    steel = k.shell("steel", "#22222a", rough=0.4, wear=0.3, under="#8a8c92")
    panel = k.shell("panel", "#2e2c36", rough=0.45, wear=0.3, under="#8a8c92")
    black = k.rubber("black", "#0a0a0e")
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    magenta = k.neon("magenta", "#ff3ab0", strength=5.0)
    green = k.neon("green", "#3dff86", strength=5.0)
    scr = k.screen_img("screen", screen_image(), strength=1.5)
    keys = k.screen_img("keys", keyboard_image(), strength=0.9)
    notes = [k.decal(f"note{i}", note_image(i), rough=0.8) for i in range(3)]
    sticker = k.decal("sticker", sticker_image())
    cable = k.rubber("cable", "#121216", rough=0.6)
    pad = k.rubber("pad", "#1a1626", rough=0.85)

    W, D, H = 1.9, 0.7, 0.74
    k.box_minmax("top", (-W / 2, -D / 2, H - 0.035), (W / 2, D / 2, H), top, bev=0.008, segs=2)
    # Steel frame: two side frames and a back rail.
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.06)
        for sy in (-1, 1):
            y = sy * (D / 2 - 0.05)
            k.box_minmax(f"leg{sx}{sy}", (x - 0.02, y - 0.02, 0.0), (x + 0.02, y + 0.02, H - 0.035), steel, bev=0.004, segs=1)
        k.box_minmax(f"foot{sx}", (x - 0.025, -D / 2 + 0.02, 0), (x + 0.025, D / 2 - 0.02, 0.03), steel, bev=0.004, segs=1)
        k.box_minmax(f"rail{sx}", (x - 0.02, -D / 2 + 0.03, H - 0.08), (x + 0.02, D / 2 - 0.03, H - 0.035), steel, bev=0.003, segs=1)
    k.box_minmax("back_rail", (-W / 2 + 0.06, D / 2 - 0.07, H - 0.09), (W / 2 - 0.06, D / 2 - 0.03, H - 0.035), steel, bev=0.003, segs=1)
    k.box_minmax("glow", (-W / 2 + 0.08, -D / 2 + 0.01, H - 0.042), (W / 2 - 0.08, -D / 2 + 0.02, H - 0.036), cyan, bev=0)

    # Drawer pedestal on the left: three drawers with light-strip pulls.
    k.box_minmax("pedestal", (-0.86, -0.3, 0.04), (-0.44, 0.3, H - 0.04), panel, bev=0.008)
    for i, (z0, z1) in enumerate(((0.06, 0.26), (0.28, 0.47), (0.49, 0.68))):
        k.box_minmax(f"drawer{i}", (-0.845, -0.312, z0), (-0.455, -0.298, z1), steel, bev=0.004)
        k.box_minmax(f"pull{i}", (-0.72, -0.317, z1 - 0.035), (-0.58, -0.311, z1 - 0.027), cyan, bev=0)
    k.panel("sticker", 0.07, 0.07, (-0.53, -0.3125, 0.36), rotation=(0, 0.15, 0), mat=sticker)
    k.box("led", (0.008, 0.004, 0.008), (-0.47, -0.313, 0.64), green, bev=0)

    # Monitor on an arm clamped to the back edge.
    k.box("clamp", (0.06, 0.08, 0.06), (0.3, D / 2 - 0.05, H - 0.005), steel, bev=0.006)
    k.cyl("pole", 0.015, 0.42, (0.3, D / 2 - 0.05, H + 0.21), steel, verts=16, bev=0.003)
    k.poly_tube("arm", [(0.3, D / 2 - 0.05, H + 0.4), (0.24, 0.2, H + 0.39), (0.2, 0.15, H + 0.36)], 0.012, steel)
    mz = H + 0.36
    k.box("mon_back", (0.3, 0.05, 0.2), (0.2, 0.13, mz), steel, bev=0.02)
    k.box("monitor", (0.68, 0.035, 0.4), (0.2, 0.09, mz), panel, bev=0.012)
    k.box("bezel", (0.65, 0.006, 0.37), (0.2, 0.0705, mz), black, bev=0.004)
    k.panel("screen", 0.62, 0.62 * 360 / 640, (0.2, 0.0665, mz + 0.006), mat=scr)
    k.box("mon_led", (0.04, 0.004, 0.004), (0.2, 0.0715, mz - 0.18), magenta, bev=0)
    for i, (x, z, r) in enumerate(((0.49, mz - 0.12, 0.12), (0.47, mz - 0.17, -0.1), (-0.09, mz + 0.15, 0.08))):
        k.panel(f"note{i}", 0.05, 0.05, (x, 0.0645 - 0.0005 * i, z), rotation=(0, r, 0), mat=notes[i])

    # Keyboard, mouse and pad.
    k.box_minmax("keyboard", (-0.04, -0.265, H), (0.39, -0.12, H + 0.02), steel, bev=0.006)
    k.panel("keys", 0.42, 0.42 * 160 / 512, (0.175, -0.1925, H + 0.0205), rotation=(-math.pi / 2, 0, 0), mat=keys)
    k.box("pad", (0.26, 0.22, 0.003), (0.57, -0.17, H + 0.0015), pad, bev=0.001, segs=1)
    k.box("mouse", (0.06, 0.1, 0.032), (0.57, -0.17, H + 0.019), black, bev=0.014, segs=3)
    k.box("mouse_glow", (0.004, 0.06, 0.004), (0.57, -0.17, H + 0.036), magenta, bev=0)

    # Headphones hanging on a hook off the right side.
    k.box("hook", (0.05, 0.015, 0.015), (W / 2 + 0.02, -0.2, H - 0.05), steel, bev=0.003)
    hx, hy, hz = W / 2 + 0.035, -0.2, H - 0.15
    band = [(hx, hy + 0.09 * math.cos(a), hz + 0.09 * math.sin(a)) for a in (math.pi * i / 12 for i in range(13))]
    k.tube("band", band, 0.009, black)
    for s in (-1, 1):
        k.cyl(f"cup{s}", 0.045, 0.035, (hx, hy + s * 0.095, hz - 0.03), black, rotation=(math.pi / 2, 0, 0), verts=20, bev=0.01)
        k.cyl(f"cup_glow{s}", 0.03, 0.004, (hx, hy + s * 0.114, hz - 0.03), magenta, rotation=(math.pi / 2, 0, 0), verts=16, bev=0)

    # Cable from the monitor down the back to a power strip.
    k.tube("cable", [(0.2, 0.15, mz - 0.1), (0.25, 0.3, H + 0.08), (0.32, 0.34, H - 0.06), (0.36, 0.33, 0.3), (0.42, 0.3, 0.02)], 0.006, cable)
    k.box("strip", (0.24, 0.06, 0.035), (0.55, 0.26, 0.0175), panel, bev=0.006)
    k.box("strip_led", (0.012, 0.004, 0.006), (0.45, 0.229, 0.022), green, bev=0)
