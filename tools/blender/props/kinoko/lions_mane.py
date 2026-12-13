"""Lion's mane fruiting from a grow bag: a fully colonised white block in a
folded clear-ish bag with a filter patch and a hand-written tag, the
shaggy spined fruit tumbling out of a cut in the front."""

import math

import fungi
import ui

TEX = 1024


def tag_image():
    u = ui.UI("lm_tag", 192, 96, bg="#f1ead6")
    u.text("ヤマブシタケ", 96, 30, 24, "#2a2018", align="CENTER", font=ui.JA)
    u.text("H.E. #3  11/28", 96, 66, 20, "#5a4a3a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    rng = k.rng
    block = fungi.mycelium("block", "#f2eee2")
    bag = k.plastic("bag", "#d8dcd6", rough=0.28, dirt=0.25, scuff=0.4)
    patch = k.flat("filter", "#e9e4d8", rough=0.9)
    flesh = fungi.fungus("mane", "#f3ead2", dark="#d9c79e", light="#fffaf0", rough=0.75, speckle=0.05)
    tag = k.decal("tag", tag_image())

    # The block: a squared-off loaf of colonised sawdust, in a clear bag
    # (only its gathered, folded top shows) with a filter patch.
    w, d, h = 0.2, 0.14, 0.26
    k.box("block", (w, d, h), (0, 0, h / 2), block, bev=0.03, segs=3)
    k.box("bag_band", (w + 0.006, d + 0.006, 0.03), (0, 0, h - 0.012), bag, bev=0.012, segs=2)
    # Gathered top: a crumpled wedge folded back, with the filter patch on it.
    top = k.taper_box("bag_top", (w + 0.004, 0.045), (w * 0.7, 0.02), 0.07, (0, 0.035, h + 0.02), bag, bev=0.008)
    fungi.lumpy(top, 0.03, 9.0, seed=4.0)
    k.box("filter", (0.05, 0.004, 0.025), (0, -0.0005, h + 0.025), patch, rotation=(0, 0, 0), bev=0.002, segs=1)
    k.panel("tag", 0.09, 0.045, (0.045, -d / 2 - 0.002, 0.05), mat=tag)

    # The fruit: a ball of cascading spines tumbling out of the cut.
    c = (0.0, -d / 2 - 0.045, 0.17)
    fungi.blob("mane_body", 0.07, flesh, c, squash=(1.2, 0.9, 0.75), lump=0.08, seed=2.0, subdiv=2)
    fungi.spines("mane_spines", c, 0.075, flesh, rng, count=360, length=(0.55, 1.1), width=0.055, squash=(1.2, 0.9, 0.75))
    # A smaller pup lower down.
    c2 = (0.065, -d / 2 - 0.02, 0.07)
    fungi.blob("pup_body", 0.03, flesh, c2, squash=(1, 0.8, 0.7), lump=0.1, seed=5.0)
    fungi.spines("pup_spines", c2, 0.032, flesh, rng, count=80, length=(0.5, 0.9), width=0.07, squash=(1, 0.8, 0.7))
