"""PRP_baton: Hoot's baton, 0.26 m. Origin in the cork grip, tip along +Z."""
from lib import mat_lib
from p7 import Prop

ASSET_ID = "PRP_baton"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    white, cork, brass = (k.mats.append(m) or len(k.mats) - 1 for m in (G("wood_painted", color="#F6F0E2", wear=0.05), G("wood_raw", color="#B98A54", size=0.2), G("metal_brass", size=0.1)))
    k.lathe("grip", [(0, -0.030), (0.0065, -0.029), (0.0100, -0.020), (0.0095, -0.006), (0.0060, 0.012), (0.0042, 0.020)], cork, seg=P.seg(12))
    k.lathe("stick", [(0.0040, 0.018), (0.0034, 0.08), (0.0016, 0.226), (0, 0.229)], white, seg=P.seg(8))
    k.ring("ring", (0, 0, 0.019), 0.0042, 0.0012, brass, seg=14, sub=6)
    P.put(k, "stick")
    return P.col
