"""One apothecary jar's hardware and contents: a thick amber glass foot,
a heap of dried mushroom slices, and a brass lid with a finial. The glass
walls (tinted and lit per species) and the label are drawn in code around
JAR_R x JAR_H; this model is shared by every jar on the wall."""

import math

import fungi

TEX = 512

JAR_R, JAR_H = 0.075, 0.24


def build(k):
    rng = k.rng
    amber = k.glass("foot", "#5a2a0a", rough=0.08)
    brass = k.metal("brass", "#c9a24a", rough=0.25, dirt=0.4)
    dried = fungi.fungus("dried", "#b08858", dark="#6a4a2a", light="#e0c8a0", rough=0.85, speckle=0.3)

    k.lathe("foot", [(0.0, 0.0), (JAR_R * 0.92, 0.0), (JAR_R, 0.006), (JAR_R, 0.018), (0.0, 0.018)], amber, verts=32)
    # A mound of slices: lumpy discs stacked into a heap, about half full.
    fungi.blob("heap", JAR_R * 0.85, dried, (0, 0, 0.018), squash=(1, 1, 0.9), lump=0.18, subdiv=2, seed=3)
    for i in range(14):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, JAR_R * 0.7)
        z = 0.06 + rng.uniform(0, 0.05) * (1 - r / JAR_R)
        fungi.cap(f"slice{i}", rng.uniform(0.018, 0.028), 0.006, dried, None, (r * math.cos(a), r * math.sin(a), z), (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), a), curl=0.2, wave=0.12, segs=10, rings=2)
    # Lid: a shallow brass dome with a finial, sitting on the glass rim.
    lid = [(0.0, 0.0), (JAR_R + 0.006, 0.0), (JAR_R + 0.006, 0.012), (JAR_R * 0.8, 0.026), (JAR_R * 0.35, 0.034), (0.0, 0.036)]
    k.lathe("lid", lid, brass, location=(0, 0, JAR_H), verts=32)
    k.lathe("finial", [(0.0, 0.0), (0.01, 0.0), (0.016, 0.014), (0.008, 0.026), (0.0, 0.03)], brass, location=(0, 0, JAR_H + 0.034), verts=16)
