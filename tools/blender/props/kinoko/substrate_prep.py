"""Station 2, substrate: a steel drum of straw pasteurising on a gas ring
(thermometer clipped to the rim, steam vent), a tub of hydrated sawdust and
bran being mixed, and a sack of hardwood pellets."""

import math

import fungi
import ui

TEX = 1024


def therm_image():
    u = ui.UI("therm", 96, 48, bg="#05080a")
    u.text("72°C", 48, 24, 28, "#ffb03a", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def sack_image():
    u = ui.UI("sack", 256, 192, bg="#c8b088")
    u.text("広葉樹", 128, 60, 44, "#3a2a1a", align="CENTER", font=ui.JA)
    u.text("HARDWOOD PELLETS", 128, 120, 20, "#3a2a1a", align="CENTER", font=ui.MONO)
    u.text("20 kg", 128, 156, 22, "#8a2a1a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    rng = k.rng
    drum = k.paint("drum", "#3a5a6a", under="#8a8c90", rough=0.45, wear=0.6)
    steel = k.metal("steel", "#b0b6bc", rough=0.3, dirt=0.5)
    burner = k.metal("burner", "#2a2a2e", rough=0.6, dirt=0.6)
    flame = k.neon("flame", "#3a8aff", strength=3.0)
    straw = fungi.substrate("straw", "#d4b060", "#8a6a2a")
    sawdust = fungi.substrate("sawdust", "#9a7448", "#5a4028")
    tub = k.plastic("tub", "#d84a2a", rough=0.45, dirt=0.5, scuff=0.4)
    sack = k.paper("sack", "#c8b088", rough=0.95, age=0.5)
    print_ = k.decal("print", sack_image())
    lcd = k.screen_img("therm", therm_image(), strength=1.4)
    wood = k.wood("handle", light="#8a6a44", dark="#4a3220", grain=10, along="Z")

    # Gas ring and the drum on it.
    k.cyl("ring", 0.24, 0.14, (-0.3, 0, 0.07), burner, verts=24, bev=0.006)
    for i in range(12):
        a = 2 * math.pi * i / 12
        k.cyl(f"jet{i}", 0.008, 0.02, (-0.3 + 0.17 * math.cos(a), 0.17 * math.sin(a), 0.15), flame, verts=6, radius2=0.0, bev=0)
    k.lathe("drum", [(0.0, 0.0), (0.27, 0.0), (0.28, 0.02), (0.28, 0.34), (0.285, 0.36), (0.28, 0.38), (0.28, 0.7), (0.27, 0.72), (0.26, 0.72), (0.26, 0.04), (0.0, 0.04)], drum, location=(-0.3, 0, 0.15), verts=36)
    k.cyl("straw", 0.258, 0.04, (-0.3, 0, 0.84), straw, verts=36, bev=0.01)
    fungi.blob("straw_top", 0.22, straw, (-0.3, 0, 0.86), squash=(1.1, 1.1, 0.25), lump=0.25, seed=4)
    k.box("therm", (0.07, 0.015, 0.04), (-0.3, -0.285, 0.82), burner, bev=0.004)
    k.panel("therm", 0.06, 0.03, (-0.3, -0.294, 0.82), mat=lcd)
    k.poly_tube("probe", [(-0.3, -0.27, 0.85), (-0.3, -0.2, 0.9), (-0.3, -0.15, 0.7)], 0.003, steel)

    # Mixing tub of sawdust with a scoop.
    k.lathe("tub", [(0.0, 0.0), (0.2, 0.0), (0.24, 0.3), (0.25, 0.31), (0.23, 0.31), (0.19, 0.02), (0.0, 0.02)], tub, location=(0.32, -0.08, 0), verts=32)
    k.cyl("sawdust", 0.225, 0.02, (0.32, -0.08, 0.26), sawdust, verts=32, bev=0.004)
    fungi.blob("heap", 0.16, sawdust, (0.32, -0.08, 0.27), squash=(1.2, 1.2, 0.3), lump=0.25, seed=2)
    k.poly_tube("scoop", [(0.3, -0.1, 0.3), (0.42, 0.02, 0.5)], 0.012, wood)

    # Sack of pellets slumped against the back.
    sackm = fungi.blob("sack", 0.2, sack, (0.1, 0.28, 0.24), squash=(1.0, 0.6, 1.25), lump=0.08, subdiv=3, seed=5)
    k.panel("print", 0.22, 0.165, (0.1, 0.155, 0.26), rotation=(0.0, 0, 0), mat=print_)
