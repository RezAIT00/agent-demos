"""10. Long-handled chestnut pan. Origin = the grip, 0.42 m behind the middle of the pan, which lies at (0, -0.42, 0); level, front to -Y. PRP_pan_nut_1 to _7 are single objects: they jump."""
import math

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_pan")
    k, n = p.kit(), k10.seg(quality, 18)
    iron = k.mat("iron", "#24252B", rough=0.45, metal=0.8)
    k.tube("handle", [(0, 0.10, 0.012), (0, 0, 0), (0, -0.27, -0.004)], [0.012, 0.012, 0.009], k.mat("wood", k10.DARKWOOD, rough=0.6), seg=8)
    c = (0, -0.42, -0.012)
    k.cone("bottom", c, 0.130, 0.130, 0.006, iron, seg=n)
    k.patch("rim", lambda u, v: ((0.130 + 0.026 * v) * math.cos(2 * math.pi * u), c[1] + (0.130 + 0.026 * v) * math.sin(2 * math.pi * u), c[2] + 0.045 * v), n, 2, iron, flip=True)
    k.patch("rim_out", lambda u, v: ((0.134 + 0.026 * v) * math.cos(2 * math.pi * u), c[1] + (0.134 + 0.026 * v) * math.sin(2 * math.pi * u), c[2] + 0.045 * v), n, 2, iron)
    p.mesh(k, "body")
    for i in range(7):
        m = p.kit()
        m.ellipsoid("nut", (0, 0, 0), (0.024, 0.021, 0.018), m.mat("nut", "#6A2F18", rough=0.3, coat=0.4), seg=10, rings=7)
        a, r = 2 * math.pi * i / 6, 0.0 if i == 6 else 0.078
        p.mesh(m, f"nut_{i + 1}", loc=(r * math.cos(a), -0.42 + r * math.sin(a), 0.012))
    return p.col
