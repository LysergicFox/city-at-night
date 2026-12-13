"""Fire escape, one storey (3.0 m) of it: a grated platform with railings,
a stair down to the platform below and a hazard edge. Stack them up a
facade. Wall at +Y; origin at the wall line, at the platform's top."""

import math

import ui

TEX = 1024
W, D, STOREY = 2.4, 1.0, 3.0


def grate_image():
    u = ui.UI("grate", 256, 128, bg="#202028")
    for x in range(0, 256, 10):
        u.rect(x, 0, 4, 128, "#6a6a76")
    return u.render()


def hazard_image():
    u = ui.UI("fe_hazard", 256, 24, bg="#ffd23a")
    u.stripes(0, 0, 256, 24, "#ffd23a", "#141210", width=14)
    return u.render()


def build(k):
    steel = k.shell("steel", "#4a4a56", rough=0.45, wear=0.5, under="#8a6a4a")
    grate = k.decal("grate", grate_image(), rough=0.5)
    hazard = k.decal("hazard", hazard_image(), rough=0.6)
    green = k.neon("green", "#3dff86", strength=3.0)

    # Platform: a frame with a grate printed on top.
    k.box_minmax("platform", (-W / 2, -D, -0.05), (W / 2, 0, 0), steel, bev=0.006, segs=1)
    k.panel("grate_top", W - 0.04, D - 0.04, (0, -D / 2, 0.002), rotation=(-math.pi / 2, 0, 0), mat=grate)
    # The stair opening, dark against the grate.
    k.panel("opening", 0.5, D - 0.3, (W / 2 - 0.35, -D / 2 - 0.03, 0.004), rotation=(-math.pi / 2, 0, 0), mat=k.flat("void", "#060608", rough=0.9))
    k.panel("hazard", W, 0.04, (0, -D - 0.002, -0.025), mat=hazard)
    # Railing round the open sides.
    for x in (-W / 2 + 0.02, 0, W / 2 - 0.02):
        k.box(f"post{x}", (0.035, 0.035, 1.0), (x, -D + 0.02, 0.5), steel, bev=0.004, segs=1)
    for z in (0.5, 1.0):
        k.box(f"rail{z}", (W, 0.035, 0.035), (0, -D + 0.02, z), steel, bev=0.004, segs=1)
        for s in (-1, 1):
            k.box(f"side{z}{s}", (0.035, D, 0.035), (s * (W / 2 - 0.02), -D / 2, z), steel, bev=0.004, segs=1)
    # Brackets into the wall.
    for x in (-W / 2 + 0.2, W / 2 - 0.2):
        k.poly_tube(f"bracket{x}", [(x, -D + 0.05, -0.05), (x, -0.02, -0.6)], 0.018, steel, bevel_res=1)
    # A steep stair from an opening at the right end down to the left end of
    # the platform below (one storey down).
    x0, x1, rise = W / 2 - 0.2, -W / 2 + 0.25, STOREY
    run = x0 - x1
    ang = -math.atan2(rise, run)
    L = math.hypot(run, rise)
    for y in (-D + 0.14, -0.2):
        k.box(f"stringer{y}", (L, 0.03, 0.12), ((x0 + x1) / 2, y, -rise / 2), steel, rotation=(0, ang, 0), bev=0.004, segs=1)
    n = 14
    for i in range(1, n):
        f = i / n
        k.box(f"tread{i}", (0.17, D - 0.36, 0.025), (x0 - run * f, -D / 2 - 0.03, -rise * f), steel, bev=0.003, segs=1)
    k.poly_tube("handrail", [(x0, -D + 0.14, 0.9), (x1, -D + 0.14, -rise + 0.9)], 0.015, steel, bevel_res=1)
    # A little green exit marker by the door.
    k.box("exit_light", (0.18, 0.03, 0.08), (-0.6, -0.02, 2.2), green, bev=0.01)
