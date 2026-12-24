"""07. Gingerbread stars, used by PRP_gingerstar and PRP_tray."""
import math

import numpy as np

from core import meshkit as mk
from p7 import A, star2d


def star(k, dough, ice, red, R=0.06, rot=None, at=(0, 0, 0), kind=0):
    """A puffy five-pointed biscuit with piped icing, in the XZ plane, front to -Y."""
    M = np.eye(3) if rot is None else np.asarray(rot, float)
    t = 0.27 * R
    k.slab("star", star2d(5, R, 0.56 * R, round_=0.34), t, dough, bevel=0.42 * t, rot=M, at=at, dome=0.05 * R)
    put = lambda p: M @ A(p) + A(at)
    y = -t / 2 - 0.02 * R
    line = [(x, y, z) for x, z in star2d(5, 0.76 * R, 0.43 * R, round_=0.34)]
    k.rod("piping", [put(p) for p in line + line[:2]], 0.036 * R, ice, seg=6)
    if kind == 0:                                               # a face: two eyes, a smile, rosy sugar cheeks
        for s in (-1, 1):
            k.ball("eye", put((s * 0.17 * R, y - 0.02 * R, 0.10 * R)), 0.055 * R, ice, seg=10, rings=7)
            k.ball("cheek", put((s * 0.29 * R, y - 0.01 * R, -0.06 * R)), 0.050 * R, red, seg=10, rings=7)
        k.rod("smile", [put((0.17 * R * math.sin(a), y - 0.015 * R, 0.02 * R - 0.17 * R * math.cos(a))) for a in np.linspace(-1.0, 1.0, 7)], 0.028 * R, ice, seg=6)
    else:
        for i in range(5):
            a = 2 * math.pi * i / 5
            k.rod("ray", [put((0.08 * R * math.sin(a), y, 0.08 * R * math.cos(a))), put((0.38 * R * math.sin(a), y, 0.38 * R * math.cos(a)))], 0.028 * R, ice, seg=5)
            k.ball("pearl", put((0.60 * R * math.sin(a), y - 0.01 * R, 0.60 * R * math.cos(a))), 0.05 * R, red if kind == 2 else ice, seg=8, rings=6)
        k.ball("middle", put((0, y - 0.01 * R, 0)), 0.09 * R, red, seg=10, rings=7)
