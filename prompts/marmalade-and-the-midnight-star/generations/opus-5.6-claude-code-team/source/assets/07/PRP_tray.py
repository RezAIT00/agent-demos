"""PRP_tray: Hazel's round wooden tray, 0.46 m across, with warm gingerbread stars. Origin under the middle, on the palm."""
import math

import numpy as np

from core import meshkit as mk
from ginger import star
from lib import mat_lib
from p7 import Prop

ASSET_ID = "PRP_tray"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    wood, brass, dough, ice, red, cloth = (k.mats.append(m) or len(k.mats) - 1 for m in (G("wood_raw", color="#8A5230", axis=0, polish=0.4), G("metal_brass", size=0.3), G("gingerbread", size=0.5), G("icing"), G("icing", color="#D8323C"), G("felt_cloth", color="#F0E6D4", fuzz=0.2)))
    k.lathe("tray", [(0, 0), (0.198, 0.0), (0.212, 0.006), (0.228, 0.036), (0.230, 0.044), (0.224, 0.047), (0.216, 0.041), (0.203, 0.014), (0.196, 0.010), (0, 0.010)], wood, seg=P.seg(36))
    k.ring("rim", (0, 0, 0.0445), 0.227, 0.0042, brass, seg=P.seg(40), sub=6)
    n = 40
    k.lathe("doily", [(0, 0.0125), (0.178, 0.0125), (0.186, 0.0118), (0.178, 0.0108), (0, 0.0108)], cloth, seg=n * 2, wobble=lambda a, z: 1 + 0.03 * math.sin(20 * a))
    r = np.random.default_rng(4)
    j = 0
    for ring, m, z in ((0.0, 1, 0.022), (0.118, 6, 0.022), (0.066, 3, 0.040)):
        for i in range(m):
            a = 2 * math.pi * i / m + 0.3 * m + r.normal(0, 0.08)
            tilt = mk.rot_xyz(0, 0, math.degrees(r.uniform(0, 6.28))) @ mk.rot_xyz(-90 + (0 if z < 0.03 else r.uniform(-9, 9)), 0, 0)
            star(k, dough, ice, red, 0.056, tilt, (ring * math.cos(a), ring * math.sin(a), z), (0, 1, 0, 2, 0, 1, 0, 0, 2, 0)[j % 10])
            j += 1
    P.put(k, "tray", angle=50)
    return P.col
