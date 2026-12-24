"""10. Hoot's crate, 0.22 m high, 0.62 x 0.50, with a small music stand on its front edge that he taps. Origin on the ground under the middle; his feet at Z 0.22.
ATT_PRP_podium_tap is the edge of the stand."""
import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_podium")
    k, n = p.kit(), k10.seg(quality, 8)
    wood, dark, iron = k.mat("wood", k10.WOOD, rough=0.7, noise=0.12), k.mat("dark", k10.DARKWOOD, rough=0.7), k.mat("brass", "#C9974A", rough=0.3, metal=1.0)
    for i in range(5):
        k.box(f"plank{i}", (-0.248 + 0.124 * i, 0, 0.208), (0.118, 0.50, 0.024), wood, bevel=0.005)
    for y in (-0.235, 0.235):
        for z in (0.05, 0.135):
            k.box(f"side{y}{z}", (0, y, z), (0.60, 0.020, 0.070), wood, bevel=0.004)
    for x in (-0.295, 0.295):
        for z in (0.05, 0.135):
            k.box(f"end{x}{z}", (x, 0, z), (0.020, 0.46, 0.070), wood, bevel=0.004)
        for y in (-0.225, 0.225):
            k.box(f"post{x}{y}", (x * 0.97, y, 0.098), (0.035, 0.035, 0.196), dark)
    p.mesh(k, "crate", smooth=False)
    s = p.kit()
    iron = s.mat("brass", "#C9974A", rough=0.3, metal=1.0)
    y = -0.40
    s.tube("pole", [(0, y, 0.0), (0, y, 0.60)], [0.012, 0.009], iron, seg=n)
    for a in ((0.14, 0.03), (-0.14, 0.03), (0, -0.15)):
        s.tube(f"leg{a}", [(0, y, 0.10), (a[0], y + a[1], 0.006)], [0.009, 0.008], iron, seg=6)
    s.patch("desk", lambda u, v: ((u - 0.5) * 0.36, y + 0.04 - 0.09 * v, 0.56 + 0.19 * v), 2, 2, s.mat("dark", k10.DARKWOOD, rough=0.5))
    s.patch("desk_back", lambda u, v: ((u - 0.5) * 0.36, y + 0.028 - 0.09 * v, 0.555 + 0.19 * v), 2, 2, s.mat("dark"), flip=True)
    s.box("lip", (0, y + 0.055, 0.562), (0.36, 0.030, 0.012), s.mat("dark"), bevel=0.003)
    s.patch("sheet", lambda u, v: ((u - 0.5) * 0.25, y + 0.045 - 0.075 * v, 0.572 + 0.158 * v), 2, 2, s.mat("paper", "#F2E8D2", rough=0.9), flip=False)
    p.mesh(s, "stand", smooth=False)
    p.att("tap", (0.0, y - 0.05, 0.752))
    return p.col
