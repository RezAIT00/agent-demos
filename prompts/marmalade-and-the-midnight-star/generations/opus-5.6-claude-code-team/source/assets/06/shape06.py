"""06 LANDSCAPE: the shapes of the valley and the Great Tree as plain functions (numpy only, no Blender).

make_data.py turns them into ground.npz, perches.json and garland.json for everybody else; my asset modules build meshes from the same functions,
so that what you see is what core.world.ground_z(), perches() and garland_point() say.
"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import math

import numpy as np

TAU = 2 * math.pi


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ================================================================== noise
class Noise:
    """Value noise with smooth interpolation, periodic over 256 cells. Fast enough for a few million points."""

    def __init__(self, seed):
        self.g = np.random.default_rng(seed).uniform(-1, 1, (256, 256))

    def __call__(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - ix, y - iy
        fx, fy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
        g, a, b, c, d = self.g, ix & 255, (ix + 1) & 255, iy & 255, (iy + 1) & 255
        return (g[c, a] * (1 - fx) + g[c, b] * fx) * (1 - fy) + (g[d, a] * (1 - fx) + g[d, b] * fx) * fy

    def fbm(self, x, y, octaves=4, gain=0.5, lac=2.03):
        s, k, out = 0.0, 1.0, 0.0
        for i in range(octaves):
            out = out + k * self(x + 17.3 * i, y - 9.1 * i)
            s += k
            k *= gain
            x, y = np.asarray(x) * lac, np.asarray(y) * lac
        return out / s

    def ridged(self, x, y, octaves=4, gain=0.5, lac=2.1):
        s, k, out = 0.0, 1.0, 0.0
        for i in range(octaves):
            out = out + k * (1 - 2 * np.abs(self(x + 31.7 * i, y + 5.3 * i)))
            s += k
            k *= gain
            x, y = np.asarray(x) * lac, np.asarray(y) * lac
        return out / s


# ================================================================== the Great Tree
def tree_radius(z):
    """The same outline as core.world.tree_radius: everybody who hangs something on the tree uses it."""
    return np.interp(z, [0.0, 1.6, 24.0], [6.5, 8.0, 0.35])


# ---- the garland: 2.88 turns, 85 m. It starts beside the nest (south-east of the star) and leaves the tree on the east side, heading south, so that he
# flies across the front of the tree towards Main Street, with tree and star behind him.
G_END, G_TURNS, G_TOP_Z, G_LOW_Z, G_OFF, G_POW = 1.17, 2.92, 23.35, 1.10, 0.62, 1.32
G_HALF = 0.45                                   # half the width of the clear half-pipe


def garland(n=1700):
    """Points on the bottom of the half-pipe, top of the tree first."""
    t = np.linspace(0, 1, n)
    z = G_TOP_Z - (G_TOP_Z - G_LOW_Z) * t ** G_POW
    r = tree_radius(z) + G_OFF
    a = G_END + TAU * G_TURNS * (1 - t)
    P = np.stack([r * np.sin(a), -r * np.cos(a), z], 1)
    # the last metres unwind: the track turns less than the tree does, and rises into a kicker
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    L = s[-1]
    k0 = int(np.searchsorted(s, L - 5.0))
    d = np.diff(P[:, :2], axis=0)
    yaw = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    ds = np.linalg.norm(d, axis=1)
    rate = np.gradient(yaw)
    q = smooth(L - 5.0, L - 1.0, s[:-1])
    yaw2 = yaw.copy()
    for i in range(k0, len(yaw2)):
        yaw2[i] = yaw2[i - 1] + rate[i] * (1 - 1.05 * q[i])
    xy = P[:, :2].copy()
    for i in range(k0, n):
        xy[i] = xy[i - 1] + ds[i - 1] * np.array([math.cos(yaw2[i - 1]), math.sin(yaw2[i - 1])])
    P[:, :2] = xy
    u = np.clip((s - (L - 4.2)) / 4.2, 0, 1)
    P[:, 2] += 0.95 * u ** 2.2
    return _even(P)


def _even(P, start=8.0, soft=0.75):
    """The outline of the tree has a corner at Z = 1.6, and the track above it would turn 6 degrees within 20 cm there: a jolt for whoever slides down.
    Spread that turn over about 2 m. Both ends of the track and its last metre stay where they are; nothing moves more than 4 cm."""
    d = np.diff(P, axis=0)
    ds = np.linalg.norm(d, axis=1)
    s = np.r_[0, np.cumsum(ds)]
    k = int(np.searchsorted(s, s[-1] - start))
    m = 0.5 * (s[k:-1] + s[k + 1:])
    yaw, el = np.unwrap(np.arctan2(d[k:, 1], d[k:, 0])), np.arcsin(d[k:, 2] / ds[k:])
    W = np.exp(-0.5 * ((m[:, None] - m[None]) / soft) ** 2)
    W /= W.sum(1, keepdims=True)
    keep = smooth(0.0, 2.0, m - m[0]) * smooth(0.0, 0.8, m[-1] - m)
    q = lerp(yaw, W @ yaw, keep)
    step = ds[k:, None] * np.stack([np.cos(el) * np.cos(q), np.cos(el) * np.sin(q), np.sin(el)], 1)
    Q = P.copy()
    Q[k + 1:] = P[k] + np.cumsum(step, axis=0)
    Q[k:] += (P[-1] - Q[-1]) * smooth(s[k], s[-1] - 0.8, s[k:])[:, None]
    return Q


FLIGHT = 14.6                                   # metres over the ground between the end of the garland and the snowdrift


def snowdrift(P=None):
    P = garland() if P is None else P
    d = P[-1, :2] - P[-12, :2]
    d /= np.linalg.norm(d)
    q = P[-1, :2] + d * FLIGHT
    return np.array([q[0], q[1], 0.0])


# ---- the climb. (rise, sideways) of each step from the perch before; 2.2 m is the longest reach allowed
P_START, P_Z0 = 1.05, 1.45
P_STEPS = ((1.55, 1.38), (1.85, 0.98), (1.60, 1.34), (1.78, 1.10), (1.70, 1.20), None, (1.42, 0.82), (1.70, 1.20), (1.62, 1.32),
           (1.78, 1.06), (1.70, 1.08), (1.62, 1.08), (1.56, 0.95))
P_KIND = ("branch", "branch", "ornament", "branch", "branch", "branch", "garland", "branch", "branch", "snowy", "branch", "ornament", "branch", "branch")
NEST = np.array([1.35, 0.0, 24.55])


def polar(a, r, z):
    return np.array([r * math.sin(a), -r * math.cos(a), z])


def perches():
    """14 points on top of the wood, and the angle of each. Perch 7 is the garland itself: he steps on it on the way up, and slides down it later."""
    G = garland()
    a, z = P_START, P_Z0
    pts, ang = [], []
    for i in range(14):
        if i and P_STEPS[i - 1] is None:                                 # onto the garland: the point 2.1 m from the last perch, on the way round
            d = np.linalg.norm(G - pts[-1], axis=1)
            k = [j for j in range(len(G)) if d[j] < 2.17 and G[j, 2] > z + 0.9]
            j = max(k, key=lambda j: G[j, 2])
            a2 = math.atan2(G[j, 0], -G[j, 1])
            a = a + (a2 - a + math.pi) % TAU - math.pi
            z = float(G[j, 2])
            pts.append(G[j].copy())
            ang.append(a)
            continue
        if i:
            dz, side = P_STEPS[i - 1]
            z += dz
            a += side / max(0.75, float(tree_radius(z)) - 0.2)
        r = max(0.62, float(tree_radius(z)) - 0.30)
        pts.append(polar(a, r, z))
        ang.append(a)
    return np.array(pts), np.array(ang)


def cane():
    """The big candy cane he catches on f1601. `grip`: where the paw closes round the shaft, 1.2 m below perch 10. The shaft is vertical, 0.10 m thick,
    from 0.42 m above the grip (the crook hangs over its own bough there) to 0.80 m below it."""
    P, A = perches()
    r, a = math.hypot(*P[9, :2]) + 0.42, A[9] + 0.05
    g = polar(a, r, P[9, 2] - 1.2)
    return {"grip": g, "top": g + (0, 0, 0.42), "bottom": g - (0, 0, 0.80), "radius": 0.05, "out": polar(a, 1.0, 0.0)}


def recover():
    """A firm bough beside perch 10, on the way to perch 11: he swings from the cane onto this one."""
    P, A = perches()
    a = A[9] + 0.36
    return polar(a, math.hypot(*P[9, :2]) - 0.05, P[9, 2] + 0.12)


# ================================================================== the ground
LAKE, LAKE_R, ICE = (0.0, -135.0), 34.0, -0.6
RAIL_C, RAIL_AX, RAIL_LOW, RAIL_HIGH = (0.0, -60.0), (125.0, 120.0), 1.0, 6.0
BED = 0.42                                      # the snow between the sleepers lies this far below the top of the rail
FLOOR_R, FLOOR_X, FLOOR_Y = 35.0, 13.5, -97.0   # the level village floor: a disc round the tree and a strip along Main Street (agreed with 05)
KNOLLS = ((-70.0, -8.0, 5.0, 21.0), (69.0, -6.0, 4.8, 21.0), (-44.0, -66.0, 2.0, 15.0), (44.0, -62.0, 2.0, 15.0))   # x, y, height, width: houses climb them
N1, N2, N3 = Noise(61), Noise(62), Noise(63)


def rail_near(x, y):
    """Closest point of the railway: (distance, signed: + = outside the loop, angle on the ellipse)."""
    a, b = RAIL_AX
    px, py = np.asarray(x, float) - RAIL_C[0], np.asarray(y, float) - RAIL_C[1]
    t = np.arctan2(py / b, px / a)
    for _ in range(4):
        c, s = np.cos(t), np.sin(t)
        ex, ey = a * c - px, b * s - py
        dx, dy = -a * s, b * c
        f = ex * dx + ey * dy
        g = dx * dx + dy * dy - ex * a * c - ey * b * s
        t = t - f / np.where(np.abs(g) < 1e3, 1e3, g)
    d = np.hypot(a * np.cos(t) - px, b * np.sin(t) - py)
    out = (px / a) ** 2 + (py / b) ** 2 > 1
    return np.where(out, d, -d), t


def _rail_arc():
    t = np.linspace(-math.pi / 2, 1.5 * math.pi, 7201)
    x, y = RAIL_AX[0] * np.cos(t), RAIL_AX[1] * np.sin(t)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    return t, x, s


_RT, _RX, _RS = _rail_arc()


def rail_z(t):
    """Top of the rail for an angle on the ellipse; the same grades as core.world.rail_at."""
    t = (np.asarray(t, float) + math.pi / 2) % TAU - math.pi / 2
    s = np.interp(t, _RT, _RS)
    s = np.minimum(s, _RS[-1] - s)
    s60 = float(np.interp(60.0, _RX[:1800], _RS[:1800]))
    return RAIL_HIGH + (RAIL_LOW - RAIL_HIGH) * smooth(s60, s60 + 75.0, s)


def river_x(y):
    """Middle of the frozen stream that leaves the lake to the south, falls, and runs under the middle arch and away down the valley."""
    d = np.maximum(0.0, -196.0 - np.asarray(y, float))
    return 26.0 * np.sin(d / 62.0) * smooth(0, 60, d) + 9.0 * np.sin(d / 23.0 + 1.0) * smooth(30, 120, d)


def river_z(y):
    y = np.asarray(y, float)
    return ICE + (-8.2 - ICE) * smooth(-171.5, -179.0, y) - 0.012 * np.maximum(0.0, -185.0 - y)


def floor_distance(x, y):
    """Metres outside the level village floor (0 on it)."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    disc = np.hypot(x, y) - FLOOR_R
    dx, dy = np.abs(x) - FLOOR_X, np.maximum(y + 20.0, FLOOR_Y - y)
    strip = np.where((dx > 0) & (dy > 0), np.hypot(dx, dy), np.maximum(dx, dy))
    return np.maximum(0.0, np.minimum(disc, strip))


def valley(x, y):
    """The big shape: a bowl that is closed to the north, east and west and open to the south."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    n, s = np.maximum(0.0, y + 52.0), np.minimum(0.0, y + 60.0)
    D = np.sqrt(x * x + n * n + (0.22 * s) ** 2)
    z = 13.0 * smooth(128, 240, D) + 34.0 * smooth(200, 430, D) + 55.0 * smooth(400, 760, D)
    # slow rolling hills, higher away from the middle
    away = smooth(60, 190, D)
    return z + away * (5.0 * N1.fbm(x / 98.0, y / 98.0, 2) + 1.9 * N2.fbm(x / 41.0 + 5, y / 41.0, 2))


def drifts(x, y):
    """Wind-made snow: long soft ridges that come and go, with a sharper lee side."""
    u, v = x * 0.86 + y * 0.5, -x * 0.5 + y * 0.86
    v = v + 5.0 * N1.fbm(u / 40.0, v / 40.0 + 9, 2)
    w = N3.fbm(u / 38.0, v / 11.0, 2)
    much = smooth(-0.25, 0.45, N2.fbm(x / 70.0 - 3, y / 70.0, 2))
    return (0.95 * w + 0.35 * np.maximum(0.0, w) ** 0.6 - 0.12) * (0.25 + 0.75 * much) + 0.07 * N2.fbm(u / 9.0, v / 4.0, 2)


STREAM_LOW = -8.2                               # height of the frozen stream under the viaduct


def ground(x, y):
    """Height of the snow everywhere. ground.npz is this function on a 1 m grid."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    dv = floor_distance(x, y)
    rl = np.hypot(x - LAKE[0], y - LAKE[1])
    dr, t = rail_near(x, y)
    ad, rx = np.abs(dr), np.abs(RAIL_AX[0] * np.cos(t))
    south = np.sin(t) < 0
    hills, drift = valley(x, y), drifts(x, y)
    # behind the houses the ground climbs like the rows of a theatre, then rolls on into the valley
    z = 2.6 * smooth(0, 36, dv) * (1 - 0.35 * smooth(40, 90, dv)) + sum(h * np.exp(-0.5 * ((x - a) ** 2 + (y - b) ** 2) / w ** 2) for a, b, h, w in KNOLLS) * smooth(0, 14, dv) + hills * smooth(4, 60, dv) + drift * smooth(3, 30, dv)
    # the lake: a level shore with a wind-packed bank, highest on the east and west sides
    side = np.abs(x) / np.maximum(rl, 1e-6)
    near = smooth(35.0, 66.0, rl)
    bank = 0.42 * smooth(34.4, 38.5, rl) + (0.30 + 0.55 * side + 0.25 * N2.fbm(x / 9.0, y / 9.0, 2)) * smooth(35.2, 40.0, rl)
    z = np.where(rl < 66.0, ICE + (z - ICE) * near + bank * (1 - near), z)
    # south of the lake the valley drops 8 m: the viaduct crosses it. The stream falls over the edge in the middle
    X = np.abs(x)
    chord = np.sqrt(np.maximum(0.0, (LAKE_R + 3.2) ** 2 - np.minimum(X, LAKE_R + 3.2) ** 2))
    edge = LAKE[1] - chord
    wide = 5.0 + 4.0 * smooth(-190, -270, y)                      # half width of the stream
    ax = np.abs(x - river_x(y))
    low = STREAM_LOW + 0.55 - 0.012 * np.maximum(0.0, -185.0 - y)
    deep = low + 12.6 * smooth(wide, 68.0, ax) + hills * smooth(55, 150, X) + 0.8 * drift * smooth(5, 16, ax - wide)
    fall = smooth(0.0, 11.0 + 0.40 * X, edge - y)
    z = z * (1 - fall) + deep * fall
    # under the viaduct the ground follows one clean curve, so that every arch stands well
    vk = (1 - smooth(5.0, 24.0, ad)) * south * (1 - smooth(56.0, 72.0, rx)) * smooth(-166.0, -172.0, y + 0.0045 * X ** 2 - 1.5)
    z = z * (1 - vk) + (STREAM_LOW + 0.55 + 12.4 * smooth(4.5, 66.0, X)) * vk
    # the bed of the stream itself
    bed = 1 - smooth(wide - 1.6, wide + 1.8, ax + 0.9 * N2.fbm(x / 4.0, y / 4.0, 2))
    z = np.where(y < LAKE[1] - LAKE_R + 0.8, z * (1 - bed) + river_z(y) * bed, z)
    # the path from the gate down to the ice, with trodden snow and a low bank on both sides
    along = smooth(-110.0, -101.0, y) * (1 - smooth(-97.0, -95.0, y))
    ramp = ICE * (1 - smooth(-101.4, -97.0, y))
    ap = np.abs(x - 0.5 * np.sin(y * 0.4) * smooth(-97.0, -99.0, y))
    on = (1 - smooth(3.2, 5.6, ap)) * along
    z = z * (1 - on) + ramp * on + 0.38 * np.exp(-((ap - 5.6) / 1.1) ** 2) * along
    # the railway: a level bed on an embankment or in a cutting; on the viaduct (abs(x) < 60 on the south side) there is nothing to do
    on_land = np.where(south, smooth(58.0, 66.0, rx), 1.0)
    k = (1 - smooth(2.7, 20.0, ad)) * on_land
    z = z * (1 - k) + (rail_z(t) - BED) * k + 0.26 * np.exp(-((ad - 4.6) / 1.2) ** 2) * k
    # what must be exact
    z = np.where(rl <= LAKE_R + 0.8, ICE, z)
    return np.where(dv <= 0, 0.0, z)


if __name__ == "__main__":
    G = garland()
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]
    print("garland %.1f m, top %s, end %s r=%.2f, drift %s r=%.2f" % (s[-1], G[0].round(2), G[-1].round(2), np.hypot(*G[-1, :2]), snowdrift(G).round(2), np.hypot(*snowdrift(G)[:2])))
    P, A = perches()
    d = np.linalg.norm(np.diff(P, axis=0), axis=1)
    print("perch steps", d.round(2), "to nest %.2f" % np.linalg.norm(NEST - P[-1]), "nest to garland top %.2f" % np.linalg.norm(NEST - G[0]))
    ga = np.unwrap(np.arctan2(G[:, 0], -G[:, 1]))
    for i, (p, a) in enumerate(zip(P, A)):
        da = np.abs((ga - a + math.pi) % TAU - math.pi)
        near = [k for k in range(1, len(G) - 1) if da[k] < da[k - 1] and da[k] <= da[k + 1]]
        dist = np.linalg.norm(G - p, axis=1).min()
        print(f"{i + 1:2d} {P_KIND[i]:9s} {p.round(2)} a={math.degrees(a):6.1f}  garland heights here {[round(float(G[k, 2]), 2) for k in near]}  nearest {dist:.2f}")
    q, c = recover(), cane()
    print("recover", q.round(2), "from the grip %.2f, to perch 11 %.2f" % (np.linalg.norm(q - c["grip"]), np.linalg.norm(P[10] - q)))
