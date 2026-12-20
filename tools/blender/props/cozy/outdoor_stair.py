"""The outdoor stair of a small apartment block: one straight steel flight
up the face of the building to a landing with a door lamp, painted mint
with cream treads, a rail on the open side and pots on a few steps.
Climbs along +X against the wall (+Y) to a landing 3.0 m up.
Origin at the foot of the flight, at the wall line; 4.4 m long overall."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 1024
RISE = 3.0
RUN = 3.3
W = 0.85
STEPS = 16


def build(k):
    rng = c.rng_for(k)
    steel = c.hard(k, "steel", "#6fc8b8", shadow="#2f7a7a", ao=0.3, rough=0.45)
    tread = c.hard(k, "tread", "#fff0dc", shadow="#b8a090", ao=0.3, rough=0.6)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    terracotta = c.hard(k, "terracotta", "#e07a52", shadow="#9a3e34", ao=0.35)
    greens = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#7cc46a"], shadow="#1a4a32", ao=0.4)

    y_in, y_out = -0.05, -0.05 - W
    x0 = -RUN / 2 - 0.55
    # Stringers along both sides of the flight.
    for y in (y_in - 0.02, y_out + 0.02):
        k.poly_tube(f"stringer{y:.2f}", [(x0, y, 0.0), (x0 + RUN, y, RISE - 0.05)], 0.03, steel, bevel_res=1)
    treads = c.Batch(k, "treads", tread)
    for i in range(STEPS):
        t = (i + 1) / (STEPS + 1)
        treads.box((x0 + RUN * t, (y_in + y_out) / 2, RISE * t - 0.03), (RUN / (STEPS + 1) + 0.02, W - 0.04, 0.03))
    treads.done()

    # Landing on two posts.
    lx0, lx1 = x0 + RUN, x0 + RUN + 1.1
    k.box_minmax("landing", (lx0, y_out, RISE - 0.08), (lx1, y_in + 0.05, RISE), tread, bev=0.01)
    k.box_minmax("landing_edge", (lx0, y_out - 0.01, RISE - 0.14), (lx1 + 0.01, y_out + 0.03, RISE - 0.06), steel, bev=0.006)
    for x in (lx0 + 0.05, lx1 - 0.05):
        k.box(f"post{x:.2f}", (0.07, 0.07, RISE - 0.1), (x, y_out + 0.04, (RISE - 0.1) / 2), steel, bev=0.008)
    k.box("foot_post", (0.07, 0.07, 0.9), (x0 + RUN * 0.45, y_out + 0.04, 0.45), steel, bev=0.008)

    # Handrail with balusters up the open side, round the landing.
    rail = c.Batch(k, "rail", steel)
    H = 0.9
    rail.limb((x0 + 0.15, y_out + 0.02, H * 0.9), (x0 + RUN, y_out + 0.02, RISE + H), 0.022, 0.022, segs=6)
    for i in range(10):
        t = (i + 0.5) / 10
        x = x0 + 0.15 + (RUN - 0.15) * t
        zb = RISE * (x - x0) / RUN
        rail.box((x, y_out + 0.02, zb + H / 2), (0.022, 0.022, H))
    rail.limb((lx0, y_out + 0.02, RISE + H), (lx1, y_out + 0.02, RISE + H), 0.022, 0.022, segs=6)
    rail.limb((lx1, y_out + 0.02, RISE + H), (lx1, y_in, RISE + H), 0.022, 0.022, segs=6)
    for i in range(5):
        rail.box((lx0 + 0.15 + i * 0.2, y_out + 0.02, RISE + H / 2), (0.022, 0.022, H))
    for i in range(4):
        rail.box((lx1 - 0.02, y_out + 0.15 + i * 0.2, RISE + H / 2), (0.022, 0.022, H))
    rail.done()

    # Door lamp over the landing, and pots climbing the steps.
    lamp = c.glow(k, "lamp", "#ffcf8a", strength=3.0)
    k.box("lamp_back", (0.16, 0.05, 0.2), (lx0 + 0.55, -0.025, RISE + 1.95), steel, bev=0.01)
    k.cyl("lamp", 0.065, 0.08, (lx0 + 0.55, -0.08, RISE + 1.95), lamp, rotation=(math.pi / 2, 0, 0), verts=14, bev=0.01)
    for j, i in enumerate((2, 5, 9, 13)):
        t = (i + 1) / (STEPS + 1)
        x, z = x0 + RUN * t, RISE * t
        r = 0.09 if j % 2 else 0.07
        c.pot(k, f"pot{i}", terracotta, r, r * 0.8, r * 1.6, location=(x, y_in - 0.15, z), soil=soil)
        c.bush(greens, rng, (x, y_in - 0.15, z + r * 2.3), r * 0.9, 5, r=(r * 0.5, r * 0.7))
    c.pot(k, "pot_landing", terracotta, 0.14, 0.11, 0.26, location=(lx1 - 0.2, y_in - 0.2, RISE), soil=soil)
    c.bush(greens, rng, (lx1 - 0.2, y_in - 0.2, RISE + 0.42), 0.13, 9, r=(0.07, 0.1))
    greens.done()
