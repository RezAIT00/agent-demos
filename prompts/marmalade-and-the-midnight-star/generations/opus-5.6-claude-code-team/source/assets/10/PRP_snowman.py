"""10. Snowman, 1.1 m with his hat; 0.95 m without. Origin on the ground, he looks to -Y. PRP_snowman_nose is its own object, 0.13 m long, origin at its root in the face, so that it can be
pushed in; PRP_snowman_hat too (origin at its brim)."""
import math

import numpy as np

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_snowman")
    k, n = p.kit(), k10.seg(quality, 16)
    snow, coal, twig = k.mat("snow", k10.SNOW, rough=0.95, noise=0.04), k.mat("coal", "#1C1B20", rough=0.5), k.mat("twig", "#4E3626", rough=0.9)
    lump = lambda s: (lambda v: v * (1 + 0.025 * np.sin(4 * v[:, :1] + s) * np.cos(3 * v[:, 2:3] + 2 * s) + 0.02 * np.sin(5 * v[:, 1:2] + s)))
    for i, (z, r, h) in enumerate(((0.23, 0.31, 0.27), (0.57, 0.225, 0.205), (0.82, 0.165, 0.150))):
        k.ellipsoid(f"ball{i}", (0.01 * (-1) ** i, 0, z), (r, r * 0.97, h), snow, seg=n + 6, rings=n, shape=lump(i + 1))
    for x in (-0.055, 0.055):
        k.ellipsoid(f"eye{x}", (x - 0.005, -0.148, 0.862), (0.018, 0.012, 0.020), coal, seg=10, rings=6)
    for i in range(7):                                         # a wide smile, up at both ends
        t = (i - 3) / 3
        x, z = 0.066 * math.sin(1.25 * t) / math.sin(1.25), 0.764 + 0.036 * (1 - math.cos(1.25 * t)) / (1 - math.cos(1.25))
        k.ellipsoid(f"mouth{i}", (x, -0.160 * math.sqrt(1 - ((x - 0.01) / 0.165) ** 2 - ((z - 0.82) / 0.150) ** 2) - 0.002, z), (0.0095, 0.008, 0.0095), coal, seg=10, rings=6)
    for i, z in enumerate((0.64, 0.57, 0.50)):
        k.ellipsoid(f"button{i}", (0.004, -0.222 + 0.10 * abs(z - 0.57), z), (0.018, 0.010, 0.018), coal, seg=10, rings=6)
    for s in (-1, 1):
        k.tube(f"arm{s}", [(s * 0.19, 0, 0.60), (s * 0.34, -0.03, 0.68), (s * 0.46, -0.04, 0.80)], [0.013, 0.010, 0.006], twig, seg=6)
        k.tube(f"finger{s}", [(s * 0.40, -0.035, 0.74), (s * 0.49, -0.05, 0.73)], [0.007, 0.004], twig, seg=5)
    p.mesh(k, "body")
    c = p.kit()
    c.tube("carrot", [(0, 0.03, 0), (0, 0, 0), (0, -0.07, 0.004), (0, -0.13, 0.012)], [0.020, 0.021, 0.014, 0.004], c.mat("carrot", "#E8761E", rough=0.55), seg=n - 4)
    p.mesh(c, "nose", loc=(0, -0.150, 0.825))
    h = p.kit()
    felt = h.mat("felt", "#2B2A33", rough=0.8)
    h.cone("brim", (0, 0, 0), 0.165, 0.160, 0.016, felt, seg=n + 6)
    h.cone("crown", (0, 0, 0.012), 0.105, 0.115, 0.150, felt, seg=n + 6)
    h.cone("band", (0, 0, 0.014), 0.110, 0.112, 0.035, h.mat("band", k10.RED, rough=0.6), seg=n + 6)
    o = p.mesh(h, "hat", smooth=False, loc=(0.01, 0.01, 0.945))
    o.rotation_euler = (math.radians(-6), math.radians(9), 0)
    return p.col
