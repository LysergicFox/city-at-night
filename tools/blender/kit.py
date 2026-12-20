"""
Prop-building kit for the city's Blender models.

Every prop is a Python script (tools/blender/props/<set>/<name>.py) with a
`build(k)` function that makes objects with this kit. `build.py` then joins
them, unwraps one UV map, bakes the procedural materials (colour with
ambient occlusion and edge wear, roughness, metalness, emission) into a
few textures, and exports one web-ready .glb to public/models/<set>/.

Units are metres; +Z is up in Blender (+Y in three.js after export); the
prop stands on z = 0, centred on x and y, facing -Y (towards the camera
in three.js, +Z).

Style: the site renders in an illustrated/anime look (cel shading, ink
outlines; docs/DESIGN.md §12a), so by default the materials bake clean,
flat, saturated colour: prop colours go through tone() (gunmetal becomes
deep warm slate, greys slate, whites warm cream, darks lifted; violet is
left to the sky and the neon), baked occlusion is
a faint hint, and edge wear becomes a soft drawn highlight. Set
PROP_STYLE=gritty to build the older lived-in look (rust, chips, scuffs).
"""

from __future__ import annotations

import colorsys
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

STYLE = os.environ.get("PROP_STYLE", "anime")
# "inked" is the anime palette plus hand-drawn ink baked into the albedo
# (comic/Borderlands technique: edge lines, crease lines, light hatching in
# recesses, a few inked scuff strokes) and chunkier, unsoftened forms.
ANIME = STYLE in ("anime", "inked")
INKED = STYLE == "inked"
INK = "#1a1016"
# Ink line width scales with how far away a set is seen (build.py sets it).
INK_SCALE = 1.0
# Wider bevels read softer under cel shading; same segment count, so the
# triangle count doesn't change.
BEVEL_SCALE = 1.6 if STYLE == "anime" else 1.0

# ------------------------------------------------------------------ scene


def reset():
    """Empty the scene (objects, meshes, materials, images, curves)."""
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images, bpy.data.node_groups):
        for block in list(coll):
            coll.remove(block)


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


# ------------------------------------------------------------------ geometry


def _mesh_obj(name, bm, mat, location=(0, 0, 0), rotation=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = location
    obj.rotation_euler = rotation
    if mat is not None:
        me.materials.append(mat)
    return _link(obj)


def bevel(obj, width=0.006, segments=2, angle=40):
    """Rounded edges (applied when the prop is joined)."""
    m = obj.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = True
    return obj


def smooth(obj, angle=35):
    """Smooth shading below `angle`, flat above it."""
    for p in obj.data.polygons:
        p.use_smooth = True
    try:
        obj.data.set_sharp_from_angle(angle=math.radians(angle))
    except AttributeError:
        pass
    return obj


def box(name, size, location=(0, 0, 0), mat=None, rotation=(0, 0, 0), bev=0.006, segs=2):
    """Box of `size` (x, y, z) centred at `location`."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    obj = _mesh_obj(name, bm, mat, location, rotation)
    if bev:
        bevel(obj, min(bev * BEVEL_SCALE, min(size) * 0.45), segs)
    return obj


def box_minmax(name, lo, hi, mat=None, bev=0.006, segs=2):
    size = [hi[i] - lo[i] for i in range(3)]
    loc = [(hi[i] + lo[i]) / 2 for i in range(3)]
    return box(name, size, loc, mat, bev=bev, segs=segs)


def cyl(name, radius, depth, location=(0, 0, 0), mat=None, rotation=(0, 0, 0), verts=24, radius2=None, bev=0.004, cap=True):
    """Cylinder (or cone with radius2) along local Z, centred at `location`."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=cap, cap_tris=False, segments=verts, radius1=radius, radius2=radius if radius2 is None else radius2, depth=depth
    )
    obj = _mesh_obj(name, bm, mat, location, rotation)
    for p in obj.data.polygons:
        p.use_smooth = True
    if bev:
        bevel(obj, min(bev * BEVEL_SCALE, depth * 0.3, radius * 0.3), 2)
    return obj


def lathe(name, profile, mat=None, location=(0, 0, 0), verts=32):
    """Surface of revolution around Z from [(radius, z), ...] (bottles, cups)."""
    bm = bmesh.new()
    rings = []
    for i in range(verts):
        a = 2 * math.pi * i / verts
        ring = [bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profile]
        rings.append(ring)
    for i in range(verts):
        a, b = rings[i], rings[(i + 1) % verts]
        for j in range(len(profile) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    # Caps where the profile touches the axis are degenerate; close the ends.
    if profile[0][0] > 1e-4:
        bm.faces.new([rings[i][0] for i in reversed(range(verts))])
    if profile[-1][0] > 1e-4:
        bm.faces.new([rings[i][-1] for i in range(verts)])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, mat, location)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def tube(name, points, radius, mat=None, resolution=5, bevel_res=2, closed=False):
    """A pipe/cable/rod along a smooth path through `points`."""
    if closed:
        # Rings from ring_pts already have plenty of points: keep ~80 segments.
        resolution = max(1, min(resolution, round(80 / max(len(points), 1))))
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.resolution_u = resolution
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    sp.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, cu)
    if mat is not None:
        cu.materials.append(mat)
    return _link(obj)


def poly_tube(name, points, radius, mat=None, bevel_res=3):
    """Like tube() but with straight segments (bent chrome rod, frames)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for pt, p in zip(sp.points, points):
        pt.co = (*p, 1)
    obj = bpy.data.objects.new(name, cu)
    if mat is not None:
        cu.materials.append(mat)
    return _link(obj)


def text(name, body, size, location, mat=None, rotation=(math.pi / 2, 0, 0), extrude=0.0, align="CENTER", font=None):
    """Flat or extruded text, by default standing upright facing -Y."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = "CENTER"
    if font:
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    obj = bpy.data.objects.new(name, cu)
    obj.location = location
    obj.rotation_euler = rotation
    if mat is not None:
        cu.materials.append(mat)
    return _link(obj)


def array(obj, count, offset, name=None):
    """Linked copies of `obj` stepped by `offset`; returns [obj, copies...]."""
    out = [obj]
    for i in range(1, count):
        c = obj.copy()
        c.data = obj.data.copy() if obj.type == "MESH" else obj.data
        c.name = f"{name or obj.name}.{i}"
        c.location = Vector(obj.location) + Vector(offset) * i
        _link(c)
        out.append(c)
    return out


def dup(obj, location=None, rotation=None, scale=None):
    c = obj.copy()
    c.data = obj.data
    if location is not None:
        c.location = location
    if rotation is not None:
        c.rotation_euler = rotation
    if scale is not None:
        c.scale = scale
    return _link(c)


def parent_all(objs, parent):
    for o in objs:
        o.parent = parent
    return parent


def group(name, objs, location=(0, 0, 0), rotation=(0, 0, 0)):
    """An empty that moves `objs` together."""
    e = bpy.data.objects.new(name, None)
    e.location = location
    e.rotation_euler = rotation
    _link(e)
    for o in objs:
        o.parent = e
    return e


# ------------------------------------------------------------------ materials
#
# Each material keeps three named nodes the baker reads:
#   COLOR  -> final base colour (with AO grime and edge wear already mixed in)
#   METAL  -> metalness value (float socket)
#   EMIT   -> emission colour (black if none); strength is in mat["emit"]


class _G:
    """Tiny node-graph builder."""

    def __init__(self, mat):
        self.nt = mat.node_tree
        self.n = self.nt.nodes
        self.l = self.nt.links

    def node(self, kind, **props):
        nd = self.n.new(kind)
        for k, v in props.items():
            if k.startswith("in_"):
                nd.inputs[k[3:].replace("_", " ")].default_value = v
            else:
                setattr(nd, k, v)
        return nd

    def link(self, a, b):
        self.l.new(a, b)

    def rgb(self, c):
        return self._rgb(c)

    def _rgb(self, c):
        nd = self.n.new("ShaderNodeRGB")
        nd.outputs[0].default_value = (*hex_to_lin(c), 1)
        return nd.outputs[0]

    def value(self, v, label=None):
        nd = self.n.new("ShaderNodeValue")
        nd.outputs[0].default_value = v
        if label:
            nd.name = nd.label = label
        return nd.outputs[0]

    def mix(self, fac, a, b, blend="MIX"):
        nd = self.n.new("ShaderNodeMix")
        nd.data_type = "RGBA"
        nd.blend_type = blend
        nd.clamp_result = True
        sock = lambda name, idx: [s for s in nd.inputs if s.name == name and s.type == "RGBA"][0]
        self._in(nd.inputs[0], fac)
        self._in(sock("A", 0), a)
        self._in(sock("B", 0), b)
        return [s for s in nd.outputs if s.type == "RGBA"][0]

    def math(self, op, a, b=0.0, clamp=False):
        nd = self.n.new("ShaderNodeMath")
        nd.operation = op
        nd.use_clamp = clamp
        self._in(nd.inputs[0], a)
        self._in(nd.inputs[1], b)
        return nd.outputs[0]

    def ramp(self, fac, stops):
        """Colour ramp from [(pos, hex), ...]."""
        nd = self.n.new("ShaderNodeValToRGB")
        els = nd.color_ramp.elements
        while len(els) > 1:
            els.remove(els[-1])
        els[0].position, els[0].color = stops[0][0], (*hex_to_lin(stops[0][1]), 1)
        for pos, c in stops[1:]:
            e = els.new(pos)
            e.color = (*hex_to_lin(c), 1)
        self._in(nd.inputs[0], fac)
        return nd.outputs[0]

    def _in(self, sock, v):
        if hasattr(v, "is_output") or hasattr(v, "links"):
            self.l.new(v, sock)
        elif isinstance(v, str):
            sock.default_value = (*hex_to_lin(v), 1)
        else:
            sock.default_value = v

    def noise(self, scale, detail=4.0, rough=0.55, coord=None, distortion=0.0, w=None):
        nd = self.n.new("ShaderNodeTexNoise")
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        nd.inputs["Roughness"].default_value = rough
        nd.inputs["Distortion"].default_value = distortion
        if coord is not None:
            self.link(coord, nd.inputs["Vector"])
        return nd.outputs["Fac"]

    def coords(self, scale=(1, 1, 1)):
        tc = self.n.new("ShaderNodeTexCoord")
        mp = self.n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale
        self.link(tc.outputs["Object"], mp.inputs["Vector"])
        return mp.outputs["Vector"]

    def ao(self, distance=0.12, samples=16):
        nd = self.n.new("ShaderNodeAmbientOcclusion")
        nd.samples = samples
        nd.only_local = True
        nd.inputs["Distance"].default_value = distance
        return nd.outputs["AO"]

    def edges(self, radius=0.006, gain=6.0, samples=8):
        """0 on flat areas, toward 1 on convex edges (Cycles bevel trick)."""
        bv = self.n.new("ShaderNodeBevel")
        bv.samples = samples
        bv.inputs["Radius"].default_value = radius
        geo = self.n.new("ShaderNodeNewGeometry")
        dot = self.n.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        self.link(bv.outputs[0], dot.inputs[0])
        self.link(geo.outputs["Normal"], dot.inputs[1])
        inv = self.math("SUBTRACT", 1.0, dot.outputs["Value"])
        return self.math("MULTIPLY", inv, gain, clamp=True)

    def finish(self, color, rough, metal, emit=None, emit_strength=0.0, alpha=1.0):
        out = self.n.get("Material Output")
        bsdf = self.n.get("Principled BSDF")
        # Named sockets the baker reads.
        c = self.n.new("ShaderNodeMix")
        c.data_type = "RGBA"
        c.name = c.label = "COLOR"
        c.inputs[0].default_value = 0.0
        self._in([s for s in c.inputs if s.name == "A" and s.type == "RGBA"][0], color)
        col_out = [s for s in c.outputs if s.type == "RGBA"][0]
        self.link(col_out, bsdf.inputs["Base Color"])

        m = self.n.new("ShaderNodeMath")
        m.operation = "ADD"
        m.name = m.label = "METAL"
        self._in(m.inputs[0], metal)
        m.inputs[1].default_value = 0.0
        self.link(m.outputs[0], bsdf.inputs["Metallic"])

        self._in(bsdf.inputs["Roughness"], rough)

        e = self.n.new("ShaderNodeMix")
        e.data_type = "RGBA"
        e.name = e.label = "EMIT"
        e.inputs[0].default_value = 0.0
        self._in([s for s in e.inputs if s.name == "A" and s.type == "RGBA"][0], emit if emit is not None else "#000000")
        self.link([s for s in e.outputs if s.type == "RGBA"][0], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_strength
        bsdf.inputs["Alpha"].default_value = alpha
        return bsdf


def hex_to_lin(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def _new(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat, _G(mat)


def tone(c, kind="paint"):
    """Map a prop colour onto the anime palette (no-op in the gritty style).
    Near-blacks and gunmetal become a deep warm slate, mid greys slate,
    light greys warm cream (neutral silver for metal), so the render's
    violet stays in the sky and neon; saturated colours get a little
    more saturation, and every dark is lifted so the cel shading has a
    readable flat colour to work with. `kind`: paint, metal, dark (tyres,
    rubber: kept darker), wood, organic (mushrooms: lift only)."""
    if not ANIME or not isinstance(c, str):
        return c
    h = c.lstrip("#")
    r, gr, b = (int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))
    hue, s, v = colorsys.rgb_to_hsv(r, gr, b)
    if kind == "organic":
        s, v = min(1.0, s * 1.08), 0.08 + v * 0.94
    elif kind == "dark":
        hue, s, v = 0.62, 0.1, 0.13 + v * 0.65
    elif s < 0.1 or v < 0.1 or (s < 0.4 and v < 0.3):
        if v < 0.3:
            hue, s, v = 0.06, 0.12, 0.27 + v * 0.55
        elif v < 0.72:
            hue, s, v = 0.6, 0.1, min(1.0, v * 1.0 + 0.08)
        elif kind == "metal":
            hue, s, v = 0.6, 0.04, min(1.0, v * 1.02 + 0.03)
        else:
            hue, s, v = 0.09, max(s, 0.07), min(1.0, v * 1.02 + 0.02)
    else:
        if kind == "wood":
            # Honey-warm: nudge toward orange, brighten the dark browns.
            hue = hue + (0.07 - hue) * 0.25 if hue < 0.16 else hue
            s, v = min(1.0, s * 1.05), 0.1 + v * 0.95
        else:
            s, v = min(1.0, s * 1.1), min(1.0, 0.08 + v * 0.98)
    r, gr, b = colorsys.hsv_to_rgb(hue % 1.0, s, v)
    return "#%02x%02x%02x" % tuple(round(x * 255) for x in (r, gr, b))


def lighten(c, amt=0.2):
    """Mix a hex colour toward white (anime edge highlights)."""
    h = c.lstrip("#")
    rgb = [int(h[i : i + 2], 16) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(round(x + (255 - x) * amt) for x in rgb)


def darken(c, amt=0.2, toward="#2a2428"):
    h, t = c.lstrip("#"), toward.lstrip("#")
    a = [int(h[i : i + 2], 16) for i in (0, 2, 4)]
    b = [int(t[i : i + 2], 16) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(round(x + (y - x) * amt) for x, y in zip(a, b))


def _soft(g, base, color, wear=0.35, edge=0.3):
    """Anime finish: a soft lighter rim on convex edges (like a drawn
    highlight), and a couple of very faint, large wear patches."""
    if edge:
        base = g.mix(g.math("MULTIPLY", g.edges(0.008, 4.0), edge), base, lighten(color, 0.35))
    if wear:
        st = g.noise(2.2, detail=1.5, rough=0.4)
        st = g.math("MULTIPLY", g.math("SUBTRACT", st, 0.55, clamp=True), 0.6 * wear, clamp=True)
        base = g.mix(st, base, darken(color, 0.35, "#5a4e4a"))
    if INKED:
        base = _ink(g, base, wear)
    return _grime(g, base, 0.06, 0.5)


def _ink(g, base, wear=0.35):
    """Hand-drawn ink baked into the colour: dark lines along edges and
    creases, sparse diagonal hatching in recessed areas, and (if worn) a
    few short scuff strokes. Kept light: the renderer adds its own outlines
    and shadow hatching."""
    s = INK_SCALE
    # Edge lines: where the surface turns within the line width. More
    # samples and hard thresholds keep them crisp rather than smudgy.
    line = g.math("GREATER_THAN", g.edges(0.012 * s, 8.0, samples=24), 0.35)
    # Crease and seam lines: very short-range occlusion, so they hug the
    # seam instead of spreading into a soft halo.
    crease = g.math("LESS_THAN", g.ao(0.012 * s, samples=64), 0.45)
    ink = g.math("MAXIMUM", line, crease)
    # Hatching: thin diagonal strokes, only where occluded, broken up.
    tc = g.n.new("ShaderNodeTexCoord")
    sep = g.n.new("ShaderNodeSeparateXYZ")
    g.link(tc.outputs["Object"], sep.inputs[0])
    diag = g.math("ADD", g.math("ADD", sep.outputs["X"], sep.outputs["Y"]), sep.outputs["Z"])
    stripes = g.math("GREATER_THAN", g.math("SINE", g.math("MULTIPLY", diag, 2 * math.pi / (0.022 * s))), 0.6)
    shade = g.math("GREATER_THAN", g.math("SUBTRACT", 1.0, g.ao(min(0.2 * s, 0.15), samples=32)), 0.2)
    # ...and on undersides, which the night lighting always leaves in shadow.
    geo = g.n.new("ShaderNodeNewGeometry")
    nz = g.n.new("ShaderNodeSeparateXYZ")
    g.link(geo.outputs["Normal"], nz.inputs[0])
    shade = g.math("MAXIMUM", shade, g.math("LESS_THAN", nz.outputs["Z"], -0.3))
    broken = g.math("GREATER_THAN", g.noise(3.0 / s, detail=1.0), 0.4)
    hatch = g.math("MULTIPLY", g.math("MULTIPLY", stripes, shade), broken)
    ink = g.math("MAXIMUM", ink, g.math("MULTIPLY", hatch, 0.55))
    if wear > 0.15:
        vo = g.n.new("ShaderNodeTexVoronoi")
        vo.feature = "DISTANCE_TO_EDGE"
        vo.inputs["Scale"].default_value = 5.0 / s
        g.link(g.coords((1, 6, 1)), vo.inputs["Vector"])
        sc = g.math("LESS_THAN", vo.outputs["Distance"], 0.018)
        sc = g.math("MULTIPLY", sc, g.math("GREATER_THAN", g.noise(2.0 / s, detail=1.0), 0.6))
        ink = g.math("MAXIMUM", ink, g.math("MULTIPLY", sc, 0.6))
    return g.mix(g.math("MULTIPLY", ink, 0.95), base, INK)


def _grime(g, base, ao_dist=0.12, amount=0.55, dirt="#1a1410"):
    """Darken crevices toward a dirt colour. In the anime style only a faint
    warm-slate contact shadow is left: the cel shading does the rest."""
    if ANIME:
        amount, dirt, ao_dist = amount * 0.18, "#2a2428", min(ao_dist, 0.06)
    ao = g.ao(ao_dist)
    occl = g.math("SUBTRACT", 1.0, ao)
    occl = g.math("MULTIPLY", occl, amount, clamp=True)
    return g.mix(occl, base, dirt)


def wood(name, light="#8a5a34", dark="#4a2a14", grain=14.0, along="X", worn="#c89a6a", wear=0.5, rough=0.62, varnish=0.0):
    """Boards with long grain streaks along `along`, plank-to-plank tone
    changes, darker crevices and lighter worn edges."""
    mat, g = _new(name)
    if ANIME:
        light, dark = tone(light, "wood"), tone(dark, "wood")
        across = grain * 2.6
        sc = {"X": (0.7, across, across), "Y": (across, 0.7, across), "Z": (across, across, 0.7)}[along]
        # A few soft painted grain bands, two close tones, no fine noise.
        streak = g.noise(1.0, detail=1.5, rough=0.4, coord=g.coords(sc), distortion=0.5)
        base = g.ramp(streak, [(0.44, darken(light, 0.3, dark)), (0.56, light)])
        base = _soft(g, base, light, wear * 0.25, edge=0.2 + wear * 0.3)
        g.finish(base, max(rough - varnish, 0.05), 0.0)
        return mat
    across = grain * 2.6
    sc = {"X": (0.7, across, across), "Y": (across, 0.7, across), "Z": (across, across, 0.7)}[along]
    streak = g.noise(1.0, detail=8, rough=0.62, coord=g.coords(sc), distortion=0.9)
    fine = g.noise(3.0, detail=4, rough=0.5, coord=g.coords(tuple(v * 3 for v in sc)))
    patch = g.noise(2.2, detail=2, rough=0.4)
    f = g.math("ADD", g.math("MULTIPLY", streak, 0.7), g.math("MULTIPLY", fine, 0.15))
    f = g.math("ADD", f, g.math("MULTIPLY", patch, 0.3))
    base = g.ramp(f, [(0.38, dark), (0.66, light)])
    edge = g.edges(0.008, 5.0)
    base = g.mix(g.math("MULTIPLY", edge, wear), base, worn)
    base = _grime(g, base, 0.1, 0.6)
    r = g.math("ADD", rough, g.math("MULTIPLY", streak, 0.12))
    if varnish:
        r = g.math("SUBTRACT", r, varnish, clamp=True)
    g.finish(base, r, 0.0)
    return mat


def paint(name, color, under="#7c7f86", rough=0.45, wear=0.6, metal_under=True, chips=0.35, dirt=0.55):
    """Painted metal/wood: chipped on edges to `under`, grimy in corners."""
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        g.finish(_soft(g, c, c, wear * 0.3, edge=0.3), rough, 0.0)
        return mat
    edge = g.edges(0.007, 6.0)
    n = g.noise(38.0, detail=8, rough=0.7)
    chip = g.math("MULTIPLY", edge, g.math("ADD", n, chips))
    chip = g.math("GREATER_THAN", g.math("MULTIPLY", chip, wear), 0.45)
    speck = g.noise(4.0, detail=5)
    base = g.mix(g.math("MULTIPLY", speck, 0.12), color, "#000000")
    base = g.mix(chip, base, under)
    base = _grime(g, base, 0.12, dirt)
    r = g.mix(chip, (rough, rough, rough, 1), (0.35, 0.35, 0.35, 1))
    rr = g.n.new("ShaderNodeRGBToBW")
    g.link(r, rr.inputs[0])
    metal = g.math("MULTIPLY", chip, 1.0 if metal_under else 0.0)
    g.finish(base, rr.outputs[0], metal)
    return mat


def plastic(name, color, rough=0.5, dirt=0.4, scuff=0.25):
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        g.finish(_soft(g, c, c, dirt * 0.25, edge=0.18 + scuff * 0.4), rough, 0.0)
        return mat
    n = g.noise(25.0, detail=6)
    base = g.mix(g.math("MULTIPLY", g.edges(0.006, 4), scuff), color, "#e8e4dc")
    base = _grime(g, base, 0.1, dirt)
    r = g.math("ADD", rough, g.math("MULTIPLY", n, 0.12))
    g.finish(base, r, 0.0)
    return mat


def vinyl(name, color, rough=0.32):
    """Glossy upholstery with slight wrinkle darkening."""
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        g.finish(_soft(g, c, c, 0.1, edge=0.25), rough, 0.0)
        return mat
    n = g.noise(9.0, detail=3, rough=0.4, distortion=0.6)
    base = g.mix(g.math("MULTIPLY", n, 0.25), color, "#000000")
    base = _grime(g, base, 0.06, 0.5)
    r = g.math("ADD", rough, g.math("MULTIPLY", n, 0.15))
    g.finish(base, r, 0.0)
    return mat


def metal(name, color="#c8ccd2", rough=0.18, dirt=0.35, smudge=0.15):
    """Bare metal: chrome, steel, brass, copper."""
    mat, g = _new(name)
    if ANIME:
        c = tone(color, "metal")
        g.finish(_soft(g, c, c, dirt * 0.15, edge=0.35), rough, 1.0)
        return mat
    n = g.noise(14.0, detail=5)
    base = _grime(g, color, 0.08, dirt, "#2a241c")
    r = g.math("ADD", rough, g.math("MULTIPLY", n, smudge))
    g.finish(base, r, 1.0)
    return mat


def glass(name, color="#1a2a22", rough=0.06):
    """Opaque stylised glass: dark, glossy, faint grime."""
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        g.finish(_soft(g, c, c, 0.0, edge=0.3), rough, 0.0)
        return mat
    base = _grime(g, color, 0.05, 0.3)
    g.finish(base, rough, 0.0)
    return mat


def rubber(name, color="#151416", rough=0.8):
    mat, g = _new(name)
    if ANIME:
        c = tone(color, "dark")
        g.finish(_soft(g, c, c, 0.0, edge=0.15), rough, 0.0)
        return mat
    base = _grime(g, color, 0.05, 0.2)
    g.finish(base, rough, 0.0)
    return mat


def paper(name, color="#efe4cc", ink=None, rough=0.9, age=0.35):
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        n = g.noise(3.0, detail=1.5)
        base = g.mix(g.math("MULTIPLY", n, age * 0.3), c, darken(c, 0.4, "#d8b088"))
        g.finish(_grime(g, base, 0.05, 0.3), rough, 0.0)
        return mat
    n = g.noise(6.0, detail=5)
    base = g.mix(g.math("MULTIPLY", n, age), color, "#b89a6a")
    base = _grime(g, base, 0.05, 0.3)
    g.finish(base, rough, 0.0)
    return mat


def flat(name, color, rough=0.5, metal_=0.0):
    """Plain colour (labels, buttons, small parts)."""
    mat, g = _new(name)
    color = tone(color)
    g.finish(color, rough, metal_)
    return mat


def neon(name, color, strength=6.0):
    """Self-lit tube/LED/screen. Strength is restored after baking."""
    mat, g = _new(name)
    g.finish(color, 0.4, 0.0, emit=color, emit_strength=strength)
    mat["emit"] = strength
    return mat


def screen(name, glow="#7fd6ff", strength=2.5, scan=True):
    """CRT/LCD glass that glows with soft scanlines and a vignette."""
    mat, g = _new(name)
    tc = g.n.new("ShaderNodeTexCoord")
    sep = g.n.new("ShaderNodeSeparateXYZ")
    g.link(tc.outputs["Generated"], sep.inputs[0])
    lines = g.math("SINE", g.math("MULTIPLY", sep.outputs["Z"], 220.0))
    lines = g.math("ADD", g.math("MULTIPLY", lines, 0.18), 0.82)
    # Vignette from the centre of the generated box.
    cx = g.math("ABSOLUTE", g.math("SUBTRACT", sep.outputs["X"], 0.5))
    cz = g.math("ABSOLUTE", g.math("SUBTRACT", sep.outputs["Z"], 0.5))
    v = g.math("SUBTRACT", 1.0, g.math("MULTIPLY", g.math("MAXIMUM", cx, cz), 1.6), clamp=True)
    fac = g.math("MULTIPLY", v, lines if scan else 1.0)
    col = g.mix(fac, "#05060a", glow)
    g.finish("#0b0d12", 0.12, 0.0, emit=col, emit_strength=strength)
    mat["emit"] = strength
    return mat


# ------------------------------------------------------------------ utils

rng = random.Random(7)


def seed(s):
    rng.seed(s)


def taper_box(name, front, back, depth, location=(0, 0, 0), mat=None, bev=0.01, segs=3):
    """A box whose front (-Y) face is `front` (w, h) and back face `back`:
    CRT bodies, monitor hoods, hoppers."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        w, h = back if v.co.y > 0 else front
        v.co.x *= w
        v.co.z *= h
        v.co.y *= depth
    obj = _mesh_obj(name, bm, mat, location)
    if bev:
        bevel(obj, bev * BEVEL_SCALE, segs)
    return obj


def ring_pts(r, z=0.0, n=16, cx=0.0, cy=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z) for i in range(n)]


def prism(name, profile, width, location=(0, 0, 0), mat=None, bev=0.01, segs=3):
    """Extrude a side profile [(y, z), ...] (counter-clockwise seen from +X)
    along X by `width`, centred on x = 0: sloped consoles, wedges, ramps."""
    bm = bmesh.new()
    left = [bm.verts.new((-width / 2, y, z)) for y, z in profile]
    right = [bm.verts.new((width / 2, y, z)) for y, z in profile]
    n = len(profile)
    bm.faces.new(list(reversed(left)))
    bm.faces.new(right)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((left[i], left[j], right[j], right[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = _mesh_obj(name, bm, mat, location)
    if bev:
        bevel(obj, bev * BEVEL_SCALE, segs)
    return obj


# ------------------------------------------------------------------ cyberpunk additions
#
# Screens and decals carry their own image on a 0..1 "src" UV map. They are
# kept as separate, sharp materials in the export (mat["keep"]) instead of
# being squeezed into the baked atlas.


def panel(name, w, h, location=(0, 0, 0), rotation=(0, 0, 0), mat=None):
    """A w x h quad facing -Y (image upright when seen from the front), UV 0..1."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("src")
    v = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(v)
    for loop, co in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = co
    if f.normal.y > 0:
        f.normal_flip()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = location
    obj.rotation_euler = rotation
    if mat is not None:
        me.materials.append(mat)
    return _link(obj)


def _image_node(g, image):
    uvn = g.n.new("ShaderNodeUVMap")
    uvn.uv_map = "src"
    tex = g.n.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Linear"
    tex.extension = "EXTEND"
    g.link(uvn.outputs["UV"], tex.inputs["Vector"])
    return tex.outputs["Color"]


def screen_img(name, image, strength=2.0):
    """A lit screen showing `image` (from ui.UI.render)."""
    mat, g = _new(name)
    col = _image_node(g, image)
    g.finish("#06070b", 0.12, 0.0, emit=col, emit_strength=strength)
    mat["emit"] = strength
    mat["keep"] = image.name
    return mat


def decal(name, image, rough=0.55):
    """A printed sticker, label or sign face showing `image` (unlit)."""
    mat, g = _new(name)
    col = _image_node(g, image)
    g.finish(col, rough, 0.0)
    mat["keep"] = image.name
    return mat


def lived_in(g, base, wear=0.35, stains="#2a2018", rust="#6a3a1c"):
    """Cosy, lived-in wear: soft stains, faint drips under edges, light scuffs.
    `wear` 0..1; 0.35 is the house default (grungy but loved, not derelict).
    Returns (colour, scuff mask). Not used in the anime style."""
    if ANIME:
        return base, 0.0
    # Soft stains: large, low-contrast patches.
    st = g.noise(3.0, detail=6, rough=0.6)
    st = g.math("MULTIPLY", g.math("SUBTRACT", st, 0.55, clamp=True), 2.2 * wear, clamp=True)
    base = g.mix(st, base, stains)
    # Faint drip streaks (stretched vertically), only a few.
    co = g.coords((26, 26, 1.4))
    dr = g.noise(1.0, detail=3, rough=0.5, coord=co)
    dr = g.math("MULTIPLY", g.math("SUBTRACT", dr, 0.62, clamp=True), 2.0 * wear, clamp=True)
    base = g.mix(dr, base, rust)
    # Scuffs: fine scratch lines from stretched Voronoi edges.
    vo = g.n.new("ShaderNodeTexVoronoi")
    vo.feature = "DISTANCE_TO_EDGE"
    vo.inputs["Scale"].default_value = 46.0
    g.link(g.coords((1, 9, 1)), vo.inputs["Vector"])
    sc = g.math("LESS_THAN", vo.outputs["Distance"], 0.006)
    sc = g.math("MULTIPLY", sc, g.math("GREATER_THAN", g.noise(4.0, detail=2), 0.62))
    sc = g.math("MULTIPLY", sc, wear * 1.6, clamp=True)
    base = g.mix(g.math("MULTIPLY", sc, 0.22), base, "#d8d2c8")
    return base, sc


def shell(name, color, rough=0.42, wear=0.35, under="#8a8c92", metallic_under=True, clear=0.0):
    """Painted metal or moulded plastic casing with cosy wear: chipped edges,
    soft stains, faint drips, light scuffs, darker crevices."""
    mat, g = _new(name)
    if ANIME:
        c = tone(color)
        g.finish(_soft(g, c, c, wear * 0.3, edge=0.3), max(rough - clear, 0.05), 0.0)
        return mat
    edge = g.edges(0.007, 6.0)
    n = g.noise(38.0, detail=8, rough=0.7)
    chip = g.math("MULTIPLY", edge, g.math("ADD", n, 0.3))
    chip = g.math("GREATER_THAN", g.math("MULTIPLY", chip, wear * 1.6), 0.55)
    base = g.mix(chip, color, under)
    base, sc = lived_in(g, base, wear)
    base = _grime(g, base, 0.12, 0.45)
    r = g.math("ADD", g.math("SUBTRACT", rough, clear), g.math("MULTIPLY", g.noise(9.0, detail=4), 0.14))
    r = g.math("ADD", r, g.math("MULTIPLY", sc, 0.2))
    g.finish(base, r, g.math("MULTIPLY", chip, 1.0 if metallic_under else 0.0))
    return mat


def neon_tube(name, points, mat, radius=0.006, closed=False, straight=False):
    """A neon tube along a path (edge outlines, signs)."""
    if straight:
        return poly_tube(name, points, radius, mat, bevel_res=2)
    return tube(name, points, radius, mat, resolution=8, bevel_res=1, closed=closed)


def rounded_rect_pts(cx, cz, w, h, r, y=0.0, n=4):
    """Points around a rounded rectangle in the XZ plane at depth y (for neon outlines)."""
    pts = []
    for (sx, sz, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ccx, ccz = cx + sx * (w / 2 - r), cz + sz * (h / 2 - r)
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((ccx + r * math.cos(a), y, ccz + r * math.sin(a)))
    return pts


def wrap(name, radius, height, location=(0, 0, 0), arc=360.0, mat=None, segs=24, facing=-90.0):
    """A printed label wrapped around a cylinder (bottles, cans): `arc`
    degrees centred on `facing` (-90 = toward -Y), UV 0..1 across the arc."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("src")
    a0 = math.radians(facing - arc / 2)
    cols = []
    for i in range(segs + 1):
        a = a0 + math.radians(arc) * i / segs
        x, y = radius * math.cos(a), radius * math.sin(a)
        cols.append((bm.verts.new((x, y, -height / 2)), bm.verts.new((x, y, height / 2))))
    for i in range(segs):
        (b0, t0), (b1, t1) = cols[i], cols[i + 1]
        f = bm.faces.new((b0, b1, t1, t0))
        for loop, co in zip(f.loops, ((i / segs, 0), ((i + 1) / segs, 0), ((i + 1) / segs, 1), (i / segs, 1))):
            loop[uv].uv = co
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    # Normals must point outward.
    me.update()
    p = me.polygons[0]
    if p.normal.dot(p.center.normalized()) < 0:
        me.flip_normals()
    for poly in me.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    obj.location = location
    if mat is not None:
        me.materials.append(mat)
    return _link(obj)
