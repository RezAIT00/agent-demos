"""06: what lies on the lake: skate strokes, cracks with snow caught in them, wind-blown snow with ripples, broken plates along the shore. Numpy only. Everything is at most 5 cm high and
at most 1.5 cm where people skate. Used by ENV_lake.py; `python assets/06/ice06.py out.jpg` draws the lake from above in a few seconds."""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

import shape06 as S

A = np.array
CX, CY = 0.0, float(S.LAKE[1])
R_ICE = 34.8
WIND = A([0.93, 0.37])
N1, N2, N3 = S.Noise(141), S.Noise(142), S.Noise(143)
NEAR = (-10.0, 9.0, CY - 13.0, CY + 24.0)              # x0, x1, y0, y1: SH040 looks across this part from 25 to 50 cm above the ice


def _smooth(P, n):
    """Catmull-Rom through P, n points per piece."""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    return np.vstack([0.5 * (2 * Q[i] + (Q[i + 1] - Q[i - 1]) * t + (2 * Q[i - 1] - 5 * Q[i] + 4 * Q[i + 1] - Q[i + 2]) * t ** 2 + (3 * Q[i] - Q[i - 1] - 3 * Q[i + 1] + Q[i + 2]) * t ** 3) for i in range(1, len(Q) - 2)] + [P[-1:]])


def _resample(P, step):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    q = np.arange(0, s[-1], step)
    return np.stack([np.interp(q, s, P[:, i]) for i in range(2)], 1)


@lru_cache(None)
def glide():
    """His own way in SH040 (cams.json), as far as it is known."""
    f = Path(__file__).with_name("cams.json")
    D = json.loads(f.read_text()).get("SH040", {}) if f.exists() else {}
    P = [e["bones"]["head"][:2] for k, e in sorted(D.items(), key=lambda q: int(q[0])) if "head" in e.get("bones", {})]
    return A(P) if len(P) > 3 else np.zeros((0, 2))


@lru_cache(None)
def strokes():
    """[(n, 2)]: the marks of the blades. Each skater leaves a chain of strokes that swing out left and right of the way: loops round the middle, figure eights, a few straight runs."""
    rng, ways, out = np.random.default_rng(77), [], []
    t = np.linspace(0, 2 * math.pi, 90)
    for _ in range(46):
        c = A([CX + rng.normal(-1.0, 4.5), CY + rng.normal(6.0, 6.0)])
        a, b, w, k = rng.uniform(3.0, 11.0), rng.uniform(2.5, 8.0), rng.uniform(0, 6.3), rng.integers(1, 3)
        x, y = a * np.cos(t), b * np.sin(k * t)
        P = c + np.stack([x * math.cos(w) - y * math.sin(w), x * math.sin(w) + y * math.cos(w)], 1)
        i = int(rng.integers(0, 40))
        ways.append(P[i:i + int(rng.integers(30, 50))])
    for _ in range(14):
        a, l = rng.uniform(0, 6.3), rng.uniform(8, 20)
        c = A([CX + rng.normal(0, 8), CY + rng.normal(2, 9)])
        q = np.linspace(-1, 1, 30)
        d, n = A([math.cos(a), math.sin(a)]), A([-math.sin(a), math.cos(a)])
        ways.append(c + d * (q * l * 0.5)[:, None] + n * (rng.uniform(-2.5, 2.5) * (q * q))[:, None])
    for P in ways:
        P = _resample(P, 0.10)
        if len(P) < 40:
            continue
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        side, i, sg = np.stack([-T[:, 1], T[:, 0]], 1), 0, 1
        while i < len(P) - 14:
            n = int(rng.integers(14, 34))
            q = np.linspace(0, 1, min(n, len(P) - i))
            out.append(P[i:i + n] + side[i:i + n] * (sg * (0.05 + 0.32 * q ** 2.2 * rng.uniform(0.6, 1.3)))[:, None])
            i, sg = i + int(n * 0.86), -sg
    return [s for s in out if (np.hypot(s[:, 0] - CX, s[:, 1] - CY) < R_ICE - 2.0).all()]


@lru_cache(None)
def cracks():
    """[(points (n, 2), width)]: long fractures from shore to shore, bent and jagged, with branches that end in the ice."""
    rng, out = np.random.default_rng(19), []

    def walk(p, a, l, w, depth):
        P, q, end = [p], 0.0, a
        while q < l:
            s = rng.uniform(0.35, 1.5)
            end += rng.normal(0, 0.10)
            p = p + s * A([math.cos(end + rng.normal(0, 0.16)), math.sin(end + rng.normal(0, 0.16))])
            q += s
            if np.hypot(p[0] - CX, p[1] - CY) > R_ICE - 0.3:
                break
            P.append(p)
            if depth and rng.random() < 0.10:
                walk(p, end + rng.choice([-1, 1]) * rng.uniform(0.45, 1.1), rng.uniform(2.5, 9.0), w * 0.6, depth - 1)
        if len(P) > 2:
            out.append((A(P), w))
    for a in (0.35, 1.25, 2.1, 2.9, 3.9, 4.75, 5.6):
        walk(A([CX, CY]) + (R_ICE - 0.6) * A([math.cos(a), math.sin(a)]), a + math.pi + rng.uniform(-0.45, 0.45), 80.0, rng.uniform(0.030, 0.050), 2)
    walk(A([-9.0, CY - 9.0]), 0.42, 22.0, 0.045, 2)                                  # two that run through the picture of SH040
    walk(A([7.5, CY + 1.0]), 2.75, 20.0, 0.040, 2)
    return out


def skated(x, y):
    """1 where people skate: little snow stays there."""
    d = np.hypot((x + 1.0) / 10.0, (y - CY - 5.0) / 12.5)
    return S.smooth(1.15, 0.65, d)


def blown(x, y):
    """Height of the wind-blown snow over the ice in metres; negative = bare ice."""
    u, v = x * WIND[0] + y * WIND[1], -x * WIND[1] + y * WIND[0]
    wu, wv = u + 1.3 * N1.fbm(x / 5.0, y / 5.0, 2), v + 1.0 * N1.fbm(x / 4.0 + 30, y / 4.0, 2)
    free = skated(x, y)
    r = np.hypot(x - CX, y - CY)
    shore = S.smooth(24.0, R_ICE, r)
    n = N1.fbm(wu / 4.2, wv / 1.15, 3) + 0.55 * N2.fbm(x / 11.0, y / 9.0, 2) + 0.10 * N3.fbm(wu / 0.55, wv / 0.20, 2)
    mirror = S.smooth(15.0, 8.0, np.abs(x + 1.0)) * S.smooth(CY - 14.0, CY - 4.0, y) * S.smooth(R_ICE - 1.0, R_ICE - 5.0, r)          # the reveal of SH010 needs the village and the tree whole in the ice
    k = S.smooth(0.30 + 0.10 * free + 0.16 * mirror - 0.46 * shore, 0.66 + 0.10 * free + 0.16 * mirror, n)
    top = (0.034 - 0.022 * free) * (1 + 0.5 * shore)
    phase = u * 2 * math.pi / 0.23 + 9.0 * N2.fbm(x / 2.3, y / 2.3, 2) + 3.6 * N2.fbm(x / 0.55, y / 0.55, 2)              # ripples across the wind; they fork and fade
    rip = 0.0026 * np.sin(phase) * S.smooth(0.15, 0.6, k) * S.smooth(-0.22, 0.20, N1.fbm(x / 1.4 + 50, y / 1.4, 2))
    return top * k + rip + 0.0025 * N3.fbm(x / 0.13, y / 0.13, 2) * S.smooth(0.0, 0.2, k) - 0.0016


def field(x0, x1, y0, y1, cell):
    """(x, y, H): the snow on a grid, with the strokes cut into it and what the cracks have caught."""
    x, y = np.arange(x0, x1, cell), np.arange(y0, y1, cell)
    X, Y = np.meshgrid(x, y)
    H = blown(X, Y)
    r5 = lambda P: (np.round((P[:, 1] - y0) / cell).astype(int), np.round((P[:, 0] - x0) / cell).astype(int))
    inside = lambda i, j: (i >= 0) & (i < len(y)) & (j >= 0) & (j < len(x))

    def stamp(P, reach, fn):
        """fn(distance) for every grid point within `reach` of the points P -> the largest value there."""
        out = np.zeros(X.shape)
        m = int(math.ceil(reach / cell))
        i0, j0 = r5(P)
        for a in range(-m, m + 1):
            for b in range(-m, m + 1):
                i, j = i0 + a, j0 + b
                ok = inside(i, j)
                i, j, Q = i[ok], j[ok], P[ok]
                d = np.hypot(x[j] - Q[:, 0], y[i] - Q[:, 1])
                np.maximum.at(out, (i, j), fn(d, ok))
        return out
    P = np.vstack([_resample(s, cell * 0.6) for s in strokes()])
    wide = max(0.013, 0.55 * cell)
    cut = stamp(P, wide * 2.6, lambda d, ok: S.smooth(wide * 1.5, wide * 0.5, d))
    rim = stamp(P, wide * 4.2, lambda d, ok: np.exp(-((d - wide * 2.4) / (0.8 * wide)) ** 2))
    H = np.where(H > -0.001, H + 0.0045 * rim * S.smooth(-0.001, 0.004, H), H)
    H = H * (1 - cut) - 0.003 * cut
    Q, W = [], []
    for p, w in cracks():
        q = _resample(p, cell * 0.6)
        Q.append(q)
        W.append(w * (0.7 + 0.5 * N3.fbm(q[:, 0] / 0.5, q[:, 1] / 0.5, 2)) * S.smooth(-0.16, 0.10, N2.fbm(q[:, 0] / 1.7, q[:, 1] / 1.7, 2)))
    Q, W = np.vstack(Q), np.maximum(np.concatenate(W), 1e-4)
    low = 1 - 0.55 * skated(Q[:, 0], Q[:, 1])
    bank = stamp(Q, 0.09, lambda d, ok: 0.40 * (W * low)[ok] * np.sqrt(np.maximum(1 - (d / (1.7 * W[ok])) ** 2, 0)))
    H = np.maximum(H, bank * (1 + 0.35 * N3.fbm(X / 0.06, Y / 0.06, 2)) - 0.0012)
    r = np.hypot(X - CX, Y - CY)
    return X, Y, np.where(r < R_ICE + 0.3, H, -1.0)


def patches(quality):
    """[(V (n, 3) with z over the ice, quads)]: only where snow lies."""
    c0, c1 = {"proxy": (0.10, 0.20), "mid": (0.045, 0.11), "hero": (0.024, 0.075)}[quality]
    out = []
    x0, x1, y0, y1 = NEAR
    r = R_ICE + 0.3
    for bx, c in ((NEAR, c0), ((-r, x0, CY - r, CY + r), c1), ((x1, r, CY - r, CY + r), c1), ((x0, x1, CY - r, y0), c1), ((x0, x1, y1, CY + r), c1)):
        X, Y, H = field(bx[0], bx[1] + c, bx[2], bx[3] + c, c)
        up = H > 0
        f = up[:-1, :-1] | up[1:, :-1] | up[:-1, 1:] | up[1:, 1:]
        i, j = np.nonzero(f)
        n = X.shape[1]
        F = np.stack([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j], 1)
        used, F = np.unique(F, return_inverse=True)
        V = np.stack([X.ravel()[used], Y.ravel()[used], np.maximum(H.ravel()[used], -0.004)], 1)
        out.append((V, F.reshape(-1, 4)))
    return out


@lru_cache(None)
def rink():
    """[(points, half width)]: where the whole village skates its rounds, drawn for the lens above the lake: laps, a figure of eight, a star with eight points like the one on the tree."""
    rng, out = np.random.default_rng(78), []
    t = np.linspace(0, 2 * math.pi, 160)
    for k in range(6):                                                            # laps round the lake, never quite the same
        a, b = 19.0 + 1.1 * k + rng.uniform(-0.5, 0.5), 14.0 + 1.0 * k + rng.uniform(-0.5, 0.5)
        w = rng.uniform(0, 6.3)
        i = int(rng.integers(0, 160))
        P = np.stack([CX + a * np.cos(t) + 0.8 * np.sin(2 * t + w), CY + 1.0 + b * np.sin(t) + 0.7 * np.cos(3 * t + w)], 1)
        out.append((np.roll(P[:-1], i, 0)[:int(rng.integers(105, 156))], rng.uniform(0.06, 0.12)))
    for k in range(4):                                                            # eights in the west
        s = 5.2 + 0.45 * k
        out.append((np.stack([CX - 11.5 + 0.2 * k + s * np.sin(t), CY + 3.0 + 0.62 * s * np.sin(2 * t)], 1), 0.07))
    for k in range(2):                                                            # the star in the east
        r = (6.4 + 0.5 * k) * (0.60 + 0.40 * np.cos(8 * t))
        out.append((np.stack([CX + 11.0 + r * np.cos(t + 0.39), CY + 1.5 + 1.15 * r * np.sin(t + 0.39)], 1), 0.075))
    for _ in range(9):                                                            # single long arcs across
        a, l, c = rng.uniform(0, 6.3), rng.uniform(12, 26), A([CX + rng.normal(0, 7), CY + rng.normal(0, 7)])
        q = np.linspace(-1, 1, 60)
        out.append((c + np.outer(q * l / 2, (math.cos(a), math.sin(a))) + np.outer(rng.uniform(-4, 4) * q * q, (-math.sin(a), math.cos(a))), rng.uniform(0.04, 0.08)))
    return [(P[np.hypot(P[:, 0] - CX, P[:, 1] - CY) < R_ICE - 1.5], w) for P, w in out]


def ribbon(P, w, z):
    """A flat strip along P (w: half width, number or per point)."""
    T = np.gradient(P, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    s = np.stack([-T[:, 1], T[:, 0]], 1) * np.broadcast_to(w, len(P))[:, None]
    V = np.empty((2 * len(P), 3))
    V[0::2, :2], V[1::2, :2], V[:, 2] = P - s, P + s, z
    i = np.arange(len(P) - 1) * 2
    return V, np.stack([i, i + 2, i + 3, i + 1], 1)


def lines(quality):
    """(V, quads, kind per point): white scratches of the blades (0) and the pale refrozen seams of the cracks (1), as thin strips on the ice."""
    Vs, Fs, K, n = [], [], [], 0
    step = {"proxy": 0.4, "mid": 0.2, "hero": 0.12}[quality]
    rng = np.random.default_rng(3)
    for s in strokes():
        q = _resample(s, step)
        if len(q) > 2:
            t = np.linspace(0, 1, len(q))
            V, F = ribbon(q, 0.0045 * np.sin(math.pi * np.clip(t * 0.94 + 0.05, 0, 1)) ** 0.5 * rng.uniform(0.7, 1.3), 0.0009)
            Vs.append(V); Fs.append(F + n); K.append(np.zeros(len(V))); n += len(V)
    for p, w in cracks():
        q = _resample(p, step)
        if len(q) > 2:
            q = q + 0.018 * np.stack([N3.fbm(q[:, 0] / 0.23, q[:, 1] / 0.23, 2), N3.fbm(q[:, 0] / 0.23 + 9, q[:, 1] / 0.23, 2)], 1)
            V, F = ribbon(q, w * 0.30 * (0.7 + 0.8 * np.abs(N2.fbm(q[:, 0] / 0.7, q[:, 1] / 0.7, 2))), 0.0006)
            Vs.append(V); Fs.append(F + n); K.append(np.ones(len(V))); n += len(V)
    for P, w in rink():
        if len(P) > 12:
            q = _resample(P, 0.35)
            t = np.linspace(0, 1, len(q))
            V, F = ribbon(q, w * np.sin(math.pi * np.clip(t * 0.94 + 0.03, 0, 1)) ** 0.4 * (0.8 + 0.5 * np.abs(N2.fbm(q[:, 0] / 1.3, q[:, 1] / 1.3, 2))), 0.0013)
            Vs.append(V); Fs.append(F + n); K.append(np.full(len(V), 2.0)); n += len(V)
    return np.vstack(Vs), np.vstack(Fs), np.concatenate(K)


@lru_cache(None)
def plates():
    """[(centre, yaw, tilt, roll, polygon (k, 2), thickness)]: ice that was pushed up along the shore and froze there, in groups. Free: the way down in the north, the outflow in the south, the jetty."""
    rng, out = np.random.default_rng(58), []
    for b in np.r_[rng.uniform(20, 164, 13), rng.uniform(196, 340, 13)]:
        if abs(b - 248) < 7:
            continue
        for _ in range(int(rng.integers(3, 8))):
            t = math.radians(b + rng.normal(0, 1.6))
            r = rng.uniform(33.5, 34.7)
            k, size = int(rng.integers(4, 7)), rng.uniform(0.16, 0.52)
            an = np.sort(rng.uniform(0, 2 * math.pi, k) * 0.35 + np.arange(k) / k * 2 * math.pi)
            poly = np.stack([np.cos(an), np.sin(an)], 1) * (size * rng.uniform(0.6, 1.1, k))[:, None]
            out.append((A([CX + r * math.sin(t), CY - r * math.cos(t), rng.uniform(0.02, 0.10)]), rng.uniform(0, 6.3), rng.uniform(0.15, 0.75), rng.normal(0, 0.25), poly, rng.uniform(0.035, 0.07)))
    return out


if __name__ == "__main__":
    import sys
    import time
    from PIL import Image
    t0 = time.time()
    X, Y, H = field(NEAR[0], NEAR[1], NEAR[2], NEAR[3], 0.045)
    gx, gy = np.gradient(H, 0.045)[1], np.gradient(H, 0.045)[0]
    light = np.clip(0.62 - 5.0 * gx - 4.0 * gy, 0, 1.3)
    im = np.where((H > 0)[..., None], A([0.92, 0.95, 1.0]) * light[..., None], A([0.18, 0.34, 0.50]))
    Image.fromarray((np.clip(im[::-1], 0, 1) * 255).astype(np.uint8)).save(sys.argv[1], quality=92)
    print(X.shape, "covered %.0f %%" % (100 * (H > 0).mean()), "highest %.3f m" % H.max(), "strokes", len(strokes()), "cracks", len(cracks()), "%.1f s" % (time.time() - t0))
