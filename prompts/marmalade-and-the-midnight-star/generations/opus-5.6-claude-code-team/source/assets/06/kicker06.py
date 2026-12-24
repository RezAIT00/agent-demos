"""06: the end of the garland (SH110, he takes off at f2129): the velvet runs into the tip of a fir bough, packed with snow and bent up like a ski jump. Used by PRP_greattree.py; numpy only.

Everything is laid out in a straight frame (s along the track, 0 = its published end; y to the right; z up from the track) and then bent along the curve. The track itself does not change:
the snow lies 6 mm over it. Beyond the end the tip rises from 15 to 31 degrees; he leaves it at 34, so it stays under him."""
import math

import numpy as np

import kit06 as K
import tree06 as T

A = np.array
START, TIP = -1.30, 0.34


def _smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def track():
    """(s, points) of the last 2.6 m of the track and of the tip beyond it."""
    G, _ = T.garland()
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]
    d -= d[-1]
    s0 = np.arange(-2.6, 0.001, 0.05)
    P = np.stack([np.interp(s0, d, G[:, i]) for i in range(3)], 1)
    t = P[-1] - P[-3]
    yaw, up = math.atan2(t[1], t[0]), math.atan2(t[2], math.hypot(t[0], t[1]))
    s1, Q, p = [], [], P[-1]
    for k in range(1, 10):
        a = up + (math.radians(31) - up) * min(1.0, k / 7)
        p = p + 0.05 * A([math.cos(yaw) * math.cos(a), math.sin(yaw) * math.cos(a), math.sin(a)])
        s1.append(0.05 * k)
        Q.append(p)
    return np.r_[s0, s1], np.vstack([P, Q])


def wide(s):
    """Half the width of the bough's tip compared with the garland's."""
    return 1.0 - 0.40 * _smooth(-0.55, TIP + 0.05, s) ** 1.2


def bend(X, dish=True):
    """Points (s, y, z) -> the world. dish: z counts from the hollow of the half-pipe, which gets flatter towards the tip."""
    X = np.asarray(X, float)
    s, P = track()
    t, S, U = K.frames(P)
    at = lambda V: np.stack([np.interp(X[:, 0], s, V[:, i]) for i in range(3)], 1)
    z = X[:, 2] + (0.16 * np.minimum(np.abs(X[:, 1]) / 0.45, 1.0) ** 2 * (1.0 - 0.65 * _smooth(-0.9, 0.25, X[:, 0])) if dish else 0.0)
    return at(P) + at(S) * X[:, 1:2] + at(U) * z[:, None]


def turned(X, D):
    """Directions (along, right, up) at the places X -> unit vectors in the world."""
    s, P = track()
    t, S, U = K.frames(P)
    at = lambda V: np.stack([np.interp(X[:, 0], s, V[:, i]) for i in range(3)], 1)
    d = at(t) * D[:, 0:1] + at(S) * D[:, 1:2] + at(U) * D[:, 2:3]
    return d / np.linalg.norm(d, axis=1, keepdims=True)


def snow():
    """(balls, flat tops) in the straight frame, for snow06.lumps: a run in the middle, worn hollow by those who slid here before him, and at its sides broken clods in groups, with room between them for the twigs."""
    r = np.random.default_rng(2129)
    B, top = [], []
    P = np.zeros((0, 2))                                                           # the packed run: places at random, none closer than 6.5 cm to the next (in rows it looks like a washboard from above, SH080 f1450)
    for c in np.column_stack([r.uniform(-1.14, TIP - 0.05, 2600), r.uniform(-0.40, 0.40, 2600)]):
        if not len(P) or np.min(np.hypot(*(P - c).T)) > 0.065:
            P = np.vstack([P, c])
    for s, y in P:
        w = wide(s)
        thin = 1 - _smooth(-1.15, -0.55, s + 0.16 * math.sin(y * 9.0 + 1.0) + 0.09 * math.sin(y * 23.0))      # it begins in tongues and patches on the velvet
        q = abs(y) / 0.40
        if r.random() < thin * (0.80 - 0.55 * q):
            continue
        B.append((s, y * w, -0.035, r.uniform(0.080, 0.120) * (1 - 0.25 * thin), 0.06, 0.07 + 0.07 * _smooth(-0.6, 0.2, s)))
        top.append(0.006 - 0.012 * thin * r.random() + 0.012 * q * r.random())
    for sg in (-1, 1):                                                             # clods pushed to both sides: groups of a big one with smaller ones on and beside it
        s = START + 0.05
        while s < TIP - 0.10:
            g, w = _smooth(START, -0.35, s), wide(s)
            R = r.uniform(0.070, 0.115) * (0.70 + 0.45 * g)
            y = 0.560 * w + r.uniform(-0.02, 0.05)
            B.append((s, sg * y, 0.020 * g + r.uniform(-0.01, 0.02), R, R * r.uniform(0.70, 1.05), R * 1.1))
            top.append(1e9)
            for _ in range(int(3 + 5 * g)):
                a, e, q = r.uniform(0, 6.283), R * r.uniform(0.55, 1.25), R * r.uniform(0.22, 0.52)
                B.append((s + e * math.cos(a), sg * (y + 0.65 * e * math.sin(a)), 0.02 * g + R * r.uniform(-0.35, 0.62), q, q * r.uniform(0.75, 1.1), q))
                top.append(1e9)
            s += R * r.uniform(1.15, 2.1)                                            # now and then a gap
    for y in np.linspace(-0.36, 0.36, 8):                                          # the nose: worn round, broken at both corners
        q = abs(y) / 0.36
        R = r.uniform(0.070, 0.105)
        B.append((TIP - 0.05 - 0.15 * q ** 2 + r.uniform(-.025, .025), y * 0.95, -0.070 - 0.03 * q, R, R * 0.85, R * r.uniform(0.8, 1.2)))
        top.append(0.010 + 0.02 * q)
    for sg in (-1, 1):                                                             # between the packed run and the clods: at the very end the cloth showed red there (SH080 f1450)
        for s in np.linspace(-0.45, TIP - 0.12, 7):
            B.append((s, sg * 0.44 * wide(s), -0.020, 0.085, 0.055, 0.085))
            top.append(0.016)
    for _ in range(26):                                                            # what hangs below the nose and the sides in the needles
        s, sg = r.uniform(-0.8, TIP - 0.02), r.choice((-1, 1))
        w, q = wide(s), r.uniform(0.018, 0.045)
        B.append((s, sg * (0.60 * w + r.uniform(0.0, 0.10)), r.uniform(-0.17, -0.05), q, q, q * 1.2))
        top.append(1e9)
    return closed(B, top)


def closed(B, top):
    """The same with every hole in the run filled: a single red patch of velvet in the white reads as dirt (SH080 f1450). Only the velvet at the start stays free, where the snow begins in tongues."""
    s, y = np.meshgrid(np.arange(START, TIP - 0.06, 0.01), np.arange(-0.46, 0.461, 0.01), indexing="ij")
    h = np.full(s.shape, -1.0)

    def lay(b, t):
        q = 1 - ((s - b[0]) / b[3]) ** 2 - ((y - b[1]) / b[4]) ** 2
        return np.maximum(h, np.where(q > 0, np.minimum(b[2] + b[5] * np.sqrt(np.maximum(q, 0)), t), -1))
    for b, t in zip(B, top):
        h = lay(b, t)
    bare = (h < 0.003) & (np.abs(y) < 0.47 * wide(s))
    free = bare & (s < START + 0.03)
    while True:                                                                    # the free velvet is what hangs together with the start
        g = free.copy()
        g[1:] |= free[:-1]
        g[:-1] |= free[1:]
        g[:, 1:] |= free[:, :-1]
        g[:, :-1] |= free[:, 1:]
        g &= bare
        if g.sum() == free.sum():
            break
        free = g
    B, top = list(B), list(top)
    while True:
        i = np.flatnonzero((h < 0.003) & bare & ~free)
        if not len(i):
            return A(B), A(top)
        k = i[len(i) // 2]
        B.append((s.flat[k], y.flat[k], -0.035, 0.055, 0.050, 0.075))
        top.append(0.005)
        h = lay(B[-1], top[-1])


def sprays():
    """The twigs of the bough: they lean out and forward like the end of a real fir bough. Same form as tree06.sprays()."""
    r = np.random.default_rng(77)
    X, D, Z, W = [], [], [], []
    for sg in (-1, 1):
        for s in np.arange(-1.15, TIP - 0.02, 0.040):
            f, w = _smooth(-1.1, TIP, s), wide(s)
            for z, up in ((-0.02, 0.10), (-0.11, -0.12), (-0.19, -0.42)):
                if r.random() < 0.18:
                    continue
                X.append((s + r.uniform(-.03, .03), sg * (0.50 - 0.5 * max(0.0, -0.11 - z)) * w, z - 0.02 * r.random()))
                D.append((0.15 + 1.15 * f + r.uniform(-.25, .25), sg * r.uniform(0.75, 1.15), up + r.uniform(-.16, .16)))
                Z.append(r.uniform(0.62, 1.02) * (1.0 - 0.22 * f))
                W.append(r.random() < (0.42 if z > -0.05 else 0.15))
    for i in range(46):                                                            # the tip itself
        y = r.uniform(-0.36, 0.36)
        X.append((TIP - 0.10 - 0.16 * (y / 0.36) ** 2 - 0.05 * r.random(), y * 0.9, r.uniform(-0.24, -0.09)))
        D.append((1.0, 1.7 * y + r.uniform(-.2, .2), r.uniform(-0.55, 0.02)))
        Z.append(r.uniform(0.48, 0.86))
        W.append(r.random() < 0.35)
    for sg in (-1, 1):                                                             # twigs that stick out through the snow between the clods, outwards and forward: the white is never one piece
        for s in np.arange(-1.10, TIP - 0.06, 0.060):
            w = wide(s)
            X.append((s + r.uniform(-.03, .03), sg * (0.545 * w + r.uniform(0.0, 0.05)), r.uniform(0.00, 0.045)))
            D.append((r.uniform(0.35, 1.25), sg * r.uniform(0.65, 1.15), r.uniform(0.12, 0.42)))
            Z.append(r.uniform(0.34, 0.60))
            W.append(r.random() < 0.35)
    for i in range(60):                                                            # below, over the wood
        s = r.uniform(-1.2, TIP - 0.1)
        X.append((s, r.uniform(-0.28, 0.28) * wide(s), r.uniform(-0.30, -0.18)))
        D.append((r.uniform(0.3, 1.0), r.uniform(-0.8, 0.8), r.uniform(-1.0, -0.45)))
        Z.append(r.uniform(0.5, 0.85))
        W.append(False)
    X, D = A(X), turned(A(X), A(D))
    B = bend(X, dish=False)
    n = len(B)
    return dict(base=B, yaw=np.arctan2(D[:, 1], D[:, 0]), pitch=np.arcsin(D[:, 2]), roll=r.uniform(-0.5, 0.5, n), size=A(Z), snow=A(W))


def wood():
    """[(points, radii)]: the bough under it and three side branches that show at the tip."""
    m = A([(-2.3, 0.05, -0.55), (-1.7, 0.03, -0.42), (-1.1, 0.0, -0.32), (-0.6, 0.0, -0.25), (-0.2, 0.0, -0.20), (0.1, 0.0, -0.17), (TIP + 0.04, 0.0, -0.13)])
    out = [(bend(m, False), np.linspace(0.105, 0.030, len(m)))]
    for s, y, e in ((-0.75, 0.42, -0.25), (-0.65, -0.44, -0.18), (-0.25, 0.30, 0.22), (-0.2, -0.29, 0.24)):
        q = A([(s, 0, -0.25), (s + (e - s) * 0.5, y * 0.62, -0.23), (e, y, -0.15)])
        out.append((bend(q, False), A([0.045, 0.034, 0.016])))
    return out
