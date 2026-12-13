"""Rooftop condenser unit, 2.0 x 1.1 x 1.2 m: a boxy steel unit with two
big fans on top, louvred sides, a duct elbow into the roof, a hazard
sticker and an amber status light. Origin at floor centre."""

import math

import ui

TEX = 1024
W, D, H = 2.0, 1.1, 1.1


def sticker_image():
    u = ui.UI("hvac_sticker", 128, 128, bg="#ffd23a")
    u.poly([(64, 14), (116, 108), (12, 108)], "#141210")
    u.poly([(64, 34), (100, 98), (28, 98)], "#ffd23a")
    u.rect(60, 54, 8, 28, "#141210")
    u.rect(60, 86, 8, 8, "#141210")
    return u.render()


def build(k):
    body = k.shell("body", "#8a8e90", rough=0.45, wear=0.45, under="#5a5c60")
    dark = k.rubber("dark", "#141418", rough=0.6)
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.5, under="#8a6a4a")
    sticker = k.decal("sticker", sticker_image())
    amber = k.neon("amber", "#ffb04a", strength=5.0)

    k.box_minmax("skid", (-W / 2 - 0.05, -D / 2 - 0.05, 0), (W / 2 + 0.05, D / 2 + 0.05, 0.12), steel, bev=0.006, segs=1)
    k.box_minmax("body", (-W / 2, -D / 2, 0.12), (W / 2, D / 2, 0.12 + H), body, bev=0.02)
    top = 0.12 + H
    for x in (-0.48, 0.48):
        k.cyl(f"fan_well{x}", 0.42, 0.012, (x, 0, top + 0.002), dark, verts=24, bev=0)
        k.cyl(f"fan_ring{x}", 0.44, 0.08, (x, 0, top + 0.04), steel, verts=24, bev=0.008, cap=False)
        for i in range(3):
            a = i * math.pi / 3
            k.box(f"blade{x}{i}", (0.7, 0.1, 0.01), (x, 0, top + 0.03), steel, rotation=(0.25, 0, a), bev=0, segs=1)
        k.cyl(f"hub{x}", 0.06, 0.05, (x, 0, top + 0.04), steel, verts=12, bev=0.01)
    # Louvres down both long sides.
    for s in (-1, 1):
        for i in range(7):
            k.box(f"louvre{s}{i}", (W - 0.2, 0.03, 0.035), (0, s * (D / 2 + 0.012), 0.3 + i * 0.12), dark, rotation=(s * 0.5, 0, 0), bev=0, segs=1)
    # Duct elbow into the roof, a sticker, a status light.
    k.tube("duct", [(W / 2 - 0.3, D / 2, 0.6), (W / 2 - 0.3, D / 2 + 0.35, 0.6), (W / 2 - 0.3, D / 2 + 0.45, 0.25), (W / 2 - 0.3, D / 2 + 0.45, 0.0)], 0.12, steel, resolution=3, bevel_res=2)
    k.panel("sticker", 0.18, 0.18, (W / 2 + 0.001, -0.2, 0.9), rotation=(0, 0, math.pi / 2), mat=sticker)
    k.box("status", (0.012, 0.05, 0.03), (W / 2 + 0.004, 0.25, 1.05), amber, bev=0)
