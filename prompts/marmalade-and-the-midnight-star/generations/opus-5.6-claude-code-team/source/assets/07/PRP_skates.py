"""PRP_skates: one pair of ice skates that strap under any foot. Two meshes, PRP_skates_L and _R, each with its origin in the middle of the sole (Z = 0 there, the blade below it);
fx_lib.wear_skates copies and scales them. Standing alone, the blades touch Z = 0."""
import numpy as np

from lib import fx_sizes as Z
from lib import mat_lib
from p7 import Prop, catmull, rz

ASSET_ID = "PRP_skates"


def build(quality):
    P = Prop(ASSET_ID, quality)
    G = mat_lib.get
    L, b = Z.SKATE_LEN, Z.SKATE_BLADE
    for s, x in (("L", 0.05), ("R", -0.05)):
        k = P.kit()
        k.mats += [G("metal_iron", color="#C6D0DC", rust=0.0), G("wood_raw", color="#8A5230", axis=1, polish=0.4), G("felt_cloth", color="#8E2A2A", fuzz=0.15), G("metal_brass", size=0.2)]
        # a straight blade (convex, slab needs that) and a round curled tip, front to -Y, seen from the side as (y, z)
        low = [(-0.54 * L, -b * 0.62), (-0.55 * L, -b * 0.80), (-0.47 * L, -b), (0.40 * L, -b), (0.50 * L, -b * 0.9), (0.50 * L, -b * 0.58), (-0.40 * L, -b * 0.55)]
        k.slab("blade", low, 0.0036, 0, bevel=0.0008, rot=rz(90))
        tip = catmull([(0, y * L, z * b) for y, z in ((-0.50, -0.78), (-0.61, -0.76), (-0.71, -0.52), (-0.71, -0.18), (-0.63, 0.04))], 5)[0]
        k.rod("tip", [tuple(q) for q in tip], list(np.linspace(0.0042, 0.0026, len(tip))), 0, seg=8)
        k.ball("curl", (0, -0.63 * L, 0.003), 0.0062, 3, seg=10, rings=7)
        for y in (-0.32 * L, 0.30 * L):
            k.rod("post", [(0, y, -b * 0.6), (0, y, -0.004)], [0.0032, 0.0052], 0, seg=8)
        sole = np.array(catmull([(px * L, 0, py * L) for px, py in ((0.0, -0.52), (0.17, -0.44), (0.22, -0.22), (0.15, 0.08), (0.16, 0.36), (0.0, 0.50), (-0.16, 0.36), (-0.15, 0.08), (-0.22, -0.22), (-0.17, -0.44))], 4, closed=True)[0])[:, [0, 2]]
        k.add("sole", [(px, py, z) for z in (-0.006, 0.0) for px, py in sole], [tuple(range(len(sole)))[::-1], tuple(range(len(sole), 2 * len(sole)))] + [(i, (i + 1) % len(sole), (i + 1) % len(sole) + len(sole), i + len(sole)) for i in range(len(sole))], 1)
        for y in (-0.26 * L, 0.24 * L):                                                 # straps over the foot
            k.rod("strap", [(0.20 * L * np.cos(a), y, 0.23 * L * np.sin(a)) for a in np.linspace(0, np.pi, 25)], 0.0042, 2, seg=10, up=(0, 1, 0), squash=0.5)
            k.rbox("buckle", (0.19 * L, y, 0.08 * L), (0.003, 0.011, 0.011), 0.001, 3)
        P.put(k, s, at=(x, 0, b))
    return P.col
