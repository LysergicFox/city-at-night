"""Fruiting rack: a chrome wire shelving unit with four shelves, LED grow
bars under each, an ultrasonic humidifier on the floor feeding a mist
manifold, and a small fan on top. The clear plastic cover (a Martha tent)
is drawn in code; the mushroom props sit on SHELF_Z."""

import math

import ui

TEX = 1024

W, D, H = 1.2, 0.5, 1.9
SHELF_Z = (0.42, 0.85, 1.28, 1.71)


def humid_image():
    u = ui.UI("humid_lcd", 128, 64, bg="#05080a")
    u.text("RH 92%", 64, 22, 26, "#7ff6ff", align="CENTER", font=ui.MONO)
    u.text("21.4°C", 64, 48, 20, "#7fff9a", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def build(k):
    chrome = k.metal("chrome", "#d8dce0", rough=0.15, dirt=0.3)
    led = k.neon("grow", "#d8fff4", strength=4.0)
    housing = k.shell("housing", "#e8e8e4", rough=0.4, wear=0.2, under="#b0b0b0", metallic_under=False)
    tube = k.plastic("tube", "#cfd8d8", rough=0.3)
    fan = k.shell("fan", "#22262c", rough=0.5, wear=0.2)
    lcd = k.screen_img("lcd", humid_image(), strength=1.5)
    tag = k.paper("tag", "#f2ead8")

    # Four corner posts and wire shelves.
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.cyl(f"post{sx}{sy}", 0.014, H, (sx * (W / 2 - 0.015), sy * (D / 2 - 0.015), H / 2), chrome, verts=12, bev=0)
    for i, z in enumerate(SHELF_Z):
        c = [(-W / 2 + 0.015, -D / 2 + 0.015, z), (W / 2 - 0.015, -D / 2 + 0.015, z), (W / 2 - 0.015, D / 2 - 0.015, z), (-W / 2 + 0.015, D / 2 - 0.015, z)]
        k.poly_tube(f"frame{i}", c + [c[0]], 0.007, chrome)
        for j in range(13):
            y = -D / 2 + 0.03 + (D - 0.06) * j / 12
            k.poly_tube(f"wire{i}_{j}", [(-W / 2 + 0.015, y, z + 0.004), (W / 2 - 0.015, y, z + 0.004)], 0.0022, chrome, bevel_res=1)
        for j in range(3):
            x = -W / 2 + 0.2 + j * (W - 0.4) / 2
            k.poly_tube(f"brace{i}_{j}", [(x, -D / 2 + 0.015, z - 0.01), (x, D / 2 - 0.015, z - 0.01)], 0.004, chrome, bevel_res=1)
        if i > 0:  # grow bar under each upper shelf
            k.box(f"bar{i}", (W - 0.16, 0.035, 0.012), (0, -0.05, z - 0.025), housing, bev=0.003)
            k.box(f"led{i}", (W - 0.18, 0.025, 0.004), (0, -0.05, z - 0.032), led, bev=0)
    # Humidifier on the floor, mist pipe up the back to a manifold at the top.
    k.box("humid", (0.34, 0.26, 0.3), (-0.3, 0.04, 0.16), housing, bev=0.03, segs=3)
    k.box("lcd_bezel", (0.12, 0.012, 0.065), (-0.3, -0.09, 0.22), fan, bev=0.004)
    k.panel("lcd", 0.1, 0.05, (-0.3, -0.097, 0.22), mat=lcd)
    k.tube("mist_pipe", [(-0.3, 0.08, 0.31), (-0.34, 0.16, 0.5), (-W / 2 + 0.06, D / 2 - 0.05, 0.9), (-W / 2 + 0.06, D / 2 - 0.05, H - 0.08)], 0.018, tube)
    k.poly_tube("manifold", [(-W / 2 + 0.06, D / 2 - 0.05, H - 0.08), (W / 2 - 0.06, D / 2 - 0.05, H - 0.08)], 0.016, tube)
    for j in range(5):
        x = -W / 2 + 0.16 + j * (W - 0.32) / 4
        k.cyl(f"mister{j}", 0.01, 0.03, (x, D / 2 - 0.07, H - 0.095), tube, rotation=(0.6, 0, 0), verts=8, bev=0)
    # Fan on top, pointing in.
    k.box("fan_box", (0.2, 0.07, 0.2), (0.35, 0.0, H + 0.1), fan, bev=0.012)
    ring = k.tube("fan_ring", k.ring_pts(0.08, 0, 24, 0, 0), 0.006, chrome, closed=True)
    ring.location = (0.35, -0.04, H + 0.1)
    ring.rotation_euler = (math.pi / 2, 0, 0)
    for j in range(5):
        a = 2 * math.pi * j / 5
        k.box(f"blade{j}", (0.06, 0.004, 0.025), (0.35 + 0.035 * math.cos(a), -0.03, H + 0.1 + 0.035 * math.sin(a)), chrome, rotation=(0, -a, 0), bev=0)
    k.box("tag", (0.1, 0.003, 0.06), (W / 2 - 0.1, -D / 2 + 0.01, SHELF_Z[0] - 0.05), tag, bev=0)
