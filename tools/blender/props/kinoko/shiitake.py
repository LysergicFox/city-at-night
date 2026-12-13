"""Shiitake on an upright oak log: wax-sealed plug holes, and caps of
different sizes pushing out of the bark: brown domes with pale cracks,
cream gills, curled-under rims."""

import math

import fungi

TEX = 1024


def build(k):
    rng = k.rng
    bark = k.wood("bark", light="#6a5a48", dark="#2a2018", grain=50, along="Z", worn="#7a6a58", wear=0.35, rough=0.92)
    endgrain = k.wood("endgrain", light="#c8a070", dark="#8a6238", grain=10, along="X", worn="#d8b080", wear=0.2, rough=0.8)
    wax = k.flat("wax", "#e0b030", rough=0.35)
    cap = fungi.fungus("cap", "#6e3c1e", dark="#3e1e0c", light="#f0e2c8", rough=0.6, speckle=0.6)
    gills = fungi.fungus("gills", "#efe4cc", dark="#c8b48e", gills=0.5, gill_count=60, speckle=0.0)
    stem = fungi.fungus("stem", "#e8dcc4", dark="#b8a280", rough=0.7, speckle=0.1)

    R, H = 0.085, 0.46
    k.cyl("log", R, H, (0, 0, H / 2), bark, verts=28, bev=0, cap=False)
    k.cyl("top", R * 0.97, 0.008, (0, 0, H), endgrain, verts=28, bev=0.003)
    # Wax plugs in a diamond pattern.
    for i in range(10):
        a = -math.pi / 2 + (i % 5 - 2) * 0.55 + (0.27 if i >= 5 else 0)
        z = 0.06 + 0.06 * (i % 5) + (0.06 if i >= 5 else 0)
        k.cyl(f"plug{i}", 0.008, 0.006, (math.cos(a) * R, math.sin(a) * R, z), wax, rotation=(0, math.pi / 2, a), verts=10, bev=0.002)

    # Caps out of the bark, angled up and out.
    spots = [(-math.pi / 2 - 0.25, 0.3, 0.068), (-math.pi / 2 + 0.7, 0.16, 0.058), (-math.pi / 2 - 1.0, 0.12, 0.045), (-math.pi / 2 + 0.35, 0.41, 0.04), (math.pi / 2 - 0.3, 0.24, 0.06)]
    for i, (a, z, r) in enumerate(spots):
        o = (math.cos(a) * R, math.sin(a) * R, z)
        out = (math.cos(a), math.sin(a))
        tip = (o[0] + out[0] * r * 0.7, o[1] + out[1] * r * 0.7, z + r * 0.3)
        fungi.sweep(f"stem{i}", [o, tip], [r * 0.25, r * 0.22], stem, sides=8)
        c = fungi.cap(f"cap{i}", r, r * 0.38, cap, gills, tip, (0, 0, 0), curl=0.35, wave=0.03, segs=20, rings=5)
        # Tilt the cap outward a little.
        c.rotation_euler = (-out[1] * 0.45, out[0] * 0.45, 0)
        fungi.lumpy(c, 0.03, 5.0, seed=i)
