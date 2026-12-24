"""PRP_tuba: Bramble's tuba, 1.10 m tall, bell up. Origin between the valves; the player stands behind it (+Y). ATT_ mouth, hand_L, hand_R."""
import math

import numpy as np

from core import meshkit as mk
from lib import mat_lib
from p7 import A, Prop

ASSET_ID = "PRP_tuba"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    b = k.mats.append(mat_lib.get("metal_brass", tarnish=0.15, rough=0.16)) or 0
    s, d = k.mats.append(mat_lib.get("metal_iron", color="#C9CED8", rust=0.0)) or 1, k.mats.append(mat_lib.get("metal_brass", color="#8A5A24", tarnish=0.6)) or 2
    n = P.seg(16)
    x, y = 0.05, 0.02
    bell = [(0.098, 0.30), (0.106, 0.38), (0.124, 0.45), (0.160, 0.52), (0.215, 0.575), (0.262, 0.608), (0.280, 0.620), (0.284, 0.614), (0.262, 0.598), (0.212, 0.565), (0.155, 0.51), (0.118, 0.44), (0.100, 0.37), (0.09, 0.30)]
    k.lathe("bell", bell, b, seg=P.seg(32), at=(x, y, 0))
    k.lathe("throat", [(0.112, 0.43), (0.08, 0.32), (0, 0.31)], d, seg=P.seg(24), at=(x, y, 0))
    k.ring("lip", (x, y, 0.618), 0.281, 0.0055, b, seg=P.seg(36), sub=6)
    k.ring("garland", (x, y, 0.45), 0.126, 0.006, b, seg=P.seg(28), sub=6)
    path = [(x, y, 0.40, .104), (0.075, y, 0.18, .094), (0.145, y, -0.10, .085), (0.135, y, -0.32, .080), (0.0, y, -0.405, .075), (-0.155, y, -0.32, .068), (-0.225, y, -0.08, .061), (-0.205, y, 0.14, .054), (-0.115, 0.03, 0.235, .048),
            (-0.02, 0.06, 0.15, .043), (0.02, 0.09, -0.05, .038), (-0.02, 0.09, -0.21, .034), (-0.11, 0.07, -0.23, .030), (-0.13, 0.02, -0.13, .027), (-0.08, -0.05, -0.09, .024)]
    k.rod("body", [p[:3] for p in path], [p[3] for p in path], b, seg=n, smooth_n=P.seg(4))
    for q, r in (((0.145, y, -0.10), .088), ((-0.225, y, -0.08), .064), ((-0.205, y, 0.14), .058), ((0.0, y, -0.405), .078)):         # ferrules
        k.ring("ferrule", q, r, 0.006, b, seg=20, sub=6, rot=mk.rot_xyz(0, 90, 0) if q[0] == 0 else None)
    for i in range(3):
        vx = -0.075 + 0.058 * i
        k.lathe("valve", [(0, -0.155), (0.020, -0.152), (0.024, -0.140), (0.024, 0.125), (0.027, 0.128), (0.027, 0.150), (0.010, 0.156), (0.006, 0.158), (0.006, 0.188), (0, 0.188)], b, seg=P.seg(14), at=(vx, -0.055, 0))
        k.lathe("key", [(0, 0.186), (0.017, 0.186), (0.019, 0.192), (0.015, 0.197), (0, 0.196)], s, seg=14, at=(vx, -0.055, 0))
        k.rod("loop", [(vx, -0.075, 0.03), (vx + 0.005, -0.125, 0.02), (vx + 0.008, -0.135, -0.05), (vx + 0.005, -0.12, -0.10), (vx, -0.075, -0.10)], 0.012, b, seg=8, smooth_n=5)
    k.rod("lead", [(-0.10, -0.045, 0.06), (-0.125, 0.02, 0.18), (-0.13, 0.12, 0.31), (-0.075, 0.24, 0.39), (0, 0.30, 0.42)], [0.014, 0.013, 0.012, 0.011, 0.010], b, seg=8, smooth_n=5)
    k.lathe("mouthpiece", [(0.0, -0.002), (0.012, 0.0), (0.021, 0.022), (0.024, 0.026), (0.022, 0.030), (0.012, 0.018), (0, 0.012)], s, seg=16, rot=mk.rot_xyz(-90, 0, 0), at=(0, 0.302, 0.42))
    k.rod("brace", [(0.10, 0.02, 0.02), (0.02, 0.09, 0.02)], 0.008, b, seg=6)
    P.put(k, "body")
    P.att("mouth", (0, 0.33, 0.42))
    P.att("hand_L", (0.27, 0.02, -0.16))
    P.att("hand_R", (0, 0.05, 0.10))
    return P.col
