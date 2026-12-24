"""06 LANDSCAPE: mountains, forest and shore as plain numbers (numpy only). The ENV_ modules make geometry from it, check06.py measures it."""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

import lens06
import shape06 as S

TAU = 2 * math.pi
HERE = Path(__file__).resolve().parent
CENTRE = np.array([0.0, -60.0])
FOOTPRINTS, PATHS = HERE.parent / "05" / "footprints.json", HERE.parent / "05" / "paths.json"
DEPS = ["assets/05/footprints.json", "assets/05/paths.json"]

# ================================================================== mountains
# (bearing from the village in degrees, 0 = north, + = east; distance from (0, -60); height of the peak above Z = 0; width factor; seed)
# The notch (08, SH010 f97-185): from the low flight at (0, -285, 33), azimuth -14 to +14, the skyline stays under 3 degrees: the aurora stands there, behind the tree. Two peaks of
# 8 to 9 degrees frame it; higher ones would be cut off by the top of the picture.
PEAKS = (
    (-32, 592, 158, 1.05, 1), (-41, 468, 104, 0.95, 2), (-50, 550, 166, 1.1, 3), (-61, 470, 146, 1.0, 4), (-73, 540, 200, 1.1, 5), (-86, 465, 150, 1.0, 6), (-101, 540, 188, 1.1, 7),
    (-117, 480, 142, 1.0, 8), (-134, 540, 150, 1.1, 9), (-150, 520, 104, 1.0, 10),
    (34, 590, 146, 1.05, 13), (42, 465, 98, 0.95, 14), (52, 550, 168, 1.1, 15), (65, 470, 154, 1.0, 16), (79, 540, 204, 1.15, 17),
    (94, 465, 146, 1.0, 18), (110, 540, 182, 1.1, 19), (126, 480, 138, 1.0, 20), (142, 540, 134, 1.1, 21), (156, 530, 96, 1.0, 22),
    (-27, 440, 84, 0.8, 31), (26, 440, 80, 0.8, 32), (-47, 405, 88, 0.8, 33), (47, 400, 86, 0.8, 34), (-75, 400, 82, 0.8, 35), (71, 402, 84, 0.8, 36), (-108, 410, 76, 0.8, 37), (103, 405, 78, 0.8, 38))
N1, N2, N3 = S.Noise(81), S.Noise(82), S.Noise(83)


def peak_xy(bearing, dist):
    a = math.radians(bearing)
    return CENTRE + dist * np.array([math.sin(a), math.cos(a)])


def mountains(x, y):
    """Height of the peaks alone (minus infinity-ish where there are none): each is a pyramid of five to seven planes, so ridges are lines and faces are faces."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    wx = x + 15.0 * N1.fbm(x / 95.0, y / 95.0, 2) + 3.5 * N2.fbm(x / 21.0, y / 21.0, 2)
    wy = y + 15.0 * N1.fbm(x / 95.0 + 40, y / 95.0 - 17, 2) + 3.5 * N2.fbm(x / 21.0 + 9, y / 21.0 + 31, 2)
    out = np.full(np.broadcast(x, y).shape, -400.0)
    for b, d, h, w, seed in PEAKS:
        rng = np.random.default_rng(seed)
        c = peak_xy(b, d)
        dx, dy = wx - c[0], wy - c[1]
        near = np.hypot(dx, dy) < 420
        if not near.any():
            continue
        k = int(rng.integers(5, 8))
        ang = (np.arange(k) + rng.uniform(-0.28, 0.28, k)) * TAU / k + rng.uniform(0, TAU)
        slope = rng.uniform(0.72, 1.18, k) / w
        q = np.full(dx.shape, -1e9)
        for a, s in zip(ang, slope):
            q = np.maximum(q, s * (dx * math.cos(a) + dy * math.sin(a)))
        # steeper towards the summit, wide skirts
        z = h - q * (1.0 + 0.45 * np.exp(-np.maximum(q, 0) / (0.35 * h)))
        s2 = np.random.default_rng(seed + 50)                                      # one lower shoulder on a side ridge
        a, r = s2.uniform(0, TAU), 0.42 * h * w
        ex, ey = dx - r * math.cos(a), dy - r * math.sin(a)
        q2 = np.full(dx.shape, -1e9)
        for a2, s in zip(ang + 0.5, slope[::-1]):
            q2 = np.maximum(q2, 1.05 * s * (ex * math.cos(a2) + ey * math.sin(a2)))
        out = np.maximum(out, np.maximum(z, 0.72 * h - q2))
    rough = N3.ridged(x / 46.0, y / 46.0, 3)
    return out + 4.5 * rough * S.smooth(20, 120, out)


def tree_line(x, y):
    """How far wood may climb a peak, in metres above the valley floor: tongues of 2 to 26 m."""
    return np.clip(9.0 + 46.0 * N2.fbm(x / 40.0 + 21, y / 40.0 + 6, 2), 2.0, 26.0)


@lru_cache(None)
def _wood_gap():
    """Metres to the nearest tree on a 4 m grid (at most 20): the relief of peaks() begins where the wood really ends, so no tree floats or drowns."""
    n, c = 360, 4.0
    f = forest()
    P = np.asarray(f["pos"] if isinstance(f, dict) else f, float)[:, :2]
    i, j = np.floor(P[:, 1] / c).astype(int) + n // 2, np.floor(P[:, 0] / c).astype(int) + n // 2
    ok = (i >= 0) & (i < n) & (j >= 0) & (j < n)
    on = np.zeros((n, n), bool)
    on[i[ok], j[ok]] = True
    d = np.full((n, n), 20.0)
    for a in range(-5, 6):
        for b in range(-5, 6):
            d = np.where(np.roll(on, (a, b), (0, 1)), np.minimum(d, c * math.hypot(a, b)), d)
    return d


def wood_gap(x, y):
    d, n, c = _wood_gap(), 360, 4.0
    u, v = np.clip(x / c + n // 2 - 0.5, 0, n - 1.001), np.clip(y / c + n // 2 - 0.5, 0, n - 1.001)
    j, i = u.astype(int), v.astype(int)
    fu, fv = u - j, v - i
    return (d[i, j] * (1 - fu) + d[i, j + 1] * fu) * (1 - fv) + (d[i + 1, j] * (1 - fu) + d[i + 1, j + 1] * fu) * fv


WIND = np.array([0.93, 0.37])                                                       # it blows from the west: snow is swept off the western side of a crest and builds an edge on the eastern one


def peaks(x, y):
    """(height, rock 0..1): the peaks as they are seen. Near trees they are exactly mountains(x, y); where no wood stands ribs run down every face from the main crests,
    with snow gullies between them, the crests get teeth and a wind-blown edge, and rock comes through on the ribs and under the edges. The trees do not know about any of this."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    base = mountains(x, y)
    wx = x + 15.0 * N1.fbm(x / 95.0, y / 95.0, 2) + 3.5 * N2.fbm(x / 21.0, y / 21.0, 2)
    wy = y + 15.0 * N1.fbm(x / 95.0 + 40, y / 95.0 - 17, 2) + 3.5 * N2.fbm(x / 21.0 + 9, y / 21.0 + 31, 2)
    best, add, rock = np.full(base.shape, -400.0), np.zeros(base.shape), np.zeros(base.shape)
    for n, (b, d, h, w, seed) in enumerate(PEAKS):
        rng = np.random.default_rng(seed)
        c = peak_xy(b, d)
        dx, dy = wx - c[0], wy - c[1]
        near = np.hypot(dx, dy) < 420
        if not near.any():
            continue
        k = int(rng.integers(5, 8))
        ang = (np.arange(k) + rng.uniform(-0.28, 0.28, k)) * TAU / k + rng.uniform(0, TAU)
        slope = rng.uniform(0.72, 1.18, k) / w
        q = np.stack([s * (dx * math.cos(a) + dy * math.sin(a)) for a, s in zip(ang, slope)])
        o = np.argsort(q, 0)
        i, q1, q2 = o[-1], np.take_along_axis(q, o[-1:], 0)[0], np.take_along_axis(q, o[-2:-1], 0)[0]
        z = h - q1 * (1.0 + 0.45 * np.exp(-np.maximum(q1, 0) / (0.35 * h)))                 # the same pyramid as in mountains()
        mine = near & (z > best)
        if not mine.any():
            continue
        A0 = ang[i]
        down, across = dx * np.cos(A0) + dy * np.sin(A0), -dx * np.sin(A0) + dy * np.cos(A0)
        gap = (q1 - q2) / 1.2                                                               # about metres from the main crest
        off = S.smooth(0.5, 0.10 * h, gap) * S.smooth(0.01 * h, 0.12 * h, q1)
        u = across + 5.0 * N2.fbm(down / 60.0 + n, across / 80.0 + i, 2)
        big = float(np.clip(h / 150.0, 0.55, 1.15))                                             # small peaks have smaller ribs
        r1 = 1.0 - np.abs(N3.fbm(u / (30.0 * big) + 7.1 * i + n, down / (290.0 * big) + n, 2)) * 2.9            # sharp crests, round gullies
        r2 = 1.0 - np.abs(N1.fbm(u / (11.0 * big) + 3.3 * i + n, down / (95.0 * big) - n, 2)) * 2.6
        amp = float(np.clip(h / 135.0, 0.85, 1.25))
        lift = off * amp * (19.0 * (r1 - 0.40) + 5.0 * (r2 - 0.45) * S.smooth(-0.1, 0.6, r1))
        lee = np.cos(A0) * WIND[0] + np.sin(A0) * WIND[1]                                     # + = this face looks away from the wind
        edge = np.exp(-gap / 3.2)
        lift += edge * (1.6 + 1.6 * N2.fbm(x / 13.0, y / 13.0, 2)) + (1 - off) * 5.0 * amp * (N3.ridged(x / 19.0 + 5, y / 19.0, 2) - 0.35) * S.smooth(0.1 * h, 0.4 * h, z)
        bare = off * S.smooth(0.35, 0.70, r1) * S.smooth(-0.32, 0.16, N2.fbm(x / 38.0 + 3, y / 38.0 + z / 30.0, 2) + 0.25 * (r2 - 0.4))
        bare = np.maximum(bare, S.smooth(2.0, 5.0, gap) * S.smooth(17.0, 7.0, gap) * S.smooth(0.1, 0.7, lee) * S.smooth(-0.1, 0.3, N1.fbm(x / 24.0, y / 24.0 + 9, 2)))
        if b > 0:                                                                          # the peaks on the right of SH010: a harder edge, with rock standing out under it (00, Gate A)
            jag = N1.ridged(x / 15.0 + 11, y / 15.0 - 3, 2)
            tooth = np.exp(-gap / 5.0) * S.smooth(0.0, 0.10 * h, h - q1 + 0.10 * h) * S.smooth(0.25 * h, 0.5 * h, z)
            lift += tooth * amp * 4.2 * (jag - 0.42)
            band = S.smooth(0.5, 2.5, gap) * S.smooth(20.0 + 14.0 * r2, 8.0 + 8.0 * r2, gap) * S.smooth(0.42, 0.60, N2.ridged(x / 20.0 + z / 30.0, y / 20.0, 2)) * S.smooth(0.30 * h, 0.55 * h, z)
            lift -= 2.0 * band * amp
            bare = np.maximum(bare, band)
        best, add, rock = np.where(mine, z, best), np.where(mine, lift, add), np.where(mine, bare, rock)
    top = np.where(best > base - 6.0, 1.0, 0.0)                                             # on the lower shoulders mountains() has its own planes
    high = S.smooth(4.0, 13.0, wood_gap(x, y)) * S.smooth(1.0, 8.0, base - far_ground(x, y))
    rough = 5.0 * (N3.ridged(x / 31.0 + 3, y / 31.0, 3) - 0.5)
    return base + high * np.where(top > 0, add, rough), high * np.where(top > 0, rock, S.smooth(0.62, 0.8, N3.ridged(x / 31.0 + 3, y / 31.0, 3)) * 0.8)


def far_ground(x, y):
    """S.ground inside the data (x +-420, y -620..420). Beyond it the valley floor stops climbing, or it would stand in front of the aurora."""
    x, y = np.asarray(x, float), np.asarray(y, float)

    def rise(u, v):
        D = np.sqrt(u * u + np.maximum(0.0, v + 52.0) ** 2 + (0.22 * np.minimum(0.0, v + 60.0)) ** 2)
        return 55.0 * S.smooth(400, 760, D)
    return S.ground(x, y) - rise(x, y) + rise(np.clip(x, -420, 420), np.clip(y, -620, 420))


def ground_all(x, y):
    """Snow or rock, whatever is on top."""
    return np.maximum(far_ground(x, y), mountains(x, y))


# ================================================================== forest
def footprint_gap(x, y):
    """Metres to the nearest building of 05 (negative inside), roofs included."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    g = np.full(x.shape, 1e9)
    if not FOOTPRINTS.exists():
        return g
    for b in json.loads(FOOTPRINTS.read_text("utf-8"))["buildings"]:
        a = math.radians(b["yaw"])
        dx, dy = x - b["x"], y - b["y"]
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        qx, qy = np.abs(u) - b["w"] / 2 - 0.7, np.abs(v) - b["d"] / 2 - 0.7
        g = np.minimum(g, np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))
    return g


def path_gap(x, y):
    """Metres from the edge of the nearest trodden path of 05 (assets/05/paths.json; far away while that file does not exist)."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    g = np.full(x.shape, 1e9)
    if not PATHS.exists():
        return g
    for p in json.loads(PATHS.read_text("utf-8"))["paths"]:
        q = np.asarray(p["points"], float)
        for a, b in zip(q[:-1], q[1:]):
            d = b - a
            t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / max(float(d @ d), 1e-9), 0, 1)
            g = np.minimum(g, np.hypot(x - a[0] - t * d[0], y - a[1] - t * d[1]) - p.get("width", 1.3) / 2)
    return g


@lru_cache(None)
def extras():
    """What 05 put on the open snow (paths.json): things (x, y, radius) and lanterns (x, y)."""
    if not PATHS.exists():
        return np.zeros((0, 3)), np.zeros((0, 2))
    d = json.loads(PATHS.read_text("utf-8"))
    return np.array([(t[1], t[2], t[5]) for t in d.get("things", [])]).reshape(-1, 3), np.array([q[:2] for q in d.get("lanterns", [])]).reshape(-1, 2)


def thing_gap(x, y):
    """Metres to the edge of the nearest fence, hedge, woodpile, lantern ... of 05."""
    T, L = extras()
    T = np.concatenate([T, np.column_stack([L, np.full(len(L), 0.4)])])
    if not len(T):
        return np.full(np.shape(x), 1e9)
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel()
    return np.concatenate([(np.hypot(x[i:i + 4000, None] - T[:, 0], y[i:i + 4000, None] - T[:, 1]) - T[:, 2]).min(1) for i in range(0, len(x), 4000)])


# ------------------------------------------------------------------ lamplight on the snow, painted: 08 has real window lamps only near the lens
def pools(x, y, P, size, level):
    """Light of small lamps at P on the ground: sum of level / (1 + (d / size)^2)^1.5."""
    out = np.zeros(len(x))
    for px, py in P:
        d2 = (x - px) ** 2 + (y - py) ** 2
        i = d2 < (9 * size) ** 2
        out[i] += level / (1 + d2[i] / size ** 2) ** 1.5
    return out


def spill(x, y):
    """0..1: light from the windows of 05's houses, from its path lanterns and from the Great Tree."""
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel()
    s = np.zeros(len(x))
    if FOOTPRINTS.exists():
        for b in json.loads(FOOTPRINTS.read_text("utf-8"))["buildings"]:
            a = math.radians(b["yaw"])
            dx, dy = x - b["x"], y - b["y"]
            i = np.flatnonzero(dx * dx + dy * dy < 60 ** 2)
            u, v = dx[i] * math.cos(a) + dy[i] * math.sin(a), -dx[i] * math.sin(a) + dy[i] * math.cos(a)
            q = np.hypot(np.maximum(np.abs(u) - b["w"] / 2, 0), np.maximum(np.abs(v) - b["d"] / 2, 0))
            s[i] += 0.90 * np.exp(-q / 2.4) + 0.15 * np.exp(-q / 8.0)
    s += pools(x, y, extras()[1], 2.0, 0.65)
    s += 0.40 * np.exp(-np.maximum(np.hypot(x, y) - 10, 0) / 12.0)
    return 1 - np.exp(-1.15 * s)


def viaduct_lamps():
    """Lanterns on the parapets over the piers, none within 14 m of the flight of SH010: (x, y, z of the flame)."""
    c, r = np.array([0.0, -50.4]), 129.6
    out = []
    for x in np.linspace(-60, 60, 8):
        if abs(x) < 14:
            continue
        a = math.asin(x / r)
        for o in (-2.32, 2.32):
            out.append((c[0] + (r + o) * math.sin(a), c[1] - (r + o) * math.cos(a), 6.0 + 1.78))
    return np.array(out)


def lamp_light(V, size=1.5, level=0.95):
    """0..1 on points in space: light of the viaduct's lanterns."""
    V, out = np.asarray(V, float), np.zeros(len(V))
    for q in viaduct_lamps():
        out += level / (1 + ((V - q) ** 2).sum(1) / size ** 2) ** 1.5
    return 1 - np.exp(-out)


FIR_HUES = ("#FFB23E", "#FF3426", "#22D8B4", "#8048FF", "#2C8CFF", "#FF5AA6", "#FFF0DC")
# what a lit tree wears: all colours (about half of them), gold with white, cool ones only, or rose and violet
FIR_WEARS = np.array([(0.20, 0.18, 0.18, 0.12, 0.16, 0.16, 0.0), (0.62, 0, 0, 0, 0, 0, 0.38), (0, 0, 0.36, 0.10, 0.34, 0, 0.20), (0.14, 0.10, 0, 0.30, 0, 0.46, 0)])


def fir_styles(f):
    """(row of FIR_WEARS per tree, linear colour of its light, 0 without lights). Round the lake they take turns, so that no two neighbours are alike."""
    h = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in FIR_HUES])
    rgb = np.where(h <= 0.04045, h / 12.92, ((h + 0.055) / 1.055) ** 2.4)
    n, lit = len(f["pos"]), np.flatnonzero(f["lights"] & (f["late"] < 0))
    style = np.random.default_rng(10).choice(4, n, p=(0.48, 0.18, 0.20, 0.14))
    front = lit[np.argsort(np.hypot(f["pos"][lit, 0], f["pos"][lit, 1] + 135))[:30]]
    front = front[np.argsort(np.arctan2(f["pos"][front, 0], f["pos"][front, 1] + 135))]
    style[front] = np.take([0, 2, 0, 3, 0, 1], np.arange(len(front)) % 6)
    style = np.where(f["late"] >= 0, f["late"], style)
    lit = np.flatnonzero(f["lights"])
    own = np.zeros((n, 3))
    own[lit] = FIR_WEARS[style[lit]] @ rgb
    return style, own


def fir_light(x, y):
    """(n, 3): light of the fairy lights on the snow round each lit fir, in the colours it wears, paler than the bulbs: snow stays white."""
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel()
    f = forest()
    own, out = fir_styles(f)[1], np.zeros((len(x), 3))
    for i in np.flatnonzero(f["lights"]):
        px, py = f["pos"][i, :2]
        j = np.flatnonzero((np.abs(x - px) < 22) & (np.abs(y - py) < 22))
        c = own[i] / own[i].max()
        out[j] += (0.55 / (1 + ((x[j] - px) ** 2 + (y[j] - py) ** 2) / 2.6 ** 2) ** 1.5)[:, None] * (0.35 + 0.65 * c)
    return 1 - np.exp(-out)


def woods(x, y, firs=True):
    """The same from the trees with fairy lights (all of them gold; fir_light() has their colours) and the lanterns round the lake."""
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel()
    f = forest()
    P = f["pos"][f["lights"]][:, :2]
    a = np.radians(np.arange(0, 360, 360 / 26) + 360 / 52)
    lake = np.column_stack([36.6 * np.sin(a), -135 - 36.6 * np.cos(a)])
    return 1 - np.exp(-(pools(x, y, P if firs else P[:0], 2.6, 0.55) + pools(x, y, lake, 1.8, 0.60) + pools(x, y, viaduct_lamps()[:, :2], 5.0, 0.18)))


# old firs in front, left and right of the glide: (x, y, shape, size, lights)
GIANTS = ((-35, -206, 2, 1.75, 1), (-43, -216, 1, 1.70, 0), (-50, -203, 0, 1.6, 0), (36, -209, 1, 1.85, 0), (46, -204, 2, 1.65, 1), (52, -217, 0, 1.7, 0), (-66, -196, 2, 1.5, 0), (68, -198, 1, 1.6, 0))
# shape: (height, radius of the lowest boughs). 0-4 firs, 5 young fir, 6 fir bent under its snow, 7 birch, 8-10 the firs 0, 1 and 4 with real boughs, for those near a lens; 11-13 the same three in tiers with edges of snow, for the middle distance
SHAPES = ((9.0, 2.35), (11.5, 2.7), (13.5, 2.9), (7.5, 2.3), (10.5, 2.2), (3.6, 1.25), (8.0, 2.5), (8.5, 1.9),
          (9.0, 2.35), (11.5, 2.7), (10.5, 2.2), (9.0, 2.35), (11.5, 2.7), (10.5, 2.2))


# groves that hold the picture of the reveal together: (x, y, radius, how much thicker). Left and right of the lake, behind the last houses, at the viaduct's ends
GROVES = ((-84, -96, 20, 0.9), (-62, -152, 13, 0.7), (-104, -46, 20, 0.7), (70, -146, 14, 0.7), (88, -92, 20, 0.6), (-58, 34, 16, 0.6), (60, 38, 16, 0.6), (0, 72, 26, 0.8), (-88, -190, 20, 0.6), (90, -190, 20, 0.6))
MEADOWS = ((-52, -112, 17), (54, -108, 15), (-118, -126, 22), (112, -40, 16), (-112, 6, 18), (-160, -215, 34), (170, -190, 32), (-205, -60, 30), (205, 10, 34), (120, 130, 28), (-110, 120, 30))


# the firs that are taller than 165 pixels in SH040 (assets/06/shore06.py lists them), x and y
NEAR = ((-34.1, -87.3), (31.9, -94.8), (-53.4, -95.8), (32.0, -89.4), (34.9, -83.6), (-52.2, -74.6), (-56.9, -70.9), (40.4, -88.6), (-49.0, -37.6), (37.3, -84.6), (-78.8, -65.8), (-87.4, -79.5), (-73.0, -80.4),
        (-52.3, -57.2), (-45.8, -52.8), (49.7, -72.2), (-60.8, 22.2), (-113.2, -61.8), (69.5, -50.3), (49.5, -36.5), (75.2, -47.6), (-59.8, -92.2), (-89.7, 52.4), (53.7, -64.8), (74.4, -51.5), (-67.0, -95.8))


def spots(x, y, table):
    """Largest of a number of soft round spots, 0..1 (times the fourth number when there is one)."""
    return np.max([(q[3] if len(q) > 3 else 1.0) * np.exp(-0.5 * ((x - q[0]) ** 2 + (y - q[1]) ** 2) / q[2] ** 2) for q in table], 0)


LIT_TOO = [(50, -144), (52, -134), (57, -132), (56, -103), (50, -91), (70, -106)]
SNOWED = [(-47, -131), (46, -147), (40, -89)]
# lit for the flight of the sleigh (SH130 f2600 to f2688), in groups of 3, 5 and 3: x, y, row of FIR_WEARS. Placed last of all, so that no other tree changes its lights
LIT_LATE = [(67.7, 115.9, 0), (75.8, 108.7, 2), (80.8, 109.2, 3), (-31.4, 104.5, 0), (-35.5, 116.1, 2), (-32.3, 114.1, 3), (-29.9, 130.0, 1), (-18.2, 120.3, 0), (-9.6, 103.6, 2), (-1.1, 104.3, 0), (12.5, 104.3, 3)]


MIDDLE = ("SH080", "SH100", "SH110", "SH130")                                             # here firs that are taller than 170 pixels stand in tiers (ENV_forest.tier_fir); the smaller ones keep the plain frosty shape, or the band of forest behind them goes dark (SH130)


def seen_large(pos, height, shots=MIDDLE, px=170):
    """Trees that stand taller than px pixels in the finished picture of these shots (assets/06/lens.npz): bool (n)."""
    mid, big = pos + np.column_stack([np.zeros((len(pos), 2)), height / 2]), np.zeros(len(pos), bool)
    for r in lens06.load(shots):
        d = mid - r[1:4]
        z = -(d @ r[10:13])
        k = r[13] / 36 * 1920 / np.maximum(z, 1e-3)
        big |= (z > 1) & (np.abs(d @ r[4:7]) * k < 960 + 3 * k) & (np.abs(d @ r[7:10]) * k < 402 + height * k / 2) & (height * k > px)
    return big


@lru_cache(None)
def forest():
    """dict: pos (n, 3), kind, yaw, size, reach (radius on the ground), lights (bool). Thick on the slopes, open near the village, with clearings."""
    rng = np.random.default_rng(66)
    step = 5.1
    gx, gy = np.meshgrid(np.arange(-430, 431, step), np.arange(-640, 440, step))
    x = (gx + rng.uniform(-0.46, 0.46, gx.shape) * step).ravel()
    y = (gy + rng.uniform(-0.46, 0.46, gy.shape) * step).ravel()
    n = len(x)
    clump = N1.fbm(x / 58.0 + 3, y / 58.0 - 8, 3)
    d_vil = np.hypot(x / 1.0, np.where(y > 0, y, np.where(y < -95, y + 95, 0.0)))        # distance from the village's spine
    d_ctr = np.hypot(x, y + 60)
    p = S.smooth(-0.28, 0.16, clump + 0.55 * S.smooth(70, 230, d_ctr) - 0.10)
    p *= 0.35 + 0.65 * S.smooth(45, 120, d_vil)
    open_ = S.smooth(0.10, 0.34, N2.fbm(x / 88.0 + 11, y / 88.0 + 4, 2)) * S.smooth(120, 190, d_ctr)            # clearings: white shapes between the dark ones
    p = np.maximum(p * (1 - 0.94 * open_) * (1 - 0.95 * S.smooth(0.25, 0.7, spots(x, y, MEADOWS))), spots(x, y, GROVES))
    p *= 1 - S.smooth(390, 470, d_ctr) * 0.8
    r_kind = rng.random(n)
    kind = np.select([r_kind < 0.20, r_kind < 0.38, r_kind < 0.50, r_kind < 0.68, r_kind < 0.82, r_kind < 0.90, r_kind < 0.96], [0, 1, 2, 3, 4, 5, 6], 7)
    kind = np.where((kind == 2) & (d_vil < 90), 3, kind)                                # the tallest stay away from the roofs
    size = rng.uniform(0.74, 1.18, n) * (1 + 0.22 * S.smooth(150, 380, d_ctr))
    reach = np.array([s[1] for s in SHAPES])[kind] * size
    ok = rng.random(n) < p
    ok &= tree_free(x, y, reach)
    i = np.flatnonzero(ok)
    x, y, kind, size, reach = x[i], y[i], kind[i], size[i], reach[i]
    m, g = mountains(x, y), far_ground(x, y)
    # not on steep rock and not above the tree line
    e = 2.0
    zx, zy = ground_all(x + e, y) - ground_all(x - e, y), ground_all(x, y + e) - ground_all(x, y - e)
    slope = np.hypot(zx, zy) / (2 * e)
    z = np.maximum(m, g)
    ok = (slope < 0.72) & (z < 92 + 14 * N2(x / 30.0, y / 30.0))
    x, y, kind, size, reach, z, slope = (v[ok] for v in (x, y, kind, size, reach, z, slope))
    # what the low flight of SH010 needs: tops under Z 14 below its path, and no tree in the notch higher than 2.9 degrees seen from (0, -285, 33)
    top = z + np.array([q[0] for q in SHAPES])[kind] * size
    ok = ~((np.abs(x) < 62) & (y < -186) & (y > -304) & (top > 13.5))
    far = np.hypot(x, y + 285)
    ok &= ~((np.abs(np.degrees(np.arctan2(x, y + 285))) < 14.5) & (y > -20) & (np.degrees(np.arctan2(top - 33, far)) > 2.35 + 1.5 * N1.fbm(x / 47.0 + 5, y / 300.0, 2)))      # not one level edge
    x, y, kind, size, reach, z, slope = (v[ok] for v in (x, y, kind, size, reach, z, slope))
    d = np.hypot(x, y)
    # fairy lights: along everything the film visits, scattered further out, none on birches
    way = np.minimum.reduce([np.abs(S.rail_near(x, y)[0]) - 4, np.abs(np.hypot(x, y + 135) - 40), np.hypot(np.maximum(np.abs(x) - 30, 0), np.maximum(np.abs(y + 45) - 60, 0))])
    group = S.smooth(0.10, 0.30, N3.fbm(x / 46.0 + 7, y / 46.0 + 2, 2))                     # further out only here and there a lit group, like a farm in the woods
    pl = 0.72 * np.exp(-np.maximum(way, 0) / 11.0) + 0.20 * group * np.exp(-np.maximum(way - 10, 0) / 80.0) + 0.004
    lights = (rng.random(len(x)) < pl) & (kind != 7) & (d < 318)
    d = dict(pos=np.stack([x, y, z - 0.18 - 0.55 * slope * 0.6], 1), kind=kind, yaw=rng.uniform(0, TAU, len(x)), size=size, reach=reach, lights=lights)
    keep = peak_free(d["pos"])                                                          # last, so that no other tree changes its place, turn or lights
    d = {k: v[keep] for k, v in d.items()}
    x, y, reach = d["pos"][:, 0], d["pos"][:, 1], d["reach"]
    # a few old giants that frame the glide on both sides, outside the lane of the lens
    B = np.array(GIANTS)
    away = (np.hypot(x[:, None] - B[:, 0], y[:, None] - B[:, 1]) > reach[:, None] * 0.7 + B[:, 3] * 2.0).all(1)
    d = {k: v[away] for k, v in d.items()}
    bz = np.maximum(mountains(B[:, 0], B[:, 1]), far_ground(B[:, 0], B[:, 1])) - 0.4
    e = dict(pos=np.column_stack([B[:, :2], bz]), kind=B[:, 2].astype(int), yaw=np.arange(len(B)) * 1.3, size=B[:, 3], reach=np.array([s[1] for s in SHAPES])[B[:, 2].astype(int)] * B[:, 3], lights=B[:, 4] > 0)
    d = {k: np.concatenate([d[k], e[k]]) for k in d}
    # those that stand large in SH040 and at SH010's glide get real boughs (ENV_forest.old_fir): shapes 8, 9, 10 = 0, 1, 4 seen from near; the others change to the nearest of these at the same height
    near = np.hypot(d["pos"][:, 0, None] - np.array(NEAR)[:, 0], d["pos"][:, 1, None] - np.array(NEAR)[:, 1]).min(1) < 0.3
    near[-len(B):] = True
    near &= d["kind"] < 5
    tiers = seen_large(d["pos"], np.array([s[0] for s in SHAPES])[d["kind"]] * d["size"]) & (d["kind"] < 7) & ~near
    # by hand, for the first look over the valley (SH010 f97 to f245): two small lit groups on the right shore as well, and three firs in the front that are snowed under and wear no lights
    at = lambda Q: np.array([np.argmin(np.hypot(d["pos"][:, 0] - x, d["pos"][:, 1] - y)) for x, y in Q])
    d["lights"][at(LIT_TOO)] = True
    d["white"] = np.zeros(len(d["kind"]), bool)
    d["white"][at(SNOWED)] = True
    d["lights"][d["white"]] = False
    d["late"] = np.full(len(d["kind"]), -1)
    d["late"][at([q[:2] for q in LIT_LATE])] = [q[2] for q in LIT_LATE]
    d["lights"] |= d["late"] >= 0
    k, h = d["kind"], np.array([q[0] for q in SHAPES])
    to = np.array([0, 1, 1, 0, 4, 0, 0])[np.minimum(k, 6)]
    d["size"] = np.where(near | tiers, d["size"] * h[k] / h[to], d["size"])
    d["kind"] = np.where(near | tiers, np.array([8, 9, 9, 8, 10, 8, 8])[np.minimum(k, 6)] + 3 * tiers, k)
    return d


LONERS = ((242, 358), (278, 236), (-285, 248))                                          # seen alone before a peak in SH010 f97-192


def peak_free(P):
    """The peaks stay bare, or a single fir on them turns the mountain into a hill (00, 22 Dec): thick wood climbs their foot in tongues, and nobody stands alone up there or before them."""
    x, y = P[:, 0], P[:, 1]
    up = mountains(x, y) - far_ground(x, y)                                             # metres above the valley floor, negative off the peaks
    ok = up < tree_line(x, y)
    need = np.where(up > 2.0, 8, np.where((up > -9.0) | (np.hypot(x, y + 60) > 330), 4, 0))
    for _ in range(4):                                                                  # taking one away can leave another alone
        i, q = np.flatnonzero(ok), np.flatnonzero(ok & (need > 0))
        n = np.array([(np.hypot(x[i] - x[j], y[i] - y[j]) < 15.0).sum() - 1 for j in q])
        ok[q[n < need[q]]] = False
    for a, b in LONERS:
        ok &= np.hypot(x - a, y - b) > 6.0
    return ok


def tree_free(x, y, reach):
    """Where trees may stand: off houses (2 m from walls, roofs counted), railway, lake, stream, path, camera lane, and out of the village itself."""
    ok = footprint_gap(x, y) > 2.0 + 0.6 * reach
    ok &= np.hypot(x, y) > 47.0 + 0.5 * reach
    ok &= path_gap(x, y) > 1.5 + 0.6 * reach
    ok &= thing_gap(x, y) > 0.8 + 0.35 * reach
    ok &= ~((np.abs(x) < 26 + 0.5 * reach) & (y > -98) & (y < 0))
    ok &= np.abs(S.rail_near(x, y)[0]) > 5.2 + reach
    ok &= np.hypot(x, y + 135) > 41.5 + reach
    ok &= ~((np.abs(x) < 9 + reach) & (y > -108) & (y < -90))
    stream = np.abs(x - S.river_x(y)) < 10.5 + reach + 6.0 * S.smooth(-230, -330, y)
    ok &= ~(stream & (y < -160))
    ok &= ~((np.abs(x) < 62) & (y < -168) & (y > -241))                              # the view of the viaduct and the glide of SH010 stay open
    ok &= ~((np.abs(x) < 24 + reach) & (y < -165) & (y > -300))                      # the flight of SH010
    return ok


if __name__ == "__main__":
    f = forest()
    print("trees", len(f["pos"]), "with lights", int(f["lights"].sum()), "kinds", np.bincount(f["kind"]))
    x, y = np.meshgrid(np.linspace(-700, 700, 281), np.linspace(-760, 640, 281))
    m = mountains(x, y)
    print("peaks up to %.0f m" % m.max())
