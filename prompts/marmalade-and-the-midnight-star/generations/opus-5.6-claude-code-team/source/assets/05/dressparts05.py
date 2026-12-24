"""The small things of the second dressing (the colour round of 22 Dec): window boxes, wreaths, canes, parcels, lanterns, lit trees, snow people, bunting, and what hangs in the shop windows.
Axes as in parts05: on a wall x right, y up, z out (windowbox, wreathw, festoon); on the ground Z up, front to -Y. Everything is instanced; "@" and "@2" are the colours of the instance."""
import math

import numpy as np

import goods05 as G
from kit05 import A, Wobble, rot
from parts05 import IRON, ONWALL, PAINT, SNOW, TAU, TRIM, drift, part
from yardparts05 import pillow

FIR = ("#2F7A50", "#3C8E58", "#256B48")
CANDY = ("#FF5C93", "#3B8CF0", "#FFC03A", "#35C2B2", "#8E5CE6", "#FF6A4E", "#7ED86A")


def bowtie(b, p, k, c, R=None):
    """A small bow with two tails, looks to -Y."""
    with b.at(p, R, k):
        for s in (-1, 1):
            b.tube([(0, 0, 0), (s * 0.30, -0.05, 0.16), (s * 0.42, -0.02, -0.02), (0, 0, -0.02)], [0.04, 0.12, 0.12, 0.04], c, 7)
            b.bar([(0, 0, 0), (s * 0.17, -0.05, -0.32), (s * 0.26, 0.0, -0.62)], (1, 0, 0.2 * s), (0, 1, 0), 0.15, 0.03, c, 0.002)
        b.ball((0, -0.04, 0), 0.085, c, 8, 6)


@part
def windowbox(b, q, w):
    """Under a window: a painted box with fir, holly, berries in threes and three small lights. Origin: middle of the upper rim, on the wall."""
    r = np.random.default_rng(int(w * 100))
    b.block((0, -0.10, 0.15), (w, 0.20, 0.20), PAINT, 0.02)
    b.block((0, -0.015, 0.155), (w + 0.05, 0.035, 0.235), TRIM, 0.01)
    for x in (-w * 0.36, w * 0.36):
        b.bar([(x, -0.21, 0.03), (x, -0.21, 0.20)], (1, 0, 0), (0, 1, 0), 0.05, 0.05, TRIM, 0.008)
    n = (22, 44, 70)[q]
    with b.at((0, 0, 0), ONWALL):                                                          # from here: x right, -y out, z up
        for i in range(n):
            x, a = (i + 0.5) / n * w - w / 2, r.uniform(-0.9, 0.9)
            G.sprig(b, q, (x, -0.15 + r.uniform(-0.05, 0.05), 0.0), (math.sin(a) * 0.8, -0.75 + r.uniform(-0.3, 0.5), r.uniform(0.35, 1.0)), r.uniform(0.11, 0.20), 11, FIR[i % 3], r, 0.010)
        for i in range(5):
            x = (-0.40, -0.21, 0.0, 0.20, 0.41)[i] * w
            for j in range(4):                                                              # holly: four pointed leaves and three berries
                a = TAU * j / 4 + i
                u = A((math.cos(a), -0.35, math.sin(a) * 0.8))
                p = A((x, -0.255, 0.055 + 0.02 * (i % 2)))
                v = np.cross(u, (0, -1, 0.3))
                v = v / np.linalg.norm(v)
                P = [p, p + u * 0.035 + v * 0.028, p + u * 0.085 + v * 0.018, p + u * 0.115, p + u * 0.085 - v * 0.018, p + u * 0.035 - v * 0.028]
                b.sheet([[P[0], P[0]], [P[1], P[5]], [P[2], P[4]], [P[3], P[3]]], ("cloth", "#1F8A4C"), up=(0, -1, 0.2), smooth_=False)
            for j in range(3):
                b.ball((x + 0.022 * math.cos(j * TAU / 3 + i), -0.285, 0.06 + 0.022 * math.sin(j * TAU / 3 + i)), 0.018, ("glaze", "#F0203C"), 7, 5)
        for x in (-0.31, 0.10, 0.32):
            b.ball((x * w, -0.225, 0.115), 0.026, ("bulb", "@"), 8, 6)
        for k, x in enumerate((-0.27, 0.27)):
            pillow(b, q, w * 0.36, 0.13, 0.05, (x * w, -0.17, 0.025), 71 + k)


@part
def wreathw(b, q):
    """A wreath to hang before a pane or on a wall: 0.52 m, bow in the colour of the instance."""
    with b.at((0, 0, 0.02), ONWALL):
        G.wreath(b, q, 0.21, 1.0, "@")


@part
def oculus(b, q, d):
    """A round window for the point of a gable, d across: white frame with a cross, a ring in the colour of the instance, snow on its upper rim and on the lower one."""
    c = [(d / 2 * math.cos(t), d / 2 * math.sin(t)) for t in np.linspace(0, TAU, 28, endpoint=False)]
    b.fan(c, 0.040, ("window", "@"), uv=A(c) / d + 0.5)
    b.border(c, 0.085, 0.150, TRIM, back=-0.05)
    o = [(x * (1 + 0.17 / d), y * (1 + 0.17 / d)) for x, y in c]
    b.border(o, 0.050, 0.095, PAINT, back=-0.05)
    b.bar([(0, -d / 2, 0.055), (0, d / 2, 0.055)], (1, 0, 0), (0, 0, 1), 0.045, 0.05, TRIM, 0.008)
    b.bar([(-d / 2, 0, 0.055), (d / 2, 0, 0.055)], (0, 1, 0), (0, 0, 1), 0.045, 0.045, TRIM, 0.008)
    for t0, t1, R, k in ((0.24, 0.76, d / 2 + 0.145, 0.052), (1.22, 1.78, d / 2 - 0.012, 0.036)):
        t = np.linspace(t0, t1, 15) * math.pi
        b.tube([(R * math.cos(v), R * math.sin(v), 0.085 if k > 0.04 else 0.07) for v in t], k * np.sin(np.linspace(0.12, math.pi - 0.12, 15)) ** 0.6, SNOW, 8)


@part
def scallop(b, q, w):
    """One tooth of the carved board under a gable: hangs down from its origin, w wide. All one colour and drawn to a point: a round white tooth with a dot in it
    looks like an eyeball as soon as it is out of focus."""
    k = np.linspace(-1, 1, 13)
    y = -w * (0.04 + 0.50 * (0.70 * (1 - np.abs(k) ** 2.2) + 0.30 * (1 - np.abs(k))))
    o = [(-w / 2, 0.03)] + [(w / 2 * a, c) for a, c in zip(k, y)] + [(w / 2, 0.03)]
    b.prism(o[::-1], 0.035, TRIM, 0.006)


@part
def skystar(b, q):
    """A paper star on a thread, 0.56 m across, middle at (0, 0, 0): eight long points, shines in the colour of the instance."""
    n = 8
    for i in range(n):
        a, d = TAU * i / n, TAU / n / 2
        k = 0.28 if i % 2 == 0 else 0.19
        tip = A((k * math.sin(a), 0, k * math.cos(a)))
        u, v = A((0.095 * math.sin(a - d), 0, 0.095 * math.cos(a - d))), A((0.095 * math.sin(a + d), 0, 0.095 * math.cos(a + d)))
        for s in (-1, 1):
            m = A((0, s * 0.075, 0))
            b.put([m, u, tip, v], [(0, 1, 2), (0, 2, 3)], ("skystar", "@"), up=(0, s, 0), smooth_=False)
            if abs(math.sin(a)) > 0.1:                                                     # the same across: seen from the side it is still a star
                Q = [p[[1, 0, 2]] for p in (m, u, tip, v)]
                b.put(Q, [(0, 1, 2), (0, 2, 3)], ("skystar", "@"), up=(s, 0, 0), smooth_=False)
    b.tube([(0, 0, 0.27), (0, 0, 0.30)], 0.008, ("brass", None), 5)


@part
def bigwreath(b, q):
    """For a gable: 1.0 m, with twelve small lights."""
    with b.at((0, 0, 0.04), ONWALL):
        G.wreath(b, q, 0.40, 1.0, "@")
        for i in range(12):
            t = TAU * (i + 0.5) / 12
            b.ball((0.40 * math.cos(t) * (1 + 0.12 * (-1) ** i), -0.10, 0.40 * math.sin(t) * (1 + 0.12 * (-1) ** i)), 0.028, ("bulb", "@"), 8, 6)


@part
def giantcane(b, q):
    """A candy cane as tall as a child, 1.25 m, in a small heap of snow. The crook goes to +x. Bow: tint."""
    P = [(0, 0, -0.05), (0, 0, 0.30), (0, 0, 0.62), (0, 0, 0.92)] + [(0.17 - 0.17 * math.cos(t), 0, 0.98 + 0.20 * math.sin(t)) for t in np.linspace(0.12, math.pi, 9)] + [(0.34, 0, 0.88)]
    b.tube(P, 0.058, ("glaze", "#FFF6F2"), 8 + 2 * q)
    Q = A(P)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    for u in np.arange(0.10, t[-1] - 0.06, 0.175):
        b.tube([[np.interp(v, t, Q[:, j]) for j in range(3)] for v in (u, u + 0.038, u + 0.076)], 0.0615, ("glaze", "#F0203F"), 8 + 2 * q)
    bowtie(b, (0.0, -0.065, 0.80), 0.33, ("cloth", "@"))
    b.lathe([(0.27, -0.03), (0.17, 0.06), (0.07, 0.10), (0.02, 0.105)], SNOW, seg=16, wob=lambda a, z: 1 + 0.06 * np.sin(3 * a), caps=False)


@part
def giftpile(b, q, v):
    """Five parcels, about 0.95 m wide, 0.42 deep, 0.62 high. v: which colours and which way round."""
    m, r = (1, -1)[v % 2], np.random.default_rng(80 + v)
    c = [CANDY[(i + 2 * v) % 7] for i in range(5)]
    for i, (x, y, z, s, a) in enumerate(((-0.20, 0.03, 0, (0.40, 0.34, 0.28), 6), (0.24, 0.05, 0, (0.34, 0.32, 0.36), -9), (-0.17, 0.03, 0.28, (0.28, 0.24, 0.18), 21), (0.25, 0.05, 0.36, (0.22, 0.20, 0.15), -30), (0.03, -0.20, 0, (0.20, 0.15, 0.13), 33))):
        with b.at((m * x, y, z), rot(z=m * a + r.uniform(-4, 4))):
            G.parcel(b, q, c[i], ("#FFF3DE", "#F0203F", "#FFC93C", "#FFF3DE", "#FFF3DE")[i], s)
    pillow(b, q, 0.26, 0.22, 0.035, (m * -0.17, 0.03, 0.455), 15 + v)
    pillow(b, q, 1.25, 0.62, 0.07, (0, 0.0, -0.03), 18 + v)


def lantern_(b, p, k, c, a=20):
    """A glass lantern with a candle, 0.42 m times k."""
    with b.at(p, rot(z=a), k):
        b.block((0, 0, 0.015), (0.20, 0.20, 0.03), ("metal", c), 0.004)
        for i in (-1, 1):
            for j in (-1, 1):
                b.bar([(i * 0.085, j * 0.085, 0.03), (i * 0.085, j * 0.085, 0.30)], (1, 0, 0), (0, 1, 0), 0.016, 0.016, ("metal", c), 0.002)
        b.loft([[(i * s, j * s, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, z in ((0.115, 0.30), (0.105, 0.325), (0.035, 0.40))], ("metal", c))
        b.lathe([(0.105, 0.325), (0.075, 0.385), (0.02, 0.425)], SNOW, seg=12, caps=False)
        b.tube([(0.035 * math.cos(t), 0, 0.415 + 0.045 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], 0.006, IRON, 5)
        b.lathe([(0.034, 0.03), (0.034, 0.13), (0.004, 0.135)], ("wax", None), seg=10)
        b.lathe([(0.072, 0.045), (0.078, 0.16), (0.072, 0.275)], ("lantern", "@"), seg=12)


@part
def lanterntrio(b, q):
    """Three lanterns of three sizes, 0.75 m wide."""
    for p, k, c, a in (((-0.21, 0.04, 0), 1.45, "#D8264A", 24), ((0.10, 0.10, 0), 1.05, "#F4F6FF", 50), ((0.27, -0.07, 0), 0.80, "#1F9A8C", 8)):
        lantern_(b, p, k, c, a)
    pillow(b, q, 0.95, 0.50, 0.05, (0.02, 0.02, -0.025), 33)


@part
def littree(b, q):
    """A fir in a painted tub, 1.45 m, lights in the colour of the instance, tub: tint."""
    r = np.random.default_rng(12)
    b.lathe([(0.15, 0), (0.20, 0.26), (0.22, 0.27), (0.22, 0.31), (0.004, 0.29)], PAINT, seg=16)
    b.lathe([(0.187, 0.13), (0.197, 0.19)], TRIM, seg=16, caps=False)
    b.tube([(0, 0, 0.25), (0, 0, 1.36)], [0.03, 0.006], ("bark", None), 6)
    n = (70, 150, 240)[q]
    for i in range(n):
        t, a = (i + 0.5) / n, i * 2.4
        R = 0.40 * (1 - t) ** 0.9 + 0.03
        G.sprig(b, q, (0.02 * math.cos(a), 0.02 * math.sin(a), 0.36 + 1.0 * t), (math.cos(a), math.sin(a), -0.30), R * r.uniform(0.86, 1.14), 14, FIR[i % 3], r, 0.011)
    for i in range(22):
        t, a = (i + 0.4) / 22, i * 2.4 + 0.5
        R = 0.37 * (1 - t) + 0.03
        p = (R * math.cos(a), R * math.sin(a), 0.37 + 0.95 * t)
        b.ball(p, 0.027, ("bulb", "@"), 8, 6) if i % 2 else b.ball(p, 0.034, ("glaze", ("#F0203F", "#FFC93C", "#3B8CF0")[i // 2 % 3]), 9, 7)
    for i in range(9):
        t, a = (i + 0.6) / 9, i * 2.4 + 1.7
        R = 0.30 * (1 - t) + 0.02
        b.ball((R * math.cos(a), R * math.sin(a), 0.44 + 0.90 * t), (0.05 + 0.06 * (1 - t), 0.05 + 0.06 * (1 - t), 0.035), SNOW, 8, 6)
    s = [(0.085 * k * math.sin(math.pi * i / 5), 0.085 * k * math.cos(math.pi * i / 5)) for i, k in enumerate([1, 0.45] * 5)]
    with b.frame((0, 0.01, 1.43), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism(s, 0.022, ("brass", None))
    pillow(b, q, 0.62, 0.62, 0.05, (0, 0, -0.02), 61)


def snowone(b, q, p, k, scarf, hat, a=0.0, seed=3):
    """A finished snowman, 1.05 m times k: carrot, coal, scarf, hat."""
    w = Wobble(seed)
    lump = lambda t, z: 1 + 0.03 * w(np.cos(t) * 2, np.sin(t) * 2, np.full(np.shape(t), z * 5))
    ball = lambda r, z: [(max(0.002, r * math.sin(t)), z - 0.95 * r * math.cos(t)) for t in np.linspace(0, math.pi, 11)]
    with b.at(p, rot(z=a), k):
        b.lathe(ball(0.32, 0.26), SNOW, seg=20, wob=lump, caps=False)
        b.lathe(ball(0.235, 0.62), SNOW, (0, 0, 0), 18, lump, caps=False)
        b.lathe(ball(0.165, 0.92), SNOW, (0, -0.01, 0), 18, lump, caps=False)
        for x in (-0.055, 0.055):
            b.ball((x, -0.165, 0.965), 0.019, ("dark", None), 8, 6)
        for i in range(5):
            t = -0.9 + 0.45 * i
            b.ball((0.075 * math.sin(t), -0.165 - 0.006 * math.cos(t), 0.885 - 0.035 * math.cos(t)), 0.010, ("dark", None), 6, 5)
        b.tube([(0, -0.165, 0.925), (0.01, -0.24, 0.918), (0.015, -0.32, 0.905)], [0.026, 0.017, 0.004], ("glaze", "#FF7A1E"), 8)
        for z in (0.55, 0.65):
            b.ball((0, -0.235, z), 0.017, ("dark", None), 7, 5)
        b.tube([(0.155 * math.cos(t), -0.01 + 0.155 * math.sin(t), 0.785) for t in np.linspace(0, TAU, 18, endpoint=False)], 0.042, ("knit", scarf), 8, closed=True)
        b.bar([(0.09, -0.15, 0.78), (0.115, -0.225, 0.64), (0.12, -0.235, 0.50)], (1, 0, 0), (0, -1, 0), 0.085, 0.024, ("knit", scarf), 0.004)
        for s in (-1, 1):
            b.tube([(s * 0.20, 0, 0.66), (s * 0.38, -0.03, 0.76), (s * 0.50, -0.05, 0.84)], [0.013, 0.010, 0.006], ("bark", None), 6)
        with b.at((0.0, 0.0, 1.045), rot(x=-7, y=9)):
            b.lathe([(0.150, 0.0), (0.158, 0.03), (0.135, 0.10), (0.075, 0.17), (0.015, 0.20)], ("knit", hat), seg=16, caps=False)
            b.lathe([(0.150, -0.02), (0.170, 0.0), (0.170, 0.035), (0.150, 0.05)], ("knit", "#FFF6EA"), seg=16, caps=False)
            b.ball((0.0, 0.0, 0.215), 0.042, ("knit", "#FFF6EA"), 9, 7)


@part
def snowfamily(b, q):
    """Three of them, 1.7 m wide: they stand in the yards, never in Main Street (there 10 has one that is not finished)."""
    snowone(b, q, (-0.42, 0.05, 0), 1.0, "#F0305A", "#2E86E8", 12, 3)
    snowone(b, q, (0.38, 0.12, 0), 0.80, "#25B39B", "#FFB92E", -14, 5)
    snowone(b, q, (0.02, -0.28, 0), 0.52, "#FFB92E", "#F0305A", 4, 8)
    pillow(b, q, 1.9, 1.1, 0.10, (0, 0, -0.05), 91)


@part
def sledgeset(b, q, v):
    """A big sledge with a load of parcels tied on, a small fir on top, a lantern beside it. 1.6 m wide (the runners lie along x), 0.8 deep, 1.1 high. v: colours."""
    from yardparts05 import sledge_
    c = [CANDY[(i * 2 + v) % 7] for i in range(6)]
    with b.at((0, 0, 0.0), rot(z=90), 1.30):
        sledge_(b, q, c[0])
    top = 0.33
    for i, (x, y, z, s, a) in enumerate(((-0.34, 0.0, 0, (0.40, 0.36, 0.30), 5), (0.10, 0.03, 0, (0.38, 0.34, 0.40), -6), (0.46, 0.0, 0, (0.26, 0.30, 0.22), 12), (-0.32, 0.02, 0.30, (0.28, 0.24, 0.20), -14), (0.45, 0.0, 0.22, (0.18, 0.18, 0.14), 25))):
        with b.at((x, y, top + z), rot(z=a)):
            G.parcel(b, q, c[1 + i], ("#FFF3DE", "#F0203F", "#FFC93C", "#FFF3DE", "#F0203F")[i], s)
    with b.at((0.10, 0.03, top + 0.40), rot(z=20 * v)):
        G.minitree(b, q, 0.95)
    b.tube([(-0.72, -0.20, 0.32), (-0.20, -0.215, 0.42), (0.35, -0.21, 0.40), (0.72, -0.18, 0.30)], 0.014, ("cloth", "#FFF3DE"), 6)
    b.tube([(0.78, 0.0, 0.26), (0.95, -0.10, 0.10), (1.05, -0.22, 0.03), (0.92, -0.36, 0.03), (0.75, -0.40, 0.03)], 0.013, ("cloth", "#F0203F"), 6)
    lantern_(b, (-0.82, -0.26, 0), 1.0, c[5], 12)
    pillow(b, q, 0.30, 0.24, 0.05, (-0.32, 0.02, top + 0.50), 40 + v)
    pillow(b, q, 2.2, 1.0, 0.07, (0, -0.02, -0.03), 44 + v)


@part
def barrelset(b, q, v):
    """Three painted barrels in the snow: apples in one, a lit lantern on another, a fir branch and a big bow; a crate of oranges before them. 1.5 m wide, 0.8 deep, 1.2 high."""
    c = [CANDY[(i * 3 + v) % 7] for i in range(3)]
    for i, (x, y, k) in enumerate(((-0.40, 0.08, 1.12), (0.14, 0.14, 1.0), (0.58, 0.02, 0.84))):
        with b.at((x, y, 0), rot(z=40 * i), k):
            b.lathe([(0.20, 0.0), (0.245, 0.18), (0.255, 0.34), (0.245, 0.50), (0.21, 0.68), (0.19, 0.68), (0.19, 0.63), (0.004, 0.63)], ("paint", c[i]), seg=18)
            for z in (0.10, 0.20, 0.50, 0.59):
                r = 0.255 - 0.35 * (z - 0.34) ** 2 * 1.4
                b.lathe([(r - 0.02, z - 0.02), (r + 0.004, z - 0.018), (r + 0.004, z + 0.018), (r - 0.02, z + 0.02)], ("brass", None), seg=18, caps=False)
    r = np.random.default_rng(90 + v)
    for i in range(16):                                                                   # apples
        t, u = i * 2.4, 0.17 * math.sqrt((i + 0.5) / 16)
        b.ball((-0.40 + u * math.cos(t), 0.08 + u * math.sin(t), 0.76 + 0.05 * (1 - u / 0.17)), 0.052, ("glaze", ("#F0203F", "#FF5A3C", "#B8E04A")[i % 3 if i % 5 else 2]), 9, 7)
    b.lathe([(0.23, 0.62), (0.225, 0.70), (0.13, 0.755), (0.01, 0.765)], SNOW, (0.14, 0.14, 0), 18)
    lantern_(b, (0.14, 0.12, 0.745), 1.15, "#F4F6FF", 30)
    b.lathe([(0.19, 0.53), (0.185, 0.585), (0.10, 0.63), (0.01, 0.64)], SNOW, (0.58, 0.02, 0), 16)
    for i in range(26):
        a = r.uniform(-1.2, 1.2)
        G.sprig(b, q, (0.58 + r.uniform(-0.10, 0.10), -0.17, 0.56), (math.sin(a), -0.55, -0.6 + 0.7 * math.cos(a)), r.uniform(0.12, 0.20), 11, FIR[i % 3], r, 0.010)
    bowtie(b, (0.58, -0.26, 0.55), 0.30, ("cloth", "#F0203F"))
    with b.at((-0.02, -0.33, 0), rot(z=-8)):
        G.crate(b, q, (0.52, 0.32, 0.18))
        for i in range(15):
            b.ball((-0.19 + 0.095 * (i % 5), -0.09 + 0.09 * (i // 5), 0.185 + 0.012 * (i % 2)), 0.050, ("glaze", "#FF9A2E"), 9, 7)
    pillow(b, q, 1.9, 1.2, 0.08, (0.05, -0.05, -0.03), 52 + v)


@part
def benchgoods(b, q, v):
    """What somebody has put down on a bench (origin and axes of the bench, seat at 0.45): parcels at one end, a scarf over the back, a lantern and a pair of parcels at the foot."""
    m = (1, -1)[v % 2]
    c = [CANDY[(i * 2 + v) % 7] for i in range(5)]
    for i, (x, y, z, s, a) in enumerate(((0.52, 0.0, 0.45, (0.34, 0.28, 0.24), 8), (0.20, -0.02, 0.45, (0.22, 0.22, 0.28), -12), (0.52, 0.0, 0.69, (0.22, 0.20, 0.15), 28), (0.98, -0.22, 0.0, (0.34, 0.32, 0.34), 16), (0.72, -0.42, 0.0, (0.24, 0.20, 0.17), -22))):
        with b.at((m * x, y, z), rot(z=m * a)):
            G.parcel(b, q, c[i], ("#FFF3DE", "#F0203F", "#FFC93C", "#FFF3DE", "#FFF3DE")[i], s)
    lantern_(b, (-m * 0.98, -0.14, 0), 1.35, ("#D8264A", "#F4F6FF", "#1F9A8C")[v % 3], 15)
    P = [(-m * 0.36, 0.13, 0.52), (-m * 0.36, 0.20, 0.80), (-m * 0.36, 0.30, 1.03), (-m * 0.36, 0.37, 0.95), (-m * 0.36, 0.385, 0.62)]
    b.bar(P, (1, 0, 0), [(0, -1, 0.1), (0, -1, 0.2), (0, 0, 1), (0, 1, 0.2), (0, 1, 0)], 0.20, 0.035, ("knit", c[4]), 0.008)
    pillow(b, q, 0.24, 0.22, 0.045, (m * 0.98, -0.22, 0.34), 71 + v)


@part
def bunting(b, q, w):
    """Pennants on a cord between two hooks, w apart, both faces. Origin in the middle between the hooks, hangs along x. Colours: tint, tint2 and cream."""
    n = max(5, round(w / 0.30)) | 1
    x = np.linspace(-w / 2, w / 2, 2 * n + 1)
    z = lambda u: -0.10 * w * (1 - (2 * u / w) ** 2)
    b.tube([(u, 0, z(u)) for u in x], 0.007, ("cloth", "#FFF3DE"), 5, caps=False)
    for i in range(n):
        u0, u1 = x[2 * i] + 0.02, x[2 * i + 2] - 0.02
        um = (u0 + u1) / 2
        c = (("cloth", "@"), ("cloth", "#FFF3DE"), ("cloth", "@2"), ("cloth", "#FFF3DE"))[i % 4]
        o = 0.03 * math.sin(i * 1.9)
        P = [[(u0, 0, z(u0)), (u0, 0, z(u0))], [(um, 0, z(um)), (um, o, z(um) - 0.30)], [(u1, 0, z(u1)), (u1, 0, z(u1))]]
        b.sheet(P, c, up=(0, -1, 0), smooth_=False)
        b.sheet(A(P) + (0, 0.004, 0), c, up=(0, 1, 0), smooth_=False)


@part
def festoon(b, q, w, h, d, v):
    """Inside a shop window (axes and measures of parts05.bay): a string of lights round the frame, stars, snowflakes and baubles at different heights in front of the goods, cotton snow on the shelf."""
    r = np.random.default_rng(300 + v)
    y0, y1, z = 0.70, 0.62 + h, d - 0.115
    P = [(-w / 2 + 0.115, y0 + 0.02), (-w / 2 + 0.115, y1 - 0.17), (w / 2 - 0.115, y1 - 0.17), (w / 2 - 0.115, y0 + 0.02)]
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A(P), axis=0), axis=1))]
    b.tube([(x, y, z) for x, y in P], 0.005, ("dark", None), 4, caps=False)
    for i, u in enumerate(np.arange(0.08, t[-1], 0.19)):
        x, y = np.interp(u, t, A(P)[:, 0]), np.interp(u, t, A(P)[:, 1])
        b.ball((x + r.uniform(-0.008, 0.008), y - 0.012, z - 0.012), 0.020, ("bulb", "@"), 7, 5)
    n = max(5, round(w / 0.42)) | 1
    for i in range(n):
        x = -w / 2 + 0.24 + (w - 0.48) * i / (n - 1)
        l = (0.18, 0.40, 0.27, 0.52, 0.22, 0.35)[(i + v) % 6]
        y = y1 - 0.13 - l
        b.tube([(x, y1 - 0.08, z - 0.05), (x, y, z - 0.05)], 0.0025, ("cloth", "#FFF3DE"), 4)
        kind = (i + v) % 3
        if kind == 0:                                                                       # bauble
            b.ball((x, y - 0.055, z - 0.05), 0.058, ("glaze", CANDY[(i * 2 + v) % 7]), 14, 10)
            b.lathe([(0.018, -0.004), (0.018, 0.018), (0.006, 0.022)], ("brass", None), (x, y - 0.002, z - 0.05), 8)
        elif kind == 1:                                                                     # paper star, five points
            s = [(0.095 * k * math.sin(math.pi * j / 5), 0.095 * k * math.cos(math.pi * j / 5)) for j, k in enumerate([1, 0.45] * 5)]
            with b.at((x, y - 0.09, z - 0.05), rot(y=r.uniform(-25, 25))):
                b.prism(s, 0.008, ("paper", ("#FFD24A", "#FFFFFF", "#FF8FB6")[(i + v) % 3]))
        else:                                                                               # snowflake of paper
            with b.at((x, y - 0.09, z - 0.05), rot(y=r.uniform(-25, 25))):
                for j in range(3):
                    a = math.pi * j / 3
                    b.bar([(-0.092 * math.cos(a), -0.092 * math.sin(a), 0), (0.092 * math.cos(a), 0.092 * math.sin(a), 0)], (-math.sin(a), math.cos(a), 0), (0, 0, 1), 0.014, 0.006, ("paper", "#FFFFFF"), 0.001)
                    for e in (-1, 1):
                        for g in (-1, 1):
                            m = A((math.cos(a), math.sin(a), 0)) * 0.055 * e
                            o = A((math.cos(a + g * 0.9), math.sin(a + g * 0.9), 0)) * 0.036 * e
                            b.bar([m, m + o], (0, 0, 1), np.cross(o, (0, 0, 1)), 0.006, 0.010, ("paper", "#FFFFFF"), 0.001)
    k = max(3, round(w / 0.5))                                                              # cotton snow
    for i in range(k):
        x = -w / 2 + 0.10 + (w - 0.20) * (i + 0.5) / k
        with b.at((x, 0.655, d - 0.17), rot(x=-90)):
            pillow(b, q, (w - 0.2) / k * 1.15, 0.15, 0.045 + 0.015 * r.random(), (0, 0, 0), 120 + i + v)
