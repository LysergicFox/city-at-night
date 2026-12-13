"""Jazz-kissa corner: a low wood record cabinet with LPs in its cubbies, a
turntable with a cyan platter ring and a little VU readout, and a pair of
bookshelf speakers with pink rings. Back to the wall (+Y)."""

import math

import ui

TEX = 1024


def vu_image():
    u = ui.UI("hifi_vu", 192, 64, bg="#05060a")
    u.bars(8, 8, 176, 48, [0.5, 0.8, 0.6, 0.9, 0.7, 0.4, 0.6, 0.85, 0.5, 0.3], "#ffb04a", peak="#ff3ab0", gap=0.3)
    return u.render(dots=3, glow=0.3)


def label_image():
    u = ui.UI("record_label", 128, 128, bg="#14101e")
    u.circle(64, 64, 62, "#ff3ab0")
    u.text("夜", 64, 58, 50, "#14101e", align="CENTER", font=ui.JA)
    u.circle(64, 64, 5, "#14101e")
    return u.render()


def build(k):
    wood = k.wood("wood", light="#9a6a3e", dark="#5e3c20", grain=12, along="X", worn="#c89a6a", wear=0.45, rough=0.5, varnish=0.15)
    steel = k.shell("steel", "#1e1d24", rough=0.4, wear=0.3, under="#8a8c92")
    black = k.rubber("black", "#0b0b10", rough=0.5)
    vinyl = k.flat("vinyl", "#0a0a0c", rough=0.25)
    chrome = k.metal("chrome", "#d0d4da", rough=0.18, dirt=0.3)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    pink = k.neon("pink", "#ff3ab0", strength=4.0)
    vu = k.screen_img("vu", vu_image(), strength=1.8)
    label = k.decal("label", label_image())
    sleeves = [k.flat(f"sleeve{i}", c, rough=0.7) for i, c in enumerate(("#e8dcc2", "#c41e2e", "#1f4a6b", "#ffd23a", "#2a2a34", "#5a2a5c", "#f08a3a"))]
    cone = k.rubber("cone", "#1a1a20", rough=0.7)

    W, D, H = 0.9, 0.4, 0.55
    # Cabinet: carcass on short steel legs, two open cubbies of records.
    k.box_minmax("carcass", (-W / 2, -D / 2, 0.08), (W / 2, D / 2, H), wood, bev=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box_minmax(f"leg{sx}{sy}", (sx * (W / 2 - 0.05) - 0.02, sy * (D / 2 - 0.05) - 0.02, 0), (sx * (W / 2 - 0.05) + 0.02, sy * (D / 2 - 0.05) + 0.02, 0.08), steel, bev=0.004, segs=1)
    for cx in (-0.215, 0.215):
        k.box_minmax(f"cubby{cx}", (cx - 0.19, -D / 2 - 0.001, 0.11), (cx + 0.19, D / 2 - 0.03, H - 0.03), black, bev=0.004, segs=1)
        x = cx - 0.18
        i = 0
        while x < cx + 0.16:
            t = 0.006 + k.rng.random() * 0.004
            lean = 0.12 if x > cx + 0.08 else 0.0
            k.box(f"lp{cx}{i}", (t, 0.31, 0.31), (x + t / 2, -0.02, 0.11 + 0.155), sleeves[int(k.rng.random() * len(sleeves))], rotation=(0, lean, 0), bev=0.001, segs=1)
            x += t + 0.003
            i += 1
    k.box_minmax("glow", (-W / 2 + 0.03, -D / 2 - 0.002, 0.085), (W / 2 - 0.03, -D / 2 + 0.008, 0.095), cyan, bev=0)

    # Turntable.
    z = H
    k.box_minmax("plinth", (-0.21, -0.17, z), (0.21, 0.17, z + 0.06), steel, bev=0.01)
    k.cyl("platter", 0.15, 0.015, (-0.03, 0.0, z + 0.0675), chrome, verts=40, bev=0.003)
    k.tube("platter_ring", k.ring_pts(0.152, z + 0.064, 32, -0.03, 0.0), 0.003, cyan, closed=True)
    k.cyl("record", 0.145, 0.003, (-0.03, 0.0, z + 0.0765), vinyl, verts=40, bev=0)
    k.panel("label", 0.09, 0.09, (-0.03, 0.0, z + 0.0782), rotation=(-math.pi / 2, 0, 0.4), mat=label)
    k.cyl("arm_base", 0.025, 0.03, (0.16, 0.1, z + 0.075), black, verts=16, bev=0.004)
    k.poly_tube("tonearm", [(0.16, 0.1, z + 0.095), (0.14, -0.02, z + 0.088), (0.08, -0.08, z + 0.084)], 0.004, chrome, bevel_res=2)
    k.box("headshell", (0.025, 0.04, 0.008), (0.075, -0.09, z + 0.082), black, rotation=(0, 0, 0.6), bev=0.002)
    k.box("vu_bezel", (0.11, 0.006, 0.04), (0.1, -0.172, z + 0.03), black, bev=0.004)
    k.panel("vu", 0.09, 0.03, (0.1, -0.1755, z + 0.03), mat=vu)

    # Speakers at either end.
    for sx in (-1, 1):
        x = sx * 0.33
        k.box(f"spk{sx}", (0.15, 0.17, 0.25), (x, 0.0, z + 0.125), black, bev=0.012)
        k.cyl(f"woofer{sx}", 0.05, 0.01, (x, -0.086, z + 0.09), cone, rotation=(math.pi / 2, 0, 0), verts=24, bev=0.003)
        k.cyl(f"tweeter{sx}", 0.018, 0.01, (x, -0.086, z + 0.19), cone, rotation=(math.pi / 2, 0, 0), verts=16, bev=0.003)
        k.tube(f"spk_ring{sx}", [(x + 0.056 * math.cos(a), -0.088, z + 0.09 + 0.056 * math.sin(a)) for a in (2 * math.pi * i / 20 for i in range(20))], 0.003, pink, closed=True)
