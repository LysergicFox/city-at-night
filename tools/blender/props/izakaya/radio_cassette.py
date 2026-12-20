"""Kitchen radio, a few years from now: a rounded red shell with a big
dot-matrix screen (station, now playing, equaliser), a printed volume
slider and tuning ring, a speaker slot, and a thin cyan light along the
foot. Station and track names are invented."""

import math

import ui

TEX = 512


def screen_image():
    u = ui.UI("radio_screen", 480, 320, bg="#04060a")
    u.text("NOW PLAYING", 14, 30, 40, "#ffd06a", font=ui.MONO)
    u.text("夜行FM 88.4", 14, 92, 64, "#7ff6ff", font=ui.JA)
    vals = [0.4, 0.7, 0.95, 0.75, 0.55, 0.85, 0.6, 0.35, 0.65, 0.9, 0.5, 0.3]
    u.bars(14, 146, 452, 164, vals, "#7ff6ff", peak="#ff4fa0", gap=0.18)
    return u.render(dots=6, glow=0.35)


def face_image():
    """Printed graphics on the right of the front: volume, tuning ring, logo."""
    u = ui.UI("radio_face", 512, 320, bg="#c3262e")
    u.text("VOLUME", 30, 40, 26, "#ffe6e0", font=ui.MONO)
    u.rect(30, 66, 300, 10, "#7a1218")
    u.rect(30, 66, 210, 10, "#ffe6e0")
    u.circle(240, 71, 14, "#ffe6e0")
    for i in range(12):
        u.rect(30 + i * 26, 92, 3, 10 + (i % 3 == 0) * 8, "#ffcfc8")
    u.circle(205, 205, 92, "#a81c24")
    u.circle(205, 205, 86, "#c3262e")
    u.circle(205, 205, 52, "#ffe6e0")
    u.circle(205, 205, 46, "#c3262e")
    u.text("88.4", 205, 205, 34, "#ffe6e0", align="CENTER", font=ui.MONO)
    u.text("YAKŌ", 205, 140, 22, "#ffcfc8", align="CENTER", font=ui.MONO)
    for i in range(24):
        a = 2 * math.pi * i / 24
        r0, r1 = 64, 72 + 6 * (i % 2)
        u.poly([(205 + r0 * math.cos(a) - 1.5, 205 + r0 * math.sin(a)), (205 + r1 * math.cos(a) - 1.5, 205 + r1 * math.sin(a)), (205 + r1 * math.cos(a) + 1.5, 205 + r1 * math.sin(a)), (205 + r0 * math.cos(a) + 1.5, 205 + r0 * math.sin(a))], "#ffcfc8")
    u.text("夜行", 420, 150, 40, "#ffe6e0", align="CENTER", font=ui.JA)
    u.text("NIGHT\nRADIO", 420, 230, 20, "#ffcfc8", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    red = k.shell("red", "#e23a54", rough=0.34, wear=0.3, under="#e8e2dc", metallic_under=False)
    dark = k.shell("dark", "#1a1a1e", rough=0.4, wear=0.2, under="#5a5a60")
    grille = k.rubber("grille", "#0c0c0e")
    cyan = k.neon("cyan", "#4ff0ff", strength=5.0)
    scr = k.screen_img("screen", screen_image(), strength=2.2)
    face = k.decal("face", face_image(), rough=0.36)
    sticker = k.decal("sticker", sticker_image())

    W, D, H = 0.5, 0.16, 0.28
    fy = -D / 2
    # Body: a rounded slab on a slightly wider foot.
    k.box("body", (W, D, H), (0, 0, 0.03 + H / 2), red, bev=0.05, segs=6)
    k.box("foot", (W - 0.02, D - 0.01, 0.03), (0, 0, 0.018), red, bev=0.012, segs=3)
    k.box_minmax("glow", (-W / 2 + 0.03, fy + 0.004, 0.028), (W / 2 - 0.03, fy + 0.012, 0.036), cyan, bev=0)

    # Screen in a dark bezel on the left.
    sx, sz, sw, sh = -0.085, 0.03 + H / 2 + 0.005, 0.24, 0.16
    k.box("bezel", (sw + 0.026, 0.01, sh + 0.026), (sx, fy + 0.001, sz), dark, bev=0.01, segs=3)
    k.panel("screen", sw, sh, (sx, fy - 0.0042, sz), mat=scr)
    # Printed face on the right, and a speaker slot.
    k.panel("face", 0.17, 0.17 * 320 / 512, (0.15, fy - 0.0002 - 0.0005, sz + 0.035), mat=face)
    k.box("slot", (0.022, 0.008, 0.07), (0.215, fy - 0.001, sz - 0.05), grille, bev=0.008)

    # Top: a chunky tuning knob and a carry grip.
    k.cyl("knob", 0.022, 0.03, (0.16, 0.0, 0.03 + H + 0.012), dark, verts=24, bev=0.004)
    for i in range(12):
        a = 2 * math.pi * i / 12
        k.box(f"knurl{i}", (0.004, 0.004, 0.026), (0.16 + 0.022 * math.cos(a), 0.022 * math.sin(a), 0.03 + H + 0.012), dark, rotation=(0, 0, a), bev=0)
    k.box("grip", (0.2, 0.05, 0.016), (-0.08, 0.0, 0.03 + H + 0.004), dark, bev=0.007)

    # A sticker on the side.
    k.panel("sticker", 0.06, 0.06, (W / 2 + 0.001, -0.02, 0.12), rotation=(0, 0, math.pi / 2), mat=sticker)


def sticker_image():
    u = ui.UI("radio_sticker", 128, 128, bg="#f4ead8")
    u.circle(64, 64, 60, "#ff6fae")
    u.cat(64, 70, 70, "#fff4e8", eyes="#2a1a22")
    return u.render()
