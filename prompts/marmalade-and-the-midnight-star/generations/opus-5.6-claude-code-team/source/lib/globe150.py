"""08. SH150 and SH150B are one move, written once, in globe radii from the middle of the snow globe. Plain Python.

    q(f), a(f)       camera and aim in globe radii, f2977 to f3216
    move("SH150")    in the valley: 1 radius = 155 m round the village point (0, -60, 30)
    move("SH150B")   on the windowsill: 1 radius = 0.155 m round the globe
Because both halves read the same curve, position, speed and acceleration match on the switch f3072 / f3073 by construction.
"""
from functools import lru_cache

import numpy as np

from core import world as W
from lib import dp

FIRST, SWITCH, LAST = 2977, 3073, 3216
A = lambda v: np.array(v, float)
VALLEY = (A(W.GLOBE_VILLAGE_POINT), W.GLOBE_RADIUS / W.GLOBE_SCALE)
SILL = (A(W.GLOBE_CENTRE), W.GLOBE_RADIUS)
v = lambda x, y, z: tuple((A((x, y, z)) - VALLEY[0]) / VALLEY[1])          # a place in the valley, in radii
s = lambda x, y, z: tuple((A((x, y, z)) - SILL[0]) / SILL[1])              # a place on the sill, in radii
OUT = A((0.0, -0.94, 0.34)) / np.linalg.norm((0.0, -0.94, 0.34))

POS = [(2977, *v(-20.2, -35.4, 7.2)), (2992, *v(-20.2, -37.0, 8.1)), (3010, *v(-16.4, -50.5, 17.0)), (3028, *v(-8.0, -84.0, 36.0)), (3044, *v(-2.6, -127.0, 55.0)), (3058, *(OUT * 0.80)), (3072, *(OUT * 0.985)),
       (3083, *(OUT * 1.32)), (3096, *(OUT * 2.7 + A((0.05, 0, 0)))), (3108, *(OUT * 4.45 + A((0.12, 0, -0.15)))), (3120, *(OUT * 5.05 + A((0.20, 0, -0.45)))), (3134, *(OUT * 4.75 + A((0.26, 0, -0.75)))), (3156, *s(0.052, -0.625, 0.268)), (3180, *s(0.046, -0.600, 0.262)), (3216, *s(0.044, -0.592, 0.258))]
AIM = [(2977, *v(-8.2, -19.6, 9.7)), (2994, *v(-7.8, -18.6, 9.9)), (3018, *v(-3.0, -18.0, 11.5)), (3044, *v(0, -40.0, 19.0)), (3072, 0.0, 0.0, -0.05), (3100, 0.0, 0.0, -0.10), (3126, 0.03, 0.0, 0.02), (3146, 0.05, 0.0, -0.10), (3164, 0.70, 0.0, -0.22), (3216, 0.78, 0.0, -0.22)]   # from f3126 on 09's: one eye stands free beside the glass and winks
LENS = [(2977, 35), (3118, 35), (3156, 52), (3216, 58)]
SMOOTH = 7.0


@lru_cache(None)
def _curves():
    p = dp.curve([(k[0], k[1:]) for k in POS], FIRST, LAST, SMOOTH, "spline")
    a = dp.curve([(k[0], k[1:]) for k in AIM], FIRST, LAST, 9.0, "spline")
    return p, a


def q(f):
    return _curves()[0][int(f) - FIRST]


def a(f):
    return _curves()[1][int(f) - FIRST]


@lru_cache(None)
def move(sid):
    (c, r), (f0, f1) = (VALLEY, (FIRST, SWITCH - 1)) if sid == "SH150" else (SILL, (SWITCH, LAST))
    p, t = _curves()
    n = slice(f0 - FIRST, f1 - FIRST + 1)
    lens = dp.curve(LENS, FIRST, LAST, 9)[n]
    if sid == "SH150":
        return dp.Move(f0, f1, c + r * p[n], c + r * t[n], lens=lens, fstop=8, focus=[(2977, 24), (3010, 40), (3072, 150)], dof=False)
    # focus: the village in the middle of the globe, then the eye behind it
    from lib import hero_path as hp
    eye = np.array([hp.eyes(f) for f in range(f0, f1 + 1)]) + A((0.10, 0, 0))
    m = dp.Move(f0, f1, c + r * p[n], c + r * t[n], lens=lens, fstop=[(3073, 11), (3110, 5.6), (3216, 4.0)])
    d0, d1 = ((c - m.pos) * m.fwd).sum(1), ((eye - m.pos) * m.fwd).sum(1)
    k = dp.ramp(np.arange(f0, f1 + 1), 3118, 3140)
    m.focus = np.maximum(0.05, d0) * (1 - k) + d1 * k
    return m
