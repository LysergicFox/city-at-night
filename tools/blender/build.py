"""
Build props: run each prop script, join, unwrap, bake, export .glb.

    blender -b --factory-startup --python tools/blender/build.py -- <set> [name ...] [--preview DIR] [--toon] [--out DIR]

Usually run through `npm run models -- <set> [name ...]` (tools/blender/run.mjs).
Output: public/models/<set>/<name>.glb, one material and one draw call each.
--preview DIR renders a check image per prop; with --toon it approximates the
site's anime look (cel-shaded albedo, flat glow, ink outline). --out DIR exports
somewhere other than public/models/<set>, for before/after comparisons.
"""

from __future__ import annotations

import importlib.util
import json
import math
import os
import sys
import time
import zlib

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import kit  # noqa: E402

PX_PER_M = 560  # texel density target
MIN_TEX, MAX_TEX = 256, 2048


def log(*a):
    print("[props]", *a, flush=True)


# ------------------------------------------------------------------ join


def join_all(name):
    """Apply modifiers, convert curves/text, and join everything into one mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    parts = []
    for obj in list(bpy.context.scene.objects):
        if obj.type not in {"MESH", "CURVE", "FONT"} or obj.hide_render:
            continue
        me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(obj.matrix_world)
        part = bpy.data.objects.new(obj.name + "_baked", me)
        bpy.context.scene.collection.objects.link(part)
        parts.append(part)
    for obj in list(bpy.context.scene.objects):
        if obj not in parts:
            bpy.data.objects.remove(obj)
    # Every part gets exactly one "src" UV map: screens and decals keep the
    # 0..1 map they were built with; everything else gets an empty one.
    for p in parts:
        keep = p.data.uv_layers.get("src")
        for layer in list(p.data.uv_layers):
            if layer != keep:
                p.data.uv_layers.remove(layer)
        if not p.data.uv_layers:
            p.data.uv_layers.new(name="src")
    with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts, selected_objects=parts):
        bpy.ops.object.join()
    obj = parts[0]
    obj.name = obj.data.name = name
    bake_uv = obj.data.uv_layers.new(name="bake")
    obj.data.uv_layers.active = bake_uv
    return obj


def unwrap(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.006, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def tex_size(obj):
    area = sum(p.area for p in obj.data.polygons)
    want = math.sqrt(area) * PX_PER_M * 1.25
    size = MIN_TEX
    while size < want and size < MAX_TEX:
        size *= 2
    return size


# ------------------------------------------------------------------ bake


def _source(mat, channel):
    """Socket (or constant) feeding `channel` of a kit material."""
    n = mat.node_tree.nodes
    if channel == "color":
        return [s for s in n["COLOR"].outputs if s.type == "RGBA"][0]
    if channel == "metal":
        return n["METAL"].outputs[0]
    if channel == "emit":
        return [s for s in n["EMIT"].outputs if s.type == "RGBA"][0]
    if channel == "rough":
        sock = n["Principled BSDF"].inputs["Roughness"]
        return sock.links[0].from_socket if sock.links else sock.default_value


def bake_channel(obj, channel, image, emit_scale=None):
    mats = [s.material for s in obj.material_slots if s.material]
    temp = []
    for mat in mats:
        nt = mat.node_tree
        out = nt.nodes["Material Output"]
        em = nt.nodes.new("ShaderNodeEmission")
        src = _source(mat, channel)
        if channel == "emit" and emit_scale is not None:
            # Normalise each material's glow against the prop's strongest one.
            k = mat.get("emit", 0.0) / emit_scale if emit_scale else 0.0
            mul = nt.nodes.new("ShaderNodeMix")
            mul.data_type = "RGBA"
            mul.blend_type = "MULTIPLY"
            mul.inputs[0].default_value = 1.0
            a = [s for s in mul.inputs if s.name == "A" and s.type == "RGBA"][0]
            b = [s for s in mul.inputs if s.name == "B" and s.type == "RGBA"][0]
            nt.links.new(src, a)
            b.default_value = (k, k, k, 1)
            src = [s for s in mul.outputs if s.type == "RGBA"][0]
            temp.append(mul)
        if hasattr(src, "is_output"):
            nt.links.new(src, em.inputs["Color"])
        else:
            em.inputs["Color"].default_value = (src, src, src, 1)
        em.inputs["Strength"].default_value = 1.0
        prev = out.inputs["Surface"].links[0].from_socket
        nt.links.new(em.outputs[0], out.inputs["Surface"])
        img = nt.nodes.new("ShaderNodeTexImage")
        img.image = image
        nt.nodes.active = img
        temp.append((mat, em, img, prev))
    bpy.ops.object.bake(type="EMIT", margin=8, margin_type="EXTEND", use_clear=True)
    for t in temp:
        if isinstance(t, tuple):
            mat, em, img, prev = t
            nt = mat.node_tree
            nt.links.new(prev, nt.nodes["Material Output"].inputs["Surface"])
            nt.nodes.remove(em)
            nt.nodes.remove(img)
        else:
            t.id_data.nodes.remove(t)


def bake(obj, name, size):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.render.bake.margin = 8
    bpy.context.view_layer.objects.active = obj
    for o in scene.objects:
        o.select_set(o == obj)

    mats = [s.material for s in obj.material_slots if s.material]
    emit_max = max([m.get("emit", 0.0) for m in mats] + [0.0])

    def img(suffix, color=True):
        im = bpy.data.images.new(f"{name}_{suffix}", size, size, alpha=False)
        im.colorspace_settings.name = "sRGB" if color else "Non-Color"
        return im

    out = {"color": img("color"), "rough": img("rough", False), "metal": img("metal", False)}
    t0 = time.time()
    bake_channel(obj, "color", out["color"])
    bake_channel(obj, "rough", out["rough"])
    bake_channel(obj, "metal", out["metal"])
    if emit_max > 0:
        out["emit"] = img("emit")
        bake_channel(obj, "emit", out["emit"], emit_scale=emit_max)
    log(f"{name}: baked {size}px in {time.time() - t0:.1f}s")
    return out, emit_max


def final_material(obj, name, imgs, emit_max):
    """Replace the kit materials with one baked material, plus one sharp
    material per kept screen/decal image (on the "src" UVs)."""
    old = [s.material for s in obj.material_slots]
    poly_mat = [old[p.material_index] if p.material_index < len(old) else None for p in obj.data.polygons]

    def uvnode(nt, layer):
        n = nt.nodes.new("ShaderNodeUVMap")
        n.uv_map = layer
        return n.outputs["UV"]

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]

    def tex(im, layer="bake"):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = im
        nt.links.new(uvnode(nt, layer), n.inputs["Vector"])
        return n

    nt.links.new(tex(imgs["color"]).outputs["Color"], bsdf.inputs["Base Color"])
    # The glTF exporter packs these two into one metallic-roughness image.
    for key, sock in (("rough", "Roughness"), ("metal", "Metallic")):
        n = tex(imgs[key])
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(n.outputs["Color"], sep.inputs[0])
        nt.links.new(sep.outputs["Red"], bsdf.inputs[sock])
    if "emit" in imgs:
        nt.links.new(tex(imgs["emit"]).outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_max

    # Sharp materials for kept images.
    kept = {}
    for m in old:
        if m is None or not m.get("keep") or m.name in kept:
            continue
        km = bpy.data.materials.new(f"{name}_{m.name}")
        km.use_nodes = True
        knt = km.node_tree
        kb = knt.nodes["Principled BSDF"]
        img = bpy.data.images[m["keep"]]
        t = knt.nodes.new("ShaderNodeTexImage")
        t.image = img
        knt.links.new(uvnode(knt, "src"), t.inputs["Vector"])
        if m.get("emit"):
            kb.inputs["Base Color"].default_value = (0.01, 0.01, 0.012, 1)
            kb.inputs["Roughness"].default_value = 0.12
            knt.links.new(t.outputs["Color"], kb.inputs["Emission Color"])
            kb.inputs["Emission Strength"].default_value = m["emit"]
        else:
            knt.links.new(t.outputs["Color"], kb.inputs["Base Color"])
            kb.inputs["Roughness"].default_value = 0.55
        kept[m.name] = km

    obj.data.materials.clear()
    obj.data.materials.append(mat)
    slot = {}
    for kname, km in kept.items():
        obj.data.materials.append(km)
        slot[kname] = len(obj.data.materials) - 1
    for p, m in zip(obj.data.polygons, poly_mat):
        p.material_index = slot.get(m.name, 0) if m is not None else 0
    # Kept materials need the src UVs; drop them only if nothing uses them.
    if not kept:
        obj.data.uv_layers.remove(obj.data.uv_layers["src"])
    return mat


# ------------------------------------------------------------------ export


def export(obj, path):
    for o in bpy.context.scene.objects:
        o.select_set(o == obj)
    opts = dict(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=88,
        export_animations=False,
        export_extras=False,
    )
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    bpy.ops.export_scene.gltf(**{k: v for k, v in opts.items() if k in known})


# ------------------------------------------------------------------ preview


def preview(obj, path):
    """A quick 3/4 render of the baked prop, for checking during development."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.film_transparent = False
    w = bpy.data.worlds.new("w") if not scene.world else scene.world
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.02, 0.05, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    lo = Vector(obj.bound_box[0])
    hi = Vector(obj.bound_box[6])
    c = (lo + hi) / 2
    r = (hi - lo).length / 2
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.lens = 50
    d = Vector((0.75, -1.4, 0.65)).normalized() * r * 3.6
    cam.location = c + d
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    for loc, col, e in (((2, -3, 4), (1, 0.8, 0.65), 900), ((-3, -1, 2), (0.55, 0.45, 1), 450), ((0, 3, 3), (1, 0.4, 0.7), 500)):
        L = bpy.data.objects.new("L", bpy.data.lights.new("L", "AREA"))
        L.data.energy = e * r * r
        L.data.color = col
        L.data.size = r * 2
        L.location = c + Vector(loc) * r
        L.rotation_euler = (c - L.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(L)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def toon_preview(obj, path):
    """Like preview(), but approximating the site's anime look: albedo on a
    two-step cel ramp, glow added flat, and an inverted-hull ink outline."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    w = scene.world or bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*kit.hex_to_lin("#3a2452"), 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.0

    def rgba(node, out=False):
        return [s for s in (node.outputs if out else node.inputs) if s.type == "RGBA"]

    def toonify(m):
        nt = m.node_tree
        n = nt.nodes
        bsdf = n["Principled BSDF"]
        base, emi = bsdf.inputs["Base Color"], bsdf.inputs["Emission Color"]
        strength = bsdf.inputs["Emission Strength"].default_value
        s2r = n.new("ShaderNodeShaderToRGB")
        nt.links.new(n.new("ShaderNodeBsdfDiffuse").outputs[0], s2r.inputs[0])
        ramp = n.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "CONSTANT"
        e = ramp.color_ramp.elements
        e[0].position, e[0].color = 0.0, (0.45, 0.38, 0.6, 1)
        e[1].position, e[1].color = 0.3, (1, 1, 1, 1)
        nt.links.new(s2r.outputs["Color"], ramp.inputs[0])
        mul = n.new("ShaderNodeMix")
        mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
        mul.inputs[0].default_value = 1.0
        nt.links.new(ramp.outputs["Color"], rgba(mul)[0])
        if base.links:
            nt.links.new(base.links[0].from_socket, rgba(mul)[1])
        else:
            rgba(mul)[1].default_value = base.default_value
        lit = rgba(mul, True)[0]
        if emi.links and strength > 0:
            k = min(strength, 2.5)
            g = n.new("ShaderNodeMix")
            g.data_type, g.blend_type = "RGBA", "MULTIPLY"
            g.inputs[0].default_value = 1.0
            nt.links.new(emi.links[0].from_socket, rgba(g)[0])
            rgba(g)[1].default_value = (k, k, k, 1)
            add = n.new("ShaderNodeMix")
            add.data_type, add.blend_type = "RGBA", "ADD"
            add.inputs[0].default_value = 1.0
            nt.links.new(lit, rgba(add)[0])
            nt.links.new(rgba(g, True)[0], rgba(add)[1])
            lit = rgba(add, True)[0]
        em = n.new("ShaderNodeEmission")
        nt.links.new(lit, em.inputs["Color"])
        nt.links.new(em.outputs[0], n["Material Output"].inputs["Surface"])

    for slot in obj.material_slots:
        if slot.material:
            toonify(slot.material)

    ink = bpy.data.materials.new("ink")
    ink.use_nodes = True
    ink.use_backface_culling = True
    nt = ink.node_tree
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*kit.hex_to_lin("#1a0f24"), 1)
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])

    lo = Vector(obj.bound_box[0])
    hi = Vector(obj.bound_box[6])
    c = (lo + hi) / 2
    r = (hi - lo).length / 2
    hull = obj.copy()
    hull.data = obj.data.copy()
    hull.data.materials.clear()
    hull.data.materials.append(ink)
    scene.collection.objects.link(hull)
    sol = hull.modifiers.new("ink", "SOLIDIFY")
    sol.thickness = r * 0.01
    sol.offset = 1.0
    sol.use_flip_normals = True
    sol.use_rim = False
    sol.material_offset = 0

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.lens = 50
    d = Vector((0.75, -1.4, 0.65)).normalized() * r * 3.6
    cam.location = c + d
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.0
    sun.rotation_euler = Vector((0.5, 0.9, -0.8)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ main


def load_prop(set_name, prop):
    path = os.path.join(HERE, "props", set_name, prop + ".py")
    spec = importlib.util.spec_from_file_location(f"props.{set_name}.{prop}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    prev_dir = out_dir = None
    toon = "--toon" in argv
    if toon:
        argv.remove("--toon")
    for flag in ("--preview", "--out"):
        if flag in argv:
            i = argv.index(flag)
            if flag == "--preview":
                prev_dir = argv[i + 1]
            else:
                out_dir = argv[i + 1]
            del argv[i : i + 2]
    set_name, names = argv[0], argv[1:]
    src_dir = os.path.join(HERE, "props", set_name)
    if not names:
        names = sorted(f[:-3] for f in os.listdir(src_dir) if f.endswith(".py") and not f.startswith("_"))
    out_dir = out_dir or os.path.join(ROOT, "public", "models", set_name)
    os.makedirs(out_dir, exist_ok=True)

    report = {}
    for prop in names:
        t0 = time.time()
        kit.reset()
        kit.seed(zlib.crc32(prop.encode()))
        kit.INK_SCALE = {"street": 1.5, "kit": 2.2}.get(set_name, 1.0)
        mod = load_prop(set_name, prop)
        mod.build(kit)
        obj = join_all(prop)
        unwrap(obj)
        size = getattr(mod, "TEX", None) or tex_size(obj)
        imgs, emit_max = bake(obj, prop, size)
        final_material(obj, prop, imgs, emit_max)
        path = os.path.join(out_dir, prop + ".glb")
        export(obj, path)
        tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
        dims = [round(v, 3) for v in obj.dimensions]
        report[prop] = {"tris": tris, "tex": size, "kb": round(os.path.getsize(path) / 1024), "size_m": dims}
        log(f"{prop}: {tris} tris, {size}px, {report[prop]['kb']} KB, {dims} m, {time.time() - t0:.1f}s")
        if prev_dir:
            os.makedirs(prev_dir, exist_ok=True)
            (toon_preview if toon else preview)(obj, os.path.join(prev_dir, prop + ".png"))
    print("REPORT " + json.dumps(report), flush=True)


main()
