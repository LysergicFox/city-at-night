"""Bookshelf module, 1.45 m: wood boards on dark steel uprights with warm
light strips under each board. Books (a few with printed Japanese-study
spines), a stack of cassettes and a little clock, a boxy robot figure and
a framed cat photo. Back to the wall (+Y)."""

import math

import ui

TEX = 1024
W, D, H = 1.45, 0.32, 1.9
BOARDS = (0.06, 0.5, 0.94, 1.38, 1.84)

SPINES = [
    ("日本語", "#c41e2e", "#fff2e0"),
    ("漢字", "#1c2a4a", "#ffd06a"),
    ("文法", "#f2ead6", "#1a1410"),
    ("単語", "#1f5a3a", "#e8ffe8"),
]


def spine_image(i):
    text, bg, fg = SPINES[i]
    u = ui.UI(f"spine{i}", 64, 320, bg=bg)
    u.rect(0, 16, 64, 6, fg)
    u.rect(0, 298, 64, 6, fg)
    for j, ch in enumerate(text):
        u.text(ch, 32, 80 + j * 62, 46, fg, align="CENTER", font=ui.JA)
    return u.render()


def clock_image():
    u = ui.UI("shelf_clock", 192, 80, bg="#05060a")
    u.text("02:14", 96, 40, 52, "#ff5a8a", align="CENTER", font=ui.MONO)
    return u.render(dots=4, glow=0.35)


def photo_image():
    u = ui.UI("shelf_photo", 160, 200, bg="#f2ead6")
    u.rect(12, 12, 136, 176, "#3a2a4a")
    u.circle(110, 60, 22, "#ffd9a0")
    u.cat(80, 140, 96, "#1a1420", eyes="#7ff6ff")
    return u.render()


def build(k):
    board = k.wood("board", light="#a8764a", dark="#6a4426", grain=12, along="X", worn="#c89a6a", wear=0.45, rough=0.55)
    steel = k.shell("steel", "#1e1d24", rough=0.42, wear=0.3, under="#8a8c92")
    warm = k.neon("warm", "#ffcc88", strength=3.5)
    cyan = k.neon("cyan", "#46e8ff", strength=5.0)
    covers = [k.flat(f"cover{i}", c, rough=0.75) for i, c in enumerate(("#8a2f1c", "#1f4a6b", "#c9a24a", "#2f5d3a", "#e8dcc2", "#5a2a5c", "#2a2a34", "#c86a3a"))]
    spines = [k.decal(f"spine{i}", spine_image(i), rough=0.7) for i in range(len(SPINES))]
    tape_cols = [k.plastic(f"tape{i}", c, rough=0.4) for i, c in enumerate(("#ff3a8a", "#46c8e8", "#ffd23a", "#f2f2f2"))]
    clock = k.screen_img("clock", clock_image(), strength=2.0)
    photo = k.decal("photo", photo_image())
    robot = k.plastic("robot", "#d8d4cc", rough=0.4, dirt=0.3)
    black = k.rubber("black", "#0b0b10")

    hw = W / 2
    back = D / 2
    for x in (-hw, hw - 0.035):
        k.box_minmax(f"upright{x:.2f}", (x, -D / 2, 0), (x + 0.035, back, H), steel, bev=0.004, segs=1)
    k.box_minmax("back_bar", (-hw, back - 0.02, 0.2), (hw, back, 0.24), steel, bev=0.003, segs=1)
    k.box_minmax("back_bar2", (-hw, back - 0.02, 1.6), (hw, back, 1.64), steel, bev=0.003, segs=1)
    for i, z in enumerate(BOARDS):
        k.box_minmax(f"board{i}", (-hw + 0.035, -D / 2, z - 0.03), (hw - 0.035, back - 0.01, z), board, bev=0.004)
        if i:
            k.box_minmax(f"strip{i}", (-hw + 0.06, -D / 2 + 0.03, z - 0.036), (hw - 0.06, -D / 2 + 0.045, z - 0.03), warm, bev=0)

    spine_left = list(range(len(SPINES)))

    def books(x0, x1, z, hmax, lean_end=True):
        x = x0
        while x < x1 - 0.03:
            w = 0.025 + k.rng.random() * 0.035
            h = hmax * (0.72 + k.rng.random() * 0.26)
            if x + w > x1:
                break
            d = 0.17 + k.rng.random() * 0.06
            k.box_minmax(f"book{x:.3f}{z}", (x, -D / 2 + 0.02, z), (x + w, -D / 2 + 0.02 + d, z + h), covers[int(k.rng.random() * len(covers))], bev=0.002, segs=1)
            if spine_left and w > 0.04 and k.rng.random() < 0.5:
                s = spine_left.pop(0)
                k.panel(f"spine{s}", w - 0.004, h * 0.86, (x + w / 2, -D / 2 + 0.0195, z + h / 2), mat=spines[s])
            x += w + 0.002
        if lean_end:
            h = hmax * 0.9
            b = k.box("leaner" + str(z), (0.035, 0.2, h), (x + 0.04, -D / 2 + 0.12, z + h / 2 * math.cos(0.3)), covers[2], rotation=(0, 0.3, 0), bev=0.002, segs=1)

    # Row 0: full of books.
    books(-hw + 0.04, hw - 0.04, BOARDS[0], 0.38, lean_end=False)
    # Row 1: books, then cassettes and the clock.
    books(-hw + 0.04, 0.15, BOARDS[1], 0.36)
    for i in range(6):
        k.box(f"cassette{i}", (0.11, 0.07, 0.017), (0.36, -0.06, BOARDS[1] + 0.0085 + i * 0.0175), tape_cols[i % 4], rotation=(0, 0, 0.05 * (i % 3 - 1)), bev=0.002, segs=1)
    k.box("clock_body", (0.12, 0.06, 0.06), (0.56, -0.08, BOARDS[1] + 0.03), black, bev=0.008)
    k.panel("clock", 0.1, 0.042, (0.56, -0.1105, BOARDS[1] + 0.032), mat=clock)
    # Row 2: robot figure and photo, then books.
    rz = BOARDS[2]
    k.box("robot_legs", (0.06, 0.04, 0.04), (-0.55, -0.05, rz + 0.02), robot, bev=0.006)
    k.box("robot_body", (0.08, 0.06, 0.07), (-0.55, -0.05, rz + 0.075), robot, bev=0.01)
    k.box("robot_head", (0.07, 0.06, 0.055), (-0.55, -0.05, rz + 0.14), robot, bev=0.012)
    for dx in (-0.016, 0.016):
        k.box(f"robot_eye{dx}", (0.012, 0.004, 0.008), (-0.55 + dx, -0.081, rz + 0.143), cyan, bev=0)
    k.cyl("robot_antenna", 0.003, 0.03, (-0.55, -0.05, rz + 0.18), black, verts=6, bev=0)
    k.box("frame", (0.13, 0.02, 0.16), (-0.36, -0.02, rz + 0.08), black, rotation=(0.12, 0, 0.15), bev=0.004)
    k.panel("photo", 0.104, 0.13, (-0.36 - 0.0015, -0.0315, rz + 0.08), rotation=(0.12, 0, 0.15), mat=photo)
    books(-0.22, hw - 0.04, rz, 0.36, lean_end=False)
    # Row 3: a horizontal stack, then upright books.
    tz = BOARDS[3]
    for i in range(5):
        k.box(f"stack{i}", (0.24 - 0.01 * i, 0.18, 0.035), (-0.5, -0.04, tz + 0.0175 + i * 0.036), covers[(i * 3) % len(covers)], rotation=(0, 0, 0.06 * (i % 2)), bev=0.002, segs=1)
    books(-0.3, hw - 0.04, tz, 0.34)
