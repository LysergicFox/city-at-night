"""Ground-floor bay, 2.4 m wide x 3.0 m: a lit convenience-store front for
the invented 夜町マート (YOMACHI MART). Glass with shelves glowing behind it,
a sliding door, a lit fascia, an LED edge strip, posters and a mat.
Wall at +Y; origin at the bottom of the wall line, bay centred on x = 0."""

import math

import ui

TEX = 1024
W, H = 2.4, 3.0


def shelves_image():
    u = ui.UI("mart_shelves", 512, 320, bg="#e8eef4")
    cols = ("#ff5a5a", "#46b4e8", "#ffd23a", "#5ad18a", "#ff9ad8", "#f4f4f4")
    for row in range(4):
        y = 20 + row * 74
        u.rect(0, y + 58, 512, 8, "#9aa4b0")
        for i in range(14):
            x = 10 + i * 36
            u.rect(x, y + 14, 26, 44, cols[(i * 5 + row * 3) % len(cols)])
    # A shopper's silhouette and the counter at the side.
    u.rect(380, 150, 132, 170, "#c8d0d8")
    u.circle(300, 150, 22, "#2a2c34")
    u.rect(282, 172, 36, 120, "#2a2c34")
    return u.render(glow=0.15)


def fascia_image():
    u = ui.UI("mart_fascia", 512, 96, bg="#16203a")
    u.rect(0, 0, 512, 14, "#2a9a6a")
    u.rect(0, 82, 512, 14, "#ff5a36")
    u.text("夜町マート", 210, 48, 50, "#ffffff", align="CENTER", font=ui.JA)
    u.text("24h", 440, 48, 40, "#ff5a36", align="CENTER", font=ui.MONO)
    return u.render(glow=0.15)


def poster_image():
    u = ui.UI("mart_poster", 128, 180, bg="#ffd23a")
    u.text("新発売", 64, 30, 28, "#c41e2e", align="CENTER", font=ui.JA)
    u.bowl(64, 104, 70, "#ffffff", steam="#ffffff", rim="#c41e2e")
    u.text("¥198", 64, 160, 28, "#141210", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    concrete = k.paint("concrete", "#7a7a80", under="#5a5a60", rough=0.85, wear=0.3, metal_under=False, chips=0.15, dirt=0.55)
    frame = k.shell("frame", "#c8ccd2", rough=0.3, wear=0.3, under="#8a8c92")
    dark = k.rubber("dark", "#141418", rough=0.6)
    shelves = k.screen_img("shelves", shelves_image(), strength=1.3)
    fascia = k.screen_img("fascia", fascia_image(), strength=1.3)
    poster = k.decal("poster", poster_image())
    strip = k.neon("strip", "#46e8ff", strength=4.0)
    mat_ = k.rubber("mat", "#2a3a2a", rough=0.9)

    # Pilasters and a sill plinth framing the bay.
    for s in (-1, 1):
        k.box_minmax(f"pilaster{s}", (s * W / 2 - 0.12 if s > 0 else -W / 2, -0.12, 0), (W / 2 if s > 0 else -W / 2 + 0.12, 0, H), concrete, bev=0.01)
    k.box_minmax("plinth", (-W / 2 + 0.12, -0.08, 0), (W / 2 - 0.12, 0, 0.25), concrete, bev=0.008)
    # The lit interior shows straight through (baked glass would be opaque), framed by mullions.
    k.panel("shelves", W - 0.3, 1.9, (0, -0.02, 1.2), mat=shelves)
    for x in (-W / 2 + 0.13, -0.2, 0.55, W / 2 - 0.13):
        k.box(f"mullion{x}", (0.05, 0.06, 1.95), (x, -0.08, 1.22), frame, bev=0.004)
    for z in (0.25, 2.2):
        k.box(f"transom{z}", (W - 0.24, 0.07, 0.06), (0, -0.08, z), frame, bev=0.004)
    # Sliding door (left leaf a little open) with a push bar.
    for dx in (-0.34, 0.34):
        k.box(f"door_stile{dx}", (0.05, 0.03, 1.92), (-0.62 + dx, -0.12, 1.2), frame, bev=0.004)
    for z in (0.3, 2.13):
        k.box(f"door_rail{z}", (0.72, 0.03, 0.06), (-0.62, -0.12, z), frame, bev=0.004)
    k.box("door_bar", (0.5, 0.03, 0.03), (-0.62, -0.16, 1.05), frame, bev=0.008)
    # Fascia sign box with a lit face, LED strip under it.
    k.box_minmax("fascia_box", (-W / 2, -0.32, 2.3), (W / 2, 0, 2.95), dark, bev=0.02)
    k.panel("fascia", W - 0.12, (W - 0.12) * 96 / 512, (0, -0.322, 2.62), mat=fascia)
    k.box("edge_strip", (W, 0.02, 0.014), (0, -0.33, 2.29), strip, bev=0)
    # Posters, a mat, a little umbrella stand.
    k.panel("poster", 0.24, 0.34, (0.9, -0.09, 1.55), mat=poster)
    k.box("doormat", (0.8, 0.5, 0.012), (-0.62, -0.42, 0.006), mat_, bev=0.003)
    k.cyl("umbrella_stand", 0.12, 0.45, (0.95, -0.3, 0.225), dark, verts=16, bev=0.008)
