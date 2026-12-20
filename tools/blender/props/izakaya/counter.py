"""One 1.6 m module of the izakaya counter, near future but loved: a warm
wood slab (the cosy part) on a plum steel body with violet light channels,
an angled order tablet at each seat, a steel foot rail with candy-striped
brackets, pink neon under the lip, a cable tray, and a couple of stickers.
Modules repeat along X; the customer side faces -Y."""

import math

import ui

TEX = 1024
W = 1.6


def tablet_image():
    u = ui.UI("counter_tablet", 384, 256, bg="#070912")
    u.rect(0, 0, 384, 44, "#ff3a8a")
    u.text("注文", 16, 22, 30, "#ffffff", font=ui.JA)
    u.text("ORDER", 368, 22, 22, "#ffe0ee", align="RIGHT", font=ui.MONO)
    items = (("味噌ラーメン", "980"), ("餃子", "480"), ("枝豆", "380"), ("生ビール", "600"))
    for i, (name, price) in enumerate(items):
        y = 70 + i * 38
        u.rect(12, y - 16, 360, 32, "#101626" if i % 2 else "#0c111e")
        u.text(name, 22, y, 22, "#e8f6ff", font=ui.JA)
        u.text("¥" + price, 362, y, 20, "#7ff6ff", align="RIGHT", font=ui.MONO)
    u.rect(12, 222, 360, 28, "#1fc8e0")
    u.text("▶ 送信 SEND", 192, 236, 20, "#03141a", align="CENTER", font=ui.JA)
    return u.render(glow=0.15, scan=0.08)


def hazard_image():
    u = ui.UI("counter_hazard", 256, 64)
    u.stripes(0, 0, 256, 64, "#fff0e2", "#ff8ac0", width=22)
    return u.render()


def sticker_image(name, text, bg, fg):
    u = ui.UI(name, 160, 96, bg=bg)
    u.frame(4, 4, 152, 88, 4, fg)
    u.text(text, 80, 48, 34, fg, align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    slab = k.wood("slab", light="#c9a06c", dark="#8a6238", grain=10, along="X", worn="#e2c49a", wear=0.55, rough=0.5, varnish=0.12)
    steel = k.shell("steel", "#25242b", rough=0.4, wear=0.35, under="#8a8c92")
    panel = k.shell("panel", "#302e38", rough=0.45, wear=0.3, under="#8a8c92")
    rail = k.metal("rail", "#6a6c74", rough=0.32, dirt=0.5)
    black = k.rubber("black", "#09080c")
    pink = k.neon("pink", "#ff3a8a", strength=7.0)
    cyan = k.neon("violet", "#b06cff", strength=4.0)
    tablet = k.screen_img("tablet", tablet_image(), strength=1.6)
    hazard = k.decal("hazard", hazard_image())
    st1 = k.decal("st_ok", sticker_image("counter_st1", "大丈夫", "#7ff6ff", "#082a30"))
    st2 = k.decal("st_cat", sticker_image("counter_st2", "猫優先", "#ff9ad8", "#3a0a24"))
    cable = k.rubber("cable", "#121216", rough=0.6)

    hw = W / 2
    # Body: dark steel carcass, recessed kick, three front panels between violet channels.
    k.box_minmax("carcass", (-hw, -0.3, 0.09), (hw, 0.32, 0.97), steel, bev=0.006)
    k.box_minmax("kick", (-hw, -0.26, 0.0), (hw, 0.3, 0.09), black, bev=0.004)
    bands = ((0.13, 0.4), (0.44, 0.7), (0.74, 0.93))
    for i, (z0, z1) in enumerate(bands):
        k.box_minmax(f"front{i}", (-hw + 0.01, -0.33, z0), (hw - 0.01, -0.3, z1), panel, bev=0.008)
    for i, z in enumerate((0.42, 0.72)):
        k.box_minmax(f"channel{i}", (-hw + 0.01, -0.318, z - 0.006), (hw - 0.01, -0.308, z + 0.006), cyan, bev=0)
    # Panel seams with bolt heads.
    for x in (-hw + 0.04, hw - 0.04):
        for z in (0.16, 0.37, 0.47, 0.67, 0.77, 0.9):
            k.cyl(f"bolt{x:.2f}{z}", 0.007, 0.006, (x, -0.333, z), rail, rotation=(math.pi / 2, 0, 0), verts=8, bev=0.001)

    # Wood slab with a front overhang; raised steel pass ledge behind.
    k.box_minmax("slab", (-hw, -0.42, 0.98), (hw, 0.32, 1.055), slab, bev=0.012, segs=3)
    k.box_minmax("ledge", (-hw, 0.14, 1.055), (hw, 0.36, 1.2), steel, bev=0.008)
    k.box_minmax("ledge_glow", (-hw + 0.02, 0.135, 1.17), (hw - 0.02, 0.142, 1.18), cyan, bev=0)

    # Order tablets on wedge stands at each seat, sloping toward the customer.
    y0, z0, y1, z1 = -0.37, 1.075, -0.2, 1.15
    slope = math.atan2(z1 - z0, y1 - y0)
    nrm = (0.0, -math.sin(slope), math.cos(slope))
    rot = (-(math.pi / 2 - slope), 0, 0)
    mid = ((y0 + y1) / 2, (z0 + z1) / 2)
    for x in (-0.4, 0.4):
        k.prism(f"stand{x}", [(y0, 1.055), (y1, 1.055), (y1, z1), (y0, z0)], 0.25, (x, 0, 0), steel, bev=0.008)
        k.box(f"tab_bezel{x}", (0.23, 0.008, 0.165), (x, mid[0] + nrm[1] * 0.003, mid[1] + nrm[2] * 0.003), black, rotation=rot, bev=0.004)
        k.panel(f"tab{x}", 0.21, 0.21 * 256 / 384, (x, mid[0] + nrm[1] * 0.0075, mid[1] + nrm[2] * 0.0075), rotation=rot, mat=tablet)

    # Pink neon under the lip, in a channel.
    k.box_minmax("neon", (-hw, -0.4, 0.968), (hw, -0.385, 0.978), pink, bev=0)
    k.box_minmax("neon_channel", (-hw, -0.405, 0.976), (hw, -0.375, 0.982), black, bev=0)

    # Steel foot rail on three candy-taped brackets.
    y_rail = -0.47
    k.poly_tube("rail", [(-hw, y_rail, 0.22), (hw, y_rail, 0.22)], 0.02, rail)
    for x in (-hw + 0.2, 0.0, hw - 0.2):
        k.box_minmax(f"bracket{x:.1f}", (x - 0.02, y_rail, 0.2), (x + 0.02, -0.33, 0.24), steel, bev=0.004)
        k.panel(f"hazard{x:.1f}", 0.04, 0.034, (x, -0.401, 0.22), rotation=(0, 0, 0), mat=hazard)
        k.panel(f"hazard_top{x:.1f}", 0.04, 0.13, (x, -0.4, 0.2405), rotation=(-math.pi / 2, 0, 0), mat=hazard)

    # Cable tray under the lip with a few cables sagging out of it.
    k.box_minmax("tray", (-hw + 0.1, -0.33, 0.93), (hw - 0.1, -0.31, 0.955), rail, bev=0.002)
    for i, x0 in enumerate((-0.5, 0.1, 0.55)):
        k.tube(f"cable{i}", [(x0, -0.32, 0.95), (x0 + 0.06, -0.345, 0.9), (x0 + 0.14, -0.34, 0.93)], 0.005, cable)

    # Stickers on the front panels.
    k.panel("st1", 0.09, 0.054, (-0.62, -0.3305, 0.58), rotation=(0, 0.08, 0), mat=st1)
    k.panel("st2", 0.09, 0.054, (0.55, -0.3305, 0.24), rotation=(0, -0.06, 0), mat=st2)
