"""PRP_bow: the violin's bow, 0.46 m. Origin at the frog, stick along +Z, hair towards -Y."""
import numpy as np

from lib import mat_lib
from p7 import Prop

ASSET_ID = "PRP_bow"


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    wood, dark, hair, brass = (k.mats.append(m) or len(k.mats) - 1 for m in (G("wood_raw", color="#7E3A1E", polish=1.0, size=0.2), G("wood_raw", color="#1C120E", polish=0.6), G("felt_cloth", color="#EFE6D2", fuzz=0.3), G("metal_brass", size=0.1)))
    k.rod("stick", [(0, 0.004 * np.sin(t * 3.14) - 0.0, -0.03 + 0.485 * t) for t in np.linspace(0, 1, 9)], np.linspace(0.0052, 0.0034, 9), wood, seg=8)
    k.rbox("frog", (0, -0.012, 0.012), (0.012, 0.020, 0.044), 0.003, dark)
    k.rod("wrap", [(0, 0, 0.034), (0, 0.001, 0.075)], 0.0062, brass, seg=8)
    k.rod("tip", [(0, 0.0, 0.452), (0, -0.010, 0.462), (0, -0.022, 0.458)], [0.0042, 0.004, 0.0034], wood, seg=8, smooth_n=3)
    k.rbox("hair", (0, -0.0195, 0.243), (0.009, 0.0016, 0.430), 0.0007, hair)
    P.put(k, "stick")
    return P.col
