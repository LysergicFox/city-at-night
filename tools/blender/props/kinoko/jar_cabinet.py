"""The apothecary's jar wall: a dark walnut hyakumi-dansu (hundred-flavour
chest of little drawers) below a counter ledge, and three lit shelves of
jar slots above, with brass gallery rails, teal LEDs under each shelf and a
violet neon crown. The jars themselves are separate (apothecary_jar), placed
in code at SLOTS so each can slide out when clicked."""

import math

import ui

TEX = 1024

W, D, H = 2.2, 0.42, 2.5
SHELF_Z = (1.25, 1.72, 2.19)  # top surface of each jar shelf
COLS = 4  # jar slots per shelf, evenly spaced across the inner width


def crown_image():
    u = ui.UI("kinoko_crown", 512, 96, bg="#120a16")
    u.text("百 味 茸 箪 笥", 256, 40, 40, "#f0d8a8", align="CENTER", font=ui.JA)
    u.text("HUNDRED-FLAVOUR MUSHROOM CHEST", 256, 80, 15, "#b48cff", align="CENTER", font=ui.MONO, spacing=1.2)
    return u.render(glow=0.25)


def build(k):
    walnut = k.wood("walnut", light="#6a4428", dark="#2e1a0e", grain=18, along="X", worn="#9a6a42", wear=0.4, rough=0.5, varnish=0.25)
    side = k.wood("side", light="#5a3820", dark="#26150a", grain=12, along="Z", worn="#8a5a36", wear=0.35, rough=0.5, varnish=0.25)
    brass = k.metal("brass", "#c9a24a", rough=0.28, dirt=0.45)
    label = k.paper("label", "#e9dfc6", rough=0.9, age=0.5)
    teal = k.neon("teal", "#38f0d0", strength=3.0)
    violet = k.neon("violet", "#a46bff", strength=5.0)
    back = k.wood("back", light="#3a2416", dark="#1a0e08", grain=8, along="Z", worn="#4a3020", wear=0.2, rough=0.6)
    crown = k.screen_img("crown", crown_image(), strength=1.4)

    # Carcass: sides, back, top.
    for sx in (-1, 1):
        k.box(f"side{sx}", (0.05, D, H), (sx * (W / 2 - 0.025), 0, H / 2), side, bev=0.006)
    k.box("back", (W - 0.1, 0.02, H), (0, D / 2 - 0.01, H / 2), back, bev=0.003)
    k.box("top", (W + 0.04, D + 0.04, 0.06), (0, 0, H + 0.03), walnut, bev=0.01)
    k.box("plinth", (W, D - 0.02, 0.08), (0, 0.01, 0.04), side, bev=0.006)

    # Drawer bank: 8 x 4 little drawers with brass pulls and paper labels.
    cols, rows = 8, 4
    dw, dh = (W - 0.12) / cols, (0.95 - 0.1) / rows
    for r in range(rows):
        for c in range(cols):
            x = -W / 2 + 0.06 + dw * (c + 0.5)
            z = 0.09 + dh * (r + 0.5)
            k.box(f"dr{r}_{c}", (dw - 0.012, 0.03, dh - 0.012), (x, -D / 2 + 0.03, z), walnut, bev=0.005)
            k.box(f"lb{r}_{c}", (dw * 0.42, 0.004, dh * 0.22), (x, -D / 2 + 0.013, z + dh * 0.18), label, bev=0.001, segs=1)
            k.tube(f"pull{r}_{c}", [(x - 0.022, -D / 2 + 0.012, z - dh * 0.08), (x, -D / 2 - 0.004, z - dh * 0.2), (x + 0.022, -D / 2 + 0.012, z - dh * 0.08)], 0.0035, brass)
    # Counter ledge over the drawers.
    k.box("ledge", (W + 0.02, D + 0.08, 0.05), (0, -0.04, 0.975), walnut, bev=0.008)

    # Jar shelves with gallery rails and LED strips underneath.
    for i, z in enumerate(SHELF_Z):
        k.box(f"shelf{i}", (W - 0.1, D - 0.04, 0.035), (0, 0.0, z - 0.0175), walnut, bev=0.006)
        k.box(f"led{i}", (W - 0.16, 0.012, 0.006), (0, -D / 2 + 0.05, z - 0.038), teal, bev=0)
        y = -D / 2 + 0.035
        k.poly_tube(f"rail{i}", [(-W / 2 + 0.05, y, z + 0.06), (W / 2 - 0.05, y, z + 0.06)], 0.004, brass)
        for c in range(COLS + 1):
            x = -W / 2 + 0.05 + (W - 0.1) * c / COLS
            k.cyl(f"post{i}_{c}", 0.005, 0.06, (x, y, z + 0.03), brass, verts=8, bev=0)
    # Neon crown: the sign panel and an outline along the top edge.
    k.box("crown_bezel", (1.06, 0.03, 0.22), (0, -D / 2 - 0.0, H - 0.14), back, bev=0.006)
    k.panel("crown", 1.0, 0.1875, (0, -D / 2 - 0.016, H - 0.14), mat=crown)
    k.neon_tube("crown_neon", [(-W / 2 - 0.02, -D / 2 - 0.025, H + 0.005), (W / 2 + 0.02, -D / 2 - 0.025, H + 0.005)], violet, radius=0.007, straight=True)
    for sx in (-1, 1):
        k.neon_tube(f"post_neon{sx}", [(sx * (W / 2 + 0.002), -D / 2 - 0.004, 1.0), (sx * (W / 2 + 0.002), -D / 2 - 0.004, H)], violet, radius=0.005, straight=True)
