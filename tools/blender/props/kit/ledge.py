"""Floor-line ledge, 2.0 m long (tile it along a facade): a concrete band
with a drip groove, a cable tray on top and a pink LED strip tucked under
the lip. Wall at +Y; origin at the wall, at the top of the ledge."""

TEX = 512
L = 2.0


def build(k):
    concrete = k.paint("concrete", "#8a8890", under="#5a5860", rough=0.85, wear=0.35, metal_under=False, chips=0.2, dirt=0.6)
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.45, under="#8a6a4a")
    cable = k.rubber("cable", "#101014", rough=0.6)
    pink = k.neon("pink", "#ff3ab0", strength=4.5)

    k.box_minmax("band", (-L / 2, -0.2, -0.24), (L / 2, 0, 0), concrete, bev=0.01, segs=1)
    k.box_minmax("groove", (-L / 2, -0.205, -0.2), (L / 2, -0.19, -0.185), k.flat("groove", "#2a2a30", rough=0.9), bev=0, segs=1)
    k.box("strip", (L, 0.014, 0.012), (0, -0.17, -0.246), pink, bev=0)
    # A shallow cable tray on top with two cables.
    k.box_minmax("tray", (-L / 2, -0.15, 0), (L / 2, -0.05, 0.025), steel, bev=0.003, segs=1)
    for y in (-0.12, -0.08):
        k.cyl(f"cable{y}", 0.012, L, (0, y, 0.03), cable, rotation=(0, 1.5708, 0), verts=6, bev=0)
