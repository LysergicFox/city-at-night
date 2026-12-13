"""A tiny golden mushroom, the hidden easter egg: a polished gold cap on a
pale stem with a faint glow, sprouting from a scrap of substrate."""

import fungi

TEX = 256


def build(k):
    gold = k.metal("gold", "#ffcc33", rough=0.15, dirt=0.1, smudge=0.05)
    glow = fungi.fungus("glow", "#fff0b0", dark="#e0c060", rough=0.4, speckle=0.0, emit="#ffd24a", emit_strength=1.5)
    crumbs = fungi.substrate("crumbs", "#7a5a3a", "#4a3220", myc=0.4)
    fungi.blob("crumbs", 0.03, crumbs, (0, 0, 0.004), squash=(1.2, 1.0, 0.3), lump=0.2, subdiv=2, seed=2)
    fungi.sweep("stem", [(0, 0, 0.005), (0.004, 0, 0.03), (0.0, 0.0, 0.055)], [0.007, 0.006, 0.006], glow, sides=10)
    fungi.cap("cap", 0.026, 0.018, gold, glow, (0.0, 0.0, 0.052), (0.15, 0, 0), curl=0.3, segs=24, rings=6)
