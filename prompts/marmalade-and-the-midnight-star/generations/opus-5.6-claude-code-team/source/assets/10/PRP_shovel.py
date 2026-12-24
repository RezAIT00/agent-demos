"""10. Snow shovel, 1.0 m. Origin = the lower grip, stick along Z, handle at the top, blade at Z -0.62 to -0.32, its hollow side to -Y."""
import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_shovel")
    k, n = p.kit(), k10.seg(quality, 8)
    w = k.mat("wood", k10.WOOD, rough=0.6, noise=0.1)
    k.tube("stick", [(0, 0, 0.36), (0, 0, -0.36)], [0.012, 0.013], w, seg=n)
    k.tube("handle", [(-0.055, 0, 0.375), (0.055, 0, 0.375)], [0.013, 0.013], w, seg=n)
    b = k.mat("blade", "#7F8EA6", rough=0.4, metal=0.6)
    k.patch("blade", lambda u, v: ((u - 0.5) * 0.27, 0.05 * (1 - (2 * u - 1) ** 2) + 0.05 * (1 - v) ** 2 - 0.03, -0.32 - 0.30 * v), 8, 6, b)
    k.patch("back", lambda u, v: ((u - 0.5) * 0.27, 0.05 * (1 - (2 * u - 1) ** 2) + 0.05 * (1 - v) ** 2 - 0.022, -0.32 - 0.30 * v), 8, 6, b, flip=True)
    p.mesh(k, "body")
    return p.col
