"""
UI graphics for screens, signs and decals, drawn and rendered inside Blender.

    img = ui.UI("eq", 512, 256, bg="#05060c")
    img.rect(0, 0, 512, 40, "#ff2a8a")
    img.text("NOW PLAYING", 16, 20, 22, "#7ff6ff")
    image = img.render(dots=4, scan=0.2)

Coordinates are pixels from the top-left. Everything is flat colour
(emission, Standard view transform), so colours come out exactly as given.
`render` can post-process the result into a dot-matrix or LED look, and
returns a packed bpy image that kit materials can use.
"""

from __future__ import annotations

import math
import os
import tempfile

import bpy
import numpy as np

import kit

_FONT_CACHE = {}


def _font(path):
    if path is None:
        return None
    if path not in _FONT_CACHE:
        _FONT_CACHE[path] = bpy.data.fonts.load(path, check_existing=True)
    return _FONT_CACHE[path]


class UI:
    def __init__(self, name, w, h, bg="#000000"):
        self.name, self.w, self.h = name, w, h
        self.scene = bpy.data.scenes.new("UI_" + name)
        s = self.scene
        s.render.engine = "BLENDER_EEVEE"
        s.render.resolution_x, s.render.resolution_y = w, h
        s.render.resolution_percentage = 100
        s.render.film_transparent = False
        s.view_settings.view_transform = "Standard"
        s.view_settings.look = "None"
        s.render.image_settings.file_format = "PNG"
        world = bpy.data.worlds.new("UIw_" + name)
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (*kit.hex_to_lin(bg), 1)
        s.world = world
        cam = bpy.data.objects.new("UIcam_" + name, bpy.data.cameras.new("UIcam_" + name))
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = max(w, h)
        cam.location = (w / 2, -h / 2, 50)
        cam.data.clip_end = 200
        s.collection.objects.link(cam)
        s.camera = cam
        self._mats = {}
        self._z = 0.0

    # -- drawing -------------------------------------------------------

    def _mat(self, color, strength=1.0):
        key = (color, strength)
        if key not in self._mats:
            m = bpy.data.materials.new(f"UI_{self.name}_{color}")
            m.use_nodes = True
            nt = m.node_tree
            for n in list(nt.nodes):
                nt.nodes.remove(n)
            out = nt.nodes.new("ShaderNodeOutputMaterial")
            em = nt.nodes.new("ShaderNodeEmission")
            em.inputs["Color"].default_value = (*kit.hex_to_lin(color), 1)
            em.inputs["Strength"].default_value = strength
            nt.links.new(em.outputs[0], out.inputs["Surface"])
            self._mats[key] = m
        return self._mats[key]

    def _add(self, name, data, color, x, y):
        self._z += 0.01  # later shapes draw on top
        obj = bpy.data.objects.new(f"UI_{self.name}_{name}", data)
        obj.location = (x, -y, self._z)
        data.materials.append(self._mat(color))
        self.scene.collection.objects.link(obj)
        return obj

    def poly(self, pts, color):
        """Filled polygon from [(x, y), ...] in pixels."""
        me = bpy.data.meshes.new("UIpoly")
        me.from_pydata([(px, -py, 0) for px, py in pts], [], [list(range(len(pts)))])
        self._add("poly", me, color, 0, 0)

    def rect(self, x, y, w, h, color):
        self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], color)

    def frame(self, x, y, w, h, t, color):
        self.rect(x, y, w, t, color)
        self.rect(x, y + h - t, w, t, color)
        self.rect(x, y, t, h, color)
        self.rect(x + w - t, y, t, h, color)

    def circle(self, cx, cy, r, color, n=32):
        self.poly([(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)], color)

    def chevron(self, x, y, size, color, direction="left", thick=0.35):
        """A '<' or '>' arrowhead of height `size` with its tip at (x, y)."""
        s = size / 2
        t = size * thick
        d = -1 if direction == "left" else 1
        self.poly([(x, y), (x - d * s, y - s), (x - d * s - d * t, y - s), (x - d * t, y), (x - d * s - d * t, y + s), (x - d * s, y + s)], color)

    def stripes(self, x, y, w, h, a, b, width=20):
        """Diagonal hazard stripes in a rectangle."""
        self.rect(x, y, w, h, a)
        i = -h
        while i < w:
            x0 = x + i
            pts = [(x0, y + h), (x0 + width, y + h), (x0 + width + h, y), (x0 + h, y)]
            clipped = [(min(max(px, x), x + w), py) for px, py in pts]
            self.poly(clipped, b)
            i += width * 2

    def text(self, body, x, y, size, color, align="LEFT", font=None, spacing=1.0):
        """Text with its left/centre/right edge at x and vertical centre at y."""
        cu = bpy.data.curves.new("UItext", "FONT")
        cu.body = body
        cu.size = size
        cu.align_x = align
        cu.align_y = "CENTER"
        cu.space_character = spacing
        f = _font(font)
        if f:
            cu.font = f
        self._add("text", cu, color, x, y)

    def bars(self, x, y, w, h, values, color, peak=None, gap=0.25):
        """Equaliser bars from the bottom of a box; values are 0..1."""
        n = len(values)
        bw = w / n
        for i, v in enumerate(values):
            bh = max(2, h * v)
            self.rect(x + i * bw + bw * gap / 2, y + h - bh, bw * (1 - gap), bh, color)
            if peak:
                self.rect(x + i * bw + bw * gap / 2, y + h - bh - 6, bw * (1 - gap), 3, peak)

    # -- icons (simple flat pictograms) --------------------------------

    def bowl(self, cx, cy, s, color, steam=None, rim=None):
        """A ramen bowl seen from the side, s = width; optional steam wisps."""
        n = 16
        pts = [(cx - s / 2, cy)] + [(cx - s / 2 * math.cos(math.pi * i / n), cy + s * 0.42 * math.sin(math.pi * i / n)) for i in range(1, n)] + [(cx + s / 2, cy)]
        self.poly(pts, color)
        self.rect(cx - s * 0.2, cy + s * 0.4, s * 0.4, s * 0.07, color)
        if rim:
            self.rect(cx - s / 2 - s * 0.03, cy - s * 0.05, s * 1.06, s * 0.06, rim)
        if steam:
            for i, dx in enumerate((-0.2, 0.0, 0.2)):
                x = cx + dx * s
                for j in range(6):
                    self.circle(x + math.sin(j * 1.1 + i) * s * 0.04, cy - s * 0.12 - j * s * 0.07, s * 0.025, steam, n=10)

    def cat(self, cx, cy, s, color, eyes="#000000"):
        """A round cat face with ears."""
        self.circle(cx, cy, s * 0.42, color)
        self.poly([(cx - s * 0.38, cy - s * 0.12), (cx - s * 0.32, cy - s * 0.52), (cx - s * 0.08, cy - s * 0.34)], color)
        self.poly([(cx + s * 0.38, cy - s * 0.12), (cx + s * 0.32, cy - s * 0.52), (cx + s * 0.08, cy - s * 0.34)], color)
        self.circle(cx - s * 0.15, cy - s * 0.02, s * 0.06, eyes, n=12)
        self.circle(cx + s * 0.15, cy - s * 0.02, s * 0.06, eyes, n=12)
        self.poly([(cx - s * 0.05, cy + s * 0.1), (cx + s * 0.05, cy + s * 0.1), (cx, cy + s * 0.16)], eyes)

    def cloud_rain(self, cx, cy, s, color, drops):
        for dx, dy, r in ((-0.22, 0.05, 0.2), (0.0, -0.08, 0.27), (0.22, 0.05, 0.2)):
            self.circle(cx + dx * s, cy + dy * s, r * s, color)
        self.rect(cx - s * 0.42, cy + s * 0.05, s * 0.84, s * 0.2, color)
        for i in range(4):
            x = cx - s * 0.3 + i * s * 0.2
            self.poly([(x, cy + s * 0.35), (x + s * 0.04, cy + s * 0.35), (x - s * 0.04, cy + s * 0.6), (x - s * 0.08, cy + s * 0.6)], drops)

    def bottle_icon(self, cx, cy, s, color):
        self.rect(cx - s * 0.14, cy - s * 0.1, s * 0.28, s * 0.6, color)
        self.rect(cx - s * 0.06, cy - s * 0.45, s * 0.12, s * 0.37, color)
        self.circle(cx, cy - s * 0.1, s * 0.14, color)

    def arrow(self, x, y, size, color, direction="left"):
        d = -1 if direction == "left" else 1
        self.poly([(x, y), (x - d * size * 0.5, y - size * 0.45), (x - d * size * 0.5, y - size * 0.18), (x - d * size, y - size * 0.18), (x - d * size, y + size * 0.18), (x - d * size * 0.5, y + size * 0.18), (x - d * size * 0.5, y + size * 0.45)], color)

    # -- output --------------------------------------------------------

    def render(self, dots=0, scan=0.0, glow=0.0, noise=0.0, colorspace="sRGB"):
        """Render to a packed image.

        dots:  cell size in px; the image becomes round LED dots (dot matrix)
        scan:  0..1 strength of horizontal scanlines
        glow:  0..1 soft bloom baked into the image (makes screens feel lit)
        noise: 0..1 static/grain
        """
        path = os.path.join(tempfile.gettempdir(), f"ui_{self.name}.png")
        self.scene.render.filepath = path
        bpy.ops.render.render(write_still=True, scene=self.scene.name)
        img = bpy.data.images.load(path, check_existing=False)
        img.name = "UIimg_" + self.name
        img.colorspace_settings.name = colorspace
        w, h = img.size
        px = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        a = px.reshape(h, w, 4)
        rgb = a[:, :, :3]
        if dots:
            c = int(dots)
            hh, ww = (h // c) * c, (w // c) * c
            cells = rgb[:hh, :ww].reshape(hh // c, c, ww // c, c, 3).mean(axis=(1, 3))
            yy, xx = np.mgrid[0:c, 0:c] + 0.5
            d = np.sqrt((xx - c / 2) ** 2 + (yy - c / 2) ** 2) / (c / 2)
            mask = np.clip((0.95 - d) / 0.3, 0, 1)[None, :, None, :, None]
            up = cells[:, None, :, None, :] * mask
            out = rgb.copy()
            out[:hh, :ww] = up.reshape(hh, ww, 3)
            # Unlit dots stay faintly visible, like a real LED panel.
            ghost = (1 - mask) * 0 + mask * 0.06
            out[:hh, :ww] = np.maximum(out[:hh, :ww], np.broadcast_to(ghost, (hh // c, c, ww // c, c, 1)).reshape(hh, ww, 1) * np.array([0.3, 0.32, 0.4]))
            rgb = out
        if glow:
            k = max(2, int(min(w, h) * 0.02))
            blur = rgb.copy()
            for _ in range(3):
                blur = (np.roll(blur, k, 0) + np.roll(blur, -k, 0) + np.roll(blur, k, 1) + np.roll(blur, -k, 1) + blur) / 5
            rgb = np.clip(rgb + blur * glow, 0, 1)
        if scan:
            rows = (np.arange(h) % 3 == 0)[:, None, None]
            rgb = np.where(rows, rgb * (1 - scan), rgb)
        if noise:
            rng = np.random.default_rng(len(self.name))
            rgb = np.clip(rgb + (rng.random((h, w, 1)) - 0.5) * noise * 0.25, 0, 1)
        a[:, :, :3] = rgb
        a[:, :, 3] = 1.0
        img.pixels.foreach_set(a.ravel())
        img.pack()
        self.dispose()
        return img

    def dispose(self):
        for obj in list(self.scene.collection.objects):
            data = obj.data
            bpy.data.objects.remove(obj)
            if isinstance(data, bpy.types.Mesh):
                bpy.data.meshes.remove(data)
            elif isinstance(data, bpy.types.Curve):
                bpy.data.curves.remove(data)
            elif isinstance(data, bpy.types.Camera):
                bpy.data.cameras.remove(data)
        for m in self._mats.values():
            bpy.data.materials.remove(m)
        bpy.data.worlds.remove(self.scene.world)
        bpy.data.scenes.remove(self.scene)


def font_path(name):
    """Blender's bundled fonts (OFL/Bitstream), safe to bake into textures."""
    base = os.path.join(os.path.dirname(bpy.app.binary_path), bpy.app.version_string[:3], "datafiles", "fonts")
    p = os.path.join(base, name)
    return p if os.path.exists(p) else None


JA = font_path("Noto Sans CJK Regular.woff2")  # OFL, bundled with Blender
MONO = font_path("DejaVuSansMono.woff2")
