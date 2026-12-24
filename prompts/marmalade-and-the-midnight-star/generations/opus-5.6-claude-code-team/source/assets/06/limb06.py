"""06: wood of the Great Tree near a lens (limbs with bark and a tip instead of a sawn tube) and its cones. Used by PRP_greattree.py; numpy only."""
import math
from functools import lru_cache

import numpy as np

try:
    import kit06 as K
except ImportError:                                                             # outside Blender: cones() only
    K = None
import shape06 as S
import skirt06 as SK
import tree06 as T

A, TAU = np.array, 2 * math.pi
# 07's ten jewels in SH080 (06-from-07-ornaments-sh080.md): nothing of mine within these balls
JEWELS = A([(6.09, -4.43, 3.24, 0.50), (6.41, -1.87, 8.20, 0.50), (6.57, 0.53, 9.80, 0.60), (6.41, 1.97, 10.60, 0.50), (3.69, 1.49, 13.64, 0.56), (1.29, 2.45, 17.00, 0.55), (-0.63, 2.93, 18.76, 0.45),
            (-2.39, 1.49, 19.24, 0.35), (-2.39, 0.53, 20.52, 0.46), (1.45, 0.21, 23.08, 0.55)])


def limb(P, r, seg, seed=0, step=0.05, tip=0.22):
    """(V, F, crack) of a bough along P with radius r (number or one per point). Never thicker than r: bark only takes away, the last `tip` metres run out to a point. crack: 0 on the plates, 1 in the joints."""
    P = np.asarray(P, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    L = s[-1]
    q = np.linspace(0, L, max(6, int(math.ceil(L / step)) + 1))
    r = np.interp(q, s, np.broadcast_to(np.asarray(r, float), (len(P),)))
    P = np.stack([np.interp(q, s, P[:, i]) for i in range(3)], 1)
    u = np.clip((q - (L - min(tip, 0.6 * L))) / min(tip, 0.6 * L), 0, 1)
    r = np.maximum(r * np.sqrt(np.clip(1 - u ** 1.6, 0, 1)), 0.004)
    V, F = K.tube(P, np.ones(len(P)), seg)
    n = len(P) * seg
    a, rng = np.linspace(0, TAU, seg, endpoint=False), np.random.default_rng(1000 + seed)
    f = rng.uniform(0, TAU, 6)
    th, ss = np.meshgrid(a, q)
    # long plates that wander round the bough and break here and there
    w = 0.9 * np.sin(ss * 4.1 + f[0]) + 0.6 * np.sin(ss * 9.7 + f[1])
    k = max(3, seg // 5)
    h = np.abs(np.sin(0.5 * k * th + w)) * (0.72 + 0.28 * np.sin(ss * 21.0 + 2.0 * th + f[2]))
    crack = np.clip(1.0 - h * 1.55, 0, 1)
    knot = np.zeros(ss.shape)
    for _ in range(int(L * 1.3) + 1):
        c, b = rng.uniform(0.1, 0.9) * L, rng.uniform(0, TAU)
        knot = np.maximum(knot, np.exp(-(((ss - c) / 0.045) ** 2 + ((np.angle(np.exp(1j * (th - b)))) / 0.42) ** 2)))
    m = 1.0 - 0.13 * crack - 0.05 * (0.5 + 0.5 * np.sin(ss * 6.3 + f[3])) * (1 - knot)
    mid = np.repeat(P, seg, 0)
    V = np.asarray(V, float)
    V[:n] = mid + (V[:n] - mid) * (r[:, None] * m).reshape(-1, 1)
    out = np.r_[crack.ravel(), np.zeros(len(V) - n)]
    return V, F, np.clip(out, 0, 1)


def cone(quality):
    """(V, F, tip) of a fir cone 1 long, hanging from the origin down -Z: scales in a spiral round a dark body. tip: 0 at the root of a scale, 1 at its rim."""
    n, seg, rings = {"proxy": (16, 4, 3), "mid": (64, 6, 4), "hero": (84, 8, 4)}[quality]
    bag, tip = K.Bag(), []
    V, F = K.ball((0, 0, -0.45), (0.135, 0.135, 0.42), 8, 6)
    bag.add(V, F)
    tip.append(np.zeros(len(V)))
    for i in range(n):
        u = (i + 0.5) / n
        z, a = 0.02 - 0.86 * u, i * 2.39996
        R = 0.150 * math.sin(math.pi * min(0.95, 0.20 + 0.75 * u ** 0.9)) ** 0.6                    # slender, a little thicker above the middle
        size = 0.155 * (0.62 + 0.55 * math.sin(math.pi * min(1.0, 0.1 + 0.85 * u)) ** 0.7)
        V, F = K.ball((0, 0, 0), (size * 0.80, size * 0.60, size * 0.10), seg, rings)
        V = np.asarray(V, float)
        t = np.clip(V[:, 0] / (size * 0.80) * 0.5 + 0.5, 0, 1)
        V[:, 1] *= 0.60 + 0.40 * np.sin(math.pi * np.clip(t, 0.05, 0.62) / 1.24) - 0.35 * np.clip((t - 0.70) / 0.30, 0, 1) ** 2      # a shield with a blunt point
        V[:, 2] += 0.42 * size * np.clip(t - 0.45, 0, 1) ** 1.6                                   # its rim stands off
        d = math.radians(-66 + 10 * math.sin(i * 1.7))                                          # they lie over each other like shingles and point to the lower end
        x, y = V[:, 0] * math.cos(d) - V[:, 2] * math.sin(d) + R, V[:, 1]
        w = V[:, 0] * math.sin(d) + V[:, 2] * math.cos(d) + z - 0.04
        bag.add(np.stack([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), w], 1), F)
        tip.append(t)
    return bag.verts(), np.concatenate(bag.Q), np.concatenate(tip)


@lru_cache(None)
def cones():
    """dict(pos, size, turn (n, 3)): cones in twos and threes under the tips of twigs, where a lens comes near. Out of his way, off the garland, the lights, the glass and 07's jewels."""
    q, rng = T.sprays(), np.random.default_rng(404)
    X = q["tip"] + (0, 0, -0.015)
    px = np.maximum(T.pixels(X, 0.1, ("SH010", "SH020", "SH080", "SH090", "SH110")), 0.8 * T.pixels(X, 0.1, ("SH050", "SH060", "SH100", "SH120")))
    mid = X - (0, 0, 0.12)
    ok = (px > 190) & T.twig_free() & (T.capsule_gap(mid, T.climbers()) > 0.22) & (T.garland_gap(mid) > 0.20) & (T.capsule_gap(mid, T.lanes()) > 0.20) & (T.capsule_gap(mid, T.bodies()) > 0.25)
    ok &= ~T.at_ears(mid, 0.12) & (np.hypot(mid[:, 0], mid[:, 1]) > 0.74 * S.tree_radius(mid[:, 2])) & (mid[:, 2] > 1.0) & (mid[:, 2] < 22.5)
    ok &= (np.linalg.norm(mid[:, None] - JEWELS[None, :, :3], axis=2) > JEWELS[None, :, 3] + 0.12).all(1)
    X, mid = X[ok], mid[ok]
    balls = A([(*c, r) for c, r, _ in T.ornaments() + T.garland_baubles()] + [(*t["c"], t["r"]) for t in SK.trinkets()] + [(*p, z * 1.3) for p, z in zip(T.bulbs()["pos"], T.bulbs()["size"])])
    X = X[rng.permutation(len(X))]
    keep = []
    for p in X:
        if keep and np.min(np.linalg.norm(A(keep) - p, axis=1)) < 1.35:
            continue
        if (np.linalg.norm(balls[:, :3] - p + (0, 0, 0.12), axis=1) < balls[:, 3] + 0.16).any():
            continue
        keep.append(p)
    pos, size, turn = [], [], []
    for p in keep:
        n = int(rng.choice((2, 3), p=(0.6, 0.4)))
        b = rng.uniform(0, TAU)
        for i in range(n):
            a = b + i * TAU / n + rng.uniform(-0.3, 0.3)
            pos.append(p + 0.028 * A([math.cos(a), math.sin(a), 0]) - (0, 0, 0.01 * i))
            size.append(rng.uniform(0.24, 0.31))
            lean = rng.uniform(0.16, 0.34)                                         # they spread at the lower end
            turn.append((0.0, -lean, a))
    return dict(pos=A(pos), size=A(size), turn=A(turn))


if __name__ == "__main__":
    c = cones()
    print(len(c["pos"]), "cones", "height", np.round(np.quantile(c["pos"][:, 2], (0, 0.25, 0.5, 0.75, 1)), 1))
