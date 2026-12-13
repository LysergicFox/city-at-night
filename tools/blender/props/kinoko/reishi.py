"""Reishi on a sawdust block: lacquered red antlers reaching up (grown in
high CO2) ending in little fans with pale growing edges, and one classic
kidney-shaped fan out of the side (fresh air)."""

import math

import fungi

TEX = 1024


def build(k):
    rng = k.rng
    block = fungi.substrate("sawdust", "#7a5a3a", "#4a3220", myc=0.35)
    bag = k.plastic("bag", "#d4d6d0", rough=0.3, dirt=0.35, scuff=0.4)
    # Growth zones from the dark base to the pale, still-growing rim.
    lac = fungi.fungus("lacquer", "#9a2a18", dark="#4a120a", light="#c8401e", rough=0.22, wet=0.05, speckle=0.0,
                       bands=1.0, band_count=1, band_colors=["#5a160c", "#8e2614", "#b8421c", "#e08a2a", "#f2e4c4"])
    knob = fungi.fungus("knob", "#e89a3a", dark="#c8401e", light="#f6e8c8", rough=0.4, speckle=0.0)
    pores = fungi.fungus("pores", "#e8d8b4", dark="#b89a6a", rough=0.8, speckle=0.1)

    w, d, h = 0.18, 0.13, 0.22
    k.box("block", (w, d, h), (0, 0, h / 2), block, bev=0.025, segs=3)
    k.box("bag_band", (w + 0.006, d + 0.006, 0.025), (0, 0, h - 0.01), bag, bev=0.01, segs=2)

    # Antlers from the top: swept branches, each tip flaring into a fan.
    tips = []
    for i, (x, y, lean) in enumerate(((-0.04, 0.0, -0.4), (0.03, -0.02, 0.3), (0.0, 0.03, 0.05))):
        base = (x, y, h)
        top = (x + lean * 0.12, y + rng.uniform(-0.03, 0.03), h + 0.16 + rng.uniform(0, 0.06))
        mid = ((base[0] + top[0]) / 2 + rng.uniform(-0.02, 0.02), (base[1] + top[1]) / 2, (base[2] + top[2]) / 2)
        fungi.sweep(f"antler{i}", fungi.bend([base, mid, top], rng, 0.015), [0.016, 0.013, 0.011], lac, sides=9)
        tips.append((top, lean))
        if i < 2:  # a side branch
            side = (mid[0] - lean * 0.08 + 0.03, mid[1] - 0.02, mid[2] + 0.07)
            fungi.sweep(f"branch{i}", [mid, side], [0.011, 0.009], lac, sides=8)
            tips.append((side, -lean))
    for i, (p, lean) in enumerate(tips):
        # Pale, still-growing knobs at the tips.
        fungi.blob(f"tip{i}", 0.016, knob, p, squash=(1.1, 1.0, 1.0), lump=0.15, subdiv=2, seed=i)

    # A classic fan from the front face, on a short stalk.
    root = (0.02, -d / 2, 0.11)
    fungi.sweep("stalk", [root, (0.02, -d / 2 - 0.03, 0.12)], [0.014, 0.012], lac, sides=8)
    fungi.shelf("fan", 0.11, 0.018, lac, pores, (0.02, -d / 2 - 0.03, 0.12), (0, -0.08, -math.pi / 2), arc=210, ridges=4, ridge=0.35, wave=0.05, waves=3, droop=0.06)
