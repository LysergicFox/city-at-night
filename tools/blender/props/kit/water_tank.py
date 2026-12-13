"""Rooftop water tank: a square panel tank (moulded panels on a grid) on a
steel stand, with a ladder, an inspection hatch, pipes down to the roof and
a small red warning light. Origin at floor centre."""

import math

TEX = 1024
S, STAND = 1.8, 0.9


def build(k):
    tank = k.shell("tank", "#c8ccc4", rough=0.55, wear=0.35, under="#8a8c92", metallic_under=False)
    seam = k.shell("seam", "#a8aca4", rough=0.6, wear=0.3, under="#8a8c92", metallic_under=False)
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.55, under="#8a6a4a")
    pipe = k.shell("pipe", "#4a6a8a", rough=0.4, wear=0.4, under="#8a8c92")
    red = k.neon("red", "#ff2a3a", strength=5.0)

    z0 = STAND
    k.box_minmax("tank", (-S / 2, -S / 2, z0), (S / 2, S / 2, z0 + S), tank, bev=0.03)
    # Panel grid: raised ribs on every face.
    for i in (-1, 0, 1):
        t = i * S / 3
        for s in (-1, 1):
            k.box(f"rib_x{i}{s}", (0.03, 0.02, S), (t, s * (S / 2 + 0.008), z0 + S / 2), seam, bev=0, segs=1)
            k.box(f"rib_y{i}{s}", (0.02, 0.03, S), (s * (S / 2 + 0.008), t, z0 + S / 2), seam, bev=0, segs=1)
        for s in (-1, 1):
            k.box(f"rib_zx{i}{s}", (S, 0.02, 0.03), (0, s * (S / 2 + 0.008), z0 + S / 2 + t), seam, bev=0, segs=1)
            k.box(f"rib_zy{i}{s}", (0.02, S, 0.03), (s * (S / 2 + 0.008), 0, z0 + S / 2 + t), seam, bev=0, segs=1)
    k.cyl("hatch", 0.25, 0.06, (0.35, 0.35, z0 + S + 0.03), seam, verts=20, bev=0.01)
    # Stand: legs, a frame and cross bracing.
    for x in (-1, 1):
        for y in (-1, 1):
            k.box(f"leg{x}{y}", (0.08, 0.08, z0), (x * (S / 2 - 0.1), y * (S / 2 - 0.1), z0 / 2), steel, bev=0.004, segs=1)
    for s in (-1, 1):
        k.box(f"beam_x{s}", (S, 0.1, 0.1), (0, s * (S / 2 - 0.1), z0 - 0.05), steel, bev=0.004, segs=1)
        k.poly_tube(f"brace{s}", [(-(S / 2 - 0.1), s * (S / 2 - 0.1), 0.05), ((S / 2 - 0.1), s * (S / 2 - 0.1), z0 - 0.1)], 0.015, steel, bevel_res=1)
    # Ladder up the front face.
    for x in (-0.18, 0.18):
        k.box(f"ladder_rail{x}", (0.03, 0.03, z0 + S + 0.4), (x - 0.5, -S / 2 - 0.12, (z0 + S + 0.4) / 2), steel, bev=0.003, segs=1)
    for i in range(int((z0 + S) / 0.3)):
        k.cyl(f"rung{i}", 0.012, 0.36, (-0.5, -S / 2 - 0.12, 0.3 + i * 0.3), steel, rotation=(0, math.pi / 2, 0), verts=6, bev=0)
    # Pipes down to the roof.
    k.tube("pipe_out", [(0.5, S / 2 - 0.3, z0 + 0.15), (0.5, S / 2 - 0.3, z0 - 0.3), (0.5, S / 2 + 0.3, 0.3), (0.5, S / 2 + 0.6, 0.1)], 0.05, pipe, resolution=3, bevel_res=1)
    k.cyl("warning", 0.04, 0.06, (-0.7, -0.7, z0 + S + 0.03), red, verts=12, bev=0.01)
