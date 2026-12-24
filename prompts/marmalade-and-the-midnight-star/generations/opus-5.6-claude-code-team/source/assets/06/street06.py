"""The snow of Main Street as a real surface on 05's paving: banks along the kerbs, a worn middle in which wet cobbles show, curved sledge tracks, trails to the doors, small lost things. Part of ENV_terrain.

Everything is measured in metres above Z = 0, the height everybody stands on. thick(x, y) is the snow; where it is below TOP the stones (instances, `stones()`) look out.
Where people of the film stand or walk (assets/06/feet/*.npz) the snow stays under 1 cm. To see the plan: python assets/06/street06.py -> build/tmp06_street.png"""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [p for p in (str(ROOT), str(ROOT / "assets" / "06"), str(ROOT / "assets" / "05")) if p not in sys.path]
import shape06 as S
from core import world as W

A = np.array
TAU = 2 * math.pi
N = S.Noise(82)
smooth = S.smooth
Y0, Y1, HALF = -94.0, -21.6, 4.62                                                   # the street from the gate to the square, and how far my snow reaches to either side
TOP = 0.010                                                                      # the highest point of the stones


@lru_cache(None)
def doors():
    """[(x, y, side)] of the shop doors (the rule of shop05.front) and what stands in front of the shops [(x, y, radius)] (assets/05/feet.json)."""
    import layout05 as L
    out = []
    for s in L.SHOPS:
        w, side = s["w"] - 0.52, 1 if s["x"] > 0 else -1
        d = -w / 2 + 0.75 if s["shop"] == "clocks" else 0.0 if w > 6.1 else (-1 if s["seed"] % 2 else 1) * (w / 2 - 0.72)
        out.append((side * 4.75, s["y"] - side * d, side))
    f = json.loads((ROOT / "assets" / "05" / "feet.json").read_text("utf-8"))["feet"]
    things = [(q["x"], q["y"], q.get("radius") or 0.5 * max(q["w"], q["d"])) for q in f if abs(q["x"]) < 5.2 and Y0 < q["y"] < Y1 and q["kind"] != "lamp"]
    return out, things


def lane(y):
    """Middle of the worn part."""
    return 0.55 * np.sin(np.asarray(y) * 0.16 + 0.8) + 0.25 * np.sin(np.asarray(y) * 0.37)


def crown(x, y):
    """05's paving (ENV_mainstreet.crown), without its last 3 mm of unevenness."""
    ax = np.abs(x)
    return -0.020 * (np.clip(ax, 0, 3.86) / 3.86) ** 2 - 0.014 * np.exp(-((ax - 3.86) / 0.13) ** 2) + 0.012 * np.clip((ax - 4.0) / 0.3, 0, 1)


@lru_cache(None)
def lines():
    """Middle lines (n, 2) of sledges, 7 cm from point to point. In the street they weave, part and turn in at doors; the first two go on round the tree, the last one stays in the square."""
    pol = lambda a, r: (r * math.sin(math.radians(a)), -r * math.cos(math.radians(a)))
    out = []
    for P in ([(0.7, -94), (-0.3, -87), (-1.35, -80), (0.2, -73.5), (1.45, -67), (0.3, -60.5), (-1.3, -54), (-0.5, -47.5), (1.2, -41), (0.9, -34.5), (-0.6, -28), pol(-6, 20), pol(-22, 17.2), pol(-55, 16.9), pol(-84, 18.6), pol(-86, 20.6)],
              [(-1.9, -94), (-1.0, -88.5), (0.9, -83), (1.7, -77), (0.5, -70.5), (-1.5, -65), (-1.7, -58.5), (0.2, -52.5), (1.8, -46.5), (1.6, -39.5), (0.1, -33), (1.4, -26.5), pol(8, 20), pol(26, 17.4), pol(55, 17.2),
               pol(88, 17.0), pol(120, 17.5), pol(150, 17.2), pol(171, 20.8)],
              [(4.2, -83.2), (3.0, -81.6), (2.3, -78), (2.4, -73), (1.6, -68.5), (-0.6, -65.5), (-2.3, -66.6), (-3.2, -68.6), (-4.2, -69.4)],
              [(-4.2, -58.2), (-2.9, -59.4), (-2.3, -62.5), (-2.1, -67), (-0.4, -71), (1.0, -75.5), (0.1, -81), (-1.7, -86), (-2.2, -94)],
              [pol(36, 20.0), pol(30, 16.6), pol(10, 11.6), pol(-20, 9.0), pol(-60, 9.4), pol(-100, 11.4), pol(-126, 15.6), pol(-129, 20.8)]):
        P = A(P, float)
        t = np.linspace(0, len(P) - 1, 160 * (len(P) - 1))
        i = np.clip(t.astype(int), 0, len(P) - 2)
        f = (t - i)[:, None]
        Q = P[i] * (1 - f) + P[i + 1] * f
        for _ in range(2600):
            Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
        L = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
        q = np.arange(0, L[-1], 0.07)
        out.append(np.stack([np.interp(q, L, Q[:, k]) for k in (0, 1)], 1))
    return out


def tracks(street=True):
    """The parts of lines() in the street or in the square."""
    cut = [T[T[:, 1] < Y1] if street else T[T[:, 1] >= Y1 - 0.07] for T in lines()]
    return [T for T in cut if len(T) > 8]


@lru_cache(None)
def runners():
    out = []
    for T in tracks():
        t = np.gradient(T, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        out += [(T + np.stack([-t[:, 1], t[:, 0]], 1) * o, t) for o in (-0.18, 0.18)]
    return out


def parts(x, y):
    """(thickness of the snow without tracks, bank 0..1, worn 0..1)."""
    import ground06 as G
    x, y = np.asarray(x, float), np.asarray(y, float)
    ax, sd = np.abs(x), np.sign(x)
    n1, n2, n3 = N.fbm(x * 0.42 + 7, y * 0.30, 3), N.fbm(x * 1.25 + 40, y * 0.95, 3), N.fbm(x * 3.4, y * 3.4 + 9, 2)
    # trodden snow: gentle humps, footways a little lower
    t = 0.030 + 0.017 * n2 + 0.010 * n1 + 0.007 * n3
    # what runners and boots pushed aside: broken ridges on both sides of the worn middle
    off = ax * 0 + (x - lane(y))
    for c, w, top, ph in ((-1.95, 0.38, 0.060, 0.0), (1.90, 0.42, 0.065, 2.1), (-2.75, 0.30, 0.045, 4.0), (2.70, 0.30, 0.045, 1.2)):
        q = np.abs(off - c - 0.30 * n1 - 0.10 * n2) / w
        t = np.maximum(t, 0.022 + top * smooth(1.0, 0.0, q) * smooth(-0.15, 0.35, np.sin(y * 0.62 + ph) + 0.9 * n1) * (1 + 0.35 * n3))
    # the worn middle: patches that open and close
    m = np.exp(-(off / 1.45) ** 4)
    worn = smooth(0.02, 0.30, n1 * 0.75 + 0.50 * N.fbm(x * 0.85 - 12, y * 0.42 + 5, 2) + 0.16 * n3 + 0.10) * m
    t = t * (1 - worn) - 0.016 * worn
    # banks along the kerb, in tongues; open at every door, low round 05's things
    wave = 0.5 + 0.5 * np.sin(y * 0.71 + sd * 1.3 + 2.4 * n1)
    foot = 3.72 - 0.62 * wave ** 1.5 - 0.22 * n2
    b = smooth(foot - 0.10, foot + 0.72, ax)
    top = (0.085 + 0.085 * wave + 0.03 * n2) * (1 - 0.55 * smooth(4.15, 4.62, ax))
    D, things = doors()
    for dx, dy, s in D:
        k = smooth(0.50, 1.05, np.abs(y - dy + 0.12 * n2 + 0.10 * (ax - 4))) + (sd != s)
        top = np.where(k < 1, 0.012 + (top - 0.012) * k, top)
    for px, py, r in things:
        top = np.minimum(top, 0.035 + 0.30 * np.maximum(np.hypot(x - px, y - py) - r, 0))
    b = b * smooth(-93.6, -91.5, y) * smooth(-22.4, -25.0, y)
    t = np.maximum(t, 0) * (1 - b) + np.minimum(t, 0) * (1 - b) + b * np.maximum(top * (1 + 0.16 * n3), 0.012)
    # a collar at the foot of every lamp, longer on the lee side
    for lm in W.lamp_positions():
        if abs(lm.x) < 5 and lm.y < Y1:
            u, v = x - lm.x, y - lm.y
            d = np.hypot(u, np.where(v > 0, v * 0.55, v)) + 0.07 * n2
            t = np.maximum(t, 0.17 * smooth(0.72, 0.13, d) ** 1.2)
    # people: the snow under their feet is trodden flat
    still, _ = G.feet()
    still = still[(np.abs(still[:, 0]) < 5.4) & (still[:, 1] < -20)]
    k = smooth(0.17, 0.60, G._near(x, y, still, 0.8))
    t = np.where(t > 0.018, 0.018 + (t - 0.018) * k, t)
    ends = smooth(-94.0, -92.8, y + 0.5 * n2) * smooth(-21.7, -24.6, y + 1.1 * n2)
    return t * ends - 0.012 * (1 - ends), b, worn


def carve(x, y):
    """How deep the runners lie under the snow around them (metres), so that the grooves of track_mesh() are seen."""
    import ground06 as G
    P = np.concatenate([c[::2] for c, _ in runners()])
    return 0.034 * smooth(0.185, 0.085, G._near(x, y, P, 0.4))


def height(x, y):
    """Z of the snow; below 05's paving where there is none."""
    t, b, w = parts(x, y)
    z = crown(x, y) + t
    return z - carve(x, y) * smooth(0.0, 0.02, t) * (1 - b)


# ================================================================== stones
@lru_cache(None)
def stones():
    """(x, y, turn, length, width, shape, tone 0..1): rounded cobbles in rows across the street, only where the snow is worn away."""
    rng = np.random.default_rng(91)
    out = []
    y = Y0 + 1.0
    while y < Y1 - 1.2:
        w = rng.uniform(0.150, 0.178)
        x = -3.0 + rng.uniform(0, 0.2)
        while x < 3.0:
            l = rng.uniform(0.17, 0.27)
            out.append((x + l / 2, y + w / 2 + rng.normal(0, 0.004), rng.normal(0, 0.03), l - 0.020, w - 0.018, rng.integers(0, 5), rng.random()))
            x += l
        y += w
    P = A(out)
    t = parts(P[:, 0], P[:, 1])[0]
    P = P[(t < TOP + 0.004) & (parts(P[:, 0], P[:, 1] + 0.1)[0] + parts(P[:, 0], P[:, 1] - 0.1)[0] < 0.045)]
    big = N.fbm(P[:, 0] * 0.5, P[:, 1] * 0.5 + 30, 2)
    P[:, 6] = np.clip(0.5 + 0.55 * big + 0.55 * (P[:, 6] - 0.5), 0, 1)               # groups of darker and of more violet ones
    return P


def stone_shapes(q, dome=(3.4, 0.55)):
    """Five cobbles, 1 x 1 x 1 (length, width, height with the top at 0): a worn dome with uneven corners. dome: smaller numbers are rounder."""
    rng = np.random.default_rng(92)
    out = []
    n, m = (8, 12, 18)[q], (3, 5, 7)[q]
    for _ in range(5):
        p, ph = rng.uniform(3.2, 4.6), rng.uniform(0, TAU, 3)
        a = np.arange(n) * TAU / n + TAU / n / 2
        c = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p) * (1 + 0.045 * np.sin(2 * a + ph[0]) + 0.03 * np.sin(3 * a + ph[1]))
        V = [np.array([[0, 0, 0.0]])]
        for r in np.linspace(0, 1, m + 1)[1:]:
            z = -1.0 + (1 - r ** dome[0]) ** dome[1]
            V.append(np.column_stack([0.5 * r * c * np.cos(a), 0.5 * r * c * np.sin(a), np.full(n, z) + 0.05 * np.sin(2.2 * np.cos(a) * r + ph[2]) * r * (r < 1)]))
        V = np.concatenate(V)
        F = [(0, 1 + k, 1 + (k + 1) % n, 1 + (k + 1) % n) for k in range(n)]
        for j in range(m - 1):
            o = 1 + j * n
            F += [(o + k, o + n + k, o + n + (k + 1) % n, o + (k + 1) % n) for k in range(n)]
        out.append((V, A(F)))
    return out


# ================================================================== trails and small things
@lru_cache(None)
def trails():
    """[(points, size, stride)]: single little trails, each from somewhere in the worn middle to one door; sizes: 0.085 mouse and kitten, 0.11 cat, 0.14 boots."""
    rng = np.random.default_rng(93)
    out = []
    for i, (dx, dy, s) in enumerate(doors()[0]):
        for k in range(1 + (i % 3 == 0)):
            along = rng.uniform(4.0, 8.5) * (1 if (i + k) % 2 else -1)
            y = float(np.clip(dy + along, -92.5, -24.5))
            x = float(lane(y)) + rng.uniform(-0.5, 0.5)
            out.append(([(x, y), (x + s * rng.uniform(0.2, 0.9), y - 0.35 * (y - dy)), (s * rng.uniform(2.3, 3.0), dy + 0.22 * (y - dy) + rng.uniform(-0.5, 0.5)), (s * 3.9, dy + rng.uniform(-0.1, 0.1)), (s * 4.45, dy)],
                        (0.085, 0.11, 0.14)[(i + 2 * k) % 3], (0.27, 0.34, 0.48)[(i + 2 * k) % 3]))
    return out


@lru_cache(None)
def litter():
    """{name: rows (x, y, turn, size, colour number)}: what fell from arms and wreaths. The lens of SH010 sees the ground from 7 m on, so f300-330 look at y -80 to -53."""
    import ground06 as G
    rng = np.random.default_rng(94)
    still, _ = G.feet()
    free = lambda x, y, r: G._near(A([x]), A([y]), still, 0.8)[0] > r
    out = {"twig": [], "berry": [], "confetti": [], "mitten": []}
    spots = [(float(lane(y)) + rng.uniform(-2.3, 2.3), y) for y in np.arange(-86, -27, 2.9)]
    for i, (x, y) in enumerate(spots):
        for _ in range(3 if i % 3 == 0 else 1):
            p = (x + rng.normal(0, 0.45), y + rng.normal(0, 0.45))
            if free(*p, 0.25):
                out["twig"].append((*p, rng.uniform(0, TAU), rng.uniform(0.17, 0.30), 0))
        if i % 2 == 0:
            for _ in range(3):
                p = (x + 0.5 + rng.normal(0, 0.30), y + 0.6 + rng.normal(0, 0.30))
                if free(*p, 0.2):
                    out["berry"].append((*p, rng.uniform(0, TAU), rng.uniform(0.075, 0.105), 0))
    for y in np.arange(-84, -30, 5.6):                                             # little showers of confetti, thick in the middle and thin outside
        c = (float(lane(y)) + rng.uniform(-1.6, 1.6), y + rng.uniform(-1.2, 1.2))
        for _ in range(95):
            r, a = abs(rng.normal(0, 0.62)), rng.uniform(0, TAU)
            out["confetti"].append((c[0] + r * math.cos(a), c[1] + 1.5 * r * math.sin(a), rng.uniform(0, TAU), rng.uniform(0.030, 0.046), rng.integers(0, 6)))
    out["mitten"] = [(0.95, -62.6, 0.7, 0.21, 0), (-1.75, -45.2, 2.4, 0.19, 1)]
    return {k: A(v, float) for k, v in out.items()}


# ================================================================== geometry (inside Blender)
def groove_strips(bag, K):
    """Each runner: a groove with a raised edge on both sides, lying in the bed that carve() cut. Ends where the snow is worn away."""
    prof = A([(-0.165, -0.012), (-0.112, 0.013), (-0.074, 0.024), (-0.046, 0.017), (-0.030, -0.016), (0.030, -0.016), (0.046, 0.017), (0.074, 0.024), (0.112, 0.013), (0.165, -0.012)])
    hol = A([0, 0, 0, 0.45, 1.0, 1.0, 0.45, 0, 0, 0])
    for C, t in runners():
        side = np.stack([-t[:, 1], t[:, 0]], 1)
        th, b, _ = parts(C[:, 0], C[:, 1])
        k = smooth(0.004, 0.016, th) * (1 - smooth(0.35, 0.8, b))
        k = np.convolve(np.pad(k, 3, mode="edge"), np.ones(7) / 7, "valid")
        wob = 1 + 0.30 * N(C[:, 0] * 4, C[:, 1] * 4)
        base = crown(C[:, 0], C[:, 1]) + np.minimum(th, 0.035)
        Z = base[:, None] + prof[None, :, 1] * wob[:, None] * k[:, None] - 0.022 * (1 - k[:, None])
        XY = C[:, None] + side[:, None] * prof[None, :, :1]
        f = K.grid_faces(len(prof), len(C))
        keep = k[np.minimum(f[:, 0] // len(prof), len(C) - 1)] > 0.05
        bag.add(np.concatenate([XY, Z[..., None]], -1).reshape(-1, 3), f[keep], 0, hollow=np.tile(hol, len(C)))


def cobble_material(K, mat_lib, name="LAND_cobbles", tones=((0.0, "#35458A"), (0.25, "#5063AC"), (0.5, "#6E7BC4"), (0.72, "#8A7CCB"), (1.0, "#A99AE0")), coat=0.55):
    """Wet cobbles, slate blue to violet like 05's (attribute `tone` per stone); the lamps and bulbs shine in them, snow sits on their flanks."""
    m, g = K.new_material(name, "1")
    if g is None:
        return m
    v = g.coords("world")
    c = g.ramp(g.attr("tone", kind="INSTANCER"), list(tones))
    grit, wide = g.noise(v, 55.0, 4.0, 0.7), g.noise(v, 7.0, 2.0, 0.5)
    c = g.tint(c, g.map(grit, 0.28, 0.72, 0.72, 1.22))
    up = g.xyz(g.geo("Normal"))[2]
    rime = g.step(up + (grit - 0.5) * 0.35, 0.62, 0.34)
    p = g.principled(Base_Color=g.mix(rime, c, "#DDE7FF"), Roughness=g.lerp(rime, g.lerp(g.step(wide, 0.35, 0.65), 0.20, 0.42), 0.85), Specular_IOR_Level=0.5, Coat_Weight=(1 - rime) * coat, Coat_Roughness=0.10,
                     Normal=g.bump(grit * 0.004, 0.6, 1.0))
    g.output(p.outputs[0])
    m.diffuse_color = K.srgb("#6E7BC4")
    return m


def paper_material(K):
    m, g = K.new_material("LAND_confetti", "1")
    if g is None:
        return m
    c = g.attr("tint", "Color", "INSTANCER")
    p = g.principled(Base_Color=c, Roughness=0.45, Specular_IOR_Level=0.4, Emission_Color=c, Emission_Strength=0.06)
    g.output(p.outputs[0])
    return m


def twig_shapes(K, q, n=3):
    """Fir twigs, 1 long along X: a stem and two rows of needles that lift a little. (stem V, F), (needles V, F)"""
    out = []
    rng = np.random.default_rng(95)
    for _ in range(n):
        bend = rng.uniform(-0.12, 0.12)
        at = lambda t: np.stack([t - 0.5, bend * np.sin(math.pi * t), 0.035 + 0.05 * t * t], -1)
        stem = K.tube(at(np.linspace(0, 1, 6)), np.linspace(0.016, 0.007, 6), 5)
        V, F = [], []
        for t in np.linspace(0.12, 1.0, (8, 15, 22)[q]):
            for s in (-1, 1, 0):
                a = s * rng.uniform(0.75, 1.0) + rng.uniform(-0.1, 0.1)
                l = rng.uniform(0.17, 0.24) * (1.05 - 0.45 * t)
                d = A([math.cos(a), math.sin(a), 0.10 + 0.55 * (s == 0)])
                w = A([-math.sin(a), math.cos(a), 0.0]) * 0.011
                p = at(A([t]))[0]
                k = len(V)
                V += [p - w * 0.6, p + d * l * 0.55 - w + (0, 0, 0.004), p + d * l, p + d * l * 0.55 + w + (0, 0, 0.004), p + w * 0.6]
                F += [(k, k + 1, k + 3, k + 4), (k + 1, k + 2, k + 3, k + 3)]
        out.append((stem, (A(V), A(F))))
    return out


def berry_shape(K, q):
    """Three holly berries and two leaves, 1 across. (berries), (leaves)"""
    b, V, F = K.Bag(), [], []
    for a, r in ((0.3, 0.19), (2.3, 0.21), (4.4, 0.18)):
        b.add(*K.ball((0.17 * math.cos(a), 0.17 * math.sin(a), r * 0.9), r, (7, 10, 14)[q], (5, 7, 9)[q]))
    for turn in (0.9, 3.7):
        c, s = math.cos(turn), math.sin(turn)
        k = len(V)
        for i, u in enumerate(np.linspace(0, 1, 9)):                                 # spiny edge, folded along the middle
            w = 0.20 * math.sin(math.pi * min(1, u * 0.96 + 0.02)) * (1.25 if i % 2 else 0.80)
            for e in (-1, 0, 1):
                x, y, z = 0.12 + 0.62 * u, e * w, 0.03 + 0.10 * abs(e) + 0.07 * math.sin(3 * u)
                V.append((x * c - y * s, x * s + y * c, z))
        for i in range(8):
            for e in (0, 1):
                o = k + 3 * i + e
                F.append((o, o + 3, o + 4, o + 1))
    return b, (A(V), A(F))


def mitten_shape(K, q):
    """A mitten that lies on its back, 1 long along X: (hand and thumb), (cuff)"""
    n, m = (10, 18, 28)[q], (7, 12, 18)[q]
    hand, cuff = K.Bag(), K.Bag()
    V, F = K.ball((0, 0, 0), 1.0, n, m)
    V = np.asarray(V, float)
    hand.add(V * (0.34, 0.225, 0.11) + (0.16, 0, 0.12), F)
    t = V * (0.19, 0.085, 0.080)
    c, s = math.cos(0.75), math.sin(0.75)
    hand.add(np.stack([t[:, 0] * c - t[:, 1] * s + 0.08, t[:, 0] * s + t[:, 1] * c + 0.24, t[:, 2] + 0.10], 1), F)
    P = np.stack([np.linspace(-0.44, -0.10, 6), 0 * np.arange(6), np.full(6, 0.125)], 1)
    cuff.add(*K.tube(P, A([0.150, 0.185, 0.190, 0.190, 0.185, 0.165]), n, squash=0.62))
    return hand, cuff


def build(q, col, root, aid, mat, quality):
    from core import meshkit as mk
    from lib import mat_lib
    import kit06 as K
    st = (0.20, 0.07, 0.05)[q]
    gx, gy = np.arange(-HALF, HALF + st, st), np.arange(Y0 - 0.2, Y1 + st, st)
    X, Y = np.meshgrid(gx, gy)
    Z, T = np.empty(X.shape), np.empty(X.shape)
    for k in range(0, len(X), 128):
        Z[k:k + 128], T[k:k + 128] = height(X[k:k + 128], Y[k:k + 128]), parts(X[k:k + 128], Y[k:k + 128])[0]
    n = max(2, int(0.34 / st))                                                    # hollows are bluer: how far a point lies under the mean of its neighbourhood
    P = np.pad(Z, n, mode="edge")
    c = np.pad(P.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    s = 2 * n + 1
    mean = (c[s:, s:] - c[:-s, s:] - c[s:, :-s] + c[:-s, :-s]) / s ** 2
    hollow = np.clip((mean - Z - 0.004) / 0.030, 0, 1) * 0.75 + 0.45 * smooth(0.012, 0.0, T)
    F = K.grid_faces(len(gx), len(gy))
    F = F[((Z - crown(X, Y)).ravel()[F] > -0.004).any(1)]
    use, F = np.unique(F, return_inverse=True)
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)[use]
    K.link(f"{aid}_edges_street", K.mesh(f"{aid}_edges_street", V, F.reshape(-1, 4), [mat], 0, True, {"hollow": np.clip(hollow, 0, 1).ravel()[use]}), col, root)
    # cobbles in the worn middle
    R = stones()
    rng = np.random.default_rng(96)
    wet = cobble_material(K, mat_lib)
    c = K.shapes_collection(f"{aid}_cobbles_{quality}", [K.mesh(f"{aid}_cobble{i}", v, f, [wet], 0, True) for i, (v, f) in enumerate(stone_shapes(q))])
    n = len(R)
    K.scatter(f"{aid}_edges_cobbles", col, root, c, np.column_stack([R[:, 0], R[:, 1], crown(R[:, 0], R[:, 1]) + TOP - 0.007 * rng.random(n)]), R[:, 5], np.column_stack([rng.normal(0, 0.025, n), rng.normal(0, 0.02, n), R[:, 2]]),
              np.column_stack([R[:, 3], R[:, 4], np.full(n, 0.045)]), [wet], tone=R[:, 6])
    # what people lost
    D = litter()
    lay = lambda P: np.column_stack([P[:, 0], P[:, 1], np.maximum(height(P[:, 0], P[:, 1]), crown(P[:, 0], P[:, 1]) + TOP)])
    flat = lambda P, tip=0.0: np.column_stack([rng.normal(0, tip, len(P)), rng.normal(0, tip, len(P)), P[:, 2]])
    bark, green = mk.simple_material("LAND_twig_wood", "#6B4A3E", rough=0.8), mk.simple_material("LAND_twig_green", "#1F7A52", rough=0.5)
    red, leaf = mk.simple_material("LAND_holly_red", "#E3123C", rough=0.12), mk.simple_material("LAND_holly_leaf", "#0F7A4C", rough=0.28)
    twigs = []
    for i, (a, b) in enumerate(twig_shapes(K, q)):
        g = K.Bag()
        g.add(*a, 0)
        g.add(*b, 1)
        twigs.append(g.mesh(f"{aid}_twig{i}", [bark, green]))
    P = D["twig"]
    K.scatter(f"{aid}_litter_twigs", col, root, K.shapes_collection(f"{aid}_twigs_{quality}", twigs), lay(P), np.arange(len(P)) % 3, flat(P, 0.06), P[:, 3], [bark, green])
    b, (v, f) = berry_shape(K, q)
    b.add(v, f, 1)
    P = D["berry"]
    K.scatter(f"{aid}_litter_holly", col, root, K.shapes_collection(f"{aid}_holly_{quality}", [b.mesh(f"{aid}_holly", [red, leaf])]), lay(P), 0 * P[:, 0], flat(P, 0.08), P[:, 3], [red, leaf])
    paper = paper_material(K)
    u = np.linspace(-0.5, 0.5, 4)
    a = np.arange(8) * TAU / 8
    strip = (np.concatenate([np.column_stack([u, np.full(4, e * 0.30), 0.18 * np.cos(3.0 * u)]) for e in (-1, 1)]), K.grid_faces(4, 2))
    disc = (np.concatenate([[[0, 0, 0.10]], np.column_stack([0.42 * np.cos(a), 0.42 * np.sin(a), 0.10 + 0.05 * np.cos(2 * a)])]), A([(0, 1 + k, 1 + (k + 1) % 8, 1 + (k + 1) % 8) for k in range(8)]))
    P = D["confetti"]
    hue = A([mk.srgb(h)[:3] for h in ("#FF4A92", "#FFC23C", "#22C7B8", "#5FA8FF", "#9B6BFF", "#FF6A4E")])[P[:, 4].astype(int)]
    K.scatter(f"{aid}_litter_confetti", col, root, K.shapes_collection(f"{aid}_paper_{quality}", [K.mesh(f"{aid}_paper{i}", *g, [paper], 0, True) for i, g in enumerate((strip, disc))]), lay(P) + (0, 0, 0.004),
              rng.integers(0, 2, len(P)), flat(P, 0.16), P[:, 3], [paper], tint=hue)
    wool = [[mat_lib.get("knit_wool", color=a), mat_lib.get("knit_wool", color="#FFF3E4")] for a in ("#FF6A4E", "#17B7B0")]
    for i, r in enumerate(D["mitten"]):
        g = K.Bag()
        for j, part in enumerate(mitten_shape(K, q)):
            g.add(part.verts(), np.concatenate(part.Q), j)
        o = K.link(f"{aid}_litter_mitten{i}", g.mesh(f"{aid}_mitten{i}", wool[int(r[4])]), col, root)
        o.location, o.rotation_euler, o.scale = lay(r[None])[0], (0.05, -0.06, r[2]), (r[3],) * 3
    print(f"[film] {aid}: street {len(F)} faces, {len(R)} cobbles, {', '.join(f'{len(v)} {k}' for k, v in D.items())}")


if __name__ == "__main__":
    import time
    from PIL import Image, ImageDraw
    t0 = time.time()
    st = 0.05
    gx, gy = np.arange(-HALF, HALF, st), np.arange(Y0, Y1, st)
    X, Y = np.meshgrid(gx, gy)
    Z = np.concatenate([height(X[k:k + 100], Y[k:k + 100]) for k in range(0, len(X), 100)])
    print("heights", round(time.time() - t0, 1), "s; highest", Z.max().round(3), "stones look out on", round((Z < 0.0).mean() * 100, 1), "% of the street, in the worn middle", round((Z[:, np.abs(gx) < 1.4] < 0).mean() * 100, 1), "%")
    import ground06 as G
    R = [np.load(f)["rows"] for f in (G.HERE / "feet").glob("*.npz")]
    R = np.concatenate(R)
    R = R[(np.abs(R[:, 3]) < 4.5) & (R[:, 4] < -24) & (R[:, 4] > -93) & (R[:, 5] < 0.35)]
    h = height(R[:, 3], R[:, 4])
    print(len(R), "feet in the street; snow under them: median", np.median(h).round(3), "highest", h.max().round(3), "above 2 cm:", int((h > 0.02).sum()))
    P = stones()
    print("stones", len(P), {k: len(v) for k, v in litter().items()}, round(time.time() - t0, 1), "s")
    gyy, gxx = np.gradient(Z, st)
    sh = np.clip(0.62 + 2.6 * (gxx * 0.7 + gyy * 0.5), 0, 1)                         # lit from one side
    im = np.stack([sh * 235, sh * 242, sh * 255], -1)
    im[Z < 0.0] = (70, 84, 150)
    im = Image.fromarray(im.astype("u1")).transpose(Image.ROTATE_90)
    d = ImageDraw.Draw(im)
    for pts, size, _ in trails():
        d.line([((p[1] - Y0) / st, (HALF - 0.01 - p[0]) / st) for p in pts], fill=(255, 140, 60))
    im.crop((0, 0, im.width // 2, im.height)).resize((im.width, im.height * 2)).save(ROOT / "build" / "tmp06_street.png")
