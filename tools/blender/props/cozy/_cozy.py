"""
Helpers for the cozy set (tools/blender/props/cozy): blossoms, greenery,
lanterns and the lived-in clutter of the anime restyle (docs/DESIGN.md §12a).

Built for cel shading and ink outlines: flat, saturated, clean colours with
no grime, wear or rust. The only shading baked in is a soft contact shadow
in a darker, saturated shade of the same hue (never brown dirt), so clumps
of leaves and blossoms keep some depth under a toon ramp.

Not a prop (build.py skips files starting with "_"). Import it from a prop
with `from _cozy import ...` after `sys.path` has this folder (see `use`).
"""

from __future__ import annotations

import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

PINKS = ["#ffc2dc", "#ff9cc8", "#ffe0ec", "#f584b8", "#ffb0d2"]
GREENS = ["#6cc860", "#4aa85a", "#8ad870", "#3a8a52", "#a0e080"]


def hard(k, name, color, crease=0.04, hatch=1.0, freq=14.0, **kw):
    """The cozy set's hybrid style for hard surfaces (pots, planters, rails,
    decks, pipes, lantern caps): painted crease ink and sparse hatching on
    fixed form shadows. No edge outlines: the render's screen-space ink
    draws silhouettes, so baked ones would double up. Leaves and blossoms
    stay plain cel()."""
    return inked(k, name, color, edge=0, crease=crease, hatch=hatch, freq=freq, **kw)


def paint(k, name, color, ink=None, **kw):
    """cel() or, with `ink` (a dict of inked() options), inked()."""
    if ink is None:
        return cel(k, name, color, **kw)
    return inked(k, name, color, **kw, **ink)


def cel(k, name, color, shadow=None, ao=0.3, dist=0.15, rough=0.7, metal=0.0, emit=None, strength=0.0):
    """Flat colour, optionally darkened toward `shadow` in crevices."""
    mat, g = k._new(name)
    base = color
    if shadow and ao:
        occl = g.math("SUBTRACT", 1.0, g.ao(dist))
        occl = g.math("MULTIPLY", occl, ao * 1.6, clamp=True)
        base = g.mix(occl, color, shadow)
    g.finish(base, rough, metal, emit=emit, emit_strength=strength)
    if emit:
        mat["emit"] = strength
    return mat


def glow(k, name, color, strength=1.0, rough=0.6, base="#1a0c12"):
    """Self-lit paper, bulbs and sign faces (dims with Prop's `lit`). The
    base colour is dark, like the kept image materials (screen_img), so a
    glowing surface and a printed panel on it come out the same colour."""
    mat, g = k._new(name)
    g.finish(base, rough, 0.0, emit=color, emit_strength=strength)
    mat["emit"] = strength
    return mat


def ribbed_paper(k, name, color, rib, ribs, z0, z1, strength=1.0, width=0.1, wobble=0.0):
    """Glowing lantern paper with `ribs` dark bands painted between z0 and
    z1 (prop space): the look of bamboo ribs without their geometry.
    `wobble` makes the bands waver like hand-drawn ink."""
    mat, g = k._new(name)
    tc = g.n.new("ShaderNodeTexCoord")
    sep = g.n.new("ShaderNodeSeparateXYZ")
    g.link(tc.outputs["Object"], sep.inputs[0])
    t = g.math("MULTIPLY", g.math("SUBTRACT", sep.outputs["Z"], z0), ribs / (z1 - z0))
    if wobble:
        t = g.math("ADD", t, g.math("MULTIPLY", g.math("SUBTRACT", g.noise(4.0, detail=2), 0.5), wobble))
    band = g.math("LESS_THAN", g.math("FRACT", t), width)
    col = g.mix(band, color, rib)
    g.finish("#1a0c12", 0.6, 0.0, emit=col, emit_strength=strength)
    mat["emit"] = strength
    return mat


# ------------------------------------------------------------------ inked (comic) style
#
# A comic-book painted look for the anime base (2026-12-19 style update):
# hand-drawn ink baked into the colour map along edges and creases, outlines
# and midribs on leaves, contour strokes under blossom puffs, and sparse
# hatching on the side away from a fixed key light. The render pipeline adds
# screen-space outlines and its own shadow hatching, so baked hatching stays
# light. Technique only: bold flat colour, no borrowed assets or textures.

INK = "#1e1418"  # near the render's own ink (#1a1016)
KEY = (-0.35, -0.55, 0.75)  # key light: upper front left (front is -Y)


def inked(k, name, color, shadow=None, ink=INK, ao=0.3, dist=0.15, rough=0.7, metal=0.0, edge=0.022, crease=0.04,
          hatch=1.0, freq=14.0, leaf=False, puff=False, emit=None, strength=0.0):
    """Flat bold colour with painted ink. `edge` is the bevel radius that
    finds convex edges (0 = none), `crease` the AO reach that finds concave
    ones, `hatch` 0..1 how much shade hatching shows, `freq` hatch lines
    per metre. Strokes are sized to survive the cozy set's low texel
    density (192 px/m after compression): about 2 cm and up. `leaf` reads a
    leaf's 'src' UVs (Batch(uv=True)) for an outline and midrib; `puff`
    reads a puff's sphere UVs for hatching on its underside."""
    mat, g = k._new(name)
    base = color
    occl = g.math("SUBTRACT", 1.0, g.ao(dist))
    if shadow and ao:
        base = g.mix(g.math("MULTIPLY", occl, ao * 1.6, clamp=True), color, shadow)
    # Shade: facing away from the key light, or tucked in.
    geo = g.n.new("ShaderNodeNewGeometry")
    dot = g.n.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    g.link(geo.outputs["Normal"], dot.inputs[0])
    dot.inputs[1].default_value = Vector(KEY).normalized()
    away = g.math("MULTIPLY", g.math("SUBTRACT", 0.05, dot.outputs["Value"]), 3.0, clamp=True)
    shade = g.math("MAXIMUM", away, g.math("MULTIPLY", occl, 1.6, clamp=True))
    # Sparse diagonal hatching in the shade, broken up so it reads drawn.
    tc = g.n.new("ShaderNodeTexCoord")
    sep = g.n.new("ShaderNodeSeparateXYZ")
    g.link(tc.outputs["Object"], sep.inputs[0])
    diag = g.math("ADD", g.math("ADD", sep.outputs["X"], sep.outputs["Z"]), g.math("MULTIPLY", sep.outputs["Y"], 0.6))
    wav = g.math("MULTIPLY", g.math("SUBTRACT", g.noise(6.0, detail=2), 0.5), 0.35)
    lines = g.math("LESS_THAN", g.math("FRACT", g.math("ADD", g.math("MULTIPLY", diag, freq), wav)), 0.3)
    broken = g.math("GREATER_THAN", g.noise(2.5, detail=2), 0.48)
    mask = g.math("MULTIPLY", g.math("MULTIPLY", lines, broken), g.math("GREATER_THAN", shade, 0.6))
    mask = g.math("MULTIPLY", mask, hatch)
    if edge:
        # Convex edges, with a little noise so the stroke weight varies.
        e = g.math("ADD", g.edges(edge, 8.0), g.math("MULTIPLY", g.math("SUBTRACT", g.noise(12.0, detail=2), 0.5), 0.5))
        mask = g.math("MAXIMUM", mask, g.math("GREATER_THAN", e, 0.7))
    if crease:
        mask = g.math("MAXIMUM", mask, g.math("GREATER_THAN", g.math("SUBTRACT", 1.0, g.ao(crease)), 0.5))
    if leaf or puff:
        uvn = g.n.new("ShaderNodeUVMap")
        uvn.uv_map = "src"
        su = g.n.new("ShaderNodeSeparateXYZ")
        g.link(uvn.outputs["UV"], su.inputs[0])
        u, v = su.outputs["X"], su.outputs["Y"]
    if leaf:
        # Diamond distance: 0 on the midrib line, 1 on the leaf's edge.
        a = g.math("MULTIPLY", g.math("ABSOLUTE", g.math("SUBTRACT", u, 0.5)), 2.0)
        b = g.math("MAXIMUM", g.math("DIVIDE", g.math("SUBTRACT", v, 0.45), 0.55), g.math("DIVIDE", g.math("SUBTRACT", 0.45, v), 0.45))
        outline = g.math("GREATER_THAN", g.math("ADD", a, b), 0.7)
        rib = g.math("MULTIPLY", g.math("LESS_THAN", a, 0.13), g.math("LESS_THAN", v, 0.75))
        mask = g.math("MAXIMUM", mask, g.math("MAXIMUM", outline, rib))
    if puff:
        # Hatching on each puff's underside (sphere UVs run 0 at the bottom
        # pole). A latitude contour stroke was tried and read as scan lines;
        # the screen-space ink draws the scalloped outline instead.
        under = g.math("MULTIPLY", g.math("LESS_THAN", v, 0.3), g.math("MULTIPLY", lines, hatch))
        mask = g.math("MAXIMUM", mask, g.math("MULTIPLY", under, broken))
    base = g.mix(mask, base, ink)
    em = None
    if emit:
        em = g.mix(mask, emit, "#000000")
    g.finish(base, rough, metal, emit=em, emit_strength=strength)
    if emit:
        mat["emit"] = strength
    return mat


# ------------------------------------------------------------------ batched geometry


def _align_z(d):
    """Rotation taking +Z to direction d."""
    d = Vector(d)
    if d.length < 1e-9:
        return Matrix.Identity(4)
    return Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()


class Batch:
    """Many small pieces in one mesh with one material: leaves, puffs, petals,
    flowers, limbs. Far cheaper to build than one Blender object each."""

    def __init__(self, k, name, mat, smooth=False, uv=False):
        self.k, self.name, self.mat, self.smooth = k, name, mat, smooth
        self.bm = bmesh.new()
        # 'src' UVs for inked materials: leaf-local for leaves, sphere UVs
        # for puffs (build.py keeps a part's 'src' map through the bake).
        self.uv = self.bm.loops.layers.uv.new("src") if uv else None

    def ico(self, loc, r, subdiv=1, scale=(1, 1, 1), rot=(0, 0, 0)):
        m = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale) * r)
        bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=1.0, matrix=m)

    def puff(self, loc, r, scale=(1, 1, 1), rot=(0, 0, 0), segs=9, rings=5):
        """A low UV sphere: about 70 triangles with a round silhouette
        (an icosphere's reads as a hexagon under ink outlines)."""
        m = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale) * r)
        bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=m, calc_uvs=self.uv is not None)

    def limb(self, a, b, r0, r1, segs=7):
        """A tapered cylinder from a (radius r0) to b (radius r1)."""
        a, b = Vector(a), Vector(b)
        m = Matrix.Translation((a + b) / 2) @ _align_z(b - a)
        bmesh.ops.create_cone(self.bm, cap_ends=False, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=(b - a).length, matrix=m)

    def cyl(self, loc, r, h, segs=10, r2=None, rot=(0, 0, 0)):
        m = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector((1, 1, 1)))
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m)

    def box(self, loc, size, rot=(0, 0, 0)):
        m = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(size))
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)

    def leaf(self, loc, normal, up, length, width, fold=0.3, curl=0.0):
        """A folded leaf: base at `loc`, growing along `up`, face toward `normal`.
        4 verts, 2 triangles; `curl` droops the tip back along -normal."""
        n = Vector(normal).normalized()
        u = Vector(up)
        u = (u - n * u.dot(n)).normalized() if (u - n * u.dot(n)).length > 1e-6 else n.orthogonal().normalized()
        s = u.cross(n).normalized()
        p = Vector(loc)
        f = width * fold
        base = p
        tip = p + u * length - n * (curl * length)
        left = p + u * (length * 0.45) - s * width + n * f
        right = p + u * (length * 0.45) + s * width + n * f
        bv = [self.bm.verts.new(v) for v in (base, right, tip, left)]
        f1 = self.bm.faces.new((bv[0], bv[1], bv[2]))
        f2 = self.bm.faces.new((bv[0], bv[2], bv[3]))
        if self.uv is not None:
            uvs = {bv[0]: (0.5, 0.0), bv[1]: (1.0, 0.45), bv[2]: (0.5, 1.0), bv[3]: (0.0, 0.45)}
            for f in (f1, f2):
                for loop in f.loops:
                    loop[self.uv].uv = uvs[loop.vert]

    def blade(self, loc, direction, length, width, bend=0.0, side=(1, 0, 0)):
        """A long thin blade (snake plant, grass): 3 segments, bending toward `side`."""
        d = Vector(direction).normalized()
        sd = Vector(side).normalized()
        w = d.cross(sd)
        if w.length < 1e-6:
            w = d.orthogonal()
        w.normalize()
        prev = None
        p = Vector(loc)
        for i in range(4):
            t = i / 3
            c = p + d * (length * t) + sd * (bend * length * t * t)
            hw = width * (1 - t * 0.85)
            pair = (self.bm.verts.new(c - w * hw), self.bm.verts.new(c + w * hw))
            if prev:
                self.bm.faces.new((prev[0], prev[1], pair[1], pair[0]))
            prev = pair

    def quad(self, pts):
        vs = [self.bm.verts.new(p) for p in pts]
        self.bm.faces.new(vs)

    def ngon_disc(self, loc, radii, rot=(0, 0, 0)):
        """A flat irregular disc in local XY (radii around the rim)."""
        m = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector((1, 1, 1)))
        n = len(radii)
        vs = [self.bm.verts.new(m @ Vector((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0))) for i, r in enumerate(radii)]
        self.bm.faces.new(vs)

    def empty(self):
        return len(self.bm.verts) == 0

    def done(self, location=(0, 0, 0)):
        if self.empty():
            self.bm.free()
            return None
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        obj = self.k._mesh_obj(self.name, self.bm, self.mat, location)
        if self.smooth:
            for p in obj.data.polygons:
                p.use_smooth = True
        return obj


class Palette:
    """One Batch per colour: scatter pieces across a few shades."""

    def __init__(self, k, name, colors, shadow=None, ao=0.3, dist=0.15, rough=0.75, smooth=False, emit=0.0, ink=None):
        """`ink`: None for clean cel colour, or keyword arguments for inked()
        (an empty dict inks with the defaults)."""
        self.batches = []
        for i, c in enumerate(colors):
            if ink is None:
                mat = cel(k, f"{name}{i}", c, shadow=shadow, ao=ao, dist=dist, rough=rough, emit=c if emit else None, strength=emit)
            else:
                mat = inked(k, f"{name}{i}", c, shadow=shadow, ao=ao, dist=dist, rough=rough, emit=c if emit else None, strength=emit, **ink)
            uv = ink is not None and (ink.get("leaf") or ink.get("puff"))
            self.batches.append(Batch(k, f"{name}{i}", mat, smooth, uv=bool(uv)))

    def pick(self, rng):
        return self.batches[int(rng.random() * len(self.batches)) % len(self.batches)]

    def __getitem__(self, i):
        return self.batches[i % len(self.batches)]

    def done(self):
        return [b.done() for b in self.batches]


# ------------------------------------------------------------------ plants


def strand(batch, rng, top, length, sway=0.06, step=0.075, size=(0.07, 0.11), out=(0, -1, 0), wall=0.03, taper=0.4, palette=None):
    """A strand of ivy hanging from `top`: leaves down a wavy line, facing `out`.
    With a `palette`, each leaf takes a random shade from it."""
    n = max(2, int(length / step))
    phase = rng.random() * 6.3
    o = Vector(out).normalized()
    side = Vector((0, 0, 1)).cross(o).normalized()
    for i in range(n):
        t = i / n
        p = Vector(top) + side * (math.sin(t * 7 + phase) * sway) + Vector((0, 0, -t * length)) + o * (wall + rng.random() * 0.04)
        s = (size[0] + rng.random() * (size[1] - size[0])) * (1 - t * taper)
        # Leaves point down and out, turned a little either side of the stem.
        up = Vector((0, 0, -1)) + side * (rng.random() - 0.5) * 1.6 + o * 0.4
        nrm = o + side * (rng.random() - 0.5) * 0.9 + Vector((0, 0, 0.3))
        b = palette.pick(rng) if palette else batch
        b.leaf(p, nrm, up, s, s * 0.55, fold=0.25)


def bush(palette, rng, center, radius, count, height=1.0, r=(0.09, 0.15), subdiv=1, squash=0.8):
    """A rounded clump of puffs (shrubs, blossom clusters)."""
    c = Vector(center)
    for _ in range(count):
        a = rng.random() * math.tau
        rr = radius * math.sqrt(rng.random())
        h = (rng.random() - 0.3) * radius * height
        p = c + Vector((math.cos(a) * rr, math.sin(a) * rr, h))
        s = r[0] + rng.random() * (r[1] - r[0])
        palette.pick(rng).puff(p, s, scale=(1, 1, squash), rot=(0, 0, rng.random() * 3), segs=8, rings=5)


def rosette(batch, rng, center, count, length, width, tilt=0.9, curl=0.15, lift=0.0):
    """Leaves radiating from a point (potted plants, succulents)."""
    c = Vector(center)
    for i in range(count):
        a = i / count * math.tau + rng.random() * 0.5
        out = Vector((math.cos(a), math.sin(a), 0))
        up = out * tilt + Vector((0, 0, 1.0 - tilt * 0.5 + lift))
        nrm = Vector((0, 0, 1)) - out * 0.4
        batch.leaf(c + out * 0.01, nrm, up, length * (0.8 + rng.random() * 0.4), width, fold=0.2, curl=curl)


def pot(k, name, mat, r_top, r_bot, h, location=(0, 0, 0), rim=0.02, soil=None, verts=16):
    """A plant pot with a rolled rim, and a soil disc just under the rim."""
    x, y, z = location
    prof = [(r_bot * 0.8, 0), (r_bot, 0.01), (r_top, h - rim), (r_top + rim, h - rim), (r_top + rim, h), (r_top - 0.006, h), (r_top - 0.008, h - 0.05)]
    o = k.lathe(name, prof, mat, location=(x, y, z), verts=verts)
    if soil is not None:
        k.cyl(name + "_soil", r_top - 0.008, 0.01, (x, y, z + h - 0.035), soil, verts=verts, bev=0)
    return o


# ------------------------------------------------------------------ signs


def atlas_panel(k, name, w, h, uv, location=(0, 0, 0), rotation=(0, 0, 0), mat=None):
    """A w x h quad facing -Y showing the sub-rectangle `uv` = (u0, v0, u1, v1)
    of a shared image (sign atlases)."""
    u0, v0, u1, v1 = uv
    bm = bmesh.new()
    lay = bm.loops.layers.uv.new("src")
    v = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(v)
    for loop, co in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[lay].uv = co
    if f.normal.y > 0:
        f.normal_flip()
    return k._mesh_obj(name, bm, mat, location, rotation)


def rng_for(k):
    """The build's seeded random (kit.seed is set per prop name)."""
    return random.Random(k.rng.random())
