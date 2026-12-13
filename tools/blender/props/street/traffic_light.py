"""Traffic signal: a steel pole with an arm over the road (-Y) carrying a
horizontal three-lamp head facing traffic along -X (red lit, with visors),
a pedestrian signal (red figure lit) and a push-button box on the pole."""

import math

import ui

TEX = 1024


def ped_image():
    u = ui.UI("ped_signal", 128, 256, bg="#0a0a0c")
    # Upper lamp: the red standing figure, lit.
    u.circle(64, 64, 54, "#3a0808")
    u.circle(64, 34, 12, "#ff3a2a")
    u.rect(52, 48, 24, 44, "#ff3a2a")
    u.rect(52, 88, 9, 24, "#ff3a2a")
    u.rect(67, 88, 9, 24, "#ff3a2a")
    # Lower lamp: the walking figure, dark.
    u.circle(64, 190, 54, "#0e1a14")
    u.circle(64, 160, 12, "#1f3a2c")
    u.poly([(56, 176), (76, 176), (82, 212), (70, 212), (66, 196), (60, 212), (48, 212)], "#1f3a2c")
    return u.render(glow=0.2)


def button_image():
    u = ui.UI("ped_button", 128, 160, bg="#ffd23a")
    u.text("押ボタン", 64, 30, 24, "#141210", align="CENTER", font=ui.JA)
    u.circle(64, 92, 30, "#141210")
    u.circle(64, 92, 24, "#ffffff")
    u.text("PUSH", 64, 140, 20, "#141210", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    steel = k.shell("steel", "#2a2a30", rough=0.4, wear=0.35, under="#8a8c92")
    box_mat = k.shell("box", "#3a3a40", rough=0.45, wear=0.3, under="#8a8c92")
    red = k.neon("red", "#ff2a1a", strength=8.0)
    amber_off = k.flat("amber_off", "#3a2a08", rough=0.1)
    green_off = k.flat("green_off", "#08302a", rough=0.1)
    ped = k.screen_img("ped", ped_image(), strength=1.8)
    button = k.decal("button", button_image())

    k.cyl("base", 0.14, 0.12, (0, 0, 0.06), steel, verts=20, bev=0.02)
    k.cyl("pole", 0.08, 5.2, (0, 0, 2.6), steel, verts=20, radius2=0.065, bev=0.004)
    k.tube("arm", [(0, 0, 4.9), (0, -0.5, 5.05), (0, -1.6, 5.1), (0, -2.9, 5.1)], 0.045, steel)
    # Signal head: long along Y, lamps facing -X; from the driver's left:
    # green (+Y), amber, red (-Y, toward the road centre).
    hy, hz = -2.55, 5.1
    k.box("head", (0.26, 1.08, 0.36), (0, hy, hz), box_mat, bev=0.04, segs=3)
    k.box("backplate", (0.03, 1.22, 0.5), (0.15, hy, hz), steel, bev=0.01)
    for dy, m in ((0.34, green_off), (0.0, amber_off), (-0.34, red)):
        k.cyl(f"lamp{dy}", 0.12, 0.02, (-0.135, hy + dy, hz), m, rotation=(0, math.pi / 2, 0), verts=24, bev=0.004)
        k.box(f"visor{dy}", (0.16, 0.3, 0.02), (-0.2, hy + dy, hz + 0.15), box_mat, rotation=(0, -0.15, 0), bev=0.005)
    # Pedestrian signal on the pole, facing across the road (-Y).
    k.box("ped_box", (0.3, 0.2, 0.56), (0, -0.2, 2.75), box_mat, bev=0.03)
    k.panel("ped", 0.24, 0.48, (0, -0.302, 2.75), mat=ped)
    k.box("ped_hood", (0.32, 0.12, 0.02), (0, -0.33, 3.04), box_mat, bev=0.005)
    # Push-button box.
    k.box("button_box", (0.16, 0.08, 0.2), (0, -0.12, 1.15), steel, bev=0.015)
    k.panel("button", 0.14, 0.175, (0, -0.161, 1.15), mat=button)
