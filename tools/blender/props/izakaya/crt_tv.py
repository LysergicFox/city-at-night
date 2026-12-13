"""The izakaya's hanging screen, near future: a chunky monitor in a dark
rounded shell showing tonight's weather, a dot-matrix ticker of specials
under it, a little router with blinking lights and an antenna strapped to
the bracket, cables zip-tied up the pole. Hangs from its ceiling plate."""

import math

import ui

TEX = 1024


def screen_image():
    u = ui.UI("crt_screen", 512, 384, bg="#0a0e1e")
    u.rect(0, 0, 512, 56, "#1a2a5a")
    u.text("今夜の天気", 18, 28, 30, "#ffffff", font=ui.JA)
    u.text("TONIGHT", 494, 28, 22, "#9ad8ff", align="RIGHT", font=ui.MONO)
    u.cloud_rain(140, 180, 170, "#c8d8ff", "#7ff6ff")
    u.text("雨", 360, 150, 96, "#7ff6ff", font=ui.JA, align="CENTER")
    u.text("18°C", 360, 250, 56, "#ffffff", align="CENTER", font=ui.MONO)
    u.rect(0, 316, 512, 68, "#ff3a8a")
    u.text("傘をお忘れなく", 256, 340, 28, "#ffffff", align="CENTER", font=ui.JA)
    u.text("DON'T FORGET YOUR UMBRELLA", 256, 370, 16, "#ffe0ee", align="CENTER", font=ui.MONO)
    return u.render(scan=0.25, glow=0.25, noise=0.25)


def ticker_image():
    u = ui.UI("crt_ticker", 640, 80, bg="#050302")
    u.text("本日のおすすめ ・ 味噌 ¥980", 10, 40, 44, "#ffb04a", font=ui.JA)
    return u.render(dots=5, glow=0.35)


def label_image():
    u = ui.UI("crt_label", 192, 64, bg="#f2ead6")
    u.text("CH 3 ・ 触るな", 96, 32, 26, "#2a2030", align="CENTER", font=ui.JA)
    return u.render()


def build(k):
    shell = k.shell("shell", "#2c2b33", rough=0.38, wear=0.35, under="#8a8c92", metallic_under=False)
    steel = k.shell("steel", "#1e1e24", rough=0.42, wear=0.45, under="#9a9ca2")
    black = k.rubber("black", "#08080b")
    cable = k.rubber("cable", "#0e0e12", rough=0.6)
    scr = k.screen_img("screen", screen_image(), strength=1.7)
    tick = k.screen_img("ticker", ticker_image(), strength=2.4)
    lab = k.decal("label", label_image())
    led_g = k.neon("led_g", "#3dff86", strength=6.0)
    led_b = k.neon("led_b", "#46a8ff", strength=6.0)
    magenta = k.neon("magenta", "#ff3ab0", strength=5.0)

    top = 1.04
    k.box("plate", (0.24, 0.24, 0.014), (0, 0.06, top - 0.007), steel, bev=0.004)
    k.box("pole", (0.045, 0.045, 0.62), (0, 0.06, top - 0.31), steel, bev=0.005)
    k.box("yoke", (0.56, 0.04, 0.04), (0, 0.06, 0.62), steel, bev=0.006)
    for sx in (-1, 1):
        k.box(f"yoke_arm{sx}", (0.035, 0.04, 0.2), (sx * 0.27, 0.06, 0.53), steel, bev=0.005)
        k.cyl(f"pivot{sx}", 0.03, 0.03, (sx * 0.262, 0.06, 0.45), steel, rotation=(0, math.pi / 2, 0), verts=20, bev=0.004)

    # Monitor: rounded shell, deep back, tilted slightly down.
    tilt = math.radians(-8)
    z0 = 0.4
    k.taper_box("back", (0.46, 0.34), (0.3, 0.22), 0.26, (0, 0.13, z0), shell, bev=0.04)
    k.box("front", (0.5, 0.08, 0.38), (0, -0.03, z0), shell, rotation=(tilt, 0, 0), bev=0.04, segs=5)
    k.box("bezel", (0.42, 0.012, 0.31), (0, -0.072, z0 + 0.004), black, rotation=(tilt, 0, 0), bev=0.02, segs=3)
    k.panel("screen", 0.4, 0.3, (0, -0.0795, z0 + 0.005), rotation=(tilt, 0, 0), mat=scr)
    k.box("power_led", (0.012, 0.006, 0.004), (0.2, -0.074, z0 - 0.17), magenta, rotation=(tilt, 0, 0), bev=0)
    # Vent slots on the back.
    for i in range(6):
        k.box(f"vent{i}", (0.18, 0.004, 0.008), (0, 0.262, z0 - 0.06 + i * 0.024), black, bev=0)

    # Ticker strip under the monitor on two straps.
    tz = z0 - 0.26
    for sx in (-0.18, 0.18):
        k.box(f"strap{sx}", (0.02, 0.012, 0.09), (sx, -0.02, tz + 0.05), steel, bev=0.003)
    k.box("ticker_box", (0.5, 0.05, 0.075), (0, -0.02, tz), steel, bev=0.01)
    k.panel("ticker", 0.46, 0.46 * 80 / 640, (0, -0.046, tz), mat=tick)

    # Tape label on the bezel.
    k.panel("label", 0.1, 0.033, (-0.12, -0.08, z0 - 0.175), rotation=(tilt, 0.05, 0), mat=lab)

    # Router strapped to the pole: blinking LEDs, a stubby antenna.
    k.box("router", (0.13, 0.04, 0.08), (0.0, 0.006, 0.82), black, bev=0.008)
    for i in range(4):
        k.box(f"r_led{i}", (0.008, 0.004, 0.004), (-0.04 + i * 0.022, -0.015, 0.84), led_g if i % 3 else led_b, bev=0)
    k.cyl("antenna", 0.006, 0.12, (0.055, 0.006, 0.91), black, rotation=(0, 0.35, 0), verts=10, bev=0.002)
    for z in (0.8, 0.84):
        k.box(f"strap_r{z}", (0.06, 0.06, 0.008), (0, 0.04, z), black, bev=0.002)

    # Cables: out of the back, up the pole with zip ties, into the ceiling.
    for i, dx in enumerate((-0.012, 0.012, 0.0)):
        pts = [(0.04 * (i - 1), 0.26, z0 + 0.02), (0.05 + dx, 0.26, z0 + 0.14), (0.03 + dx, 0.1, 0.62), (0.03 + dx, 0.085, 0.86), (0.03 + dx, 0.09, top - 0.02)]
        k.tube(f"cable{i}", pts, 0.006 + 0.002 * (i == 2), cable)
    for z in (0.7, 0.92):
        k.cyl(f"ziptie{z}", 0.042, 0.008, (0.02, 0.07, z), black, verts=12, bev=0)
