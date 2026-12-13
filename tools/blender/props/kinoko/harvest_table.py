"""Station 5, harvest: a butcher-block table with a digital scale weighing
a pink oyster cluster, a basket of mixed mushrooms, a knife, kraft boxes
ready to pack, and a clipboard of yields."""

import math

import fungi
import ui

TEX = 1024

W, D, H = 1.5, 0.7, 0.86


def scale_image():
    u = ui.UI("scale_lcd", 128, 48, bg="#0a1208")
    u.text("412 g", 64, 24, 30, "#9aff7a", align="CENTER", font=ui.MONO)
    return u.render(dots=2, glow=0.3)


def board_image():
    u = ui.UI("yields", 192, 256, bg="#f2ecd8")
    u.text("収穫 YIELDS", 96, 24, 20, "#2a2018", align="CENTER", font=ui.JA)
    rows = [("pink oy.", "412 g"), ("blue oy.", "655 g"), ("lion's m.", "380 g"), ("shiitake", "290 g"), ("golden", "—")]
    for i, (a, b) in enumerate(rows):
        u.text(a, 18, 64 + i * 36, 18, "#2a2018", font=ui.MONO)
        u.text(b, 176, 64 + i * 36, 18, "#8a2a1a", align="RIGHT", font=ui.MONO)
    return u.render()


def cluster(k, name, base, n, size, cap, gills, rng, yaw0=0.0):
    for i in range(n):
        yaw = yaw0 + 2 * math.pi * i / n + rng.uniform(-0.3, 0.3)
        r = size * rng.uniform(0.7, 1.0)
        root = (base[0] + math.cos(yaw) * 0.012, base[1] + math.sin(yaw) * 0.012, base[2] + rng.uniform(0, 0.02))
        fungi.shelf(f"{name}{i}", r, r * 0.22, cap, gills, root, (0, -0.4, yaw), arc=170, ridges=0, ridge=0, wave=0.05, waves=2, droop=0.1, segs=10, rings=4)


def build(k):
    rng = k.rng
    block = k.wood("block", light="#c89a62", dark="#8a5a32", grain=22, along="X", worn="#dab080", wear=0.4, rough=0.55)
    steel = k.metal("steel", "#9aa0a6", rough=0.35, dirt=0.4)
    scale = k.shell("scale", "#e8e8e4", rough=0.35, wear=0.2, under="#a8a8a8", metallic_under=False)
    lcd = k.screen_img("lcd", scale_image(), strength=1.4)
    wicker = k.wood("wicker", light="#b88a4a", dark="#6a4a22", grain=60, along="Z", worn="#d4a868", wear=0.2, rough=0.8)
    kraft = k.paper("kraft", "#b8905a", rough=0.9, age=0.4)
    board = k.decal("yields", board_image())
    clip = k.metal("clip", "#c8ccd2", rough=0.25)
    pink = fungi.fungus("pink", "#f27aa6", dark="#c4507c", light="#ffc0d6", rough=0.5, speckle=0.0)
    pink_g = fungi.fungus("pink_gills", "#ffb3cc", dark="#e07aa0", gills=0.6, gill_count=40, speckle=0.0)
    blue = fungi.fungus("blue", "#5a6a7e", dark="#2e3a4a", light="#9aa8b8", rough=0.5, speckle=0.0)
    cream = fungi.fungus("cream", "#efe4cc", dark="#c8b48e", gills=0.5, gill_count=40, speckle=0.0)
    shii = fungi.fungus("shii", "#6e3c1e", dark="#3e1e0c", light="#f0e2c8", rough=0.6, speckle=0.6)
    mane = fungi.fungus("mane", "#f3ead2", dark="#d9c79e", light="#fffaf0", rough=0.75, speckle=0.05)

    k.box("top", (W, D, 0.08), (0, 0, H - 0.04), block, bev=0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(f"leg{sx}{sy}", (0.06, 0.06, H - 0.08), (sx * (W / 2 - 0.06), sy * (D / 2 - 0.06), (H - 0.08) / 2), steel, bev=0.005)
    k.box("shelf", (W - 0.1, D - 0.1, 0.02), (0, 0, 0.2), steel, bev=0.003)

    # Scale with a cluster on it.
    k.box("scale", (0.26, 0.24, 0.04), (-0.45, -0.05, H + 0.02), scale, bev=0.01)
    k.box("pan", (0.22, 0.2, 0.006), (-0.45, -0.03, H + 0.043), steel, bev=0.002)
    k.box("lcd_box", (0.1, 0.03, 0.035), (-0.45, -0.18, H + 0.03), scale, bev=0.004)
    k.panel("lcd", 0.08, 0.03, (-0.45, -0.196, H + 0.032), rotation=(0.3, 0, 0), mat=lcd)
    cluster(k, "pk", (-0.45, -0.03, H + 0.05), 7, 0.07, pink, pink_g, rng)

    # Basket of mixed mushrooms.
    bx, by = 0.15, 0.08
    k.lathe("basket", [(0.0, 0.0), (0.16, 0.0), (0.2, 0.12), (0.21, 0.13), (0.19, 0.13), (0.15, 0.015), (0.0, 0.015)], wicker, location=(bx, by, H), verts=28)
    k.tube("handle", [(bx - 0.2, by, H + 0.12), (bx, by, H + 0.32), (bx + 0.2, by, H + 0.12)], 0.008, wicker)
    cluster(k, "bl", (bx - 0.05, by, H + 0.1), 5, 0.06, blue, cream, rng, 1.0)
    for i in range(3):
        x, y = bx + 0.06 + rng.uniform(-0.04, 0.04), by + rng.uniform(-0.06, 0.06)
        fungi.cap(f"shii{i}", 0.045, 0.02, shii, cream, (x, y, H + 0.11 + i * 0.008), (rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), 0), curl=0.35, segs=16, rings=4)
    fungi.blob("mane_body", 0.05, mane, (bx - 0.02, by - 0.08, H + 0.13), squash=(1.2, 0.9, 0.75), lump=0.08, subdiv=2, seed=3)
    fungi.spines("mane_spines", (bx - 0.02, by - 0.08, H + 0.13), 0.052, mane, rng, count=120, length=(0.4, 0.8), width=0.06, squash=(1.2, 0.9, 0.75))

    # Knife, boxes, clipboard.
    k.poly_tube("blade", [(0.42, -0.22, H + 0.005), (0.56, -0.2, H + 0.005)], 0.006, steel)
    k.poly_tube("knife_handle", [(0.56, -0.2, H + 0.008), (0.66, -0.185, H + 0.008)], 0.01, k.rubber("kh", "#2a1a10"))
    for i in range(3):
        k.box(f"box{i}", (0.2, 0.14, 0.08), (0.55, 0.18, H + 0.04 + i * 0.081), kraft, bev=0.004)
    k.box("clipboard", (0.2, 0.27, 0.006), (-0.2, 0.2, H + 0.003), k.wood("cb", light="#a07a4a", dark="#6a4a2a", grain=10), rotation=(0, 0, 0.2), bev=0.002)
    k.panel("yields", 0.18, 0.24, (-0.2, 0.2, H + 0.0075), rotation=(-1.5708, 0, 0.2), mat=board)
    k.box("clip", (0.07, 0.02, 0.012), (-0.2 - 0.12 * 0.2, 0.2 + 0.125, H + 0.01), clip, rotation=(0, 0, 0.2), bev=0.002)
