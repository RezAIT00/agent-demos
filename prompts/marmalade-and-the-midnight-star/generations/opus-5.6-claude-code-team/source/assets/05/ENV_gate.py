"""ENV_gate at (0, -95, 0): a carved arch between two stone piers. Free opening: 8.6 m wide, 6.0 m high in the middle. Sign WHISKERWICK on both sides.
On the west pier sits a stone cat. It has been looking at the stone fish on the east pier since the gate was built."""
import math

import numpy as np

import goods05
import layout05 as L
import letters05
from env05 import Env
from kit05 import A, B, Wobble, rot
from yardparts05 import pillow

ASSET_ID = "ENV_gate"
Y = -95.0
HALF, SPRING, TOP = 4.30, 3.40, 6.02                       # half width of the opening, where the arch begins, its highest point below
STONE, HEWN, SNOW, IRON, BRASS = ("stone", "#8E8A92"), ("plaster", "#7C7A88"), ("snow", None), ("iron", None), ("brass", None)


def arch(t, out=0.0):
    """Points of the arch, t from 0 (west) to 1 (east); out: metres above the lower edge."""
    a = math.pi * (1 - A(t))
    return np.stack([(HALF + out) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.8, 0 * a + Y, SPRING + (TOP - SPRING + out) * np.sin(a) ** 0.85], -1)


def pier(b, x, r):
    """Courses of hewn stones round a core, no joint above another."""
    z, k = -0.35, 0
    while z < 3.36:
        h = min(r.uniform(0.27, 0.36), 3.40 - z)
        foot = z < 0.75
        half = (0.80 if foot else 0.62) * (1 - 0.018 * z)
        b.block((x, Y, z + h / 2), (2 * half - 0.16, 2 * half - 0.16, h + 0.02), ("stone", "#6E6A74"), 0.01)
        for f in range(4):                                  # each side: from one corner to just before the next, so the corners interlock
            a = math.pi / 2 * f
            u, n = A((math.cos(a), math.sin(a), 0)), A((math.sin(a), -math.cos(a), 0))
            deep = 0.24
            s0, s1 = -half + (deep if (f + k) % 2 else 0), half - (deep if (f + k + 1) % 2 else 0)
            m = 2 if s1 - s0 < 1.2 else 3
            c = np.r_[s0, np.sort(s0 + (s1 - s0) * (np.arange(1, m) / m + r.uniform(-0.09, 0.09, m - 1))), s1]
            for p, q in zip(c, c[1:]):
                o = n * (half - deep / 2 + r.uniform(-0.012, 0.022)) + u * (p + q) / 2
                b.block((x + o[0], Y + o[1], z + h / 2), (q - p - 0.014, deep, h - 0.014), STONE, 0.035, R=rot(z=math.degrees(a) + r.uniform(-1.2, 1.2), x=r.uniform(-1.2, 1.2)))
        z += h
        k += 1
    b.block((x, Y, 3.52), (1.50, 1.50, 0.22), HEWN, 0.05)
    b.block((x, Y, 3.36), (1.34, 1.34, 0.12), HEWN, 0.03)


def cat(b, x):
    """Sits upright on the pier, 0.85 m, looks east at the fish."""
    s = ("plaster", "#8F8D9C")
    with b.at((x, Y, 3.62), rot(z=78)):                      # its front (-Y) turns to the other pier
        b.block((0, 0, 0.04), (0.54, 0.62, 0.10), HEWN, 0.025)
        b.lathe([(0.22, 0.08), (0.235, 0.20), (0.20, 0.36), (0.14, 0.52), (0.11, 0.60)], s, (0, 0.05, 0), 18)
        for k in (-1, 1):
            b.ball((k * 0.13, 0.03, 0.17), (0.10, 0.17, 0.12), s, 12, 8)
            b.tube([(k * 0.065, -0.10, 0.42), (k * 0.07, -0.17, 0.25), (k * 0.07, -0.18, 0.10)], [0.055, 0.045, 0.050], s, 9)
            b.ball((k * 0.07, -0.22, 0.105), (0.050, 0.070, 0.035), s, 9, 6)
            b.lathe([(0.068, 0.0), (0.045, 0.07), (0.004, 0.15)], s, (k * 0.095, -0.01, 0.79), 8)
            b.ball((k * 0.062, -0.155, 0.725), (0.022, 0.014, 0.026), ("dark", None), 8, 6)
        b.ball((0, -0.02, 0.70), (0.165, 0.150, 0.135), s, 18, 12)
        b.ball((0, -0.155, 0.665), (0.060, 0.045, 0.040), s, 10, 7)
        b.tube([(0.10, 0.24, 0.12), (0.28, 0.20, 0.10), (0.30, 0.0, 0.10), (0.24, -0.16, 0.11), (0.12, -0.27, 0.12)], [0.05, 0.05, 0.045, 0.04, 0.03], s, 9)
        pillow(b, 1, 0.30, 0.26, 0.10, (0, 0.0, 0.815), 7)
        pillow(b, 1, 0.42, 0.30, 0.09, (0, 0.21, 0.33), 8, rot(x=-38))
    pillow(b, 1, 1.0, 1.35, 0.17, (x + (0.05 if x > 0 else -0.05), Y, 3.62), 9)


def fish(b, x):
    s = ("plaster", "#8F8D9C")
    with b.at((x, Y, 3.62), rot(z=-90)):
        b.block((0, 0, 0.04), (0.54, 0.62, 0.10), HEWN, 0.025)
        b.lathe([(0.16, 0.08), (0.10, 0.14), (0.09, 0.20)], s, seg=14)
        t = np.linspace(0, 1, 14)                            # it leaps: tail up, its mouth towards the cat
        P = np.stack([0 * t, -0.33 + 0.55 * t, 0.36 + 0.42 * t ** 1.9], 1)
        b.tube(P, 0.155 * np.sin(math.pi * np.clip(t, 0.05, 0.96) ** 0.72) + 0.015, s, 14)
        with b.frame((0.014, 0.21, 0.76), (0, 1, 0), (0, 0, 1), (-1, 0, 0)):
            b.prism([(-0.04, -0.02), (0.24, 0.04), (0.14, 0.10), (0.16, 0.26), (-0.03, 0.04)], 0.028, s, 0.004)
            b.prism([(-0.36, -0.20), (-0.14, -0.13), (-0.12, 0.02), (-0.24, -0.02)], 0.028, s, 0.004)
        for k in (-1, 1):
            b.ball((k * 0.088, -0.235, 0.42), (0.020, 0.030, 0.030), ("dark", None), 8, 6)
        pillow(b, 1, 0.20, 0.42, 0.08, (0, -0.10, 0.525), 17, rot(x=22))
    pillow(b, 1, 1.0, 1.35, 0.17, (x + (0.05 if x > 0 else -0.05), Y, 3.62), 19)


def build(quality):
    E = Env(ASSET_ID, quality)
    b, w, r = B(), Wobble(41), np.random.default_rng(41)
    timber, q = ("paint", "#C4224A"), E.q
    for s in (-1, 1):
        x = s * (HALF + 0.62)
        pier(b, x, r)
        b.lathe([(0.50, 0.44), (0.80, 0.38), (0.98, 0.31), (1.25, 0.20), (1.55, 0.05), (1.75, -0.08)], SNOW, (x, Y, 0), 28, lambda a, z: 1 + 0.07 * w(np.cos(a) * 1.5, np.sin(a) * 1.5, np.full(np.shape(a), 1.0)), caps=False)
        for sy, yb in ((-1, Y - 0.62), (1, Y + 0.62)):      # iron arms carry the lanterns, on both sides
            c = Y + sy * 1.10
            b.tube([(x, yb, 3.10), (x, yb + sy * 0.20, 3.36), (x, c, 3.44)], 0.022, IRON, 7)
            b.tube([(x, yb, 2.75), (x, yb + sy * 0.10, 2.98), (x, yb + sy * 0.32, 3.20), (x, yb + sy * 0.38, 3.40)], 0.014, IRON, 6)
            b.ball((x, c + sy * 0.02, 3.45), 0.035, BRASS, 9, 7)
            E.inst.add(("lantern",), (x, c, 3.44), None, 1.15, glow="#FFB45A", lit_at=L.lit_at(x, c))
    cat(b, -5.22)
    fish(b, 5.22)
    t = np.linspace(0, 1, 41)
    mid = arch(t, 0.29)
    T = np.gradient(mid, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    side = np.cross((0, 1, 0), T)
    b.bar(mid, side, (0, 1, 0), 0.55, 0.56, timber, 0.05)
    for o, d in ((0.045, 0.66), (0.535, 0.68)):              # raised edges of the carved beam
        e = arch(t, o)
        b.bar(e, side, (0, 1, 0), 0.075, d, timber, 0.02)
    for s in (-1, 1):                                        # somebody walked over the arch: gilded paw prints between the edges
        for i, u in enumerate(np.linspace(0.075, 0.925, 21)):
            p, d = arch(u, 0.40 + 0.055 * (-1) ** i), arch(u + 0.004, 0.40) - arch(u - 0.004, 0.40)
            d = d / np.linalg.norm(d)
            with b.frame(p + (0, s * 0.281, 0), np.cross((0, s, 0), d), d, (0, s, 0)):
                k = 0.060
                b.ball((0, -0.25 * k, 0.0), (0.60 * k, 0.48 * k, 0.016), BRASS, 10, 6)
                for a, c in ((-0.66, 0.26), (-0.24, 0.62), (0.24, 0.62), (0.66, 0.26)):
                    b.ball((a * k, c * k, 0.0), (0.21 * k, 0.26 * k, 0.012), BRASS, 7, 5)
    n = 61                                                   # snow on the arch: a soft roll, thick in the middle, gone where it gets steep
    up = arch(np.linspace(0.0, 1.0, n), 0.555)
    dr = np.gradient(up, axis=0)
    flat = np.clip(1.25 - np.abs(dr[:, 2] / np.maximum(np.abs(dr[:, 0]), 1e-6)) * 0.62, 0, 1) ** 0.6
    keep = np.flatnonzero(flat > 0.03)
    th = np.linspace(-0.22 * math.pi, 1.22 * math.pi, 15)
    rows = []
    for i in keep:
        f, u = flat[i], up[i]
        nrm = A((-dr[i, 2], 0, dr[i, 0])) / np.linalg.norm(dr[i])
        h = 0.26 * f * (1 + 0.25 * w(u[0] * 0.9, 0, 3)) + 0.01
        ww = 0.37 * (0.55 + 0.45 * f) * (1 + 0.10 * w(u[0] * 1.3, 2, 0))
        rows.append([u + nrm * (h * (math.sin(a) if math.sin(a) > 0 else 0.55 * math.sin(a)) - 0.0) + A((0, 1, 0)) * ww * math.cos(a) for a in th])
    b.loft(rows, SNOW, smooth_=True)
    for s in (-1, 1):                                        # garland of fir on both faces, tied with ribbons, bulbs in it
        k = 10
        g = []
        for i in range(k * 6 + 1):
            u = 0.018 + 0.964 * i / (k * 6)
            p = arch(u, 0.215)
            p[1] += s * 0.37
            p[2] -= 0.085 * abs(math.sin(math.pi * i / 6)) * math.sin(math.pi * u)
            g.append(p)
        C = goods05.garland(b, q, g, 0.135, seed=50 + s, dense=5.0)
        for i in range(1, k):
            p = A(g[i * 6]) + (0, s * 0.10, 0.02)
            big = 1.65 if i == k // 2 else 1.0
            with b.frame(p, (s * -1.0, 0, 0), (0, 0, 1), (0, s, 0)):
                bow(b, 0.15 * big)
        for i, u in enumerate(np.linspace(0.035, 0.965, 30)):
            p = arch(u, 0.215)
            E.inst.add(("bulb",), (p[0], Y + s * 0.50, p[2] + 0.10 - 0.05 * (i % 2)), None, 0.72, glow=L.GLOWS[("gold", "teal", "gold", "pink")[i % 4]], lit_at=L.lit_at(p[0], Y, 0.002 * (i % 5)))
    # the sign above the opening
    o = [(-2.95, -0.42), (2.95, -0.42), (3.08, -0.30), (3.08, 0.22), (2.95, 0.36)] + [(2.95 * math.cos(a), 0.36 + 0.20 * math.sin(a)) for a in np.linspace(0, math.pi, 21)[1:-1]] + [(-2.95, 0.36), (-3.08, 0.22), (-3.08, -0.30)]
    for s in (-1, 1):
        with b.frame((0, Y, 7.40), (-s, 0, 0), (0, 0, 1), (0, s, 0)):
            b.prism(o, 0.075, ("paint", "#0B2430"), 0.01)                        # dark, so that the letters carry across the lake
            b.border(o, 0.10, 0.135, timber, back=-0.0, bevel=0.02)
            with b.at((0, 0, 0.072)):
                letters05.word(b, "WHISKERWICK", 0.55, ("letters", "#FFE2A8", 0.50), 0.05, fat=0.235, width=5.35, bow=0.10, lit=L.lit_at(0, Y))
            b_shift(b)
    for x in (-2.55, 2.55):                                  # posts that carry it
        b.bar([(x, Y, 5.55), (x, Y, 7.05)], (1, 0, 0), (0, 1, 0), 0.20, 0.20, timber, 0.03)
        b.bar([(x * 1.0, Y, 5.95), (x * 0.72, Y, 6.90)], (1, 0, 0.3), (0, 1, 0), 0.12, 0.12, timber, 0.02)
    x = np.linspace(-3.22, 3.22, 45)                         # its snow follows the bow of the board
    top = 7.40 + 0.36 + 0.20 * np.sqrt(np.clip(1 - (x / 2.95) ** 2, 0, 1)) + 0.08
    rows = []
    for u, z in zip(x, top):
        e = max(0.0, 1 - abs(u / 3.22) ** 7) ** 0.5
        h, ww = (0.24 + 0.05 * w(u * 1.1, 0, 0)) * e + 0.01, (0.235 + 0.025 * w(u * 1.6, 4, 0)) * (0.35 + 0.65 * e)
        rows.append([(u, Y + ww * math.cos(a), z + h * (math.sin(a) if math.sin(a) > 0 else 0.6 * math.sin(a))) for a in th])
    b.loft(rows, SNOW, smooth_=True)
    for i in range(16):                                      # icicles under the board and under the snow of the arch
        u = -2.75 + 5.5 * (i + r.uniform(0.1, 0.9)) / 16
        l_ = r.uniform(0.08, 0.26)
        E.inst.add(("icicle", i % 3), (u, Y + r.choice([-0.06, 0.06]), 6.90), None, (0.6 + l_, 0.6 + l_, l_))
    E.put(b, "arch")
    E.lights("LGT_gate")
    return E.done()


def b_shift(b):
    """Nails at the ends of the board."""
    for x in (-2.86, 2.86):
        b.ball((x, 0.0, 0.08), 0.045, BRASS, 10, 7)


def bow(b, k):
    """A cloth bow, axes of the wall, k: half width."""
    red = ("cloth", "#B8302E")
    for s in (-1, 1):
        b.tube([(0, 0, 0), (s * k * 0.55, k * 0.42, k * 0.15), (s * k * 1.05, k * 0.22, k * 0.10), (s * k * 0.75, -k * 0.16, k * 0.18), (0, 0, k * 0.05)], [k * 0.12, k * 0.30, k * 0.34, k * 0.26, k * 0.12], red, 9)
        b.bar([(0, 0, 0), (s * k * 0.35, -k * 0.75, k * 0.12), (s * k * 0.70, -k * 1.55, k * 0.02)], (1, 0.4 * s, 0), (0, 0, 1), k * 0.42, k * 0.05, red, 0.002)
    b.ball((0, 0, k * 0.12), k * 0.24, red, 10, 7)
