"""Chabudai, near future: a round wood top in a steel edge band, a cyan
glow ring under the apron, four folding steel legs, and a charging pad
inset in the top with a pink ring. Top surface at 0.2 m."""

import math

TEX = 1024


def build(k):
    top = k.wood("top", light="#c08e5c", dark="#80562f", grain=10, along="X", worn="#dcb88c", wear=0.5, rough=0.5, varnish=0.2)
    steel = k.shell("steel", "#24232b", rough=0.4, wear=0.3, under="#8a8c92")
    rubber = k.rubber("rubber")
    cyan = k.neon("cyan", "#46e8ff", strength=3.5)
    pink = k.neon("pink", "#ff3ab0", strength=4.0)
    pad = k.rubber("pad", "#0e0d14", rough=0.5)

    R = 0.6
    k.cyl("top", R, 0.04, (0, 0, 0.18), top, verts=48, bev=0.008)
    k.tube("edge", k.ring_pts(R + 0.002, 0.18, 32), 0.013, steel, closed=True)
    k.cyl("apron", R - 0.1, 0.05, (0, 0, 0.135), steel, verts=40, bev=0.005)
    k.tube("glow", k.ring_pts(R - 0.1, 0.112, 32), 0.004, cyan, closed=True)
    # Folding legs with rubber feet.
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        x, y = 0.33 * math.cos(a), 0.33 * math.sin(a)
        k.box("leg" + str(i), (0.045, 0.045, 0.11), (x, y, 0.055), steel, rotation=(0, 0, a), bev=0.006)
        k.box("hinge" + str(i), (0.07, 0.03, 0.02), (x * 0.92, y * 0.92, 0.104), steel, rotation=(0, 0, a), bev=0.004)
        k.cyl("foot" + str(i), 0.028, 0.012, (x, y, 0.006), rubber, verts=12, bev=0.003)
    # Charging pad inset off-centre.
    k.cyl("pad", 0.07, 0.004, (0.3, -0.18, 0.2005), pad, verts=24, bev=0.001)
    k.tube("pad_ring", k.ring_pts(0.06, 0.2035, 20, 0.3, -0.18), 0.0025, pink, closed=True)
