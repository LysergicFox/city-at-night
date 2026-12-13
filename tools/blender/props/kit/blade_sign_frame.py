"""Frame for a vertical blade sign, 0.6 x 2.2 m: a steel box projecting
from the wall on two arms, with lit edge strips; the code puts the glowing
sign faces on its two sides. Faces are the x = +-0.06 planes, centre at
y = -0.55, z = 1.1. Wall at +Y; origin at the wall, at the frame bottom."""

TEX = 512
D, H, T = 0.6, 2.2, 0.12


def build(k):
    steel = k.shell("steel", "#2a2a32", rough=0.45, wear=0.5, under="#8a6a4a")
    face = k.flat("face", "#07060c", rough=0.4)
    pink = k.neon("pink", "#ff3ab0", strength=4.5)
    yc = -0.25 - D / 2

    k.box_minmax("box", (-T / 2, yc - D / 2, 0), (T / 2, yc + D / 2, H), steel, bev=0.012)
    for s in (-1, 1):
        k.panel(f"face{s}", D - 0.06, H - 0.06, (s * (T / 2 + 0.001), yc, H / 2), rotation=(0, 0, s * 1.5708), mat=face)
        k.box(f"edge_top{s}", (0.012, D, 0.012), (s * (T / 2 + 0.005), yc, H), pink, bev=0)
        k.box(f"edge_bot{s}", (0.012, D, 0.012), (s * (T / 2 + 0.005), yc, 0), pink, bev=0)
        k.box(f"edge_out{s}", (0.012, 0.012, H), (s * (T / 2 + 0.005), yc - D / 2, H / 2), pink, bev=0)
    for z in (0.3, H - 0.3):
        k.box(f"arm{z}", (0.06, 0.28, 0.06), (0, -0.14, z), steel, bev=0.006)
        k.box(f"plate{z}", (0.16, 0.02, 0.16), (0, -0.01, z), steel, bev=0.004)
    k.poly_tube("conduit", [(0, -0.02, H + 0.3), (0, -0.2, H + 0.05)], 0.012, steel, bevel_res=1)
