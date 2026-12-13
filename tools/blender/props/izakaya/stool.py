"""Counter stool, near future: a thick red vinyl puck with piping on a
gas-lift column, a cyan light ring under the seat, a heavy round base with
a foot ring, and the gaffer-taped split that says somebody loves it."""

import math

TEX = 512


def build(k):
    vinyl = k.vinyl("vinyl", "#b3182e", rough=0.3)
    steel = k.shell("steel", "#2a2a31", rough=0.38, wear=0.35, under="#9a9ca2")
    chrome = k.metal("chrome", "#d9dde3", rough=0.14, dirt=0.4)
    rubber = k.rubber("rubber")
    tape = k.plastic("tape", "#3a3a3e", rough=0.55, dirt=0.2)
    cyan = k.neon("cyan", "#46e8ff", strength=6.0)

    seat_z = 0.68
    prof = [(0.0, 0.0), (0.168, 0.0), (0.18, 0.014), (0.186, 0.05), (0.18, 0.082), (0.15, 0.102), (0.09, 0.108), (0.0, 0.11)]
    k.lathe("cushion", prof, vinyl, location=(0, 0, seat_z + 0.02), verts=40)
    k.tube("piping", k.ring_pts(0.178, seat_z + 0.02 + 0.084, 16), 0.007, vinyl, closed=True)
    # Seat pan with the light ring tucked under its rim.
    k.cyl("pan", 0.172, 0.03, (0, 0, seat_z + 0.005), steel, verts=40, bev=0.006)
    k.tube("ring_light", k.ring_pts(0.158, seat_z - 0.014, 20), 0.0045, cyan, closed=True)

    top = seat_z + 0.02 + 0.11 + 0.0015
    k.box("tape1", (0.2, 0.05, 0.003), (0.02, -0.03, top), tape, rotation=(0, 0, 0.5), bev=0)
    k.box("tape2", (0.14, 0.048, 0.003), (0.03, -0.02, top + 0.0015), tape, rotation=(0, 0, -0.6), bev=0)

    # Gas-lift column: dark sleeve over a chrome piston, lever under the seat.
    k.cyl("sleeve", 0.032, 0.36, (0, 0, 0.06 + 0.18), steel, verts=24, bev=0.006)
    k.cyl("piston", 0.022, 0.3, (0, 0, 0.42 + 0.12), chrome, verts=20, bev=0.003)
    k.cyl("collar", 0.04, 0.03, (0, 0, 0.42), steel, verts=24, bev=0.006)
    k.poly_tube("lever", [(0.03, 0, seat_z - 0.03), (0.13, -0.02, seat_z - 0.035), (0.16, -0.03, seat_z - 0.045)], 0.006, chrome)
    k.cyl("lever_tip", 0.011, 0.04, (0.16, -0.03, seat_z - 0.045), rubber, rotation=(0, math.pi / 2, -0.2), verts=12, bev=0.004)
    # Foot ring on three spokes.
    z_ring = 0.3
    k.tube("footring", k.ring_pts(0.17, z_ring, 20), 0.01, chrome, closed=True)
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.3
        k.poly_tube(f"spoke{i}", [(0.03 * math.cos(a), 0.03 * math.sin(a), z_ring), (0.17 * math.cos(a), 0.17 * math.sin(a), z_ring)], 0.007, chrome)
    k.cyl("ring_hub", 0.042, 0.03, (0, 0, z_ring), steel, verts=24, bev=0.006)
    # Heavy domed base with a rubber edge.
    prof = [(0.0, 0.0), (0.2, 0.0), (0.205, 0.012), (0.19, 0.026), (0.1, 0.05), (0.04, 0.062), (0.0, 0.064)]
    k.lathe("base", prof, steel, location=(0, 0, 0.004), verts=40)
    k.tube("base_edge", k.ring_pts(0.2, 0.008, 24), 0.007, rubber, closed=True)
