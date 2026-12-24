"""07. The two fronts of the film: the darkness of SH060 and the golden wave of SH100. ONE definition each; light, bulbs, particles and acting all read it.

    from lib.fx_front import WAVE, DARK, tree_lit_at, village_lit_at, forest_lit_at        works in Blender and in plain Python, needs only numpy

    WAVE.tree(f)            0..1: how far down the tree it is (0 = star, 1 = ground)
    WAVE.radius(f)          metres from the tree on the ground (0 before it lands)
    WAVE.head(f)            (x, y, z) of the comet: spirals round the tree, then None once it has become the ring on the ground
    WAVE.passes((x, y, z))  the frame (float) on which it reaches a place: key a reaction, a lamp or a light there
    WAVE.controls(f)        {"PRP_greattree": 0..1, "ENV_village": 0..1, "ENV_forest": 0..1}: values for `wave` (WAVE) or `dark` (DARK)
    WAVE.near(f, (x, y, z), before=2, after=10)      0..1 pulse as it goes by, for a light or a glint

`lit_at` is the matching number stored on a bulb or a window by 05 and 06: 0 at the star or the tree, 1 at the far end.
    tree_lit_at(x, y, z)       bulbs, ornaments, garland lights of the Great Tree: follows the comet round the tree, five turns, so each bulb wakes as it passes
    village_lit_at(x, y)       windows, strings, bulbs of ENV_village, _mainstreet, _square, _bakery, _clocktower, _gate:   distance / 150 m
    forest_lit_at(x, y)        fairy lights of ENV_forest (and anything lit outside the village):                          distance / 320 m
All take numbers or numpy arrays.

This file is small and stable on purpose: every asset that imports it is rebuilt when it changes. Everything else lives in lib/fx_lib.py.
"""
import math

import numpy as np

STAR = (0.0, 0.0, 25.5)
TREE_TOP, TREE_FOOT = 24.3, 0.5          # heights between which the spiral runs
TURNS = 5.0                              # the comet goes round five times; it starts and lands on the south side (-Y), facing Main Street
VILLAGE_REACH, FOREST_REACH = 150.0, 320.0
_R_Z, _R_R = (0.0, 1.6, 24.0), (6.5, 8.0, 0.35)     # outline of the tree, as in core.world.tree_radius


def tree_radius(z):
    return np.interp(z, _R_Z, _R_R)


def spiral(u, off=0.55):
    """Point(s) on the comet's path, u from 0 (top) to 1 (ground), `off` metres outside the boughs. Array in, array (n, 3) out."""
    u = np.asarray(u, float)
    z = TREE_TOP + (TREE_FOOT - TREE_TOP) * u
    r = tree_radius(z) + off
    a = 2 * math.pi * TURNS * u
    return np.stack([r * np.sin(a), -r * np.cos(a), z], -1)


def tree_lit_at(x, y, z):
    """Which moment of the spiral touches this place on the tree. The front is a ribbon that winds down, half a turn wide above and below the comet."""
    scalar = np.ndim(x) == 0 and np.ndim(y) == 0 and np.ndim(z) == 0
    x, y, z = np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)
    a = np.arctan2(x, -y) / (2 * math.pi)                          # turns from the south side
    h = TURNS * (TREE_TOP - z) / (TREE_TOP - TREE_FOOT)
    u = np.clip((a + np.round(h - a)) / TURNS, 0.0, 1.0)
    return float(u) if scalar else u


def village_lit_at(x, y):
    d = np.clip(np.hypot(x, y) / VILLAGE_REACH, 0.0, 1.0)
    return float(d) if np.ndim(d) == 0 else d


def forest_lit_at(x, y):
    d = np.clip(np.hypot(x, y) / FOREST_REACH, 0.0, 1.0)
    return float(d) if np.ndim(d) == 0 else d


class Front:
    """star, ground, edge: frames on which it leaves the star, touches the ground and reaches the rim of the valley (320 m).
    ease: how slowly it starts on the tree. rush: how it gathers speed on the ground (1 = steady)."""

    def __init__(self, name, star, ground, edge, ease, rush):
        self.name, self.star, self.ground, self.edge, self.ease, self.rush = name, float(star), float(ground), float(edge), ease, rush

    # ---- where is it at a frame
    def tree(self, f):
        t = np.clip((np.asarray(f, float) - self.star) / (self.ground - self.star), 0.0, 1.0)
        u = t ** self.ease
        return float(u) if np.ndim(f) == 0 else u

    def radius(self, f):
        t = np.clip((np.asarray(f, float) - self.ground) / (self.edge - self.ground), 0.0, 1.0)
        r = FOREST_REACH * t ** self.rush
        return float(r) if np.ndim(f) == 0 else r

    def head(self, f, off=0.55):
        """The comet: in the star's centre at the start, then out to the spiral within the first turn, down to the ground. None outside."""
        if not self.star <= f <= self.ground:
            return None
        u = self.tree(f)
        p = spiral(u, off)
        k = min(1.0, u * TURNS * 1.6)
        k = k * k * (3 - 2 * k)
        s = np.array(STAR)
        return tuple(float(v) for v in s + (p - s) * k)

    def controls(self, f):
        """Values for `wave` or `dark`. A front that has not started gives 0 everywhere, one that is over gives 1."""
        r = self.radius(f)
        return {"PRP_greattree": self.tree(f), "ENV_village": min(1.0, r / VILLAGE_REACH), "ENV_forest": min(1.0, r / FOREST_REACH)}

    # ---- when is it at a place
    def passes(self, p):
        x, y, z = (tuple(p) + (0.0,))[:3]
        d = math.hypot(x, y)
        if z > 0.8 and d < float(tree_radius(z)) + 2.0:                       # on the tree
            u = 0.0 if z >= TREE_TOP else tree_lit_at(x, y, z)
            return self.star + (self.ground - self.star) * u ** (1 / self.ease)
        return self.ground + (self.edge - self.ground) * min(1.0, d / FOREST_REACH) ** (1 / self.rush)

    def near(self, f, p, before=2.0, after=10.0):
        """Pulse 0..1 as the front goes by a place: quick up, slow down."""
        k = f - self.passes(p)
        if k <= -before or k >= 4 * after:
            return 0.0
        return 1 + k / before if k < 0 else math.exp(-k / after)

    def frames(self):
        return int(self.star), int(self.edge)


WAVE = Front("wave", 1825, 1889, 1985, ease=1.15, rush=1.45)
DARK = Front("dark", 1201, 1233, 1264, ease=1.35, rush=1.35)


if __name__ == "__main__":
    for F in (DARK, WAVE):
        print(F.name)
        a, b = F.frames()
        for f in range(a, b + 1, 8):
            h = F.head(f)
            print(f"  f{f}  tree {F.tree(f):.2f}  radius {F.radius(f):6.1f} m  comet {tuple(round(v, 1) for v in h) if h else '-'}  controls { {k[4:]: round(v, 2) for k, v in F.controls(f).items()} }")
    for name, p in (("Marmalade on the square", (0, -14.5, 0)), ("bakery", (-12, -27, 0)), ("gate", (0, -95, 0)), ("lake centre", (0, -135, 0)), ("viaduct", (0, -180, 6)), ("forest", (150, 150, 0))):
        print(f"  {name}: dark f{DARK.passes(p):.0f}, light f{WAVE.passes(p):.0f}")
