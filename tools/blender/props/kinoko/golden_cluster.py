"""A golden oyster cluster on its own, rooted at the origin and fanning out
toward -Y: what grows out of a fruiting block's cut when it flushes."""

import math

import fungi

TEX = 512


def build(k):
    rng = k.rng
    cap = fungi.fungus("gold", "#ffd419", dark="#f0b40c", light="#fff27a", rough=0.45, speckle=0.0)
    gills = fungi.fungus("gold_gills", "#fff3c4", dark="#e8cc7a", gills=0.55, gill_count=40, speckle=0.0)
    for i in range(9):
        tier = i % 3
        yaw = -math.pi / 2 + rng.uniform(-1.0, 1.0)
        r = 0.05 * rng.uniform(0.65, 1.0) * (1.0 - 0.15 * tier)
        reach = 0.01 + 0.012 * tier
        z = (tier - 1) * 0.022
        root = (math.cos(yaw) * reach, math.sin(yaw) * reach, z)
        fungi.sweep(f"stem{i}", [(0, 0, 0), root], [0.008, 0.006], gills, sides=6)
        fungi.shelf(f"cap{i}", r, r * 0.22, cap, gills, root, (0, -0.15 - rng.uniform(0, 0.2), yaw),
                    arc=rng.uniform(170, 230), ridges=0, ridge=0, wave=0.1, waves=3, droop=0.1, segs=12, rings=4)
