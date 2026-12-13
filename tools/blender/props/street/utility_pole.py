"""Concrete utility pole, 8 m: tapered, with two crossarms of insulators,
a transformer drum, step bolts, a small LED street light, a blue address
plate and a yellow ad band, and stubs of the cables (the spans between
poles are drawn in code). Road side is -Y."""

import math

import ui

TEX = 1024
H = 8.0


def r_at(z):
    return 0.17 - 0.05 * z / H


def plate_image():
    u = ui.UI("pole_plate", 128, 256, bg="#1a3a8a")
    u.frame(4, 4, 120, 248, 4, "#ffffff")
    u.text("夜", 64, 60, 64, "#ffffff", align="CENTER", font=ui.JA)
    u.text("町", 64, 130, 64, "#ffffff", align="CENTER", font=ui.JA)
    u.text("3-12", 64, 210, 34, "#ffffff", align="CENTER", font=ui.MONO)
    return u.render()


def band_image():
    u = ui.UI("pole_band", 512, 128, bg="#ffd23a")
    u.text("夜間診療 ・ 24h", 256, 46, 44, "#141210", align="CENTER", font=ui.JA)
    u.text("NIGHT CLINIC ↑ 50m", 256, 100, 26, "#141210", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    concrete = k.paint("concrete", "#8a8a84", under="#5a5a56", rough=0.85, wear=0.4, metal_under=False, chips=0.2, dirt=0.6)
    steel = k.shell("steel", "#2a2a30", rough=0.42, wear=0.4, under="#8a8c92")
    drum = k.shell("drum", "#6a7a72", rough=0.45, wear=0.35, under="#8a8c92")
    ceramic = k.plastic("ceramic", "#e8e4dc", rough=0.3, dirt=0.3)
    cable = k.rubber("cable", "#101014", rough=0.6)
    warm = k.neon("warm", "#ffd9a0", strength=8.0)
    plate = k.decal("plate", plate_image())
    band = k.decal("band", band_image(), rough=0.7)

    k.cyl("pole", 0.17, H, (0, 0, H / 2), concrete, verts=20, radius2=0.12, bev=0.01)
    # Crossarms, insulators, cable stubs either way along the street (X).
    for z, w, xs in ((H - 0.35, 1.5, (-0.62, -0.25, 0.25, 0.62)), (H - 1.15, 1.0, (-0.38, 0.38))):
        k.box(f"crossarm{z}", (w, 0.1, 0.1), (0, -0.05, z), steel, bev=0.01)
        k.poly_tube(f"brace{z}", [(-w * 0.3, -0.05, z - 0.02), (0, -0.05, z - 0.45), (w * 0.3, -0.05, z - 0.02)], 0.012, steel, bevel_res=1)
        for x in xs:
            for j in range(3):
                k.cyl(f"ins{z}{x}{j}", 0.035 - 0.004 * j, 0.03, (x, -0.05, z + 0.07 + j * 0.03), ceramic, verts=12, bev=0.006)
            for s in (-1, 1):
                k.tube(f"stub{z}{x}{s}", [(x, -0.05, z + 0.16), (x + s * 0.5, -0.05, z + 0.1), (x + s * 0.9, -0.05, z + 0.02)], 0.008, cable, resolution=3, bevel_res=1)
    # Transformer on its bracket, with a drop cable.
    k.box("tx_bracket", (0.12, 0.3, 0.6), (0, -0.2, 5.6), steel, bev=0.01)
    k.cyl("transformer", 0.26, 0.75, (0, -0.42, 5.6), drum, verts=24, bev=0.02)
    k.cyl("tx_lid", 0.28, 0.05, (0, -0.42, 6.0), drum, verts=24, bev=0.015)
    k.tube("tx_cable", [(0, -0.42, 6.02), (0.1, -0.3, 6.4), (0.25, -0.1, 6.75), (0.25, -0.05, H - 1.1)], 0.01, cable)
    # Step bolts, alternating sides.
    for i in range(14):
        z = 2.2 + i * 0.32
        a = (i % 2) * math.pi
        r = r_at(z)
        k.cyl(f"step{i}", 0.012, 0.2, (r * math.cos(a) + 0.08 * math.cos(a), r * math.sin(a), z), steel, rotation=(0, math.pi / 2, 0), verts=8, bev=0.002)
    # LED street light on an arm over the road.
    k.tube("lamp_arm", [(0, -r_at(4.6), 4.6), (0, -0.5, 4.85), (0, -1.0, 4.9)], 0.03, steel)
    k.box("lamp_head", (0.18, 0.4, 0.07), (0, -1.12, 4.88), steel, bev=0.025)
    k.box("lamp_led", (0.13, 0.34, 0.01), (0, -1.12, 4.84), warm, bev=0)
    # Address plate and ad band facing the road.
    k.panel("plate", 0.13, 0.26, (0, -r_at(2.0) - 0.004, 2.0), mat=plate)
    k.wrap("band", r_at(1.4) + 0.004, 0.32, (0, 0, 1.4), arc=200, mat=band, segs=14)
