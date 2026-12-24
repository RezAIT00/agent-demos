"""PRP_banner: a cloth banner, 3.2 x 0.6 m, hanging from a rope with greenery, "Merry Christmas" sewn on. Origin in its middle, front to -Y."""
import math

import numpy as np

from lib import mat_lib
from lib.fx_script import strokes
from p7 import A, Prop, star2d

ASSET_ID = "PRP_banner"


def sag(x):
    return 0.10 * (x / 1.6) ** 2 - 0.05


def wave(x, z):
    return 0.035 * math.sin(3.1 * x + 1.4 * z) + 0.018 * math.sin(7.3 * x - 2.0 * z)


def build(quality):
    P = Prop(ASSET_ID, quality)
    k = P.kit()
    G = mat_lib.get
    red, gold, green, rope = (k.mats.append(m) or len(k.mats) - 1 for m in (G("felt_cloth", color="#A8202C", fuzz=0.3), G("ribbon_satin", color="#E9BE58"), G("felt_cloth", color="#245A3C"), G("wood_raw", color="#A58A5E")))
    nx, nz = P.seg(60), P.seg(10)
    V, F = [], []
    for side in (0, 0.012):
        for j in range(nz + 1):
            for i in range(nx + 1):
                x, t = -1.6 + 3.2 * i / nx, j / nz
                low = -0.30 - 0.07 * abs(math.sin(x * math.pi / 0.4))                   # scalloped lower edge
                z = 0.30 + (low - 0.30) * t
                V.append((x, wave(x, z) * (0.3 + 0.7 * t) + side, z + sag(x)))
    q, o = nx + 1, (nx + 1) * (nz + 1)
    for j in range(nz):
        for i in range(nx):
            a = j * q + i
            F += [(a, a + q, a + q + 1, a + 1), (a + o, a + 1 + o, a + q + 1 + o, a + q + o)]
    k.add("cloth", V, F, red)
    place = lambda x, z, d=0.006: A((x, wave(x, z) * (0.3 + 0.7 * (0.30 - z) / 0.6) - d, z + sag(x)))
    st, w = strokes("Merry Christmas", n=7)
    u = 2.55 / w
    for s in st:
        k.rod("letter", [place(x * u - 2.55 / 2 - 0.02, y * u - 0.13) for x, y in s], 0.0135, gold, seg=6, squash=0.6)
    for x in (-1.45, 1.45):
        k.slab("star", star2d(5, 0.10, 0.043), 0.02, gold, bevel=0.005, at=place(x, 0.0, 0.015))
    k.rod("rope", [(x, 0.0, 0.33 + sag(x)) for x in np.linspace(-1.9, 1.9, 20)], 0.012, rope, seg=6)
    r = np.random.default_rng(3)
    for i in range(P.seg(130)):
        x = r.uniform(-1.7, 1.7)
        p = A((x, r.normal(0, 0.012), 0.33 + sag(x) + r.normal(0, 0.012)))
        d = r.normal(0, 1, 3) * (1.4, 1, 1)
        k.rod("needle", [p, p + d / np.linalg.norm(d) * 0.075], [0.011, 0.003], green, seg=4)
    P.put(k, "cloth", angle=60)
    return P.col
