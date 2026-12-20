"""Street lamp, 4.4 m: a tapered steel pole on a plinth with a pink base
ring, a long LED head on an arm reaching over the road (-Y), a smaller
warm pedestrian lantern lower down, a camera dome and a district banner."""

import math

import ui

TEX = 1024


def banner_image():
    u = ui.UI("lamp_banner", 128, 320, bg="#2a0e3e")
    u.rect(0, 0, 128, 14, "#ff3ab0")
    u.rect(0, 306, 128, 14, "#ff3ab0")
    for i, ch in enumerate("夜町"):
        u.text(ch, 64, 90 + i * 100, 84, "#ffd9f0", align="CENTER", font=ui.JA)
    u.text("NIGHT", 64, 280, 22, "#7ff6ff", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    steel = k.shell("steel", "#1e1d26", rough=0.38, wear=0.3, under="#8a8c92")
    warm = k.neon("warm", "#ffd9a0", strength=8.0)
    soft = k.neon("soft", "#ffcf8a", strength=4.0)
    cyan = k.neon("pink", "#ff5ac8", strength=4.0)
    red = k.neon("red", "#ff2a3a", strength=4.0)
    dome = k.glass("dome", "#1a1c22", rough=0.05)
    banner = k.decal("banner", banner_image(), rough=0.8)

    H = 4.4
    k.box("plinth", (0.32, 0.32, 0.36), (0, 0, 0.18), steel, bev=0.03)
    k.tube("base_ring", k.ring_pts(0.12, 0.38, 20), 0.008, cyan, closed=True)
    k.cyl("pole", 0.075, H - 0.36, (0, 0, 0.36 + (H - 0.36) / 2), steel, verts=20, radius2=0.055, bev=0.004)
    # Main head on a curved arm over the road.
    k.tube("arm", [(0, 0, H - 0.25), (0, -0.25, H + 0.02), (0, -0.7, H + 0.08), (0, -1.15, H + 0.06)], 0.035, steel)
    k.box("head", (0.24, 0.7, 0.09), (0, -1.2, H + 0.04), steel, bev=0.03)
    k.box("head_led", (0.18, 0.62, 0.012), (0, -1.2, H - 0.008), warm, bev=0)
    k.box("head_tip", (0.25, 0.012, 0.02), (0, -1.552, H + 0.04), cyan, bev=0)
    # Pedestrian lantern lower on the pole, facing the pavement (+Y).
    k.poly_tube("ped_arm", [(0, 0.05, 2.9), (0, 0.35, 2.95)], 0.02, steel)
    k.cyl("ped_cap", 0.11, 0.04, (0, 0.42, 2.95), steel, verts=20, bev=0.01)
    k.cyl("ped_glow", 0.08, 0.16, (0, 0.42, 2.85), soft, verts=20, bev=0.01)
    k.cyl("ped_base", 0.09, 0.02, (0, 0.42, 2.76), steel, verts=20, bev=0.005)
    # Camera dome with a red tally light.
    k.box("cam_arm", (0.05, 0.16, 0.05), (0, -0.12, 3.6), steel, bev=0.01)
    k.cyl("cam_body", 0.06, 0.05, (0, -0.2, 3.58), steel, verts=16, bev=0.01)
    k.cyl("cam_dome", 0.05, 0.05, (0, -0.2, 3.53), dome, verts=16, bev=0.02)
    k.box("cam_tally", (0.012, 0.012, 0.012), (0.04, -0.25, 3.6), red, bev=0)
    # District banner on two short arms, both faces printed.
    for z in (2.05, 2.62):
        k.poly_tube(f"banner_arm{z}", [(0.06, 0, z), (0.42, 0, z)], 0.012, steel, bevel_res=1)
    for r in (0, math.pi):
        k.panel(f"banner{r}", 0.26, 0.6, (0.26, 0.004 * (1 if r else -1), 2.335), rotation=(0, 0, r), mat=banner)
