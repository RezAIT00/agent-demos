"""PRP_violin: Fergus's fiddle, 0.44 m. Origin at the tail end under the chin, neck along +Z, strings to -Y. ATT_ hand_L, strings."""
import math

import numpy as np

from core import meshkit as mk
from lib import mat_lib
from p7 import A, Prop, catmull

ASSET_ID = "PRP_violin"
HALF = [(0.0, 0.0), (0.045, 0.004), (0.078, 0.030), (0.084, 0.065), (0.070, 0.092), (0.052, 0.112), (0.049, 0.135), (0.060, 0.156), (0.068, 0.185), (0.060, 0.222), (0.032, 0.248), (0.0, 0.252)]


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    wood, rim, dark, white, peg = (k.mats.append(m) or len(k.mats) - 1 for m in (G("wood_raw", color="#A2502A", polish=1.0, size=0.25), G("wood_raw", color="#6E3018", polish=1.0, size=0.25),
                                  G("wood_raw", color="#1C120E", polish=0.6, size=0.25), G("metal_iron", color="#D8DCE4", rust=0.0), G("wood_raw", color="#E0C08A", size=0.2)))
    out = HALF + [(-x, z) for x, z in HALF[-2:0:-1]]
    o = [tuple(p) for p in np.array(catmull([(x, 0, z) for x, z in out], P.seg(4), closed=True)[0])[:, [0, 2]]]
    k.slab("ribs", [(x * 0.965, 0.126 + (z - 0.126) * 0.975) for x, z in o], 0.032, rim, bevel=0.001, at=(0, 0, 0))
    for y in (-0.0175, 0.0175):
        k.slab("plate", o, 0.0055, wood, bevel=0.0022, dome=0.006, at=(0, y, 0))
    for s in (-1, 1):                                           # f-holes
        k.rod("fhole", [(s * (0.026 + 0.004), -0.0245, 0.152), (s * 0.0245, -0.0252, 0.146), (s * 0.029, -0.0252, 0.128), (s * 0.034, -0.0248, 0.110), (s * 0.0285, -0.0242, 0.103)], [0.0032, 0.002, 0.0022, 0.002, 0.0032], dark, seg=6, smooth_n=4)
    k.rod("neck", [(0, -0.004, 0.236), (0, -0.007, 0.30), (0, -0.007, 0.382)], [0.0135, 0.0105, 0.0095], rim, seg=10, squash=0.85)
    k.rbox("board", (0, -0.0225, 0.272), (0.026, 0.007, 0.232), 0.003, dark, rot=mk.rot_xyz(-2.0, 0, 0))
    k.rbox("box", (0, -0.004, 0.402), (0.022, 0.018, 0.050), 0.006, rim)
    k.rod("scroll", [(0, 0.004 + 0.013 * (1 - t) * math.cos(t * 10.5) - 0.012, 0.430 + 0.013 * (1 - t) * math.sin(t * 10.5)) for t in np.linspace(0, 0.85, 18)], np.linspace(0.0075, 0.0045, 18), rim, seg=8, squash=1.3)
    for i, z in enumerate((0.390, 0.399, 0.408, 0.417)):
        s = -1 if i % 2 else 1
        k.rod("peg", [(0, -0.006, z), (s * 0.026, -0.006, z)], [0.0028, 0.0034], dark, seg=8)
        k.ball("knob", (s * 0.030, -0.006, z), (0.006, 0.0028, 0.0062), dark, seg=10, rings=6)
    k.rbox("bridge", (0, -0.0305, 0.128), (0.036, 0.0145, 0.0035), 0.0015, peg)
    k.rbox("tail", (0, -0.0305, 0.048), (0.026, 0.006, 0.072), 0.0028, dark)
    k.ball("chinrest", (0.034, -0.028, 0.022), (0.030, 0.006, 0.022), dark, seg=16, rings=8)
    for i in range(4):
        x = (i - 1.5) * 0.0065
        k.rod("string", [(x * 0.9, -0.0335, 0.082), (x, -0.0385, 0.128), (x * 0.6, -0.0265, 0.386)], 0.00065, white, seg=4)
    P.put(k, "body")
    P.att("hand_L", (0, 0.01, 0.36))
    P.att("strings", (0, -0.035, 0.17))
    return P.col
