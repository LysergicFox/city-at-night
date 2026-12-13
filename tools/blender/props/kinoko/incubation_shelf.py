"""Station 3, colonising: a steel shelf in the warm dark of the incubation
corner with rows of bags at different stages (brown substrate going white
from the top), a heat mat with a red LED controller, and date labels."""

import fungi
import ui

TEX = 1024

W, D, H = 1.0, 0.42, 1.75
SHELF_Z = (0.06, 0.62, 1.18)


def ctrl_image():
    u = ui.UI("incub_ctrl", 128, 64, bg="#0a0505")
    u.text("24.0°C", 64, 22, 24, "#ff4a3a", align="CENTER", font=ui.MONO)
    u.text("HEAT ON", 64, 48, 16, "#ffb03a", align="CENTER", font=ui.MONO)
    return u.render(dots=3, glow=0.3)


def build(k):
    rng = k.rng
    steel = k.metal("steel", "#9aa0a6", rough=0.35, dirt=0.5)
    bag = k.plastic("bag", "#d4d8d2", rough=0.28, dirt=0.3, scuff=0.4)
    stages = [fungi.substrate(f"stage{i}", "#8a6a44", "#5a4028", myc=m) for i, m in enumerate((0.15, 0.45, 0.75, 1.1))]
    mat = k.rubber("heatmat", "#1a1416")
    red = k.neon("red", "#ff3a2a", strength=2.5)
    ctrl = k.screen_img("ctrl", ctrl_image(), strength=1.4)
    tape = k.paper("tape", "#f2e6b8")

    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(f"post{sx}{sy}", (0.03, 0.03, H), (sx * (W / 2 - 0.015), sy * (D / 2 - 0.015), H / 2), steel, bev=0.003)
    for i, z in enumerate(SHELF_Z + (H - 0.02,)):
        k.box(f"shelf{i}", (W, D, 0.02), (0, 0, z + 0.01), steel, bev=0.004)
    for i, z in enumerate(SHELF_Z):
        if i == 0:
            k.box("heatmat", (W - 0.06, D - 0.06, 0.008), (0, 0, z + 0.024), mat, bev=0)
        for j in range(4):
            x = -W / 2 + 0.13 + j * (W - 0.26) / 3
            st = stages[(j + i) % 4]
            hh = 0.3 + rng.uniform(-0.02, 0.02)
            k.box(f"bag{i}_{j}", (0.18, 0.13, hh), (x, rng.uniform(-0.03, 0.03), z + 0.03 + hh / 2), st, bev=0.025, segs=3)
            k.taper_box(f"top{i}_{j}", (0.184, 0.04), (0.12, 0.02), 0.06, (x, 0.02, z + 0.03 + hh + 0.015), bag, bev=0.006)
            k.box(f"tape{i}_{j}", (0.07, 0.003, 0.025), (x, -0.068, z + 0.08), tape, bev=0)
    k.box("ctrl", (0.12, 0.04, 0.07), (W / 2 - 0.1, -D / 2 + 0.02, SHELF_Z[1] - 0.06), mat, bev=0.006)
    k.panel("ctrl", 0.1, 0.05, (W / 2 - 0.1, -D / 2 - 0.001, SHELF_Z[1] - 0.06), mat=ctrl)
    k.tube("cable", [(W / 2 - 0.1, -D / 2 + 0.03, SHELF_Z[1] - 0.1), (W / 2 - 0.05, -D / 2 + 0.05, 0.3), (W / 2 - 0.2, 0.0, 0.09)], 0.004, mat)
