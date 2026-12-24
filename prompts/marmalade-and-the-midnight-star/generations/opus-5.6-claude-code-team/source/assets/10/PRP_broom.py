"""10. Twig broom, 1.0 m. Origin = the upper grip, stick along Z, bristles at Z -0.80 to -0.52."""
import math

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_broom")
    k, n = p.kit(), k10.seg(quality, 8)
    k.tube("stick", [(0, 0, 0.20), (0.004, 0, -0.15), (0, 0, -0.56)], [0.012, 0.013, 0.014], k.mat("wood", k10.WOOD, rough=0.6, noise=0.1), seg=n)
    s = k.mat("straw", k10.STRAW, rough=0.95, noise=0.15)
    k.tube("brush", [(0, 0, -0.50), (0, 0, -0.56), (0, 0, -0.68), (0, 0, -0.80)], [0.022, 0.042, 0.070, 0.085], s, seg=n + 6, caps=1, round=0.2)
    for i in range(14):
        a = 2 * math.pi * i / 14
        k.tube(f"twig{i}", [(0.034 * math.cos(a), 0.034 * math.sin(a), -0.55), (0.088 * math.cos(a), 0.088 * math.sin(a), -0.785)], [0.007, 0.004], s, seg=5)
    k.torus("band", (0, 0, -0.565), 0.043, 0.006, k.mat("band", k10.RED, rough=0.8), seg=18, sub=6)
    p.mesh(k, "body")
    return p.col
