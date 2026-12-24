"""PRP_mug: cocoa with marshmallows, 0.10 m. Origin inside the handle, the mug lies towards +X."""
import math

import numpy as np

from core import meshkit as mk
from lib import mat_lib
from p7 import A, Prop

ASSET_ID = "PRP_mug"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    glaze, cream, cocoa, soft = (k.mats.append(m) or len(k.mats) - 1 for m in (G("metal_painted", color="#B8262E", wear=0.0, gloss=1.0), G("icing", color="#F4EBDA"), G("metal_painted", color="#4A2614", wear=0.0, gloss=0.8), G("icing")))
    at = (0.052, 0, -0.05)
    k.lathe("mug", [(0, 0), (0.030, 0.0), (0.034, 0.004), (0.039, 0.030), (0.041, 0.070), (0.0425, 0.098), (0.0410, 0.100), (0.0385, 0.097), (0.0370, 0.070), (0.034, 0.02), (0, 0.016)], glaze, seg=P.seg(26), at=at)
    k.lathe("band", [(0.0400, 0.036), (0.0412, 0.040), (0.0420, 0.066), (0.0412, 0.070)], cream, seg=P.seg(26), at=at)
    green = k.mats.append(G("metal_painted", color="#1E8C5A", wear=0.0, gloss=1.0)) or len(k.mats) - 1
    for i in range(14):                                                              # painted on the band: a green lozenge, a red dot, and so on round it
        a = 2 * math.pi * (i + 0.5) / 14
        d, R = A((math.cos(a), math.sin(a), 0)), mk.rot_xyz(0, 0, math.degrees(a) + 90)
        if i % 2:
            k.slab("lozenge", [(0, -0.0085), (0.0055, 0), (0, 0.0085), (-0.0055, 0)], 0.0016, green, bevel=0.0004, rot=R, at=A(at) + d * 0.0418 + A((0, 0, 0.053)))
        else:
            k.ball("dot", A(at) + d * 0.0416 + A((0, 0, 0.053)), (0.0034,) * 3, glaze, seg=12, rings=8)
    k.lathe("cocoa", [(0, 0.086), (0.0375, 0.086), (0.0378, 0.083), (0, 0.082)], cocoa, seg=P.seg(20), at=at)
    r = np.random.default_rng(2)
    for x, y in ((0.012, 0.010), (-0.014, 0.004), (0.002, -0.016), (0.018, -0.010)):
        k.rbox("marshmallow", (at[0] + x, y, 0.040), (0.014, 0.014, 0.012), 0.005, soft, rot=mk.rot_xyz(*r.uniform(-25, 25, 3)))
    k.rod("handle", [(0.013, 0, 0.030), (-0.002, 0, 0.030), (-0.0145, 0, 0.014), (-0.0150, 0, -0.012), (-0.002, 0, -0.030), (0.014, 0, -0.030)], [0.007, 0.0065, 0.006, 0.006, 0.0065, 0.007], glaze, seg=10, smooth_n=4)
    P.put(k, "mug")
    P.att("steam", (0.052, 0, 0.05))
    return P.col
