"""ENV_square: cobbles at Z = 0 inside radius 22, bandstand, stalls, benches, a low wall. Nothing stands inside r = 19.2 round the tree (dance, orbit of SH120), and the
flight of SH110 (x 5 to 10, y -21 to -5) stays empty."""
import json
import math
from pathlib import Path

import numpy as np

import goods05
import layout05 as L
from core import world as W
from env05 import Env
from inst05 import facing
from kit05 import A, B, Wobble, smooth
import floor05

ASSET_ID = "ENV_square"
DEPS = [str(p.relative_to(floor05.ROOT)).replace("\\", "/") for p in (floor05.path("square"), floor05.path("square").with_name(floor05.path("square").stem + "_mid.png"), Path(__file__).resolve().parent / "snowtop.json")]
BS = L.BANDSTAND
WALL_R = 23.1
# where the low wall is open, degrees round the square: Main Street with bakery and drift, the clock tower, paths between the houses
OPEN = ((-40, 34), (167, 193), (-91, -77), (76, 90), (-134, -122), (118, 130))


def ground(E):
    b, w = B(), Wobble(51)
    r = np.linspace(0.02, W.SQUARE_RADIUS, 26)
    a = np.linspace(0, 2 * math.pi, 145)
    R, T = np.meshgrid(r, a, indexing="ij")
    q = floor05.SQUARE
    X, Y = R * np.sin(T), -R * np.cos(T)
    Z = 0.004 * w(X * 0.5, Y * 0.5, 0 * X) * smooth(21.8, 19, R) - 0.004
    b.sheet(np.stack([X, Y, Z], 2), ("floor", "square" if E.q else "square_low"), uv=np.stack([(X + q) / (2 * q), (Y + q) / (2 * q)], 2).reshape(-1, 2))
    # rim of swept snow over the seam to the terrain, open where Main Street comes in
    d = np.degrees(np.arctan2(np.sin(a), np.cos(a)))
    k = np.clip((np.abs(d) - 13.0) / 3.0, 0, 1)
    rows = []
    for rr, h in ((21.45, -0.02), (21.60, 0.35), (21.80, 0.9), (22.05, 1.0), (22.35, 0.6), (22.6, -0.25)):
        z = 0.085 * h * (1 + 0.5 * w(np.sin(a) * 9, np.cos(a) * 9, 0 * a)) * k - 0.02 * (1 - k)
        q = rr + 0.06 * w(np.sin(a) * 7, np.cos(a) * 7, 0 * a + 3)
        rows.append(np.stack([q * np.sin(a), -q * np.cos(a), z], 1))
    b.sheet(rows, ("snow", None))
    # the ring for the dancers: a band of darker stones, flush
    E.put(b, "ground")


def bandstand(E):
    from lib import stage                                  # 10's marks; only this file depends on them
    b, n = B(), 8
    yaw = math.degrees(W.yaw_to((BS["x"], BS["y"]), (0, 0)))
    wood, white, red, snow = ("wood", None), ("paint", L.PAINT["cream"]), ("paint", L.PAINT["red"]), ("snow", None)
    t = np.radians(np.arange(n) * 360 / n + 22.5)
    P = lambda r, z: np.c_[r * np.cos(t), r * np.sin(t), np.full(n, z)]
    zf, r = BS["floor"], np.random.default_rng(18)
    top = zf + 2.9
    # foot: painted boards standing side by side, a rail above them, and the snow that has blown against it
    b.loft([P(BS["r"] - 0.03, -0.3), P(BS["r"] - 0.03, 0.44)], ("dark", None))
    for i in range(n):
        p, q = P(BS["r"], 0)[i], P(BS["r"], 0)[(i + 1) % n]
        d = (q - p) / np.linalg.norm(q - p)
        o = np.cross(d, (0, 0, 1))
        m = 9
        for k in range(m):
            c = p + (q - p) * (k + 0.5) / m
            b.bar([c + (0, 0, -0.2), c + (0, 0, 0.43)], d, o, np.linalg.norm(q - p) / m - 0.010, 0.036 + r.uniform(0, 0.008), white, 0.006)
        b.bar([p * 1.012 + (0, 0, 0.415), q * 1.012 + (0, 0, 0.415)], o, (0, 0, 1), 0.07, 0.07, red, 0.012)
    rim = np.linspace(0, 2 * math.pi, 48, endpoint=False)
    oct_ = 1 / np.maximum.reduce([np.cos(rim - k * math.pi / 4) for k in range(8)]) * math.cos(math.pi / 8)      # radius of the octagon in this direction, corner = 1
    w = Wobble(9)
    C, S = np.cos(rim), np.sin(rim)
    ring_ = []                                             # outside nearly round, against the boards an octagon
    for rr, z, e, o in ((3.12, -0.03, 0.08, 0.35), (2.98, 0.06, 0.05, 0.5), (2.82, 0.14, 0.02, 0.8), (2.62, 0.18, 0, 1)):
        q = rr * (oct_ * o + 0.965 * (1 - o)) + e * w(C * 2, S * 2, 0 * C)
        ring_.append(np.c_[q * C, q * S, z * (1 + 0.6 * w(C * 1.6, S * 1.6, 0 * C + 4))])
    b.loft(ring_, snow, caps=False, smooth_=True)
    # the floor: planks towards the tree, worn, their ends under a border
    R_, ap = BS["r"] + 0.12, (BS["r"] + 0.12) * math.cos(math.pi / 8)
    b.loft([P(R_ - 0.04, 0.42), P(R_ - 0.04, zf - 0.030)], ("dark", None))
    m = 25
    for k in range(m):
        x0, x1 = -ap + 2 * ap * k / m, -ap + 2 * ap * (k + 1) / m
        y = min(ap, ap * math.sqrt(2) - max(abs(x0), abs(x1))) - 0.02
        cut = r.uniform(-0.55, 0.55) * y
        for a_, c_ in ((-y, cut), (cut, y)):
            b.bar([((x0 + x1) / 2, a_ + 0.003, zf - 0.016), ((x0 + x1) / 2, c_ - 0.003, zf - 0.016)], (1, 0, 0), (0, 0, 1), x1 - x0 - 0.008, 0.032, ("wood", ("#8A6444", "#7F5A3C", "#94704E", "#86603F")[int(r.integers(0, 4))]), 0.004)
    b.border(P((ap - 0.21) / math.cos(math.pi / 8), 0)[:, :2], 0.257, zf + 0.003, wood, back=zf - 0.073, bevel=0.014)      # wide enough for the steps of the plank ends on the slanted sides
    # posts with foot and collar, curved braces under the beam
    Q = P(2.5, 0)
    for i in range(n):
        p = Q[i]
        o = p / np.linalg.norm(p)
        side = np.cross((0, 0, 1), o)
        for z0, z1, k, mat in ((zf - 0.02, zf + 0.20, 0.21, red), (zf + 0.20, top + 0.1, 0.135, white), (zf + 1.02, zf + 1.09, 0.175, red), (top - 0.62, top - 0.55, 0.175, red)):
            b.bar([p + (0, 0, z0), p + (0, 0, z1)], side, o, k, k, mat, 0.02)
        for e in (Q[(i + 1) % n], Q[i - 1]):
            d = (e - p) / np.linalg.norm(e - p)
            u = np.linspace(0, math.pi / 2, 6)
            b.bar([p + d * (0.05 + 0.50 * (1 - math.cos(a))) + (0, 0, top - 0.52 + 0.50 * math.sin(a)) for a in u], np.cross(d, (0, 0, 1)), [np.cross(np.cross(d, (0, 0, 1)), d * math.sin(a) + A((0, 0, math.cos(a)))) for a in u], 0.055, 0.075, white, 0.010)
    # railing: two rails, turned balusters, a roll of snow; open towards the tree
    for i in range(n):
        p, q = Q[i], Q[(i + 1) % n]
        m = (p + q) / 2
        if m[1] < -0.9:
            continue
        d = (q - p) / np.linalg.norm(q - p)
        o = np.cross((0, 0, 1), d)
        for z, k in ((0.16, 0.07), (0.80, 0.085)):
            b.bar([p + (0, 0, zf + z), q + (0, 0, zf + z)], o, (0, 0, 1), k, 0.06, white, 0.012)
        for k in range(9):
            c = p + (q - p) * (k + 1) / 10
            b.lathe([(0.018, 0.18), (0.026, 0.24), (0.034, 0.34), (0.026, 0.44), (0.017, 0.50), (0.026, 0.56), (0.020, 0.66), (0.024, 0.78)], white, c + (0, 0, zf), 8, caps=False)
        u = np.linspace(0.04, 0.96, 9)
        b.tube([p + (q - p) * a + (0, 0, zf + 0.84 + 0.012 * w(a * 6, i, 0)) for a in u], [0.030 + 0.030 * min(1, 5 * a, 5 * (1 - a)) * (1 + 0.3 * w(a * 5, i, 3)) for a in u], snow, 9)
    # beam, ceiling, and the hat of slates under its snow
    b.loft([P(2.62, top), P(2.66, top + 0.22)], white)
    b.border(P(2.64, 0)[:, :2], 0.05, top + 0.075, red, back=top + 0.015, bevel=0.01)
    hat = [(3.25, top + 0.12), (2.7, top + 0.50), (1.8, top + 1.00), (0.95, top + 1.62), (0.35, top + 2.25), (0.06, top + 2.6)]
    b.loft([P(rr, z) for rr, z in [(2.6, top + 0.12)] + hat], ("roof", L.ROOF["plum"]), lit=L.lit_at(L.BANDSTAND["x"], L.BANDSTAND["y"]))
    H = A(hat)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(H, axis=0), axis=1))]
    N_ = 96 if E.q else 48
    rim = np.linspace(0, 2 * math.pi, N_ + 1) + math.pi / 8                              # open, its seam lies on a hip: the pattern of the slates does not run back round the roof in one strip
    oct_ = 1 / np.maximum.reduce([np.cos(rim - k * math.pi / 4) for k in range(10)]) * math.cos(math.pi / 8)
    C, S = np.cos(rim), np.sin(rim)
    hip = 1 - np.abs(np.degrees(rim) % 45 - 22.5) / 22.5                                 # 1 on the hips, 0 in the middle of a side
    rows, uv, tip = [], [], []
    lip = 0.10 * w(C * 2.2, S * 2.2, 0 * C + 2)
    for rr, z in ((3.05, 0.10), (3.26, 0.03), (3.40, 0.05), (3.45, 0.16), (3.36, 0.29)):                  # the edge hangs over, thick and uneven
        rows.append((rr, top + z, 1.0, 0.0))
    for g in np.linspace(0.32, s[-1], 26 if E.q else 14):
        rows.append((np.interp(g, s, H[:, 0]), np.interp(g, s, H[:, 1]), 0.0, g))
    out = []
    for rr, z, edge, g in rows:
        k = float(smooth(0.5, 1.3, g))
        wob, ton = w(C * 1.7, S * 1.7, 0 * C + g * 0.7), np.clip(w(C * 2.7, S * 2.7, 0 * C + 9 + g * 0.25), -1, 1)
        thin = np.clip(0.05 + 0.62 * w(C * 1.5, S * 1.5, 0 * C + g * 0.6 + 20) + 0.35 * float(smooth(1.6, 3.4, g)) - 0.35 * ton + 0.25 * hip, 0, 1) * k
        deep = (0.17 - 0.12 * thin + 0.05 * wob) * (1 - edge) * float(smooth(3.95, 3.3, g) * 0.7 + 0.3)
        q = rr * oct_ * (1 + 0.012 * wob) + lip * edge * 0.5
        out.append(np.c_[q * C, q * S, z + deep + lip * edge * 0.8 + (1 - edge) * (1 - k) * 0.04 * wob])
        uv.append(np.c_[np.full(N_ + 1, z * 1.2), rim * rr * 0.62 + 40.0])
        tip.append(thin)
    b.loft(out, ("roofsnow", L.ROOF["plum"]), lit=L.lit_at(L.BANDSTAND["x"], L.BANDSTAND["y"]), caps=False, smooth_=True, closed=False, uv=np.concatenate(uv), tip=np.concatenate(tip))
    b.lathe([(0.10, top + 2.62), (0.13, top + 2.74), (0.05, top + 2.86), (0.03, top + 3.02)], ("brass", None), seg=14)
    b.ball((0, 0, top + 3.08), 0.085, ("brass", None), 14, 10)
    for i in range(26):                                     # icicles
        a = 2 * math.pi * (i + r.uniform(0.1, 0.9)) / 26
        k = 1 / max(math.cos(a - j * math.pi / 4) for j in range(8)) * math.cos(math.pi / 8)
        l_, y_ = r.uniform(0.10, 0.30), math.radians(yaw)
        x, y = 3.33 * k * math.cos(a), 3.33 * k * math.sin(a)
        E.inst.add(("icicle", i % 3), (BS["x"] + x * math.cos(y_) - y * math.sin(y_), BS["y"] + x * math.sin(y_) + y * math.cos(y_), top + 0.10), None, (0.6 + l_, 0.6 + l_, l_), own=0.5)
    # two steps, trodden in the middle
    for z, y, dp in ((0.36, -2.80, 0.46), (0.18, -3.18, 0.42)):
        b.block((0, y, z / 2 - 0.06), (1.86, dp - 0.06, z - 0.02), white, 0.012)
        for k in (-1, 1):
            b.bar([(-0.97, y + k * (dp / 4), z - 0.02), (0.97, y + k * (dp / 4), z - 0.02)], (0, 1, 0), (0, 0, 1), dp / 2 - 0.008, 0.045, wood, 0.010)
            b.block((k * 0.76, y - 0.01, z + 0.025), (0.40, dp - 0.05, 0.085), snow, 0.038, smooth_=True)
    g = []                                                 # a garland from post to post
    for i in range(n + 1):
        p = Q[i % n] * (1.045, 1.045, 1)
        if g:
            m = (g[-1] + (p[0], p[1], top - 0.10)) / 2 - (0, 0, 0.26)
            g.append(m)
        g.append(A((p[0], p[1], top - 0.10)))
    goods05.garland(b, E.q, g, 0.085, seed=61, dense=3.0)
    E.put(b, "bandstand", origin=(BS["x"], BS["y"], 0), yaw=yaw)
    z = BS["floor"]
    for i in range(n):                                      # bulbs under the eaves
        for k in range(4):
            u = Q[i] + (Q[(i + 1) % n] - Q[i]) * (k + 0.5) / 4
            a = math.radians(yaw)
            x, y = u[0] * 1.07, u[1] * 1.07
            x, y = BS["x"] + math.cos(a) * x - math.sin(a) * y, BS["y"] + math.sin(a) * x + math.cos(a) * y
            E.inst.add(("bulb",), (x, y, top + 0.06), None, 0.75, glow=L.GLOWS[("pink", "teal", "pink", "gold")[k % 4]], lit_at=L.lit_at(x, y, 0.001 * k))
    for who, (x, y) in stage.BAND.items():
        assert math.hypot(x - BS["x"], y - BS["y"]) < 2.3, f"{who} does not fit on the bandstand"
        E.empty(f"ATT_bandstand_{who.replace('CHR_', '')}", (x, y, z), math.degrees(W.yaw_to((x, y), (0, 0))))


def awning_bulbs(E, x, y, yaw, k):
    """Coloured bulbs along the front edge of a stall's awning: from afar, and out of focus behind a face, a stall is a row of sweets."""
    a, r = math.radians(yaw), np.random.default_rng(700 + k)
    C = [L.GLOWS[c] for c in (("pink", "teal", "gold"), ("green", "red", "gold"), ("blue", "pink", "gold"), ("violet", "gold", "teal"))[k % 4]]
    for i in range(10):
        u, v = -1.44 + 0.32 * i, -1.09
        p = (x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), 2.072)
        E.inst.add(("bulb",), p, None, 0.62 * r.uniform(0.95, 1.05), glow=C[i % 3], lit_at=L.lit_at(p[0], p[1], r.uniform(-0.005, 0.005)))


def canopy(E):
    """Strings of bulbs and paper stars from the great tree to the houses (canopy05: places, heights, colours)."""
    import canopy05
    b, r = B(), np.random.default_rng(7200)
    for k, s in enumerate(canopy05.strings()):
        P = s["P"]
        b.tube(P, 0.011, ("dark", None), 5, caps=False)
        lit = lambda p: L.lit_at(p[0], p[1], r.uniform(-0.006, 0.006))
        for p, c in s["bulbs"]:
            E.inst.add(("skybulb",), tuple(p), facing(r.uniform(0, 360)), 0.86 * r.uniform(0.94, 1.06), glow=L.GLOWS[c], lit_at=lit(p))
        d = P[-1] - P[0]
        for p, l, size, c in s["stars"]:
            q = p - (0, 0, l + 0.28 * size)
            b.tube([p, q + (0, 0, 0.27 * size)], 0.004, ("dark", None), 4, caps=False)
            E.inst.add(("skystar",), tuple(q), facing(math.degrees(math.atan2(d[1], d[0])) + r.uniform(-40, 40)), size, glow=c, lit_at=lit(p))
        e, o = P[-1], d * (1, 1, 0) / math.hypot(d[0], d[1])                                      # an iron ring where it is tied to the house
        b.ball(e, 0.035, ("brass", None), 8, 6)
        b.tube([e, e + o * 0.30 + (0, 0, 0.10)], 0.014, ("iron", None), 5)
    E.put(b, "canopy")


# groups at the foot of the houses and between stalls and benches: compass (0 south, 90 east), radius, part. Never inside 20.3 m, never in an opening of the wall, nothing between 159 and 184 (SH020)
RIM = ((-74.5, 21.7, ("sledgeset", 0)), (-54, 21.8, ("snowfamily",)), (-97, 21.9, ("barrelset", 1)), (-109, 21.8, ("sledgeset", 3)), (-139, 21.9, ("barrelset", 4)), (-153.5, 21.9, ("snowfamily",)), (-161, 21.9, ("lanterntrio",)),
       (43.5, 21.8, ("barrelset", 2)), (52.5, 21.9, ("sledgeset", 5)), (73, 21.9, ("littree",)), (95, 22.0, ("snowfamily",)), (110, 21.8, ("sledgeset", 1)), (133.5, 21.9, ("barrelset", 6)), (147.5, 21.9, ("lanterntrio",)))


def rim(E):
    """Something at the foot of every house, in groups; and what people have put down on the benches."""
    r = np.random.default_rng(7300)
    top = snowtop()
    for k, (a, d, part) in enumerate(RIM):
        x, y = L.polar(a, d)
        yaw = math.degrees(W.yaw_to((x, y), (0, 0))) + r.uniform(-14, 14)
        E.inst.add(part, (x, y, max(W.ground_z(x, y), top[f"rim_{k}"] - 0.05)), facing(yaw), 1.12 if part[0] in ("lanterntrio", "littree") else 1.0, tint=L.PAINT[("berry", "teal", "violet", "red")[k % 4]], tint2="#FFF3DE",
                   glow=L.GLOWS["gold" if part[0] != "littree" else "pink"], lit_at=L.lit_at(x, y))
    for i, (a, d) in enumerate(L.BENCHES):
        x, y = L.polar(a, d)
        E.inst.add(("benchgoods", i), (x, y, 0), facing(math.degrees(W.yaw_to((x, y), (0, 0)))), glow=L.GLOWS["gold"], lit_at=L.lit_at(x, y))


def snowtop():
    """06's snow lies up to 30 cm deep along the rim of the square: what I put down there stands on it. Measured by tools/snowtop05.py; run it again when 06 changes the drifts."""
    return json.loads((Path(__file__).parent / "snowtop.json").read_text("utf-8"))


def bags():
    """Candles in paper bags along the far rim: (x, y, turn)."""
    r = np.random.default_rng(45)
    taken, out = [L.polar(a, d) for a, d in L.BENCHES] + [L.polar(120, 21.0)], []
    for a in np.r_[np.arange(130, 159, 2.9), np.arange(184.5, 230, 2.9)]:
        x, y = L.polar(a + r.uniform(-0.3, 0.3), 20.95 + r.uniform(-0.10, 0.10))
        if min(math.hypot(x - u, y - v) for u, v in taken) > 1.5:
            out.append((x, y, r.uniform(0, 90), r.uniform(0.9, 1.15), int(r.integers(0, 2)), r.uniform(-0.01, 0.01)))
    return [(x, y, k) for x, y, *k in out]


def north(E):
    """The far side, which is what lies behind Marmalade in SH020: two lit stalls and candles in paper bags along the rim. Nothing nearer to the tree than 20.8 m, and nothing between 159 and 184
    degrees: there his head is in the picture, and people come and go to the clock tower."""
    for a, d, name, paint in ((154.5, 22.0, "lanterns", "violet"), (191.5, 22.4, "stars", "teal")):
        x, y = L.polar(a, d)
        E.inst.add(("stall", name), (x, y, 0), facing(math.degrees(W.yaw_to((x, y), (0, 0)))), tint=L.PAINT[paint], tint2=L.TRIM["white"], glow="#FFC27A", lit_at=L.lit_at(x, y))
        awning_bulbs(E, x, y, math.degrees(W.yaw_to((x, y), (0, 0))), int(a))
    top = snowtop()
    for i, (x, y, (turn, k, c, d)) in enumerate(bags()):
        E.inst.add(("candlebag",), (x, y, max(0.0, top[f"bag_{i}"] - 0.025)), facing(turn), 1.12 * k, glow=((1.0, 0.42, 0.10), (1.0, 0.36, 0.07))[c], lit_at=L.lit_at(x, y, d))


def build(quality):
    E = Env(ASSET_ID, quality)
    ground(E)
    bandstand(E)
    warm = "#FFB45A"
    for a, r, name, paint in L.STALLS:
        x, y = L.polar(a, r)
        yaw = math.degrees(W.yaw_to((x, y), (0, 0)))
        E.inst.add(("stall", name), (x, y, 0), facing(yaw), tint=L.PAINT[paint], tint2=L.TRIM["white"], glow=warm, lit_at=L.lit_at(x, y))
        awning_bulbs(E, x, y, yaw, abs(a))
        if name == "mulled":                                              # the cocoa stall: name on the awning, 07's steam over pot and mugs
            t = math.radians(yaw)
            w = lambda u, v: (x + u * math.cos(t) - v * math.sin(t), y + u * math.sin(t) + v * math.cos(t))
            E.inst.add(("word", "COCOA", 0.24), (*w(0.0, -1.07), 2.36), np.stack([(math.cos(t), math.sin(t), 0), (0, 0, 1), (math.sin(t), -math.cos(t), 0)], 1))
            E.empty("ATT_steam_cocoa_pot", (*w(-0.30, -0.34), 1.62), yaw)
            E.empty("ATT_steam_cocoa_mugs", (*w(0.93, -0.44), 1.17), yaw)
        q = L.polar(a, r + 0.75)
        E.empty(f"ATT_stall_{name}", (*q, 0), yaw)
        q = L.polar(a, r - 0.2)
        E.inst.add(("lantern",), (*q, 2.32), None, 0.7, glow=warm, lit_at=L.lit_at(x, y))
    for i, (a, r) in enumerate(L.BENCHES):
        x, y = L.polar(a, r)
        yaw = math.degrees(W.yaw_to((x, y), (0, 0)))
        E.inst.add(("bench",), (x, y, 0), facing(yaw))
        E.empty(f"ATT_bench_{i + 1}", (x, y, 0.45), yaw)
    step = math.degrees(2.62 / WALL_R)
    for i in range(int(360 / step)):
        a = (i + 0.5) * 360 / int(360 / step)
        d = (a + 180) % 360 - 180
        if any(lo - step / 2 < d < hi + step / 2 or lo - step / 2 < a < hi + step / 2 for lo, hi in OPEN):
            continue
        x, y = L.polar(a, WALL_R)
        E.inst.add(("wall_piece", 2.5), (x, y, W.ground_z(x, y)), facing(a), tint="#8E8A92")
    for a, r in ((-58.5, 22.3), (-91.5, 22.4), (67.5, 22.3), (89.5, 22.4), (125.5, 22.2)):          # barrels beside the stalls
        x, y = L.polar(a, r)
        E.inst.add(("barrel",), (x, y, W.ground_z(x, y)), facing(a))
    north(E)
    canopy(E)
    rim(E)
    E.lights("LGT_stall", "LGT_bandstand")
    return E.done()
