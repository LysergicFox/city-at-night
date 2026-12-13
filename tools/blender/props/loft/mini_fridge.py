"""Mini fridge, mint and rounded, with a glass door onto lit drinks, a small
temperature readout, a chrome bar handle and a couple of stickers; three
cup-noodle pots stacked on top (the student essentials)."""

import math

import ui

TEX = 1024


def drinks_image():
    u = ui.UI("fridge_drinks", 360, 420, bg="#06161e")
    cans = ("#ff3ab0", "#46e8ff", "#ffd23a", "#a8e07a", "#ff7a4a")
    for row in range(3):
        y = 30 + row * 135
        for i in range(5):
            x = 18 + i * 66
            c = cans[(i + row * 2) % len(cans)]
            if row == 1 and i % 2:
                u.bottle_icon(x + 26, y + 60, 110, c)
            else:
                u.rect(x + 6, y + 12, 44, 100, c)
                u.rect(x + 6, y + 30, 44, 18, "#ffffff")
                u.rect(x + 10, y + 12, 6, 100, "#ffffff")
        u.rect(0, y + 116, 360, 6, "#9ad8ff")
    return u.render(glow=0.35)


def temp_image():
    u = ui.UI("fridge_temp", 160, 64, bg="#04080a")
    u.text("4°C", 80, 32, 40, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def sticker_image(i):
    if i == 0:
        u = ui.UI("fridge_st0", 128, 128, bg="#ffd23a")
        u.circle(64, 64, 60, "#14101e")
        u.text("冷", 64, 64, 70, "#7ff6ff", align="CENTER", font=ui.JA)
    else:
        u = ui.UI("fridge_st1", 160, 96, bg="#ff9ad8")
        u.text("夜食", 80, 48, 52, "#3a0a24", align="CENTER", font=ui.JA)
    return u.render()


def lid_image():
    u = ui.UI("noodle_lid", 256, 96, bg="#f4efe6")
    u.rect(0, 0, 256, 20, "#c41e2e")
    u.text("麺 NOODLE", 128, 58, 34, "#c41e2e", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    body = k.shell("body", "#8fd0bc", rough=0.32, wear=0.3, under="#e8f4f0", metallic_under=False)
    trim = k.shell("trim", "#1e1d24", rough=0.4, wear=0.25, under="#8a8c92")
    chrome = k.metal("chrome", "#d0d4da", rough=0.18, dirt=0.4)
    drinks = k.screen_img("drinks", drinks_image(), strength=1.4)
    temp = k.screen_img("temp", temp_image(), strength=1.8)
    stickers = [k.decal(f"sticker{i}", sticker_image(i)) for i in range(2)]
    cup = k.plastic("cup", "#f4efe6", rough=0.5, dirt=0.25)
    lid = k.decal("lid", lid_image())
    rubber = k.rubber("rubber")

    W, D, H = 0.5, 0.5, 0.82
    fy = -D / 2
    k.box_minmax("body", (-W / 2, -D / 2, 0.04), (W / 2, D / 2, H), body, bev=0.045, segs=5)
    k.box_minmax("kick", (-W / 2 + 0.03, -D / 2 + 0.03, 0.0), (W / 2 - 0.03, D / 2 - 0.03, 0.05), rubber, bev=0.006)
    # Door: dark frame, glass with lit drinks behind it, chrome handle.
    k.box_minmax("door", (-W / 2 + 0.03, fy - 0.012, 0.08), (W / 2 - 0.03, fy + 0.01, H - 0.1), trim, bev=0.014)
    k.panel("drinks", 0.36, 0.42, (-0.02, fy - 0.0125, 0.08 + (H - 0.18) / 2), mat=drinks)
    k.poly_tube("handle", [(0.19, fy - 0.012, 0.25), (0.19, fy - 0.035, 0.27), (0.19, fy - 0.035, 0.55), (0.19, fy - 0.012, 0.57)], 0.008, chrome)
    k.box("temp_bezel", (0.1, 0.01, 0.04), (-0.1, fy - 0.002, H - 0.05), trim, bev=0.006)
    k.panel("temp", 0.08, 0.032, (-0.1, fy - 0.0075, H - 0.05), mat=temp)
    k.panel("st0", 0.07, 0.07, (0.14, fy - 0.0005, H - 0.05), rotation=(0, 0.2, 0), mat=stickers[0])
    k.panel("st1", 0.09, 0.054, (W / 2 + 0.0005, 0.05, 0.5), rotation=(0, 0, math.pi / 2 + 0.0), mat=stickers[1])

    # Cup-noodle pots on top.
    prof = [(0.0, 0.0), (0.04, 0.0), (0.05, 0.1), (0.052, 0.104), (0.0, 0.104)]
    for i, (x, y, z) in enumerate(((-0.1, -0.05, H), (-0.1, -0.05, H + 0.104), (0.09, 0.06, H))):
        k.lathe(f"noodle{i}", prof, cup, location=(x, y, z), verts=20)
        k.wrap(f"noodle_lid{i}", 0.046, 0.04, (x, y, z + 0.06), arc=160, mat=lid, segs=10, facing=-90 + 30 * i)
