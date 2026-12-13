"""Tea set on a wood tray: a cream electric kettle on a glowing dock with a
little temperature readout, two glazed yunomi with tea in them, and a tin
of green tea."""

import math

import ui

TEX = 512


def temp_image():
    u = ui.UI("kettle_temp", 128, 64, bg="#05060a")
    u.text("80°C", 64, 32, 40, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def tin_image():
    u = ui.UI("tea_tin", 256, 128, bg="#1f5a3a")
    u.rect(0, 10, 256, 6, "#c9a24a")
    u.rect(0, 112, 256, 6, "#c9a24a")
    u.text("緑茶", 128, 56, 54, "#f4efe6", align="CENTER", font=ui.JA)
    u.text("GREEN TEA", 128, 94, 18, "#c9a24a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    tray = k.wood("tray", light="#9a6a3e", dark="#5a3a1e", grain=16, along="X", worn="#c89a6a", wear=0.4, rough=0.5, varnish=0.2)
    shell = k.shell("kettle", "#ece4d2", rough=0.3, wear=0.2, under="#b8b0a0", metallic_under=False)
    dark = k.rubber("dark", "#141218", rough=0.5)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    glaze_a = k.flat("glaze_a", "#2a3a6a", rough=0.2)
    glaze_b = k.flat("glaze_b", "#8a3a2a", rough=0.25)
    tea = k.flat("tea", "#6a7a2a", rough=0.1)
    tin_metal = k.metal("tin", "#c9a24a", rough=0.3, dirt=0.3)
    temp = k.screen_img("temp", temp_image(), strength=1.6)
    tin = k.decal("tin_label", tin_image())

    k.box("tray", (0.44, 0.28, 0.02), (0, 0, 0.01), tray, bev=0.006)
    for sy in (-1, 1):
        k.box(f"lip{sy}", (0.44, 0.012, 0.022), (0, sy * 0.134, 0.031), tray, bev=0.004, segs=1)

    # Kettle on its dock.
    kx, ky, z0 = -0.1, 0.02, 0.02
    k.cyl("dock", 0.085, 0.02, (kx, ky, z0 + 0.01), dark, verts=32, bev=0.004)
    k.tube("dock_ring", k.ring_pts(0.083, z0 + 0.01, 24, kx, ky), 0.003, cyan, closed=True)
    prof = [(0.0, 0.0), (0.07, 0.0), (0.076, 0.01), (0.078, 0.09), (0.07, 0.14), (0.05, 0.165), (0.0, 0.168)]
    k.lathe("body", prof, shell, location=(kx, ky, z0 + 0.02), verts=32)
    k.cyl("lid_knob", 0.014, 0.014, (kx, ky, z0 + 0.195), dark, verts=12, bev=0.004)
    k.poly_tube("handle", [(kx + 0.06, ky, z0 + 0.15), (kx + 0.11, ky, z0 + 0.14), (kx + 0.115, ky, z0 + 0.07), (kx + 0.075, ky, z0 + 0.045)], 0.011, dark)
    k.cyl("spout", 0.016, 0.07, (kx - 0.095, ky, z0 + 0.145), shell, rotation=(0, -0.9, 0), verts=12, radius2=0.01, bev=0.002)
    k.box("temp_bezel", (0.05, 0.008, 0.028), (kx, ky - 0.078, z0 + 0.07), dark, bev=0.004)
    k.panel("temp", 0.04, 0.02, (kx, ky - 0.0825, z0 + 0.07), mat=temp)

    # Two yunomi with tea.
    cup = [(0.0, 0.0), (0.03, 0.0), (0.034, 0.008), (0.038, 0.085), (0.034, 0.085), (0.031, 0.012), (0.0, 0.01)]
    for i, (x, y, g) in enumerate(((0.07, -0.06, glaze_a), (0.15, 0.03, glaze_b))):
        k.lathe(f"cup{i}", cup, g, location=(x, y, 0.02), verts=20)
        k.cyl(f"tea{i}", 0.032, 0.004, (x, y, 0.09), tea, verts=16, bev=0)

    # Tin of tea.
    k.cyl("tin", 0.035, 0.1, (0.17, -0.08, 0.07), tin_metal, verts=20, bev=0.003)
    k.wrap("tin_label", 0.0355, 0.07, (0.17, -0.08, 0.068), arc=200, mat=tin, segs=12, facing=-120)
