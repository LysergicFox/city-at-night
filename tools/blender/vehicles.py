"""Shared bits for the street vehicles (tools/blender/props/street): wheels,
side windows and number plates. Vehicles face -Y, X is width, Z is up."""

import math


def wheel(k, name, x, y, r, w, tire, hub, glow=None):
    """A tyre on the ground at (x, y), axis along X, with a hub (and an
    optional light ring) on its outer face."""
    s = 1 if x >= 0 else -1
    k.cyl(name, r, w, (x, y, r), tire, rotation=(0, math.pi / 2, 0), verts=24, bev=min(0.03, w * 0.2))
    k.cyl(name + "_hub", r * 0.58, 0.02, (x + s * w / 2, y, r), hub, rotation=(0, math.pi / 2, 0), verts=16, bev=0.005)
    if glow is not None:
        ring = [(x + s * (w / 2 + 0.012), y + r * 0.66 * math.cos(a), r + r * 0.66 * math.sin(a)) for a in (2 * math.pi * i / 16 for i in range(16))]
        k.tube(name + "_ring", ring, 0.007, glow, resolution=1, bevel_res=1, closed=True)


def side_panels(k, name, x, y0, y1, z0, z1, mat):
    """A pair of flat panels on both flanks (+X and -X), from y0 to y1."""
    for s in (-1, 1):
        k.panel(f"{name}{s}", y1 - y0, z1 - z0, (s * x, (y0 + y1) / 2, (z0 + z1) / 2), rotation=(0, 0, s * math.pi / 2), mat=mat)


def plate_image(ui, name, number):
    u = ui.UI(name, 256, 128, bg="#f2f0e6")
    u.frame(4, 4, 248, 120, 4, "#2a6a3a")
    u.text("夜町 500", 128, 34, 26, "#2a6a3a", align="CENTER", font=ui.JA)
    u.text(number, 128, 86, 56, "#2a6a3a", align="CENTER", font=ui.MONO)
    return u.render()


def plates(k, ui, prefix, number, y_front, y_back, z, x=0.0):
    mat = k.decal(prefix + "_plate", plate_image(ui, prefix + "_plate", number))
    k.panel(prefix + "_plate_f", 0.33, 0.165, (x, y_front - 0.002, z), mat=mat)
    k.panel(prefix + "_plate_b", 0.33, 0.165, (x, y_back + 0.002, z), rotation=(0, 0, math.pi), mat=mat)


def slope_panel(k, name, w, a, b, mat, out=0.004):
    """A panel spanning the slope from a=(y, z) to b=(y, z) (windscreens),
    facing outward and upward (windscreens, rear screens)."""
    dy, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dy, dz)
    ny, nz = -dz / L, dy / L
    if nz < 0:
        ny, nz = -ny, -nz
    ang = math.atan2(-nz, -ny)  # rotation about X taking (0,-1,0) to (0,ny,nz)
    c = ((a[0] + b[0]) / 2 + ny * out, (a[1] + b[1]) / 2 + nz * out)
    return k.panel(name, w, L, (0, c[0], c[1]), rotation=(ang, 0, 0), mat=mat)
