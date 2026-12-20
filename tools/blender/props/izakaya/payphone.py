"""The counter payphone, retrofitted: a rounded mustard-yellow body with a
sloped front holding the rotary dial, cyan neon round its profile, magenta
neon over the handset, a glowing coiled cord, a dot-matrix call strip and a
coin slot, all sitting on a crocheted doily."""

import math

import ui

TEX = 512


def coil(path, turns, radius):
    """Points of a helix wound around path(t) -> (point, n1, n2)."""
    pts = []
    steps = int(turns * 10)
    for i in range(steps + 1):
        t = i / steps
        p, n1, n2 = path(t)
        a = 2 * math.pi * turns * t
        pts.append(tuple(p[j] + radius * (math.cos(a) * n1[j] + math.sin(a) * n2[j]) for j in range(3)))
    return pts


def strip_image():
    u = ui.UI("phone_strip", 320, 96, bg="#05040a")
    u.text("通話", 16, 48, 58, "#ff7ad0", font=ui.JA)
    u.text("¥10", 300, 48, 60, "#7ff6ff", align="RIGHT", font=ui.MONO)
    return u.render(dots=4, glow=0.3)


def build(k):
    body = k.shell("body", "#e0a42c", rough=0.32, wear=0.25, under="#fff4d8", metallic_under=False)
    cyan = k.neon("neon_cyan", "#46e8ff", strength=6.0)
    magenta = k.neon("neon_magenta", "#ff3ab0", strength=6.0)
    violet = k.neon("cord_glow", "#9a5cff", strength=3.0)
    strip = k.screen_img("strip", strip_image(), strength=2.0)
    cream = k.plastic("cream", "#f4ead8", rough=0.4, dirt=0.35)
    chrome = k.metal("chrome", "#d0d4da", rough=0.16, dirt=0.4)
    dark = k.plastic("dark", "#2a2226", rough=0.45)
    doily = k.paper("doily", "#ffd8e8", age=0.15)

    # Doily: a disc with a scalloped edge.
    k.cyl("doily", 0.19, 0.003, (0, 0, 0.0015), doily, verts=36, bev=0)
    for i in range(18):
        a = 2 * math.pi * i / 18
        k.cyl(f"scallop{i}", 0.028, 0.0028, (0.19 * math.cos(a), 0.19 * math.sin(a), 0.0014), doily, verts=10, bev=0)

    # Body: side profile with a sloped front (front is -Y).
    z0 = 0.003
    W = 0.23
    y_front, y_back, y_slope = -0.13, 0.12, -0.02
    z_low, z_top = 0.09, 0.19
    prof = [(y_front, 0.0), (y_back, 0.0), (y_back, z_top), (y_slope, z_top), (y_front, z_low)]
    k.prism("body", prof, W, (0, 0, z0), body, bev=0.022, segs=4)
    k.prism("skirt", [(y_front - 0.01, 0.0), (y_back + 0.01, 0.0), (y_back + 0.01, 0.022), (y_front - 0.01, 0.022)], W + 0.02, (0, 0, z0), body, bev=0.008)

    # Sloped face: plane through (y_front, z_low) and (y_slope, z_top).
    dy, dz = y_slope - y_front, z_top - z_low
    L = math.hypot(dy, dz)
    up = (0.0, dy / L, dz / L)  # in-plane "up" along the slope
    nrm = (0.0, -dz / L, dy / L)  # outward normal (toward -Y, +Z)
    phi = math.atan2(-nrm[1], nrm[2])  # rotate local Z onto the normal about X
    cy, cz = (y_front + y_slope) / 2, z0 + (z_low + z_top) / 2

    def on_face(x, v, out):
        return (x, cy + up[1] * v + nrm[1] * out, cz + up[2] * v + nrm[2] * out)

    k.box("face_plate", (0.18, L * 0.86, 0.006), on_face(0, 0, 0.002), cream, rotation=(phi, 0, 0), bev=0.004)
    k.cyl("dial", 0.048, 0.008, on_face(0, 0.002, 0.007), chrome, rotation=(phi, 0, 0), verts=40, bev=0.002)
    k.cyl("dial_hub", 0.017, 0.01, on_face(0, 0.002, 0.012), cream, rotation=(phi, 0, 0), verts=24, bev=0.003)
    for i in range(10):
        a = math.radians(70 + i * 26)
        k.cyl(f"hole{i}", 0.0072, 0.004, on_face(0.034 * math.cos(a), 0.002 + 0.034 * math.sin(a), 0.0105), dark, rotation=(phi, 0, 0), verts=12, bev=0)
    a = math.radians(40)
    k.poly_tube("finger_stop", [on_face(0.036 * math.cos(-a), 0.002 + 0.036 * math.sin(-a), 0.012), on_face(0.05 * math.cos(-a), 0.002 + 0.05 * math.sin(-a), 0.014)], 0.0025, chrome)

    # Coin slot on top, coin-return flap low on the front.
    top = z0 + z_top
    k.box("coin_plate", (0.06, 0.035, 0.006), (0.065, 0.06, top + 0.002), chrome, bev=0.003)
    k.box("coin_slot", (0.034, 0.005, 0.004), (0.065, 0.06, top + 0.005), dark, bev=0)
    k.box("return_flap", (0.07, 0.01, 0.03), (-0.06, y_front - 0.004, z0 + 0.05), chrome, bev=0.006)
    k.box("strip_bezel", (0.084, 0.006, 0.032), (0.058, y_front - 0.001, z0 + 0.052), dark, bev=0.003)
    k.panel("strip", 0.074, 0.074 * 96 / 320, (0.058, y_front - 0.0045, z0 + 0.052), mat=strip)

    # Neon outlines: cyan around both side profiles, magenta over the handset.
    for sx in (-1, 1):
        x = sx * (W / 2 + 0.005)
        o = 0.006
        path = [(x, y_front - o, z0 + 0.012), (x, y_back + o, z0 + 0.012), (x, y_back + o, z0 + z_top + o), (x, y_slope, z0 + z_top + o), (x, y_front - o, z0 + z_low + o * 0.6), (x, y_front - o, z0 + 0.012)]
        k.neon_tube(f"outline{sx}", path, cyan, radius=0.0035, straight=True)

    # Cradle prongs and the handset lying across them.
    for x in (-0.082, 0.082):
        k.box(f"prong{x}", (0.032, 0.045, 0.024), (x, 0.0, top + 0.01), body, bev=0.008)
    hz = top + 0.038
    k.poly_tube("handset_bar", [(-0.1, 0.0, hz), (-0.055, 0.0, hz + 0.016), (0.055, 0.0, hz + 0.016), (0.1, 0.0, hz)], 0.016, body, bevel_res=4)
    for x in (-0.108, 0.108):
        k.cyl(f"cup{x}", 0.03, 0.034, (x, 0.0, hz - 0.006), body, verts=24, bev=0.01)
        k.cyl(f"cup_grill{x}", 0.021, 0.004, (x, 0.0, hz - 0.024), cream, verts=20, bev=0)
    k.neon_tube("handset_neon", [(-0.13, 0.0, hz + 0.012), (-0.1, 0.0, hz + 0.022), (-0.055, 0.0, hz + 0.036), (0.055, 0.0, hz + 0.036), (0.1, 0.0, hz + 0.022), (0.13, 0.0, hz + 0.012)], magenta, radius=0.0032)

    # Coiled cord: from the handset's right cup, sagging, into the body side.
    def path(t):
        p0, p1 = (0.125, 0.0, hz - 0.03), (W / 2 + 0.004, 0.07, z0 + 0.05)
        sag = math.sin(math.pi * t) * 0.07
        p = (p0[0] + (p1[0] - p0[0]) * t + sag, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t)
        return p, (0, 1, 0), (1, 0, 0)

    k.tube("cord", coil(path, 13, 0.008), 0.003, violet, resolution=1, bevel_res=1)
