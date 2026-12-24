"""What lies in the shop windows. Each shop has one big thing that says what it sells from across the street, and small goods around it.
Every good is a function (b, q, **options) in the axes of a prop: Z up, front to -Y, origin at its foot, real metres. display() puts them into a bay of parts05."""
import math

import numpy as np

from kit05 import A, Wobble, rot, smooth

RED, GREEN, BLUE, OCHRE, CREAM, BERRY, TEAL, PLUM = "#E8263E", "#149562", "#2F78E4", "#FFB62E", "#FFF3DE", "#D62A72", "#14A2AC", "#8654EA"
BRASS, IRON, WOOD, DARK = ("brass", None), ("iron", None), ("wood", "#9A6638"), ("dark", None)
GL = lambda c: ("glaze", c)
CL = lambda c: ("cloth", c)
PA = lambda c: ("paint", c)
TAU = 2 * math.pi
circ = lambda r, n=24, z=0.0, y=1.0: np.stack([r * np.cos(np.linspace(0, TAU, n, endpoint=False)), r * y * np.sin(np.linspace(0, TAU, n, endpoint=False)), np.full(n, z)], 1)


# ------------------------------------------------------------------ tea, mugs, pots
def teapot(b, q, c=TEAL, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.10, 0), (0.12, 0.02), (0.20, 0.10), (0.215, 0.17), (0.18, 0.26), (0.10, 0.31), (0.09, 0.32)], GL(c), seg=24)
        b.lathe([(0.105, 0.315), (0.10, 0.335), (0.05, 0.36), (0.02, 0.37), (0.035, 0.395), (0.02, 0.42), (0.003, 0.425)], GL(CREAM), seg=16)
        b.tube([(0.18, 0, 0.12), (0.27, 0, 0.15), (0.32, 0, 0.24), (0.37, 0, 0.29)], [0.045, 0.034, 0.024, 0.020], GL(c), 10)
        b.tube([(-0.16, 0, 0.25), (-0.27, 0, 0.27), (-0.31, 0, 0.18), (-0.26, 0, 0.10), (-0.19, 0, 0.09)], 0.018, GL(CREAM), 8)
        b.lathe([(0.217, 0.155), (0.220, 0.165), (0.217, 0.18)], BRASS, seg=24, caps=False)


def cup(b, q, c=CREAM, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.05, 0), (0.085, 0.006), (0.09, 0.014), (0.03, 0.012)], GL(c), seg=16)
        b.lathe([(0.025, 0.012), (0.045, 0.03), (0.058, 0.08), (0.053, 0.08), (0.04, 0.03), (0.002, 0.028)], GL(c), seg=16)
        b.tube([(0.052, 0, 0.068), (0.085, 0, 0.060), (0.078, 0, 0.035), (0.045, 0, 0.033)], 0.006, GL(c), 6)


def mug(b, q, c=OCHRE, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.055, 0), (0.06, 0.01), (0.056, 0.13), (0.062, 0.135), (0.054, 0.135), (0.05, 0.12), (0.002, 0.12)], GL(c), seg=16)
        b.tube([(0.056, 0, 0.115), (0.10, 0, 0.105), (0.10, 0, 0.045), (0.056, 0, 0.03)], 0.010, GL(c), 8)
        b.ball((0, 0, 0.135), (0.05, 0.05, 0.022), GL("#FFF6E4"), 10, 6)


def tin(b, q, c=RED, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.075, 0), (0.08, 0.008), (0.08, 0.17), (0.075, 0.178)], ("metal", c), seg=18)
        b.lathe([(0.083, 0.165), (0.083, 0.195), (0.03, 0.215), (0.012, 0.215), (0.012, 0.23), (0.003, 0.235)], BRASS, seg=18)
        b.lathe([(0.0815, 0.05), (0.0815, 0.12)], ("paper", CREAM), seg=18, caps=False)


def cakestand(b, q, c="#7A4426", k=1.0):
    """A layer cake under no glass, with cream and a cherry."""
    with b.at(scale=k):
        b.lathe([(0.09, 0), (0.08, 0.012), (0.02, 0.04), (0.018, 0.12), (0.05, 0.14), (0.19, 0.15), (0.195, 0.165), (0.002, 0.165)], GL(CREAM), seg=24)
        for i, (r, z) in enumerate(((0.155, 0.165), (0.150, 0.225), (0.145, 0.285))):
            b.lathe([(r, z), (r + 0.006, z + 0.02), (r, z + 0.045)], ("bread", c), seg=24)
            b.lathe([(r - 0.004, z + 0.043), (r + 0.007, z + 0.05), (r - 0.002, z + 0.060)], GL("#FFF3E0"), seg=24)
        for p in circ(0.115, 9, 0.352):
            b.lathe([(0.026, -0.006), (0.022, 0.014), (0.003, 0.036)], GL("#FFF3E0"), p, 8)
        b.ball((0, 0, 0.365), 0.026, GL(RED), 10, 7)


# ------------------------------------------------------------------ leather and wool
def boot(b, q, c="#7A4426", k=1.0, trim=CREAM):
    with b.at(scale=k):
        sole = [(-0.055, 0.075), (0.055, 0.075), (0.062, -0.02), (0.066, -0.14), (0.045, -0.215), (0.0, -0.235), (-0.045, -0.215), (-0.066, -0.14), (-0.062, -0.02)]
        b.prism(sole, 0.028, DARK)
        b.ball((0, -0.115, 0.070), (0.068, 0.118, 0.062), GL(c), 16, 10)
        b.lathe([(0.064, 0.02), (0.066, 0.10), (0.060, 0.16), (0.070, 0.30), (0.078, 0.36)], GL(c), (0, 0.015, 0), 18)
        b.lathe([(0.078, 0.345), (0.098, 0.36), (0.100, 0.385), (0.085, 0.41), (0.05, 0.415)], ("knit", trim), (0, 0.015, 0), 18)
        for i in range(4):
            z = 0.15 + 0.045 * i
            b.tube([(-0.03, -0.052 - 0.004 * i, z), (0.03, -0.054 - 0.004 * i, z + 0.012)], 0.0045, ("cloth", CREAM), 5)


def yarn(b, q, c=RED, k=1.0):
    with b.at(scale=k):
        b.ball((0, 0, 0.12), 0.12, ("knit", c), 18, 12)
        for i in range(3 + 3 * q):
            with b.at((0, 0, 0.12), rot(37 * i, 61 * i, 23 * i)):
                b.tube(circ(0.121, 20, 0.03 * ((i % 3) - 1)), 0.0075, ("knit", c), 5, closed=True)


def stocking(b, q, c=RED, k=1.0):
    """Hangs from (0, 0, 0)."""
    with b.at(scale=k):
        b.tube([(0, 0, -0.03), (0, 0, -0.16), (0.0, 0, -0.26), (0.02, 0, -0.33), (0.09, 0, -0.37), (0.15, 0, -0.375)], [0.060, 0.056, 0.055, 0.060, 0.054, 0.036], ("knit", c), 12)
        b.tube([(0, 0, 0.0), (0, 0, -0.07)], 0.070, ("knit", CREAM), 12)
        b.tube([(0.03, 0, 0.0), (0.04, 0, 0.03), (0.02, 0, 0.045)], 0.006, ("knit", CREAM), 5)


def jumper(b, q, c=GREEN, k=1.0):
    """A pullover on a form, 0.62 m tall."""
    with b.at(scale=k):
        b.lathe([(0.02, 0.0), (0.10, 0.004), (0.10, 0.02), (0.018, 0.03), (0.016, 0.17)], WOOD, seg=14)
        b.lathe([(0.135, 0.16), (0.150, 0.175), (0.150, 0.215), (0.142, 0.22), (0.150, 0.36), (0.165, 0.48), (0.120, 0.555), (0.060, 0.580)], ("knit", c), seg=22, squash=0.72)
        b.lathe([(0.062, 0.565), (0.072, 0.58), (0.070, 0.62), (0.052, 0.63)], ("knit", CREAM), seg=16, squash=0.8)
        for s in (-1, 1):
            b.tube([(s * 0.13, 0, 0.51), (s * 0.20, -0.02, 0.42), (s * 0.215, -0.06, 0.30), (s * 0.19, -0.10, 0.24)], [0.052, 0.048, 0.042, 0.040], ("knit", c), 10)
        for z, r in ((0.40, 0.158), (0.435, 0.163), (0.30, 0.150)):
            b.lathe([(r, z - 0.010), (r + 0.004, z), (r, z + 0.010)], ("knit", CREAM), seg=22, squash=0.72, caps=False)


def hat(b, q, c="#2A2634", k=1.0, kind="top", band=RED):
    with b.at(scale=k):
        if kind == "top":
            b.lathe([(0.10, 0.012), (0.175, 0.0), (0.185, 0.012), (0.12, 0.024), (0.098, 0.03), (0.095, 0.12), (0.112, 0.215), (0.108, 0.226), (0.002, 0.226)], CL(c), seg=26)
            b.lathe([(0.100, 0.03), (0.099, 0.07)], CL(band), seg=26, caps=False)
        elif kind == "bobble":
            b.lathe([(0.115, 0), (0.125, 0.02), (0.118, 0.055)], ("knit", band), seg=20)
            b.lathe([(0.112, 0.05), (0.110, 0.10), (0.085, 0.16), (0.03, 0.195), (0.002, 0.20)], ("knit", c), seg=20, caps=False)
            b.ball((0, 0, 0.215), 0.042, ("knit", band), 12, 8)
        else:                                                                     # a lady's hat with a feather
            b.lathe([(0.08, 0.02), (0.20, -0.012), (0.21, 0.0), (0.12, 0.030), (0.092, 0.04), (0.088, 0.10), (0.06, 0.125), (0.002, 0.13)], CL(c), seg=26)
            b.lathe([(0.0945, 0.04), (0.091, 0.075)], CL(band), seg=26, caps=False)
            b.tube([(0.08, -0.03, 0.06), (0.11, 0.0, 0.16), (0.07, 0.06, 0.26), (-0.02, 0.10, 0.30)], [0.006, 0.026, 0.020, 0.003], CL(CREAM), 8)


def stand(b, q, h=0.35):
    b.lathe([(0.075, 0), (0.075, 0.012), (0.012, 0.03), (0.011, h - 0.03), (0.05, h - 0.01), (0.05, h)], WOOD, seg=14)


# ------------------------------------------------------------------ parcels, paper, books, music
def parcel(b, q, c="#FF8FB6", rib=RED, size=(0.26, 0.20, 0.16)):
    x, y, z = size
    b.block((0, 0, z / 2), size, ("paper", c), 0.010)
    b.block((0, 0, z / 2), (0.022, y + 0.006, z + 0.006), CL(rib), 0.003)
    b.block((0, 0, z / 2), (x + 0.006, 0.022, z + 0.006), CL(rib), 0.003)
    for s in (-1, 1):
        b.tube([(0, 0, z + 0.002), (s * 0.05, 0.012, z + 0.045), (s * 0.075, 0, z + 0.022), (s * 0.03, -0.01, z + 0.004)], [0.006, 0.013, 0.013, 0.006], CL(rib), 6)


def letterbox(b, q, c=RED, k=1.0):
    """The pillar box with a slot and a heap of letters: 0.62 m."""
    if k != 1.0:
        with b.at(scale=k):
            return letterbox(b, q, c)
    b.lathe([(0.165, 0), (0.17, 0.02), (0.155, 0.05), (0.150, 0.06), (0.150, 0.46), (0.172, 0.475), (0.175, 0.50), (0.12, 0.555), (0.04, 0.58), (0.03, 0.61), (0.003, 0.615)], ("metal", c), seg=26)
    b.block((0, -0.150, 0.40), (0.17, 0.03, 0.045), ("metal", c), 0.008)
    b.block((0, -0.166, 0.40), (0.135, 0.008, 0.018), DARK, 0.002)
    b.block((0, -0.150, 0.24), (0.13, 0.012, 0.13), ("paper", CREAM), 0.003)
    b.block((0.03, -0.18, 0.405), (0.10, 0.09, 0.006), ("paper", "#FFFFFF"), 0.001, R=rot(x=14, z=8))


def letter(b, q, c="#FFF4DC", seal=RED):
    b.block((0, 0, 0.004), (0.17, 0.115, 0.007), ("paper", c), 0.002)
    b.bar([(-0.08, 0.052, 0.0085), (0, -0.012, 0.0095), (0.08, 0.052, 0.0085)], (0, 1, 0), (0, 0, 1), 0.004, 0.002, ("paper", "#B99B72"), 0.0005)
    b.lathe([(0.016, 0.006), (0.015, 0.012), (0.002, 0.013)], ("wax", seal), (0, -0.012, 0), 10)


def book(b, q, c=BERRY, size=(0.17, 0.24, 0.045)):
    """Lies on its back; the spine looks to -X."""
    x, y, z = size
    b.block((0.004, 0, z / 2), (x - 0.008, y - 0.014, z - 0.012), ("paper", "#F4EAD2"), 0.002)
    for s in (0.004, z - 0.004):
        b.block((0, 0, s), (x, y, 0.007), CL(c), 0.002)
    b.block((-x / 2, 0, z / 2), (0.010, y, z), CL(c), 0.004)
    for k in (-0.3, 0.3):
        b.block((-x / 2 - 0.004, y * k, z / 2), (0.006, 0.012, z * 0.9), BRASS, 0.001)


def openbook(b, q, k=1.0):
    """A huge open book on a desk, tilted to the street, with a picture on the left page."""
    with b.at((0, 0, 0.10), rot(x=58), scale=k):
        b.block((0, 0, -0.012), (0.70, 0.48, 0.018), CL(BERRY), 0.006)
        for s in (-1, 1):
            u = np.linspace(0, 1, 9)
            P = [[(s * 0.325 * t, v, 0.045 * math.sin(math.pi * min(1, t * 1.08)) ** 0.6 * (1 - 0.35 * t)) for t in u] for v in (-0.22, 0.22)]
            b.sheet(P, ("paper", "#FBF1DA"), smooth_=True)
            for i in range(7 if s > 0 else 3):
                y = 0.16 - 0.05 * i if s > 0 else -0.10 - 0.04 * i
                b.bar([(s * 0.05, y, 0.049), (s * 0.16, y, 0.048), (s * (0.28 - 0.05 * (i % 3 == 2)), y, 0.036)], (0, 1, 0), (0, 0, 1), 0.012, 0.003, ("paper", "#6A5038"), 0.0005)
        star = [(0.085 * r * math.sin(math.pi * i / 5) - 0.165, 0.085 * r * math.cos(math.pi * i / 5) + 0.08) for i, r in enumerate([1, 0.45] * 5)]
        with b.at((0, 0, 0.046)):
            b.prism(star, 0.006, ("paper", OCHRE))
    b.block((0, 0.13, 0.17), (0.40, 0.05, 0.34), WOOD, 0.01)


def violin(b, q, k=1.0):
    """Stands upright, 0.62 m, looks to -Y."""
    o = [(0, 0), (0.07, 0.005), (0.105, 0.05), (0.10, 0.105), (0.068, 0.15), (0.066, 0.185), (0.088, 0.225), (0.082, 0.275), (0.045, 0.305), (0, 0.31)]
    o = o + [(-x, y) for x, y in o[-2:0:-1]]
    with b.at(R=rot(x=-9), scale=k), b.frame((0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism(o, 0.045, GL("#A8501E"), 0.010)
        b.bar([(0, 0.27, 0.055), (0, 0.44, 0.045), (0, 0.55, 0.040)], (1, 0, 0), (0, 0, 1), [0.034, 0.028, 0.024], 0.020, DARK, 0.004)
        b.tube([(0, 0.55, 0.035), (0, 0.60, 0.030), (0, 0.625, 0.05), (0, 0.61, 0.062)], [0.014, 0.014, 0.012, 0.008], GL("#A8501E"), 8)
        b.block((0, 0.115, 0.055), (0.05, 0.030, 0.008), WOOD, 0.002)
        b.prism([(-0.012, 0.02), (0.012, 0.02), (0.022, 0.09), (-0.022, 0.09)], 0.055, DARK)
        for x in (-0.009, -0.003, 0.003, 0.009):
            b.tube([(x, 0.09, 0.058), (x, 0.115, 0.064), (x * 0.6, 0.55, 0.058)], 0.0010, BRASS, 4)
        for s in (-1, 1):
            b.tube([(s * 0.040, 0.10, 0.0465), (s * 0.036, 0.13, 0.0465), (s * 0.043, 0.16, 0.0465)], 0.0035, DARK, 5)


def drum(b, q, c=RED, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.17, 0.02), (0.17, 0.22)], ("metal", c), seg=26)
        for z in (0.012, 0.215):
            b.lathe([(0.168, z - 0.012), (0.182, z - 0.012), (0.182, z + 0.018), (0.168, z + 0.018)], BRASS, seg=26)
        b.lathe([(0.168, 0.226), (0.002, 0.230)], ("paper", "#F7EBD0"), seg=26)
        P = [(0.178 * math.cos(TAU * i / 16), 0.178 * math.sin(TAU * i / 16), 0.03 if i % 2 else 0.20) for i in range(16)]
        b.tube(P, 0.004, CL(CREAM), 5, closed=True)
        for s in (-1, 1):
            b.tube([(-0.12, s * 0.05, 0.245), (0.14, s * 0.02 - 0.05, 0.250)], [0.007, 0.007], WOOD, 6)
            b.ball((0.145, s * 0.02 - 0.05, 0.250), 0.014, WOOD, 8, 6)


def horn(b, q, k=1.0):
    """A big brass horn standing on its bell."""
    with b.at(scale=k):
        t = np.linspace(0, 1, 40)
        a = t * 2.35 * TAU + 0.4
        r = 0.115 + 0.02 * np.sin(a)
        P = np.stack([r * np.cos(a), 0.035 * (t - 0.5) * 2, 0.30 + r * np.sin(a)], 1)
        b.tube(P, 0.010 + 0.010 * t, BRASS, 10)
        b.tube([P[-1], P[-1] + (0.0, 0.02, -0.10), (0.02, 0.05, 0.10), (0.02, 0.05, 0.04), (0.02, 0.05, 0.0)], [0.020, 0.026, 0.045, 0.085, 0.135], BRASS, 18)


# ------------------------------------------------------------------ food
def cheese(b, q, c="#E8B04A", r=0.22, h=0.12, cut=True):
    """A wheel with a wedge missing, holes in the cut."""
    a = np.linspace(math.radians(-90 + 28), math.radians(270 - 28), 28) if cut else np.linspace(0, TAU, 29)[:-1]
    o = [(r * math.cos(t), r * math.sin(t)) for t in a] + ([(0, 0)] if cut else [])
    b.prism(o, h, ("wax", c), 0.012)
    if cut:
        for s, t0 in ((1, math.radians(-90 + 28)), (-1, math.radians(270 - 28))):
            d = A((math.cos(t0), math.sin(t0), 0))
            nr = A((-d[1], d[0], 0)) * -s
            for u, z, e in ((0.35, 0.4, 0.020), (0.62, 0.65, 0.015), (0.8, 0.3, 0.024), (0.52, 0.2, 0.012)):
                b.ball(d * r * u + (0, 0, h * z) + nr * 0.001, (e, e, e * 0.9), ("wax", "#A9701C"), 9, 6)


def wedge(b, q, c="#F0C05A", k=1.0):
    with b.at(scale=k):
        b.prism([(-0.15, 0.09), (-0.13, -0.10), (0.17, -0.01)], 0.11, ("wax", c), 0.006)
        for x, z, e in ((-0.08, 0.045, 0.018), (0.0, 0.07, 0.014), (0.06, 0.035, 0.016), (-0.03, 0.03, 0.010)):
            b.ball((x, -0.10 + (x + 0.13) * 0.30, z), (e, 0.006, e), ("wax", "#A9701C"), 9, 6)


def loaf(b, q, c="#B8722E", k=1.0, long=1.0):
    with b.at(scale=k):
        b.ball((0, 0, 0.055), (0.15 * long, 0.085, 0.070), ("bread", c), 18, 10)
        for x in (-0.07, 0, 0.07):
            b.tube([(x * long - 0.025, -0.052, 0.098), (x * long, 0, 0.127), (x * long + 0.025, 0.052, 0.098)], [0.004, 0.012, 0.004], ("bread", "#E8C48A"), 6)


def pretzel(b, q, c="#9A5420", k=1.0):
    """Upright, 0.3 m, looks to -Y; its lowest point at 0. One rope: from its left end up through the twist, round both loops, and back to the right end."""
    half = [(0.0, 0.028, 0.0), (0.075, 0.036, 0.0), (0.140, 0.085, 0.0), (0.168, 0.165, 0.0), (0.142, 0.240, 0.0), (0.088, 0.262, 0.0), (0.036, 0.222, -0.012), (0.0, 0.172, 0.0), (-0.036, 0.128, 0.012), (-0.072, 0.086, -0.018), (-0.095, 0.052, -0.026)]
    P = A([(-x, y, z) for x, z, y in half[::-1]] + [(x, y, z) for x, z, y in half[1:]])
    P[:len(half) - 1, 1] = [-0.026, -0.018, -0.012, 0.0, 0.012, 0, 0, 0, 0, 0]
    for _ in range(3):                                                   # cut the corners
        Q = np.empty((2 * len(P) - 2, 3))
        Q[0::2], Q[1::2] = 0.75 * P[:-1] + 0.25 * P[1:], 0.25 * P[:-1] + 0.75 * P[1:]
        P = np.r_[P[:1], Q[1:-1], P[-1:]] if len(P) < 60 else P
    t = np.linspace(-1, 1, len(P))
    with b.at(scale=k):
        b.tube(P, 0.0135 + 0.0155 * np.cos(t * math.pi / 2) ** 0.8, ("bread", c), 10)
        for i in range(12):                                              # salt
            p = P[int(len(P) * (0.22 + 0.56 * i / 11))]
            b.block(p + (0, -0.026, 0.004 * (-1) ** i), (0.010, 0.008, 0.010), GL("#FFFDF5"), 0.002, R=rot(20 * i, 33 * i, 0))


def pie(b, q, k=1.0, c="#C98A3C"):
    with b.at(scale=k):
        b.lathe([(0.13, 0), (0.185, 0.055), (0.20, 0.06)], ("metal", "#8E97A8"), seg=26)
        w = 14
        b.lathe([(0.195, 0.050), (0.212, 0.064), (0.200, 0.082), (0.175, 0.078)], ("bread", c), seg=w * 3, wob=lambda a, z: 1 + 0.035 * np.abs(np.sin(a * w / 2)), caps=False)
        b.lathe([(0.180, 0.070), (0.10, 0.088), (0.002, 0.092)], GL("#7A1E2A"), seg=26, caps=False)
        for i in range(-2, 3):
            h = 0.175 * math.sqrt(1 - (i * 0.32) ** 2 * 0.95)
            f = lambda s: 0.098 - 0.4 * s * s
            b.bar([(i * 0.062, s * h, f(s * h)) for s in (-1, -0.5, 0, 0.5, 1)], (1, 0, 0), (0, 0, 1), 0.030, 0.010, ("bread", c), 0.004)
            b.bar([(s * h, i * 0.062, f(s * h) + 0.006) for s in (-1, -0.5, 0, 0.5, 1)], (0, 1, 0), (0, 0, 1), 0.030, 0.010, ("bread", c), 0.004)


def fish(b, q, c="#5FB6F4", k=1.0):
    """Lies on its side, head to +X, 0.55 m."""
    with b.at(scale=k):
        t = np.linspace(0, 1, 12)
        prof = 0.085 * np.sin(math.pi * np.clip(t, 0.02, 0.985) ** 0.75) + 0.008
        b.tube(np.stack([-0.20 + 0.45 * t, 0 * t, np.full(12, 0.045)], 1), prof, GL(c), 14)
        with b.at((0, 0, 0.04)):
            b.prism([(-0.17, 0), (-0.30, 0.10), (-0.26, 0), (-0.30, -0.10)], 0.014, GL("#2F8CD8"))
            b.prism([(-0.02, 0.07), (0.10, 0.08), (0.02, 0.125), (-0.04, 0.11)], 0.012, GL("#2F8CD8"))
        b.ball((0.19, -0.01, 0.105), 0.013, GL("#F7F1DC"), 8, 6)
        b.ball((0.19, -0.01, 0.114), 0.007, DARK, 8, 6)
        b.tube([(0.135, -0.06, 0.09), (0.125, 0.0, 0.127), (0.135, 0.05, 0.10)], 0.004, GL("#4D6E84"), 5)


def lobster(b, q, c="#C8401E", k=1.0):
    with b.at(scale=k):
        b.tube([(0, 0.18, 0.03), (0, 0.10, 0.05), (0, 0, 0.06), (0, -0.10, 0.05), (0, -0.16, 0.04)], [0.03, 0.045, 0.055, 0.050, 0.018], GL(c), 12)
        for i in range(-2, 3):
            b.prism([(0.03 * i, 0.17), (0.03 * i + 0.022, 0.25), (0.03 * i - 0.022, 0.25)], 0.012, GL(c))
        for s in (-1, 1):
            b.tube([(s * 0.04, -0.10, 0.05), (s * 0.12, -0.14, 0.06), (s * 0.13, -0.22, 0.05)], 0.013, GL(c), 7)
            b.ball((s * 0.13, -0.28, 0.045), (0.038, 0.065, 0.025), GL(c), 12, 8)
            b.ball((s * 0.095, -0.30, 0.045), (0.016, 0.045, 0.018), GL(c), 8, 6)
            b.tube([(s * 0.015, -0.16, 0.06), (s * 0.05, -0.27, 0.16), (s * 0.10, -0.36, 0.20)], [0.004, 0.003, 0.002], GL(c), 5)
            for j in range(3):
                b.tube([(s * 0.04, -0.04 + 0.05 * j, 0.05), (s * 0.12, -0.05 + 0.06 * j, 0.07), (s * 0.15, -0.05 + 0.07 * j, 0.0)], 0.006, GL(c), 5)


def jar(b, q, c=RED, k=1.0, c2="#F7F0E0"):
    """Sweets in a glass jar."""
    with b.at(scale=k):
        r = np.random.default_rng(int(1000 * k) + len(c) + ord(c[2]))
        for i in range(26):
            a, z = i * 2.4, 0.022 + 0.0075 * i
            d = 0.058 * math.sqrt(((i * 7) % 11) / 11 * 0.7 + 0.3)
            b.ball((d * math.cos(a), d * math.sin(a), z), 0.024, GL(c if r.random() < 0.6 else c2), 7, 5)
        b.lathe([(0.086, 0), (0.092, 0.012), (0.092, 0.21), (0.066, 0.235), (0.066, 0.25)], ("clear", None), seg=18, caps=False)
        b.lathe([(0.074, 0.245), (0.076, 0.275), (0.03, 0.29), (0.022, 0.31), (0.003, 0.318)], ("metal", c), seg=18)


def lollipop(b, q, c=RED, k=1.0, z0=0.0):
    """On a stick, a spiral disc looking to -Y."""
    with b.at(scale=k):
        b.tube([(0, 0, z0), (0, 0, 0.30)], 0.008, ("paper", "#FFFFFF"), 6)
        t = np.linspace(0, 3.2 * TAU, 72)
        for o, m in ((0.0, c), (math.pi, "#FFF6E8")):
            r = 0.012 + 0.0052 * t
            b.tube(np.stack([r * np.cos(t + o), 0 * t, 0.39 + r * np.sin(t + o)], 1), 0.0175, GL(m), 7)


def cane(b, q, k=1.0, c=RED):
    """Candy cane, 0.5 m, standing."""
    with b.at(scale=k):
        t = np.linspace(0, 1, 15)
        for i in range(14):
            f = lambda s: (0.0, 0.0, 0.62 * s) if s < 0.62 else (0.075 - 0.075 * math.cos((s - 0.62) / 0.38 * math.pi), 0.0, 0.3844 + 0.075 * math.sin((s - 0.62) / 0.38 * math.pi))
            b.tube([f(t[i] + (t[1]) * u) for u in (0, 0.34, 0.67, 1.0)], 0.020, GL(c if i % 2 else "#FFF6E8"), 9, caps=i in (0, 13))


def gingerhouse(b, q, k=1.0):
    """A gingerbread cottage with icing, 0.42 m."""
    g, ice = ("bread", "#8A4A1E"), GL("#FFFAF0")
    with b.at(scale=k):
        b.block((0, 0, 0.01), (0.46, 0.38, 0.02), WOOD, 0.006)
        b.block((0, 0, 0.12), (0.28, 0.24, 0.20), g, 0.006)
        with b.frame((0, 0.12, 0.215), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism([(-0.14, 0), (0.14, 0), (0, 0.17)], 0.24, g)
        for s in (-1, 1):
            n = A((s * 0.77, 0, 0.64))
            u = A((s * 0.64, 0, -0.77))
            b.bar([A((0, 0, 0.402)) + u * -0.01, A((0, 0, 0.402)) + u * 0.25], (0, 1, 0), n, 0.30, 0.020, g, 0.004)
            for i in range(5):
                for j in range(5):
                    b.ball(A((0, -0.12 + 0.06 * j, 0.402)) + u * (0.03 + 0.045 * i) + n * 0.012, 0.0165, GL((RED, "#FFF6E8", GREEN, OCHRE)[(i + 2 * j) % 4]), 7, 5)
            b.tube([(s * 0.165, -0.15 + 0.03 * i, 0.215 - 0.018 * (i % 2)) for i in range(11)], 0.011, ice, 6)
        b.tube([(0, -0.15 + 0.03 * i, 0.408) for i in range(11)], 0.014, ice, 6)
        b.block((0, -0.122, 0.075), (0.07, 0.012, 0.13), GL(RED), 0.004)
        b.tube([(-0.04, -0.126, 0.02), (-0.04, -0.126, 0.14), (0, -0.126, 0.17), (0.04, -0.126, 0.14), (0.04, -0.126, 0.02)], 0.007, ice, 6)
        for x in (-0.095, 0.095):
            b.block((x, -0.122, 0.13), (0.05, 0.010, 0.06), GL("#FFD36B"), 0.003)
            b.border([(x - 0.025, 0.10), (x + 0.025, 0.10), (x + 0.025, 0.16), (x - 0.025, 0.16)], 0.006, 0.0, ice) if False else None


# ------------------------------------------------------------------ toys
def horse(b, q, c="#F0E6CF", k=1.0):
    """The rocking horse, 0.75 m tall, side on (nose to +X)."""
    with b.at(scale=k):
        for s in (-1, 1):
            t = np.linspace(-1, 1, 15)
            b.bar(np.stack([0.42 * t, np.full(15, s * 0.11), 0.03 + 0.11 * t * t], 1), (0, 1, 0), (0, 0, 1), 0.035, 0.035, PA(RED), 0.006)
            for x, dx in ((-0.17, -0.09), (0.17, 0.09)):
                b.bar([(x, s * 0.05, 0.40), (x + dx * 0.4, s * 0.085, 0.24), (x + dx, s * 0.11, 0.075)], (0, 1, 0), (1, 0, 0), [0.060, 0.045, 0.038], [0.07, 0.05, 0.042], GL(c), 0.012)
        b.tube([(-0.26, 0, 0.44), (-0.15, 0, 0.45), (0.0, 0, 0.435), (0.15, 0, 0.45), (0.23, 0, 0.47)], [0.07, 0.105, 0.098, 0.102, 0.07], GL(c), 16)
        b.tube([(0.18, 0, 0.48), (0.27, 0, 0.60), (0.32, 0, 0.70), (0.40, 0, 0.70), (0.48, 0, 0.64)], [0.085, 0.070, 0.066, 0.058, 0.042], GL(c), 14)
        for s in (-1, 1):
            b.ball((0.37, s * 0.052, 0.725), 0.013, DARK, 8, 6)
            b.prism([(0, 0), (0.02, 0.055), (0.04, 0)], 0.015, GL(c)) if False else b.ball((0.30, s * 0.035, 0.785), (0.014, 0.012, 0.034), GL(c), 8, 6)
        b.tube([(0.30, 0, 0.79), (0.24, 0, 0.74), (0.18, 0, 0.64), (0.12, 0, 0.56)], [0.02, 0.040, 0.040, 0.022], CL("#5A3220"), 8)
        b.tube([(-0.30, 0, 0.48), (-0.38, 0, 0.44), (-0.41, 0, 0.32)], [0.02, 0.040, 0.012], CL("#5A3220"), 8)
        b.ball((0.0, 0, 0.525), (0.11, 0.085, 0.035), CL(RED), 14, 8)
        b.tube([(0.44, 0.05, 0.68), (0.36, 0.068, 0.66), (0.22, 0.06, 0.62), (0.06, 0.04, 0.56)], 0.007, CL(RED), 5)
        b.tube([(0.44, -0.05, 0.68), (0.36, -0.068, 0.66), (0.22, -0.06, 0.62), (0.06, -0.04, 0.56)], 0.007, CL(RED), 5)


def train(b, q, k=1.0):
    with b.at(scale=k):
        def wheels(xs, r=0.035):
            for x in xs:
                for s in (-1, 1):
                    with b.frame((x, s * 0.062, r), (1, 0, 0), (0, 0, 1), (0, -s, 0)):
                        b.lathe([(r, -0.008), (r, 0.012), (r * 0.4, 0.016)], GL(OCHRE), seg=14)
        b.block((0, 0, 0.055), (0.30, 0.10, 0.03), PA(GREEN), 0.006)
        with b.frame((-0.02, 0, 0.115), (0, 1, 0), (0, 0, 1), (1, 0, 0)):
            b.lathe([(0.048, 0.0), (0.050, 0.005), (0.050, 0.15), (0.040, 0.165)], PA(RED), seg=18)
        b.block((-0.09, 0, 0.135), (0.10, 0.11, 0.14), PA(GREEN), 0.008)
        b.block((-0.09, 0, 0.212), (0.13, 0.13, 0.016), PA(RED), 0.006)
        b.lathe([(0.018, 0.15), (0.016, 0.21), (0.030, 0.225), (0.030, 0.235)], PA(OCHRE), (0.09, 0, 0), 12)
        wheels((-0.10, 0.0, 0.10))
        for i, c in enumerate((BLUE, OCHRE)):
            x = -0.32 - 0.24 * i
            b.block((x, 0, 0.085), (0.20, 0.11, 0.07), PA(c), 0.008)
            wheels((x - 0.06, x + 0.06), 0.028)
            for j in range(3):
                b.ball((x - 0.055 + 0.055 * j, 0.01 * (-1) ** j, 0.13), 0.032, GL((RED, GREEN, CREAM)[(i + j) % 3]), 9, 7)


def bear(b, q, c="#A9743F", k=1.0):
    """A teddy, sitting, 0.42 m."""
    f = CL(c)
    with b.at(scale=k):
        b.ball((0, 0, 0.13), (0.10, 0.085, 0.13), f, 16, 10)
        b.ball((0, -0.015, 0.305), (0.088, 0.08, 0.080), f, 16, 10)
        b.ball((0, -0.085, 0.285), (0.038, 0.032, 0.030), CL("#E2C290"), 10, 7)
        b.ball((0, -0.116, 0.296), (0.013, 0.008, 0.010), DARK, 8, 6)
        for s in (-1, 1):
            b.ball((s * 0.068, 0, 0.375), (0.034, 0.018, 0.034), f, 10, 7)
            b.ball((s * 0.034, -0.083, 0.325), 0.009, DARK, 8, 6)
            b.tube([(s * 0.085, 0, 0.22), (s * 0.14, -0.05, 0.17), (s * 0.13, -0.10, 0.13)], [0.035, 0.034, 0.030], f, 9)
            b.tube([(s * 0.06, -0.04, 0.05), (s * 0.085, -0.13, 0.045), (s * 0.095, -0.17, 0.06)], [0.045, 0.042, 0.046], f, 9)
            b.tube([(0, -0.082, 0.215), (s * 0.05, -0.098, 0.235), (s * 0.055, -0.098, 0.195), (0, -0.085, 0.212)], [0.006, 0.014, 0.014, 0.006], CL(RED), 6)


def blocks(b, q, k=1.0):
    with b.at(scale=k):
        for i, (x, z, a, c) in enumerate(((-0.075, 0, 8, RED), (0.075, 0, -12, BLUE), (0.0, 0.13, 20, OCHRE))):
            with b.at((x, 0, z), rot(z=a)):
                b.block((0, 0, 0.065), (0.13, 0.13, 0.13), PA(c), 0.010)
                b.block((0, -0.064, 0.065), (0.095, 0.008, 0.095), PA(CREAM), 0.003)


def ball(b, q, c=RED, k=1.0):
    with b.at(scale=k):
        for i in range(6):
            a = np.linspace(TAU * i / 6, TAU * (i + 1) / 6, 5)
            t = np.linspace(0.02, math.pi - 0.02, 11)
            P = [[(0.13 * math.sin(v) * math.cos(u), 0.13 * math.sin(v) * math.sin(u), 0.13 - 0.13 * math.cos(v)) for v in t] for u in a]
            m = (a[0] + a[-1]) / 2
            b.sheet(P, GL((c, CREAM)[i % 2]), up=None if False else (math.cos(m), math.sin(m), 0))


# ------------------------------------------------------------------ time, light, winter
def clock(b, q, c="#7A4426", k=1.0, face=CREAM, h=0.34):
    """A mantel clock with a round face."""
    with b.at(scale=k):
        b.block((0, 0, 0.02), (0.30, 0.14, 0.04), GL(c), 0.008)
        o = [(-0.125, 0.04), (0.125, 0.04), (0.125, h * 0.55)] + [(0.125 * math.cos(t), h * 0.55 + 0.13 * math.sin(t)) for t in np.linspace(0, math.pi, 13)[1:-1]] + [(-0.125, h * 0.55)]
        with b.frame((0, 0.05, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism(o, 0.10, GL(c), 0.010)
        dial(b, 0.088, (0, -0.052, h * 0.55), face)
        b.ball((0, 0, h * 0.55 + 0.145), 0.020, BRASS, 10, 7)


def dial(b, r, p, face=CREAM, time=(-60, 20)):
    """Clock face looking to -Y."""
    with b.frame(p, (r, 0, 0), (0, 0, r), (0, -1, 0)):
        b.prism([(math.cos(t), math.sin(t)) for t in np.linspace(0, TAU, 32, endpoint=False)], 0.010, GL(face))
    b.tube([(p[0] + r * math.cos(t), p[1] - 0.008, p[2] + r * math.sin(t)) for t in np.linspace(0, TAU, 32, endpoint=False)], r * 0.08, BRASS, 7, closed=True)
    for i in range(12):
        s, c = math.sin(TAU * i / 12), math.cos(TAU * i / 12)
        b.bar([(p[0] + r * 0.74 * s, p[1] - 0.012, p[2] + r * 0.74 * c), (p[0] + r * 0.88 * s, p[1] - 0.012, p[2] + r * 0.88 * c)], (c, 0, -s), (0, 1, 0), r * 0.055, 0.004, DARK, 0.0005)
    for a, l, w in ((time[0], 0.50, 0.09), (time[1], 0.76, 0.06)):
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        b.bar([(p[0], p[1] - 0.016, p[2]), (p[0] + r * l * s, p[1] - 0.016, p[2] + r * l * c)], (c, 0, -s), (0, 1, 0), r * w, 0.004, DARK, 0.0008)


def candle(b, q, c="#F3E6C8", h=0.30, k=1.0, lit=0.4, r=0.022, plate=True):
    with b.at(scale=k):
        z = 0.0
        if plate:
            b.lathe([(0.055, 0), (0.060, 0.008), (0.022, 0.014), (0.018, 0.035), (0.028, 0.045), (0.028, 0.060)], BRASS, seg=16)
            z = 0.05
        b.lathe([(r, z), (r, z + h - 0.01), (r * 0.7, z + h), (0.002, z + h - 0.004)], ("wax", c), seg=12)
        b.lathe([(0.002, z + h + 0.004), (0.010, z + h + 0.022), (0.007, z + h + 0.040), (0.001, z + h + 0.066)], ("bulb", "#FFB04A"), seg=8, caps=False, lit=lit)


def candlearch(b, q, k=1.0, lit=0.4):
    """A carved candle arch as they stand in the windows of mountain villages: 0.9 m wide, little firs and a cottage under it, nine candles on top."""
    with b.at(scale=k):
        b.block((0, 0, 0.025), (0.96, 0.15, 0.05), WOOD, 0.010)
        t = np.linspace(0, math.pi, 25)
        b.bar(np.stack([0.43 * np.cos(t), 0 * t, 0.05 + 0.40 * np.sin(t)], 1), (0, 1, 0), np.stack([np.cos(t), 0 * t, np.sin(t)], 1), 0.085, 0.030, WOOD, 0.006)
        for i, a in enumerate(np.linspace(0.10, math.pi - 0.10, 9)):
            x, z = 0.445 * math.cos(a), 0.05 + 0.415 * math.sin(a)
            b.lathe([(0.012, z - 0.01), (0.026, z + 0.012), (0.022, z + 0.026)], BRASS, (x, 0, 0), 12)
            with b.at((x, 0, z + 0.015)):
                candle(b, q, (RED, "#F3E6C8")[i % 2], 0.14, lit=lit, plate=False, r=0.014)
        for x, h in ((-0.29, 0.17), (-0.20, 0.25), (0.21, 0.22), (0.30, 0.15)):
            for j in range(3):
                b.lathe([(h * (0.30 - 0.07 * j), 0.06 + h * (0.12 + 0.27 * j)), (0.002, 0.06 + h * (0.48 + 0.27 * j))], PA(GREEN), (x, 0, 0), 10, smooth_=False)
        b.block((0, 0, 0.115), (0.17, 0.10, 0.13), PA(CREAM), 0.006)
        with b.frame((0, 0.065, 0.18), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism([(-0.11, 0), (0.11, 0), (0, 0.11)], 0.13, PA(RED), 0.004)
        for x in (-0.045, 0.045):
            b.block((x, -0.052, 0.125), (0.035, 0.006, 0.045), ("lantern", "#FFC24A", 0.6), 0.002, lit=lit)


def paperstar(b, q, c="#FFB45A", k=1.0, lit=0.4, n=8, glow="lantern"):
    """A star lamp, hanging; middle at (0, 0, 0), 0.5 m across."""
    with b.at(scale=k):
        for i in range(n):
            a, d = TAU * i / n, TAU / n / 2
            tip = A((0.25 * math.sin(a), 0, 0.25 * math.cos(a)))
            u, v = A((0.10 * math.sin(a - d), 0, 0.10 * math.cos(a - d))), A((0.10 * math.sin(a + d), 0, 0.10 * math.cos(a + d)))
            for s in (-1, 1):
                m = A((0, s * 0.065, 0))
                b.put([m, u, tip, v], [(0, 1, 2), (0, 2, 3)], (glow, c, (0.34 if i % 2 else 0.24) * (3.2 if glow != "lantern" else 1)), up=(0, s, 0), lit=lit)


def skates(b, q, c="#7A4426", k=1.0):
    """A pair hanging by the laces from (0, 0, 0)."""
    with b.at(scale=k):
        for s in (-1, 1):
            b.tube([(0, 0, 0), (s * 0.05, 0, -0.12), (s * 0.085, 0, -0.24)], 0.005, CL(CREAM), 5)
            with b.at((s * 0.10, -0.02 * s, -0.60 - 0.05 * s), rot(z=70 * s + 90, y=8 * s)):
                boot(b, 0, c, 0.92, CREAM)
                for y in (0.045, -0.15):
                    b.block((0, y, -0.022), (0.012, 0.030, 0.045), ("metal", "#B8C2D0"), 0.003)
                b.bar([(0, 0.11, -0.045), (0, -0.05, -0.050), (0, -0.22, -0.046), (0, -0.27, -0.015)], (1, 0, 0), (0, 0.1, 1), 0.007, 0.022, ("metal", "#D5DEEA"), 0.002)


def sprig(b, q, p, d, l=0.12, n=14, c="#24543E", r=None, wide=0.004):
    """A twig of needles from p along d."""
    r = r or np.random.default_rng(3)
    d = A(d) / np.linalg.norm(d)
    a = np.cross(d, (0.3, 0.2, 1)); a /= np.linalg.norm(a)
    e = np.cross(d, a)
    P, F, T = [], [], []
    for i in range(n):
        t, th = 0.1 + 0.9 * i / n, i * 2.4
        o = A(p) + d * l * t
        out = (a * math.cos(th) + e * math.sin(th)) * 0.75 + d * 0.65
        s = np.cross(out, d); s /= max(np.linalg.norm(s), 1e-6)
        L_ = l * 0.42 * (1.1 - 0.6 * t)
        k = len(P)
        P += [o - s * wide, o + s * wide, o + out * L_]
        T += [0.2, 0.2, 1.0]
        F += [(k, k + 1, k + 2)]
    b.put(P, F, ("green", c), tip=T, up=tuple(d))


def wreath(b, q, R=0.24, k=1.0, bow=RED):
    """Looks to -Y, middle at (0, 0, 0)."""
    r = np.random.default_rng(int(R * 1000))
    with b.at(scale=k):
        b.tube([(R * math.cos(t), 0, R * math.sin(t)) for t in np.linspace(0, TAU, 28, endpoint=False)], R * 0.16, ("green", "#1F6440"), 8, closed=True)
        n = (40, 84, 130)[q]
        for i in range(n):
            t = TAU * i / n * 3 + r.normal() * 0.1
            o = A((math.cos(t), 0, math.sin(t)))
            side = r.uniform(-1.25, 1.25)
            p = o * R + (o * math.sin(side) - A((0, 1, 0)) * math.cos(side)) * R * 0.13
            d = A((-math.sin(t), 0, math.cos(t))) + o * math.sin(side) * 0.7 - A((0, 1, 0)) * 0.45
            sprig(b, q, p, d, R * 0.50, 12 if q < 2 else 16, ("#2F8F5A", "#4CAE6E", "#237A4C")[i % 3], r, wide=0.018 * R)
        for i in range(9):
            t = TAU * i / 9 + 0.35
            b.ball((R * math.cos(t), -R * 0.22, R * math.sin(t)), R * 0.10, GL(RED) if i % 3 else BRASS, 9, 7)
        for s in (-1, 1):
            b.tube([(0, -R * 0.26, -R), (s * R * 0.30, -R * 0.30, -R * 0.84), (s * R * 0.40, -R * 0.28, -R * 1.05), (0, -R * 0.27, -R * 1.02)], [R * 0.03, R * 0.10, R * 0.10, R * 0.03], CL(bow), 7)
            b.bar([(0, -R * 0.27, -R), (s * R * 0.16, -R * 0.30, -R * 1.32), (s * R * 0.24, -R * 0.26, -R * 1.62)], (1, 0, 0.2 * s), (0, 1, 0), R * 0.15, R * 0.025, CL(bow), 0.001)
        b.ball((0, -R * 0.30, -R), R * 0.075, CL(bow), 9, 7)


def garland(b, q, P, R=0.06, seed=3, dense=1.0, balls=True, c=("#2F8F5A", "#4CAE6E", "#237A4C")):
    """A rope of fir twigs through the points P, with a curve between them, red berries and gold balls."""
    P = A(P)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = max(4 * len(P), int(t[-1] / (1.2 * R)))
    s = np.linspace(0, t[-1], n)
    C = np.stack([np.interp(s, t, P[:, i]) for i in range(3)], 1)
    for _ in range(max(1, int(0.12 * n / len(P)) + 1)):
        C[1:-1] = 0.25 * C[:-2] + 0.5 * C[1:-1] + 0.25 * C[2:]
    r = np.random.default_rng(seed)
    b.tube(C, 0.55 * R, ("green", "#1C5538"), 6)
    m = int(t[-1] / R * (0.7, 1.7, 3.2)[q] * dense)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    for i in range(m):
        j = int((i + r.random()) / m * (n - 1))
        a = np.cross(T[j], r.normal(size=3))
        a /= max(np.linalg.norm(a), 1e-6)
        sprig(b, q, C[j] + a * R * 0.45, T[j] * r.choice([-1, 1]) * 0.9 + a * 0.75, R * r.uniform(1.3, 2.1), 12, c[i % 3], r, wide=0.05 * R + 0.0015)
    if balls:
        for i, u in enumerate(np.arange(0.5, t[-1] / (6.5 * R))):
            j = min(n - 1, int(u * 6.5 * R / t[-1] * n))
            a = np.cross(T[j], (r.normal() * 0.3, r.normal() * 0.3, 1.0))
            a *= (1 if a[1] < 0 else -1) / max(np.linalg.norm(a), 1e-6)
            b.ball(C[j] + a * R * 0.95 - (0, 0, 0.2 * R), R * (0.42, 0.30, 0.30)[i % 3], BRASS if i % 3 == 0 else GL(RED), 9, 7)
    return C


def minitree(b, q, k=1.0, star=True, c="#2F8F5A"):
    """Little fir in a pot, 0.7 m."""
    r = np.random.default_rng(9)
    with b.at(scale=k):
        b.lathe([(0.07, 0), (0.095, 0.11), (0.105, 0.115), (0.105, 0.13), (0.002, 0.125)], GL(RED), seg=16)
        b.tube([(0, 0, 0.1), (0, 0, 0.66)], [0.014, 0.004], ("bark", None), 6)
        for i in range((40, 90, 150)[q]):
            t = (i + 0.5) / (40, 90, 150)[q]
            z, a = 0.17 + 0.48 * t, i * 2.4
            R = 0.20 * (1 - t) + 0.02
            sprig(b, q, (0.02 * math.cos(a), 0.02 * math.sin(a), z), (math.cos(a), math.sin(a), -0.25), R * r.uniform(0.85, 1.15), 10, c, r, 0.0065)
        for i in range(12):
            t, a = i / 12, i * 2.1
            R = 0.18 * (1 - t) + 0.02
            b.ball((R * math.cos(a), R * math.sin(a), 0.18 + 0.44 * t), 0.017, GL((RED, OCHRE, CREAM)[i % 3]), 8, 6)
        if star:
            s = [(0.05 * v * math.sin(math.pi * i / 5), 0.05 * v * math.cos(math.pi * i / 5)) for i, v in enumerate([1, 0.45] * 5)]
            with b.frame((0, 0.006, 0.70), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                b.prism(s, 0.012, BRASS)


def sleigh(b, q, c=RED, k=1.0):
    """A model of a sleigh, 0.75 m long, nose to +X."""
    with b.at(scale=k):
        for s in (-1, 1):
            b.tube([(-0.34, s * 0.12, 0.012), (0.20, s * 0.12, 0.012), (0.33, s * 0.12, 0.05), (0.37, s * 0.12, 0.13), (0.32, s * 0.12, 0.18), (0.28, s * 0.12, 0.15)], 0.010, BRASS, 7)
            for x in (-0.22, 0.12):
                b.tube([(x, s * 0.12, 0.015), (x, s * 0.10, 0.10)], 0.009, BRASS, 6)
            o = [(-0.30, 0.30), (-0.27, 0.14), (-0.20, 0.10), (0.18, 0.10), (0.26, 0.17), (0.27, 0.27), (0.20, 0.22), (0.06, 0.18), (-0.05, 0.20), (-0.14, 0.30), (-0.20, 0.38), (-0.28, 0.40)]
            with b.frame((0, s * 0.115 + 0.008, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                b.prism(o, 0.016, GL(c), 0.003)
            b.tube([(-0.29, s * 0.115, 0.40), (-0.20, s * 0.115, 0.385), (-0.14, s * 0.115, 0.305), (-0.05, s * 0.115, 0.205), (0.06, s * 0.115, 0.185), (0.20, s * 0.115, 0.225), (0.275, s * 0.115, 0.275)], 0.008, BRASS, 6)
        b.block((-0.02, 0, 0.115), (0.44, 0.22, 0.025), GL(c), 0.004)
        b.block((-0.235, 0, 0.25), (0.03, 0.22, 0.26), CL(GREEN), 0.012, R=rot(y=-9))
        b.block((-0.13, 0, 0.165), (0.17, 0.21, 0.07), CL(GREEN), 0.022)


def bells(b, q, k=1.0, n=7):
    """Harness bells on a strap, hanging in an arc from (-0.35, 0, 0) to (0.35, 0, 0)."""
    with b.at(scale=k):
        t = np.linspace(-1, 1, 21)
        P = np.stack([0.35 * t, 0 * t, -0.22 * (1 - t * t)], 1)
        b.bar(P, (0, 1, 0), (0, 0, 1), 0.035, 0.010, CL("#6E2A1E"), 0.002)
        for i in np.linspace(2, 18, n).astype(int):
            b.ball(P[i] - (0, 0, 0.040), 0.036, BRASS, 12, 8)
            b.block(P[i] - (0, 0.0, 0.066), (0.05, 0.012, 0.012), DARK, 0.002)


def keg(b, q, k=1.0):
    """Lies on a cradle, front with the tap to -Y."""
    with b.at(scale=k):
        with b.frame((0, 0.22, 0.24), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.lathe([(0.165, 0), (0.195, 0.10), (0.205, 0.21), (0.195, 0.32), (0.165, 0.42), (0.150, 0.42), (0.150, 0.405), (0.002, 0.405)], WOOD, seg=20)
            for z, r in ((0.05, 0.183), (0.14, 0.203), (0.28, 0.203), (0.37, 0.183)):
                b.lathe([(r - 0.006, z - 0.014), (r + 0.003, z - 0.014), (r + 0.003, z + 0.014), (r - 0.006, z + 0.014)], BRASS, seg=20, caps=False)
            b.tube([(0, -0.08, 0.40), (0, -0.08, 0.48), (0, -0.115, 0.49)], 0.013, BRASS, 8)
            b.bar([(-0.03, -0.055, 0.465), (0.03, -0.055, 0.465)], (0, 1, 0), (0, 0, 1), 0.012, 0.012, BRASS, 0.002)
        for y in (0.10, -0.10):
            b.block((0, y, 0.035), (0.36, 0.05, 0.07), WOOD, 0.008)


def crate(b, q, size=(0.42, 0.30, 0.16)):
    x, y, z = size
    for i in range(2):
        for s in (-1, 1):
            b.block((0, s * y / 2, z * (0.27 + 0.46 * i)), (x, 0.014, z * 0.40), WOOD, 0.003)
            b.block((s * x / 2, 0, z * (0.27 + 0.46 * i)), (0.014, y, z * 0.40), WOOD, 0.003)
    b.block((0, 0, 0.01), (x, y, 0.014), WOOD, 0.003)


def crushed(b, q, w, d=0.40, h=0.09):
    """A bed of ice for the fish."""
    r = np.random.default_rng(6)
    wb = Wobble(6)
    u, v = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(-1, 1, 11), indexing="ij")
    b.sheet(np.stack([u * w / 2, v * d / 2, h * (1 - u ** 8) * (1 - v ** 6) * (0.8 + 0.3 * wb(u * 9, v * 4, 0 * u))], 2), ("ice", None))
    for i in range(40 + 30 * q):
        b.block((r.uniform(-w / 2, w / 2) * 0.95, r.uniform(-d / 2, d / 2) * 0.9, h * 0.9), (0.03, 0.03, 0.025), ("ice", None), 0.004, R=rot(*r.uniform(0, 90, 3)))


# ------------------------------------------------------------------ painted ornaments and the small scenes of SH030
def ornament(b, kind, k, mat, z=0.005):
    """A painted heart, star or tulip in local x, y, about 2 k high."""
    if kind == "heart":
        t = np.linspace(0, TAU, 28, endpoint=False)
        b.prism(np.stack([k * 0.98 * np.sin(t) ** 3, k * (0.80 * np.cos(t) - 0.31 * np.cos(2 * t) - 0.12 * np.cos(3 * t) - 0.06 * np.cos(4 * t))], 1)[::-1], z, mat)
    elif kind == "star":
        b.prism([(k * (1.0 if i % 2 == 0 else 0.42) * math.sin(-i * math.pi / 8), k * (1.0 if i % 2 == 0 else 0.42) * math.cos(-i * math.pi / 8)) for i in range(16)], z, mat)
    else:
        b.prism([(-0.10 * k, -k), (0.10 * k, -k), (0.10 * k, -0.2 * k), (0.62 * k, 0.05 * k), (0.62 * k, 0.95 * k), (0.28 * k, 0.45 * k), (0, k), (-0.28 * k, 0.45 * k), (-0.62 * k, 0.95 * k), (-0.62 * k, 0.05 * k), (-0.10 * k, -0.2 * k)], z, mat)


def cuckoo(b, q, c=TEAL, roof=BERRY, k=1.0, time=(-60, 20)):
    """A cuckoo clock on a wall: a chalet with a dial, the bird in its door, a pendulum and two fir cones. The back is at y = 0, the middle of the house at the origin."""
    with b.at(scale=k):
        with b.frame((0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism([(-0.13, -0.15), (0.13, -0.15), (0.13, 0.08), (0, 0.22), (-0.13, 0.08)], 0.11, GL(c), 0.008)
            for s in (-1, 1):
                b.bar([(0, 0.245, 0.07), (s * 0.20, 0.035, 0.07)], (0, 0, 1), (s * 0.72, 0.69, 0), 0.19, 0.026, GL(roof), 0.006)
                b.bar([(0, 0.262, 0.07), (s * 0.19, 0.062, 0.07)], (0, 0, 1), (s * 0.72, 0.69, 0), 0.17, 0.016, ("snow", None), 0.007)
            b.block((0, -0.155, 0.055), (0.32, 0.022, 0.13), GL(roof), 0.006)
            b.prism([(-0.030, 0.080), (0.030, 0.080), (0.030, 0.125), (0, 0.155), (-0.030, 0.125)], 0.113, DARK)
        b.ball((0, -0.135, 0.108), (0.017, 0.024, 0.018), GL("#FFD84A"), 10, 7)
        b.ball((0, -0.160, 0.106), (0.005, 0.010, 0.004), GL("#FF7A2C"), 6, 4)
        dial(b, 0.072, (0, -0.108, -0.035), CREAM, time)
        for x, l in ((-0.06, 0.20), (0.07, 0.28)):
            b.tube([(x, -0.05, -0.16), (x, -0.05, -0.16 - l)], 0.0022, BRASS, 4)
            b.lathe([(0.003, 0), (0.018, 0.022), (0.020, 0.045), (0.010, 0.072), (0.002, 0.078)], CL("#7A4426"), (x, -0.05, -0.23 - l), 10)
        b.tube([(0, -0.07, -0.16), (0.045, -0.07, -0.33)], 0.0035, BRASS, 5)
        with b.frame((0.050, -0.075, -0.35), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.prism(circ(0.032, 20)[:, :2], 0.008, BRASS)


def board(b, w, y, z=0.27, deep=0.13, trim=CREAM):
    """A shelf on the back of the bay (axes of the bay)."""
    b.block((0, y - 0.012, z), (w - 0.14, 0.024, deep), PA(trim), 0.005)
    n = max(8, int((w - 0.2) / 0.075))
    for i in range(n):                                                          # a scalloped edge of paper
        x = (w - 0.20) * ((i + 0.5) / n - 0.5)
        b.ball((x, y - 0.024, z + deep / 2 + 0.002), (0.036, 0.030, 0.003), ("paper", "#FFFFFF"), 10, 4)


def hill(b, w, h, l, side):
    """The end of the toy railway: a snowy hill with a tunnel, two firs and a house on it. The mouth looks to -x * side; axes of the bay, origin in the middle of its foot."""
    a = np.linspace(0, math.pi, 13)
    rows = []
    for t in np.linspace(0, 1, 8):
        g = 1 - 0.55 * t ** 2.2
        rows.append(np.stack([np.full(13, side * (t - 0.5) * l), h * g * np.sin(a) ** 0.8 * (1 + 0.05 * np.sin(a * 5 + t * 6)), w * (0.75 + 0.25 * g) * np.cos(a)], 1))
    b.loft(np.stack(rows), ("snow", None), closed=False, caps=False, smooth_=True)
    with b.frame((-side * l / 2, 0, 0), (0, 0, side), (0, 1, 0), (-side, 0, 0)):
        o = [(w * 0.99 * math.cos(t), h * 0.99 * max(0.0, math.sin(t)) ** 0.8) for t in a]
        b.prism(o, 0.004, GL("#8E93C4"))
        i = [(w * 0.66 * math.cos(t), h * 0.74 * math.sin(t)) for t in a]
        b.prism(i, 0.006, DARK)
        for j in range(12):
            t = math.pi * (j + 0.5) / 12
            b.ball((w * 0.74 * math.cos(t), h * 0.81 * math.sin(t), 0.006), (0.0105, 0.0105, 0.006), GL((BERRY, CREAM)[j % 2]), 8, 5)
    for x, z, k in ((0.10, 0.02, 0.10), (0.17, -0.03, 0.075)):
        for j in range(3):
            t, R = np.linspace(0, TAU, 10, endpoint=False), k * (0.42 - 0.10 * j)
            ring = np.stack([side * (x - 0.05) + R * np.cos(t), np.full(10, h * 0.80 + k * 0.38 * j), z + R * np.sin(t)], 1)
            b.put(np.r_[ring, [(side * (x - 0.05), h * 0.80 + k * (0.38 * j + 0.62), z)]], [(m, (m + 1) % 10, 10) for m in range(10)], GL("#1FA873"))


def mouse_dancer(b, q):
    """The dancer of the music box: a white mouse in a pink tutu on the tip of one foot, 0.27 m; turns round the origin."""
    white, pink = GL("#FFF6F2"), CL("#FF6FB0")
    b.tube([(0, 0, 0.0), (0.004, 0, 0.055), (0, 0, 0.115)], [0.005, 0.0085, 0.013], white, 8)
    b.tube([(0.002, 0, 0.115), (0.060, -0.012, 0.105), (0.018, -0.006, 0.070)], [0.012, 0.009, 0.005], white, 8)
    b.lathe([(0.005, 0.0), (0.0065, 0.016), (0.0045, 0.030)], GL("#E0307F"), seg=8)
    a = np.linspace(0, TAU, 49)
    b.sheet([np.stack([r_ * np.cos(a), r_ * np.sin(a), z + r_ * 0.13 * np.sin(a * 9)], 1) for r_, z in ((0.014, 0.122), (0.045, 0.128), (0.078, 0.122))], pink)
    b.sheet([np.stack([r_ * np.cos(a), r_ * np.sin(a), z + r_ * 0.13 * np.sin(a * 9 + 1.5)], 1) for r_, z in ((0.014, 0.119), (0.040, 0.119), (0.066, 0.111))], CL("#FFD3E8"))
    b.lathe([(0.016, 0.115), (0.013, 0.130), (0.018, 0.160), (0.008, 0.172)], GL("#E0307F"), seg=12)
    b.ball((0, -0.004, 0.196), (0.030, 0.030, 0.029), white, 14, 10)
    b.ball((0, -0.034, 0.190), (0.010, 0.012, 0.009), white, 8, 6), b.ball((0, -0.046, 0.191), 0.004, GL("#FF6FB0"), 6, 5)
    for s in (-1, 1):
        b.ball((s * 0.030, 0.004, 0.222), (0.021, 0.006, 0.021), white, 12, 8), b.ball((s * 0.030, -0.002, 0.222), (0.014, 0.004, 0.014), GL("#FFB3CF"), 10, 6)
        b.ball((s * 0.011, -0.031, 0.201), 0.0036, DARK, 6, 5)
        b.tube([(s * 0.014, 0, 0.158), (s * 0.050, -0.012, 0.185), (s * 0.034, -0.014, 0.240), (s * 0.006, -0.012, 0.262)], [0.006, 0.0055, 0.005, 0.004], white, 7)
    b.tube([(0, 0.014, 0.122), (0, 0.060, 0.110), (0.018, 0.090, 0.140), (0.010, 0.085, 0.175)], [0.004, 0.0035, 0.003, 0.0015], GL("#FFB3CF"), 6)
    b.ball((0, 0, 0.228), (0.008, 0.008, 0.006), BRASS, 8, 5)


def music_box(b, q):
    """Its box: eight sides, gold edges, a round mirror on top at z = 0.105."""
    b.lathe([(0.125, 0), (0.125, 0.014), (0.112, 0.018), (0.112, 0.088), (0.125, 0.092), (0.125, 0.104), (0.002, 0.105)], GL("#7746BE"), seg=8, smooth_=False)
    for z in (0.014, 0.092):
        b.lathe([(0.127, z - 0.004), (0.129, z), (0.127, z + 0.004)], BRASS, seg=8, caps=False)
    b.lathe([(0.100, 0.1052), (0.098, 0.1075), (0.002, 0.1075)], ("glaze", "#BFE0FF"), seg=32)
    for i in range(8):
        t = TAU * (i + 0.5) / 8
        with b.frame((0.1045 * math.cos(t), 0.1045 * math.sin(t), 0.053), (-math.sin(t), math.cos(t), 0), (0, 0, 1), (math.cos(t), math.sin(t), 0)):
            ornament(b, ("heart", "star")[i % 2], 0.022, GL("#FFC83A"), 0.003)


# ================================================================== the displays
def clockwork(b, q, w, shelf, r):
    """The clockmaker's window, only 0.47 m deep: cuckoo clocks on the wall, two rows of mantel clocks, every one at its own time but nearly midnight."""
    def put(fn, x, z, y, yaw=0.0, **k):
        with b.frame((x, y, z), (1, 0, 0), (0, 0, -1), (0, 1, 0)), b.at(R=rot(z=yaw)):
            fn(b, q, **k)
    near = lambda: (-8.0 + r.uniform(-14, 3), -30.0 + r.uniform(-50, 28))
    n = max(3, int(w / 0.62))
    for i in range(n):
        put(cuckoo, (w - 0.45) * ((i + 0.5) / n - 0.5), 0.205, 1.90 - 0.05 * (i % 2), c=(TEAL, CREAM, BLUE, "#52D0A2", PLUM)[i % 5], roof=(BERRY, BLUE, OCHRE, RED, TEAL)[i % 5], k=0.98, time=near())
    board(b, w, 1.17, 0.27, 0.14)
    n = max(5, int(w / 0.36))
    for i in range(n):
        put(clock, (w - 0.40) * ((i + 0.5) / n - 0.5), 0.275, 1.17, yaw=r.uniform(-9, 9), c=(OCHRE, BERRY, TEAL, CREAM, BLUE, PLUM, "#52D0A2")[i % 7], k=0.72, face=("#FFFFFF", CREAM)[i % 2])
    n = max(4, int(w / 0.48))
    for i in range(n):
        put(clock, (w - 0.46) * ((i + 0.5) / n - 0.5), 0.285, shelf, yaw=r.uniform(-12, 12), c=(BLUE, CREAM, RED, "#52D0A2", OCHRE, PLUM)[i % 6], k=(1.18, 0.95)[i % 2], face=(CREAM, "#FFFFFF")[i % 2])


def display(b, q, shop, w, d, shelf=0.655, seed=0, lit=0.4):
    """Fills a bay (axes of parts05: x right, y up, z out): shelf at y = shelf, a step at the back, a rail at y = 1.80 for things that hang. w, d: of the bay."""
    r = np.random.default_rng(seed + 11)
    W = w - 0.42
    step = 0.17

    def put(fn, x, z, y=None, yaw=0.0, **k):
        """x: -1 to 1 across the window; z: out from the wall."""
        with b.frame((x * W / 2, shelf if y is None else y, z), (1, 0, 0), (0, 0, -1), (0, 1, 0)), b.at(R=rot(z=yaw)):
            fn(b, q, **k)
    if shop == "clocks":
        return clockwork(b, q, w, shelf, r)
    F, M, R_ = d - 0.27, d - 0.42, 0.40                                 # front row, middle, on the step at the back
    up, hang = shelf + step, 1.80
    b.block((0, shelf + step / 2, 0.36), (w - 0.22, step, 0.28), WOOD, 0.012)
    b.block((0, shelf + step + 0.004, 0.36), (w - 0.20, 0.012, 0.31), CL({"fish": BLUE, "cheese": GREEN, "sweets": "#F0E6CF", "candles": PLUM, "wool": CREAM}.get(shop, RED)), 0.004)

    def rail(items, y=hang, z=0.55):
        b.bar([(-w / 2 + 0.08, y + 0.02, z), (w / 2 - 0.08, y + 0.02, z)], (0, 1, 0), (0, 0, 1), 0.016, 0.016, BRASS, 0.004)
        for x, fn, k in items:
            put(fn, x, z, y, **k)
    J = lambda a: r.uniform(-a, a)
    if shop == "bakery":                                                # the biggest window of the village, 3.6 m
        put(gingerhouse, 0.0, M - 0.02, up - 0.17, k=1.75)
        for i, x in enumerate((-0.98, -0.80, -0.62, -0.44)):
            put(loaf, x, R_ - 0.02, up, yaw=80 + J(10), k=1.05, c=("#B8722E", "#9A5A24")[i % 2])
        for x in (-0.89, -0.71, -0.53):
            put(loaf, x, R_ - 0.02, up + 0.115, yaw=80 + J(10), k=1.0)
        put(loaf, -0.71, R_ - 0.02, up + 0.23, yaw=20, k=1.0, c="#9A5A24")
        for i, x in enumerate((0.42, 0.62, 0.82, 1.0)):
            put((cakestand, pie)[i % 2], x, R_ + 0.02, up, k=(0.80, 0.92)[i % 2], **(dict(c=("#7A4426", "#FF9CC0")[i // 2]) if i % 2 == 0 else {}))
        put(pie, -0.74, F - 0.02, k=1.0), put(pie, 0.52, F, k=0.95, c="#B8722E")
        for x in (-0.44, -0.36):
            put(loaf, x, F + 0.03, yaw=J(30), k=0.62)
        put(jar, 0.80, F, c=RED), put(jar, 0.92, F - 0.05, c=GREEN), put(cane, -0.97, F, k=0.72), put(cane, -0.92, F - 0.05, k=0.62)
        rail([(x, _hanging_pretzel, dict(k=1.0 + 0.3 * (i % 2))) for i, x in enumerate((-0.88, -0.55, -0.22, 0.22, 0.55, 0.88))], y=2.28)
    elif shop == "teahouse":
        put(teapot, 0.0, M, k=1.75, c=TEAL)
        for i, c in enumerate((RED, GREEN, OCHRE, BLUE, BERRY, TEAL)):
            put(tin, -0.95 + 0.38 * i, R_, up, k=1.15, c=c)
        put(cakestand, -0.70, M - 0.03, k=1.05), put(cakestand, 0.72, M - 0.03, c="#FF9CC0", k=0.95)
        for x in (-0.42, -0.95, 0.42, 0.97):
            put(cup, x, F, yaw=J(40), k=1.35, c=(CREAM, "#F2B8A8", "#BFD8D0", CREAM)[int(abs(x) * 10) % 4])
    elif shop == "boots":
        put(boot, -0.10, M, yaw=-38, k=1.75, c="#C2303A"), put(boot, 0.16, M - 0.06, yaw=-20, k=1.75, c="#C2303A")
        for i in range(5):
            x = (-0.95, -0.62, 0.55, 0.78, 1.0)[i]
            for s in (-0.045, 0.045):
                put(boot, x + s * 1.3, R_ if i % 2 else M - 0.05, up if i % 2 else None, yaw=(-1) ** i * 24 + 90 * 0, k=0.92, c=("#5A3220", GREEN, BERRY, "#2A2634", OCHRE)[i])
        rail([(x, stocking, dict(c=c, k=0.8)) for x, c in ((-0.8, RED), (-0.5, GREEN), (0.45, BLUE), (0.8, OCHRE))])
    elif shop == "postoffice":
        put(letterbox, 0.0, M - 0.02, k=1.35)
        for i in range(9):
            x = (-0.98, -0.72, -0.86, -0.45, 0.45, 0.72, 0.98, 0.86, -0.60)[i]
            s = (r.uniform(0.22, 0.32), r.uniform(0.18, 0.24), r.uniform(0.13, 0.22))
            put(parcel, x, (R_, M, R_, F, F, M, R_, R_, R_)[i], (up, None, up + 0.18, None, None, None, up, up + 0.19, up)[i], yaw=J(22), size=s, c=("#FF8FB6", CREAM, "#FFC03A", BLUE, GREEN)[i % 5], rib=(RED, GREEN, OCHRE)[i % 3])
        for i in range(7):
            put(letter, r.uniform(-0.35, 0.35) + (0.0 if i < 5 else 0.6), F + J(0.06), shelf + 0.008 * i, yaw=J(80), seal=(RED, GREEN)[i % 2])
    elif shop == "cheese":
        put(cheese, 0.0, M, r=0.36, h=0.24)
        put(cheese, 0.0, M + 0.02, shelf + 0.24, r=0.26, h=0.17, c="#F0D89A", yaw=24), put(cheese, 0.0, M + 0.02, shelf + 0.41, r=0.17, h=0.13, c="#C8402E", cut=False), put(_mousetail, 0.0, M + 0.02, shelf + 0.54)
        put(cheese, -0.75, R_, up, r=0.17, h=0.11, c="#C8402E"), put(cheese, -0.75, R_, up + 0.11, r=0.14, h=0.09, c="#F0D89A", cut=False)
        put(cheese, 0.78, R_, up, r=0.18, h=0.12, c="#F0D89A"), put(cheese, 0.78, R_, up + 0.12, r=0.15, h=0.10, c="#D98A2A", cut=False), put(cheese, 0.78, R_, up + 0.22, r=0.10, h=0.09, c="#C8402E", cut=False)
        for x in (-0.95, -0.55, 0.62, 0.95):
            put(wedge, x, F, yaw=J(30) + 20, k=1.15, c=("#F0C05A", "#F3DFA6")[int(x * 10) % 2])
        rail([(x, _wheel_hanging, dict(c=c)) for x, c in ((-0.9, "#C8402E"), (-0.62, "#E8B04A"), (0.66, "#E8B04A"), (0.92, "#8A4A1E"))])
    elif shop == "books":
        put(crate, 0.0, M - 0.10, size=(0.62, 0.22, 0.26)), put(openbook, 0.0, M - 0.05, shelf + 0.22, k=1.15)
        for x0, n in ((-0.90, 8), (0.88, 9), (-0.58, 5), (0.60, 6)):
            z = shelf if abs(x0) < 0.7 else up
            for i in range(n):
                s = (r.uniform(0.15, 0.20), r.uniform(0.20, 0.27), r.uniform(0.035, 0.065))
                put(book, x0 + J(0.02), F - 0.03 if abs(x0) < 0.7 else R_, z, yaw=90 + J(16), size=s, c=(BERRY, GREEN, BLUE, OCHRE, RED, TEAL, PLUM)[(i + int(x0 * 7)) % 7])
                z += s[2]
    elif shop == "wool":
        put(jumper, 0.0, M - 0.05, k=1.25, c=RED)
        cs = (RED, TEAL, OCHRE, CREAM, BERRY, GREEN, BLUE, "#E48A6A", PLUM, "#D8C8A8")
        for i in range(7):
            put(yarn, -0.95 + 1.9 * i / 6, R_, up, k=0.95, c=cs[i])
        for i, x in enumerate((-0.95, -0.70, -0.45, 0.45, 0.70, 0.95)):
            put(yarn, x, F, k=1.05, c=cs[(i * 3 + 2) % 10])
        put(yarn, -0.82, F - 0.03, shelf + 0.20, k=0.95, c=OCHRE), put(yarn, 0.83, F - 0.03, shelf + 0.20, k=0.95, c=TEAL)
        rail([(x, stocking, dict(c=c, k=0.85)) for x, c in ((-0.85, GREEN), (-0.55, BERRY), (0.55, BLUE), (0.85, OCHRE))])
        for j, y in enumerate((1.17, 1.44)):                                        # a wall of wool in all colours of the rainbow
            board(b, w, y), [put(yarn, x, 0.275, y, yaw=40 * i, k=0.62, c=("#E8263E", "#FF7A3C", "#FFC03A", "#8FD45A", "#149562", "#14A2AC", "#4FB0F8", "#2F78E4", "#8654EA", "#D62A72")[(i + 5 * j) % 10])
                             for i, x in enumerate(np.linspace(-1.02, 1.02, max(8, int(w / 0.20))))]
    elif shop == "toys":
        put(horse, 0.02, 0.46, up, k=0.92)
        fns = ((drum, dict(c=RED, k=0.50)), (bear, dict(k=0.52, c="#FFF3DE")), (ball, dict(k=0.62, c=TEAL)), (blocks, dict(k=0.62)), (horse, dict(k=0.34, c="#9FD4FF")), (bear, dict(k=0.48, c="#C98A5A")), (drum, dict(c=BLUE, k=0.50)), (ball, dict(k=0.60, c=BERRY)))
        for j, y in enumerate((1.26, 1.60)):
            board(b, w, y)
            for i, x in enumerate(np.linspace(-1.0, 1.0, max(7, int(w / 0.34)))):
                fn, o = fns[(i + 3 * j) % 8]
                put(fn, x, 0.275, y, yaw=J(16), **o)
        put(bear, -0.80, M - 0.08, yaw=16, k=1.0), put(bear, 0.84, R_ + 0.02, up, yaw=-14, k=0.85, c="#D9C29A")
        put(blocks, -0.93, R_ - 0.01, up + 0.0, k=0.9) if False else put(blocks, 0.62, M - 0.02, k=0.95)
        put(drum, -0.55, R_, up, k=0.8, c=BLUE), put(ball, 0.44, M + 0.02, k=0.80)
        zt = d - 0.225                                                               # the railway runs along the front, from tunnel to tunnel; ENV_mainstreet moves the train
        for s_ in (-1, 1):
            with b.at((s_ * (w / 2 - 0.36), shelf, zt)):
                hill(b, 0.095, 0.185, 0.50, s_)
        e = w / 2 - 0.55
        for dz in (-0.031, 0.031):
            b.bar([(-e, shelf + 0.009, zt + dz), (e, shelf + 0.009, zt + dz)], (0, 0, 1), (0, 1, 0), 0.005, 0.008, BRASS, 0.001)
        for x_ in np.arange(-e, e, 0.055):
            b.block((x_, shelf + 0.003, zt), (0.020, 0.007, 0.095), PA("#7A4426"), 0.001)
        b.show = dict(train=b.world([(-(w / 2 - 0.36), shelf + 0.012, zt), (w / 2 - 0.36, shelf + 0.012, zt)]))
        rail([(-0.75, paperstar, dict(k=0.6, lit=lit)), (0.72, paperstar, dict(k=0.6, lit=lit, c="#FF7A4A"))])
    elif shop == "sweets":
        put(gingerhouse, 0.0, M - 0.04, k=1.65)
        for i, c in enumerate((RED, GREEN, OCHRE, BERRY, TEAL, "#E48A9A", RED)):
            put(jar, -0.98 + 0.327 * i, R_, up, k=1.15, c=c)
        for j, y in enumerate((1.26, 1.56)):                                        # glasses with sweets up to the ceiling
            board(b, w, y), [put(jar, x, 0.275, y, k=0.72, c=(TEAL, BERRY, "#FFC93C", "#52D0A2", "#FF7A4A", "#8654EA", "#FF8FC4", BLUE)[(i + 3 * j) % 8]) for i, x in enumerate(np.linspace(-1.02, 1.02, max(8, int(w / 0.24))))]
        put(music_box, -0.50, F - 0.02)
        b.show = dict(dancer=b.world([(-0.50 * W / 2, shelf + 0.107, F - 0.02)]))
        for x, c in ((-0.70, RED), (-0.82, OCHRE), (0.57, TEAL), (0.76, "#E4607A")):
            put(lollipop, x, F - 0.06, k=1.05, c=c)
        put(cane, -0.93, F, k=1.05), put(cane, 0.90, F, k=1.05, yaw=180)
    elif shop == "sleighs":
        put(sleigh, 0.0, M, k=1.45)
        rail([(-0.62, bells, dict(k=0.9)), (0.62, bells, dict(k=0.9))])
        put(sleigh, -0.82, R_, up, k=0.65, c=GREEN), put(sleigh, 0.84, R_, up, k=0.65, c=BLUE)
        put(parcel, 0.75, F, yaw=12), put(parcel, -0.78, F, yaw=-16, c=GREEN, rib=CREAM)
    elif shop == "candles":
        put(candlearch, 0.0, M, k=1.15, lit=lit)
        for i in range(8):
            x = -0.97 + 1.94 * i / 7
            if abs(x) > 0.3 or i % 2:
                put(candle, x, R_, up, h=0.20 + 0.10 * ((i * 5) % 3), c=(RED, CREAM, GREEN, OCHRE, BERRY)[i % 5], k=1.15, lit=lit)
        for i, x in enumerate((-0.92, -0.72, -0.52, 0.54, 0.74, 0.94)):
            put(candle, x, F, h=0.10 + 0.06 * (i % 3), c=(CREAM, RED, OCHRE)[i % 3], r=0.040, plate=False, lit=lit, k=1.1)
    elif shop == "fish":
        with b.frame((0, shelf + 0.20, M - 0.02), (1, 0, 0), (0, 0, -1), (0, 1, 0)), b.at(R=rot(x=36)):      # the slab leans towards the street
            b.block((0, 0, -0.03), (W * 1.0, 0.56, 0.04), WOOD, 0.01)
            crushed(b, q, W * 0.98, 0.54, 0.06)
            for x, y, a, k, c in ((0.0, 0.06, 10, 1.5, "#E48A5A"), (-0.72, 0.08, -10, 1.0, "#5FB6F4"), (-0.66, -0.10, -6, 1.0, "#6FE0C2"), (0.68, 0.10, 12, 1.0, "#6FE0C2"), (0.76, -0.08, 8, 1.0, "#5FB6F4")):
                with b.at((x * W / 2, y, 0.045), rot(z=a)):
                    fish(b, q, c, k)
            with b.at((0.36 * W / 2, -0.06, 0.05), rot(z=-20)):
                lobster(b, q, k=0.8)
        rail([(x, _fish_hanging, dict(k=k)) for x, k in ((-0.9, 0.8), (-0.62, 0.9), (0.66, 0.9), (0.92, 0.8))])
        put(crate, -0.72, R_, up), put(crate, 0.74, R_, up)
    elif shop == "hats":
        for x, z, h, kind, c, band, k in ((0.0, M, 0.42, "top", "#2A2634", RED, 1.7), (-0.52, M - 0.04, 0.26, "lady", BERRY, CREAM, 1.2), (0.55, M - 0.04, 0.26, "lady", TEAL, OCHRE, 1.2),
                                          (-0.90, F, 0.08, "bobble", RED, CREAM, 1.25), (0.90, F, 0.08, "bobble", BLUE, CREAM, 1.25)):
            put(stand, x, z, h=h), put(hat, x, z, shelf + h - 0.01, kind=kind, c=c, band=band, k=k, yaw=J(20))
        for x, c, kind in ((-0.92, GREEN, "top"), (-0.28, OCHRE, "bobble"), (0.30, GREEN, "bobble"), (0.92, PLUM, "top")):
            put(stand, x, R_, up, h=0.16), put(hat, x, R_, up + 0.15, kind=kind, c=c, band=CREAM if kind == "bobble" else OCHRE, k=1.0)
    elif shop == "music":
        put(violin, 0.0, M, yaw=8, k=1.65), put(drum, 0.42, M, k=1.15)
        put(horn, 0.84, M - 0.05, k=1.5, yaw=-14), put(violin, -0.86, R_, up, yaw=16, k=0.85), put(horn, -0.55, R_, up, k=0.8, yaw=20)
        for i in range(4):
            put(letter, -0.65 + 0.12 * i, F, shelf + 0.006 * i, yaw=J(30))
        rail([(-0.3, bells, dict(k=0.8)), (0.5, bells, dict(k=0.8))])
    elif shop == "pies":
        for x, k in ((0.0, 1.45), (-0.62, 1.05), (0.64, 1.05)):
            with b.frame((x * W / 2, shelf, M), (1, 0, 0), (0, 0, -1), (0, 1, 0)):
                b.block((0, 0.05, 0.06), (0.30 * k, 0.24, 0.12), WOOD, 0.01)
                with b.at((0, 0.02, 0.17), rot(x=40)):
                    pie(b, q, k)
        for i in range(6):
            put(pie, -0.95 + 0.38 * i, R_, up + 0.0, k=0.72, c=("#C98A3C", "#B8722E")[i % 2])
        for x in (-0.95, -0.36, 0.36, 0.95):
            put(loaf, x, F + 0.02, yaw=J(30), k=0.9)
        rail([(x, _hanging_pretzel, dict(k=0.8)) for x in (-0.8, -0.45, 0.45, 0.8)])
    elif shop == "lanterns":
        put(paperstar, 0.0, M, shelf + 0.58, k=1.6, lit=lit)
        b.tube([(0, 1.62, M), (0, 2.2, M)], 0.005, DARK, 5)
        rail([(x, _on_cord, dict(what=paperstar, l=l, k=k, c=c, lit=lit)) for x, l, k, c in ((-0.88, 0.25, 0.75, "#FF7A4A"), (-0.55, 0.42, 0.62, "#FFD08A"), (0.56, 0.36, 0.66, "#FFC24A"), (0.88, 0.22, 0.75, "#FFB45A"))])
        for i, x in enumerate((-0.92, -0.66, -0.40, 0.40, 0.66, 0.92)):
            put(_table_lantern, x, F if i % 2 else R_, None if i % 2 else up, c=(RED, GREEN, OCHRE)[i % 3], lit=lit, k=1.0)
    elif shop == "skates":
        rail([(x, skates, dict(c=c, k=k)) for x, c, k in ((0.0, RED, 1.35), (-0.62, "#7A4426", 1.0), (0.62, CREAM, 1.0), (-0.95, GREEN, 0.8), (0.95, BLUE, 0.8))])
        put(sleigh, -0.60, R_, up, k=0.7), put(jumper, 0.70, R_, up, k=0.75, c=BLUE), put(hat, 0.35, F, kind="bobble", c=RED, band=CREAM, k=1.2), put(hat, -0.35, F, kind="bobble", c=TEAL, band=CREAM, k=1.2)
        put(yarn, -0.85, F, k=0.8, c=OCHRE), put(yarn, 0.92, F, k=0.8, c=GREEN)
    elif shop == "wreaths":
        put(wreath, 0.0, M, shelf + 0.60, R=0.36)
        b.tube([(0, 1.6, M), (0, 2.2, M)], 0.005, CL(RED), 5)
        rail([(x, _on_cord, dict(what=wreath, l=0.32, R=0.17, bow=c)) for x, c in ((-0.72, OCHRE), (0.72, OCHRE))])
        put(minitree, -0.90, M, k=0.95), put(minitree, 0.90, M, k=0.95)
        for x in (-0.55, 0.55):
            put(candle, x, F, h=0.22, c=RED, k=1.2, lit=lit)
    else:                                                                       # the inn
        put(keg, 0.0, M - 0.10, k=1.7)
        for i in range(7):
            put(mug, -0.98 + 0.327 * i, R_ - 0.02, up, k=1.25, c=(OCHRE, CREAM, TEAL)[i % 3])
        for x, c in ((-0.86, BERRY), (-0.62, CREAM), (0.60, GREEN), (0.84, OCHRE)):
            put(mug, x, F, k=1.95, c=c, yaw=J(60))
        put(pretzel, -0.36, F, k=1.0), put(pretzel, 0.38, F, k=1.0)


def _wheel_hanging(b, q, c):
    b.tube([(0, 0, 0), (0, 0, -0.13)], 0.005, CL(CREAM), 5)
    b.lathe([(0.002, -0.38), (0.055, -0.365), (0.085, -0.31), (0.080, -0.25), (0.045, -0.20), (0.028, -0.175), (0.045, -0.155), (0.036, -0.125), (0.004, -0.115)], ("wax", c), seg=14)


def _mousetail(b, q):
    """Joke: a cheese that has a tail and two ears. The cheesemaker has never found out why it gets smaller."""
    for s in (-1, 1):
        b.ball((s * 0.055, 0.02, 0.012), (0.026, 0.010, 0.028), ("knit", "#9A9CA6"), 10, 7)
    b.ball((0, 0.02, -0.004), (0.060, 0.045, 0.026), ("knit", "#9A9CA6"), 12, 8)
    for s in (-1, 1):
        b.ball((s * 0.022, -0.020, 0.012), 0.006, DARK, 7, 5)


def _fish_hanging(b, q, k):
    b.tube([(0, 0, 0), (0, 0, -0.08)], 0.004, IRON, 5)
    with b.at((0, 0, -0.08 - 0.24 * k), rot(y=90)), b.at((0, 0, -0.045 * k)):
        fish(b, q, "#8FA8B8", k)


def _hanging_pretzel(b, q, k):
    b.tube([(0, 0, 0), (0, 0, -0.08)], 0.004, CL(CREAM), 5)
    with b.at((0, 0, -0.08 - 0.30 * k)):
        pretzel(b, q, k=k)


def _on_cord(b, q, what, l, **k):
    b.tube([(0, 0, 0), (0, 0, -l)], 0.004, DARK, 5)
    with b.at((0, 0, -l - (0.2 if what is wreath else 0.0))):
        what(b, q, **k)


def _table_lantern(b, q, c, lit, k=1.0):
    with b.at(scale=k):
        b.lathe([(0.075, 0), (0.08, 0.015), (0.06, 0.03)], ("metal", c), seg=6, smooth_=False)
        b.lathe([(0.055, 0.03), (0.062, 0.18)], ("lantern", "#FFB45A", 0.7), seg=6, smooth_=False, lit=lit)
        b.lathe([(0.082, 0.175), (0.07, 0.20), (0.025, 0.245), (0.012, 0.25)], ("metal", c), seg=6, smooth_=False)
        for i in range(6):
            t = math.pi * i / 3
            b.bar([(0.058 * math.cos(t), 0.058 * math.sin(t), 0.02), (0.066 * math.cos(t), 0.066 * math.sin(t), 0.185)], (-math.sin(t), math.cos(t), 0), (math.cos(t), math.sin(t), 0), 0.010, 0.010, ("metal", c), 0.002)
        b.tube([(-0.02, 0, 0.245), (-0.03, 0, 0.29), (0.03, 0, 0.29), (0.02, 0, 0.245)], 0.004, IRON, 5)
