"""Parts for yards and paths (placed by yards05.py, see paths.json), registered with parts05.make(). On the ground: Z up, front to -Y; fences run along x, 1.5 m a piece."""
import math

import numpy as np

import goods05
from kit05 import A, Wobble, rot, smooth
from parts05 import BRASS, IRON, PAINT, SNOW, STONE, WOOD, arched, drift, part

GREEN2 = ("green", "#2A5E44")


def pillow(b, q, w, d, h, c, seed=1, R=None):
    """Snow on a flat top: w along x, d along y, h thick; c: middle of its underside."""
    wb = Wobble(seed)
    n, m = (7, 11, 17)[q], (5, 7, 9)[q]
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing="ij")
    k = np.sqrt(np.clip((1 - np.abs(u) ** 5) * (1 - np.abs(v) ** 4), 0, 1))
    P = np.stack([u * w / 2 * (1 + 0.04 * wb(v * 2, 0 * v, 0 * v)), v * d / 2, h * k * (0.85 + 0.35 * wb(u * w * 1.6, v, 0 * u)) - (0.012 if c[2] > 0.02 or R is not None else 0.16) * (1 - k) ** 2], 2)      # on the ground its edge dives under, also where the ground falls away
    with b.at(c, R):
        b.sheet(P, SNOW)


@part
def picket(b, q):
    r, w = np.random.default_rng(3), Wobble(3)
    for x, k in ((-0.75, 1.0), (0.75, 0.93)):
        b.block((x, 0, 0.32), (0.10 * k, 0.10 * k, 1.24), PAINT, 0.012)
        b.lathe([(0.075 * k, 0.94), (0.082 * k, 0.975), (0.050 * k, 1.03), (0.003, 1.055)], SNOW, (x, 0, 0), 9)
    for z in (0.28, 0.66):
        b.bar([(-0.75, 0.03, z), (0, 0.032, z - 0.012), (0.75, 0.03, z)], (0, 0, 1), (0, 1, 0), 0.075, 0.035, PAINT, 0.008)
    for i in range(7):
        x, h, a = -0.75 + 1.5 * (i + 1) / 8, 0.86 + 0.05 * w(i * 1.3, 0, 0), r.uniform(-2.5, 2.5)
        with b.at((x, -0.005, 0), rot(y=a)):
            b.bar([(0, 0, -0.25), (0, 0, h - 0.07), (0, 0, h)], (1, 0, 0), (0, 1, 0), [0.085, 0.085, 0.022], 0.024, PAINT, 0.006)
            if i % 2 or q:
                b.ball((0, 0, h - 0.012), (0.030, 0.022, 0.026), SNOW, 7, 5)
    pillow(b, q, 1.42, 0.075, 0.05, (0, 0.035, 0.695), 5)
    pillow(b, q, 1.55, 0.55, 0.12, (0, 0.0, -0.02), 6)


@part
def rail(b, q):
    w = Wobble(8)
    for x, k in ((-0.75, 1.0), (0.75, 0.92)):
        b.lathe([(0.066 * k, -0.35), (0.062 * k, 0.60), (0.058 * k, 0.88), (0.03 * k, 0.895)], ("bark", None), (x, 0, 0), 9)
        b.lathe([(0.075 * k, 0.86), (0.080 * k, 0.90), (0.045 * k, 0.955), (0.003, 0.97)], SNOW, (x, 0, 0), 9)
    for z, o in ((0.33, 0.02), (0.68, -0.02)):
        x = np.linspace(-0.82, 0.82, 6)
        P = np.stack([x, 0 * x + o * 2, z + 0.025 * w(x * 2, 0 * x + z, 0 * x)], 1)
        b.tube(P, 0.042, ("bark", None), 7 + q)
        b.tube(P + (0, 0, 0.040), 0.030 + 0.010 * w(x * 5, 0 * x, 0 * x + z), SNOW, 7)
    pillow(b, q, 1.55, 0.5, 0.10, (0, 0, -0.02), 9)


@part
def wallet(b, q):
    """A low wall of field stones."""
    r = np.random.default_rng(12)
    z = -0.18
    for k, (h, n) in enumerate(((0.26, 4), (0.22, 5), (0.20, 4))):
        x, ws = -0.75, r.uniform(0.7, 1.3, n)
        ws = ws / ws.sum() * 1.5
        for w_ in ws:
            b.block((x + w_ / 2, r.uniform(-0.02, 0.02), z + h / 2), (w_ - 0.012, 0.36 - 0.03 * k, h - 0.008), STONE, 0.055, R=rot(r.uniform(-3, 3), r.uniform(-3, 3), r.uniform(-4, 4)))
            x += w_
        z += h
    pillow(b, q, 1.56, 0.44, 0.19, (0, 0, z - 0.03), 13)
    pillow(b, q, 1.55, 0.95, 0.14, (0, 0, -0.02), 14)


def leafy(b, q, P0, N0, seed, l=0.15, n=10):
    """Twigs of needles on the points P0, along the normals N0."""
    r = np.random.default_rng(seed)
    for p, d in zip(P0, N0):
        goods05.sprig(b, q, p, A(d) + r.normal(size=3) * 0.35, l * r.uniform(0.7, 1.2), n, ("#2A5E44", "#356B45", "#234F3C")[int(r.integers(0, 3))], r, 0.007)


@part
def hedge(b, q):
    """Two clipped shrubs, not quite the same, with a gap between them. The snow has slid down over their shoulders and lies high at their feet."""
    r = np.random.default_rng(17)
    for k, (x0, x1, high) in enumerate(((-0.82, -0.05, 0.80), (0.07, 0.80, 0.66))):
        w, cx, hx = Wobble(17 + k), (x0 + x1) / 2, (x1 - x0) / 2
        x = np.linspace(-1, 1, 7)
        prof = [(-0.22, 0.0), (-0.26, 0.40), (-0.22, 0.80), (-0.10, 1.0), (0.10, 1.0), (0.22, 0.80), (0.26, 0.40), (0.22, 0.0)]
        taper = np.sqrt(1 - 0.75 * np.abs(x) ** 4)
        P = A([[(cx + u * hx, y * t * (1 + 0.14 * w(u * 3, y * 5, z * 4)), z * high * (0.70 + 0.30 * t) * (1 + 0.06 * w(u * 2, y, 0)) - 0.05) for y, z in prof] for u, t in zip(x, taper)])
        b.loft(P, ("green", "#1F4A38"), smooth_=True)
        n = (0, 55, 110)[q]
        if n:
            s, u, v = r.choice([-1, 1], n), r.uniform(-0.95, 0.95, n), r.uniform(0.05, 0.70, n)
            leafy(b, q, np.stack([cx + u * hx, s * 0.24 * np.sqrt(1 - 0.75 * u ** 4), v * high], 1), np.stack([r.normal(size=n) * 0.4 + u * 0.5, s, r.normal(size=n) * 0.5 + 0.2], 1), 18 + k, 0.16, 9)
        # the cap: thick on top, hanging down in lobes on both sides
        m, c = (9, 13, 19)[q], (9, 11, 15)[q]
        U, V = np.meshgrid(np.linspace(-1, 1, m), np.linspace(-1, 1, c), indexing="ij")
        lobe = 0.46 + 0.42 * w(U * 2.6 + 3, np.sign(V) * 2, 0 * U)
        side = np.abs(V)
        y = np.sign(V) * np.where(side < 0.5, side * 0.42, 0.21 + 0.105 * smooth(0.5, 0.75, side)) * (1 - 0.30 * np.abs(U) ** 4)
        z = high * (1.10 + 0.13 * w(U * 1.8, V, 0 * U + 5)) - 0.03 - 0.16 * np.abs(U) ** 5 - np.where(side > 0.4, (np.maximum(side - 0.4, 0) / 0.6) ** 1.3, 0) * high * np.clip(lobe, 0.16, 0.95)
        y, z = np.where(side > 0.97, y * 0.72, y), np.where(np.abs(U) > 0.97, z - 0.12, z)
        b.sheet(np.stack([cx + U * hx * 1.10, y, z], 2), SNOW)
    pillow(b, q, 1.75, 1.25, 0.21, (0, 0, -0.02), 20)


@part
def bush(b, q):
    w, r = Wobble(23), np.random.default_rng(23)
    lump = lambda a, z: 1 + 0.16 * w(np.cos(a) * 2, np.sin(a) * 2, np.full(np.shape(a), z * 3))
    b.lathe([(0.26, -0.05), (0.42, 0.20), (0.42, 0.45), (0.28, 0.66), (0.02, 0.74)], ("green", "#17382B"), seg=14, wob=lump)
    n = (0, 90, 180)[q]
    if n:
        a, z = r.uniform(0, 6.283, n), r.uniform(0.02, 0.60, n)
        R = 0.42 * np.sqrt(np.clip(1 - ((z - 0.30) / 0.55) ** 2, 0.1, 1))
        leafy(b, q, np.stack([R * np.cos(a), R * np.sin(a), z], 1), np.stack([np.cos(a), np.sin(a), (z - 0.2) * 1.5], 1), 24, 0.17, 9)
    b.lathe([(0.39, 0.46), (0.47, 0.44), (0.47, 0.54), (0.38, 0.72), (0.20, 0.86), (0.01, 0.90)], SNOW, seg=16 + 6 * q, wob=lump)
    b.lathe([(0.74, -0.05), (0.52, 0.06), (0.36, 0.09)], SNOW, seg=16, wob=lump, caps=False)


def log(b, p, d, l, r, seg=9, bark=True):
    """A round log with light ends, middle at p along d."""
    d = A(d) / np.linalg.norm(d)
    a, c = A(p) - d * l / 2, A(p) + d * l / 2
    b.tube([a, c], r, ("bark", None) if bark else WOOD, seg)
    s = np.cross(d, (0.2, 0.1, 1.0)); s /= np.linalg.norm(s)
    t = np.cross(d, s)
    for e, k in ((a, -1), (c, 1)):
        o = [e + k * d * 0.003 + r * 0.90 * (s * math.cos(u) + t * math.sin(u)) for u in np.linspace(0, 6.283, seg, endpoint=False)]
        b.put(o, [tuple(range(seg))], ("wood", "#C89A62"), up=tuple(k * d))


@part
def woodpile(b, q):
    """Split logs under a little roof: 1.75 m wide, 1.45 m high, the wall of the house stands behind it."""
    r = np.random.default_rng(31)
    z, k = 0.06, 0
    while z < 0.98:
        x = -0.72 + (0.06 if k % 2 else 0)
        while x < 0.72:
            R = r.uniform(0.055, 0.085)
            log(b, (x + R, r.uniform(-0.03, 0.03), z + R * 0.6), (r.normal() * 0.04, 1, r.normal() * 0.03), 0.46, R, 7 + 2 * q)
            x += 2.02 * R
        z += 0.128
        k += 1
    for x in (-0.82, 0.82):
        for y, h in ((-0.22, 1.18), (0.24, 1.42)):
            b.bar([(x, y, -0.3), (x, y, h)], (1, 0, 0), (0, 1, 0), 0.075, 0.075, WOOD, 0.01)
    n = A((0, -0.45, 0.89))
    for i in range(6):
        u = -0.80 + 0.32 * i
        b.bar([(u, -0.42, 1.13), (u, 0.34, 1.50)], (1, 0, 0), n, 0.30, 0.025, WOOD, 0.005)
    pillow(b, q, 2.02, 0.92, 0.22, (0, -0.045, 1.33), 33, rot(x=26))
    pillow(b, q, 2.3, 1.1, 0.16, (0, -0.05, -0.02), 34)


@part
def logs(b, q):
    """Chopping block with the axe in it, a few logs round it."""
    log(b, (0, 0, 0.17), (0, 0.02, 1), 0.44, 0.19, 14)
    with b.at((0.03, -0.02, 0.40), rot(x=0, y=38, z=30)):
        b.tube([(0, 0, 0.0), (0.02, 0, 0.30), (0.0, 0, 0.60)], [0.016, 0.014, 0.018], WOOD, 7)
        b.prism([(-0.02, -0.045), (0.12, -0.075), (0.12, 0.065), (-0.02, 0.040)], 0.03, ("metal", "#8E97A8"))
    r = np.random.default_rng(36)
    for i in range(5):
        a = 1.1 + i * 1.05
        log(b, (0.42 * math.cos(a), 0.42 * math.sin(a), 0.055), (math.sin(a) + r.normal() * 0.4, -math.cos(a), 0), 0.36, 0.065, 8)
    pillow(b, q, 1.15, 1.1, 0.07, (0, 0, -0.02), 37)


def sledge_(b, q, c, l=0.95):
    """A wooden sledge, 0.95 m long, nose to -Y."""
    for s in (-1, 1):
        x = s * 0.17
        b.bar([(x, l / 2, 0.03), (x, -l * 0.30, 0.03), (x, -l * 0.46, 0.08), (x, -l * 0.52, 0.18), (x, -l * 0.46, 0.25)], (1, 0, 0), (0, -0.3, 1), 0.028, 0.030, WOOD, 0.006)
        for y in (l * 0.36, -l * 0.18):
            b.bar([(x, y, 0.03), (x * 0.94, y, 0.22)], (1, 0, 0), (0, 1, 0), 0.026, 0.045, WOOD, 0.005)
    for y in (l * 0.36, -l * 0.18):
        b.bar([(-0.19, y, 0.215), (0.19, y, 0.215)], (0, 1, 0), (0, 0, 1), 0.05, 0.024, WOOD, 0.005)
    for i in range(4):
        b.bar([((i - 1.5) * 0.098, l * 0.46, 0.240), ((i - 1.5) * 0.098, -l * 0.34, 0.240)], (1, 0, 0), (0, 0, 1), 0.082, 0.020, ("paint", c), 0.006)
    b.bar([(-0.18, -l * 0.46, 0.25), (0.18, -l * 0.46, 0.25)], (0, 1, 0), (0, 0, 1), 0.035, 0.03, WOOD, 0.006)


@part
def sledge(b, q):
    sledge_(b, q, "@")
    b.tube([(-0.15, -0.44, 0.25), (-0.10, -0.62, 0.10), (0.05, -0.80, 0.015), (0.20, -0.70, 0.012), (0.12, -0.55, 0.05), (0.15, -0.44, 0.25)], 0.007, ("cloth", "#C8A468"), 5)
    pillow(b, q, 0.36, 0.66, 0.07, (0, 0.06, 0.248), 41)


@part
def sledge_up(b, q):
    """The same leaning against the wall behind it, runners to the front."""
    with b.at((0, 0.18, 0.46), rot(x=78)):
        with b.at((0, 0, -0.10)):
            sledge_(b, q, "@")
    pillow(b, q, 0.9, 0.8, 0.10, (0, 0, -0.02), 42)


@part
def bigsledge(b, q):
    """Somebody is bringing the tree home: a long sledge with a fir tied on it."""
    with b.at(scale=1.7):
        sledge_(b, q, "#A6302E", 1.05)
    r = np.random.default_rng(44)
    b.tube([(0, 1.35, 0.56), (0, -1.15, 0.60)], [0.045, 0.012], ("bark", None), 8)
    n = (90, 260, 420)[q]
    for i in range(n):
        t, a = (i + 0.5) / n, i * 2.4
        R = 0.42 * (1 - t) ** 0.8 + 0.05
        y = 0.95 - 2.05 * t
        d = A((math.cos(a), -1.5, math.sin(a) * (0.55 if math.sin(a) < 0 else 0.9)))
        goods05.sprig(b, q, (0, y, 0.575 + 0.02 * t), d, R * r.uniform(1.3, 1.8), 18, ("#2A5E44", "#356B45", "#234F3C")[i % 3], r, 0.010)
    for y in (0.35, -0.35):
        b.tube([(0.30 * math.cos(t), y, 0.57 + 0.24 * math.sin(t)) for t in np.linspace(0, 6.283, 13)[:-1]], 0.010, ("cloth", "#C8A468"), 5, closed=True)
    for i in range(22):                                                                    # snow caught between the twigs
        t = (i + 0.5) / 22
        a = 0.9 * math.sin(i * 2.4)
        R = 0.40 * (1 - t) ** 0.8 + 0.05
        b.ball((R * math.sin(a), 0.92 - 1.95 * t, 0.585 + 0.90 * R * math.cos(a)), (0.10 * (1.2 - t), 0.13 * (1.2 - t), 0.045), SNOW, 9, 6)


@part
def pottree(b, q):
    goods05.minitree(b, q, 1.45, True)
    pillow(b, q, 0.42, 0.42, 0.05, (0, 0, -0.01), 47)


@part
def firlet(b, q):
    """A young fir under its load of snow, 1.4 m."""
    r, w = np.random.default_rng(51), Wobble(51)
    b.tube([(0, 0, -0.2), (0.02, 0, 0.7), (0, 0, 1.38)], [0.045, 0.03, 0.006], ("bark", None), 7)
    n = (50, 130, 240)[q]
    for i in range(n):
        t, a = (i + 0.5) / n, i * 2.4
        R = 0.50 * (1 - t) ** 0.9 + 0.03
        goods05.sprig(b, q, (0, 0, 0.12 + 1.20 * t), (math.cos(a), math.sin(a), -0.35 + 0.2 * t), R * r.uniform(0.85, 1.15), 16, ("#2A5E44", "#356B45", "#234F3C")[i % 3], r, 0.011)
    for i in range(16):
        t, a = (i + 0.6) / 16, i * 2.4 + 0.7
        R = 0.40 * (1 - t) + 0.02
        b.ball((R * 0.72 * math.cos(a), R * 0.72 * math.sin(a), 0.21 + 1.15 * t), (0.05 + 0.11 * (1 - t), 0.05 + 0.10 * (1 - t), 0.045 + 0.02 * w(i, 0, 0)), SNOW, 9, 6)


@part
def bucket(b, q):
    b.lathe([(0.10, 0.0), (0.135, 0.24), (0.145, 0.245), (0.13, 0.24), (0.12, 0.20)], ("metal", "#9AA6B8"), seg=16)
    b.lathe([(0.125, 0.20), (0.10, 0.27), (0.02, 0.31)], SNOW, seg=14)
    b.tube([(0.135 * math.cos(t), 0, 0.24 + 0.13 * math.sin(t)) for t in np.linspace(0, math.pi, 11)], 0.005, IRON, 5)
    pillow(b, q, 0.5, 0.5, 0.05, (0, 0, -0.01), 52)


@part
def milk(b, q):
    """Two milk churns."""
    for x, y, k in ((-0.11, 0, 1.0), (0.14, 0.05, 0.82)):
        with b.at((x, y, 0), scale=k):
            b.lathe([(0.115, 0), (0.12, 0.01), (0.12, 0.33), (0.075, 0.42), (0.070, 0.47), (0.095, 0.48), (0.095, 0.505), (0.03, 0.52)], ("metal", "#A9B4C6"), seg=18)
            b.lathe([(0.10, 0.50), (0.09, 0.55), (0.03, 0.585), (0.002, 0.59)], SNOW, seg=14)
            for s in (-1, 1):
                b.tube([(s * 0.11, 0, 0.30), (s * 0.155, 0, 0.35), (s * 0.12, 0, 0.40), (s * 0.075, 0, 0.42)], 0.008, ("metal", "#A9B4C6"), 6)
    pillow(b, q, 0.62, 0.5, 0.05, (0, 0, -0.01), 53)


@part
def shovel_stand(b, q):
    """Snow shovel and broom leaning on the wall behind."""
    with b.at((-0.12, -0.02, 0), rot(x=-14, y=4)):
        b.tube([(0, 0, 0.30), (0, 0, 1.25)], 0.014, WOOD, 7)
        b.block((0, -0.015, 0.17), (0.30, 0.022, 0.32), ("metal", "#8E97A8"), 0.008)
        b.bar([(-0.07, 0, 1.26), (0.07, 0, 1.26)], (0, 1, 0), (0, 0, 1), 0.03, 0.03, WOOD, 0.008)
    with b.at((0.16, 0.0, 0), rot(x=-12, y=-5)):
        b.tube([(0, 0, 0.30), (0, 0, 1.35)], 0.013, WOOD, 7)
        b.lathe([(0.115, 0.0), (0.10, 0.10), (0.045, 0.32), (0.02, 0.36)], ("wood", "#C8A25A"), seg=12, squash=0.5)
    pillow(b, q, 0.7, 0.5, 0.08, (0, -0.02, -0.01), 54)


@part
def canes(b, q):
    """The bean poles of last summer."""
    r = np.random.default_rng(55)
    for i in range(6):
        a = 6.283 * i / 6
        b.tube([(0.46 * math.cos(a), 0.46 * math.sin(a), -0.1), (0.05 * math.cos(a + 2.6), 0.05 * math.sin(a + 2.6), 1.62 + r.uniform(0, 0.2))], 0.014, ("bark", None), 6)
    b.ball((0, 0, 1.45), (0.10, 0.10, 0.075), SNOW, 10, 7)
    pillow(b, q, 1.4, 1.4, 0.16, (0, 0, -0.03), 56)


@part
def birdhouse(b, q):
    """A bird table on a pole, 1.7 m, with guests."""
    b.tube([(0, 0, -0.3), (0.01, 0, 0.7), (0, 0, 1.30)], 0.032, ("bark", None), 8)
    b.block((0, 0, 1.31), (0.42, 0.34, 0.03), WOOD, 0.006)
    for x in (-0.16, 0.16):
        for y in (-0.12, 0.12):
            b.bar([(x, y, 1.32), (x, y, 1.56)], (1, 0, 0), (0, 1, 0), 0.022, 0.022, WOOD, 0.004)
    for s in (-1, 1):
        b.bar([(0, 0, 1.71), (s * 0.27, 0, 1.54)], (0, 1, 0), (s * 0.53, 0, 0.85), 0.42, 0.018, PAINT, 0.004)
    b.tube([(0, -0.19, 1.745), (0, 0.0, 1.76), (0, 0.19, 1.745)], 0.06, SNOW, 9)
    for s in (-1, 1):
        pillow(b, q, 0.30, 0.42, 0.07, (s * 0.135, 0, 1.625), 58 + s, rot(y=s * 32))
    for x, y, z, c in ((-0.06, -0.10, 1.36, "#C2543A"), (0.09, -0.13, 1.355, "#5F7FA8")):
        b.ball((x, y, z + 0.035), (0.034, 0.046, 0.036), ("knit", c), 10, 7)
        b.ball((x, y - 0.026, z + 0.078), 0.026, ("knit", "#3A3A46"), 9, 7)
        b.lathe([(0.007, 0), (0.001, 0.018)], ("glaze", "#E0A030"), (x, y - 0.052, z + 0.078), 5) if q else None


@part
def fencelight(b, q):
    """A stable lantern on a short stake, 1.15 m, for fences and hedges."""
    b.tube([(0, 0, -0.35), (0.015, 0.01, 0.35), (0, 0, 0.80)], (0.042, 0.038, 0.034), ("bark", None), 7)
    b.lathe([(0.10, 0.79), (0.10, 0.83)], IRON, seg=8, smooth_=False)
    b.lathe([(0.072, 0.83), (0.086, 0.93), (0.070, 1.04)], ("pathlight", "@"), seg=8, smooth_=False)
    for i in range(4):
        t = math.pi * (i / 2 + 0.25)
        b.bar([(0.088 * math.cos(t), 0.088 * math.sin(t), 0.83), (0.088 * math.cos(t), 0.088 * math.sin(t), 1.05)], (-math.sin(t), math.cos(t), 0), (math.cos(t), math.sin(t), 0), 0.012, 0.012, IRON, 0.002)
    b.lathe([(0.105, 1.04), (0.095, 1.07), (0.03, 1.12)], IRON, seg=8, smooth_=False)
    b.lathe([(0.115, 1.055), (0.11, 1.09), (0.05, 1.145), (0.003, 1.155)], SNOW, seg=9)
    b.lathe([(0.26, -0.04), (0.16, 0.045), (0.05, 0.08)], SNOW, seg=11, caps=False)


@part
def candlebag(b, q):
    """A paper bag with a candle in it, 0.36 m high, standing in the snow."""
    sq = lambda r, z, cut=0.0: [(r * math.cos(t) * k, r * math.sin(t) * k, z + (cut * (-1) ** i)) for i, (t, k) in enumerate((math.pi * j / 8, 1.0 / max(abs(math.cos(math.pi * j / 8)), abs(math.sin(math.pi * j / 8))) ** 0.75) for j in range(16))]
    b.loft([sq(0.095, -0.03), sq(0.105, 0.14), sq(0.112, 0.33, 0.014)], ("paperglow", "@"), caps=False)
    b.loft([sq(0.108, 0.325, 0.014), sq(0.100, 0.14)], ("paper", "#C98A4A"), caps=False)
    red = ("paint", "#C8264E")
    b.loft([sq(0.1135, 0.275), sq(0.1165, 0.328, 0.014)], red, caps=False)                  # a red hem, and a star pasted on every side: a lantern, not a box
    for i in range(4):
        with b.at(R=rot(z=90 * i)):
            with b.frame((0, -0.1115, 0.165), (1, 0, 0), (0, 0.02, 1), (0, -1, 0.02)):
                b.fan([(0.062 * k * math.sin(math.pi * j / 5), 0.062 * k * math.cos(math.pi * j / 5)) for j, k in enumerate([1, 0.45] * 5)][::-1], 0.0, red)
    b.lathe([(0.30, -0.05), (0.19, 0.035), (0.09, 0.055)], SNOW, seg=12, caps=False)


@part
def postlantern(b, q):
    """A bent post with a lantern on its arm: 1.75 m, the arm reaches to -Y over the path."""
    w = Wobble(61)
    z = np.linspace(-0.35, 1.72, 8)
    b.tube(np.stack([0.03 * w(z, 0 * z, 0 * z), 0.03 * w(0 * z, z, 0 * z), z], 1), np.linspace(0.055, 0.042, 8), ("bark", None), 8)
    b.lathe([(0.062, 1.68), (0.068, 1.72), (0.04, 1.775), (0.003, 1.79)], SNOW, seg=9)
    b.bar([(0, 0.10, 1.55), (0, -0.20, 1.60), (0, -0.40, 1.585)], (1, 0, 0), (0, 0, 1), 0.04, 0.045, WOOD, 0.008)
    b.tube([(0, 0, 1.25), (0, -0.14, 1.50), (0, -0.20, 1.585)], 0.016, ("bark", None), 6)
    b.tube([(0, -0.10, 1.625), (0, -0.36, 1.625)], 0.028, SNOW, 7)
    with b.at((0, -0.36, 1.57)):
        for s in (-1, 1):
            b.tube([(0, 0, 0), (s * 0.045, 0, -0.05), (s * 0.05, 0, -0.09)], 0.005, IRON, 5)
        b.lathe([(0.115, -0.155), (0.10, -0.13), (0.03, -0.085)], IRON, seg=6, smooth_=False)
        b.lathe([(0.066, -0.345), (0.085, -0.155)], ("pathlight", "@"), seg=6, smooth_=False)
        b.lathe([(0.080, -0.37), (0.080, -0.345)], IRON, seg=6, smooth_=False)
        for i in range(6):
            t = math.pi * i / 3
            b.bar([(0.070 * math.cos(t), 0.070 * math.sin(t), -0.35), (0.089 * math.cos(t), 0.089 * math.sin(t), -0.15)], (-math.sin(t), math.cos(t), 0), (math.cos(t), math.sin(t), 0), 0.012, 0.012, IRON, 0.002)
        b.lathe([(0.12, -0.145), (0.115, -0.11), (0.05, -0.065), (0.003, -0.055)], SNOW, seg=8)
    b.lathe([(0.32, -0.04), (0.20, 0.05), (0.06, 0.09)], SNOW, seg=12, caps=False)


@part
def well(b, q):
    """Draw well with a shingled roof, 2.3 m high."""
    r = np.random.default_rng(71)
    for k in range(3):
        for i in range(11):
            a = 6.283 * (i + 0.5 * (k % 2)) / 11
            with b.at((0.56 * math.cos(a), 0.56 * math.sin(a), 0.10 + 0.24 * k), rot(z=math.degrees(a) + 90 + r.uniform(-3, 3))):
                b.block((0, 0, 0), (0.335, 0.24, 0.235), STONE, 0.045)
    b.lathe([(0.44, 0.60), (0.43, 0.30), (0.002, 0.28)], ("dark", None), seg=16, caps=False)
    t = np.linspace(0, 6.283, 25)
    b.tube(np.stack([0.58 * np.cos(t), 0.58 * np.sin(t), 0.74 + 0.02 * np.sin(t * 3)], 1)[:-1], 0.105, SNOW, 9, closed=True)
    for s in (-1, 1):
        b.bar([(s * 0.66, 0, -0.2), (s * 0.62, 0, 2.22)], (1, 0, 0), (0, 1, 0), 0.11, 0.11, WOOD, 0.015)
        for t in (-1, 1):                                                                       # rafters and struts: the roof lies on something
            b.bar([(s * 0.62, 0, 2.20), (s * 0.62, t * 0.56, 1.70)], (1, 0, 0), (0, 0.66 * t, 0.75), 0.08, 0.07, WOOD, 0.012)
            b.bar([(s * 0.63, t * 0.03, 1.52), (s * 0.62, t * 0.40, 1.83)], (1, 0, 0), (0, -0.64 * t, 0.77), 0.06, 0.05, WOOD, 0.010)
    b.tube([(-0.70, 0, 1.42), (0.86, 0, 1.42)], 0.055, WOOD, 9)
    b.tube([(0.86, 0, 1.42), (0.86, 0.16, 1.32), (1.0, 0.16, 1.32)], 0.014, IRON, 6)
    b.tube([(0.05, 0.05, 1.42), (0.05, 0.05, 1.02)], 0.010, ("cloth", "#C8A468"), 5)
    with b.at((0.05, 0.05, 0.76)):
        b.lathe([(0.10, 0), (0.125, 0.22), (0.13, 0.22)], WOOD, seg=12)
        b.tube([(0.125 * math.cos(u), 0, 0.22 + 0.10 * math.sin(u)) for u in np.linspace(0, math.pi, 9)], 0.006, IRON, 5)
    for s in (-1, 1):
        d, n = A((0, s * 0.70, -0.62)), A((0, s * 0.66, 0.75))
        for k in range(4):
            for i in range(7):
                u = -0.78 + 0.26 * i + (0.13 if k % 2 else 0)
                p = A((u, 0, 2.28)) + d / np.linalg.norm(d) * (0.17 + 0.21 * k) + n * (0.004 * (3 - k))
                b.bar([p - d * 0.13, p + d * 0.15], (1, 0, 0), n, 0.245, 0.022, ("wood", ("#74402F", "#8A4A3A", "#6A3A2C")[(i + k) % 3]), 0.005)
        pillow(b, q, 1.95, 0.80, 0.20, (0, s * 0.36, 2.02), 72 + s, rot(x=-s * 41))
    b.tube([(-0.95, 0, 2.36), (0, 0, 2.34), (0.95, 0, 2.37)], 0.10, SNOW, 9)
    b.lathe([(1.05, -0.06), (0.80, 0.10), (0.62, 0.16)], SNOW, seg=20, caps=False)


@part
def laundry(b, q):
    """Joke: washing that froze stiff on the line while somebody took a nap. The long johns have a hole for the tail. 3 m along x."""
    for x in (-1.5, 1.5):
        b.tube([(x, 0, -0.3), (x * 1.01, 0.02, 0.9), (x * 0.99, 0, 1.72)], 0.038, ("bark", None), 8)
        b.bar([(x, -0.22, 1.64), (x, 0.22, 1.64)], (0, 0, 1), (1, 0, 0), 0.045, 0.045, WOOD, 0.008)
        b.lathe([(0.055, 1.69), (0.06, 1.73), (0.003, 1.79)], SNOW, (x * 0.99, 0, 0), 9)
    x = np.linspace(-1.5, 1.5, 15)
    b.tube(np.stack([x, 0 * x, 1.66 - 0.10 * (1 - (x / 1.5) ** 2)], 1), 0.006, ("cloth", "#D8C8A8"), 5)
    F = lambda o, c, p, a, d=0.022: _flat(b, o, c, p, a, d)
    # long johns, one leg kicking
    F([(-0.20, 0), (0.20, 0), (0.24, -0.40), (0.34, -0.86), (0.20, -0.90), (0.04, -0.42), (-0.03, -0.42), (-0.14, -0.88), (-0.28, -0.86), (-0.22, -0.40)], "#C2383A", (-0.80, 0, 1.585), 14)
    b.ball((-0.80, -0.012, 1.36), (0.055, 0.020, 0.055), ("dark", None), 12, 8)
    # a shirt with its arms straight out, a sock family, a striped scarf as stiff as a board
    F([(-0.10, 0), (0.10, 0), (0.42, -0.12), (0.40, -0.25), (0.19, -0.20), (0.20, -0.62), (-0.20, -0.62), (-0.19, -0.20), (-0.40, -0.25), (-0.42, -0.12)], "#EADFC6", (0.05, 0, 1.565), -9)
    for i, (u, k, c) in enumerate(((0.62, 1.0, "#2C6650"), (0.80, 0.8, "#C98B2C"), (0.95, 0.6, "#38598A"), (1.07, 0.42, "#8C2A48"))):
        F([(v * k, w * k) for v, w in [(-0.055, 0), (0.055, 0), (0.055, -0.20), (0.15, -0.27), (0.14, -0.34), (-0.03, -0.32), (-0.055, -0.24)]], c, (u, 0, 1.585 + 0.01 * i), 8 * (-1) ** i)
    r = np.random.default_rng(75)
    for u, l in ((-0.98, 0.14), (-0.50, 0.12), (-0.60, 0.09), (0.02, 0.10), (0.22, 0.16), (-0.12, 0.11), (0.66, 0.08), (0.90, 0.07)):
        with b.at((u, 0, {True: 0.70, False: 0.96}[u < -0.4] if u < 0.4 else 1.26), scale=(1)):
            b.tube([(0, 0, 0.02), (0, 0, -l)], [0.012, 0.001], ("ice", None), 6)
    for x in (-1.5, 1.5):
        b.lathe([(0.42, -0.10), (0.25, 0.05), (0.06, 0.10)], SNOW, (x, 0, 0), 14, caps=False)


def _flat(b, o, c, p, yaw, d):
    with b.at(p, rot(z=yaw)), b.frame((0, d / 2, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism(o, d, ("cloth", c), 0.005)
        b.bar([(min(v[0] for v in o) * 0.45, 0.012, d / 2), (max(v[0] for v in o) * 0.45, 0.012, d / 2)], (0, 1, 0), (0, 0, 1), 0.030, d * 1.3, SNOW, 0.008)


@part
def doghouse(b, q):
    """Joke: a kennel for whoever guards the cats, with a very small bone and a sign with a cat on it."""
    b.block((0, 0, 0.30), (0.72, 0.86, 0.66), PAINT, 0.015)
    with b.frame((0, 0.43, 0.62), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism([(-0.36, 0), (0.36, 0), (0, 0.32)], 0.86, PAINT, 0.004)
    o = [(-0.17, 0.0), (0.17, 0.0), (0.17, 0.30)] + [(0.17 * math.cos(t), 0.30 + 0.17 * math.sin(t)) for t in np.linspace(0, math.pi, 9)[1:-1]] + [(-0.17, 0.30)]
    with b.frame((0, -0.434, 0.02), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.fan(o, 0.004, ("dark", None))
        b.border(o, 0.045, 0.03, ("paint", "#EADFC6"), back=-0.01)
        for s in (-1, 1):
            b.ball((s * 0.05, 0.20, 0.006), (0.020, 0.024, 0.006), ("lantern", "#C9E86A", 0.10), 8, 6)                           # somebody is at home
    for s in (-1, 1):
        d, n = A((s * 0.66, 0, -0.60)), A((s * 0.67, 0, 0.74))
        b.bar([A((0, 0, 0.97)) - d * 0.01, A((0, 0, 0.97)) + d * 0.72], (0, 1, 0), n, 1.06, 0.03, ("wood", "#74402F"), 0.006)
        pillow(b, q, 0.62, 1.12, 0.16, (s * 0.24, 0, 0.785), 80 + s, rot(y=s * 42))
    b.tube([(0, -0.56, 1.03), (0, 0, 1.05), (0, 0.56, 1.03)], 0.085, SNOW, 9)
    b.bar([(0.55, -0.42, -0.2), (0.55, -0.42, 0.58)], (1, 0, 0), (0, 1, 0), 0.045, 0.045, WOOD, 0.008)
    b.block((0.55, -0.45, 0.56), (0.34, 0.025, 0.24), ("paint", "#EADFC6"), 0.006, R=rot(y=5))
    with b.frame((0.55, -0.464, 0.50), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.prism([(0.06 * math.cos(t), 0.055 + 0.05 * math.sin(t)) for t in np.linspace(0, 6.283, 14, endpoint=False)], 0.008, ("dark", None))
        for s in (-1, 1):
            b.prism([(s * 0.055, 0.07), (s * 0.05, 0.135), (s * 0.012, 0.10)], 0.008, ("dark", None))
    with b.at((-0.16, -0.72, 0.035), rot(z=35)):
        b.bar([(-0.07, 0, 0), (0.07, 0, 0)], (0, 1, 0), (0, 0, 1), 0.022, 0.018, ("glaze", "#F3E9D2"), 0.005)
        for s in (-1, 1):
            for v in (-1, 1):
                b.ball((s * 0.078, v * 0.013, 0), 0.016, ("glaze", "#F3E9D2"), 7, 5)
    pillow(b, q, 1.7, 1.9, 0.10, (0, -0.1, -0.03), 82)


# ================================================================== on the plain end walls of Main Street: x to the right, y up, z out of the wall
@part
def ladder(b, q, high, out):
    """Leans on a wall: feet `out` in front of it, top at `high`. Snow lies on every rung."""
    r, n = np.random.default_rng(int(high * 10)), int(high / 0.31)
    p = lambda t, x: (x * (1 - 0.10 * t), -0.25 + (high + 0.25) * t, out + (0.17 - out) * t)
    for s in (-1, 1):
        b.bar([p(t, s * 0.215) for t in (0, 0.33, 0.66, 1)], (1, 0, 0), (0, out / high, 1), 0.055, 0.075, WOOD, 0.012)
        b.ball(p(1.0, s * 0.215), (0.045, 0.035, 0.05), SNOW, 8, 6)
    for i in range(n):
        t = (i + 0.9) / (n + 0.6)
        x0, y, z = p(t, 0.225)
        d = r.uniform(-0.012, 0.012)
        b.tube([(-x0, y - d, z), (x0, y + d, z)], 0.021, WOOD, 7)
        if t > 0.12:
            drift(b, q, 0.36 * (1 - 0.1 * t), 0.015, 0.055, 0.045 + 0.035 * r.random(), z, y + 0.016, 100 + i)


@part
def trellis(b, q, w, h, seed):
    """Laths on the wall and a firethorn that has long outgrown them: bare stems, red berries, a few leaves that stayed, snow wherever it can lie. Origin: middle of its foot."""
    r = np.random.default_rng(seed)
    nx, ny = max(3, round(w / 0.27) + 1), max(4, round(h / 0.36))
    for i in range(nx):
        x = -w / 2 + w * i / (nx - 1)
        b.bar([(x, 0.10, 0.075), (x + r.uniform(-0.01, 0.01), h + r.uniform(0.02, 0.14), 0.085)], (1, 0, 0), (0, 0, 1), 0.045, 0.022, PAINT, 0.005)
    for j in range(ny):
        y = 0.42 + (h - 0.50) * j / (ny - 1)
        b.bar([(-w / 2 - 0.07, y, 0.100), (w / 2 + 0.07, y + r.uniform(-0.015, 0.015), 0.105)], (0, 1, 0), (0, 0, 1), 0.045, 0.024, PAINT, 0.005)
        a, e = np.sort(r.uniform(-w / 2, w / 2, 2))
        if e - a > 0.25:
            with b.at(((a + e) / 2, 0, 0)):
                drift(b, q, e - a, 0.02, 0.07, 0.05, 0.10, y + 0.02, seed + j)
    # the stems: from one foot, fanning out
    tips = []
    for k, (x1, top) in enumerate(((-0.46, 0.86), (-0.20, 1.12), (0.05, 1.26), (0.27, 1.05), (0.47, 0.80), (-0.62, 0.52), (0.62, 0.45))):
        n = 11
        t = np.linspace(0, 1, n)
        wx, wz = np.cumsum(r.normal(0, 0.030, n)), np.cumsum(r.normal(0, 0.010, n))
        P = np.stack([0.06 + (x1 * w - 0.06) * t ** 0.75 + wx * (t > 0), -0.2 + (h * top + 0.2) * t, np.clip(0.135 + wz, 0.115, 0.20)], 1)
        b.tube(P, np.linspace(0.034, 0.009, n), ("bark", "#6A4A38"), 6)
        for i in range(3, n):                                                    # side twigs with berries, more towards the light
            for s in (-1, 1):
                if r.random() < 0.70:
                    d = A((s * r.uniform(0.6, 1.0), r.uniform(0.15, 0.8), r.uniform(0.0, 0.5)))
                    e = P[i] + d * r.uniform(0.12, 0.26)
                    b.tube([P[i], (P[i] + e) / 2 + (0, 0.015, 0.01), e], [0.009, 0.007, 0.004], ("bark", "#6A4A38"), 5)
                    tips.append((e, d))
    for i, (e, d) in enumerate(tips):
        if r.random() < 0.72:
            for _ in range((3, 6, 9)[q]):
                b.ball(e + r.normal(0, 0.032, 3) * (1, 1, 0.6), r.uniform(0.017, 0.025), ("glaze", ("#C42A22", "#D9401F", "#A81E24")[int(r.integers(0, 3))]), 7, 5)
        if r.random() < 0.60:
            goods05.sprig(b, q, e, d, 0.10, 6, ("#4E6B3A", "#6E4A2A", "#3E5E3C")[i % 3], r, 0.013)
        if r.random() < 0.45:
            b.ball(e + (0, 0.045, 0), (0.060, 0.030, 0.050), SNOW, 8, 6)


@part
def stairwindow(b, q, w, h):
    """The window of a staircase: tall and narrow, across two floors. Behind the glass the steps go up, with a banister, and somebody small sits there with a candle."""
    o, a = arched(w, h, 0.5)
    b.fan(o, 0.115, ("window", "@"), uv=A(o) / (w, h) * (0.55, 0.9) + 0.5)
    b.border(o, 0.12, 0.29, ("paint", "@2"), back=-0.06)
    dark = ("dark", None)
    n, run = 5, w / 5
    y0, up = -h * 0.36, 0.165
    for i in range(n):
        x, y = -w / 2 + run * (i + 0.5), y0 + up * i
        b.block((x, y - 0.03, 0.128), (run + 0.012, 0.155, 0.016), dark, 0.002)
        b.bar([(x, y + 0.04, 0.128), (x, y + 0.50, 0.128)], (1, 0, 0), (0, 0, 1), 0.020, 0.014, dark, 0.001)
    b.bar([(-w / 2, y0 + 0.44, 0.132), (w / 2, y0 + 0.44 + up * n, 0.132)], (0, 1, 0), (0, 0, 1), 0.050, 0.018, dark, 0.002)
    for i in range(3):                                                           # the next flight, far behind
        b.block((w / 2 - run * (i + 0.5), y0 + up * (n + 1.6 + i), 0.122), (run + 0.01, 0.10, 0.010), ("wood", "#7A4A2A"), 0.002)
    for k in (-0.20, 0.17):
        b.bar([(-w / 2, k * h, 0.165), (w / 2, k * h, 0.165)], (0, 1, 0), (0, 0, 1), 0.035, 0.05, ("paint", "@2"), 0.006)
    b.bar([(0, -h / 2, 0.165), (0, h / 2, 0.165)], (1, 0, 0), (0, 0, 1), 0.030, 0.05, ("paint", "@2"), 0.006)
    b.block((0, -h / 2 - 0.14, 0.15), (w + 0.36, 0.09, 0.36), ("paint", "@2"), 0.02)
    drift(b, q, w + 0.34, 0.035, 0.24, 0.12, 0.19, -h / 2 - 0.095, 41)
    drift(b, q, w * 0.6 + 0.18, 0.02, 0.18, 0.07, 0.13, h / 2 + 0.12, 42)
