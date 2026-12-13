"""Pedestrian silhouette, walking with a clear umbrella: a stylised,
faceless figure in a long dark coat, mid-stride, the umbrella's rim picked
out in cyan neon and a small pink light on the bag strap. Faces -Y; the
code moves it along the pavement."""

import math

TEX = 512


def limb(k, name, top, length, angle, size, mat, bev=0.04):
    """A box limb hanging from `top`, swung by `angle` about X."""
    c = (top[0], top[1] + length / 2 * math.sin(angle), top[2] - length / 2 * math.cos(angle))
    k.box(name, (size[0], size[1], length), c, mat, rotation=(angle, 0, 0), bev=bev, segs=2)
    return (top[0], top[1] + length * math.sin(angle), top[2] - length * math.cos(angle))


def build(k):
    coat = k.plastic("coat", "#1c1e2a", rough=0.85, dirt=0.15, scuff=0.0)
    trousers = k.plastic("trousers", "#14141c", rough=0.9, dirt=0.1, scuff=0.0)
    skin = k.plastic("skin", "#2a2228", rough=0.7, dirt=0.0, scuff=0.0)
    shoe = k.rubber("shoe", "#e8e4dc", rough=0.6)
    canopy = k.glass("canopy", "#c8d4dc", rough=0.08)
    steel = k.metal("steel", "#9a9ca2", rough=0.3)
    cyan = k.neon("cyan", "#46e8ff", strength=4.0)
    pink = k.neon("pink", "#ff3ab0", strength=4.0)
    bag = k.plastic("bag", "#2a2a34", rough=0.6)

    hip = 0.86
    for x, a in ((-0.085, -0.3), (0.085, 0.28)):
        foot = limb(k, f"leg{x}", (x, 0.0, hip), 0.82, a, (0.13, 0.15), trousers)
        k.box(f"shoe{x}", (0.11, 0.26, 0.07), (x, foot[1] - 0.05, 0.035), shoe, bev=0.025)
    # Long coat: body plus a flared skirt.
    k.box("torso", (0.42, 0.25, 0.56), (0, 0, 1.2), coat, bev=0.09, segs=3)
    k.box("skirt", (0.46, 0.3, 0.36), (0, 0.01, 0.86), coat, bev=0.06, segs=2)
    k.cyl("neck", 0.055, 0.1, (0, 0, 1.52), skin, verts=12, bev=0.01)
    k.box("head", (0.19, 0.21, 0.24), (0, -0.01, 1.66), skin, bev=0.085, segs=3)
    k.box("collar", (0.3, 0.22, 0.1), (0, 0.0, 1.47), coat, bev=0.04)
    # Left arm swings; right arm raised to the umbrella.
    limb(k, "arm_l", (-0.25, 0.0, 1.44), 0.6, 0.25, (0.11, 0.12), coat)
    elbow = limb(k, "upper_r", (0.25, 0.0, 1.44), 0.3, -0.5, (0.11, 0.12), coat)
    hand = (0.2, elbow[1] - 0.18, elbow[2] + 0.05)
    k.tube("fore_r", [elbow, ((elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2, (elbow[2] + hand[2]) / 2 + 0.03), hand], 0.05, coat)
    # Bag on a cross strap with a little light.
    k.tube("strap", [(-0.18, -0.12, 1.4), (0.0, -0.14, 1.2), (0.2, -0.1, 0.98)], 0.012, bag, resolution=3, bevel_res=1)
    k.box("bag", (0.08, 0.26, 0.2), (0.25, 0.02, 0.95), bag, bev=0.03)
    k.box("bag_light", (0.006, 0.08, 0.012), (0.292, -0.06, 1.0), pink, bev=0)
    # Clear umbrella: shaft from the hand, a shallow dome, a neon rim.
    top = (0.05, -0.04, 2.15)
    k.poly_tube("shaft", [(hand[0], hand[1], hand[2] - 0.08), top], 0.01, steel, bevel_res=1)
    dome = [(0.0, 0.2), (0.18, 0.18), (0.36, 0.11), (0.52, 0.0), (0.515, -0.006), (0.355, 0.104), (0.178, 0.174), (0.0, 0.194)]
    k.lathe("canopy", dome, canopy, location=(top[0], top[1], top[2] - 0.2), verts=24)
    k.tube("rim", k.ring_pts(0.52, top[2] - 0.2, 24, top[0], top[1]), 0.008, cyan, resolution=1, bevel_res=1, closed=True)
    for i in range(8):
        a = i * math.pi / 4
        k.poly_tube(f"rib{i}", [(top[0], top[1], top[2]), (top[0] + 0.36 * math.cos(a), top[1] + 0.36 * math.sin(a), top[2] - 0.09), (top[0] + 0.52 * math.cos(a), top[1] + 0.52 * math.sin(a), top[2] - 0.2)], 0.004, steel, bevel_res=1)
