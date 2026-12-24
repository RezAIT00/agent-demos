"""Real snow on 05's paving: where people stand and walk, the drifts along the edges of the square, prints, crumbs. square06.py makes the surface of the square from it, street06.py that of Main Street. Part of ENV_terrain (objects ENV_terrain_edges_*).

05 owns the stones and the trodden snow painted between them; everything here lies on top. Where people stand and walk comes from assets/06/feet/*.npz (who06.py), so no drift grows through a leg.
Heights: `drifts(x, y)` in metres above the paving, 0 or less where there is none."""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import math
from functools import lru_cache
from pathlib import Path

import numpy as np

import shape06 as S
import skirt06 as SK
import square06 as SQ
import street06 as ST
from core import world as W

HERE = Path(__file__).resolve().parent
A = np.array
TAU = 2 * math.pi
N = S.Noise(81)
smooth = S.smooth
OUTDOOR = ("SH010", "SH020", "SH030", "SH060", "SH100", "SH110", "SH120", "SH130")
# what stands on the edge of the square: (angle in degrees, radius, half width along the ring, half depth). Stalls and benches of 05 (layout05), the bandstand
STALLS = [(-64, 21.0, 1.5, 0.9), (-86, 21.2, 1.5, 0.9), (62, 21.1, 1.5, 0.9), (84, 21.2, 1.5, 0.9), (120, 21.0, 1.5, 0.9)]
BENCHES = [(-46, 20.3), (-102, 20.6), (-146, 20.4), (36, 20.5), (102, 20.6), (141, 20.3), (160, 20.6)]
STAND = (-18.6, 12.2, 2.7)
OPEN = ((-13, 13), (-40, -34), (167, 180), (-180, -167), (-91, -77), (76, 90), (-134, -122), (118, 130))          # ways into the square (ENV_square.OPEN)


# ================================================================== people
@lru_cache(None)
def feet():
    """(x, y) of every place where a foot stands still on the paving, and [(x, y, direction, side)] of single steps."""
    still, steps = [], []
    for sid in OUTDOOR:
        f = HERE / "feet" / f"{sid}.npz"
        if not f.exists():
            continue
        R = np.load(f)["rows"]
        for i in np.unique(R[:, 0]):
            for s in (0, 1):
                q = R[(R[:, 0] == i) & (R[:, 2] == s)]
                if len(q) < 2:
                    continue
                d = np.hypot(*(q[1:, 3:5] - q[:-1, 3:5]).T)
                low = q[:, 5] < np.quantile(q[:, 5], 0.35) + 0.035
                rest = np.r_[d < 0.02, False] & low & (q[:, 5] < 0.25)
                p = q[rest]
                for k, row in enumerate(p):
                    if k == 0 or np.hypot(*(row[3:5] - p[k - 1][3:5])) > 0.10:
                        steps.append((row[3], row[4], math.atan2(row[7] - row[4], row[6] - row[3]), s))
                still.append(q[q[:, 5] < 0.35][:, 3:5])
    return (np.unique(np.round(np.concatenate(still), 1), axis=0) if still else np.zeros((0, 2))), A(steps).reshape(-1, 4)


def _near(x, y, P, cell=1.0):
    """Distance to the nearest of the points P, exact up to `cell` metres, `cell` beyond."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    out = np.full(x.shape, cell)
    if not len(P):
        return out
    st = 0.10                                                                    # a coarse distance picture is enough: the drifts have soft feet
    x0, y0 = min(x.min(), P[:, 0].min()) - cell, min(y.min(), P[:, 1].min()) - cell
    nx, ny = int((max(x.max(), P[:, 0].max()) + cell - x0) / st) + 2, int((max(y.max(), P[:, 1].max()) + cell - y0) / st) + 2
    D = np.full((ny, nx), cell)
    k = int(cell / st)
    oy, ox = np.mgrid[-k:k + 1, -k:k + 1]
    dd = np.hypot(ox, oy) * st
    for px, py in P:
        i, j = int(round((py - y0) / st)), int(round((px - x0) / st))
        a, b, c, d = max(0, i - k), min(ny, i + k + 1), max(0, j - k), min(nx, j + k + 1)
        D[a:b, c:d] = np.minimum(D[a:b, c:d], dd[a - i + k:b - i + k, c - j + k:d - j + k])
    u, v = (x - x0) / st, (y - y0) / st
    i, j = np.floor(v).astype(int), np.floor(u).astype(int)
    fu, fv = u - j, v - i
    return (D[i, j] * (1 - fu) + D[i, j + 1] * fu) * (1 - fv) + (D[i + 1, j] * (1 - fu) + D[i + 1, j + 1] * fu) * fv


# ================================================================== heights
def _angle(x, y):
    return np.degrees(np.arctan2(x, -np.asarray(y, float)))


def drifts(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    r, a = np.hypot(x, y), _angle(x, y)
    n1, n2, n3 = N.fbm(x * 0.33, y * 0.33, 3), N.fbm(x * 1.1 + 40, y * 1.1, 2), N.fbm(x * 3.7, y * 3.7 + 9, 2)
    # 1. the rim of the square: a bank that breaks off into tongues, lower at every way in
    way = np.ones(x.shape)
    for lo, hi in OPEN:
        way = np.minimum(way, smooth(0.5, 5.0, np.maximum(lo - a, a - hi)))
    foot = 19.55 + 0.75 * n1 + 0.30 * n2 + 1.5 * (1 - way)
    h = (0.27 + 0.12 * n1) * smooth(foot, foot + 1.35, r) * way
    # 2. round the feet of stalls and benches, and on the side of the bandstand that looks at the tree
    for q, qr, w, d in STALLS + [(q, qr, 0.95, 0.35) for q, qr in BENCHES]:
        t = math.radians(q)
        dx, dy = x - qr * math.sin(t), y + qr * math.cos(t)
        u, v = dx * math.cos(t) + dy * math.sin(t), dx * math.sin(t) - dy * math.cos(t)          # along the ring, outwards
        out = np.hypot(np.maximum(np.abs(u) - w, 0), np.maximum(np.abs(v) - d, 0))
        h = h * (1 - 0.72 * smooth(w + 0.9, w + 0.1, np.abs(u)) * smooth(d + 0.4, d, v) * (np.abs(v) < 3))            # swept in front of them
        h = np.maximum(h, (0.15 + 0.05 * n2) * smooth(0.55 + 0.25 * n1, 0.02, out))
    out = np.abs(np.hypot(x - STAND[0], y - STAND[1]) - STAND[2])
    h = np.maximum(h, (0.24 + 0.08 * n1) * smooth(0.95 + 0.35 * n2, 0.1, out) * (np.hypot(x - STAND[0], y - STAND[1]) > STAND[2] - 0.1))
    # 3. low swept ridges between the dancers' outer lane and the rim: broken crescents, as brooms leave them
    for c, at, half, w, top in ((18.1, -18, 20, 0.55, 0.15), (17.9, 52, 13, 0.50, 0.13), (18.4, 100, 15, 0.60, 0.16), (18.0, 146, 17, 0.55, 0.14), (18.2, -110, 15, 0.60, 0.16), (17.8, -70, 11, 0.45, 0.12), (18.3, -152, 14, 0.55, 0.15)):
        da = np.abs((a - at + 180) % 360 - 180)
        q = np.abs(r - c - 0.45 * n1 - 0.02 * (a - at) * (1 if at > 0 else -1) * 0.5) / w
        h = np.maximum(h, top * (1 + 0.45 * n2) * smooth(1.0, 0.05, q) * smooth(half, half * 0.45, da + 4 * n2))
    h = h * (1 + 0.10 * n3) + 0.008 * n3
    # nobody stands in a drift: a trodden hollow round every foot, the landing place of SH110 and the lanes of the dance stay as they are
    still, _ = feet()
    d = _near(x, y, still, 0.8)
    h = h * smooth(0.16, 0.62, d)
    c = W.snowdrift()
    h = h * smooth(2.7, 3.6, np.hypot(x - c[0], y - c[1]))
    h = h * np.where(r < 21.6, np.maximum(smooth(16.35, 16.9, r), smooth(11.15, 11.6, r) * smooth(14.85, 14.4, r)), 1.0) * smooth(22.3, 21.7, r)
    return h - 0.006


# ================================================================== prints and tracks
def snowy(x, y):
    """Where the paving carries enough snow for a print: patches, painted by chance (05's picture has its own)."""
    return N.fbm(np.asarray(x) * 0.45 + 20, np.asarray(y) * 0.45 - 60, 3) > -0.34


@lru_cache(None)
def prints(most=7000):
    """(x, y, direction, side, size): steps of the people of the film, and walks of those who went home before it began. None on the drifts, none closer than 12 cm to the next."""
    rng = np.random.default_rng(83)
    _, st = feet()
    rows = [np.c_[st[(np.hypot(st[:, 0], st[:, 1]) > 7.6)], np.zeros((st[:, 0:1][(np.hypot(st[:, 0], st[:, 1]) > 7.6)]).shape) + 0.125]] if len(st) else []

    def walk(P, size, stride):
        P = A(P, float)
        t = np.linspace(0, len(P) - 1, 400)
        i = np.clip(t.astype(int), 0, len(P) - 2)
        f = (t - i)[:, None]
        Q = P[i] * (1 - f) + P[i + 1] * f
        for _ in range(14):
            Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
        L = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
        q = np.arange(rng.uniform(0, stride), L[-1], stride)
        q = q + rng.uniform(-0.03, 0.03, len(q))
        X = np.stack([np.interp(q, L, Q[:, k]) for k in (0, 1)], 1)
        D = np.stack([np.interp(q + 0.15, L, Q[:, k]) - np.interp(q - 0.15, L, Q[:, k]) for k in (0, 1)], 1)
        a = np.arctan2(D[:, 1], D[:, 0])
        s = np.arange(len(q)) % 2
        off = (0.075 + 0.25 * size) * np.where(s, -1, 1)
        rows.append(np.column_stack([X[:, 0] - np.sin(a) * off, X[:, 1] + np.cos(a) * off, a + np.where(s, -0.12, 0.12) + rng.normal(0, 0.05, len(q)), s, np.full(len(q), size)]))
    for pts, size, stride in ST.trails():                                         # Main Street: single little trails, each to a door
        walk(pts, size, stride)
    ways = [0, -37, -84, -128, 172, 124, 83, 36, 62, -64, 120, 102, -102]
    pol = lambda a, r: (r * math.sin(math.radians(a)), -r * math.cos(math.radians(a)))
    for k in range(120):                                                          # from way to way, round the tree
        a, b = rng.choice(ways, 2, replace=False)
        d = (b - a + 180) % 360 - 180
        r = rng.uniform(8.2, 18.8)
        walk([pol(a, 21.0), *[pol(a + d * t, r + rng.uniform(-0.8, 0.8)) for t in np.linspace(0.12, 0.88, 7)], pol(b, 21.0)], rng.choice([0.085, 0.10, 0.12, 0.15]), rng.uniform(0.34, 0.55))
    for at, rr in ((-70, 13.4), (-118, 12.6), (150, 13.0), (96, 14.0)):              # children ran in rings here
        c = A(pol(at, rr))
        t = np.linspace(0, TAU * 1.6, 60)
        walk(c + np.stack([np.cos(t), np.sin(t)], 1) * (1.15 + 0.35 * np.sin(2.3 * t))[:, None], 0.085, 0.30)
    R = np.concatenate(rows)
    r = np.hypot(R[:, 0], R[:, 1])
    ok = snowy(R[:, 0], R[:, 1]) & (r > SK.edge(np.arctan2(R[:, 0], -R[:, 1])) + 0.35) & (drifts(R[:, 0], R[:, 1]) < 0.012) & (np.hypot(R[:, 0] - W.snowdrift()[0], R[:, 1] - W.snowdrift()[1]) > 2.6)
    ok &= r < 20.8
    t = ST.parts(R[:, 0], R[:, 1])[0]
    ok |= (np.abs(R[:, 0]) < 4.4) & (R[:, 1] > -93) & (R[:, 1] < ST.Y1) & (t > 0.007) & (t < 0.09)
    R = R[ok]
    seen, keep = set(), []
    for i, p in enumerate(R):                                                    # the first come first: those of the film
        k = (int(p[0] // 0.13), int(p[1] // 0.13))
        if not any((k[0] + a, k[1] + b) in seen for a in (-1, 0, 1) for b in (-1, 0, 1)):
            seen.add(k)
            keep.append(i)
    return R[keep[:most]]


# ================================================================== crumbs
@lru_cache(None)
def crumbs(n=9000):
    """(x, y, radius, z): lumps that rolled off: square06.crumbs() and those of Main Street, at the foot of the banks and round the patches of bare stones."""
    rng = np.random.default_rng(84)
    sq = SQ.crumbs()
    still, _ = feet()
    m = 90000                                                                    # Main Street: at the foot of the banks and round the patches of bare stones
    x, y = rng.uniform(-4.3, 4.3, m), rng.uniform(-92.5, -22.5, m)
    t, b, _ = ST.parts(x, y)
    w = 0.55 * (b > 0.02) * (b < 0.45) + 0.30 * (np.abs(t - 0.006) < 0.006) + 0.03
    keep = np.flatnonzero(rng.random(m) < w * 0.28 * (_near(x, y, still, 0.4) > 0.16))[:n // 2]
    size = 0.009 + 0.050 * rng.random(len(keep)) ** 2.8
    return np.concatenate([sq, np.column_stack([x[keep], y[keep], size, np.maximum(ST.height(x[keep], y[keep]), ST.crown(x[keep], y[keep]))])])


# ================================================================== geometry (inside Blender)
def print_shape(kind, n):
    """A pressed foot on a little apron of snow, 1.0 long along +X: (V, F, hollow). kind 0: a boot, 1: a paw with four toes."""
    u = np.linspace(-1, 1, n)
    X, Y = np.meshgrid(u * 0.92, u * 0.66)
    blob = lambda cx, cy, rx, ry: np.hypot((X - cx) / rx, (Y - cy) / ry) - 1.0                          # below 0 inside
    if kind == 0:
        d = np.minimum(blob(0.16, 0.02, 0.40, 0.235), blob(-0.34, -0.02, 0.22, 0.19))
    else:
        d = np.minimum.reduce([blob(-0.10, 0, 0.27, 0.25), blob(0.20, 0.25, 0.14, 0.105), blob(0.34, 0.09, 0.15, 0.105), blob(0.34, -0.09, 0.15, 0.105), blob(0.20, -0.25, 0.14, 0.105)])
    out = np.hypot(X / 0.80, Y / 0.54)
    apron = smooth(1.12, 0.72, out + 0.09 * np.sin(5 * np.arctan2(Y, X) + kind) + 0.05 * np.sin(9 * np.arctan2(Y, X)))
    Z = 0.075 * apron + 0.050 * np.exp(-((d - 0.22) / 0.20) ** 2) * apron - 0.095 * smooth(0.10, -0.28, d) - 0.020
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    j, i = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing="ij")
    k = (j * n + i).ravel()
    F = np.stack([k, k + 1, k + n + 1, k + n], 1)
    F = F[(Z.ravel()[F] > -0.018).any(1)]
    return V, F, smooth(0.10, -0.20, d).ravel()


def snow_material(K, mat_lib):
    """The snow of the edges: clean white with blue in it, violet-blue in every hollow (attribute `hollow`), with sparkles near the lens."""
    m, g = K.new_material("LAND_edges", "5")
    if g is None:
        return m
    from types import SimpleNamespace
    P = SimpleNamespace(color="#E3ECFF", vary=0.0, snow=0.0, size=1.0)
    v = g.coords("world")
    c, r, h = mat_lib.snow_parts(g, P, v, "cap")
    c = g.mix(g.clamp(g.attr("hollow")) * 0.80, c, "#8796DC")
    wet = g.clamp(g.attr("wet"))                                                 # joints of the cobbles without snow (square06)
    c, r = g.mix(wet, c, "#26305F"), g.lerp(wet, r, 0.25)
    w, n = mat_lib.glints(g, v, 0.005, 0.10)
    mat_lib.sparkle(g, mat_lib.surface(g, P, c, r, h, spec=0.18, sheen=0.18, sheen_rough=0.6, sss=mat_lib.near(g, 12, 30) * 0.5, sss_radius=(0.22, 0.45, 1.0), sss_scale=0.05, output=False), w, n)
    return m


def build(quality, col, root, aid="ENV_terrain"):
    import kit06 as K
    from lib import mat_lib
    mat = snow_material(K, mat_lib)
    q = ("proxy", "mid", "hero").index(quality)
    SQ.build(q, col, root, aid, mat, quality)
    # prints in Main Street: eight shapes, instances (in the square they are pressed into the surface)
    P = prints()
    P = P[P[:, 1] < ST.Y1]
    if q:
        n = (0, 15, 27)[q]
        shapes = []
        for kind in (0, 1):
            v, f, hol = print_shape(kind, n)
            for sg in (1, -1):
                shapes.append(K.mesh(f"{aid}_print{kind}{sg}", v * (1, sg, 1), f if sg > 0 else f[:, ::-1], [mat], 0, True, {"hollow": hol}))
        c = K.shapes_collection(f"{aid}_prints_{quality}", shapes)
        rng = np.random.default_rng(85)
        kind = np.where(P[:, 4] < 0.11, 2, 0) + P[:, 3].astype(int)
        size = P[:, 4] * 2.05
        K.scatter(f"{aid}_edges_prints", col, root, c, np.column_stack([P[:, 0], P[:, 1], ST.height(P[:, 0], P[:, 1]) + 0.035 * size]), kind, np.column_stack([0 * P[:, 2], 0 * P[:, 2], P[:, 2]]), np.column_stack([size, size, size * rng.uniform(0.75, 1.1, len(P))]), [mat])
    b = K.Bag()                                                                  # sledge tracks of Main Street
    ST.groove_strips(b, K)
    b.object(f"{aid}_edges_tracks", col, root, [mat])
    ST.build(q, col, root, aid, mat, quality)
    # crumbs: six lumps, instances
    C = crumbs() if q else crumbs()[::6]
    rng = np.random.default_rng(86)
    lumps = []
    for i in range(6):
        v, f = K.ball((0, 0, 0), 1.0, (6, 8, 12)[q], (4, 5, 8)[q])
        w = rng.uniform(0, 6.3, 3)
        v = v * (1 + 0.20 * np.sin(v[:, [1]] * 3 + w[0]) + 0.16 * np.sin(v[:, [0]] * 4 + w[1]) + 0.12 * np.sin(v[:, [2]] * 5 + w[2])) * (1.0, rng.uniform(0.7, 1.0), rng.uniform(0.6, 0.85))
        lumps.append(K.mesh(f"{aid}_crumb{i}", v, f, [mat], 0, True))
    c = K.shapes_collection(f"{aid}_crumbs_{quality}", lumps)
    n = len(C)
    K.scatter(f"{aid}_edges_crumbs", col, root, c, np.column_stack([C[:, 0], C[:, 1], C[:, 3] + 0.45 * C[:, 2]]), rng.integers(0, 6, n), rng.uniform(0, TAU, (n, 3)) * (0.08, 0.08, 1), C[:, 2], [mat])
    print(f"[film] {aid}: {len(P)} prints in the street, {n} crumbs")

