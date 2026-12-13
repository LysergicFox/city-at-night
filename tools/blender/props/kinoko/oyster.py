"""Oyster mushrooms bursting from the holes of a straw-filled grow bucket:
a big pink cluster on the front and a smaller blue-grey one on the side,
fans stacked up from a shared base, gills running down the stems."""

import math

import fungi

TEX = 1024


def cluster(k, name, base, facing, n, size, cap, gills, rng, lift=0.5):
    """Fans radiating out of one hole, in tiers, all facing `facing` (radians)."""
    bx, by, bz = base
    for i in range(n):
        tier = i % 4
        yaw = facing + rng.uniform(-0.9, 0.9)
        r = size * rng.uniform(0.6, 1.0) * (1.0 - 0.15 * tier)
        reach = 0.012 + 0.01 * tier
        z = bz + (tier - 1.5) * size * 0.4 + rng.uniform(-0.01, 0.01)
        root = (bx + math.cos(yaw) * reach, by + math.sin(yaw) * reach, z)
        fungi.sweep(f"{name}_stem{i}", [base, root], [size * 0.16, size * 0.12], gills, sides=6)
        fungi.shelf(f"{name}{i}", r, r * 0.22, cap, gills, root, (0, -lift * 0.6 - rng.uniform(0, 0.15), yaw),
                    arc=rng.uniform(140, 190), ridges=0, ridge=0, wave=0.05, waves=2, droop=0.12, segs=12, rings=4)


def build(k):
    rng = k.rng
    bucket = k.plastic("bucket", "#1f6f78", rough=0.45, dirt=0.5, scuff=0.45)
    straw = fungi.substrate("straw", "#c9a85a", "#8a6a2a", myc=0.3)
    pink = fungi.fungus("pink", "#f27aa6", dark="#c4507c", light="#ffc0d6", rough=0.5, speckle=0.0)
    pink_g = fungi.fungus("pink_gills", "#ffb3cc", dark="#e07aa0", light="#ffd6e4", gills=0.6, gill_count=44, speckle=0.0)
    blue = fungi.fungus("blue", "#5a6a7e", dark="#2e3a4a", light="#9aa8b8", rough=0.5, speckle=0.0)
    blue_g = fungi.fungus("blue_gills", "#e8e4dc", dark="#a8a49a", gills=0.55, gill_count=44, speckle=0.0)
    handle = k.metal("handle", "#9aa0a6", rough=0.35)

    # Bucket, slightly tapered, with a rim and wire handle; straw at the top.
    prof = [(0.0, 0.0), (0.12, 0.0), (0.122, 0.006), (0.145, 0.3), (0.152, 0.305), (0.152, 0.318), (0.14, 0.318), (0.138, 0.3)]
    k.lathe("bucket", prof, bucket, verts=40)
    k.cyl("straw", 0.138, 0.02, (0, 0, 0.29), straw, verts=40, bev=0.006)
    fungi.lumpy(fungi.blob("straw_heap", 0.12, straw, (0, 0, 0.29), squash=(1.1, 1.1, 0.25), lump=0.15, seed=3), 0.04, 12)
    k.tube("handle", [(-0.152, 0, 0.29), (-0.11, 0, 0.42), (0, 0, 0.46), (0.11, 0, 0.42), (0.152, 0, 0.29)], 0.003, handle)
    # Drilled holes (dark rings) where the fruit comes out.
    holes = [(-0.5 * math.pi, 0.17), (-0.15 * math.pi, 0.08), (0.05 * math.pi, 0.24), (-0.85 * math.pi, 0.1), (0.6 * math.pi, 0.2)]
    dark = k.rubber("hole", "#0e0c0a")
    for i, (a, z) in enumerate(holes):
        r = 0.137 + 0.022 * z / 0.3
        k.cyl(f"hole{i}", 0.016, 0.004, (math.cos(a) * r, math.sin(a) * r, z), dark, rotation=(0, math.pi / 2, a), verts=12, bev=0)

    # Pink: a big cluster on the front, a small one higher up.
    a, z = holes[0]
    cluster(k, "pk", (0, -0.15, z), a, 11, 0.11, pink, pink_g, rng)
    a, z = holes[2]
    cluster(k, "pk2", (math.cos(a) * 0.155, math.sin(a) * 0.155, z), a, 5, 0.07, pink, pink_g, rng)
    # Blue-grey on the left side.
    a, z = holes[3]
    cluster(k, "bl", (math.cos(a) * 0.145, math.sin(a) * 0.145, z), a, 7, 0.085, blue, blue_g, rng)
