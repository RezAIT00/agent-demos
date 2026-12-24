"""The snow of the square as ONE surface on 05's paving: a few large quiet areas, a few large open ones where wet cobbles look out, thick round edges that melted back round the stones, and what a dance leaves
behind (prints, rings of trodden snow, drag marks of turning feet, crumbs, three or four heaps swept aside). Everything is pressed INTO the surface; nothing lies on it like a sheet. Part of ENV_terrain.

The picture is made on a grid of 2 cm (field()), the mesh takes from it what the lenses see (grid06). Under feet the snow is never thicker than CAP.
    python assets/06/square06.py                 the plan, the snow under every foot, and quick pictures through the lens of SH120 (no Blender) -> build/tmp06_square*.png
    python assets/06/square06.py --save          writes snowtop.npz for lib/snowtop.py (how high the snow lies at a place: for paper and other small things)"""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [p for p in (str(ROOT), str(ROOT / "assets" / "06"), str(ROOT / "assets" / "05")) if p not in sys.path]
import shape06 as S
import skirt06 as SK
import street06 as ST
from core import world as W

A = np.array
TAU = 2 * math.pi
N = S.Noise(88)
smooth = S.smooth
STEP, HALF = 0.02, 22.4                                                            # the grid of the picture
CAP = 0.0165                                                                     # snow under a foot
STONE = 0.0130                                                                   # highest point of a cobble in the lanes of the dance; up to 1 cm more where nobody treads
DOME, DEEP = (2.8, 0.60), 0.048                                                  # their roundness and height
pol = lambda a, r: (r * math.sin(math.radians(a)), -r * math.cos(math.radians(a)))

# open areas: angle, radius (as in ground06: 0 = south, clockwise seen from below), half length along the ring, half width, turn against the ring in degrees. Few and large, where the two lanes of the dance wore the
# snow away. The lens of SH120 goes from 12 to -180 at radius 13
OPEN = [(-107, 14.1, 3.5, 1.30, 4), (-118, 10.0, 2.5, 0.95, -6), (-40, 10.3, 3.0, 1.10, 5), (-52, 14.7, 3.1, 1.20, -5), (178, 14.2, 3.4, 1.25, -4), (163, 10.1, 2.4, 0.95, 6), (18, 14.5, 3.2, 1.20, 5), (66, 10.4, 2.8, 1.05, -5),
        (112, 14.4, 3.3, 1.25, 4)]
# heaps swept aside: angle, radius, size, height, turn. Between the two lanes of the dance; where 10 puts feet they melt away by themselves
HEAPS = [(-113, 11.9, 0.50, 0.15, 0.4), (-97, 16.9, 0.75, 0.19, 1.2), (-137, 16.8, 0.65, 0.17, 2.0), (-44, 12.1, 0.55, 0.16, 0.9), (-66, 17.0, 0.70, 0.18, 0.2), (-178, 11.7, 0.50, 0.15, 1.7), (163, 16.9, 0.75, 0.19, 0.6), (48, 11.9, 0.5, 0.15, 0.3), (108, 16.9, 0.8, 0.2, 1.0)]


def blur(a, n, times=2):
    """Box filter of 2n + 1 cells, `times` over."""
    s = 2 * n + 1
    for _ in range(times):
        for ax in (0, 1):
            p = np.pad(a, [(n + 1, n) if k == ax else (0, 0) for k in (0, 1)], mode="edge").cumsum(ax, dtype="f8")
            a = ((np.take(p, range(s, p.shape[ax]), ax) - np.take(p, range(0, p.shape[ax] - s), ax)) / s).astype("f4")
    return a


# ================================================================== the pattern of the stones
def wave(x, y):
    """The rows are no perfect rings: how far they swing in and out (metres)."""
    return 0.070 * N.fbm(x * 0.55, y * 0.55 + 70, 2) + 0.022 * N(x * 2.1 + 5, y * 2.1)


@lru_cache(None)
def rows():
    """Cobbles in rows round the tree: (radii of the joints, [angles of the joints of each row], number of the first stone of each row)."""
    rng = np.random.default_rng(191)
    r = [6.0]
    while r[-1] < 22.2:
        r.append(r[-1] + rng.uniform(0.130, 0.205))
    cut = []
    for a, b in zip(r, r[1:]):
        w = 0.135 + 0.205 * rng.random(int(TAU * a / 0.135)) ** 1.35
        w = np.cumsum(w) / ((a + b) / 2)
        k = np.searchsorted(w, TAU)
        cut.append(np.r_[0, w[:k] * TAU / w[k - 1]])
    return A(r), cut, np.r_[0, np.cumsum([len(c) - 1 for c in cut])]


@lru_cache(None)
def nature():
    """Per stone: size 0.8..1.05, how far it stands out (m), 1 = snow lies on it, a number 0..1."""
    rng = np.random.default_rng(199)
    m = rows()[2][-1]
    return np.column_stack([rng.uniform(0.80, 1.05, m), np.clip(rng.normal(-0.0015, 0.0032, m), -0.0085, 0.0015), rng.random(m) < 0.16, rng.random(m)])


def domes(x, y):
    """(0..1: how far a place is from the joints, 1 in the middle of a stone; number of the stone)."""
    R, cut, first = rows()
    r, a = np.hypot(x, y) + wave(x, y), np.arctan2(x, -y) % TAU
    k = np.clip(np.searchsorted(R, r) - 1, 0, len(cut) - 1)
    out, num = np.zeros(x.shape, "f4"), np.zeros(x.shape, "i4")
    order = np.argsort(k, kind="stable")
    at = np.searchsorted(k[order], np.arange(len(cut) + 1))
    size = nature()[:, 0]
    for i in range(len(cut)):
        q = order[at[i]:at[i + 1]]
        if not len(q):
            continue
        c = cut[i]
        j = np.clip(np.searchsorted(c, a[q]) - 1, 0, len(c) - 2)
        u = 2 * (a[q] - c[j]) / (c[j + 1] - c[j]) - 1
        v = 2 * (r[q] - R[i]) / (R[i + 1] - R[i]) - 1
        num[q] = first[i] + j
        out[q] = np.clip(1 - (np.abs(u) ** 3.4 + np.abs(v) ** 3.4) ** (1 / 3.4) / (0.95 * np.minimum(size[num[q]], 1)), 0, 1)
    return out, num


# ================================================================== what the dance leaves
@lru_cache(None)
def turns():
    """Couples that turned on the spot: (x, y, radius, start, sweep, width)."""
    rng = np.random.default_rng(192)
    out = []
    for lane, w, n in ((9.9, 0.7, 17), (14.6, 0.7, 25), (12.4, 0.5, 9)):
        for k in range(n):
            at = 360 * (k + rng.uniform(0.2, 0.8)) / n
            x, y = pol(at, lane + rng.uniform(-w, w))
            q = rng.uniform(0.42, 0.95)
            s, d = rng.uniform(0, TAU), rng.choice((-1, 1))
            out.append((x, y, q, s, d * rng.uniform(2.2, 5.0), rng.uniform(0.055, 0.085)))
            if rng.random() < 0.75:                                                     # the partner's foot, outside or inside
                out.append((x + rng.uniform(-0.05, 0.05), y + rng.uniform(-0.05, 0.05), q + rng.uniform(0.20, 0.30), s + rng.uniform(-0.5, 0.9), d * rng.uniform(1.6, 3.6), rng.uniform(0.05, 0.075)))
    return A(out)


@lru_cache(None)
def field():
    """{z, hollow, open, d}: the surface in metres above Z = 0 (below 0 where there is no snow), its blueness, and the distance to the edge of the open areas, on the 2 cm grid (row = y, column = x)."""
    import ground06 as G
    n = int(round(2 * HALF / STEP)) + 1
    g = (np.arange(n) * STEP - HALF).astype("f4")
    # soft things on 8 cm, brought to 2 cm without corners
    m = 4
    gc = g[::m]
    Xc, Yc = np.meshgrid(gc.astype(float), gc.astype(float))
    rc, ac = np.hypot(Xc, Yc), np.degrees(np.arctan2(Xc, -Yc))
    up = lambda a: blur(np.repeat(np.repeat(a.astype("f4"), m, 0), m, 1)[:n + 3, :n + 3][m // 2 - 2:][:, m // 2 - 2:][:n, :n], 2, 2)
    n1, n2, n3 = N.fbm(Xc * 0.30, Yc * 0.30, 2), N.fbm(Xc * 0.95 + 40, Yc * 0.95, 2), N.fbm(Xc * 2.6, Yc * 2.6 + 9, 2)
    f = np.full(Xc.shape, -9.0)
    r0 = np.random.default_rng(198)
    spots = []
    for a, r, hl, hw, turn in OPEN:                                                         # no ovals: each is a large spot with three smaller ones that grew into it
        spots.append((*pol(a, r), hl * 0.80, hw * 0.92, a + turn))
        t = math.radians(a + turn)
        for k in (-1, 1, r0.choice((-0.5, 0.5))):
            c, s = k * hl * r0.uniform(0.62, 0.95), r0.uniform(0.35, 0.80) * hw * r0.choice((-1, 1))
            x0, y0 = pol(a, r)
            spots.append((x0 + c * math.cos(t) - s * math.sin(t), y0 + c * math.sin(t) + s * math.cos(t), hl * r0.uniform(0.30, 0.52), hw * r0.uniform(0.35, 0.62), a + turn + r0.uniform(-35, 35)))
    for x0, y0, hl, hw, turn in spots:
        t = math.radians(turn)
        ex, ey = math.cos(t), math.sin(t)                                                  # along the ring
        dx, dy = Xc - x0, Yc - y0
        u, v = dx * ex + dy * ey, -dx * ey + dy * ex
        u = u + 0.25 * v * v / hw                                                           # bent like the ring, a little like a tongue
        q = np.sqrt((u / hl) ** 2 + (v / hw) ** 2)
        f = np.maximum(f, (1 - q * (1 + 0.50 * n2 + 0.30 * n3)) * hw)
    gy, gx = np.gradient(f, STEP * m)
    d = up(np.clip(f / np.clip(np.hypot(gx, gy), 0.45, 3.0), -1.2, 1.2))                    # metres to the edge, positive in the open
    still, _ = G.feet()
    near = up(G._near(Xc, Yc, still, 1.3))
    drift = up(np.where(rc < 23.5, G.drifts(Xc, Yc), -0.01))
    # the wide ring that a hundred animals trod round the tree: flatter, a little darker, uneven at its borders
    lanes = np.maximum(np.exp(-((rc - 9.9 - 0.5 * n1) / 1.35) ** 4), np.exp(-((rc - 14.6 - 0.6 * n1) / 1.45) ** 4)) * smooth(-0.75, -0.15, n2 + 0.5 * n1)
    calm = smooth(-0.10, 0.22, n1 * 1.2 + 0.25 * n2 + 0.10 - 0.55 * lanes)                          # the large quiet areas
    calm_, n1_, n2_, n3_, ring = up(calm), up(n1), up(n2), up(n3), up(lanes)
    # 1. packed snow with long soft humps
    t = 0.0125 + (0.0035 * n1_ + 0.0030 * n2_ * (1 - 0.6 * calm_)) * (1 - 0.6 * ring) + 0.0035 * calm_ + 0.0012 * n3_ - 0.0012 * ring
    free = smooth(0.35, 1.05, near)
    t = np.clip(t, 0.0085, None) + free * np.clip(0.012 + 0.010 * calm_ + 0.012 * n2_ + 0.006 * n3_, 0, None)
    # 2. the edges: round and thick; whole stones look out or lie under it by chance, others are half covered
    top = STONE + 0.009 * free
    dome, num = np.zeros(d.shape, "f4"), np.zeros(d.shape, "i4")
    I, J = np.nonzero(d > -0.40)
    dome[I, J], num[I, J] = domes(g[J].astype(float), g[I].astype(float))
    each = nature()[num]
    own = np.clip(top + each[..., 1], 0.004, None)                                           # the top of this stone
    soft = smooth(0.40, 0.08, np.abs(d))
    ds = -d - (0.10 * (dome - 0.22) + 0.26 * (each[..., 3] - 0.5)) * soft
    u = np.clip(ds / (0.026 + 1.7 * t), 0, 1)
    lip = np.sqrt(np.clip(1 - (1 - u) ** 2, 0, 1))
    swell = np.exp(-((ds - 0.115) / 0.075) ** 2) * (0.0030 + free * 0.015)
    z = (t + swell) * lip
    joint = -0.0008 + 0.0105 * n2_ + 0.0085 * n3_ + 0.0030 * (each[..., 3] - 0.5)                 # some joints are full of snow, others dark and wet
    wet = (smooth(0.0030, 0.0002, joint) * smooth(0.03, -0.01, ds)).astype("f4")
    fill = smooth(0.0012, 0.0046, joint)                                                      # where a lot of snow stayed it goes over the stones as a tongue; only rows of tops would look like a grating
    joint = np.clip(joint, 0.0010, own - 0.0040) * (1 - fill) + (top + 0.0022 + 0.0016 * n3_) * fill
    pillow = np.where(each[..., 2] > 0, (own + 0.0045) * np.sqrt(np.clip(dome * 3.2, 0, 1)), 0)      # snow lies on single stones
    joint, wet = np.maximum(joint, pillow), wet * (pillow <= 0.0012)
    z = np.maximum(z, joint).astype("f4")
    cover = np.maximum(np.maximum(lip, fill), smooth(0.0, 0.006, pillow)).astype("f4")
    over = (own + 0.0012) * np.sqrt(np.clip(dome * 3.0, 0, 1)) * smooth(0.90, 1.0, np.maximum(lip, fill))       # packed snow goes over a stone, it has no hole there
    # 3. prints and drag marks
    pit, rim, tread = np.zeros(z.shape, "f4"), np.zeros(z.shape, "f4"), np.zeros(z.shape, "f4")

    def window(x, y, e):
        i0, i1, j0, j1 = int((y - e + HALF) / STEP), int((y + e + HALF) / STEP) + 2, int((x - e + HALF) / STEP), int((x + e + HALF) / STEP) + 2
        i0, j0 = max(i0, 0), max(j0, 0)
        return (slice(i0, min(i1, n)), slice(j0, min(j1, n)))

    P = G.prints()
    P = P[P[:, 1] > ST.Y1]
    i, j = np.round((P[:, 1] + HALF) / STEP).astype(int), np.round((P[:, 0] + HALF) / STEP).astype(int)
    rng = np.random.default_rng(193)
    P = P[(cover[i, j] > 0.9) & (rng.random(len(P)) > 0.86 * calm_[i, j])]
    for x, y, a, s, size in P:
        L = size * 2.25
        w = window(x, y, 0.72 * L)
        X, Y = np.meshgrid(g[w[1]] - x, g[w[0]] - y)
        ca, sa = math.cos(a), math.sin(a)
        U, V = (X * ca + Y * sa) / L, (-X * sa + Y * ca) / L * (1 if s else -1)
        if size < 0.115:                                                                    # a round paw with three toes
            q = np.minimum.reduce([np.hypot((U + 0.08) / 0.30, V / 0.28)] + [np.hypot((U - a_) / 0.14, (V - b_) / 0.13) for a_, b_ in ((0.29, 0.21), (0.39, 0.0), (0.29, -0.21))]) - 1
        else:
            q = np.minimum(np.hypot((U - 0.17) / 0.33, (V - 0.02) / 0.20), np.hypot((U + 0.30) / 0.21, (V + 0.015) / 0.165)) - 1
        pit[w] = np.maximum(pit[w], smooth(0.16, -0.30, q))
        rim[w] = np.maximum(rim[w], np.exp(-((q - 0.42) / 0.26) ** 2) * (0.7 + 0.3 * math.sin(7 * a)))
    prints = len(P)
    for x, y, q, s, sw, wd in turns():
        w = window(x, y, q + 0.45)
        X, Y = np.meshgrid(g[w[1]] - x, g[w[0]] - y)
        rr = np.hypot(X, Y)
        along = ((np.arctan2(Y, X) - s) * np.sign(sw)) % TAU / abs(sw)                       # 0..1 on the arc
        wob = 1 + 0.35 * n2_[w] * 1.5
        fade = smooth(0.0, 0.10, along) * smooth(1.0, 0.80, along) * np.clip(0.75 + 0.9 * n3_[w], 0.25, 1)
        e = np.abs(rr - q - 0.05 * n2_[w]) / (wd * wob)
        pit[w] = np.maximum(pit[w], 0.95 * fade * smooth(1.25, 0.45, e))
        rim[w] = np.maximum(rim[w], 1.5 * fade * np.exp(-((rr - q - 0.05 * n2_[w] - 1.55 * wd) / (0.55 * wd)) ** 2))        # the snow goes outwards
        tread[w] = np.maximum(tread[w], smooth(0.38, 0.10, np.abs(rr - q + 0.05)) * 0.8)
    for T in ST.tracks(street=False):                                                        # sledges, before the dance
        for off in (-0.17, 0.17):
            t_ = np.gradient(T, axis=0)
            t_ /= np.linalg.norm(t_, axis=1, keepdims=True)
            C = T + np.stack([-t_[:, 1], t_[:, 0]], 1) * off
            for c in C[::2]:
                w = window(*c, 0.15)
                X, Y = np.meshgrid(g[w[1]] - c[0], g[w[0]] - c[1])
                e = np.hypot(X, Y)
                pit[w] = np.maximum(pit[w], 0.75 * smooth(0.052, 0.020, e))
                rim[w] = np.maximum(rim[w], 0.8 * np.exp(-((e - 0.080) / 0.026) ** 2))
    pit, rim = blur(pit, 1, 1), blur(rim, 1, 1) * (1 - np.clip(pit * 1.4, 0, 1))
    deep = np.minimum(0.0115 + 0.008 * free, 0.80 * np.maximum(z, 0)) * cover
    z = z - 0.0028 * tread * cover - deep * pit + (0.0045 + 0.008 * free) * rim * cover
    z = np.maximum(z, over * (pit < 0.35)).astype("f4")
    # 4. heaps swept aside: three lumps that lean on each other, steep on one side, with the furrows of the broom
    r2 = np.random.default_rng(194)
    for a, r, size, top, turn in HEAPS:
        x0, y0 = pol(a, r)
        w = window(x0, y0, size * 2.4)
        X, Y = np.meshgrid((g[w[1]] - x0).astype(float), (g[w[0]] - y0).astype(float))
        h = np.zeros(X.shape)
        for k in range(9):                                                                   # a long pile that a broom left, with clods on it
            b = turn + (0.0 if k % 2 else math.pi) + r2.uniform(-0.5, 0.5)
            c, q, tp = size * (0, 0.55, 0.62, 1.0, 1.1, 0.35, 0.4, 0.75, 0.8)[k], size * (0.62, 0.55, 0.50, 0.40, 0.36, 0.22, 0.20, 0.17, 0.19)[k], top * (0.9, 0.78, 0.7, 0.45, 0.4, 1.0, 0.95, 0.75, 0.7)[k] * r2.uniform(0.85, 1.1)
            dx, dy = X - c * math.cos(b), Y - c * math.sin(b)
            e = np.hypot(dx, dy) / q * (1 + 0.16 * n2_[w] + 0.20 * n3_[w]) + 0.20 * (dy * math.cos(turn) - dx * math.sin(turn)) / q
            h = np.maximum(h, tp * np.clip(1 - np.clip(e, 0, 1) ** 1.9, 0, 1) ** 1.35)
        h = h * (1 + 0.22 * n3_[w]) * smooth(0.20, 0.75, near[w])
        z[w] = np.maximum(z[w], np.where(h > 0.004, h + 0.010 * smooth(0.0, 0.03, h), -1))
    # 5. the drifts of the rim, round stalls and benches (ground06); they rise out of the packed snow without a seam
    k = 0.018
    dr = drift + 0.0
    q = np.clip(0.5 + 0.5 * (dr - z) / k, 0, 1)
    z = np.where(dr > -0.0055, z * (1 - q) + dr * q + k * q * (1 - q) * smooth(-0.0055, 0.004, dr), z)
    # 6. ends: under the edge of the tree's blanket, at the foot of the snowdrift of SH110, at the wall; nobody's foot sinks in
    X, Y = np.meshgrid(g, g)
    r = np.hypot(X, Y)
    z = np.where(near < 0.45, np.minimum(z, CAP + 0.10 * np.maximum(near - 0.28, 0)), z)
    c = W.snowdrift()
    e = smooth(1.9, 2.5, np.hypot(X - c[0], Y - c[1])) * smooth(22.3, 21.8, r)
    z = z * e - 0.012 * (1 - e)
    edge = SK.edge(np.arctan2(X, -Y))
    z = np.where(r < edge - 0.45, -0.02, z).astype("f4")
    # how blue: hollows, what is trodden, what is thin
    foot = np.exp(-(np.maximum(ds, 0) / 0.022) ** 2) * (ds > -0.03)                          # the shade under the thick edge
    hol = np.clip((blur(z, 7, 1) - z - 0.0010) / 0.008, 0, 1) * 0.60 + 1.0 * pit * cover + 0.28 * tread * cover + 0.42 * ring * cover + 0.30 * (1 - cover) + 0.45 * foot - 0.5 * np.clip(rim, 0, 1) * cover
    print(f"  square: {prints} prints, {len(turns())} drag marks, open {np.mean((d > 0)[(r > 7) & (r < 17)]) * 100:.0f} % between radius 7 and 17")
    return {"g": g, "z": z, "hollow": np.clip(hol, 0, 1).astype("f4"), "d": d, "cover": cover, "near": near, "dome": dome, "top": own.astype("f4"), "wet": np.where(z < 0.006, wet, 0).astype("f4")}


def _at(name, x, y):
    q = field()[name]
    u, v = np.clip((np.asarray(x, float) + HALF) / STEP, 0, len(q) - 1.001), np.clip((np.asarray(y, float) + HALF) / STEP, 0, len(q) - 1.001)
    j, i = u.astype(int), v.astype(int)
    a, b = u - j, v - i
    return (q[i, j] * (1 - a) + q[i, j + 1] * a) * (1 - b) + (q[i + 1, j] * (1 - a) + q[i + 1, j + 1] * a) * b


height = lambda x, y: _at("z", x, y)


@lru_cache(None)
def stones():
    """(x, y, turn, length, width, shape, tone 0..1) of the cobbles that look out."""
    R, cut, first = rows()
    each = nature()
    rng = np.random.default_rng(195)
    out = []
    for a, b, c, o in zip(R, R[1:], cut, first):
        m = (c[1:] + c[:-1]) / 2
        e = each[o:o + len(m)]
        q = np.full(len(m), (a + b) / 2)
        for _ in range(4):
            q = (a + b) / 2 - wave(q * np.sin(m), -q * np.cos(m))
        q = q + rng.normal(0, 0.005, len(m))
        out.append(np.column_stack([q * np.sin(m), -q * np.cos(m), m + rng.normal(0, 0.055, len(m)), np.diff(c) * q * np.minimum(e[:, 0], 1) - 0.004, ((b - a) * e[:, 0] - 0.004), rng.integers(0, 5, len(m)), e[:, 3], e[:, 2]]))
    P = np.concatenate(out)
    P = P[(np.hypot(P[:, 0], P[:, 1]) < 21.6) & (P[:, 7] < 0.5)][:, :7]
    P = P[(_at("d", P[:, 0], P[:, 1]) > -0.38) & (height(P[:, 0], P[:, 1]) < _at("top", P[:, 0], P[:, 1]))]
    big = N.fbm(P[:, 0] * 0.5, P[:, 1] * 0.5 + 30, 2)
    P[:, 6] = np.clip(0.5 + 0.40 * big + 0.95 * (P[:, 6] - 0.5), 0, 1)
    return P


@lru_cache(None)
def crumbs(n=5200):
    """(x, y, radius, z): what broke off, along the edges of the open areas and at the foot of the heaps and drifts; a few single ones."""
    rng = np.random.default_rng(196)
    m = 420000
    a, r = rng.uniform(0, TAU, m), np.sqrt(rng.uniform(7.2 ** 2, 21.4 ** 2, m))
    x, y = r * np.sin(a), -r * np.cos(a)
    z, d = height(x, y), _at("d", x, y)
    e = 0.16
    toe = np.maximum.reduce([height(x + e, y), height(x - e, y), height(x, y + e), height(x, y - e)]) - z
    w = 0.10 * smooth(-0.04, 0.02, d) * smooth(0.30, 0.04, d) + 0.30 * smooth(0.030, 0.060, toe) * (z < 0.05) + 0.0016
    w = w * (N.fbm(x * 0.9, y * 0.9, 2) > -0.12) * (_at("near", x, y) > 0.14) * (z > -0.008)
    k = np.flatnonzero(rng.random(m) < w)[:n]
    size = 0.005 + 0.026 * rng.random(len(k)) ** 2.6
    return np.column_stack([x[k], y[k], size, np.maximum(z[k], 0.0)])


def build(q, col, root, aid, mat, quality):
    import kit06 as K
    import grid06
    D = field()
    n = len(D["g"])
    at = lambda x, y: (np.clip(np.round((y + HALF) / STEP).astype(int), 0, n - 1), np.clip(np.round((x + HALF) / STEP).astype(int), 0, n - 1))

    def values(x, y):
        k = at(x, y)
        return D["z"][k], np.stack([D["hollow"][k], np.where(D["z"][k] > -0.004, 0.0, 0.6), 0.7 * D["wet"][k]], 1)

    k = (3.2, 1.0, 0.7)[q]
    m = int(2 * HALF / 0.32)
    x, y, F = grid06.adaptive(values, -HALF, -HALF, m, m, cell=110 * k, err=0.8 * k, slope=0.15 * k, tint=0.25 * k, fine=STEP, up=4, L=grid06.lens06.load(("SH010", "SH020", "SH110", "SH120"))[::3], slack=0.3, small=16, margin=0.7,
                              unseen=0.1)
    i = at(x, y)
    z = D["z"][i]
    F = F[(z[F] > -0.006).any(1)]
    use, F = np.unique(F, return_inverse=True)
    V = np.column_stack([x, y, z])[use]
    K.link(f"{aid}_edges_square", K.mesh(f"{aid}_edges_square", V, F.reshape(-1, 4), [mat], 0, True, {"hollow": D["hollow"][i][use], "wet": D["wet"][i][use]}), col, root)
    R = stones()
    rng = np.random.default_rng(197)
    wet = ST.cobble_material(K, None, "LAND_ringstones", [(0.0, "#2C3D6E"), (0.25, "#46608F"), (0.5, "#6C86B2"), (0.75, "#7C78B6"), (1.0, "#A3B3D2")], 0.85)
    c = K.shapes_collection(f"{aid}_rings_{quality}", [K.mesh(f"{aid}_ringstone{i}", v, f, [wet], 0, True) for i, (v, f) in enumerate(ST.stone_shapes(q, DOME))])
    s = len(R)
    K.scatter(f"{aid}_edges_ringstones", col, root, c, np.column_stack([R[:, 0], R[:, 1], _at("top", R[:, 0], R[:, 1])]), R[:, 5], np.column_stack([rng.normal(0, 0.035, s), rng.normal(0, 0.030, s), R[:, 2]]),
              np.column_stack([R[:, 3], R[:, 4], np.full(s, DEEP)]), [wet], tone=R[:, 6])
    print(f"[film] {aid}: square {len(F)} faces, {s} cobbles")


# ================================================================== quick pictures without Blender
def picture(frame, shot="SH120", size=(960, 402)):
    """The ground as the lens of this frame sees it: simple light, no people. For shapes, not for colours."""
    import lens06
    L = lens06.load((shot,))
    q = L[np.argmin(np.abs(L[:, 0] - frame))]
    w, h = size
    k = q[13] / 36 * w
    X, Y = np.meshgrid((np.arange(w) - w / 2 + 0.5) / k, (h / 2 - np.arange(h) - 0.5) / k)
    right, up, back = q[4:7], q[7:10], q[10:13]
    D = X[..., None] * right + Y[..., None] * up - back
    D /= np.linalg.norm(D, axis=-1, keepdims=True)
    z = np.zeros(X.shape)
    f = field()
    dome = f["dome"]
    full = np.where(f["d"] > -0.1, np.maximum(f["z"], np.where(dome > 0.02, f["top"] - DEEP * (1 - (1 - (1 - dome) ** DOME[0]) ** DOME[1]), -1)), f["z"])
    ok = D[..., 2] < -0.004
    for _ in range(9):
        t = np.where(ok, (z - q[3]) / np.minimum(D[..., 2], -0.004), 0)
        x, y = q[1] + t * D[..., 0], q[2] + t * D[..., 1]
        i, j = np.clip(np.round((y + HALF) / STEP).astype(int), 1, len(full) - 2), np.clip(np.round((x + HALF) / STEP).astype(int), 1, len(full) - 2)
        z = 0.5 * z + 0.5 * full[i, j]
    nx, ny = (full[i, j - 1] - full[i, j + 1]) / (2 * STEP), (full[i - 1, j] - full[i + 1, j]) / (2 * STEP)
    nn = 1 / np.sqrt(nx ** 2 + ny ** 2 + 1)
    l = A([-0.55, 0.35, 0.5])                                                          # the tree is the light: from the middle of the square, low
    lx, ly = -x, -y
    ll = np.sqrt(lx ** 2 + ly ** 2 + 36)
    sh = np.clip((nx * lx + ny * ly + 6) * nn / ll, 0, 1) * 1.15 + 0.20
    stone = (full - f["z"] > 0.0004)[i, j]
    hol = f["hollow"][i, j][..., None]
    c = np.where(stone[..., None], A([88, 98, 172.0]), A([222, 230, 250.0]) * (1 - 0.55 * hol) + A([120, 134, 210.0]) * 0.55 * hol) * sh[..., None]
    c = np.where((~stone & (f["wet"][i, j] > 0.5))[..., None], A([40, 50, 105.0]) * sh[..., None], c)
    c = np.where((ok & (np.hypot(x, y) < 22))[..., None], c, A([30, 40, 90.0]))
    from PIL import Image
    return Image.fromarray(np.clip(c, 0, 255).astype("u1"))


if __name__ == "__main__":
    import time
    from PIL import Image
    t0 = time.time()
    D = field()
    print("field", round(time.time() - t0, 1), "s; highest", D["z"].max().round(3))
    import ground06 as G
    R = np.concatenate([np.load(f)["rows"] for f in (G.HERE / "feet").glob("*.npz")])
    R = R[(np.hypot(R[:, 3], R[:, 4]) < 21.5) & (np.hypot(R[:, 3], R[:, 4]) > 7.0) & (R[:, 5] < 0.35) & (np.hypot(R[:, 3] - W.snowdrift()[0], R[:, 4] - W.snowdrift()[1]) > 2.4)]
    h = np.maximum(height(R[:, 3], R[:, 4]), height(R[:, 6], R[:, 7]))
    print(len(R), "feet in the square; snow under them: median", np.median(h).round(4), "highest", h.max().round(4), "above 1.8 cm:", int((h > 0.018).sum()), "above 2 cm:", int((h > 0.02).sum()))
    print("stones", len(stones()), "crumbs", len(crumbs()), round(time.time() - t0, 1), "s")
    if "--save" in sys.argv:
        gx, gy = np.arange(-ST.HALF, ST.HALF + 0.04, 0.04), np.arange(ST.Y0, ST.Y1 + 0.04, 0.04)
        sx, sy = np.meshgrid(gx, gy)
        s = np.concatenate([np.maximum(ST.height(sx[k:k + 128], sy[k:k + 128]), ST.crown(sx[k:k + 128], sy[k:k + 128])) for k in range(0, len(sx), 128)])
        cut = lambda a: np.maximum(a, 0).astype(np.float16)
        np.savez_compressed(Path(__file__).with_name("snowtop.npz"), square_x0=-HALF, square_y0=-HALF, square_step=2 * STEP, square_z=cut(D["z"][::2, ::2]), street_x0=gx[0], street_y0=gy[0], street_step=0.04, street_z=cut(s))
    zz = D["z"][::-2, ::2]
    gy, gx = np.gradient(zz, 0.04)
    s = np.clip(0.62 + 2.4 * (gx * 0.7 + gy * 0.5), 0, 1)
    im = np.stack([s * 235, s * 242, s * 255], -1)
    im[(D["d"] > -0.3)[::-2, ::2] & (D["dome"] > 0.25)[::-2, ::2] & (zz < D["top"][::-2, ::2] - 0.001)] *= (0.45, 0.5, 0.75)
    Image.fromarray(im.astype("u1")).save(ROOT / "build" / "tmp06_square.png")
    ims = [picture(f) for f in (2268, 2353, 2430)]
    o = Image.new("RGB", (960, 3 * 230))
    for k, i in enumerate(ims):
        o.paste(i.crop((0, 172, 960, 402)), (0, 230 * k))
    o.save(ROOT / "build" / "tmp06_squarelens.png")
    print(round(time.time() - t0, 1), "s")
