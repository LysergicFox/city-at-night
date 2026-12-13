"""Light bollard, 0.9 m: a steel post with a louvred glowing band near the
top and a reflective stripe; lines pavements and alley mouths."""

TEX = 256


def build(k):
    steel = k.shell("steel", "#23222a", rough=0.38, wear=0.35, under="#8a8c92")
    glow = k.neon("glow", "#ffd9a0", strength=5.0)
    cyan = k.neon("cyan", "#46e8ff", strength=3.0)

    k.cyl("base", 0.12, 0.04, (0, 0, 0.02), steel, verts=20, bev=0.01)
    k.cyl("post", 0.085, 0.7, (0, 0, 0.39), steel, verts=20, bev=0.006)
    k.cyl("lamp", 0.07, 0.11, (0, 0, 0.8), glow, verts=20, bev=0.004)
    for i in range(4):
        k.cyl(f"louvre{i}", 0.088, 0.012, (0, 0, 0.755 + i * 0.03), steel, verts=20, bev=0.002)
    k.cyl("cap", 0.095, 0.04, (0, 0, 0.875), steel, verts=20, bev=0.015)
    k.cyl("stripe", 0.087, 0.02, (0, 0, 0.5), cyan, verts=20, bev=0, cap=False)
