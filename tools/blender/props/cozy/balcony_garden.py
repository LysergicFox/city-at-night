"""A lived-in apartment balcony, 2.2 m wide and 0.9 m deep: a cream-railed
slab crowded with pots, a flower box on the rail, a hanging basket, a
bamboo blind half rolled down, a stool, and laundry on the pole (a shirt,
a towel and socks on a round peg hanger). Wall at +Y; origin at the slab's
top surface at the wall line, like the kit balcony."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 1024
W, D = 2.2, 0.9


def shirt(k, name, mat, x, y, z, w=0.42, h=0.5):
    """A T-shirt hanging flat, collar at (x, y, z)."""
    pts = [(-w / 2, 0), (-w / 2 - 0.13, -0.05), (-w / 2 - 0.08, -0.17), (-w / 2 + 0.02, -0.14), (-w / 2 + 0.02, -h), (w / 2 - 0.02, -h),
           (w / 2 - 0.02, -0.14), (w / 2 + 0.08, -0.17), (w / 2 + 0.13, -0.05), (w / 2, 0), (0.07, 0.0), (0, -0.04), (-0.07, 0.0)]
    prof = [(px, pz) for px, pz in pts]
    # Extrude the outline 2 cm thick along Y.
    import bmesh

    bm = bmesh.new()
    front = [bm.verts.new((x + px, y - 0.01, z + pz)) for px, pz in prof]
    back = [bm.verts.new((x + px, y + 0.01, z + pz)) for px, pz in prof]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(prof)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return k._mesh_obj(name, bm, mat)


def build(k):
    rng = c.rng_for(k)
    slab = c.hard(k, "slab", "#bcb6aa", shadow="#6a6660", ao=0.35, rough=0.85)
    edge = c.hard(k, "edge", "#6fc8b8", shadow="#2f7a7a", ao=0.2, rough=0.5)
    rail = c.hard(k, "rail", "#fff0dc", shadow="#a89a88", ao=0.25, rough=0.45)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    terracotta = c.hard(k, "terracotta", "#e07a52", shadow="#9a3e34", ao=0.35)
    blue = c.hard(k, "blue", "#5a7fd6", shadow="#2e3f8a", ao=0.3, rough=0.3)
    bamboo = c.cel(k, "bamboo", "#e0b86a", shadow="#9a7040", ao=0.3)
    wood = c.hard(k, "stool", "#b37a52", shadow="#6a3e30", ao=0.3)
    greens = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#7cc46a", "#2f7a48"], shadow="#1a4a32", ao=0.4, dist=0.15)

    # Slab with a mint edge band.
    k.box_minmax("slab", (-W / 2, -D, -0.15), (W / 2, 0, 0), slab, bev=0.01)
    k.box_minmax("edge", (-W / 2 - 0.01, -D - 0.012, -0.15), (W / 2 + 0.01, -D + 0.02, -0.03), edge, bev=0.008)

    # Railing: top rail, bottom rail, posts and slim bars.
    bars = c.Batch(k, "bars", rail)
    for y, xs in ((-D + 0.03, None),):
        bars.box((0, y, 0.98), (W, 0.05, 0.04))
        bars.box((0, y, 0.08), (W, 0.03, 0.03))
        for i in range(27):
            x = -W / 2 + 0.04 + i * (W - 0.08) / 26
            bars.box((x, y, 0.53), (0.018, 0.018, 0.9))
    for s in (-1, 1):
        bars.box((s * (W / 2 - 0.02), -D / 2, 0.98), (0.04, D, 0.04))
        for j in range(8):
            bars.box((s * (W / 2 - 0.02), -D + 0.12 + j * 0.1, 0.53), (0.018, 0.018, 0.9))
    bars.done()

    # Flower box hooked over the rail (front, right half).
    pink = c.hard(k, "box_paint", "#e86a7a", shadow="#9a3050", ao=0.3, rough=0.4)
    k.box("fbox", (0.8, 0.16, 0.14), (0.5, -D - 0.06, 0.88), pink, bev=0.01)
    for i in range(10):
        greens.pick(rng).ico((0.14 + i * 0.08, -D - 0.06 + (rng.random() - 0.5) * 0.06, 0.98 + rng.random() * 0.03), 0.055, subdiv=1, scale=(1, 1, 0.7))
    for i in range(4):
        c.strand(None, rng, (0.2 + i * 0.2, -D - 0.14, 0.92), 0.25 + rng.random() * 0.3, sway=0.03, step=0.05, size=(0.04, 0.06), out=(0, -1, 0), wall=0.0, palette=greens)
    flowers = c.Palette(k, "flower", ["#ff6aa8", "#ffd35a", "#ffffff"], ao=0)
    for _ in range(12):
        flowers.pick(rng).ico((0.14 + rng.random() * 0.72, -D - 0.08 + (rng.random() - 0.5) * 0.06, 1.04 + rng.random() * 0.04), 0.022, subdiv=0)

    # Pots on the floor along the rail, and a big leafy one in the corner.
    for i, (x, r, h, m) in enumerate(((-0.95, 0.13, 0.24, terracotta), (-0.7, 0.1, 0.18, blue), (0.95, 0.15, 0.3, terracotta))):
        c.pot(k, f"pot{i}", m, r, r * 0.78, h, location=(x, -D + 0.22, 0), soil=soil)
        c.bush(greens, rng, (x, -D + 0.22, h + r * 0.9), r * 0.9, 8 if r > 0.12 else 5, r=(r * 0.45, r * 0.65))
    # Hanging basket from the slab above (at the left end, under the pole).
    k.poly_tube("chain", [(-0.85, -0.5, 1.98), (-0.85, -0.5, 1.55)], 0.004, rail, bevel_res=1)
    k.cyl("basket", 0.13, 0.12, (-0.85, -0.5, 1.5), bamboo, verts=14, radius2=0.15, bev=0.01)
    c.bush(greens, rng, (-0.85, -0.5, 1.6), 0.1, 6, r=(0.06, 0.08))
    for i in range(5):
        a = i / 5 * math.tau
        c.strand(None, rng, (-0.85 + math.cos(a) * 0.13, -0.5 + math.sin(a) * 0.13, 1.5), 0.3 + rng.random() * 0.25, sway=0.03, step=0.05, size=(0.04, 0.06), out=(math.cos(a), math.sin(a), 0), wall=0.0, palette=greens)

    # Bamboo blind (sudare), rolled half down at the right, against the wall.
    k.cyl("roll", 0.035, 0.9, (0.62, -0.06, 1.95), bamboo, rotation=(0, math.pi / 2, 0), verts=10, bev=0.004)
    sl = c.Batch(k, "slats", bamboo)
    for i in range(22):
        sl.box((0.62, -0.06, 1.92 - i * 0.035), (0.88, 0.012, 0.022))
    sl.done()
    k.box("cord", (0.008, 0.01, 0.85), (0.3, -0.08, 1.5), c.cel(k, "cord", "#c0302a"), bev=0)

    # Stool with a watering can on it.
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(f"leg{sx}{sy}", (0.03, 0.03, 0.4), (0.2 + sx * 0.12, -0.35 + sy * 0.1, 0.2), wood, bev=0.004)
    k.box("seat", (0.32, 0.28, 0.03), (0.2, -0.35, 0.41), wood, bev=0.008)
    can = c.hard(k, "can", "#ffb03a", shadow="#b8602a", ao=0.25, rough=0.35)
    k.cyl("can", 0.06, 0.12, (0.2, -0.35, 0.49), can, verts=14, bev=0.006)
    k.poly_tube("spout", [(0.14, -0.35, 0.47), (0.06, -0.35, 0.57)], 0.01, can, bevel_res=1)

    # Laundry: a pole on hooks, a shirt, a towel and a peg hanger of socks.
    k.cyl("pole", 0.016, W - 0.2, (0, -D + 0.28, 1.68), rail, rotation=(0, math.pi / 2, 0), verts=8, bev=0.002)
    for s in (-1, 1):
        k.box(f"hook{s}", (0.02, 0.02, 0.32), (s * (W / 2 - 0.1), -D + 0.28, 1.84), rail, bev=0.002, segs=1)
    shirt(k, "shirt", c.cel(k, "shirt", "#7ac8ff", shadow="#3a6ab0", ao=0.2), -0.25, -D + 0.28, 1.66)
    k.box("towel", (0.34, 0.02, 0.5), (0.25, -D + 0.28, 1.42), c.cel(k, "towel", "#ffb0c8", shadow="#c06080", ao=0.2), bev=0.008)
    k.box("towel_stripe", (0.345, 0.025, 0.05), (0.25, -D + 0.28, 1.3), c.cel(k, "towel_stripe", "#ffffff"), bev=0)
    hanger = c.cel(k, "hanger", "#9ad87a", rough=0.4)
    k.tube("hanger_ring", k.ring_pts(0.16, 1.5, 20, cx=0.68, cy=-D + 0.28), 0.008, hanger, resolution=1, bevel_res=1, closed=True)
    k.poly_tube("hanger_hook", [(0.68, -D + 0.28, 1.5), (0.68, -D + 0.28, 1.68)], 0.005, hanger, bevel_res=1)
    sock = c.Palette(k, "sock", ["#ffffff", "#ffd35a", "#ff8ab8"], ao=0)
    for i in range(5):
        a = i / 5 * math.tau
        x, y = 0.68 + math.cos(a) * 0.16, -D + 0.28 + math.sin(a) * 0.16
        b = sock.pick(rng)
        b.box((x, y, 1.38), (0.06, 0.02, 0.2))
        b.box((x + 0.025, y, 1.29), (0.1, 0.022, 0.05))

    # A warm wall light beside the window.
    k.cyl("lamp", 0.07, 0.06, (-0.6, -0.03, 1.85), c.glow(k, "lamp", "#ffcf8a", strength=3.0), rotation=(math.pi / 2, 0, 0), verts=16, bev=0.01)

    greens.done()
    flowers.done()
    sock.done()
