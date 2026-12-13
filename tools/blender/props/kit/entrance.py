"""Apartment entrance, 1.4 m wide: a recessed steel door under a little
canopy with a downlight, a lit building-number plate, an intercom and a
bank of mailboxes. Wall at +Y; origin at the bottom of the wall line."""

import ui

TEX = 512


def number_image():
    u = ui.UI("entrance_number", 192, 96, bg="#14101e")
    u.text("夜町ハイツ", 96, 30, 26, "#ffd9f0", align="CENTER", font=ui.JA)
    u.text("No.7", 96, 70, 30, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render(glow=0.25)


def intercom_image():
    u = ui.UI("intercom", 64, 128, bg="#20242c")
    u.rect(8, 8, 48, 36, "#46b4e8")
    for r in range(3):
        for c in range(3):
            u.circle(16 + c * 16, 62 + r * 16, 5, "#c8ccd2")
    u.circle(32, 112, 8, "#3dff86")
    return u.render(glow=0.2)


def build(k):
    concrete = k.paint("concrete", "#6e6c74", under="#4e4c54", rough=0.85, wear=0.3, metal_under=False, chips=0.15, dirt=0.6)
    door = k.shell("door", "#2a4a5a", rough=0.35, wear=0.4, under="#8a8c92")
    steel = k.shell("steel", "#2a2a32", rough=0.4, wear=0.35, under="#8a8c92")
    chrome = k.metal("chrome", "#c8ccd2", rough=0.25)
    number = k.screen_img("number", number_image(), strength=1.6)
    intercom = k.screen_img("intercom", intercom_image(), strength=1.2)
    down = k.neon("down", "#fff0d8", strength=7.0)
    cyan = k.neon("cyan", "#46e8ff", strength=3.5)

    # Recess: side returns and a step, door set back into the wall.
    for s in (-1, 1):
        k.box_minmax(f"return{s}", (s * 0.5 - 0.06, -0.25, 0), (s * 0.5 + 0.06, 0, 2.3), concrete, bev=0.008)
    k.box_minmax("step", (-0.7, -0.45, 0), (0.7, 0, 0.12), concrete, bev=0.01)
    k.box("door", (0.86, 0.05, 2.05), (0, -0.03, 1.145), door, bev=0.01)
    k.box("handle", (0.03, 0.05, 0.28), (0.32, -0.08, 1.1), chrome, bev=0.008)
    k.panel("door_window", 0.14, 0.6, (-0.2, -0.056, 1.5), mat=cyan)
    # Canopy with a downlight and a lit number plate above.
    k.box_minmax("canopy", (-0.7, -0.75, 2.35), (0.7, 0, 2.45), steel, bev=0.015)
    k.cyl("downlight", 0.05, 0.008, (0, -0.4, 2.345), down, verts=16, bev=0)
    k.box("canopy_edge", (1.4, 0.015, 0.012), (0, -0.755, 2.4), cyan, bev=0)
    k.box("plate_box", (0.5, 0.05, 0.27), (0, -0.03, 2.65), steel, bev=0.01)
    k.panel("number", 0.46, 0.23, (0, -0.056, 2.65), mat=number)
    # Intercom on the right return, mailboxes on the left of the bay.
    k.box("intercom_box", (0.12, 0.04, 0.24), (0.62, -0.02, 1.35), steel, bev=0.008)
    k.panel("intercom", 0.1, 0.2, (0.62, -0.041, 1.35), mat=intercom)
    k.box_minmax("mailboxes", (-0.68, -0.12, 0.8), (-0.58, 0, 1.5), steel, bev=0.006)
    for i in range(4):
        k.box(f"slot{i}", (0.006, 0.08, 0.012), (-0.683, -0.06, 0.92 + i * 0.16), chrome, bev=0)
