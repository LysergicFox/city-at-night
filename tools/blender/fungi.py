"""
Organic shapes for the mushroom building (props/kinoko): caps, shelves,
spines, swept stems, lumpy blobs, and a mushroom-flesh material.

Shapes write two float attributes the fungus material reads, so patterns
follow each mushroom rather than the scene:
    fan_r  0 at a cap's or shelf's centre, 1 at its rim (growth bands)
    fan_a  angle around it, in turns (radial gills)
Everything else gets 0 for both when the prop is joined.
"""

from __future__ import annotations

import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import kit


# ------------------------------------------------------------------ helpers


def _attrs(bm):
    return bm.verts.layers.float.new("fan_r"), bm.verts.layers.float.new("fan_a")


def _obj(name, bm, mat, location=(0, 0, 0), rotation=(0, 0, 0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = kit._mesh_obj(name, bm, mat, location, rotation)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def lumpy(obj, amount=0.1, scale=6.0, seed=0.0):
    """Push vertices along their normals by noise (relative to object size):
    makes lathed and parametric shapes read as grown, not turned."""
    me = obj.data
    me.update()
    size = max(obj.dimensions) or 1.0
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    for v in me.vertices:
        n = noise.noise(v.co * (scale / size) + off)
        v.co += v.normal * n * amount * size
    me.update()
    return obj


def bend(pts, rng, wobble):
    """Jitter the inner points of a path by up to `wobble` (m)."""
    out = [Vector(pts[0])]
    for p in pts[1:-1]:
        out.append(Vector(p) + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * wobble)
    out.append(Vector(pts[-1]))
    return out


# ------------------------------------------------------------------ shapes


def sweep(name, points, radii, mat=None, sides=8, cap_end=True, steps=4):
    """A tube along a smooth path with a radius per point (stems, fingers,
    antlers, threads). Ends are closed; a radius of 0 makes a point."""
    pts = [Vector(p) for p in points]
    # Catmull-Rom through the points.
    path, rad = [], []
    n = len(pts)
    for i in range(n - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            path.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
            rad.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    path.append(pts[-1])
    rad.append(radii[-1])

    bm = bmesh.new()
    rings = []
    up = Vector((0, 0, 1))
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        a = up if abs(d.dot(up)) < 0.95 else Vector((1, 0, 0))
        x = d.cross(a).normalized()
        y = d.cross(x).normalized()
        ring = []
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            ring.append(bm.verts.new(p + (x * math.cos(ang) + y * math.sin(ang)) * max(rad[i], 1e-4)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    if cap_end:
        tip = bm.verts.new(path[-1] + (path[-1] - path[-2]).normalized() * rad[-1] * 0.8)
        last = rings[-1]
        for k in range(sides):
            bm.faces.new((last[k], last[(k + 1) % sides], tip))
    return _obj(name, bm, mat)


def cap(name, radius, height, mat, gills=None, location=(0, 0, 0), rotation=(0, 0, 0), curl=0.25, wave=0.0, waves=5, segs=24, rings=6, thick=0.35):
    """A mushroom cap: a dome on top (mat) over a gill underside (gills).
    `curl` turns the rim under; `wave` makes it wavy (oysters, maitake)."""
    bm = bmesh.new()
    fr, fa = _attrs(bm)
    top, bot = [], []
    for j in range(rings + 1):
        t = j / rings
        row_t, row_b = [], []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            w = 1 + wave * math.sin(a * waves + 0.7) + wave * 0.5 * math.sin(a * (waves + 2) + 2.1)
            r = radius * t * w
            zt = height * (1 - t ** 2.2) - curl * height * t ** 6
            zb = zt - height * thick * (1 - t) - 0.002
            for (z, row) in ((zt, row_t), (zb, row_b)):
                v = bm.verts.new((r * math.cos(a), r * math.sin(a), z))
                v[fr] = t
                v[fa] = i / segs
                row.append(v)
        top.append(row_t)
        bot.append(row_b)
    for grid, flip in ((top, False), (bot, True)):
        for j in range(rings):
            for i in range(segs):
                q = (grid[j][i], grid[j][(i + 1) % segs], grid[j + 1][(i + 1) % segs], grid[j + 1][i])
                f = bm.faces.new(tuple(reversed(q)) if flip else q)
                f.material_index = 1 if flip else 0
    for i in range(segs):  # rim
        f = bm.faces.new((top[-1][i], bot[-1][i], bot[-1][(i + 1) % segs], top[-1][(i + 1) % segs]))
        f.material_index = 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    obj = _obj(name, bm, mat, location, rotation)
    obj.data.materials.append(gills or mat)
    return obj


def shelf(name, radius, thick, mat, under=None, location=(0, 0, 0), rotation=(0, 0, 0), arc=200.0, ridges=5, ridge=0.12, wave=0.06, waves=4, segs=20, rings=7, droop=0.15):
    """A bracket/shelf fungus (turkey tail, reishi fan, chicken of the woods,
    oyster seen side-on): a fan growing out along +X from its attachment at
    the origin, with concentric ridges and a wavy rim."""
    bm = bmesh.new()
    fr, fa = _attrs(bm)
    a0 = math.radians(-arc / 2)
    top, bot = [], []
    for j in range(rings + 1):
        t = j / rings
        rt, rb = [], []
        for i in range(segs + 1):
            u = i / segs
            a = a0 + math.radians(arc) * u
            w = 1 + wave * math.sin(a * waves * 2 + 1.3)
            r = radius * (0.08 + 0.92 * t) * w
            x, y = r * math.cos(a), r * math.sin(a)
            body = thick * (1 - t ** 1.6) + thick * 0.15
            rid = ridge * thick * math.sin(t * ridges * math.pi * 2) * t
            z = -droop * radius * t ** 2
            for (zz, row) in ((z + body * 0.5 + rid, rt), (z - body * 0.5, rb)):
                v = bm.verts.new((x, y, zz))
                v[fr] = t
                v[fa] = u
                row.append(v)
        top.append(rt)
        bot.append(rb)
    for grid, flip, mi in ((top, False, 0), (bot, True, 1)):
        for j in range(rings):
            for i in range(segs):
                q = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                f = bm.faces.new(tuple(reversed(q)) if flip else q)
                f.material_index = mi
    for i in range(segs):  # rim
        bm.faces.new((top[-1][i], bot[-1][i], bot[-1][i + 1], top[-1][i + 1]))
    for j in range(rings):  # sides
        for col in (0, segs):
            q = (top[j][col], top[j + 1][col], bot[j + 1][col], bot[j][col])
            bm.faces.new(q if col == 0 else tuple(reversed(q)))
    for i in range(segs):  # attachment
        bm.faces.new((top[0][i + 1], bot[0][i + 1], bot[0][i], top[0][i]))
    obj = _obj(name, bm, mat, location, rotation)
    obj.data.materials.append(under or mat)
    return obj


def blob(name, radius, mat, location=(0, 0, 0), squash=(1, 1, 1), lump=0.12, subdiv=3, seed=0.0):
    """A lumpy ball (lion's mane body, puffball, mycelium knot, rice cake)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bmesh.ops.scale(bm, vec=Vector(squash), verts=bm.verts)
    obj = _obj(name, bm, mat, location)
    return lumpy(obj, lump, 3.0, seed)


def spines(name, centre, radius, mat, rng, count=260, length=(0.5, 1.0), width=0.05, squash=(1, 1, 0.8), top=0.75):
    """Hanging spines over a blob (lion's mane): closed cones rooted just
    inside an ellipsoid, pointing out and mostly down, longest underneath.
    Lengths and width are fractions of `radius`."""
    bm = bmesh.new()
    c = Vector(centre)
    golden = math.pi * (3 - math.sqrt(5))
    n_all = int(count / ((top + 1) / 2))
    for i in range(n_all):
        z = 1 - 2 * (i + 0.5) / n_all
        if z > top:
            continue
        r = math.sqrt(max(0.0, 1 - z * z))
        a = golden * i
        d = Vector((r * math.cos(a), r * math.sin(a), z))
        base = c + Vector((d.x * squash[0], d.y * squash[1], d.z * squash[2])) * radius * 0.85
        # Mostly down; a little outward, more so near the top.
        out = 0.15 + 0.5 * max(z, 0.0)
        down = (Vector((d.x, d.y, 0)) * out + Vector((0, 0, -1))).normalized()
        down += Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)) * 0.08
        down.normalize()
        L = radius * rng.uniform(*length) * (0.55 + 0.45 * (1 - z) / 2)
        w = radius * width * rng.uniform(0.8, 1.25)
        m = Matrix.Translation(base) @ down.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Translation((0, 0, L / 2))
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4, radius1=w, radius2=w * 0.05, depth=L, matrix=m)
    return _obj(name, bm, mat)


def scatter_on(points, rng, jitter):
    return [Vector(p) + Vector((rng.uniform(-jitter, jitter), rng.uniform(-jitter, jitter), 0)) for p in points]


# ------------------------------------------------------------------ material


def fungus(name, color, dark=None, light=None, rough=0.55, bands=0.0, band_count=6, band_colors=None, gills=0.0, gill_count=48, speckle=0.15, emit=None, emit_strength=0.0, wet=0.0):
    """Mushroom flesh: soft mottling between `dark` and `light`, darker
    crevices, optional growth bands (by fan_r) or gill lines (by fan_a),
    optional bioluminescent glow."""
    mat, g = kit._new(name)
    dark = dark or color
    light = light or color
    if kit.ANIME:
        # Flatter: softer mottling, fewer specks, colours lifted a little.
        color, dark, light = (kit.tone(c, "organic") for c in (color, dark, light))
        dark = kit.darken(color, 0.45, dark)
        speckle *= 0.4
        n = g.noise(5.0, detail=2, rough=0.45)
        base = g.ramp(n, [(0.35, dark), (0.55, color), (0.75, light)])
    else:
        n = g.noise(9.0, detail=5, rough=0.6)
        base = g.ramp(n, [(0.25, dark), (0.55, color), (0.85, light)])
    if speckle:
        sp = g.math("GREATER_THAN", g.noise(70.0, detail=2), 0.68)
        base = g.mix(g.math("MULTIPLY", sp, speckle), base, dark)
    if bands or gills:
        at_r = g.n.new("ShaderNodeAttribute")
        at_r.attribute_name = "fan_r"
        at_a = g.n.new("ShaderNodeAttribute")
        at_a.attribute_name = "fan_a"
        wob = g.math("MULTIPLY", g.noise(14.0, detail=3), 0.06)
        if bands:
            fr = g.math("ADD", at_r.outputs["Fac"], wob)
            if band_colors:
                # Distinct coloured zones (turkey tail).
                k = g.math("FRACT", g.math("MULTIPLY", fr, band_count))
                stops = [(i / len(band_colors), c) for i, c in enumerate(band_colors)]
                zone = g.n.new("ShaderNodeValToRGB")
                zone.color_ramp.interpolation = "CONSTANT"
                els = zone.color_ramp.elements
                els[0].position, els[0].color = stops[0][0], (*kit.hex_to_lin(stops[0][1]), 1)
                els[1].position, els[1].color = stops[1][0], (*kit.hex_to_lin(stops[1][1]), 1)
                for pos, c in stops[2:]:
                    e = els.new(pos)
                    e.color = (*kit.hex_to_lin(c), 1)
                g.link(k, zone.inputs[0])
                base = g.mix(bands, base, zone.outputs[0])
            else:
                s = g.math("SINE", g.math("MULTIPLY", fr, band_count * 2 * math.pi))
                s = g.math("MULTIPLY", g.math("ADD", s, 1.0), 0.5)
                base = g.mix(g.math("MULTIPLY", s, bands), base, dark)
        if gills:
            s = g.math("SINE", g.math("MULTIPLY", at_a.outputs["Fac"], gill_count * 2 * math.pi))
            s = g.math("GREATER_THAN", s, 0.2)
            # Fade gills out toward the stem.
            fade = g.math("MULTIPLY", at_r.outputs["Fac"], 1.6, clamp=True)
            base = g.mix(g.math("MULTIPLY", g.math("MULTIPLY", s, fade), gills), base, dark)
    base = kit._grime(g, base, 0.04, 0.45, dark)
    r = g.math("ADD", rough - wet, g.math("MULTIPLY", g.noise(20.0, detail=3), 0.12))
    if emit:
        glow = g.mix(g.math("MULTIPLY", n, 0.6), emit, "#000000")
        g.finish(base, r, 0.0, emit=glow, emit_strength=emit_strength)
        mat["emit"] = emit_strength
    else:
        g.finish(base, r, 0.0)
    return mat


def mycelium(name, color="#f4f0e6", glow=None, strength=0.0):
    """Fluffy white mycelium on substrate: bright, very rough, slightly
    blotchy; optional faint glow (the portal's threads)."""
    mat, g = kit._new(name)
    n = g.noise(30.0, detail=8, rough=0.75)
    base = g.mix(g.math("MULTIPLY", n, 0.12 if kit.ANIME else 0.35), color, "#c9bfa6")
    base = kit._grime(g, base, 0.05, 0.3, "#8a7a5a")
    if glow:
        g.finish(base, 0.95, 0.0, emit=g.mix(n, "#000000", glow), emit_strength=strength)
        mat["emit"] = strength
    else:
        g.finish(base, 0.95, 0.0)
    return mat


def substrate(name, color="#8a6a44", flecks="#5a4028", myc=0.0):
    """Sawdust, straw or grain: coarse flecks, optionally half-colonised
    (white mycelium patches spreading through it)."""
    mat, g = kit._new(name)
    f = g.noise(90.0, detail=2)
    color, flecks = kit.tone(color, "wood"), kit.tone(flecks, "wood")
    base = g.mix(g.math("MULTIPLY", g.math("GREATER_THAN", f, 0.6), 0.5 if kit.ANIME else 1.0), color, flecks)
    if myc:
        m = g.noise(5.0, detail=6, rough=0.7)
        m = g.math("GREATER_THAN", g.math("ADD", m, myc - 0.5), 0.5)
        base = g.mix(m, base, "#efe9da")
    base = kit._grime(g, base, 0.05, 0.4)
    g.finish(base, 0.92, 0.0)
    return mat
