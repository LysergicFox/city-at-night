"""Night taxi: a black boxy sedan with a gold coachline, a lit 空車 (vacant)
roof sign, an invented 月光 (moonlight) company mark on the doors, a cyan
light line under the windows and LED head and tail bars. Faces -Y."""

import math

import ui
import vehicles as v

TEX = 1024


def roof_sign_image():
    u = ui.UI("taxi_sign", 256, 96, bg="#ffd23a")
    u.text("空車", 128, 46, 62, "#c41e2e", align="CENTER", font=ui.JA)
    return u.render(glow=0.2)


def door_image():
    u = ui.UI("taxi_door", 256, 128, bg="#141418")
    u.circle(52, 64, 40, "#ffd06a")
    u.circle(68, 56, 36, "#141418")
    u.text("月光", 170, 50, 46, "#ffd06a", align="CENTER", font=ui.JA)
    u.text("TAXI", 170, 98, 26, "#ffd06a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    paint = k.shell("paint", "#141418", rough=0.25, wear=0.25, under="#6a6c72", clear=0.5)
    gold = k.metal("gold", "#c9a24a", rough=0.3, dirt=0.3)
    glass = k.glass("glass", "#0c1218", rough=0.05)
    trim = k.rubber("trim", "#0a0a0d", rough=0.5)
    tire = k.rubber("tire", "#111114", rough=0.85)
    hub = k.metal("hub", "#b8bcc2", rough=0.25)
    head = k.neon("head", "#e8f6ff", strength=6.0)
    tail = k.neon("tail", "#ff2a3a", strength=5.0)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    sign = k.screen_img("sign", roof_sign_image(), strength=2.2)
    door = k.decal("door", door_image())

    L, W = 4.5, 1.7
    prof = [(-L / 2, 0.3), (L / 2, 0.3), (L / 2, 0.95), (1.9, 1.0), (1.2, 1.45), (-0.5, 1.47), (-1.2, 0.98), (-L / 2, 0.88)]
    k.prism("body", prof, W, (0, 0, 0), paint, bev=0.06, segs=3)
    for s in (-1, 1):
        k.box(f"coachline{s}", (0.012, L - 0.3, 0.025), (s * (W / 2 + 0.003), 0, 0.72), gold, bev=0)
        k.box(f"winline{s}", (0.012, 1.6, 0.012), (s * (W / 2 + 0.004), 0.32, 1.0), cyan, bev=0)
        k.box(f"mirror{s}", (0.14, 0.05, 0.08), (s * (W / 2 + 0.07), -0.95, 1.05), paint, bev=0.015)
        k.box(f"headlight{s}", (0.42, 0.014, 0.05), (s * 0.5, -L / 2 - 0.004, 0.76), head, bev=0)
        k.box(f"tail{s}", (0.45, 0.014, 0.08), (s * 0.5, L / 2 + 0.004, 0.84), tail, bev=0)
    for y in (-1.4, 1.45):
        k.cyl(f"arch{y}", 0.34, W + 0.016, (0, y, 0.3), trim, rotation=(0, math.pi / 2, 0), verts=24, bev=0.01)
        for s in (-1, 1):
            v.wheel(k, f"wheel{y}{s}", s * (W / 2 - 0.09), y, 0.3, 0.19, tire, hub)

    v.slope_panel(k, "windscreen", W - 0.2, (-1.2, 0.98), (-0.5, 1.47), glass)
    v.slope_panel(k, "rear_screen", W - 0.24, (1.2, 1.45), (1.9, 1.0), glass)
    v.side_panels(k, "side_win", W / 2 + 0.002, -0.45, 1.1, 1.03, 1.4, glass)
    v.side_panels(k, "door", W / 2 + 0.002, -0.35, 0.35, 0.42, 0.77, door)
    for s in (-1, 1):
        k.box(f"pillar{s}", (0.014, 0.07, 0.4), (s * (W / 2 + 0.004), 0.32, 1.22), trim, bev=0)

    k.box("grille", (0.6, 0.012, 0.1), (0, -L / 2 - 0.003, 0.6), gold, bev=0.01)
    k.box_minmax("bumper_f", (-W / 2, -L / 2 - 0.05, 0.28), (W / 2, -L / 2 + 0.06, 0.44), trim, bev=0.03)
    k.box_minmax("bumper_b", (-W / 2, L / 2 - 0.06, 0.28), (W / 2, L / 2 + 0.05, 0.44), trim, bev=0.03)
    v.plates(k, ui, "taxi", "88-01", -L / 2 - 0.05, L / 2 + 0.05, 0.38)

    # Roof sign: a small lit box, readable from front and back.
    k.box("sign_base", (0.42, 0.18, 0.03), (0, 0.3, 1.485), trim, bev=0.008)
    k.box("sign_box", (0.4, 0.14, 0.16), (0, 0.3, 1.58), trim, bev=0.02)
    k.panel("sign_f", 0.36, 0.135, (0, 0.3 - 0.0705, 1.58), mat=sign)
    k.panel("sign_b", 0.36, 0.135, (0, 0.3 + 0.0705, 1.58), rotation=(0, 0, math.pi), mat=sign)
