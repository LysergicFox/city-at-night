"""Ground-floor bay, 2.4 m wide x 3.0 m: a rolling shutter half up, with a
warm glow spilling from under it, a lit fascia for an invented coin
laundry, hazard stripes on the bottom rail, stickers and a pipe.
Wall at +Y; origin at the bottom of the wall line."""

import ui

TEX = 1024
W, H = 2.4, 3.0


def shutter_image():
    u = ui.UI("shutter", 256, 256, bg="#6a6c72")
    for y in range(0, 256, 12):
        u.rect(0, y, 256, 5, "#55575d")
        u.rect(0, y + 5, 256, 2, "#8a8c92")
    # Stickers and a soft tag, not graffiti chaos.
    u.circle(60, 120, 16, "#ff9ad8")
    u.rect(170, 70, 40, 26, "#ffd23a")
    u.text("ねこ", 190, 83, 16, "#141210", align="CENTER", font=ui.JA)
    return u.render(noise=0.1)


def fascia_image():
    u = ui.UI("laundry_fascia", 512, 96, bg="#14202e")
    u.text("コインランドリー", 200, 48, 46, "#7ff6ff", align="CENTER", font=ui.JA)
    u.circle(446, 48, 30, "#7ff6ff")
    u.circle(446, 48, 22, "#14202e")
    u.circle(446, 48, 12, "#ff9ad8")
    return u.render(glow=0.25)


def hazard_image():
    u = ui.UI("hazard", 256, 32, bg="#ffd23a")
    u.stripes(0, 0, 256, 32, "#ffd23a", "#141210", width=16)
    return u.render()


def build(k):
    concrete = k.paint("concrete", "#6e6c74", under="#4e4c54", rough=0.85, wear=0.3, metal_under=False, chips=0.15, dirt=0.6)
    steel = k.shell("steel", "#2a2a32", rough=0.4, wear=0.4, under="#8a8c92")
    shutter = k.decal("shutter", shutter_image(), rough=0.5)
    fascia = k.screen_img("fascia", fascia_image(), strength=1.6)
    hazard = k.decal("hazard", hazard_image(), rough=0.6)
    glow = k.neon("glow", "#ffcf8a", strength=2.0)
    pink = k.neon("pink", "#ff3ab0", strength=4.0)

    for s in (-1, 1):
        lo = (W / 2 - 0.14, -0.14, 0) if s > 0 else (-W / 2, -0.14, 0)
        hi = (W / 2, 0, H) if s > 0 else (-W / 2 + 0.14, 0, H)
        k.box_minmax(f"pilaster{s}", lo, hi, concrete, bev=0.01)
        k.box(f"guide{s}", (0.05, 0.06, 2.2), (s * (W / 2 - 0.17), -0.06, 1.1), steel, bev=0.004)
    # Interior glow, the shutter curtain from the top down to ~0.8 m, its housing.
    k.panel("inside", W - 0.3, 0.9, (0, -0.01, 0.45), mat=glow)
    k.panel("shutter", W - 0.34, 1.4, (0, -0.07, 1.5), mat=shutter)
    k.box("bottom_rail", (W - 0.34, 0.07, 0.06), (0, -0.07, 0.8), steel, bev=0.006)
    k.panel("hazard", W - 0.36, 0.05, (0, -0.106, 0.8), mat=hazard)
    k.box_minmax("housing", (-W / 2 + 0.14, -0.34, 2.2), (W / 2 - 0.14, 0, 2.45), steel, bev=0.03)
    # Fascia, with a pink LED edge along its bottom.
    k.box_minmax("fascia_box", (-W / 2, -0.28, 2.45), (W / 2, 0, 3.0), steel, bev=0.02)
    k.panel("fascia", W - 0.12, (W - 0.12) * 96 / 512, (0, -0.282, 2.72), mat=fascia)
    k.box("edge_strip", (W - 0.04, 0.02, 0.014), (0, -0.29, 2.455), pink, bev=0)
    # A downpipe on the right pilaster.
    k.cyl("downpipe", 0.045, H, (W / 2 - 0.07, -0.2, H / 2), steel, verts=12, bev=0.004)
    for z in (0.6, 1.6, 2.6):
        k.box(f"clip{z}", (0.1, 0.06, 0.03), (W / 2 - 0.07, -0.17, z), steel, bev=0.004)
