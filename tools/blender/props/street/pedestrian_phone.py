"""Pedestrian silhouette, standing and looking at a phone: a stylised,
faceless figure in a hoodie, head bowed, the phone screen lighting their
hands, a backpack with a cyan strip. Faces -Y."""

import math

import ui

TEX = 512


def phone_image():
    u = ui.UI("phone_chat", 96, 192, bg="#0a0c16")
    u.rect(0, 0, 96, 20, "#141a30")
    u.rect(8, 30, 60, 24, "#ff3a8a")
    u.rect(28, 62, 60, 24, "#2a3a6a")
    u.rect(8, 94, 50, 24, "#ff3a8a")
    u.cat(48, 150, 46, "#ffd06a", eyes="#0a0c16")
    return u.render(glow=0.2)


def build(k):
    hoodie = k.plastic("hoodie", "#3a2a4a", rough=0.9, dirt=0.15, scuff=0.0)
    trousers = k.plastic("trousers", "#14141c", rough=0.9, dirt=0.1, scuff=0.0)
    skin = k.plastic("skin", "#2a2228", rough=0.7, dirt=0.0, scuff=0.0)
    shoe = k.rubber("shoe", "#1a1a20", rough=0.6)
    sole = k.rubber("sole", "#e8e4dc", rough=0.6)
    pack = k.plastic("pack", "#1a1c24", rough=0.6)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    case = k.rubber("case", "#101014", rough=0.4)
    screen = k.screen_img("screen", phone_image(), strength=1.8)

    hip = 0.84
    for x in (-0.1, 0.1):
        k.box(f"leg{x}", (0.13, 0.15, 0.8), (x, 0.0, hip - 0.4), trousers, rotation=(0, -0.04 * (1 if x > 0 else -1), 0), bev=0.04)
        k.box(f"shoe{x}", (0.11, 0.26, 0.07), (x * 1.08, -0.04, 0.04), shoe, bev=0.025)
        k.box(f"sole{x}", (0.112, 0.262, 0.02), (x * 1.08, -0.04, 0.01), sole, bev=0.006)
    k.box("torso", (0.42, 0.26, 0.6), (0, 0.0, 1.16), hoodie, bev=0.1, segs=3)
    k.box("pocket", (0.26, 0.04, 0.14), (0, -0.13, 1.02), hoodie, bev=0.02)
    k.cyl("neck", 0.055, 0.1, (0, -0.01, 1.5), skin, verts=12, bev=0.01)
    # Head bowed toward the phone, inside a hood.
    k.box("head", (0.19, 0.21, 0.23), (0, -0.06, 1.62), skin, rotation=(0.45, 0, 0), bev=0.085, segs=3)
    k.box("hood", (0.25, 0.27, 0.27), (0, -0.03, 1.64), hoodie, rotation=(0.45, 0, 0), bev=0.1, segs=3)
    # Arms bent, both hands at the phone in front of the chest.
    for s in (-1, 1):
        sh = (s * 0.25, 0.0, 1.4)
        el = (s * 0.24, -0.04, 1.1)
        hd = (s * 0.05, -0.28, 1.18)
        k.tube(f"arm{s}", [sh, el, ((el[0] + hd[0]) / 2, (el[1] + hd[1]) / 2 - 0.04, (el[2] + hd[2]) / 2), hd], 0.055, hoodie, resolution=3)
    # Phone held tilted, its screen toward the bowed face (+Y and up).
    k.box("phone", (0.075, 0.012, 0.15), (0, -0.3, 1.24), case, rotation=(0.9, 0, 0), bev=0.006)
    ny, nz = math.cos(0.9), math.sin(0.9)
    k.panel("screen", 0.065, 0.13, (0, -0.3 + ny * 0.0068, 1.24 + nz * 0.0068), rotation=(0.9 - math.pi, 0, 0), mat=screen)
    # Backpack with a light strip.
    k.box("backpack", (0.34, 0.16, 0.42), (0, 0.2, 1.16), pack, bev=0.05, segs=2)
    k.box("pack_light", (0.26, 0.01, 0.012), (0, 0.282, 1.06), cyan, bev=0)
