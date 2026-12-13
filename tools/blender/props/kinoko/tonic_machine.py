"""The tonic brewing machine: a steel cabinet with five glowing goal
buttons, a glass globe of glowing tonic on top in a brass cage, copper
coils feeding a nozzle over a cup bay, and a slot that prints the
species card. Buttons are separate meshes for code hit boxes at BUTTONS."""

import math

import ui

TEX = 1024

W, D, H = 0.72, 0.46, 0.95
GOALS = (("focus", "集中", "FOCUS", "#7fd6ff"), ("immunity", "免疫", "IMMUNE", "#7fff9a"), ("energy", "活力", "ENERGY", "#ffb03a"), ("calm", "安眠", "CALM", "#b48cff"), ("heart", "心臓", "HEART", "#ff6a8a"))
BUTTON_Z = 0.62
BUTTONS = [(-0.24 + 0.12 * i, -D / 2, BUTTON_Z) for i in range(5)]  # centres on the front face


def screen_image():
    u = ui.UI("tonic_screen", 384, 160, bg="#06080c")
    u.text("TONIC  BREWER", 192, 30, 26, "#7ff6ff", align="CENTER", font=ui.MONO, spacing=1.2)
    u.text("今日の一杯 を えらんでね", 192, 72, 22, "#f0d8a8", align="CENTER", font=ui.JA)
    u.text("PICK A GOAL  >  GET A MUSHROOM", 192, 108, 15, "#b48cff", align="CENTER", font=ui.MONO)
    u.text("not medical advice", 192, 140, 13, "#6a7a88", align="CENTER", font=ui.MONO)
    return u.render(scan=0.2, glow=0.3)


def legend_image():
    u = ui.UI("tonic_legend", 640, 96, bg="#14161c")
    for i, (_, ja, en, col) in enumerate(GOALS):
        x = 64 + 128 * i
        u.text(ja, x, 34, 30, col, align="CENTER", font=ui.JA)
        u.text(en, x, 72, 17, "#d8d4cc", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    body = k.shell("body", "#3a4250", rough=0.38, wear=0.35, under="#9aa0a8")
    trim = k.shell("trim", "#1c2028", rough=0.45, wear=0.25)
    brass = k.metal("brass", "#c9a24a", rough=0.25, dirt=0.4)
    copper = k.metal("copper", "#c87a4a", rough=0.3, dirt=0.5)
    rubber = k.rubber("rubber", "#121214")
    violet = k.neon("violet", "#a46bff", strength=5.0)
    tonic = k.neon("tonic", "#5af0c8", strength=2.2)
    screen = k.screen_img("screen", screen_image(), strength=1.6)
    legend = k.decal("legend", legend_image())
    cup = k.plastic("cup", "#efe8da", rough=0.4)
    paper = k.paper("ticket", "#f2ead8")

    # Cabinet with a recessed cup bay at the bottom front.
    k.box("cabinet", (W, D, H - 0.18), (0, 0, 0.18 + (H - 0.18) / 2), body, bev=0.02, segs=3)
    k.box("base", (W + 0.02, D + 0.02, 0.18), (0, 0, 0.09), trim, bev=0.015)
    k.box("bay", (0.26, 0.2, 0.26), (0.13, -D / 2 + 0.09, 0.32), trim, bev=0.01)
    k.box("drip", (0.22, 0.14, 0.012), (0.13, -D / 2 + 0.09, 0.2), brass, bev=0.003)
    k.lathe("cup", [(0.0, 0.0), (0.03, 0.0), (0.04, 0.09), (0.037, 0.09), (0.028, 0.006), (0.0, 0.006)], cup, location=(0.13, -D / 2 + 0.08, 0.206), verts=20)
    k.cyl("cup_tonic", 0.037, 0.004, (0.13, -D / 2 + 0.08, 0.285), tonic, verts=20, bev=0)
    k.cyl("nozzle", 0.012, 0.05, (0.13, -D / 2 + 0.08, 0.425), brass, verts=12, radius2=0.006)

    # Screen, legend strip and the five goal buttons.
    k.box("screen_bezel", (0.44, 0.02, 0.2), (0, -D / 2 - 0.004, 0.82), trim, bev=0.008)
    k.panel("screen", 0.4, 0.167, (0, -D / 2 - 0.015, 0.82), mat=screen)
    k.panel("legend", 0.62, 0.093, (0, -D / 2 - 0.002, 0.53), mat=legend)
    for i, ((goal, ja, en, col), (x, y, z)) in enumerate(zip(GOALS, BUTTONS)):
        glow = k.neon(f"btn_{goal}", col, strength=3.0)
        k.cyl(f"bezel_{goal}", 0.042, 0.02, (x, y - 0.005, z), brass, rotation=(math.pi / 2, 0, 0), verts=24, bev=0.004)
        k.cyl(f"button_{goal}", 0.033, 0.02, (x, y - 0.016, z), glow, rotation=(math.pi / 2, 0, 0), verts=24, bev=0.006)

    # Ticket printer slot on the left of the bay, with a card poking out.
    k.box("printer", (0.2, 0.03, 0.07), (-0.2, -D / 2 - 0.01, 0.36), trim, bev=0.006)
    k.box("slot", (0.14, 0.012, 0.008), (-0.2, -D / 2 - 0.024, 0.36), rubber, bev=0)
    k.box("card", (0.11, 0.002, 0.06), (-0.2, -D / 2 - 0.03, 0.335), paper, rotation=(-0.25, 0, 0), bev=0)

    # The globe of tonic on top: a glowing sphere in a brass cage on a collar.
    gz = H + 0.2
    k.cyl("collar", 0.11, 0.06, (0, 0.03, H + 0.03), brass, verts=32, bev=0.008)
    k.lathe("globe", [(0.0, -0.16), (0.08, -0.15), (0.15, -0.06), (0.16, 0.02), (0.13, 0.1), (0.06, 0.15), (0.0, 0.16)], tonic, location=(0, 0.03, gz), verts=32)
    for i in range(6):
        a = math.pi * i / 6
        pts = [(math.cos(a) * 0.165 * math.sin(t * math.pi / 6), 0.03 + math.sin(a) * 0.165 * math.sin(t * math.pi / 6), gz - 0.165 * math.cos(t * math.pi / 6)) for t in range(7)]
        k.tube(f"cage{i}", pts, 0.004, brass)
    k.tube("cage_ring", k.ring_pts(0.168, gz, 32, 0, 0.03), 0.005, brass, closed=True)
    k.cyl("cap", 0.04, 0.03, (0, 0.03, gz + 0.17), brass, verts=16, bev=0.006)
    # Copper coil from the globe down the side into the nozzle.
    coil = [(0.23 + 0.04 * math.cos(t * 0.9), 0.1 + 0.04 * math.sin(t * 0.9), H + 0.05 - t * 0.035) for t in range(14)]
    k.tube("coil", [(0.1, 0.06, H + 0.1)] + coil + [(0.3, -0.05, 0.47), (0.13, -D / 2 + 0.08, 0.46)], 0.008, copper)
    # Neon trim round the front edges.
    k.neon_tube("trim", k.rounded_rect_pts(0, 0.565, W - 0.03, H - 0.18 - 0.03, 0.03, y=-D / 2 - 0.006), violet, radius=0.005, closed=True)
