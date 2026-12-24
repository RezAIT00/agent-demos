"""PRP_pole: the lamplighter's pole, 1.9 m. Origin = his grip, 0.95 m above the lower end; upright along Z; hook and wick at the top, towards -Y."""
import math

from p7 import A, BRASS, Prop, worn

ASSET_ID = "PRP_pole"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    wood, brass, wrap = k.mat("wood", "#8A5A34", rough=0.55, noise=0.12), k.mat("brass", BRASS, rough=0.28, metal=1.0), k.mat("wrap", "#7E1E24", rough=0.95)
    worn(k.mats[brass], scale=30)
    s = P.seg(10)
    k.rod("stick", [(0.002, 0, -0.93), (0.004, 0, -0.4), (-0.002, 0, 0.1), (0.003, 0, 0.5), (0, 0, 0.84)], [0.0135, 0.0145, 0.014, 0.013, 0.0115], wood, seg=s, smooth_n=4)
    k.lathe("shoe", [(0, -0.952), (0.009, -0.948), (0.015, -0.935), (0.017, -0.885), (0.014, -0.880)], brass, seg=s)
    k.rod("wrap", [(0.0175 * math.cos(t), 0.0175 * math.sin(t), -0.09 + 0.18 * t / 50.3) for t in [i * 0.42 for i in range(120)]], 0.0042, wrap, seg=6)
    k.lathe("ferrule", [(0.013, 0.800), (0.018, 0.806), (0.0175, 0.862), (0.012, 0.874), (0.010, 0.90), (0.013, 0.905), (0.008, 0.915), (0, 0.918)], brass, seg=s)
    k.rod("hook", [(0, 0, 0.85), (0, 0.030, 0.875), (0, 0.055, 0.858), (0, 0.050, 0.822), (0, 0.034, 0.812)], [0.006, 0.0062, 0.006, 0.005, 0.0032], brass, seg=8, smooth_n=5)
    k.rod("arm", [(0, 0, 0.905), (0, -0.020, 0.940), (0, -0.060, 0.948), (0, -0.090, 0.938)], [0.007, 0.0062, 0.0058, 0.0056], brass, seg=8, smooth_n=5)
    k.lathe("wickcup", [(0.0045, 0.930), (0.0085, 0.934), (0.0095, 0.944), (0.0075, 0.946)], brass, seg=10, at=(0, -0.09, 0))
    P.put(k, "stick")
    f = P.kit()
    f.lathe("wick", [(0, 0.944), (0.0052, 0.949), (0.0062, 0.955), (0.0040, 0.966), (0, 0.979)], f.mat("wick", "#FF8E30", emit=90.0), seg=12, at=(0, -0.09, 0))
    P.put(f, "wick")
    P.att("wick", (0, -0.09, 0.955))
    return P.col
