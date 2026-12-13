"""Frame for the study-stats wall screen (the live stats texture sits on its
origin plane, 1.9 x 1.25 m, facing -Y): a chunky dark bezel with corner
bolts, a cyan light bar underneath, an amber status lamp, wall brackets,
a cable out of the top, and a polaroid of the cat tucked into one corner."""

import math

import ui

TEX = 1024
OW, OH = 1.9, 1.25


def polaroid_image():
    u = ui.UI("board_polaroid", 180, 220, bg="#f4f0e6")
    u.rect(14, 14, 152, 150, "#2a2440")
    u.circle(120, 60, 26, "#ffd06a")
    u.cat(80, 120, 90, "#14101e", eyes="#ffd06a")
    u.text("ねこ先生", 90, 192, 24, "#2a1a10", align="CENTER", font=ui.JA)
    return u.render()


def tag_image():
    u = ui.UI("board_tag", 256, 64, bg="#ffc21a")
    u.text("勉強中 STUDYING", 128, 32, 26, "#141210", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    frame = k.shell("frame", "#1c1b22", rough=0.4, wear=0.3, under="#8a8c92")
    back = k.flat("back", "#0b0c10", rough=0.8)
    bolt = k.metal("bolt", "#9a9ca2", rough=0.35)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    amber = k.neon("amber", "#ffb04a", strength=6.0)
    cable = k.rubber("cable", "#121216", rough=0.6)
    pol = k.decal("polaroid", polaroid_image(), rough=0.7)
    tag = k.decal("tag", tag_image())

    t = 0.06
    k.box_minmax("back", (-OW / 2 - 0.02, 0.004, -OH / 2 - 0.02), (OW / 2 + 0.02, 0.035, OH / 2 + 0.02), back, bev=0.004, segs=1)
    k.box_minmax("bez_top", (-OW / 2 - t, -0.03, OH / 2), (OW / 2 + t, 0.035, OH / 2 + t), frame, bev=0.01)
    k.box_minmax("bez_bot", (-OW / 2 - t, -0.03, -OH / 2 - t), (OW / 2 + t, 0.035, -OH / 2), frame, bev=0.01)
    k.box_minmax("bez_l", (-OW / 2 - t, -0.03, -OH / 2), (-OW / 2, 0.035, OH / 2), frame, bev=0.01)
    k.box_minmax("bez_r", (OW / 2, -0.03, -OH / 2), (OW / 2 + t, 0.035, OH / 2), frame, bev=0.01)
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.cyl(f"bolt{sx}{sz}", 0.011, 0.008, (sx * (OW / 2 + t / 2), -0.034, sz * (OH / 2 + t / 2)), bolt, rotation=(math.pi / 2, 0, 0), verts=12, bev=0.002)
    # Light bar under the frame, status lamp on the top right.
    k.box_minmax("glow_bar", (-OW / 2 + 0.1, -0.03, -OH / 2 - t - 0.025), (OW / 2 - 0.1, 0.03, -OH / 2 - t - 0.005), frame, bev=0.006)
    k.box_minmax("glow", (-OW / 2 + 0.12, -0.0335, -OH / 2 - t - 0.02), (OW / 2 - 0.12, -0.029, -OH / 2 - t - 0.01), cyan, bev=0)
    k.cyl("lamp", 0.012, 0.012, (OW / 2 - 0.05, -0.036, OH / 2 + t / 2), amber, rotation=(math.pi / 2, 0, 0), verts=12, bev=0.002)
    # Wall brackets and a cable out of the top.
    for x in (-0.6, 0.6):
        k.box_minmax(f"bracket{x}", (x - 0.04, 0.03, OH / 2 + t - 0.01), (x + 0.04, 0.06, OH / 2 + t + 0.05), frame, bev=0.004)
    k.tube("cable", [(0.75, 0.02, OH / 2 + t), (0.78, 0.03, OH / 2 + t + 0.15), (0.74, 0.05, OH / 2 + t + 0.35)], 0.007, cable)
    # Polaroid tucked into the bottom-left corner; a tag on the top bezel.
    k.panel("polaroid", 0.1, 0.122, (-OW / 2 + 0.02, -0.032, -OH / 2 + 0.03), rotation=(0, 0.22, 0), mat=pol)
    k.panel("tag", 0.24, 0.06, (-0.55, -0.0305, OH / 2 + t / 2), rotation=(0, -0.03, 0), mat=tag)
