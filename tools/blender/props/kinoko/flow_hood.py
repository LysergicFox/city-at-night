"""Station 1, culture work: a laminar flow hood on a steel bench (filter
grille, LED bar, fan housing), stacks of agar plates (some clean, some
with white mycelium spreading), a spirit lamp and scalpel, a rack of grain
spawn jars (glass in code at JARS), and a pressure cooker."""

import math

import fungi
import ui

TEX = 1024

W, D, H = 1.4, 0.7, 0.9  # bench
JARS = [(-0.55 + 0.13 * i, 0.12, H) for i in range(4)]  # grain jar centres; glass r=0.05, h=0.14


def plate_label():
    u = ui.UI("hood_label", 256, 64, bg="#e8ecec")
    u.text("LAF-60  HEPA  ON", 128, 32, 22, "#1a2a2a", align="CENTER", font=ui.MONO)
    return u.render()


def build(k):
    rng = k.rng
    steel = k.metal("steel", "#b8bec4", rough=0.3, dirt=0.4)
    housing = k.shell("housing", "#e6e8e6", rough=0.4, wear=0.25, under="#a0a4a8", metallic_under=True)
    grille = k.metal("grille", "#9aa0a6", rough=0.45, dirt=0.3)
    led = k.neon("led", "#e6fffa", strength=3.0)
    agar = k.flat("agar", "#e8c88a", rough=0.2)
    myc = fungi.mycelium("myc", "#f6f2e8")
    plate = k.plastic("plate", "#d8e4e4", rough=0.15, dirt=0.1, scuff=0.1)
    grain = fungi.substrate("grain", "#c89a4a", "#8a5a20", myc=0.6)
    lid = k.metal("lid", "#d8dce0", rough=0.25)
    brass = k.metal("brass", "#c9a24a", rough=0.3)
    label = k.decal("label", plate_label())
    glass = k.glass("spirit", "#3a4a54")
    blue = k.neon("flame", "#4ab4ff", strength=2.0)

    # Bench: top, legs, undershelf.
    k.box("top", (W, D, 0.04), (0, 0, H - 0.02), steel, bev=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(f"leg{sx}{sy}", (0.04, 0.04, H - 0.04), (sx * (W / 2 - 0.04), sy * (D / 2 - 0.04), (H - 0.04) / 2), steel, bev=0.004)
    k.box("under", (W - 0.06, D - 0.06, 0.02), (0, 0, 0.18), steel, bev=0.003)

    # The hood: a box at the back blowing toward the front.
    hx, hw, hh = 0.25, 0.8, 0.62
    k.box("hood", (hw, 0.28, hh), (hx, D / 2 - 0.14, H + hh / 2), housing, bev=0.015, segs=3)
    k.box("grille", (hw - 0.08, 0.01, hh - 0.14), (hx, D / 2 - 0.285, H + hh / 2 - 0.02), grille, bev=0.002, segs=1)
    for j in range(14):
        z = H + 0.07 + j * (hh - 0.18) / 13
        k.box(f"slat{j}", (hw - 0.1, 0.006, 0.004), (hx, D / 2 - 0.292, z), housing, bev=0)
    k.box("ledbar", (hw - 0.06, 0.03, 0.02), (hx, D / 2 - 0.3, H + hh - 0.04), housing, bev=0.004)
    k.box("led", (hw - 0.1, 0.005, 0.008), (hx, D / 2 - 0.316, H + hh - 0.045), led, bev=0)
    k.panel("label", 0.24, 0.06, (hx, D / 2 - 0.281, H + 0.035), mat=label)

    # Agar plates in front of the hood: stacks and a few open ones.
    for i, (x, y, n) in enumerate(((0.05, -0.1, 4), (0.2, -0.16, 1), (0.36, -0.08, 3), (0.5, -0.18, 1))):
        for s in range(n):
            z = H + 0.008 + s * 0.016
            k.cyl(f"dish{i}_{s}", 0.045, 0.014, (x, y, z), plate, verts=24, bev=0.002)
            k.cyl(f"agar{i}_{s}", 0.042, 0.004, (x, y, z - 0.001), agar, verts=24, bev=0)
        if i % 2:  # an open plate with mycelium growing out from the centre
            fungi.blob(f"colony{i}", 0.028, myc, (x, y, H + 0.012), squash=(1, 1, 0.12), lump=0.25, subdiv=2, seed=i)
    # Spirit lamp with a little blue flame, a scalpel.
    k.lathe("lamp", [(0.0, 0.0), (0.035, 0.0), (0.04, 0.03), (0.02, 0.06), (0.008, 0.07), (0.0, 0.07)], glass, location=(0.62, 0.05, H), verts=20)
    k.cyl("wick", 0.006, 0.02, (0.62, 0.05, H + 0.075), brass, verts=8, bev=0)
    k.cyl("flame", 0.008, 0.03, (0.62, 0.05, H + 0.1), blue, verts=10, radius2=0.0, bev=0)
    k.poly_tube("scalpel", [(0.42, -0.26, H + 0.004), (0.56, -0.22, H + 0.004)], 0.004, steel)

    # Grain spawn jars (lids and grain; walls in code).
    for i, (x, y, z) in enumerate(JARS):
        k.cyl(f"grain{i}", 0.047, 0.1, (x, y, z + 0.05), grain, verts=20, bev=0.004)
        k.cyl(f"jlid{i}", 0.053, 0.012, (x, y, z + 0.146), lid, verts=20, bev=0.002)
    # Pressure cooker under the bench.
    k.lathe("cooker", [(0.0, 0.0), (0.16, 0.0), (0.17, 0.02), (0.17, 0.26), (0.0, 0.26)], steel, location=(-0.35, 0.0, 0.19), verts=32)
    k.cyl("cooker_lid", 0.175, 0.03, (-0.35, 0.0, 0.465), lid, verts=32, bev=0.006)
    k.cyl("gauge", 0.03, 0.02, (-0.35, 0.0, 0.5), brass, verts=16, bev=0.004)
    k.poly_tube("handle", [(-0.55, 0.0, 0.44), (-0.6, 0.0, 0.44)], 0.012, k.rubber("hnd"))
