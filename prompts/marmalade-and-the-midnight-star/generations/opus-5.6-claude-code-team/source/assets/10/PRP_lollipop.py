"""10. A striped lollipop, 0.30 m: far too big for a child. Origin = the grip, stick along Z, the disc (11 cm) faces -Y."""
import math

import numpy as np

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_lollipop")
    k, n = p.kit(), k10.seg(quality, 20)
    k.tube("stick", [(0, 0, -0.05), (0, 0, 0.16)], [0.0045, 0.0045], k.mat("stick", "#F4EFE4", rough=0.6), seg=8)
    red, white = k.mat("red", "#D22B33", rough=0.2, coat=0.8), k.mat("white", "#FBF4EA", rough=0.2, coat=0.8)
    k.ellipsoid("disc", (0, 0, 0.195), (0.055, 0.013, 0.055), white, seg=n, rings=12)
    for s in (-1, 1):
        t = np.linspace(0.6, 5.2 * math.pi, 46)
        r = 0.050 * t / t[-1]
        y = -s * (0.013 * np.sqrt(np.maximum(0.05, 1 - (r / 0.055) ** 2)))
        k.tube(f"swirl{s}", np.stack([r * np.cos(t), y, 0.195 + r * np.sin(t)], 1), np.linspace(0.002, 0.0048, 46), red, seg=6, squash=0.6)
    p.mesh(k, "body")
    return p.col
