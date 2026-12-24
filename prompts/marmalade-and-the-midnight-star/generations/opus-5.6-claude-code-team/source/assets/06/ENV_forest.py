"""ENV_forest: 14,000 trees as instances of fourteen shapes, and fairy lights on some 900 of them. Where they stand: land06.forest().

CTRL_ENV_forest: wave, dark 0..1. Every light knows its moment from lib/fx_front.forest_lit_at (distance from the Great Tree / 320 m); 07 keys both controls.
"""
import math

import bpy
import numpy as np

import kit06 as K
import land06 as L
import shape06 as S
import snow06 as W
from core import meshkit as mk
from lib.fx_front import forest_lit_at

ASSET_ID = "ENV_forest"
A = np.array
TAU = 2 * math.pi


def outline(f, kind):
    """Radius of a fir at the fraction f of its height, as a share of its largest radius."""
    p = {0: 0.95, 1: 0.85, 2: 0.90, 3: 0.80, 4: 1.05, 5: 0.90, 6: 0.72}[kind]
    return (1 - f) ** p * (1 - 0.35 * S.smooth(0.12, 0.0, f)) + 0.03


def fir(quality, kind):
    h, r = L.SHAPES[kind]
    rng = np.random.default_rng(700 + kind)
    n = {"proxy": 44, "mid": 84, "hero": 150}[quality]
    if kind == 5:
        n = n * 2 // 3
    bag = K.Bag()
    sway = lambda z: A([0.10 * math.sin(z * 0.5 + kind), 0.10 * math.cos(z * 0.43 + kind * 2), 0.0]) * min(1.0, z / 3)
    if kind == 6:                                                              # bent under its snow
        sway = lambda z: A([0.35 * r * (z / h) ** 2.6 * 2.0, 0.0, -0.10 * h * (z / h) ** 5])
    zz = np.linspace(-0.6, h * 0.97, 7)
    bag.add(*K.tube(A([sway(max(z, 0)) + (0, 0, z) for z in zz]), np.linspace(0.026 * h, 0.012, 7), 6), wood=1.0)
    for i in range(n):
        f = 0.10 + 0.87 * ((i + 0.5) / n) ** 0.82
        a = i * 2.39996 + rng.uniform(-0.3, 0.3)
        ln = r * outline(f, kind) * rng.uniform(0.84, 1.12)
        z0 = f * h + 0.16 * ln
        droop = (0.42 if kind != 6 else 0.75) * rng.uniform(0.8, 1.2)
        w = min(0.62, 0.36 + 0.10 * r) * ln * rng.uniform(0.85, 1.15) + 0.06
        o, s, c0 = A([math.cos(a), math.sin(a), 0]), A([-math.sin(a), math.cos(a), 0]), sway(f * h)
        q = A([0.0, 0.45, 0.80, 1.0]) if quality == "proxy" else np.linspace(0, 1, 6)
        ww = w * np.interp(q, [0, 0.45, 0.80, 1.0], [0.25, 1.0, 0.72, 0.05])
        if quality != "proxy":
            ww = ww * (1 + 0.28 * np.where(np.arange(len(q)) % 2, 1, -1) * (q > 0.2) * (q < 0.99))          # a jagged edge
        line = c0 + o * (q * ln)[:, None] + A([0, 0, 1.0]) * (z0 - droop * ln * q ** 1.6 + 0.10 * ln * S.smooth(0.8, 1, q))[:, None]
        V = np.concatenate([line - s * ww[:, None] - A([0, 0, 0.34]) * ww[:, None], line, line + s * ww[:, None] - A([0, 0, 0.34]) * ww[:, None]])
        k = len(q)
        F = [(j * k + i2, j * k + i2 + 1, (j + 1) * k + i2 + 1, (j + 1) * k + i2) for j in range(2) for i2 in range(k - 1)]
        bag.add(V, F)
        if rng.random() < (0.86 if kind in (1, 3, 6) else 0.66):                                            # snow on its back
            t = 0.05 + 0.055 * ln * (1.6 if kind == 6 else 1.0)
            u = A([0.12, 0.45, 0.75, 0.93]) if quality == "proxy" else np.linspace(0.10, 0.95, 6)
            l2 = np.stack([np.interp(u, q, line[:, j]) for j in range(3)], 1)
            w2 = np.interp(u, q, ww) * 0.72 * A([0.7, 1, 1, 0.6] if quality == "proxy" else [0.7, 1.05, 0.9, 1.05, 0.9, 0.5])
            up = t * A([0.6, 1, 0.9, 0.35] if quality == "proxy" else [0.5, 0.9, 1.0, 1.0, 0.8, 0.3])
            V = np.concatenate([l2 - s * w2[:, None] - A([0, 0, 0.28]) * w2[:, None], l2 + A([0, 0, 1.0]) * up[:, None], l2 + s * w2[:, None] - A([0, 0, 0.28]) * w2[:, None]])
            k = len(u)
            bag.add(V, [(j * k + i2, j * k + i2 + 1, (j + 1) * k + i2 + 1, (j + 1) * k + i2) for j in range(2) for i2 in range(k - 1)], snow=1.0)
    bag.add(*K.ball(sway(h) + (0, 0, h * 0.965), (0.07, 0.07, 0.25), 6, 4), snow=1.0)
    ring = K.ball((0, 0, 0.05), (0.5 * r, 0.5 * r, 0.30), 10, 4)                                             # the little mound at its foot
    bag.add(*ring, snow=1.0)
    return bag


def feather(B, D, L, W, roof=0.45):
    """Many twigs at once: bases (n, 3), directions, lengths and half widths -> (V, F). Each is a slim leaf of needles with a ridge (roof: how steep its two sides are), bent down by its weight and pointed at the end."""
    n = len(B)
    D = D / np.linalg.norm(D, axis=1, keepdims=True)
    S0 = np.cross((0, 0, 1.0), D)
    S0 /= np.maximum(np.linalg.norm(S0, axis=1, keepdims=True), 1e-6)
    V = []
    for t, w in ((0.0, 0.35), (0.38, 1.0), (0.74, 0.72), (1.0, 0.04)):
        m = B + D * (t * L)[:, None] - A([0, 0, 1.0]) * (0.26 * t * t * L)[:, None]
        for sg, dz in ((-1, -roof), (0, 0.0), (1, -roof)):
            V.append(m + S0 * (sg * w * W)[:, None] + A([0, 0, 1.0]) * (dz * w * W)[:, None])
    V = np.stack(V, 1).reshape(-1, 3)
    q = A([(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(3) for j in range(2)])
    return V, (np.arange(n)[:, None, None] * 12 + q[None]).reshape(-1, 4)


def old_fir(quality, kind):
    """The same fir as fir(quality, kind), for the few that stand near a lens: whorls of boughs that sweep down and lift their ends, side twigs that hang from them, and cushions of snow on top."""
    h, r = L.SHAPES[kind]
    rng = np.random.default_rng(1700 + kind)
    bag = K.Bag()
    sway = lambda z: A([0.10 * math.sin(z * 0.5 + kind), 0.10 * math.cos(z * 0.43 + kind * 2), 0.0]) * min(1.0, z / 3)
    zz = np.linspace(-0.6, h * 0.98, 9)
    bag.add(*K.tube(A([sway(max(z, 0)) + (0, 0, z) for z in zz]), np.linspace(0.028 * h, 0.012, 9), 8), wood=1.0)
    n = {"proxy": 60, "mid": 120, "hero": 165}[quality]
    TB, TD, TL, TW, balls = [], [], [], [], []
    for i in range(n):
        f = 0.075 + 0.90 * ((i + 0.5) / n) ** 0.86
        a = i * 2.39996 + rng.uniform(-0.35, 0.35)
        ln = r * outline(f, kind) * rng.uniform(0.74, 1.14)
        o, s = A([math.cos(a), math.sin(a), 0]), A([-math.sin(a), math.cos(a), 0])
        droop = (0.50 - 0.42 * f) * rng.uniform(0.75, 1.25)                          # the lowest hang most, those at the top reach up
        q = np.linspace(0, 1, 7)
        bent = rng.uniform(-0.10, 0.10)
        line = sway(f * h) + A([0, 0, f * h + 0.14 * ln]) + o * (q * ln)[:, None] + s * (bent * ln * q * q)[:, None] + A([0, 0, 1.0]) * (-droop * ln * q ** 1.4 + 0.17 * ln * S.smooth(0.55, 1.05, q))[:, None]
        bag.add(*K.tube(line, np.linspace(0.016 + 0.010 * ln, 0.004, 7), 4), wood=1.0)
        at = lambda t: np.stack([np.interp(t, q, line[:, j]) for j in range(3)], -1)
        m = max(4, int(round(4.2 * ln + 2.5)))                                       # side twigs on each side
        for sg in (-1, 1):
            t = np.clip((np.arange(m) + 0.5 + rng.uniform(-0.3, 0.3, m)) / m * 0.86 + 0.12, 0.1, 0.98)
            tl = ln * (0.50 * np.sin(np.pi * np.clip(t * 0.80 + 0.16, 0, 1)) ** 0.9 + 0.05) * rng.uniform(0.75, 1.2, m)
            out = o[None] * rng.uniform(0.62, 1.0, m)[:, None] + s[None] * sg * rng.uniform(0.75, 1.05, m)[:, None] - A([0, 0, 1.0]) * (0.22 + 0.25 * rng.random(m))[:, None]
            b = at(t)
            TB.append(b), TD.append(out), TL.append(tl), TW.append(0.030 + 0.085 * tl)
            du = out / np.linalg.norm(out, axis=1, keepdims=True)
            for u, sd in ((0.28, 1), (0.42, -1), (0.62, 1), (0.76, -1)):               # and small ones on those
                TB.append(b + du * (u * tl)[:, None] - A([0, 0, 1.0]) * (0.26 * u * u * tl)[:, None])
                TD.append(du + np.cross((0, 0, 1.0), du) * sd * rng.uniform(0.7, 1.1, m)[:, None] - A([0, 0, 1.0]) * rng.uniform(0.15, 0.6, m)[:, None])
                TL.append(tl * (0.62 - 0.40 * u) * rng.uniform(0.8, 1.25, m) + 0.05)
                TW.append(0.026 + 0.075 * tl * (1 - 0.5 * u))
        TB.append(line[[4, 5, 5]]), TD.append(np.stack([line[6] - line[4], o * 0.9 + s * 0.35, o * 0.9 - s * 0.35])), TL.append(A([0.44, 0.30, 0.30]) * ln * rng.uniform(0.7, 1.0) + 0.06), TW.append(np.full(3, 0.035 + 0.05 * ln))
        if rng.random() < 0.72:                                                    # snow: a cushion along the bough, thick in the middle, never to the very end
            e0, e1 = rng.uniform(0.10, 0.34), rng.uniform(0.66, 0.92)
            for t in np.arange(e0, e1, 0.11 / max(ln, 0.35)):
                w = (0.055 + 0.105 * ln * math.sin(math.pi * min(1.0, (t - e0) / (e1 - e0) * 0.8 + 0.15))) * rng.uniform(0.75, 1.2)
                balls.append((*(at(t) + s * rng.uniform(-0.45, 0.45) * w * 1.5 + (0, 0, 0.03)), w, w * rng.uniform(0.45, 0.70), w * 0.45))
            for t, sg in zip(rng.uniform(0.3, 0.8, 3), (-1, 1, rng.choice([-1, 1]))):      # and pillows on some of the side twigs
                w = (0.05 + 0.055 * ln) * rng.uniform(0.7, 1.2)
                balls.append((*(at(t) + s * sg * ln * rng.uniform(0.12, 0.26) + (0, 0, -0.03 * ln)), w * 1.25, w * 0.60, w * 0.4))
    V, F = feather(np.concatenate(TB), np.concatenate(TD), np.concatenate(TL), np.concatenate(TW))
    bag.add(V, F, smooth=False)
    balls += [(*(sway(h) + (0, 0, h * z)), w, w * 1.3, w) for z, w in ((0.985, 0.055), (0.955, 0.08), (0.92, 0.10))]
    V, F = W.lumps(A(balls), {"proxy": 0.13, "mid": 0.075, "hero": 0.052}[quality], melt=0.03, rough=((0.30, 0.025), (0.13, 0.012)), seed=kind)
    bag.add(V, F, snow=1.0)
    bag.add(*K.ball((0, 0, 0.05), (0.5 * r, 0.5 * r, 0.30), 14, 6), snow=1.0)            # the little mound at its foot
    return bag


def tier_fir(quality, kind):
    """The fir of the middle distance (taller than 170 pixels in the four shots of land06.MIDDLE): boughs in whorls like flounces, a gap of shadow under each, and a broken edge of snow on every one. old_fir() with its boughs all the way round
    in a spiral is right beside a lens; from afar it closes to a plain dark cone (00, SH100 f1846)."""
    h, r = L.SHAPES[kind]
    rng = np.random.default_rng(2700 + kind)
    bag = K.Bag()
    sway = lambda z: A([0.10 * math.sin(z * 0.5 + kind), 0.10 * math.cos(z * 0.43 + kind * 2), 0.0]) * min(1.0, z / 3)
    zz = np.linspace(-0.6, h * 0.98, 9)
    bag.add(*K.tube(A([sway(max(z, 0)) + (0, 0, z) for z in zz]), np.linspace(0.028 * h, 0.012, 9), 6), wood=1.0)
    tiers = int(round(h * 1.05 + 2.5))
    F = 0.085 + 0.845 * (np.arange(tiers) / (tiers - 1)) ** 0.74
    F[1:-1] += rng.uniform(-0.27, 0.27, tiers - 2) * (F[2:] - F[:-2]) / 2                  # uneven gaps, uneven widths, crooked tiers: a tree, not stacked rings
    more = {"proxy": 0.65, "mid": 1.0, "hero": 1.25}[quality]
    TB, TD, TL, TW, balls = [], [], [], [], []
    for j, f in enumerate(F):
        gap = (F[min(j + 1, tiers - 1)] - F[max(j - 1, 0)]) * h / (2 if 0 < j < tiers - 1 else 1)
        R = r * outline(f, kind) * rng.uniform(0.83, 1.10)
        n = max(5, int(round((4.4 + 3.1 * R) * more)))
        turn, tilt, lean = rng.uniform(0, TAU), rng.uniform(0, TAU), rng.uniform(0.10, 0.36) * gap      # no tier lies quite level
        bare = rng.uniform(0, TAU)                                                # on one side the wind has taken the snow
        for i in range(n):
            a = turn + TAU * (i + rng.uniform(-0.22, 0.22)) / n
            ln = R * rng.uniform(0.78, 1.14) * (0.62 if rng.random() < 0.14 else 1.0)
            o, s = A([math.cos(a), math.sin(a), 0]), A([-math.sin(a), math.cos(a), 0])
            droop = (0.46 - 0.26 * f) * rng.uniform(0.88, 1.12)
            q = np.linspace(0, 1, 6)
            line = sway(f * h) + A([0, 0, f * h + 0.16 * ln + lean * math.cos(a - tilt) + rng.uniform(-0.17, 0.17) * gap]) + o * (q * ln)[:, None] + A([0, 0, 1.0]) * (-droop * ln * q ** 1.25 + 0.11 * ln * S.smooth(0.6, 1.05, q))[:, None]
            bag.add(*K.tube(line, np.linspace(0.014 + 0.010 * ln, 0.004, 6), 3), wood=1.0)
            at = lambda t: np.stack([np.interp(t, q, line[:, k]) for k in range(3)], -1)
            m = max(3, int(round((3.0 * ln + 2.0) * min(1.0, more))))
            for sg in (-1, 1):                                                    # twigs lie flat to both sides, so that the flounce is thin and the next one hangs in its shadow
                t = np.clip((np.arange(m) + 0.5 + rng.uniform(-0.3, 0.3, m)) / m * 0.84 + 0.14, 0.1, 0.98)
                tl = ln * (0.46 * np.sin(np.pi * np.clip(t * 0.78 + 0.18, 0, 1)) ** 0.9 + 0.07) * rng.uniform(0.8, 1.2, m)
                out = o[None] * rng.uniform(0.7, 1.05, m)[:, None] + s[None] * sg * rng.uniform(0.75, 1.05, m)[:, None] - A([0, 0, 1.0]) * (0.16 + 0.20 * rng.random(m))[:, None]
                b = at(t)
                TB.append(b), TD.append(out), TL.append(tl), TW.append(0.045 + 0.13 * tl)
                du = out / np.linalg.norm(out, axis=1, keepdims=True)
                for u, sd in ((0.34, 1), (0.60, -1)):
                    TB.append(b + du * (u * tl)[:, None] - A([0, 0, 1.0]) * (0.26 * u * u * tl)[:, None])
                    TD.append(du + np.cross((0, 0, 1.0), du) * sd * rng.uniform(0.7, 1.1, m)[:, None] - A([0, 0, 1.0]) * rng.uniform(0.10, 0.40, m)[:, None])
                    TL.append(tl * (0.66 - 0.36 * u) * rng.uniform(0.8, 1.25, m) + 0.06)
                    TW.append(0.040 + 0.11 * tl * (1 - 0.5 * u))
            m = max(4, int(round((4.5 * ln + 2.0) * min(1.0, more))))             # the fringe that hangs under it: dark green between one edge of snow and the next
            t, y = rng.uniform(0.35, 1.0, m), rng.uniform(-1, 1, m)
            wide = ln * (0.10 + 0.34 * np.sin(np.pi * np.minimum(1.0, t * 0.85 + 0.1)))
            TB.append(at(t) + s[None] * (y * wide)[:, None] - A([0, 0, 1.0]) * (0.05 + 0.30 * np.abs(y) * wide)[:, None])
            TD.append(o[None] * rng.uniform(0.35, 0.75, m)[:, None] + s[None] * (0.5 * y)[:, None] - A([0, 0, 1.0]) * rng.uniform(0.7, 1.3, m)[:, None])
            TL.append(min(0.55, 0.62 * gap) * rng.uniform(0.6, 1.1, m)), TW.append(np.full(m, 0.050 + 0.040 * ln))
            TB.append(line[[3, 4, 4]]), TD.append(np.stack([line[5] - line[3], o * 0.9 + s * 0.35, o * 0.9 - s * 0.35])), TL.append(A([0.50, 0.34, 0.34]) * ln * rng.uniform(0.8, 1.05) + 0.06), TW.append(np.full(3, 0.045 + 0.07 * ln))
            if rng.random() < 0.84 - 0.60 * max(0.0, math.cos(a - bare)) ** 3:      # the edge of snow: along the outer two thirds of the bough and out on its side twigs
                e0 = rng.uniform(0.40, 0.58)
                for t in np.arange(e0, 0.96, 0.15 / max(ln, 0.45)):
                    wide = ln * (0.10 + 0.30 * math.sin(math.pi * min(1.0, t * 0.85 + 0.1)))
                    for y in ((0.0,) if wide < 0.16 else (-0.62, 0.0, 0.62) if wide < 0.42 else (-0.8, -0.28, 0.28, 0.8)):
                        if rng.random() < 0.80:
                            w = (0.052 + 0.044 * ln) * rng.uniform(0.7, 1.35)
                            balls.append((*(at(t) + s * (y + rng.uniform(-0.14, 0.14)) * wide + A([0, 0, 0.035 - 0.30 * abs(y) * wide])), w * 1.25, w * rng.uniform(0.62, 0.95), w * 0.55))
    m = 34                                                                        # the leader wears needles up to its point, no bare pole
    t, a = np.linspace(0.70, 0.985, m), np.arange(m) * 2.39996
    TB.append(A([sway(v * h) + (0, 0, v * h) for v in t])), TD.append(np.stack([np.cos(a), np.sin(a), np.linspace(-0.25, 0.9, m)], 1)), TL.append(np.linspace(0.42, 0.16, m)), TW.append(np.linspace(0.085, 0.045, m))
    V, Q = feather(np.concatenate(TB), np.concatenate(TD), np.concatenate(TL), np.concatenate(TW), 0.85)
    bag.add(V, Q, smooth=False)
    balls += [(*(sway(h) + (0, 0, h * z)), w, w * 1.3, w) for z, w in ((0.985, 0.055), (0.955, 0.08), (0.92, 0.10))]
    V, Q = W.lumps(A(balls), {"proxy": 0.13, "mid": 0.085, "hero": 0.062}[quality], melt=0.03, rough=((0.30, 0.025), (0.13, 0.012)), seed=kind)
    bag.add(V, Q, snow=1.0)
    bag.add(*K.ball((0, 0, 0.05), (0.5 * r, 0.5 * r, 0.30), 14, 6), snow=1.0)            # the little mound at its foot
    return bag


def birch(quality):
    h, r = L.SHAPES[7]
    rng = np.random.default_rng(77)
    bag = K.Bag()
    line = lambda z: A([0.25 * math.sin(z * 0.45), 0.20 * math.sin(z * 0.6 + 1), z])
    bag.add(*K.tube(A([line(z) for z in np.linspace(-0.5, h * 0.96, 10)]), np.linspace(0.13, 0.02, 10), 7), mat=1)
    for i in range({"proxy": 22, "mid": 40, "hero": 60}[quality]):
        f = 0.32 + 0.62 * i / 40 if quality != "proxy" else 0.32 + 0.62 * i / 22
        f = min(f, 0.95)
        a, ln = i * 2.4, r * (1.15 - f) * rng.uniform(0.8, 1.2)
        o = A([math.cos(a), math.sin(a), 0])
        q = np.linspace(0, 1, 4)[:, None]
        X = line(f * h) + o * ln * q + A([0, 0, 1.0]) * (1.1 * ln * q ** 0.8 - 0.35 * ln * q ** 3)
        bag.add(*K.tube(X, [0.030, 0.022, 0.014, 0.004], 4), mat=2)
        for j in range(2):
            b = X[1 + j]
            o2 = A([math.cos(a + 0.7 - 1.4 * j), math.sin(a + 0.7 - 1.4 * j), 0])
            bag.add(*K.tube(b + o2 * ln * 0.45 * q + A([0, 0, 1.0]) * (0.4 * ln * q - 0.5 * ln * q ** 2), [0.012, 0.010, 0.007, 0.002], 3), mat=2)
        bag.add(X[:3] + (0, 0, 0.03), [(0, 1, 2)], snow=1.0) if False else None
    return bag


def build(quality):
    col, root = K.start(ASSET_ID)
    ctrl = K.control(ASSET_ID, col, root)
    mat = K.tree_material("LAND_fir", "#15504C", "#469684", "#E4EEFF", land=(K.visitor("ENV_village", col, root), ctrl))
    bark, twig = mk.simple_material("LAND_birch_bark", "#D9D3CC", rough=0.8, noise=0.25), mk.simple_material("LAND_birch_twig", "#5A4A50", rough=0.9)
    shapes = K.shapes_collection(f"{ASSET_ID}_shapes_{quality}", [fir(quality, k).mesh(f"{ASSET_ID}_fir_{quality}_{k}", [mat]) for k in range(7)] + [birch(quality).mesh(f"{ASSET_ID}_birch_{quality}", [mat, bark, twig])]
                                 + [old_fir(quality, k).mesh(f"{ASSET_ID}_oldfir_{quality}_{k}", [mat]) for k in (0, 1, 4)]
                                 + [tier_fir(quality, k).mesh(f"{ASSET_ID}_tierfir_{quality}_{k}", [mat]) for k in (0, 1, 4)])
    f = L.forest()
    same = np.where(f["kind"] >= 8, np.take([0, 1, 4, 0, 1, 4], np.clip(f["kind"] - 8, 0, 5)), f["kind"])         # the plain shape of the same outline
    n = len(f["pos"])
    rng = np.random.default_rng(9)
    turn = np.stack([rng.uniform(-0.05, 0.05, n), rng.uniform(-0.05, 0.05, n), f["yaw"]], 1)
    rgb, wears = A([mk.srgb(h)[:3] for h in L.FIR_HUES]), L.FIR_WEARS
    style, own = L.fir_styles(f)
    own = own * (1.0, 0.9, 0.9)
    dark = ~f["lights"]                                                         # what a lit fir throws on its neighbours has its own colours too: gold on dark needles is brown
    own[dark] = L.fir_light(*f["pos"][dark, :2].T) * (0.9, 1.0, 1.0)
    K.scatter(f"{ASSET_ID}_trees", col, root, shapes, f["pos"], f["kind"], turn, f["size"], [mat],
              spill=L.spill(f["pos"][:, 0], f["pos"][:, 1]), woods=L.woods(f["pos"][:, 0], f["pos"][:, 1], firs=False) * dark, lit=np.ones(n), own=own, white=f["white"].astype(float))

    # fairy lights
    X, at, hue = [], [], []
    for i in np.concatenate([np.flatnonzero(f["lights"] & (f["late"] < 0)), np.flatnonzero(f["late"] >= 0)]):
        kd, z, p = int(same[i]), f["size"][i], f["pos"][i]
        h, r = L.SHAPES[kd]
        k = int(rng.integers(12, 24)) if kd != 5 else 9
        q = (np.arange(k) + rng.uniform(-0.3, 0.3, k) + 0.5) / k
        q = 0.12 + 0.82 * q ** 0.9
        a = np.arange(k) * 1.9 + rng.uniform(0, TAU)
        rad = np.array([outline(v, kd) for v in q]) * r * 1.02 + 0.06
        X.append(p + np.stack([rad * np.cos(a), rad * np.sin(a), q * h - 0.24 * rad], 1) * z)
        at.append(np.full(k, forest_lit_at(p[0], p[1])) + rng.uniform(-0.006, 0.006, k))
        hue.append(rng.choice(7, k, p=wears[style[i]]))
    X, at, hue = np.concatenate(X), np.clip(np.concatenate(at), 0, 1), np.concatenate(hue)
    V, F = K.ball((0, 0, 0), (1, 1, 1.2), *{"proxy": (5, 3), "mid": (6, 4), "hero": (8, 6)}[quality])
    W, F, who = K.many(V, F, X, rng.uniform(0.085, 0.125, len(X)))
    rgb = np.column_stack([rgb, np.ones(7)])
    bulb = K.bulb_material("LAND_fairylights", ctrl, strength=9.0, glass=0.0)
    K.link(f"{ASSET_ID}_fairylights", K.mesh(f"{ASSET_ID}_fairylights", W, F, [bulb], 0, True, {"lit_at": at[who], "tint": rgb[hue][who]}), col, root)
    print(f"[film] {ASSET_ID}: {n} trees, {int(f['lights'].sum())} with {len(X)} lights")
    return col
