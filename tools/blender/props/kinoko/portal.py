"""The portal, dormant: an arch of gnarled, intertwined root strands grown
over with mycelium threads and clusters of bioluminescent mushrooms
(teal and violet), on a cracked stone threshold. A disc in the keystone
carries the flask (lab) and leaf (forest) symbols. The shimmering surface
and the trip are code; `lit` on the Prop dims the glow while dormant."""

import math

import fungi
import ui

TEX = 1024

W, H = 1.6, 2.5  # inner opening is about 1.2 x 2.2


def dial_image():
    u = ui.UI("portal_dial", 256, 256, bg="#0a0a10")
    u.circle(128, 128, 124, "#2a2234")
    u.circle(128, 128, 112, "#0e0c14")
    # Flask on the left.
    u.poly([(62, 84), (82, 84), (82, 112), (104, 160), (40, 160), (62, 112)], "#7fd6ff")
    u.rect(58, 76, 28, 10, "#7fd6ff")
    # Leaf on the right.
    u.poly([(194, 160)] + [(194 + 30 * math.sin(math.pi * t / 16), 160 - 84 * t / 16) for t in range(17)] + [(194 - 30 * math.sin(math.pi * t / 16), 160 - 84 * t / 16) for t in range(16, -1, -1)], "#7fff9a")
    u.rect(192, 150, 4, 30, "#7fff9a")
    u.rect(126, 60, 4, 136, "#3a3046")
    u.text("研究", 70, 206, 26, "#7fd6ff", align="CENTER", font=ui.JA)
    u.text("森", 194, 206, 28, "#7fff9a", align="CENTER", font=ui.JA)
    return u.render(glow=0.35)


def build(k):
    rng = k.rng
    root = fungi.fungus("root", "#4a3a2c", dark="#1e1610", light="#7a6650", rough=0.8, speckle=0.25)
    myc = fungi.mycelium("threads", "#e8f4ee", glow="#5af0c8", strength=0.6)
    teal = fungi.fungus("glow_teal", "#8af8e0", dark="#2ab8a0", light="#d8fff4", rough=0.5, speckle=0.0, emit="#3af0c8", emit_strength=3.0)
    violet = fungi.fungus("glow_violet", "#c8a8ff", dark="#7a4ad8", light="#efe2ff", rough=0.5, speckle=0.0, emit="#a46bff", emit_strength=3.0)
    gill = fungi.fungus("glow_gills", "#5af0c8", dark="#1a8a78", gills=0.4, speckle=0.0, emit="#3af0c8", emit_strength=1.5)
    stone = k.shell("stone", "#3a3a40", rough=0.85, wear=0.5, under="#5a5a62", metallic_under=False)
    brass = k.metal("brass", "#b8923a", rough=0.35, dirt=0.6)
    dial = k.screen_img("dial", dial_image(), strength=1.2)

    # Threshold slab.
    k.box("threshold", (W + 0.4, 0.7, 0.08), (0, 0, 0.04), stone, bev=0.02, segs=2)

    # Arch: three strands per side twisting up and meeting at the top.
    def arch_pt(t, side, strand, twist):
        # t 0 (floor) .. 1 (apex); a pointed arch.
        x0 = side * W / 2
        if t < 0.62:
            u = t / 0.62
            x, z = x0 * (1 - 0.06 * u), u * H * 0.62
        else:
            u = (t - 0.62) / 0.38
            ang = u * math.pi / 2
            x = x0 * 0.94 * math.cos(ang) ** 0.9
            z = H * 0.62 + H * 0.38 * math.sin(ang)
        ph = strand * 2 * math.pi / 3 + t * twist
        return (x + 0.08 * math.cos(ph), 0.08 * math.sin(ph), z + 0.03 * math.sin(ph))

    for side in (-1, 1):
        for s in range(3):
            pts = [arch_pt(i / 10, side, s, 7.0 * side) for i in range(11)]
            fungi.sweep(f"strand{side}_{s}", fungi.bend(pts, rng, 0.012), [0.12, 0.1, 0.09, 0.085, 0.08, 0.075, 0.07, 0.065, 0.06, 0.06, 0.06], root, sides=8, steps=2)
        # Roots splaying onto the threshold.
        for r in range(3):
            a = rng.uniform(-0.8, 0.8)
            base = (side * W / 2, 0, 0.1)
            end = (side * (W / 2 + 0.2 + rng.uniform(0, 0.1)), math.sin(a) * 0.3, 0.07)
            fungi.sweep(f"rootlet{side}_{r}", [base, ((base[0] + end[0]) / 2, end[1] / 2, 0.12), end], [0.08, 0.05, 0.012], root, sides=8)

    # Mycelium threads draped between the strands.
    for i in range(26):
        t0 = rng.uniform(0.15, 0.95)
        side = rng.choice((-1, 1))
        p0 = arch_pt(t0, side, rng.randint(0, 2), 7.0 * side)
        p1 = arch_pt(min(1.0, t0 + rng.uniform(0.04, 0.12)), side, rng.randint(0, 2), 7.0 * side)
        mid = ((p0[0] + p1[0]) / 2 - side * 0.04, -0.06, (p0[2] + p1[2]) / 2 - 0.05)
        fungi.sweep(f"thread{i}", [p0, mid, p1], [0.006, 0.004, 0.006], myc, sides=4)

    # Clusters of glowing mushrooms climbing the arch.
    for c in range(14):
        side = 1 if c % 2 else -1
        t = 0.06 + 0.9 * c / 13
        p = arch_pt(t, side, 0, 7.0 * side)
        mat = teal if (c // 2) % 2 == 0 else violet
        for m in range(rng.randint(3, 6)):
            r = rng.uniform(0.03, 0.065)
            off = (rng.uniform(-0.06, 0.06) - side * 0.06, -0.1 + rng.uniform(-0.03, 0.03), rng.uniform(-0.08, 0.08))
            base = (p[0] + off[0] * 0.4, p[1] - 0.07, p[2] + off[2])
            top = (p[0] + off[0] - side * 0.03, p[1] + off[1], p[2] + off[2] + r * 1.4)
            fungi.sweep(f"stipe{c}_{m}", [base, top], [r * 0.2, r * 0.16], mat, sides=5)
            fungi.cap(f"gl{c}_{m}", r, r * 0.6, mat, gill, top, (rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), 0), curl=0.3, segs=10, rings=3)

    # Keystone dial.
    k.cyl("dial_rim", 0.22, 0.06, (0, -0.03, H - 0.06), brass, rotation=(math.pi / 2, 0, 0), verts=32, bev=0.008)
    k.panel("dial", 0.37, 0.37, (0, -0.062, H - 0.06), mat=dial)
