"""Sake wall: two warm wood planks on black steel rails, washed by a warm
LED strip, with cyan light along the plank edges. Isshōbin with printed
labels, hanging "bottle keep" name tags, little e-ink price tags; masu,
a tokkuri set and a bottle waiting to be shelved below. Back on the wall (+Y)."""

import math

import ui

TEX = 1024
W = 1.2

LABELS = [
    ("純米", "#f2ead6", "#14110e", "#c41e2e"),
    ("夜桜", "#1c1428", "#ffb0d8", "#ff3a8a"),
    ("辛口", "#e8f0f2", "#10202a", "#1a6a8a"),
    ("月光", "#14182a", "#e8e0ff", "#9a8aff"),
]


def label_image(i):
    text, bg, fg, seal = LABELS[i]
    u = ui.UI(f"sake_label{i}", 256, 320, bg=bg)
    u.frame(10, 10, 236, 300, 4, fg)
    u.text(text[0], 128, 100, 110, fg, align="CENTER", font=ui.JA)
    u.text(text[1], 128, 210, 110, fg, align="CENTER", font=ui.JA)
    u.rect(170, 260, 44, 44, seal)
    u.text("酒", 192, 282, 30, bg, align="CENTER", font=ui.JA)
    u.text("NO." + str(7 + i * 3), 40, 282, 18, fg, font=ui.MONO)
    return u.render()


def price_image(p):
    u = ui.UI(f"sake_price{p}", 160, 64, bg="#d8dcd4")
    u.text("¥" + p, 80, 32, 36, "#1a1c1a", align="CENTER", font=ui.MONO)
    return u.render()


def tag_image(name):
    u = ui.UI(f"sake_tag{name}", 96, 160, bg="#fff6dc")
    u.circle(48, 18, 8, "#c8b890")
    u.text(name, 48, 92, 34, "#2a1a10", align="CENTER", font=ui.JA)
    return u.render()


def isshobin(k, name, glass, label, cap, at, h=0.4):
    r = 0.052
    prof = [(0.0, 0.0), (r, 0.0), (r + 0.002, 0.01), (r + 0.002, h * 0.62), (r - 0.006, h * 0.7), (0.02, h * 0.83), (0.017, h * 0.96), (0.019, h * 0.97), (0.019, h), (0.0, h + 0.002)]
    k.lathe(name, prof, glass, location=at, verts=20)
    k.wrap(name + "_label", r + 0.0035, h * 0.3, (at[0], at[1], at[2] + h * 0.34), arc=150, mat=label, segs=12)
    k.cyl(name + "_cap", 0.021, 0.02, (at[0], at[1], at[2] + h - 0.008), cap, verts=12, bev=0.003)


def build(k):
    plank = k.wood("plank", light="#9a6a3e", dark="#5a3a1e", grain=14, along="X", worn="#c89a6a", wear=0.5)
    steel = k.shell("steel", "#1c1b20", rough=0.45, wear=0.35, under="#8a8c92")
    glasses = [k.glass("g_green", "#163a22"), k.glass("g_brown", "#3a1a08"), k.glass("g_blue", "#1a2a3a"), k.glass("g_clear", "#5a6a66", rough=0.04)]
    labels = [k.decal(f"label{i}", label_image(i), rough=0.5) for i in range(len(LABELS))]
    caps = [k.flat("cap_red", "#b8262a", rough=0.5), k.flat("cap_gold", "#c9a04a", rough=0.35, metal_=0.7), k.flat("cap_navy", "#1c2a4a", rough=0.5)]
    warm = k.neon("warm", "#ffcc88", strength=5.0)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    masu = k.wood("masu", light="#e8cfa0", dark="#c9a878", grain=22, along="Z", worn="#f4e4c0", wear=0.4, rough=0.7)
    ceramic = k.plastic("ceramic", "#f2eee6", rough=0.25, dirt=0.3, scuff=0.0)
    glaze = k.flat("glaze", "#2a4a8a", rough=0.25)
    string = k.rubber("string", "#e8dcc0", rough=0.9)
    tags = [k.decal(f"tag{n}", tag_image(n)) for n in ("ゆき", "田中", "ケン")]

    hw = W / 2
    back = 0.12
    # Two vertical wall rails.
    for x in (-hw + 0.15, hw - 0.15):
        k.box_minmax(f"rail{x:.2f}", (x - 0.02, back - 0.014, -0.25), (x + 0.02, back, 1.15), steel, bev=0.004)
        for z in (-0.2, 0.5, 1.1):
            k.cyl(f"screw{x:.2f}{z}", 0.007, 0.006, (x, back - 0.016, z), steel, rotation=(math.pi / 2, 0, 0), verts=8, bev=0.001)
    for z, name in ((0.62, "upper"), (0.0, "lower")):
        k.box_minmax(f"{name}_plank", (-hw, back - 0.26, z), (hw, back, z + 0.035), plank, bev=0.006)
        k.box_minmax(f"{name}_edge", (-hw + 0.01, back - 0.263, z + 0.012), (hw - 0.01, back - 0.258, z + 0.02), cyan, bev=0)
        for x in (-hw + 0.15, hw - 0.15):
            k.box_minmax(f"{name}_arm{x:.2f}", (x - 0.012, back - 0.24, z - 0.03), (x + 0.012, back, z), steel, bev=0.003)
    k.box_minmax("led", (-hw + 0.03, back - 0.24, 0.612), (hw - 0.03, back - 0.225, 0.62), warm, bev=0)

    # Isshōbin on the upper shelf.
    z = 0.62 + 0.035
    xs = [-0.5, -0.33, -0.16, 0.0, 0.17, 0.34, 0.5]
    for i, x in enumerate(xs):
        isshobin(k, f"bottle{i}", glasses[i % len(glasses)], labels[i % len(labels)], caps[i % len(caps)], (x, back - 0.13, z), h=0.38 + 0.03 * k.rng.random())
    # Bottle-keep name tags hanging from three necks.
    for j, i in enumerate((1, 3, 5)):
        x = xs[i]
        top = z + 0.36
        k.tube(f"tag_string{i}", [(x - 0.02, back - 0.13, top), (x - 0.04, back - 0.18, top - 0.06), (x - 0.05, back - 0.19, top - 0.1)], 0.0012, string, bevel_res=1)
        k.panel(f"tag{i}", 0.036, 0.06, (x - 0.05, back - 0.192, top - 0.135), rotation=(0, 0.12 * (i - 3), 0), mat=tags[j])
    # E-ink price tags clipped to the plank edges.
    for x, p in ((-0.42, "680"), (-0.08, "720"), (0.26, "980"), (-0.3, "300")):
        zz = 0.62 + 0.017 if p != "300" else 0.017
        k.box(f"clip{x}{p}", (0.07, 0.008, 0.03), (x, back - 0.266, zz), steel, bev=0.003)
        k.panel(f"price{x}{p}", 0.06, 0.024, (x, back - 0.2705, zz), mat=k.decal(f"price{p}", price_image(p), rough=0.7))

    # Lower shelf: stacked masu, a tokkuri and cups, a bottle lying down.
    z = 0.035
    for sx, n in ((-0.42, 4), (-0.3, 3)):
        for j in range(n):
            s = 0.075
            k.box(f"masu{sx}{j}", (s, s, s - 0.006), (sx, back - 0.12, z + j * (s - 0.004) + (s - 0.006) / 2), masu, rotation=(0, 0, 0.04 * j), bev=0.003)
    prof = [(0.0, 0.0), (0.03, 0.0), (0.042, 0.03), (0.046, 0.08), (0.032, 0.13), (0.014, 0.16), (0.016, 0.18), (0.012, 0.182), (0.0, 0.182)]
    k.lathe("tokkuri", prof, ceramic, location=(0.1, back - 0.12, z), verts=24)
    k.cyl("tokkuri_band", 0.0465, 0.018, (0.1, back - 0.12, z + 0.07), glaze, verts=24, bev=0, cap=False)
    cup = [(0.0, 0.0), (0.02, 0.0), (0.028, 0.012), (0.032, 0.04), (0.029, 0.04), (0.025, 0.014), (0.0, 0.012)]
    for i, x in enumerate((0.2, 0.27, 0.34)):
        k.lathe(f"choko{i}", cup, ceramic if i != 1 else glaze, location=(x, back - 0.1 - 0.03 * (i % 2), z), verts=20)
    b = k.lathe("lying", [(0.0, 0.0), (0.05, 0.0), (0.052, 0.24), (0.02, 0.32), (0.018, 0.38), (0.0, 0.382)], glasses[0], location=(0, 0, 0), verts=20)
    b.rotation_euler = (0, -math.pi / 2, 0.2)
    b.location = (0.6, back - 0.12, z + 0.052)
