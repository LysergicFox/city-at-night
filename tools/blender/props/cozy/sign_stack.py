"""A tower of small lit signs on a building's face, one per tenant floor:
喫茶 (café), 湯 (bathhouse), ラーメン, BAR 夜 and カラオケ, each a shallow
glowing box in its own colour, bolted to a pair of rails standing off the
wall. All five faces share one sharp text image. 2.7 m tall; origin on
the wall at the bottom of the rails; the wall is behind (+Y)."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _cozy as c  # noqa: E402
import ui  # noqa: E402

TEX = 512

# Text, face colour, text colour, box colour (top to bottom).
SIGNS = [
    ("喫茶", "#fff1dc", "#d8304a", "#f4ecdc"),
    ("湯", "#3a7ad8", "#ffffff", "#2e5aa8"),
    ("ラーメン", "#ff8a3a", "#fff8ea", "#e0602a"),
    ("BAR 夜", "#2a1a4a", "#5af0ff", "#3a2a6a"),
    ("カラオケ", "#ff4aa8", "#ffffff", "#d02a88"),
]
CW, CH = 384, 192


def sign_image():
    u = ui.UI("cozy_signs", CW, CH * len(SIGNS), bg="#000000")
    for i, (text, face, ink, _) in enumerate(SIGNS):
        y0 = i * CH
        u.rect(0, y0, CW, CH, face)
        u.frame(10, y0 + 10, CW - 20, CH - 20, 6, ink)
        # Blender's text size is about 3x the glyph height; four offset
        # copies thicken the strokes so the signs read from the street.
        size = 330 if len(text) == 1 else 270 if len(text) == 2 else 190
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (0, 0)):
            u.text(text, CW / 2 + dx, y0 + CH / 2 + dy, size, ink, align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    steel = c.cel(k, "steel", "#3c4250", rough=0.5, metal=0.2)
    faces = k.screen_img("faces", sign_image(), strength=0.9)
    n = len(SIGNS)
    w, h, d = 0.86, 0.4, 0.14
    gap = 0.52
    # Rails on stand-off arms.
    top = 0.25 + gap * n
    for x in (-0.3, 0.3):
        k.box(f"rail{x}", (0.04, 0.04, top), (x, -0.12, top / 2), steel, bev=0.006, segs=1)
        for z in (0.15, top / 2, top - 0.1):
            k.box(f"arm{x}{z:.2f}", (0.03, 0.12, 0.03), (x, -0.06, z), steel, bev=0.004, segs=1)
    for i, (_, face, _, box) in enumerate(SIGNS):
        z = top - 0.3 - i * gap
        body = c.hard(k, f"box{i}", box, shadow="#22242c", ao=0.25, rough=0.4)
        k.box(f"box{i}", (w, d, h), (0, -0.14 - d / 2, z), body, bev=0.02)
        v1 = 1 - i / n
        v0 = 1 - (i + 1) / n
        c.atlas_panel(k, f"face{i}", w - 0.05, h - 0.05, (0.0, v0 + 0.002, 1.0, v1 - 0.002), location=(0, -0.14 - d - 0.002, z), mat=faces)
