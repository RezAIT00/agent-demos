"""SET_windowsill for SH150B, natural scale: Marmalade's own home. Origin = where the snow globe stands, top of the sill Z = 0, the room lies towards +Y, the window towards
-Y. Free: 0.30 m round the globe, the whole path of the camera (x +-0.35, y -0.80 to -0.10, z 0.02 to 0.80), and the floor behind the sill (y 0.30 to 1.30) for Marmalade.
The lens looks down a little: of the room it sees the lowest metre only (floor, hearth, foot of the tree), out of focus and past his head. That is where the work went.
The pole in the corner is 07's own PRP_pole, built by 07's module."""
import importlib.util
import math
import sys
from pathlib import Path

import bpy
import numpy as np

import goods05
import mats05
import sill05
import yardparts05

from core import world as W
from env05 import Env
from kit05 import A, B, Wobble, rot, smooth

ASSET_ID = "SET_windowsill"
FLOOR, TOP = W.SILL_FLOOR_Z, 1.75
GLASS_Y, EDGE_Y = -0.98, 0.24
DEPS = ["assets/05/tex/pipcard_v1.png", "assets/07/PRP_pole.py", "assets/07/PRP_present.py", "assets/07/p7.py"]
FX = mats05.FIREPLACE[0]                                                          # middle of the fireplace; its front stands at y 4.14
# he himself, the fire and the candle are orange: the room round them is painted in blue and teal, and the small things bring raspberry, mint, gold and white
WALL, BEAM, WOOD, SAGE, CREAM = ("plaster", "#6FA6DE"), ("paint", "#FFF3DE"), ("wood", "#8A5D38"), ("paint", "#128C96"), ("paint", "#FFF3DE")
BOARD = ("#3E6FA8", "#457AB4", "#3A679C", "#4C84BE")
NIGHT_X = (0.62, 2.40)                                                            # the second window, in the back wall behind the small tree: ice flowers with the moon behind them


def shell(E):
    """Alcove, walls, panelling, floor, beams."""
    b, r = B(), np.random.default_rng(5)
    side = lambda s: [(s * 0.86, GLASS_Y), (s * 1.10, 0.17), (s * 1.10, 0.20)]
    for s in (-1, 1):
        p = [(x, y, z) for x, y in side(s) for z in (-0.02, 1.36)]
        b.sheet(A(p).reshape(3, 2, 3), WALL, up=(-s, 0, 0), smooth_=False)
        b.block((s * 2.05, 0.10, (FLOOR + TOP) / 2), (1.9, 0.20, TOP - FLOOR), WALL, 0.01)             # front wall left and right of the alcove
    b.block((0, 0.10, (1.36 + TOP) / 2), (2.4, 0.20, TOP - 1.36), WALL, 0.01)
    b.block((0, 0.10, (FLOOR - 0.10) / 2), (2.4, 0.20, -FLOOR - 0.06), WALL, 0.01)
    b.sheet([[(-0.9, GLASS_Y, 1.36), (0.9, GLASS_Y, 1.36)], [(-1.12, 0.2, 1.36), (1.12, 0.2, 1.36)]], WALL, up=(0, 0, -1), smooth_=False)
    b.bar([(-1.35, 0.23, 1.44), (0, 0.23, 1.46), (1.35, 0.23, 1.44)], (0, 1, 0), (0, 0, 1), 0.12, 0.20, BEAM, 0.02)
    b.block((0, 4.85, (FLOOR + TOP) / 2), (6.0, 0.10, TOP - FLOOR), WALL, 0.0)
    for s in (-1, 1):
        b.block((s * 3.03, 2.45, (FLOOR + TOP) / 2), (0.10, 4.8, TOP - FLOOR), WALL, 0.0)
    b.block((0, 2.45, TOP + 0.05), (6.0, 4.8, 0.10), WALL, 0.0)
    for y in (0.95, 2.1, 3.25, 4.4):
        b.bar([(-3, y, TOP - 0.09), (0, y, TOP - 0.11), (3, y, TOP - 0.09)], (0, 1, 0), (0, 0, 1), 0.17, 0.18, BEAM, 0.025)
    # floor: worn boards that run towards the fire, polished by paws in the middle of the room
    b.block((0, 2.45, FLOOR - 0.09), (6.0, 4.7, 0.10), ("dark", None), 0.0)
    x = -3.0
    while x < 3.0:
        w, y = r.uniform(0.17, 0.25), 0.15 - r.uniform(0, 1.6)
        while y < 4.8:
            l = r.uniform(1.5, 2.6)
            y0, y1 = max(y, 0.15), min(y + l, 4.8)
            if y1 - y0 > 0.1:
                h = r.uniform(-0.002, 0.002)
                b.bar([(x + w / 2, y0 + 0.002, FLOOR - 0.02 + h), (x + w / 2, y1 - 0.002, FLOOR - 0.02 + h)], (1, 0, 0), (0, 0, 1), w - 0.005, 0.04, ("floorwax", BOARD[int(r.integers(0, 4))]), 0.004)
            y += l
        x += w
    # panelling, waist high, with a rail
    def panels(p0, p1, n):
        p0, p1, n = A(p0), A(p1), A(n)
        L = float(np.linalg.norm(p1 - p0))
        u, m = (p1 - p0) / L, int(L / 0.17)
        for i in range(m):
            c = p0 + u * L * (i + 0.5) / m + n * (0.018 + 0.003 * (i % 2))
            b.bar([c + A((0, 0, FLOOR)), c + A((0, 0, FLOOR + 0.94))], u, n, L / m - 0.006, 0.022, SAGE, 0.006)
        for z, h, t in ((0.07, 0.14, 0.05), (0.96, 0.07, 0.07)):
            b.bar([p0 + n * t / 2 + A((0, 0, FLOOR + z)), p1 + n * t / 2 + A((0, 0, FLOOR + z))], (0, 0, 1), n, h, t, SAGE, 0.010)
    panels((FX + 0.86, 4.80, 0), (2.98, 4.80, 0), (0, -1, 0))
    panels((-2.98, 4.80, 0), (FX - 0.86, 4.80, 0), (0, -1, 0))
    panels((2.98, 4.80, 0), (2.98, 0.22, 0), (-1, 0, 0))
    panels((-2.98, 0.22, 0), (-2.98, 4.80, 0), (1, 0, 0))
    E.put(b, "room")


def sill(E):
    """Three painted planks as deep as the wall. The front edge is worn round and light where he leans every evening, and scratched: he is a cat."""
    b, r = B(), np.random.default_rng(6)
    y = GLASS_Y
    for w, c in ((0.42, "#2796A2"), (0.39, "#2FA3AE"), (0.41, "#2A9BA7")):
        y1 = min(y + w, EDGE_Y)
        P = [(-1.15, (y + y1) / 2, -0.035), (-0.4, (y + y1) / 2, -0.0345), (0.5, (y + y1) / 2, -0.0355), (1.15, (y + y1) / 2, -0.035)]
        b.bar(P, (0, 1, 0), (0, 0, 1), y1 - y - 0.003, 0.07, ("paint", c), 0.006 if y1 < EDGE_Y else 0.014)
        for x in (-0.93, -0.90, 0.88, 0.91):
            b.lathe([(0.007, 0.0), (0.006, 0.0012), (0.001, 0.0016)], ("iron", None), (x + r.uniform(-0.01, 0.01), (y + y1) / 2 + r.uniform(-0.1, 0.1), 0.0), 8)
        y = y1
    b.block((0, EDGE_Y - 0.03, -0.12), (2.36, 0.05, 0.11), CREAM, 0.012)
    for x0, a in ((-0.235, 0.10), (0.285, -0.14)):                                      # four claws each, where his paws rest
        for i in range(4):
            x, l = x0 + 0.0125 * i, r.uniform(0.035, 0.060)
            y1 = EDGE_Y - r.uniform(0.012, 0.020)
            b.bar([(x, y1, 0.0002), (x + a * l * 0.5, y1 - l * 0.5, 0.0004), (x + a * l, y1 - l, 0.0001)], (1, 0, 0), (0, 0, 1), [0.0012, 0.0026, 0.0008], 0.0008, ("wood", "#D8AE7C"), 0.0002)
    E.put(b, "sill")


def fireplace(E):
    """Hewn stones with an arch; a fire that has burnt for an hour: glowing bed, three logs, flames that take their time."""
    b, r = B(), np.random.default_rng(8)
    y0, x = 4.14, FX
    stone = lambda: ("rock", ("#8E93C4", "#A3A4D0", "#7F88BA", "#B0A6D2", "#8A9CC8")[int(r.integers(0, 5))])
    half, spring, rise = 0.46, 0.50, 0.19
    # what lies behind the stones
    for s in (-1, 1):
        b.block((x + s * 0.655, y0 + 0.34, FLOOR + 0.62), (0.37, 0.62, 1.24), ("rock", "#4E423E"), 0.0)
    b.block((x, y0 + 0.34, FLOOR + 0.99), (0.96, 0.62, 0.50), ("rock", "#4E423E"), 0.0)
    # jambs
    for s in (-1, 1):
        z = 0.0
        while z < spring - 0.02:
            h = min(r.uniform(0.11, 0.17), spring - z)
            h = spring - z if spring - z - h < 0.07 else h
            cut = r.uniform(0.13, 0.24)
            for a, c in ((half, half + cut), (half + cut, 0.85)):
                g = r.uniform(0.0, 0.018)
                b.block((x + s * (a + c) / 2, y0 + 0.10 - g, FLOOR + z + h / 2), (c - a - 0.010, 0.26, h - 0.010), stone(), 0.022, R=rot(x=r.uniform(-1.5, 1.5), y=r.uniform(-1.2, 1.2)))
            z += h
    # arch
    R = (half * half + rise * rise) / (2 * rise)
    zc, a1, n = spring + rise - R, math.asin(half / R), 9
    for i in range(n):
        t = -a1 + 2 * a1 * (i + 0.5) / n
        d, u = A((math.sin(t), 0, math.cos(t))), A((math.cos(t), 0, -math.sin(t)))
        deep = 0.235 if i == n // 2 else r.uniform(0.18, 0.215)
        c = A((x, y0 + 0.09 - (0.02 if i == n // 2 else r.uniform(0, 0.012)), FLOOR + zc)) + d * (R + deep / 2)
        w0, w1 = 2 * a1 / n * R - 0.010, 2 * a1 / n * (R + deep) - 0.012
        b.bar([c - d * deep / 2, c + d * deep / 2], u, (0, 1, 0), [w0, w1], 0.27, stone(), 0.018)
    # rows above
    z = spring + 0.02
    while z < 1.16:
        h, xx = r.uniform(0.11, 0.15), -0.85
        while xx < 0.85:
            w = min(r.uniform(0.14, 0.27), 0.85 - xx)
            w = 0.85 - xx if 0.85 - xx - w < 0.08 else w
            m = xx + w / 2
            if math.hypot(m, z + h / 2 - zc) > R + 0.22 + 0.05:
                b.block((x + m, y0 + 0.11 - r.uniform(0, 0.015), FLOOR + z + h / 2), (w - 0.010, 0.26, h - 0.010), stone(), 0.022)
            xx += w
        z += h
    b.block((x, y0 + 0.08, FLOOR + 1.24), (1.92, 0.52, 0.10), CREAM, 0.02)
    b.block((x, y0 + 0.36, FLOOR + 1.95), (1.35, 0.60, 1.3), WALL, 0.04)
    # hearth
    for x0_, x1_ in ((-0.92, -0.30), (-0.30, 0.34), (0.34, 0.92)):
        b.block((x + (x0_ + x1_) / 2, y0 - 0.17, FLOOR + 0.022), (x1_ - x0_ - 0.008, 0.62, 0.055), stone(), 0.014)
    # the inside: splayed cheeks, back, floor, lid
    q = [(-half, y0 + 0.02), (-0.33, y0 + 0.60), (0.33, y0 + 0.60), (half, y0 + 0.02)]
    for (xa, ya), (xb, yb) in zip(q[:-1], q[1:]):
        P = [[(x + xa + (xb - xa) * u, ya + (yb - ya) * u, FLOOR + v) for v in np.linspace(0, 0.80, 7)] for u in np.linspace(0, 1, 6)]
        nr = A((-(yb - ya), xb - xa, 0)) * -1.0
        b.sheet(P, ("soot", None), up=tuple(nr / np.linalg.norm(nr)), smooth_=False)
    b.sheet([[(x + s * half, y, FLOOR + 0.045) for y in (y0 - 0.02, y0 + 0.62)] for s in (-1, 1)], ("soot", None), up=(0, 0, 1), smooth_=False)
    b.sheet([[(x + s * half, y, FLOOR + 0.80) for y in (y0, y0 + 0.62)] for s in (-1, 1)], ("soot", None), up=(0, 0, -1), smooth_=False)
    # embers
    w1, w2 = Wobble(41), Wobble(42)
    gx, gy = np.meshgrid(np.linspace(-0.36, 0.36, 46), np.linspace(-0.22, 0.24, 30), indexing="ij")
    k = np.clip(1 - (gx / 0.36) ** 2 - (gy / 0.24) ** 2, 0, 1) ** 0.6
    b.sheet(np.stack([x + gx, y0 + 0.30 + gy, FLOOR + 0.046 + k * (0.075 + 0.030 * w1(gx * 14, gy * 14, 0 * gx) + 0.016 * w2(gx * 40, gy * 40, 0 * gx))], 2), ("ember", None))
    for i in range(16):                                                                  # single coals
        a, d = r.uniform(0, 6.283), r.uniform(0.6, 1.02)
        b.ball((x + 0.36 * d * math.cos(a), y0 + 0.30 + 0.22 * d * math.sin(a), FLOOR + 0.062), r.uniform(0.013, 0.026, 3), ("ember", None), 8, 6)
    # irons and logs
    for s in (-1, 1):
        b.tube([(x + s * 0.24, y0 + 0.04, FLOOR + 0.05), (x + s * 0.24, y0 + 0.05, FLOOR + 0.25)], 0.012, ("iron", None), 8)
        b.ball((x + s * 0.24, y0 + 0.05, FLOOR + 0.275), 0.026, ("brass", None), 12, 8)
        b.tube([(x + s * 0.24, y0 + 0.05, FLOOR + 0.135), (x + s * 0.235, y0 + 0.50, FLOOR + 0.13)], 0.011, ("iron", None), 6)
    lump = Wobble(43)

    def log(c, d, l, rad):
        c, d = A(c), A(d) / np.linalg.norm(d)
        s = np.cross(d, (0.1, 0.2, 1.0)); s /= np.linalg.norm(s)
        t = np.cross(d, s)
        an = np.linspace(0, 2 * math.pi, 18, endpoint=False)
        P = []
        for v in np.linspace(-0.5, 0.5, 15):
            rr = rad * (1 + 0.10 * lump(np.cos(an) * 1.6 + c[0] * 9, np.sin(an) * 1.6, 0 * an + v * 5)) * (1.0 if abs(v) < 0.49 else 0.93)
            P.append(c + d * l * v + rr[:, None] * (np.cos(an)[:, None] * s + np.sin(an)[:, None] * t))
        b.loft(P, ("charlog", None), smooth_=True)
    log((x - 0.02, y0 + 0.39, FLOOR + 0.205), (1, 0.04, 0.02), 0.66, 0.072)
    log((x + 0.03, y0 + 0.21, FLOOR + 0.200), (1, -0.07, -0.02), 0.60, 0.062)
    log((x + 0.02, y0 + 0.31, FLOOR + 0.318), (0.94, 0.26, 0.10), 0.54, 0.054)
    E.put(b, "fireplace")
    # flames: cards one behind the other, seen by the lens and by mirrors only
    f = B()
    for i, (dx, dy, w, h) in enumerate(((-0.13, 0.235, 0.30, 0.30), (0.15, 0.255, 0.32, 0.34), (0.00, 0.30, 0.44, 0.50), (-0.10, 0.36, 0.38, 0.52), (0.13, 0.41, 0.40, 0.46), (0.01, 0.47, 0.52, 0.42))):
        z = FLOOR + (0.17 if i < 2 else 0.22)
        f.put([(x + dx - w / 2, y0 + dy, z), (x + dx + w / 2, y0 + dy, z), (x + dx + w / 2, y0 + dy, z + h), (x + dx - w / 2, y0 + dy, z + h)], np.array([[0, 1, 2, 3]]), ("flame", None), up=(0, -1, 0), uv=[(i + 0.001, 0), (i + 0.999, 0), (i + 0.999, 1), (i + 0.001, 1)])
    only_seen(E.put(f, "flames"))


def only_seen(ob):
    ob.visible_shadow = ob.visible_diffuse = False
    return ob


def cosy(E):
    """Round the fire: a braided rug, his chair, wood for the night."""
    b, r = B(), np.random.default_rng(11)
    ring = ("#E0307F", "#FFF3DE", "#0C96B2", "#FFF3DE", "#7746BE", "#52D0A2", "#FFF3DE", "#E0307F", "#FFBE2C", "#0C96B2", "#FFF3DE", "#E0307F")
    cx, cy = -0.62, 3.05
    for i in range(12):
        R = 1.02 - 0.083 * i
        t = np.linspace(0, 2 * math.pi, max(24, int(84 * R)), endpoint=False)
        k = 1 + 0.010 * np.sin(t * 3 + i) + 0.004 * r.normal(size=len(t))
        P = np.stack([cx + 1.0 * R * k * np.cos(t), cy + 0.84 * R * k * np.sin(t), FLOOR + 0.012 + 0.003 * np.sin(t * 30 * R)], 1)
        with b.bend(lambda Q: np.stack([Q[:, 0], Q[:, 1], FLOOR + (Q[:, 2] - FLOOR) * 0.62], 1)):
            b.tube(P, 0.040, ("cloth", ring[i]), 8, closed=True)
    # armchair, turned to the fire
    plum, x, y = ("cloth", "#2C62C8"), 0.02, 3.62
    with b.at((x, y, FLOOR), rot(z=-28)):
        for dx in (-0.32, 0.32):
            for dy in (-0.28, 0.28):
                b.tube([(dx, dy, -0.01), (dx * 0.9, dy * 0.9, 0.16)], [0.020, 0.030], ("wood", "#5E3E28"), 8)
        b.block((0, 0, 0.24), (0.80, 0.75, 0.20), plum, 0.08, smooth_=True)
        b.block((0, -0.03, 0.38), (0.62, 0.62, 0.15), ("cloth", "#5CA8F2"), 0.07, smooth_=True)
        b.block((0, 0.32, 0.66), (0.80, 0.22, 0.86), plum, 0.10, R=rot(x=-10), smooth_=True)
        for s in (-1, 1):
            b.block((s * 0.40, 0.0, 0.42), (0.17, 0.72, 0.30), plum, 0.08, smooth_=True)
        b.block((0.20, 0.12, 0.58), (0.34, 0.12, 0.32), ("cloth", "#E0307F"), 0.055, R=rot(x=-16, z=12), smooth_=True)
    # logs beside the fireplace
    for i, (dx, dz) in enumerate(((0, 0), (0.135, 0), (0.27, 0), (0.07, 0.115), (0.205, 0.118), (0.135, 0.23))):
        yardparts05.log(b, (FX - 1.32 + dx, 4.52 + r.uniform(-0.02, 0.02), FLOOR + 0.07 + dz), (r.normal() * 0.03, 1, 0), 0.40, r.uniform(0.058, 0.068), 10)
    E.put(b, "cosy")


def tree(E):
    """The small tree: branches in whorls, a string of warm lights with a coloured one here and there, a few balls, three parcels."""
    b, r = B(), np.random.default_rng(3)
    x, y = 1.42, 3.70
    G = ("#2A5E44", "#356B45", "#234F3C")
    with b.at((x, y, FLOOR)):
        b.lathe([(0.125, 0.0), (0.165, 0.20), (0.172, 0.21), (0.172, 0.235), (0.14, 0.235), (0.13, 0.20)], ("glaze", "#A6302E"), seg=24)
        b.lathe([(0.15, 0.19), (0.01, 0.21)], ("bark", None), seg=14, caps=False)
        b.tube([(0, 0, 0.1), (0.01, 0, 0.8), (0, 0, 1.52)], [0.032, 0.022, 0.006], ("bark", None), 8)
        n = 92
        tips = []
        for i in range(n):
            t = (i + 0.5) / n
            a, z = i * 2.39996 + r.normal() * 0.1, 0.30 + 1.16 * t ** 0.92
            R = (0.56 * (1 - t) ** 0.85 + 0.05) * r.uniform(0.86, 1.10)
            d = A((math.cos(a), math.sin(a), 0))
            P = [A((0, 0, z)) + d * R * v + A((0, 0, 0.10 * R * v - 0.34 * R * v * v)) for v in np.linspace(0, 1, 6)]
            b.tube(P, np.linspace(0.008, 0.003, 6), ("bark", None), 5)
            tips.append(P[-1])
            for j, v in enumerate(np.linspace(0.22, 1.0, 3 + int(7 * R / 0.6))):
                p = A([np.interp(v, np.linspace(0, 1, 6), [q[k] for q in P]) for k in range(3)])
                for s in (-1, 1) if v < 0.95 else (0,):
                    e = d + s * 0.85 * A((-d[1], d[0], 0)) + A((0, 0, -0.10 + r.normal() * 0.08))
                    goods05.sprig(b, 2, p, tuple(e), (0.075 + 0.055 * R / 0.6) * r.uniform(0.85, 1.2), 15, G[(i + j) % 3], r, 0.0032)
        for i, j in enumerate(range(3, n - 4, 4)):
            p, c = tips[j], (("glaze", "#E8203C"), ("glaze", "#2F7BE8"), ("brass", None), ("glaze", "#E0307F"), ("glaze", "#19B8B0"))[i % 5]
            k = 0.030 + 0.008 * (i % 3 == 0)
            b.ball((p[0] * 0.93, p[1] * 0.93, p[2] - k - 0.012), k, c, 14, 10)
    E.put(b, "tree")
    for i in range(78):
        t = i / 78
        a, z = t * 2 * math.pi * 6.5, 0.27 + 1.20 * t
        R = (0.53 * (1 - t) ** 0.85 + 0.05) * (0.93 + 0.07 * math.sin(i * 2.7))
        c = "#FFC476" if i % 2 else ("#FF4A6A", "#40D8E0", "#FF6CC8", "#5C9CFF", "#58E08C")[(i // 2) % 5]
        E.inst.add(("bulb",), (x + R * math.cos(a), y + R * math.sin(a), FLOOR + z + 0.02), rot(x=r.uniform(-30, 30), y=r.uniform(-30, 30)), 0.17, glow=c, lit_at=0.5)


def window(E):
    """Behind the camera: it is seen in the reflections of the glass and of his eyes, and its cold light falls on the globe. Four panes with ice in their corners, night and snow outside."""
    b = B()
    frame, snow = CREAM, ("snow", None)
    y = GLASS_Y
    for x in (-0.86, 0.0, 0.86):
        b.block((x, y, 0.68), (0.07, 0.07, 1.36), frame, 0.01)
    for z in (0.03, 0.72, 1.34):
        b.block((0, y, z), (1.75, 0.07, 0.07), frame, 0.01)
    b.bar([(-0.9, y - 0.16, 0.05), (-0.3, y - 0.16, 0.09), (0.4, y - 0.16, 0.06), (0.9, y - 0.16, 0.10)], (0, 1, 0), (0, 0, 1), 0.26, 0.16, snow, 0.06, smooth_=True)
    b.sheet([[(-9, -9, 0.4), (9, -9, 0.4)], [(-9, -1.3, -0.30), (9, -1.3, -0.30)]], snow, smooth_=False)
    b.sheet([[(-12, -9.5, -2), (12, -9.5, -2)], [(-12, -9.5, 8), (12, -9.5, 8)]], ("nightsky", None), up=(0, 1, 0), smooth_=False)
    for x0, x1 in ((-0.825, -0.035), (0.035, 0.825)):                                   # what the storm left in the lower corners of each pane
        for z0 in (0.065, 0.755):
            for s, c in ((1, x0), (-1, x1)):
                o = [(c, z0), (c + s * 0.20, z0), (c + s * 0.12, z0 + 0.018), (c + s * 0.05, z0 + 0.048), (c, z0 + 0.115)]
                with b.frame((0, y - 0.012, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                    b.prism(o, 0.05, snow, 0.012, smooth_=True)
    E.put(b, "window")
    g = B()
    for x0, x1 in ((-0.86, 0.0), (0.0, 0.86)):
        for z0, z1 in ((0.03, 0.72), (0.72, 1.34)):
            g.put([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], np.array([[0, 1, 2, 3]]), ("sillfrost", None), up=(0, 1, 0), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    E.put(g, "glass")["film_soft"] = True


def night_window(E):
    """The window in the back wall, low and broad, behind the small tree: the moon stands outside and lights the ice flowers. A seat under it, curtains beside it."""
    b, (x0, x1), y, z0, z1 = B(), NIGHT_X, 4.70, FLOOR + 0.40, FLOOR + 1.62
    m, zm = (x0 + x1) / 2, z0 + 0.62
    for x in (x0, x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3, x1):
        b.block((x, y, (z0 + z1) / 2), (0.075, 0.10, z1 - z0), CREAM, 0.012)
    for z in (z0 + 0.03, zm, z1):
        b.block((m, y, z), (x1 - x0 + 0.07, 0.10, 0.07), CREAM, 0.012)
    b.put([(x0, y + 0.07, z0), (x1, y + 0.07, z0), (x1, y + 0.07, z1), (x0, y + 0.07, z1)], np.array([[0, 1, 2, 3]]), ("night", "#6FA0FF"), up=(0, -1, 0))
    b.block((m, y - 0.20, FLOOR + 0.17), (x1 - x0 + 0.20, 0.42, 0.34), SAGE, 0.02)                 # the seat, and three cushions on it
    for i, c in enumerate(("#E0307F", "#FFF3DE", "#E0307F", "#FFBE2C")):
        w = (x1 - x0 + 0.10) / 4
        b.block((x0 - 0.05 + w * (i + 0.5), y - 0.20, FLOOR + 0.385), (w - 0.012, 0.40, 0.11), ("cloth", c), 0.045, smooth_=True)
    for s, xc in ((-1, x0 - 0.16), (1, x1 + 0.16)):                                                # curtains, tied in the middle
        u, v = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(0, 1, 12), indexing="ij")
        w = 0.19 * (1 - 0.45 * np.exp(-((v - 0.55) / 0.16) ** 2))
        b.sheet(np.stack([xc + u * w, y - 0.09 + 0.028 * np.sin(u * 15), z1 + 0.10 - v * (z1 + 0.10 - FLOOR - 0.42)], 2), ("cloth", "#7746BE"), up=(0, -1, 0))
        b.block((xc, y - 0.10, z1 + 0.10 - 0.55 * (z1 - FLOOR - 0.32)), (0.25, 0.10, 0.045), ("cloth", "#FFBE2C"), 0.015, smooth_=True)
    b.tube([(x0 - 0.42, y - 0.10, z1 + 0.11), (x1 + 0.42, y - 0.10, z1 + 0.11)], 0.014, ("brass", None), 8)
    E.put(b, "night_window")
    g = B()
    for i in range(3):
        for za, zb in ((z0, zm), (zm, z1)):
            xa, xb = x0 + (x1 - x0) * i / 3, x0 + (x1 - x0) * (i + 1) / 3
            g.put([(xb, y, za), (xa, y, za), (xa, y, zb), (xb, y, zb)], np.array([[0, 1, 2, 3]]), ("frostpane", None), up=(0, -1, 0), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    E.put(g, "night_glass")["film_soft"] = True


def sill_things(E):
    """On the sill itself: a runner with stars and little firs under the globe (1 mm, so the globe stands on it), a card from a friend, two glass balls and a twig."""
    b, r = B(), np.random.default_rng(21)
    X, Y0, Y1 = 0.60, -0.235, 0.165
    top = lambda x, y: 0.0012 + 0.0005 * np.sin(x * 23 + 1.0) * np.sin(y * 31)
    def cloth(x0, x1, y0, y1, c, up=0.0, nx=2, ny=2):
        x, y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny), indexing="ij")
        b.sheet(np.stack([x, y, top(x, y) + up], 2), ("cloth", c))
    cloth(-X, X, Y0, Y1, "#2C62C8", 0.0, 60, 20)
    for y0, y1, c, up in ((Y0, Y0 + 0.030, "#E0307F", 0.0005), (Y1 - 0.030, Y1, "#E0307F", 0.0005), (Y0 + 0.036, Y0 + 0.042, "#FFF3DE", 0.0005), (Y1 - 0.042, Y1 - 0.036, "#FFF3DE", 0.0005)):
        cloth(-X, X, y0, y1, c, up, 60, 3)
    def flat(o, x, y, k, c, a=0.0):
        o, (cs, sn) = A(o) * k, (math.cos(a), math.sin(a))
        P = np.c_[x + o[:, 0] * cs - o[:, 1] * sn, y + o[:, 0] * sn + o[:, 1] * cs]
        z = float(np.max(top(P[:, 0], P[:, 1]))) + 0.0006
        b.put(np.c_[P, np.full(len(P), z)], [tuple(range(len(P)))], ("cloth", c), up=(0, 0, 1))
    fir = [(-0.10, -1), (0.10, -1), (0.10, -0.72), (0.72, -0.72), (0.30, -0.15), (0.52, -0.15), (0.18, 0.38), (0.34, 0.38), (0, 1), (-0.34, 0.38), (-0.18, 0.38), (-0.52, -0.15), (-0.30, -0.15), (-0.72, -0.72), (-0.10, -0.72)]
    dia = [(0, 0.10), (0.16, 0.55), (0, 1.0), (-0.16, 0.55)]
    for i, x in enumerate(np.arange(-X + 0.05, X, 0.0785)):
        for j, y in enumerate((-0.150, -0.080, -0.010, 0.060)):
            if (i + j) % 2:
                for a in range(6):
                    flat(dia, x, y + 0.012, 0.026, "#FFF3DE" if j % 2 else "#9FD4FF", a * math.pi / 3)
            else:
                flat(fir, x, y + 0.012, 0.024, ("#52D0A2", "#FFF3DE")[(i // 2) % 2])
    for s in (-1, 1):                                                                             # fringe at both ends
        for y in np.arange(Y0 + 0.004, Y1, 0.0085):
            b.tube([(s * X, y, 0.0022), (s * (X + 0.016), y + r.uniform(-0.002, 0.002), 0.0030), (s * (X + 0.034), y + r.uniform(-0.004, 0.004), 0.0018)], 0.0016, ("cloth", "#FFF3DE"), 5)
    # the card: folded, stands a little open; the picture looks to the window
    with b.at((-0.318, 0.178, 0.0), rot(z=17)):
        w, h = 0.104, 0.142
        with b.frame((0, 0, 0), (1, 0, 0), (0, 0.13, 1), (0, -1, 0.13)):
            b.block((0, h / 2, 0), (w, h, 0.0012), ("paper", "#E8203C"), 0.0003)
            b.put([(-0.047, 0.005, 0.0011), (0.047, 0.005, 0.0011), (0.047, 0.137, 0.0011), (-0.047, 0.137, 0.0011)], np.array([[0, 1, 2, 3]]), ("card", None), up=(0, 0, 1), uv=[(0, 0), (1, 0), (1, 1), (0, 1)])      # Pip's drawing: he and Marmalade under the star
        with b.frame((0, 0.036, 0), (1, 0, 0), (0, -0.13, 1), (0, 1, 0.13)):
            b.block((0, h / 2, 0), (w, h, 0.0012), ("paper", "#E8203C"), 0.0003)
    for x, y, k, c in ((-0.330, 0.045, 0.027, "#E0307F"), (-0.338, -0.022, 0.020, "#19B8B0")):      # two balls that did not find a place on the tree
        b.ball((x, y, k), k, ("glaze", c), 28, 18)
        b.lathe([(k * 0.22, 0.0), (k * 0.22, k * 0.20), (k * 0.10, k * 0.24)], ("brass", None), (x, y, 2 * k - k * 0.06), 12)
    for d in ((1, 0.35, 0.10), (0.8, -0.45, 0.06), (0.5, 0.9, 0.12)):
        goods05.sprig(b, 2, (-0.375, 0.150, 0.006), d, 0.085, 26, "#1C7A54", r, 0.0022)
    for x, y in ((-0.352, 0.150), (-0.360, 0.164), (-0.344, 0.163)):
        b.ball((x, y, 0.010), 0.0058, ("glaze", "#E8203C"), 12, 8)
    E.put(b, "sill_things")


MUG = (0.400, 0.090)
#            which of 07's, x, y, height, yaw, scale
PRESENTS = ((1, 0.98, 3.16, 0.0, 14, 0.95), (3, 1.42, 2.96, 0.0, -18, 0.90), (5, 1.86, 3.14, 0.0, 28, 0.95), (6, 0.66, 3.42, 0.0, -9, 0.85), (2, 2.22, 3.44, 0.0, 12, 0.95), (4, -2.18, 3.98, 0.0, 22, 1.0), (8, -2.28, 3.60, 0.0, -14, 0.9))


def things(E):
    """On the sill, outside the 0.30 m of the globe. Curtains hang at the room side of the alcove."""
    b = B()
    # his mug: red enamel, chipped at the rim, a paw on it, cocoa in it
    red, white = ("glaze", "#17B7BE"), ("glaze", "#FFF3DE")
    with b.at((*MUG, 0.0), rot(z=34)):
        b.lathe([(0.040, 0.0), (0.046, 0.004), (0.0475, 0.012), (0.0475, 0.090), (0.0465, 0.094)], red, seg=40)
        b.lathe([(0.0430, 0.0750), (0.0435, 0.0900), (0.0450, 0.0980), (0.0480, 0.0990), (0.0492, 0.0955), (0.0470, 0.0925)], ("glaze", "#E0307F"), seg=40, caps=False, up=(0, 0, 1))
        b.lathe([(0.0432, 0.0800), (0.030, 0.0806), (0.001, 0.0803)], ("glaze", "#5A3220"), seg=30, caps=False)
        for px, py, k in ((0.012, 0.010, 0.012), (-0.014, 0.004, 0.011), (0.002, -0.016, 0.010)):
            b.ball((px, py, 0.082), (k, k, k * 0.6), ("wax", "#FFF4E2"), 12, 8)
        b.tube([(0.045, 0, 0.074), (0.070, 0, 0.076), (0.080, 0, 0.056), (0.073, 0, 0.030), (0.045, 0, 0.022)], [0.0060, 0.0055, 0.0055, 0.0055, 0.0060], red, 10)

        def pad(a, z, ra, rz):                                                            # a pad of the paw, laid on the round wall. a: degrees round the mug
            t = np.linspace(0, 2 * math.pi, 18, endpoint=False)
            P = []
            for k, out in ((1.0, 0.04752), (0.8, 0.04790), (0.02, 0.04796)):
                g = math.radians(a) + ra * k * np.cos(t) / 0.0475
                P.append(np.stack([out * np.cos(g), out * np.sin(g), z + rz * k * np.sin(t)], 1))
            b.loft(P, white, caps=False, smooth_=True)
        m = -90.0 - 34.0 - 16.0
        pad(m, 0.038, 0.0135, 0.0110)
        for a, z in ((-22, 0.052), (-8, 0.061), (8, 0.061), (22, 0.052)):
            pad(m + a, z, 0.0050, 0.0062)
    b.lathe([(0.060, 0.0), (0.066, 0.006), (0.062, 0.012), (0.03, 0.012)], ("brass", None), (-0.40, 0.08, 0), 22)                                                          # candle
    b.lathe([(0.024, 0.010), (0.0255, 0.060), (0.0245, 0.112), (0.0225, 0.121), (0.014, 0.117), (0.0, 0.115)], ("wax", None), (-0.40, 0.08, 0), 48, lambda a, z: 1 + 0.022 * np.sin(a * 3 + z * 30))
    for a, l, k in ((0.5, 0.050, 1.0), (2.2, 0.035, 0.9), (4.35, 0.030, 0.8), (4.95, 0.066, 1.1), (5.7, 0.022, 0.75)):      # wax that ran down and set in a drop
        z = 0.1175 - l * np.linspace(0, 1, 12) ** 1.1
        out = np.r_[0.0222, 0.0238, np.full(10, 0.0244)]
        b.tube([(-0.40 + o * math.cos(a), 0.08 + o * math.sin(a), v) for o, v in zip(out, z)], k * A([0.0022, 0.0026, 0.0026, 0.0025, 0.0025, 0.0025, 0.0026, 0.0028, 0.0031, 0.0034, 0.0035, 0.0024]), ("wax", None), 16)
    b.tube([(-0.40, 0.08, 0.112), (-0.399, 0.08, 0.128)], 0.0013, ("dark", None), 5)
    sill05.flame(E, (-0.399, 0.08, 0.1205))
    wool, berry = ("knit", "#5CA8F2"), ("cloth", "#E0307F")
    b.ball((0.52, -0.16, 0.045), (0.055, 0.045, 0.045), wool, 20, 14)                                                                                                        # the knitted mouse
    b.ball((0.475, -0.17, 0.062), (0.028, 0.026, 0.026), wool, 16, 10)
    for s in (-1, 1):
        b.ball((0.470, -0.17 + s * 0.02, 0.088), (0.006, 0.014, 0.014), berry, 8, 6)
    b.tube([(0.57, -0.155, 0.03), (0.62, -0.14, 0.012), (0.66, -0.17, 0.008)], 0.005, berry, 6)
    patch = ("#E0307F", "#5CA8F2", "#2C62C8", "#FFF3DE", "#0C96B2", "#7746BE")
    for s in (-1, 1):                                                                                                                                                         # patchwork curtains
        nx, nz = 24, 8
        for i in range(0, nx, 4):
            for k in range(nz):
                u, v = np.meshgrid(np.linspace(i, i + 4, 5) / nx, np.linspace(k, k + 1, 3) / nz, indexing="ij")
                x = s * (1.42 - 0.44 * u * (0.72 + 0.28 * np.cos((v - 0.1) * 5)))
                b.sheet(np.stack([x, 0.30 + 0.035 * np.sin(u * 30) * (0.5 + 0.5 * v), 1.40 - 1.72 * v], 2), ("cloth", patch[(i // 4 * 2 + k * 5 + (s > 0)) % 6]), up=(0, -1, 0))
    b.tube([(-1.5, 0.30, 1.42), (1.5, 0.30, 1.42)], 0.014, ("brass", None), 8)
    E.put(b, "things")
    s = B()
    for i, (dy, w, h) in enumerate(((-0.012, 0.13, 0.26), (0.014, 0.11, 0.30))):
        c = A((MUG[0] + 0.004, MUG[1] + dy, 0.088))
        s.put([c - (w / 2, 0, 0), c + (w / 2, 0, 0), c + (w / 2 + 0.02, 0, h), c + (-w / 2 + 0.02, 0, h)], np.array([[0, 1, 2, 3]]), ("steam", None), up=(0, -1, 0), uv=[(i + 0.001, 0), (i + 0.999, 0), (i + 0.999, 1), (i + 0.001, 1)])
    only_seen(E.put(s, "steam")).visible_glossy = False


def pole(E, quality):
    """07's PRP_pole, leaning in the back corner between tree and wall."""
    home = E.empty("ATT_windowsill_pole", (2.62, 4.35, FLOOR + 0.953))
    home.rotation_euler = (math.radians(-7), math.radians(9), math.radians(-25))
    from_07(E, quality, "PRP_pole", home)


def presents(E, quality):
    """07's wrapped presents round the small tree and beside the fire, each with its own paper."""
    for i, x, y, z, yaw, k in PRESENTS:
        home = E.empty(f"ATT_windowsill_present_{i:02d}", (x, y, FLOOR + z))
        home.rotation_euler, home.scale = (0, 0, math.radians(yaw)), (k, k, k)
        from_07(E, quality, "PRP_present", home, f"PRP_present_{i:02d}")


def from_07(E, quality, module, home, *asset):
    folder = Path(__file__).resolve().parents[1] / "07"
    if not folder.exists():
        folder = Path(__file__).resolve().parents[2] / "07"                               # when it is built from assets/05/dev
    sys.path.insert(0, str(folder))
    try:
        spec = importlib.util.spec_from_file_location(module.lower() + "_of_07", folder / f"{module}.py")
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        col = m.build(quality, *asset)
        for o in list(col.all_objects):
            for c in list(o.users_collection):
                c.objects.unlink(o)
            E.col.objects.link(o)
            o.name = f"{ASSET_ID}_{o.name}"
            if o.parent is None:
                o.parent = home
        bpy.data.collections.remove(col)
    finally:
        sys.path.remove(str(folder))


def build(quality):
    mats05.STEADY = True
    sill05.make()
    E = Env(ASSET_ID, quality)
    shell(E)
    sill(E)
    fireplace(E)
    cosy(E)
    tree(E)
    window(E)
    night_window(E)
    things(E)
    sill_things(E)
    pole(E, quality)
    presents(E, quality)
    E.empty("ATT_windowsill_globe", (0, 0, 0))
    E.empty("ATT_windowsill_marmalade", (0.02, 0.62, FLOOR))
    E.empty("ATT_windowsill_mug", (*MUG, 0.09))
    from core.meshkit import srgb
    for n, p, e, c, s, k, note in (("fire", (FX, 3.95, FLOOR + 0.45), 40, "#FFB87C", 0.5, 1.0, "in front of the fireplace"), ("candle", (-0.40, 0.08, 0.17), 1.2, "#FFB04A", 0.01, 0.8, "flame on the sill"),
                                   ("tree", (1.25, 3.2, FLOOR + 0.8), 18, "#FFDCA0", 0.5, 0.0, "glow of the small tree"), ("moon", (0, -1.6, 1.1), 14, "#8FB4FF", 1.4, 0.0, "blue light through the window, behind the camera"),
                                   ("frost", (1.30, 4.40, FLOOR + 1.25), 16, "#6FA0FF", 0.5, 0.0, "moonlight through the ice flowers of the back window"),
                                   ("room", (-1.75, 1.55, FLOOR + 1.85), 15, "#7FA8FF", 0.9, 0.0, "moonlight that reaches the left half of the room: teal wall, parcels, blue boards")):
        o = E.empty(f"LGT_windowsill_{n}", p, energy=float(e), size=float(s), note=note)
        o.color = srgb(c)
        if k:
            o["flicker"] = mats05.FLICKER.format(k)                                     # formula in `frame`, about 1.0: the same one that moves the flames
    return E.done(control=False)
