"""Meal-ticket kiosk, near future: a chunky dusty-magenta cabinet under a
bent-metal hood, a tilted ad screen, a grid of lit menu tiles (two sold
out), a dispense bay with printed chevrons, a tap-to-pay panel, a neon HOT
sign bolted to the side, a cable conduit and a couple of stickers.
Lived-in, not derelict."""

import math

import ui

TEX = 1024


def ad_image():
    u = ui.UI("kiosk_ad", 512, 320, bg="#1a0a2a")
    for i, c in enumerate(("#2a0e3e", "#3a1248", "#4e1652", "#6a1c58")):
        u.rect(0, 200 + i * 30, 512, 30, c)
    u.circle(380, 120, 110, "#3a1a5a")
    u.bowl(380, 190, 170, "#f4ead8", steam="#ffd6f0", rim="#ff4fa0")
    u.rect(330, 182, 100, 10, "#ffb04a")
    u.text("ラーメン", 28, 92, 78, "#ffffff", font=ui.JA)
    u.text("熱々 HOT", 30, 168, 40, "#ffd06a", font=ui.JA)
    u.rect(28, 220, 170, 60, "#ff3a8a")
    u.text("¥980", 113, 250, 44, "#ffffff", align="CENTER", font=ui.MONO)
    return u.render(glow=0.25, scan=0.12)


TILES = [
    ("bowl", "味噌", "980", "#ffb04a"),
    ("bowl", "醤油", "880", "#ff7a4a"),
    ("gyoza", "餃子", "480", "#ffd06a"),
    ("sold", "売切", "", "#3a3440"),
    ("onigiri", "おにぎり", "220", "#a8e07a"),
    ("bottle", "生", "600", "#ffcf3a"),
    ("bowl", "塩", "900", "#7ff6ff"),
    ("sold", "売切", "", "#3a3440"),
    ("cat", "猫", "???", "#ff9ad8"),
    ("bottle", "酎ハイ", "550", "#9ad0ff"),
    ("bowl", "辛", "1080", "#ff4a5a"),
    ("onigiri", "梅", "220", "#ff8ab0"),
]


def grid_image():
    cols, rows, tw, th = 6, 2, 128, 144
    u = ui.UI("kiosk_grid", cols * tw, rows * th, bg="#06050a")
    for i, (kind, name, price, col) in enumerate(TILES):
        x, y = (i % cols) * tw, (i // cols) * th
        u.rect(x + 6, y + 6, tw - 12, th - 12, "#120e1a")
        u.rect(x + 6, y + 6, tw - 12, 6, col)
        cx, cy = x + tw / 2, y + 62
        if kind == "bowl":
            u.bowl(cx, cy - 4, 70, col, steam="#ffffff")
        elif kind == "gyoza":
            for dx in (-18, 0, 18):
                u.poly([(cx + dx - 16, cy + 14)] + [(cx + dx - 16 * math.cos(math.pi * j / 8), cy + 14 - 22 * math.sin(math.pi * j / 8)) for j in range(1, 8)] + [(cx + dx + 16, cy + 14)], col)
        elif kind == "onigiri":
            u.poly([(cx, cy - 26), (cx + 30, cy + 22), (cx - 30, cy + 22)], "#f4f0e8")
            u.rect(cx - 16, cy + 4, 32, 18, "#1a2a1a")
        elif kind == "bottle":
            u.bottle_icon(cx, cy + 6, 70, col)
        elif kind == "cat":
            u.cat(cx, cy + 4, 66, col, eyes="#120e1a")
        elif kind == "sold":
            u.text("SOLD", cx, cy - 8, 26, "#8a8494", align="CENTER", font=ui.MONO)
            u.text("OUT", cx, cy + 22, 26, "#8a8494", align="CENTER", font=ui.MONO)
        u.text(name, cx, y + 108, 24, "#ffffff" if kind != "sold" else "#ff4a5a", align="CENTER", font=ui.JA)
        if price:
            u.text("¥" + price, cx, y + 128, 18, col, align="CENTER", font=ui.MONO)
    return u.render(glow=0.2, scan=0.1)


def sign_image():
    u = ui.UI("kiosk_sign", 160, 560, bg="#2a0408")
    u.rect(10, 10, 140, 540, "#d81e2a")
    u.text("H", 80, 80, 110, "#fff2ea", align="CENTER", font=ui.MONO)
    u.text("O", 80, 190, 110, "#fff2ea", align="CENTER", font=ui.MONO)
    u.text("T", 80, 300, 110, "#fff2ea", align="CENTER", font=ui.MONO)
    u.text("熱々", 80, 392, 46, "#ffe0d0", align="CENTER", font=ui.JA)
    for i in range(6):
        u.rect(30 + i * 18, 432, 8, 26, "#fff2ea")
    u.arrow(36, 505, 80, "#fff2ea", direction="left")
    return u.render(glow=0.2)


def pay_image():
    u = ui.UI("kiosk_pay", 200, 140, bg="#04070c")
    u.text("TAP", 100, 34, 34, "#7ff6ff", align="CENTER", font=ui.MONO)
    for r in (16, 28, 40):
        u.frame(100 - r, 86 - r * 0.6, r * 2, r * 1.2, 3, "#7ff6ff")
    u.text("カード", 100, 122, 22, "#ffffff", align="CENTER", font=ui.JA)
    return u.render(dots=3, glow=0.3)


def take_image():
    u = ui.UI("kiosk_take", 256, 128, bg="#2a1424")
    for i in range(3):
        u.chevron(40 + i * 26, 64, 70, "#7ff6ff", direction="left")
    u.text("取出口", 170, 50, 34, "#ffffff", align="CENTER", font=ui.JA)
    u.text("TAKE HERE", 170, 92, 20, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render()


def sticker_image():
    u = ui.UI("kiosk_sticker", 160, 160, bg="#fff6dc")
    u.circle(80, 80, 74, "#ffd23a")
    u.text("ありがとう", 80, 60, 26, "#3a1a10", align="CENTER", font=ui.JA)
    u.cat(80, 108, 54, "#3a1a10", eyes="#ffd23a")
    return u.render()


def build(k):
    body = k.shell("body", "#a8396a", rough=0.45, wear=0.4, under="#7a7c84")
    gun = k.shell("gun", "#2a2a31", rough=0.4, wear=0.45, under="#9a9ca2")
    hood = k.shell("hood", "#3a3a42", rough=0.35, wear=0.5, under="#b0b2b8")
    black = k.rubber("black", "#09080c", rough=0.6)
    cyan = k.neon("cyan", "#46e8ff", strength=6.0)
    warm = k.neon("warm", "#ffd9a0", strength=3.0)
    ad = k.screen_img("ad", ad_image(), strength=1.8)
    grid = k.screen_img("grid", grid_image(), strength=1.6)
    sign = k.screen_img("sign", sign_image(), strength=2.2)
    pay = k.screen_img("pay", pay_image(), strength=2.0)
    take = k.decal("take", take_image())
    sticker = k.decal("sticker", sticker_image())
    chrome = k.metal("chrome", "#c8ccd2", rough=0.25, dirt=0.5)
    conduit = k.rubber("conduit", "#1a1a1e", rough=0.55)

    W, D, H = 0.62, 0.5, 1.5
    fy = -D / 2
    # Plinth: two chunky steps.
    k.box_minmax("plinth", (-W / 2 + 0.04, -D / 2 + 0.06, 0), (W / 2 - 0.04, D / 2 - 0.02, 0.07), gun, bev=0.01)
    k.box_minmax("plinth2", (-W / 2 - 0.015, -D / 2 - 0.015, 0.07), (W / 2 + 0.015, D / 2 + 0.005, 0.12), gun, bev=0.012)
    # Cabinet.
    k.box_minmax("cabinet", (-W / 2, -D / 2, 0.12), (W / 2, D / 2, H), body, bev=0.02, segs=3)

    # Hood housing the tilted ad screen, and a bent-metal awning above.
    tilt = math.radians(12)
    k.prism("hood_box", [(fy - 0.02, H - 0.36), (D / 2, H - 0.36), (D / 2, H + 0.06), (fy - 0.07, H + 0.06)], W + 0.02, (0, 0, 0), body, bev=0.015)
    k.box("ad_bezel", (W - 0.04, 0.02, 0.36), (0, fy - 0.045, H - 0.15), black, rotation=(-tilt, 0, 0), bev=0.01)
    k.panel("ad", W - 0.1, (W - 0.1) * 320 / 512, (0, fy - 0.057, H - 0.15), rotation=(-tilt, 0, 0), mat=ad)
    aw = math.radians(16)
    k.box("awning", (W + 0.12, 0.42, 0.012), (0, fy + 0.05, H + 0.11), hood, rotation=(aw, 0, 0), bev=0.004)
    k.box("awning_lip", (W + 0.12, 0.012, 0.05), (0, fy - 0.15, H + 0.07), hood, rotation=(aw, 0, 0), bev=0.004)
    for sx in (-1, 1):
        k.box(f"awning_rib{sx}", (0.018, 0.4, 0.04), (sx * (W / 2 + 0.05), fy + 0.05, H + 0.09), hood, rotation=(aw, 0, 0), bev=0.004)
    k.box_minmax("ad_light", (-W / 2 + 0.04, fy - 0.12, H + 0.055), (W / 2 - 0.04, fy - 0.1, H + 0.065), warm, bev=0)

    # Menu tile screen in a recessed frame with mullions; cyan divider glow.
    gz0, gz1 = 0.8, 1.1
    gw = W - 0.08
    k.box_minmax("grid_frame", (-W / 2 + 0.02, fy - 0.03, gz0 - 0.03), (W / 2 - 0.02, fy + 0.01, gz1 + 0.03), black, bev=0.008)
    k.panel("grid", gw, gz1 - gz0, (0, fy - 0.031, (gz0 + gz1) / 2), mat=grid)
    for i in range(1, 6):
        x = -gw / 2 + gw * i / 6
        k.box(f"mullion{i}", (0.006, 0.012, gz1 - gz0), (x, fy - 0.037, (gz0 + gz1) / 2), black, bev=0)
    k.box("divider", (gw, 0.01, 0.006), (0, fy - 0.037, (gz0 + gz1) / 2), cyan, bev=0)

    # Dispense bay (left) with printed chevrons, and the pay panel (right).
    k.box_minmax("bay_frame", (-W / 2 + 0.04, fy - 0.02, 0.36), (-0.02, fy + 0.01, 0.6), gun, bev=0.01)
    k.box_minmax("bay_hole", (-W / 2 + 0.06, fy - 0.022, 0.38), (-0.04, fy + 0.0, 0.58), black, bev=0.006)
    k.panel("take", 0.16, 0.08, (-0.16, fy - 0.001, 0.68), mat=take)
    k.box_minmax("pay_box", (0.05, fy - 0.05, 0.32), (W / 2 - 0.05, fy + 0.005, 0.66), gun, bev=0.012)
    k.box("pay_bezel", (0.15, 0.008, 0.11), (0.155, fy - 0.054, 0.56), black, bev=0.006)
    k.panel("pay", 0.13, 0.13 * 140 / 200, (0.155, fy - 0.0585, 0.56), mat=pay)
    k.box("coin", (0.05, 0.01, 0.05), (0.155, fy - 0.054, 0.41), chrome, bev=0.006)
    k.box("coin_slot", (0.004, 0.004, 0.03), (0.155, fy - 0.06, 0.41), black, bev=0)
    k.box_minmax("drink", (-W / 2 + 0.06, fy - 0.02, 0.17), (-W / 2 + 0.18, fy + 0.005, 0.3), black, bev=0.008)

    # Cyan accent strip along the left side; stickers.
    k.box_minmax("side_strip", (-W / 2 - 0.006, -D / 2 + 0.04, 0.72), (-W / 2 + 0.002, D / 2 - 0.04, 0.735), cyan, bev=0)
    k.panel("sticker", 0.07, 0.07, (0.2, fy - 0.001, 0.74), rotation=(0, 0.12, 0), mat=sticker)

    # Neon HOT sign on two arms off the right side, facing front like a blade.
    sx, sy = W / 2 + 0.12, -0.12
    for z in (0.78, 1.2):
        k.box(f"sign_arm{z}", (0.14, 0.03, 0.025), (W / 2 + 0.05, sy, z), gun, bev=0.005)
    k.box("sign_box", (0.17, 0.05, 0.58), (sx, sy, 0.99), gun, bev=0.012)
    k.panel("sign", 0.14, 0.14 * 560 / 160, (sx, sy - 0.0262, 0.99), mat=sign)
    k.panel("sign_back", 0.14, 0.14 * 560 / 160, (sx, sy + 0.0262, 0.99), rotation=(0, 0, math.pi), mat=sign)

    # Conduit: out of the hood, clamped down the left side into the floor.
    x = -W / 2 - 0.025
    k.tube("conduit", [(x + 0.03, 0.1, H + 0.04), (x, 0.12, H - 0.05), (x, 0.13, 0.9), (x, 0.12, 0.3), (x - 0.02, 0.1, 0.02)], 0.016, conduit)
    for z in (1.2, 0.7, 0.3):
        k.box(f"clamp{z}", (0.03, 0.05, 0.018), (x + 0.008, 0.125, z), chrome, bev=0.004)
