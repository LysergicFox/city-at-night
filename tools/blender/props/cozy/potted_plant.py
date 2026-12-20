"""A big leafy plant in a glazed teal pot, the kind that stands by every
shop door: a rounded clump of broad leaves over a fat pot on a saucer.
About 0.95 m tall; origin at the middle of the saucer."""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402

TEX = 512


def build(k):
    """Hybrid style: inked glaze and saucer, plain leaves."""
    rng = c.rng_for(k)
    glaze = c.hard(k, "glaze", "#3fb6b0", shadow="#1d6e7a", ao=0.35, rough=0.3)
    saucer = c.hard(k, "saucer", "#d9734e", shadow="#8a3a30", ao=0.3)
    soil = c.cel(k, "soil", "#4a3428", rough=0.95)
    k.cyl("saucer", 0.24, 0.035, (0, 0, 0.0175), saucer, verts=20, radius2=0.26, bev=0.006)
    c.pot(k, "pot", glaze, 0.2, 0.15, 0.4, location=(0, 0, 0.035), rim=0.025, soil=soil, verts=20)
    # A glaze band round the belly.
    band = c.hard(k, "band", "#f4e3b5", rough=0.3, crease=0.03, hatch=0.6)
    k.tube("band", k.ring_pts(0.192, 0.3, 24), 0.012, band, resolution=1, bevel_res=1, closed=True)

    leaves = c.Palette(k, "leaf", ["#4fa85a", "#3f8a4e", "#6cc06a", "#2f7a48"], shadow="#1a4a32", ao=0.45, dist=0.2)
    stems = c.Batch(k, "stems", c.cel(k, "stem", "#3f7a3a"))
    top = Vector((0, 0, 0.42))
    for i in range(34):
        a = rng.random() * math.tau
        e = 0.35 + rng.random() * 0.9
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        L = 0.18 + rng.random() * 0.22
        end = top + d * L
        stems.limb(top + d * 0.02, end, 0.008, 0.005, segs=4)
        # Broad leaf leaning out from the stem's end, drooping at the tip.
        out = Vector((d.x, d.y, 0.25)).normalized()
        nrm = Vector((0, 0, 1)) - out * 0.3
        leaves.pick(rng).leaf(end, nrm, out + Vector((0, 0, 0.35)), 0.22 + rng.random() * 0.08, 0.11, fold=0.25, curl=0.35)
    stems.done()
    leaves.done()
