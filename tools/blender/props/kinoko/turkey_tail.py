"""Turkey tail on a fallen hardwood branch: overlapping rosettes of thin,
velvety, banded fans (plum, violet, cream, brown) with white pores below."""

import math

import fungi

TEX = 1024


def build(k):
    rng = k.rng
    bark = k.wood("bark", light="#5a4a3a", dark="#231a12", grain=60, along="X", worn="#6a5a48", wear=0.3, rough=0.9)
    endgrain = k.wood("endgrain", light="#c8a878", dark="#8a6a44", grain=8, along="Z", worn="#d8b888", wear=0.2, rough=0.8)
    moss = fungi.fungus("moss", "#4a6a2a", dark="#2a3a14", light="#7a9a3a", rough=0.95, speckle=0.3)
    zones = fungi.fungus("zones", "#6a5a8a", rough=0.85, speckle=0.0, bands=1.0, band_count=1,
                         band_colors=["#1e1622", "#4a2e5a", "#2a2230", "#7a62c0", "#3a2e3a", "#9a8ab8", "#5a4636", "#e6ddd0"])
    pores = fungi.fungus("pores", "#f2ece0", dark="#cfc4b0", rough=0.9, speckle=0.05)

    L, R = 0.5, 0.075
    k.cyl("log", R, L, (0, 0, R), bark, rotation=(0, math.pi / 2, 0), verts=24, bev=0, cap=False)
    for sx in (-1, 1):
        k.cyl(f"end{sx}", R * 0.97, 0.006, (sx * L / 2, 0, R), endgrain, rotation=(0, math.pi / 2, 0), verts=24, bev=0.002)
    fungi.blob("moss", 0.05, moss, (0.16, 0.02, R * 1.9), squash=(1.6, 1.0, 0.25), lump=0.2, seed=1)

    # Rosettes along the front and top: tiers of fans fanning out from the bark.
    for c in range(4):
        x = -0.17 + c * 0.11 + rng.uniform(-0.02, 0.02)
        ang = rng.uniform(-0.6, 0.3)  # around the log, 0 = straight at the camera
        for t in range(rng.randint(3, 5)):
            a = ang + t * 0.22
            p = (x + rng.uniform(-0.02, 0.02), -math.cos(a) * R * 0.98, R + math.sin(a) * R * 0.98)
            size = rng.uniform(0.05, 0.075)
            yaw = -math.pi / 2 + rng.uniform(-0.5, 0.5)
            fungi.shelf(f"tt{c}_{t}", size, 0.004, zones, pores, p, (0, -0.15 - a * 0.6, yaw), arc=rng.uniform(170, 230), ridges=0, ridge=0, wave=0.14, waves=rng.randint(3, 6), droop=0.18, segs=18, rings=8)
