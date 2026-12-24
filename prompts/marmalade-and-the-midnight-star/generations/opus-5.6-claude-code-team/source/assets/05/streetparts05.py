"""What stands outside the shops, small doors for small people, the stalls of the square. Registered with parts05.make(); axes as there."""
import math

import numpy as np

import goods05 as G
import letters05
from goods05 import BRASS, CL, CREAM, DARK, GL, GREEN, OCHRE, PA, RED, TAU
from kit05 import A, Wobble, rot, smooth
from parts05 import EMBLEM, IRON, PAINT, SNOW, STONE, TRIM, WOOD, drift, part
from yardparts05 import pillow

NUT = ("bread", "#5A2A14")


@part
def word(b, q, text, h):
    """Gilded name on the board over a shop window."""
    letters05.word(b, text, h, BRASS, 0.030)


@part
def mousedoor(b, q, style):
    """On a wall: a front door for mice, 0.25 m high, with a lantern, a mat and a letterbox. Origin at the threshold."""
    w, h = 0.125, 0.225
    o = [(-w / 2, 0), (w / 2, 0), (w / 2, h - w / 2)] + [(w / 2 * math.cos(t), h - w / 2 + w / 2 * math.sin(t)) for t in np.linspace(0, math.pi, 9)[1:-1]] + [(-w / 2, h - w / 2)]
    if style == 1:
        o = [(w * 0.56 * math.cos(t), h * 0.47 + h * 0.47 * math.sin(t)) for t in np.linspace(-math.pi / 2, 1.5 * math.pi, 22, endpoint=False)]
    b.prism(o, 0.012, PAINT)
    b.border(o, 0.020, 0.026, TRIM, back=-0.01, bevel=0.004)
    c = [(0.026 * math.cos(t), h * 0.70 + 0.026 * math.sin(t)) for t in np.linspace(0, TAU, 12, endpoint=False)]
    b.fan(c, 0.014, ("lantern", "@"))
    b.border(c, 0.006, 0.018, TRIM, bevel=0.001)
    b.ball((w * 0.30, h * 0.42, 0.017), 0.007, BRASS, 8, 6)
    b.block((0, 0.006, 0.045), (w * 1.7, 0.012, 0.075), STONE, 0.004)
    b.block((0, 0.0145, 0.050), (w * 0.95, 0.005, 0.042), ("cloth", RED), 0.002)
    s = 1 if style else -1
    b.tube([(s * 0.105, 0.185, 0), (s * 0.105, 0.198, 0.022), (s * 0.105, 0.192, 0.036)], 0.0028, IRON, 5)
    with b.frame((s * 0.105, 0.150, 0.036), (1, 0, 0), (0, 0, -1), (0, 1, 0)):
        b.lathe([(0.010, 0.0), (0.014, 0.028)], ("lantern", "@"), seg=6, smooth_=False)
        b.lathe([(0.018, 0.027), (0.004, 0.042)], IRON, seg=6, smooth_=False)
    b.block((-s * 0.112, 0.10, 0.010), (0.034, 0.024, 0.020), PAINT, 0.003)
    with b.frame((0, 0.250, 0.0), (1, 0, 0), (0, 0, -1), (0, 1, 0)):
        b.ball((0, -0.014, 0.0), (0.080, 0.030, 0.014), SNOW, 12, 7)


def heart(b, k, mat, d=0.02):
    t = np.linspace(0, TAU, 26, endpoint=False)
    b.prism(np.c_[0.0625 * 16 * np.sin(t) ** 3, 0.0625 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))] * k, d, mat, 0.004)


def gingerheart(b, q, k=0.11):
    """Hangs from (0, 0, 0), looks to -Y."""
    with b.frame((0, 0, -0.14 - k), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        heart(b, k, ("bread", "#7A3E18"), 0.022)
        t = np.linspace(0, TAU, 30, endpoint=False)
        P = np.c_[0.0625 * 16 * np.sin(t) ** 3, 0.0625 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)), np.full(30, 0.024 / (0.82 * k))] * 0.82 * k
        b.tube(P, 0.0055, GL("#FFFAF0"), 6, closed=True)
        for i in range(5):
            b.ball((0.028 * math.cos(i * TAU / 5), 0.012 + 0.028 * math.sin(i * TAU / 5), 0.026), 0.010, GL(RED if i % 2 else "#FFFAF0"), 7, 5)
    for s in (-1, 1):
        b.tube([(0, -0.012, 0), (s * k * 0.45, -0.012, -0.14 - k * 0.22)], 0.004, CL(RED), 5)


def cone(b, q, c="#D9B77E"):
    """A paper cone of chestnuts, 0.2 m."""
    b.lathe([(0.004, 0), (0.052, 0.155), (0.050, 0.155), (0.04, 0.13)], ("paper", c), seg=14, caps=False)
    for i in range(7):
        a = i * 2.4
        b.ball((0.030 * math.cos(a) * (i > 0), 0.030 * math.sin(a) * (i > 0), 0.152 + 0.010 * (i == 0)), (0.019, 0.019, 0.015), NUT, 8, 6)


def sack(b, q, c="#B8925A", fill=NUT, k=1.0):
    """An open sack, 0.42 m."""
    w = Wobble(5)
    with b.at(scale=k):
        b.lathe([(0.15, 0), (0.20, 0.05), (0.205, 0.18), (0.165, 0.32), (0.185, 0.36), (0.195, 0.345), (0.16, 0.31)], ("cloth", c), seg=20, wob=lambda a, z: 1 + 0.05 * w(np.cos(a) * 2.5, np.sin(a) * 2.5, np.full(np.shape(a), z * 5)), caps=False)
        for i in range(24):
            a, r = i * 2.4, 0.030 * math.sqrt(i)
            b.ball((r * math.cos(a), r * math.sin(a), 0.355 - 1.3 * r * r), (0.027, 0.027, 0.021), fill, 7, 5)


def copper(b, q, k=1.0, glow=None, lit=0.33):
    """A big kettle of hot punch with a ladle."""
    with b.at(scale=k):
        b.lathe([(0.10, 0), (0.17, 0.03), (0.205, 0.13), (0.195, 0.24), (0.215, 0.255), (0.215, 0.268), (0.185, 0.262), (0.18, 0.22)], ("metal", "#B5633A"), seg=26, caps=False)
        b.lathe([(0.185, 0.225), (0.002, 0.232)], GL("#6A1020"), seg=26, caps=False)
        for s in (-1, 1):
            b.tube([(s * 0.20, -0.05, 0.20), (s * 0.255, -0.03, 0.21), (s * 0.255, 0.03, 0.21), (s * 0.20, 0.05, 0.20)], 0.011, BRASS, 7)
        for i in range(4):
            a = 0.7 + i * 1.6
            b.lathe([(0.034, -0.004), (0.034, 0.005)], GL("#E08A22"), (0.10 * math.cos(a), 0.10 * math.sin(a), 0.235), 14)
        b.tube([(0.06, 0.02, 0.20), (0.12, 0.05, 0.40), (0.15, 0.07, 0.47), (0.17, 0.08, 0.455)], 0.009, BRASS, 7)


def brazier(b, q, lit, c=(0, 0, 0)):
    """Iron pan on coals, full of chestnuts."""
    with b.at(c):
        b.lathe([(0.12, 0.0), (0.13, 0.04), (0.175, 0.06), (0.20, 0.13), (0.215, 0.135), (0.20, 0.12)], IRON, seg=20)
        for i in range(10):
            a = TAU * i / 10
            b.block((0.168 * math.cos(a), 0.168 * math.sin(a), 0.052), (0.022, 0.030, 0.026), ("fire", "#FF6A1E"), 0.003, R=rot(z=math.degrees(a) + 90), lit=lit)
        b.lathe([(0.003, 0.118), (0.19, 0.124)], ("fire", "#FF6A1E", 0.35), seg=18, caps=False, lit=lit)
        r = np.random.default_rng(7)
        for i in range(34):
            a, d = i * 2.4, 0.031 * math.sqrt(i)
            b.ball((d * math.cos(a), d * math.sin(a), 0.140 + r.uniform(0, 0.012)), (0.024, 0.024, 0.019), NUT, 7, 5, )


@part
def outside(b, q, shop):
    """In front of a shop: about 1 m wide, 0.45 m deep, back against the foot of the window; front to -Y."""
    r = np.random.default_rng(len(shop) * 7 + ord(shop[0]))
    put = lambda fn, x, y, z=0.0, yaw=0.0, **k: _at(b, q, fn, x, y, z, yaw, k)
    if shop in ("teahouse", "hats", "music", "clocks"):                                           # a board on two legs with a picture of the trade
        with b.at((0, 0.06, 0)):
            for s in (-1, 1):
                b.bar([(0, s * 0.15, 0.0), (0, s * 0.02, 0.62)], (1, 0, 0), (0, 1, 0.2), 0.46, 0.026, WOOD, 0.008)
            with b.at((0, -0.160, 0.02), rot(x=-12)):
                b.block((0, 0, 0.33), (0.38, 0.018, 0.48), PAINT, 0.006)
                with b.frame((0, -0.010, 0.33), (0.33, 0, 0), (0, 0, 0.33), (0, -1, 0)):
                    _emblem(b, dict(teahouse="teapot", hats="hat", music="note", clocks="clock")[shop])
            pillow(b, q, 0.52, 0.17, 0.10, (0, 0, 0.605), 5)
    elif shop == "boots":
        put(G.boot, -0.18, -0.02, 0.0, 25, k=1.5, c="#C2303A"), put(G.boot, 0.12, 0.04, 0.0, -12, k=1.5, c="#C2303A")
        for x, y in ((-0.18, -0.02), (0.12, 0.04)):
            b.ball((x, y + 0.03, 0.445), (0.085, 0.085, 0.035), SNOW, 10, 6)
        put(G.crate, 0.50, 0.04, 0.0, 8)
        for i in range(3):
            put(G.boot, 0.40 + 0.10 * i, 0.04, 0.03, 90 + 5 * i, k=0.8, c=(RED, GREEN, OCHRE)[i])
    elif shop == "postoffice":
        put(G.letterbox, -0.42, 0.02, 0.0, 6, k=1.75)
        b.lathe([(0.29, 1.0), (0.30, 1.03), (0.24, 1.09), (0.02, 1.13)], SNOW, (-0.42, 0.02, 0.0), 18, wob=lambda a, z: 1 + 0.03 * np.sin(3 * a), caps=False)
        for i, (x, y, z, c, s) in enumerate(((0.08, 0.05, 0, "#FF8FB6", (0.42, 0.34, 0.26)), (0.46, 0.02, 0, "#3B8CF0", (0.30, 0.30, 0.22)), (0.10, 0.05, 0.26, "#4FCBB0", (0.32, 0.26, 0.18)), (0.45, 0.04, 0.22, "#FFD45A", (0.22, 0.20, 0.14)))):
            put(G.parcel, x, y, z, 9 * (-1) ** i, c=c, size=s, rib=(RED, CREAM, RED, GREEN)[i])
    elif shop == "cheese":
        put(G.crate, 0.22, 0.03, 0, -6, size=(0.60, 0.40, 0.24))
        for x, z, c in ((0.10, 0.10, "#E8B04A"), (0.34, 0.10, "#C8442E"), (0.22, 0.23, "#EBC878")):
            put(G.cheese, x, 0.03, z, 20, c=c, r=0.17, h=0.12, cut=c != "#C8442E")
        for x, k in ((-0.30, 1.0), (-0.52, 0.8)):
            with b.at((x, 0.02, 0), scale=k):
                b.lathe([(0.115, 0), (0.12, 0.01), (0.12, 0.33), (0.075, 0.42), (0.070, 0.47), (0.095, 0.48), (0.095, 0.505), (0.03, 0.52)], ("metal", "#A9B4C6"), seg=18)
                b.lathe([(0.10, 0.50), (0.09, 0.55), (0.03, 0.585), (0.002, 0.59)], SNOW, seg=14)
    elif shop == "books":
        put(G.crate, 0, 0.03, 0, 4, size=(0.90, 0.36, 0.26))
        x = -0.38
        while x < 0.34:
            t, h = r.uniform(0.045, 0.075), r.uniform(0.27, 0.36)
            with b.at((x + t / 2, 0.02, 0.03 + h / 2), rot(y=r.uniform(-5, 5), x=-8)):
                c = (RED, GREEN, "#2F78E4", OCHRE, "#D62A72", "#8654EA")[int(r.integers(0, 6))]
                b.block((0, 0, 0), (t, 0.24, h), CL(c), 0.008)
                b.block((0, 0.006, 0.004), (t - 0.014, 0.236, h - 0.002), ("paper", "#F0E3C4"), 0.002)
                for z in (-0.3, 0.3):
                    b.block((0, -0.120, z * h), (t + 0.002, 0.004, 0.012), BRASS, 0.001)
            x += t + 0.006
    elif shop == "wool":
        put(G.crate, 0, 0.02, 0, -3, size=(0.86, 0.40, 0.24))
        for i in range(9):
            put(G.yarn, -0.32 + 0.16 * (i % 5) + 0.08 * (i > 4), -0.06 + 0.13 * (i % 2), 0.10 + 0.13 * (i > 4), 40 * i, c=(RED, CREAM, OCHRE, "#14A2AC", "#D62A72", GREEN, "#8654EA", "#FF8FA6", "#2F78E4")[i], k=0.95)
    elif shop in ("toys", "sleighs", "skates"):
        with b.at((0, 0.02, 0), rot(z=88 if shop != "skates" else 94)):
            _sledge(b, q, dict(toys=RED, sleighs=GREEN, skates="#2F78E4")[shop])
        if shop == "toys":
            put(G.bear, 0.05, 0.02, 0.255, 0, k=1.25)
            put(G.parcel, -0.30, 0.02, 0.255, 8, c="#4FCBB0", size=(0.24, 0.22, 0.17))
        elif shop == "sleighs":
            put(G.parcel, 0.15, 0.02, 0.255, 8, size=(0.30, 0.26, 0.20)), put(G.parcel, -0.20, 0.02, 0.255, -8, c="#3B8CF0", rib=CREAM, size=(0.24, 0.24, 0.16))
        else:
            with b.at((0.08, 0.02, 0.255)):
                pillow(b, q, 0.6, 0.34, 0.07, (0, 0, 0), 8)
    elif shop == "sweets":
        for x, y in ((-0.40, 0.03), (0.40, 0.03)):
            put(G.cane, x, y, 0, 0 if x < 0 else 180, k=2.0)
            b.lathe([(0.24, -0.02), (0.13, 0.07), (0.04, 0.10)], SNOW, (x, y, 0), 14, caps=False)
        put(G.jar, 0.0, 0.03, 0.22, 0, k=1.15), put(G.crate, 0, 0.03, 0, 0, size=(0.42, 0.34, 0.22))
        b.block((0, 0.03, 0.215), (0.42, 0.34, 0.02), WOOD, 0.004)
    elif shop in ("candles", "lanterns"):                                                          # light on the snow: glass lanterns with candles
        for x, y, k, c in ((-0.34, 0.05, 1.25, "#2B2D35"), (-0.02, 0.10, 0.85, RED), (0.20, -0.02, 1.0, "#2B2D35"), (0.46, 0.06, 1.45, GREEN)):
            with b.at((x, y, 0), rot(z=17 * k + 30), scale=k):
                b.block((0, 0, 0.015), (0.20, 0.20, 0.03), ("metal", c), 0.004)
                for i in (-1, 1):
                    for j in (-1, 1):
                        b.bar([(i * 0.085, j * 0.085, 0.03), (i * 0.085, j * 0.085, 0.30)], (1, 0, 0), (0, 1, 0), 0.014, 0.014, ("metal", c), 0.002)
                b.loft([[(i * s, j * s, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, z in ((0.115, 0.30), (0.105, 0.325), (0.035, 0.40))], ("metal", c))
                b.lathe([(0.105, 0.325), (0.075, 0.385), (0.02, 0.425)], SNOW, seg=12, caps=False)
                b.tube([(0.035 * math.cos(t), 0, 0.415 + 0.045 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], 0.005, IRON, 5)
                b.lathe([(0.036, 0.03), (0.036, 0.13), (0.028, 0.138), (0.002, 0.134)], ("wax", "#F3E6C8"), seg=12)
                b.lathe([(0.003, 0.140), (0.016, 0.165), (0.011, 0.195), (0.001, 0.235)], ("lantern", "@"), seg=8, caps=False)
    elif shop == "fish":
        with b.at((0.18, 0.02, 0.0)):
            G.crate(b, q, (0.74, 0.42, 0.26))
            with b.at((0, 0, 0.17)):
                G.crushed(b, 0, 0.68, 0.38, 0.06)
        for i in range(4):
            put(G.fish, 0.18 + 0.02 * i, 0.12 - 0.075 * i, 0.215 + 0.012 * (i % 2), 6 * (-1) ** i, c=("#5FB6F4", "#8FB0A8", "#C87A5A", "#5FB6F4")[i], k=1.0)
        b.lathe([(0.15, 0.0), (0.18, 0.13), (0.187, 0.25), (0.18, 0.37), (0.15, 0.48), (0.13, 0.48), (0.13, 0.43), (0.002, 0.43)], WOOD, (-0.42, 0.03, 0), 18)
        for z in (0.09, 0.40):
            b.lathe([(0.172, z - 0.018), (0.180, z - 0.016), (0.180, z + 0.016), (0.172, z + 0.018)], IRON, (-0.42, 0.03, 0), 18, caps=False)
        with b.at((-0.42, 0.03, 0.42), rot(x=0, y=-70, z=40)):
            G.fish(b, q, "#5FB6F4", 0.75)
    elif shop == "pies":
        b.block((0, 0.03, 0.44), (0.92, 0.42, 0.035), WOOD, 0.008)
        for x in (-0.36, 0.36):
            b.block((x, 0.03, 0.21), (0.05, 0.34, 0.43), WOOD, 0.008)
        for x, y, c in ((-0.26, 0.02, "#C98A3C"), (0.20, 0.04, "#B8722E")):
            put(G.pie, x, y, 0.457, 20, k=1.0, c=c)
        put(G.loaf, 0.0, -0.02, 0.457, 60, k=0.7), put(G.crate, 0.02, 0.03, 0.0, 5, size=(0.50, 0.32, 0.20))
        for i in range(3):
            put(G.loaf, -0.10 + 0.12 * i, 0.03, 0.08, 85, k=0.85)
    elif shop == "wreaths":
        for x, k in ((-0.42, 1.15), (0.0, 0.85), (0.38, 1.3)):
            put(G.minitree, x, 0.03, 0, 40 * k, k=k, star=k > 1)
    elif shop == "inn":
        put(G.keg, -0.10, 0.02, 0, 0, k=1.25)
        b.lathe([(0.20, 0.0), (0.245, 0.18), (0.255, 0.34), (0.245, 0.50), (0.20, 0.68)], WOOD, (0.46, 0.02, 0), 18)
        for z in (0.12, 0.56):
            b.lathe([(0.230, z - 0.02), (0.244, z - 0.018), (0.244, z + 0.018), (0.230, z + 0.02)], IRON, (0.46, 0.02, 0), 18, caps=False)
        put(G.mug, 0.40, -0.04, 0.68, 20, k=1.25), put(G.mug, 0.54, 0.05, 0.68, -60, k=1.25, c=RED)
        with b.at((-0.10, 0.0, 0.50)):
            pillow(b, q, 0.30, 0.50, 0.08, (0, -0.02, 0.05), 11)


def _at(b, q, fn, x, y, z, yaw, k):
    with b.at((x, y, z), rot(z=yaw)):
        fn(b, q, **k)


def _sledge(b, q, c):
    from yardparts05 import sledge_
    sledge_(b, q, c)


def _emblem(b, name):
    """The sign of the shop, painted on a board: thin layers in its own colours."""
    from parts05 import SHINE, _side
    for i, s in enumerate(EMBLEM[name]):
        k, mat, dp = s[0], ("paint", "#FFF3DE" if s[-1] == SHINE else s[-1]), 0.010 + 0.0016 * i
        t = np.linspace(0, TAU, 24, endpoint=False)
        if k == "wreath":
            b.border(np.c_[0.24 * np.cos(t), 0.24 * np.sin(t)], 0.19, 0.012, ("paint", "#17A066"), bevel=0.002)
            for j in range(9):
                b.prism(np.c_[0.34 * math.sin(j * TAU / 9) + 0.055 * np.cos(t), 0.34 * math.cos(j * TAU / 9) + 0.055 * np.sin(t)], 0.018, ("paint", ("#E8263E", "#FFC03A", "#FFF3DE")[j % 3]), 0.0)
        elif k == "e":
            b.prism(np.c_[s[1] + s[3] * np.cos(t), s[2] + s[4] * np.sin(t)], dp, mat, 0.0)
        elif k == "h":
            from goods05 import ornament
            with b.at((s[1], s[2], 0)):
                ornament(b, "heart", s[3], mat, dp)
        elif k == "p":
            b.prism(s[1], dp, mat, 0.0)
        else:
            p = A(s[1])
            b.bar(np.c_[p, np.full(len(p), dp / 2)], _side(p), (0, 0, 1), 2 * s[2], dp, mat, 0.002)


# ------------------------------------------------------------------ the stalls of the square
def goods(b, q, name, lit=0.14):
    """On the counter of parts05.stall (top at z = 0.99, x -1.2 to 1.2, y -0.68 to 0.0) and on a rail under the awning (y = -0.55, z = 2.0)."""
    z, put = 0.99, lambda fn, x, y, z=0.99, yaw=0.0, **k: _at(b, q, fn, x, y, z, yaw, k)
    if name == "chestnuts":
        brazier(b, q, lit, (0.0, -0.36, z))
        with b.at((0.62, -0.34, z)):
            sack(b, q)
        with b.at((1.00, -0.30, z)):
            sack(b, q, "#3B8CF0", ("bread", "#A8642A"), 0.85)
        b.block((-0.72, -0.36, z + 0.07), (0.70, 0.26, 0.025), WOOD, 0.006)
        for i in range(8):
            put(cone, -0.99 + 0.18 * (i % 4), -0.43 + 0.14 * (i // 4), z + 0.03, 0, c=("#D9B77E", "#F0405A")[i % 2])
    elif name == "toys":
        put(G.horse, 0.0, -0.32, z, 0, k=1.25), put(G.bear, -0.62, -0.32, z, 15, k=1.5), put(G.bear, -0.98, -0.25, z, 30, k=1.1, c="#D8B98A"), put(G.train, 0.72, -0.50, z, 0, k=1.0)
        put(G.drum, 1.0, -0.20, z, 0, k=1.0), put(G.blocks, -0.38, -0.56, z, 0, k=1.0), put(G.drum, 0.62, -0.16, z, 0, c="#2F78E4", k=0.8)
        for i, x in enumerate((-1.0, -0.55, 0.50, 0.95)):
            b.tube([(x, -0.55, 2.0), (x, -0.55, 1.82)], 0.003, CL(CREAM), 4)
            put(G.ball, x, -0.55, 1.66, 40 * i, c=(RED, GREEN, OCHRE, "#2F78E4")[i], k=0.75)
    elif name == "gingerbread":
        put(G.gingerhouse, 0.0, -0.34, z, 8, k=1.15), put(G.gingerhouse, -0.82, -0.28, z, 28, k=0.8), put(G.jar, 0.48, -0.40, z), put(G.jar, 0.70, -0.28, z, c=GREEN), put(G.jar, 0.90, -0.42, z, c=OCHRE)
        for i in range(4):
            put(G.pretzel, -0.52 + 0.01 * i, -0.60 + 0.055 * i, z, 0, k=0.62)
        for i, x in enumerate((-1.05, -0.72, -0.39, 0.39, 0.72, 1.05)):
            put(gingerheart, x, -0.55, 2.0, 5 * (-1) ** i, k=(0.105, 0.085)[i % 2])
    elif name == "candles":
        put(G.candlearch, 0.0, -0.30, z, 0, k=1.0, lit=lit)
        for i, (x, y, h) in enumerate(((-0.70, -0.45, 0.24), (-0.86, -0.25, 0.34), (-1.05, -0.40, 0.18), (0.70, -0.45, 0.20), (0.88, -0.22, 0.32), (1.06, -0.42, 0.26))):
            put(G.candle, x, y, z, 0, c=(RED, "#F3E6C8", GREEN)[i % 3], h=h, lit=lit, r=0.028)
        for i, x in enumerate((-0.95, -0.45, 0.45, 0.95)):
            b.tube([(x, -0.55, 2.0), (x, -0.55, 1.86)], 0.003, IRON, 4)
            put(G.paperstar, x, -0.55, 1.74, 0, c=("#FFB45A", "#FF7A5A")[i % 2], k=0.62, lit=lit)
    elif name in ("lanterns", "stars"):                                       # the two on the far side of the square: seen behind Marmalade in SH020, far out of focus, so light and colour first
        b.block((0, 0.93, 1.35), (2.42, 0.05, 1.75), ("paint", "#3D49C8" if name == "lanterns" else "#0C96B2"), 0.01)                  # a wall behind it catches the light
        w = np.linspace(-0.98, 0.98, 5)
        for i, x in enumerate(w):
            c, k = (("#FFC03A", "#FF4F9A", "#FFD76A", "#2CD0D8", "#FF5A4A") if name == "lanterns" else ("#FFD04A", "#FF6AB0", "#FFE08A", "#7AB6FF", "#FFC03A"))[i], (0.17, 0.14, 0.19, 0.14, 0.17)[i]
            zc = 1.62 - 0.05 * (i % 2)
            b.tube([(x, -0.48, 2.03), (x, -0.48, zc + k)], 0.004, IRON, 4)
            if name == "stars":
                put(G.paperstar, x, -0.48, zc, 0, c=c, k=1.0 + 0.2 * (i % 2 == 0), lit=lit, glow="paperglow")
                continue
            t = np.linspace(0.18, math.pi - 0.18, 9)
            b.lathe([(k * math.sin(v) * (1 + 0.05 * (-1) ** j), -k * 1.12 * math.cos(v)) for j, v in enumerate(t)], ("paperglow", c), (x, -0.48, zc), 14, lit=lit)
            for s in (-1, 1):
                b.lathe([(0.045, s * k * 1.10 - 0.012), (0.045, s * k * 1.10 + 0.012)], WOOD, (x, -0.48, zc), 8)
        for i in range(6):                                                    # small ones on the counter
            x, y, h = -1.02 + 0.41 * i, -0.36 + 0.10 * (-1) ** i, (0.16, 0.22, 0.13, 0.18, 0.24, 0.15)[i]
            b.lathe([(0.058, 0), (0.070, h * 0.5), (0.055, h)], ("paperglow", ("#FFC04A", "#FF5AA0", "#4AD8D0")[i % 3]), (x, y, z), 10, lit=lit)
            b.lathe([(0.062, h), (0.060, h + 0.02), (0.02, h + 0.035)], IRON, (x, y, z), 10)
    else:
        put(copper, -0.30, -0.34, z, 20, k=1.15), put(G.keg, 0.42, -0.30, z, 0, k=0.95)
        for i in range(7):
            put(G.mug, (-0.98, -0.82, -0.90, 0.80, 0.94, 1.08, 0.88)[i], (-0.50, -0.42, -0.22, -0.52, -0.40, -0.52, -0.26)[i], z, 50 * i, k=1.05, c=(RED, GREEN, OCHRE, RED, "#2F78E4", CREAM, OCHRE)[i])
    if name in ("toys", "gingerbread", "candles", "lanterns", "stars"):
        b.bar([(-1.24, -0.55, 2.01), (1.24, -0.55, 2.01)], (0, 1, 0), (0, 0, 1), 0.02, 0.02, WOOD, 0.004)
