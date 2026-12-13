"""A giant puffball on a slate plate: a big, soft, slightly cracked white
ball, the size of a melon. Poke it and it puffs spores (in code)."""

import fungi

TEX = 512


def build(k):
    skin = fungi.fungus("skin", "#f4f0e4", dark="#d4c8ac", light="#fffdf6", rough=0.85, speckle=0.2)
    slate = k.shell("slate", "#2a2a30", rough=0.7, wear=0.3, under="#4a4a52", metallic_under=False)
    k.cyl("plate", 0.17, 0.016, (0, 0, 0.008), slate, verts=32, bev=0.004)
    ball = fungi.blob("ball", 0.12, skin, (0, 0, 0.118), squash=(1.08, 1.0, 0.92), lump=0.06, subdiv=3, seed=7)
    fungi.blob("base", 0.06, skin, (0, 0, 0.03), squash=(1.2, 1.2, 0.4), lump=0.1, subdiv=2, seed=1)
