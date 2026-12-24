"""The canopy of lights over the square: strings from the great tree to the houses round it, high above the dancers, with bulbs and paper stars. Works without Blender.
Places only; ENV_square builds them, tools/lists05.py writes them into bulbs.json for 08, tools/canopy05check.py measures how far everybody and every lens stays away."""
import math

import numpy as np

import house05
import layout05 as L
from core import world as W

# house, which point of its front eave (-1 left, 0 middle, 1 right), height on the tree, degrees round the tree away from the straight line, sag, main colour, second colour.
# Garland (SH110) and climb (SH080) wind all round the tree: every string starts at a height where he and the lens pass at least 1 m away and nothing hangs between lens and face
# (searched on the assembled shots of 22 Dec, 18:50; tools/canopy05check.py measures again)
STRINGS = [("shop_inn", -1, 7.6, 8, 2.4, "gold", "pink"),
           ("ring1_07", 1, 17.6, 0, 2.8, "teal", "white"), ("ring1_07", -1, 8.4, 0, 0.8, "pink", "gold"),
           ("ring1_09", 1, 8.0, -24, 2.6, "blue", "white"), ("ring1_09", -1, 17.6, 0, 5.8, "gold", "red"),
           ("ring1_10", 0, 18.0, 0, 4.4, "violet", "pink"), ("ring1_11", -1, 10.4, 8, 1.8, "teal", "gold"),
           ("ring1_12", 1, 11.6, 0, 3.0, "pink", "white"), ("ring1_12", -1, 12.4, 0, 3.4, "gold", "green"),
           ("clocktower", 0, 12.8, 0, 4.6, "blue", "teal"),
           ("ring1_06", 0, 12.8, 0, 2.6, "red", "gold"), ("ring1_05", 0, 14.8, 16, 4.8, "violet", "white"),
           ("ring1_03", 0, 17.6, 0, 6.8, "gold", "teal"), ("ring1_02", 1, 15.2, 0, 4.0, "pink", "blue"), ("ring1_02", -1, 16.8, 0, 5.2, "teal", "red")]
STAR = ("#FFC65A", "#FF86B8", "#8FE3F2", "#FFF1CF", "#B79CFF")


def end(name, k):
    if name == "clocktower":
        return np.array((0.0, 34.0 - 2.95, 7.9))
    s = next(s for s in L.HOUSES + L.SHOPS if s["id"] == name)
    h, z0 = house05.make_house(s, 0)
    p = h.warp(np.array([[k * (h.X - 0.12), h.Y0 - 0.02, float(h.f(k * (h.X - 0.12), h.Y0)) - 0.30]]))[0]
    return np.array(house05.to_world(s, z0, p), float)


def strings():
    """[dict(name, P: (n, 3) points from tree to house, colours, stars: [(point on the string, length of the thread, size, colour)], bulbs: [(point, colour)])]"""
    out = []
    for i, (name, k, zt, da, sag, c0, c1) in enumerate(STRINGS):
        r = np.random.default_rng(7100 + i)
        e = end(name, k)
        a = math.atan2(e[0], -e[1]) + math.radians(da)
        rt = W.tree_radius(zt) - 0.25
        s = np.array((rt * math.sin(a), -rt * math.cos(a), zt))
        t = np.linspace(0, 1, 41)
        P = s + (e - s) * t[:, None] - np.c_[0 * t, 0 * t, sag * 4 * t * (1 - t)]
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        at = lambda u: np.array([np.interp(u, d, P[:, j]) for j in range(3)])
        stars = [(at(u), r.uniform(0.10, 0.42), r.uniform(0.85, 1.35), STAR[(j * 2 + i) % 5]) for j, u in enumerate(np.arange(1.9 + 0.7 * (i % 3), d[-1] - 1.2, 2.55))]
        free = [u for u in np.arange(0.5, d[-1] - 0.3, 0.50)]
        bulbs = [(at(u), (c0, c0, c1, c0, c0, "white")[j % 6]) for j, u in enumerate(free)]
        out.append(dict(name=f"{name}_{'rml'[k + 1] if k else 'm'}", P=P, colours=(c0, c1), stars=stars, bulbs=bulbs, length=float(d[-1])))
    return out
