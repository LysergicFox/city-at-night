"""Three battered plastic crates stacked askew, each with a riveted label
plate; the top one full of amber bottles (two gone), a few neon-label
cans left on top, and a stray bottle on the floor."""

import math

import ui

TEX = 1024
CW, CD, CH = 0.46, 0.35, 0.3


def crate(k, name, mat, at, rot):
    parts = []
    x0, y0 = -CW / 2, -CD / 2
    t = 0.016
    # Floor and corner posts.
    parts.append(k.box_minmax(f"{name}_floor", (x0, y0, 0), (-x0, -y0, 0.02), mat, bev=0.004, segs=1))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(k.box_minmax(f"{name}_post{sx}{sy}", (sx * CW / 2 - (t if sx > 0 else 0) - 0.02 * (sx < 0) * 0, sy * CD / 2 - (t if sy > 0 else 0), 0), (sx * CW / 2 + (0 if sx > 0 else t), sy * CD / 2 + (0 if sy > 0 else t), CH), mat, bev=0.004, segs=1))
    # Horizontal bands (rim, middle, low) on all four sides.
    for z0, z1 in ((CH - 0.04, CH), (CH * 0.5 - 0.015, CH * 0.5 + 0.015), (0.02, 0.05)):
        parts.append(k.box_minmax(f"{name}_f{z0:.2f}", (x0, y0, z0), (-x0, y0 + t, z1), mat, bev=0.003, segs=1))
        parts.append(k.box_minmax(f"{name}_b{z0:.2f}", (x0, -y0 - t, z0), (-x0, -y0, z1), mat, bev=0.003, segs=1))
        parts.append(k.box_minmax(f"{name}_l{z0:.2f}", (x0, y0, z0), (x0 + t, -y0, z1), mat, bev=0.003, segs=1))
        parts.append(k.box_minmax(f"{name}_r{z0:.2f}", (-x0 - t, y0, z0), (-x0, -y0, z1), mat, bev=0.003, segs=1))
    # Vertical slats on the long sides, and a hand hole rim on the short sides.
    for i in range(1, 6):
        x = x0 + CW * i / 6
        for y in (y0, -y0 - t):
            parts.append(k.box_minmax(f"{name}_slat{i}{y:.2f}", (x - 0.008, y, 0.05), (x + 0.008, y + t, CH - 0.04), mat, bev=0.002, segs=1))
    for x in (x0, -x0 - t):
        parts.append(k.box_minmax(f"{name}_mid{x:.2f}", (x, -0.03, 0.05), (x + t, 0.03, CH - 0.04), mat, bev=0.002, segs=1))
    return k.group(name, parts, location=at, rotation=(0, 0, rot))


def plate_image(i, col):
    u = ui.UI(f"crate_plate{i}", 256, 96, bg="#e8e2d4")
    u.rect(0, 0, 256, 22, col)
    u.text("麦酒", 16, 58, 44, "#1a1612", font=ui.JA)
    for j in range(18):
        u.rect(120 + j * 7, 36, 3 + (j * 7) % 3, 40, "#1a1612")
    u.text(f"NO.{40 + i * 13}", 248, 86, 14, "#1a1612", align="RIGHT", font=ui.MONO)
    return u.render()


def bottle_label_image():
    u = ui.UI("beer_label", 256, 128, bg="#f4ead2")
    u.rect(0, 0, 256, 30, "#c41e2e")
    u.rect(0, 98, 256, 30, "#c41e2e")
    u.text("夜行ビール", 128, 64, 40, "#1a1210", align="CENTER", font=ui.JA)
    return u.render()


def can_image(i):
    bg, fg = (("#120a24", "#ff3ab0"), ("#06161c", "#46e8ff"), ("#1c1406", "#ffd23a"))[i]
    u = ui.UI(f"can{i}", 256, 160, bg=bg)
    u.text("ZAP", 128, 70, 76, fg, align="CENTER", font=ui.MONO)
    u.rect(0, 120, 256, 8, fg)
    u.text("電撃", 128, 146, 22, "#ffffff", align="CENTER", font=ui.JA)
    return u.render()


def bottle(k, name, glass, cap, label, at):
    prof = [(0.0, 0.0), (0.033, 0.0), (0.035, 0.008), (0.035, 0.16), (0.03, 0.19), (0.014, 0.225), (0.013, 0.27), (0.0145, 0.276), (0.0, 0.278)]
    b = k.lathe(name, prof, glass, location=at, verts=12)
    c = k.cyl(name + "_cap", 0.015, 0.01, (at[0], at[1], at[2] + 0.276), cap, verts=12, bev=0.002)
    lb = k.wrap(name + "_label", 0.0358, 0.07, (at[0], at[1], at[2] + 0.09), arc=200, mat=label, segs=12)
    return [b, c, lb]


def build(k):
    yellow = k.plastic("crate_yellow", "#e8b820", rough=0.55, dirt=0.45, scuff=0.3)
    red = k.plastic("crate_red", "#b8262a", rough=0.55, dirt=0.45, scuff=0.3)
    blue = k.plastic("crate_blue", "#2856a8", rough=0.55, dirt=0.45, scuff=0.3)
    amber = k.glass("amber", "#4a2208", rough=0.08)
    cap = k.metal("cap", "#c9a24a", rough=0.3, dirt=0.4)
    label = k.decal("label", bottle_label_image())
    plates = [k.decal(f"plate{i}", plate_image(i, c)) for i, c in enumerate(("#2856a8", "#b8262a", "#e8b820"))]
    cans = [k.decal(f"can{i}", can_image(i), rough=0.3) for i in range(3)]
    alu = k.metal("alu", "#c0c4ca", rough=0.25, dirt=0.3)
    rivet = k.metal("rivet", "#8a8c92", rough=0.4)

    c1 = crate(k, "c1", blue, (0, 0, 0), 0.0)
    c2 = crate(k, "c2", red, (0.015, -0.01, CH + 0.002), 0.05)
    top = crate(k, "c3", yellow, (-0.02, 0.012, 2 * CH + 0.004), -0.07)
    # Riveted label plates on each crate front, on the middle band.
    for i, c in enumerate((c1, c2, top)):
        p = k.panel(f"plate{i}", 0.13, 0.049, (0.08, -CD / 2 - 0.0015, CH * 0.5), mat=plates[i])
        p.parent = c
        for dx in (-0.06, 0.06):
            r = k.cyl(f"rivet{i}{dx}", 0.004, 0.004, (0.08 + dx, -CD / 2 - 0.003, CH * 0.5), rivet, rotation=(math.pi / 2, 0, 0), verts=8, bev=0)
            r.parent = c

    # Bottles in the top crate (4 x 5), parented so they follow its tilt; a gap where two were taken.
    for ix in range(5):
        for iy in range(4):
            if (ix, iy) in ((1, 0), (3, 2)):
                continue
            x = -CW / 2 + CW * (ix + 0.5) / 5
            y = -CD / 2 + CD * (iy + 0.5) / 4
            for o in bottle(k, f"b{ix}{iy}", amber, cap, label, (x, y, 0.02)):
                o.parent = top
    # Cans left on top of the bottles.
    for i, (x, y, a) in enumerate(((-0.12, -0.05, 0.3), (-0.04, 0.06, 1.2), (0.12, 0.02, 2.0))):
        zc = 0.02 + 0.278 + 0.003
        body = k.cyl(f"can{i}", 0.033, 0.12, (x, y, zc + 0.06), alu, verts=20, bev=0.004)
        lab = k.wrap(f"can_label{i}", 0.0335, 0.095, (x, y, zc + 0.06), arc=360, mat=cans[i], segs=20, facing=-90 + math.degrees(a))
        for o in (body, lab):
            o.parent = top
    # The stray bottle.
    for o in bottle(k, "stray", amber, cap, label, (CW / 2 + 0.09, -0.08, 0.0)):
        pass
