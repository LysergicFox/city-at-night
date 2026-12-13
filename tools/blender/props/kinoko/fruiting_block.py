"""A colonised fruiting block on the rack, before it fruits: white block in
its bag, an X cut in the front where pins are just showing. In code a
cluster (golden_cluster) grows out of the cut when it flushes."""

import fungi
import ui

TEX = 512


def tag_image():
    u = ui.UI("block_tag", 160, 80, bg="#f1ead6")
    u.text("GOLDEN OY.", 80, 26, 20, "#2a2018", align="CENTER", font=ui.MONO)
    u.text("day 18", 80, 56, 20, "#8a5a2a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    rng = k.rng
    block = fungi.mycelium("block", "#f0ebdd")
    bag = k.plastic("bag", "#d8dcd6", rough=0.28, dirt=0.25, scuff=0.4)
    pins = fungi.fungus("pins", "#f2d24a", dark="#c8a020", light="#fff2a8", rough=0.6, speckle=0.0)
    tag = k.decal("tag", tag_image())
    cut = k.rubber("cut", "#a89a7a", rough=0.9)

    w, d, h = 0.2, 0.14, 0.26
    k.box("block", (w, d, h), (0, 0, h / 2), block, bev=0.03, segs=3)
    k.taper_box("bag_top", (w + 0.004, 0.045), (w * 0.7, 0.02), 0.07, (0, 0.035, h + 0.02), bag, bev=0.008)
    # The X cut, and a few yellow pins poking out of it.
    for a in (0.7, -0.7):
        k.box(f"cut{a}", (0.07, 0.004, 0.006), (0, -d / 2 - 0.001, 0.15), cut, rotation=(0, a, 0), bev=0)
    for i in range(7):
        x, z = rng.uniform(-0.02, 0.02), 0.15 + rng.uniform(-0.02, 0.02)
        fungi.sweep(f"pin{i}", [(x, -d / 2, z), (x * 1.4, -d / 2 - 0.012, z + 0.004)], [0.004, 0.006], pins, sides=6)
    k.panel("tag", 0.08, 0.04, (0.05, -d / 2 - 0.002, 0.05), mat=tag)
