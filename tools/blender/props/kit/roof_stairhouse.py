"""Rooftop stair house, 2.2 x 2.0 x 2.6 m: the box over the stairwell, with
a steel door, a lit green exit sign, a caged lamp, a vent louvre, a small
satellite dish and cable runs. Door side faces -Y; origin at floor centre."""

import math

import ui

TEX = 1024
W, D, H = 2.2, 2.0, 2.6


def exit_image():
    u = ui.UI("exit_sign", 192, 96, bg="#18b060")
    u.rect(6, 6, 180, 84, "#22d478")
    # Running figure toward a doorway.
    u.rect(126, 18, 50, 62, "#ffffff")
    u.rect(132, 24, 38, 50, "#18b060")
    u.circle(78, 28, 10, "#ffffff")
    u.poly([(66, 40), (88, 40), (98, 62), (88, 64), (80, 50), (76, 66), (90, 84), (80, 88), (66, 70), (56, 86), (46, 82), (62, 58)], "#ffffff")
    return u.render(glow=0.25)


def build(k):
    concrete = k.paint("concrete", "#7a7880", under="#5a5860", rough=0.85, wear=0.4, metal_under=False, chips=0.2, dirt=0.7)
    door = k.shell("door", "#4a5a6a", rough=0.4, wear=0.5, under="#8a6a4a")
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.45, under="#8a6a4a")
    dish = k.shell("dish", "#d8d8d2", rough=0.4, wear=0.4, under="#8a8c92", metallic_under=False)
    cable = k.rubber("cable", "#101014", rough=0.6)
    sign = k.screen_img("exit", exit_image(), strength=1.6)
    warm = k.neon("warm", "#ffcf8a", strength=5.0)

    k.box_minmax("house", (-W / 2, -D / 2, 0), (W / 2, D / 2, H), concrete, bev=0.015)
    k.box_minmax("cap", (-W / 2 - 0.06, -D / 2 - 0.06, H), (W / 2 + 0.06, D / 2 + 0.06, H + 0.1), concrete, bev=0.012)
    k.box("door", (0.9, 0.05, 2.0), (-0.35, -D / 2 - 0.02, 1.0), door, bev=0.01)
    k.box("handle", (0.03, 0.05, 0.15), (-0.7, -D / 2 - 0.06, 1.0), steel, bev=0.008)
    k.box("sign_box", (0.4, 0.06, 0.22), (-0.35, -D / 2 - 0.03, 2.2), steel, bev=0.01)
    k.panel("exit", 0.36, 0.18, (-0.35, -D / 2 - 0.061, 2.2), mat=sign)
    # Caged lamp beside the door.
    k.box("lamp_base", (0.12, 0.06, 0.12), (0.4, -D / 2 - 0.03, 2.05), steel, bev=0.01)
    k.cyl("lamp", 0.05, 0.12, (0.4, -D / 2 - 0.1, 1.98), warm, verts=12, bev=0.01)
    for a in (0, math.pi / 2):
        k.box(f"cage{a}", (0.12 if a else 0.012, 0.012 if a else 0.12, 0.14), (0.4, -D / 2 - 0.1, 1.98), steel, bev=0, segs=1)
    # Louvre on the side, a dish and a cable run up to it.
    for i in range(6):
        k.box(f"louvre{i}", (0.04, 0.8, 0.04), (W / 2 + 0.02, 0, 0.9 + i * 0.12), steel, rotation=(0.6, 0, 0), bev=0.003, segs=1)
    k.cyl("dish_arm", 0.02, 0.6, (0.6, 0.3, H + 0.4), steel, verts=8, bev=0.002)
    dish_obj = k.lathe("dish", [(0.0, 0.0), (0.18, 0.04), (0.3, 0.12), (0.29, 0.13), (0.0, 0.015)], dish, location=(0.6, 0.15, H + 0.55), verts=20)
    dish_obj.rotation_euler = (0.9, 0, 0)
    k.tube("cable", [(W / 2, -0.4, 0.4), (W / 2 + 0.04, -0.4, 1.5), (W / 2 + 0.04, 0.2, H), (0.6, 0.3, H + 0.15)], 0.015, cable, resolution=3, bevel_res=1)
