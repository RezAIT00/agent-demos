"""10. Where everybody (except Marmalade) is, on every frame. Marks, lanes and paths, as plain numbers.

Pure Python and numpy: 08 and 09 may import it in camera.py and hero.py, and it also runs outside Blender. No motion lives here, only places.

    from lib import stage
    stage.sleigh(2600)                  Frame(pos, yaw, pitch, roll) of the sleigh in SH130 (radians); stage.juniper(2600) the same for her
    stage.waltz("hero", 2400)           Frame of a dancing couple in SH120 (its middle); stage.waltz_partner("hero", 0, 2400) one of the two
    stage.conga(k, 980)                 Frame of place k in the penguin line of SH040 (0 = penguin A, 1 = B, 2 = Marmalade, 3 = C)
    stage.train_dist("SH010", 200)      metres on the rail; stage.train_point("car1", 200, side=1, z=2.2) a point of a carriage in the world
    stage.SQUARE_SPOTS["CHR_pip"]       marks in the square, the same in SH050, SH060, SH070, SH080
    stage.BRAMBLE_030, stage.HAZEL_030  timed walks of SH030

Yaw follows the film's rule: 0 = facing -Y (south), positive = turning towards +X (east).
"""
import math
from collections import namedtuple
from functools import lru_cache

import numpy as np

from core import world as W

Frame = namedtuple("Frame", "pos yaw pitch roll")
A = lambda v: np.array(v, float)


# ================================================================== curves
def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def smoother(t):
    """Eases with zero speed and zero acceleration at both ends."""
    t = np.clip(t, 0.0, 1.0)
    return t * t * t * (t * (6 * t - 15) + 10)


class Spline:
    """Natural cubic spline through points (continuous speed and acceleration). Outside its range it goes on in a straight line."""

    def __init__(self, t, p):
        self.t, self.p = A(t), A(p)
        if self.p.ndim == 1:
            self.p = self.p[:, None]
        n = len(self.t)
        h = np.diff(self.t)
        M = np.eye(n)
        r = np.zeros_like(self.p)
        for i in range(1, n - 1):
            M[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
            r[i] = 6 * ((self.p[i + 1] - self.p[i]) / h[i] - (self.p[i] - self.p[i - 1]) / h[i - 1])
        self.m = np.linalg.solve(M, r)
        self.h = h

    def __call__(self, t):
        t = np.atleast_1d(A(t))
        q = np.clip(t, self.t[0], self.t[-1])
        i = np.clip(np.searchsorted(self.t, q, side="right") - 1, 0, len(self.h) - 1)
        h = self.h[i][:, None]
        a, b = ((self.t[i + 1] - q)[:, None]) / h, ((q - self.t[i])[:, None]) / h
        out = a * self.p[i] + b * self.p[i + 1] + ((a ** 3 - a) * self.m[i] + (b ** 3 - b) * self.m[i + 1]) * h ** 2 / 6
        return out + self.slope(q) * (t - q)[:, None]

    def slope(self, t):
        t = np.clip(np.atleast_1d(A(t)), self.t[0], self.t[-1])
        i = np.clip(np.searchsorted(self.t, t, side="right") - 1, 0, len(self.h) - 1)
        h = self.h[i][:, None]
        a, b = ((self.t[i + 1] - t)[:, None]) / h, ((t - self.t[i])[:, None]) / h
        return (self.p[i + 1] - self.p[i]) / h + (-(3 * a ** 2 - 1) * self.m[i] + (3 * b ** 2 - 1) * self.m[i + 1]) * h / 6


class Track:
    """A curve through points, measured in metres."""

    def __init__(self, pts, n=3000):
        p = A(pts)
        u = np.concatenate([[0], np.cumsum(np.sqrt(np.linalg.norm(np.diff(p, axis=0), axis=1)))])       # centripetal: no loops
        s = Spline(u, p)
        self.q = s(np.linspace(0, u[-1], n))
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.q, axis=0), axis=1))])
        self.length = float(self.s[-1])

    def at(self, s):
        s = np.atleast_1d(A(s))
        q = np.clip(s, 0, self.length)
        p = np.stack([np.interp(q, self.s, self.q[:, i]) for i in range(self.q.shape[1])], 1)
        over = s - q
        if np.any(over != 0):
            p = p + self.dir(q) * over[:, None]
        return p

    def dir(self, s, d=0.25):
        s = np.clip(np.atleast_1d(A(s)), d, self.length - d)
        v = np.stack([np.interp(s + d, self.s, self.q[:, i]) - np.interp(s - d, self.s, self.q[:, i]) for i in range(self.q.shape[1])], 1)
        return v / np.linalg.norm(v, axis=1, keepdims=True)

    def turn(self, s, d=0.8):
        """Curvature (1/m), positive = turning left (towards +yaw)."""
        a, b = self.dir(A(s) - d), self.dir(A(s) + d)
        return (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / (2 * d)


def yaw_of(d):
    """Heading of a direction or of an array of directions."""
    d = A(d)
    return np.arctan2(d[..., 0], -d[..., 1])


def fwd(yaw):
    return np.stack([np.sin(yaw), -np.cos(yaw)], -1)


def left(yaw):
    """The character's own left (+X when yaw is 0)."""
    return np.stack([np.cos(yaw), np.sin(yaw)], -1)


def ring(radius, deg):
    """Point on a circle round the tree. deg: 0 = south, 90 = east, 180 = north, -90 = west (the angles of core.basic_motion.circle)."""
    a = math.radians(deg)
    return (radius * math.sin(a), -radius * math.cos(a))


class Timed:
    """A walk given as marks: [(frame, x, y), ...]. Stands still before the first and after the last mark; eases in and out of the stops."""

    def __init__(self, marks, ease=True):
        m = A(marks)
        self.first, self.last = int(m[0, 0]), int(m[-1, 0])
        keep = np.r_[True, np.linalg.norm(np.diff(m[:, 1:3], axis=0), axis=1) > 1e-6]       # a pause is the same mark twice
        self.track = Track(m[keep, 1:3])
        near = [int(np.argmin(np.linalg.norm(self.track.q - q, axis=1))) for q in m[:, 1:3]]
        s = self.track.s[near]
        s[0], s[-1] = 0, self.track.length
        k = _pchip_slopes(m[:, 0], s)
        if ease:
            k[0] = k[-1] = 0
        self.f, self.s, self.k = m[:, 0], s, k

    def dist(self, f):
        f = np.atleast_1d(A(f))
        q = np.clip(f, self.f[0], self.f[-1])
        i = np.clip(np.searchsorted(self.f, q, side="right") - 1, 0, len(self.f) - 2)
        h = self.f[i + 1] - self.f[i]
        t = (q - self.f[i]) / h
        s = ((2 * t ** 3 - 3 * t ** 2 + 1) * self.s[i] + (t ** 3 - 2 * t ** 2 + t) * h * self.k[i] + (3 * t ** 2 - 2 * t ** 3) * self.s[i + 1] + (t ** 3 - t ** 2) * h * self.k[i + 1])
        return s + np.where(f < q, (f - q) * self.k[0], 0) + np.where(f > q, (f - q) * self.k[-1], 0)

    def at(self, f):
        return self.track.at(self.dist(f))

    def yaw(self, f):
        return yaw_of(self.track.dir(self.dist(f)))


def _pchip_slopes(x, y):
    """Slopes that never overshoot (nobody walks backwards by accident)."""
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    k = np.zeros(len(x))
    k[0], k[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            k[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    return k


# ================================================================== the train
TRAIN_PARTS = (("loco", 7.2), ("tender", 4.0), ("car1", 7.6), ("car2", 7.6), ("car3", 7.6), ("car4", 7.6))      # length, 0.5 m between them
# shot: (frame, metres of the nose, metres per frame). SH010: the nose passes x = +1 on f200, a chubby 10 m/s.
TRAINS = {"SH010": (200, 1.0, 0.42), "SH130": (2640, 394.0, 0.92), "SH150": (3025, 20.0, 0.42), "SH150B": (3145, 0.0, 0.42)}


def train_dist(shot, f):
    f0, m0, v = TRAINS.get(shot, TRAINS["SH150"])
    return m0 + v * (f - f0)


def train_part_dist(part, nose):
    s = 0.0
    for name, ln in TRAIN_PARTS:
        if name == part:
            return nose - s - ln / 2
        s += ln + 0.5
    raise KeyError(part)


def train_point(part, f, side=0.0, along=0.0, z=0.0, shot="SH010"):
    """World point of a carriage: side in metres to the train's own left, along = metres towards the front, z above the rail."""
    m = train_part_dist(part, train_dist(shot, f)) + along
    p, (yaw, pitch) = A(W.rail_at(m)), W.rail_heading(m)
    lf = left(yaw)
    return p + (lf[0] * side, lf[1] * side, z)


# ================================================================== the square: one seating plan for SH050, SH060, SH070, SH080
# Free for 08 and 09: x -1.3 to 1.9, y -22 to -15 (behind Marmalade) and x -1.6 to 1.3, y -14 to -10.5 (in front of him).
# About 20 of them stand where the lens of SH050 sees them (24 mm from (0.62, -18.4)), nearest the tree; the others close the ring behind.
SQUARE_SPOTS = {
    "CHR_pip": (0.62, -14.40), "CHR_bramble": (-3.05, -13.30), "CHR_hazel": (2.95, -13.75), "CHR_fergus": (4.35, -12.60), "CHR_hoot": (1.75, -11.55),
    "CHR_penguin_A": (-2.15, -11.95), "CHR_penguin_B": (-2.85, -11.75), "CHR_penguin_C": (-2.20, -11.20),
    # east side, in families
    "CRD_13": (3.15, -11.55), "CRD_02": (3.95, -11.15), "CRD_10": (2.75, -10.30), "CRD_15": (3.45, -9.95), "CRD_12": (5.05, -10.70), "CRD_07": (5.75, -10.15), "CRD_19": (5.70, -12.60),
    "CRD_01": (3.60, -17.60), "CRD_08": (4.30, -17.35), "CRD_17": (9.70, -15.00), "CRD_03": (10.65, -14.40), "CRD_18": (10.50, -10.50), "CRD_11": (11.10, -9.80),
    # west side
    "CRD_21": (-1.95, -10.05), "CRD_04": (-2.75, -10.15), "CRD_14": (-3.95, -11.10), "CRD_22": (-4.45, -10.45), "CRD_16": (-3.75, -9.95), "CRD_23": (-4.75, -11.75), "CRD_05": (-5.65, -11.10),
    "CRD_06": (-5.35, -9.55), "CRD_24": (-6.10, -9.95), "CRD_09": (-7.20, -14.10), "CRD_20": (-7.95, -13.60),
}


def crescent(i):
    """SH080 from f1512 on: they have followed him to the west side of the tree, where the lens looks down on f1560 to 1625. Place i (0 to 32) in three rows."""
    row, k = i % 3, i // 3
    return ring((13.4, 15.1, 16.9)[row] + 0.35 * math.sin(i * 2.4), -68 - 5.6 * k - (0, 2.6, 1.0)[row] + 1.1 * math.sin(i * 1.7))


# SH070, when the star is out: small families at the corner of the inn and down the street, 12 to 25 m from the lens; the strip behind Marmalade stays empty
DARK_SPOTS = {"CRD_12": (10.50, -20.01), "CRD_10": (9.21, -19.52), "CRD_23": (11.29, -20.14), "CRD_17": (7.33, -19.47), "CRD_03": (6.55, -19.37), "CRD_15": (6.41, -22.96), "CRD_24": (5.23, -24.73),
              "CRD_05": (2.58, -25.70), "CRD_14": (1.85, -25.47), "CRD_18": (1.29, -30.04), "CRD_11": (1.87, -29.54), "CRD_06": (-1.55, -28.74), "CRD_22": (-1.08, -28.23), "CRD_09": (-2.05, -33.73),
              "CRD_20": (1.01, -34.10), "CRD_16": (0.53, -35.15), "CRD_19": (-2.68, -25.19), "CRD_07": (-3.19, -24.74)}
# SH060 from f1250 on: five groups with empty snow between them (order of 00). From the left as the lens sees them: big bear and mouse; the old couple; parents and child with a friend; (Marmalade); blue bear and the small one;
# five down the street; fox and kitten, penguins and friends. Layout: build/10/plan60b.py
SAD_GROUPS = {"CRD_17": (9.86, -19.97), "CRD_03": (9.26, -19.77), "CHR_hazel": (2.58, -14.36), "CRD_08": (4.19, -17.54), "CRD_01": (3.75, -17.74), "CRD_24": (4.54, -20.36), "CRD_15": (4.12, -20.65),
              "CRD_02": (3.56, -20.71), "CRD_13": (3.66, -20.37), "CRD_05": (1.36, -23.44), "CRD_14": (0.73, -23.27), "CRD_18": (0.90, -28.27), "CRD_11": (0.94, -27.80), "CRD_12": (0.38, -28.59),
              "CRD_23": (-0.19, -28.58), "CRD_10": (-0.06, -28.10), "CRD_04": (-1.39, -19.87), "CRD_21": (-1.18, -19.59), "CRD_06": (-2.12, -28.85), "CRD_22": (-2.56, -28.82), "CRD_19": (-2.71, -22.18),
              "CRD_07": (-2.48, -21.85), "CRD_09": (-2.05, -33.73), "CRD_20": (1.01, -34.10), "CRD_16": (0.53, -35.15)}
# SH100 and the start of SH110: before the lane opens these six stand in it (x 6.2 to 9.6); in SH110 CRD_17 pushes them back to `LANE_OUT_OF[who]`
IN_LANE = {"CRD_15": (6.85, -10.4), "CRD_10": (7.55, -9.9), "CRD_24": (8.6, -9.2), "CRD_05": (6.95, -15.7), "CRD_09": (7.75, -12.9), "CRD_20": (8.5, -12.5)}
LANE_BACK = {"CRD_15": (5.05, -9.25), "CRD_10": (4.45, -9.75), "CRD_24": (11.3, -8.6), "CRD_05": (5.35, -15.3), "CRD_09": (10.35, -12.7), "CRD_20": (10.0, -11.7)}


def slide_spot(k):
    """Where somebody stands in SH100 and at the start of SH110. CRD_06 stands beside Bramble, who lifts whoever is nearest."""
    return IN_LANE.get(k) or ((-3.95, -13.05) if k == "CRD_06" else SQUARE_SPOTS[k])


# SH110, first frame: the friends have come nearer to where the garland ends. The rest as in SH100
SLIDE_START = {"CHR_pip": (5.9, -16.2), "CHR_hazel": (10.0, -16.7), "CHR_penguin_A": (5.75, -16.65), "CHR_penguin_B": (5.30, -17.10), "CHR_penguin_C": (5.20, -16.10), "CHR_bramble": (4.2, -8.3), "CHR_hoot": (8.65, -10.5),
               "CRD_06": (-3.05, -13.3), "CRD_01": (3.3, -17.0), "CRD_08": (3.4, -16.2)}


# SH010 and SH020: who decorates the lowest boughs behind Marmalade: (who, place, yaw in degrees)
TREE_CREW = (("CRD_06", (-1.24, -9.12), 172.0), ("CRD_24", (-0.42, -9.76), -117.0))      # in SH020 at x 0.10-0.13 and 0.23-0.25 of the picture, whole in it and clear of his face
TREE_CREW_010 = (("CRD_06", (-3.20, -8.85), 238.0), ("CRD_24", (0.38, -9.30), -165.0))     # at the end of SH010 (f440-480): left behind the gold bauble and right of the pole, so that nothing stands behind his raised paw
PODIUM = 0.22                         # Hoot's crate


def dark_frame(x, y):
    """The frame on which the darkness of SH060 reaches a place (the front of core/defaults.py: 150 m in 45 frames after it has run down the tree)."""
    return 1201 + 63 * (math.hypot(x, y) / 150.0 + 0.3) / 1.4


def light_frame(x, y):
    """The same for the golden wave of SH100: it reaches the ground on f1889 and the forest on f1985."""
    return 1889 + 60 * math.hypot(x, y) / 150.0


# ================================================================== SH030, Main Street (Marmalade: x -2.1, y -54.2 to -30.2, 0.125 m a frame)
HAZEL_030 = Timed([(601, -1.3, -54.4), (625, -1.45, -52.0), (641, -1.6, -50.3), (653, -1.7, -49.2), (665, -1.72, -48.2), (673, -1.72, -46.9), (689, -1.8, -44.1), (701, -1.8, -42.0), (713, -1.65, -39.9), (725, -1.2, -37.8), (737, -0.75, -35.6), (750, -0.6, -33.2), (775, -0.6, -29.0), (820, -0.5, -24.0)])      # a metre or two AHEAD of him and as far from the lens as he is: never in front of him, never bigger; f665 the star, handed back like a relay baton; out of the picture before Bramble comes
BRAMBLE_030 = Timed([(560, -1.7, -25.0), (700, -2.0, -33.6), (745, -2.35, -36.4), (753, -2.15, -36.9), (761, -2.2, -37.15), (775, -2.4, -37.5), (800, -2.2, -39.0), (860, -1.8, -42.6)])


# ================================================================== SH040, the lake
EIGHT = ((0.4, -136.4), 4.6, -0.18)               # middle, half width, turned by (radians)
EIGHT_V = 0.200                                   # metres a frame, 4.8 m/s
WOBBLE = (-1.1, -127.6)                            # where Marmalade loses it, f897 to f945
FERGUS_SPIN = (3.4, -131.6)
CONGA_GAP = 0.78
SCOOP = 949                                       # the frame on which place 2 of the line passes WOBBLE


def eight(s):
    """Figure of eight, s in metres from its middle."""
    (cx, cy), a, r = EIGHT
    t, q = _eight_table()
    u = np.interp(np.mod(s, t[-1]), t, q)
    d = 1 + np.sin(u) ** 2
    x, y = a * np.cos(u) / d, 1.25 * a * np.sin(u) * np.cos(u) / d
    return np.stack([cx + x * math.cos(r) - y * math.sin(r), cy + x * math.sin(r) + y * math.cos(r)], -1)


@lru_cache(None)
def _eight_table():
    u = np.linspace(math.pi / 2, 2.5 * math.pi, 4001)
    a = EIGHT[1]
    d = 1 + np.sin(u) ** 2
    p = np.stack([a * np.cos(u) / d, 1.25 * a * np.sin(u) * np.cos(u) / d], 1)
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]), u


@lru_cache(None)
def _conga_track():
    """The eight once round from f817 on, then away from it, behind Marmalade, and past the camera."""
    L = _eight_table()[0][-1]
    s = np.arange(0.0, L * 0.985, 0.6)
    pts = [tuple(p) for p in eight(s)]
    pts += [(-3.4, -139.2), (-6.0, -137.0), (-6.2, -133.4), (-4.4, -130.2), (-2.6, -128.4), WOBBLE, (1.6, -127.2), (4.2, -128.4), (5.0, -131.0), (3.6, -133.4), (0.8, -134.4), (-2.0, -133.4), (-4.0, -131.0)]
    return Track(pts)


@lru_cache(None)
def _conga_clock():
    t = _conga_track()
    sw = float(t.s[np.argmin(np.linalg.norm(t.q - A(WOBBLE), axis=1))])
    return sw


def conga(k, f):
    """Place k of the line. Before f905 the three penguins draw the eight (A, B, C are places 0, 1, 2 there); C falls back to place 3 before the scoop."""
    t, sw = _conga_track(), _conga_clock()
    f = A(f)
    lead = sw + 2 * CONGA_GAP + EIGHT_V * (f - SCOOP)                       # distance of place 0
    s = lead - k * CONGA_GAP
    p, d = t.at(s), t.dir(s)
    yaw = yaw_of(d)
    roll = np.clip(t.turn(s) * (EIGHT_V * 24) ** 2 / 9.81, -0.5, 0.5)     # lean into the curve like a skater
    z = np.full(len(p), W.ICE_Z)
    out = Frame(np.column_stack([p, z]), yaw, np.zeros(len(p)), roll)
    return out if f.ndim else Frame(out.pos[0], float(yaw[0]), 0.0, float(roll[0]))


# ================================================================== SH110, round the snowdrift
def drift_frame():
    """(landing point, unit vector of the flight on the ground, unit vector to its left)."""
    d, e = A(W.snowdrift()), A(W.garland_point(1.0))
    v = (d - e)[:2]
    v = v / np.linalg.norm(v)
    return d, v, A((-v[1], v[0]))


def in_gap(x, y, margin=0.0):
    """SH110, f2168-2184: does somebody at x, y stand in the gap behind the hole (light blue house and sky)? It stays empty for the ear and the thumb. margin: half a body in metres."""
    lens, d = A((6.61, -22.40)), A(W.snowdrift())[:2]
    u = (d - lens) / np.linalg.norm(d - lens)
    q = A((x, y)) - lens
    far, side = float(q @ u), float(q[0] * u[1] - q[1] * u[0])      # to the right in the picture is positive
    return far > 5.0 and -0.10 * far - margin < side < 0.09 * far + margin


def at_drift(ahead, to_left):
    """A mark given in metres from the drift: ahead = further along the flight (the camera waits at +4.4), to_left of the flight."""
    d, v, n = drift_frame()
    q = d[:2] + v * ahead + n * to_left
    return float(q[0]), float(q[1])


# ================================================================== SH120, the waltz
# Two lanes of couples, the camera between them on r = 13. The dance turns towards +deg (south, east, north), the camera the other way.
LANE_IN, LANE_OUT, CAMERA_LANE, CROWD_RING = 10.3, 15.7, 13.0, 18.4      # 05 keeps everything inside r = 19.2 free
WALTZ_FIRST, WALTZ_LAST = 2209, 2496
TURN_IN, TURN_OUT = 20.0, 13.0                     # degrees each lane moves on during the shot: 0.6 m a bar, so that short legs can keep up
START_IN, START_OUT = 18.0, 13.0                   # the angles in COUPLES are those of a faster dance; the places on the last frame stay the same
Couple = namedtuple("Couple", "lane deg who gap turn phase")       # turn: frames for one full turn as a pair, gap: metres between the two
COUPLES = {
    "hero": Couple("in", -214, ("CHR_marmalade", "CHR_pip"), 0.34, 336, 342),      # slow, Pip stands on his boots; phase and speed so that we see his face from f2410 to the end (Gate A). It was 96, 0: his back on f2417-2436
    "bear_mouse": Couple("in", -72, ("CRD_17", "CRD_03"), 0.62, 144, 227),          # his face to the lens f2258-2290
    "hazel_B": Couple("in", -106, ("CHR_hazel", "CHR_penguin_B"), 0.56, 240, 108),     # slow, he is still learning. Side by side for the lens f2292-2326, opened towards it (OPEN in shots/SH120/ensemble.py)
    "cat_rabbit": Couple("in", -140, ("CRD_01", "CRD_08"), 0.58, 240, 4),                 # old people turn slowly. Side by side for the lens f2334-2366, opened towards it
    "fox_A": Couple("in", -178, ("CRD_04", "CHR_penguin_A"), 0.60, 96, 60),          # place and turn so that the fox tail is never beside the old couple f2346-2360 (C3)
    "bear_cat": Couple("in", -250, ("CRD_05", "CRD_15"), 0.80, 144, 10),
    "foxes": Couple("in", -36, ("CRD_18", "CRD_19"), 0.60, 96, 190),
    # The last number (phase) is chosen so that both faces are open to the lens when the couple is nearest to it: n01 f2286, n03 f2314, n05 f2342, n07 f2372, n09 f2390, n10 f2396, n11 f2422, n12 f2474, fox_A f2392
    # From here on the floor itself (22 Dec, Gate A: "SH120 is empty"). First value: metres from the tree instead of a lane, then the angle on f2209. They dance where the lens looks and drift out of its way before
    # it arrives (lib/waltz_floor.py). Places found by a search for the fullest picture that hides neither Marmalade nor the three stories; see assets/10/tools/floor120.py. Short legs stand where nobody has to move aside
    "small": Couple(10.2, 9, ("CRD_21", "CRD_22"), 0.40, 96, 180),
    "cat_rabbit2": Couple(14.4, -24, ("CRD_06", "CRD_24"), 0.58, 96, 0),
    "rabbit_fox": Couple(14.9, -45, ("CRD_02", "CRD_11"), 0.52, 96, 70),
    "bear_owl": Couple(14.9, -60, ("CRD_12", "CRD_09"), 0.66, 96, 260),
    "n01": Couple(12.0, -69, ("CRD_04", "CRD_19"), 0.60, 96, 34),
    "n02": Couple(13.8, -78, ("CRD_05", "CRD_15"), 0.80, 96, 9),
    "n03": Couple(14.4, -90, ("CRD_18", "CRD_24"), 0.60, 96, 267),
    "cub_owl": Couple(9.8, -99, ("CRD_23", "CRD_20"), 0.56, 96, 330),
    "n04": Couple(13.8, -102, ("CRD_06", "CRD_02"), 0.58, 96, 231),
    "n05": Couple(15.2, -117, ("CRD_12", "CRD_19"), 0.66, 96, 132),           # out of the picture on f2353 (proof picture C3); at 13.8 the edge cut his partner off
    "n06": Couple(14.1, -109, ("CRD_11", "CRD_21"), 0.46, 96, 148),           # two children; not at -132, there they stuck out behind the old couple f2335-2362
    "kids": Couple(14.9, -135, ("CRD_07", "CRD_10", "CRD_13", "CRD_14"), 0.38, 120, 0),       # ring-a-roses: gap = radius
    "n07": Couple(9.8, -147, ("CRD_18", "CRD_02"), 0.60, 96, 328),
    "n08": Couple(13.9, -145, ("CRD_05", "CRD_24"), 0.70, 96, 153),
    "n09": Couple(13.8, -159, ("CRD_04", "CRD_13"), 0.58, 72, 243),
    "n10": Couple(13.8, -168, ("CRD_12", "CRD_01"), 0.88, 64, 118),
    "n11": Couple(12.6, -177, ("CRD_15", "CRD_08"), 0.60, 96, 125),
    "penguins": Couple(13.2, -189, ("CRD_16", "CHR_penguin_C"), 0.50, 96, 120),
    "n12": Couple(12.0, -201, ("CRD_24", "CRD_02"), 0.56, 96, 260),
    "n13": Couple(13.2, -228, ("CRD_04", "CRD_19"), 0.60, 96, 273),           # these two behind Marmalade and Pip in the last bars
    "n14": Couple(14.0, -252, ("CRD_18", "CRD_01"), 0.60, 96, 18),
    # Second pass (22 Dec, C3: "the middle of the square is empty"): people between the big bear and the old couple. They stay on the tree side of the lens (INSIDE)
    "n15": Couple(11.9, -130.7, ("CRD_11", "CRD_10"), 0.62, 60, 40),            # two children spin with straight arms: low, so nobody behind them is hidden
    "n16": Couple(11.0, -138, ("CRD_15", "CRD_21"), 0.40, -480, 18),           # a cat throws a kitten into the air on every downbeat, f2353 is one (toss_child)
    "n17": Couple(15.0, -126, ("CRD_19", "CRD_06"), 0.60, 96, 90),            # left edge of C3, in front of the ring-a-roses
}
# The clothes of the copies on the floor (lead, follow), names of lib/ensemble.CANDY. Neighbours differ, and behind Marmalade in the last bars (n11 to n14, fox_A) stand only cool colours
DYES = {
    "n01": ("teal", "coral"), "n02": ("royal", "rose"), "n03": ("raspberry", "mint"), "n04": ("mustard", "blue"), "n05": ("teal", "rose"), "n06": ("mint", "berry"), "n07": ("plum", "mustard"),
    "n08": ("raspberry", "mint"), "n09": ("blue", "rose"), "n10": ("mustard", "plum"), "n11": ("mint", "royal"), "n12": ("plum", "blue"), "n13": ("teal", "plum"), "n14": ("royal", "mint"),
    "n15": ("royal", "pistachio"), "n16": ("teal", "rose"), "n17": ("raspberry", "mustard"),
}
# Small stories on the edge of the floor (the colour round, 22 Dec: "at any frame the eye finds a small story"): degrees round the tree, radius, best frame, clear space. Played in shots/SH120/ensemble.py (life), functions in lib/stories.py
STORIES = {"show": (-64.0, 17.0, 2276, 1.5), "shy": (-99.0, 16.2, 2314, 1.2), "star": (-139.0, 16.9, 2353, 1.6), "hug": (-148.5, 16.1, 2373, 1.2), "greet": (-164.0, 16.2, 2397, 1.5), "star2": (-191.0, 16.6, 2424, 1.4), "twirl": (-233.0, 16.0, 2474, 1.2)}
# n08 stops in the middle of the dance: she slips and sits down, he helps her up. The clock of this couple stands still in between
HOLD = {"n08": (2336, 2370)}
# These step out of the way of the lens towards the tree, all others of the floor towards the houses. Metres that the lens has when it passes
INSIDE = {"n16": 1.8}
# Children whom the lens would cut off at the eyes run out of its way instead: first and last frame, metres from the tree at the end, degrees on the way
DASH = {"n15": (2346, 2376, 9.8, 5.0)}
LIFTED = {"n16": 1.2}                              # couple: the second one is in the air, feet at this height (metres) on the downbeat
# The third ring: pairs who turn on the spot outside the lane of the lens, never nearer to it than about 8 m, as real instances (C.far). Eight different ones, each stands up to three times. The last three wear
# only cool colours: they stand on the 80 degrees that lie behind Marmalade's head in the last bars (f2404 to 2496: -216 to -282)
FAR_R = 16.9
FAR_PAIRS = ((("CRD_04", "blue"), ("CRD_02", "coral")), (("CRD_12", "raspberry"), ("CRD_24", "mint")), (("CRD_19", "royal"), ("CRD_15", "rose")), (("CRD_05", "mustard"), ("CRD_08", "teal")),
             (("CRD_23", "pistachio"), ("CRD_21", "raspberry")), (("CRD_10", "teal"), ("CRD_13", "mint")), (("CRD_18", "plum"), ("CRD_01", "blue")), (("CRD_06", "teal"), ("CRD_11", "royal")))


def far_ring():
    """[(name, x, y, who)] of the pairs of the third ring."""
    out, warm, cool = [], 0, 0
    busy = [(*ring(r, d), k) for d, r, _, k in STORIES.values()]
    for i in range(26):
        deg = -178.0 - 360.0 / 26 * i + (2.5, -2.0, 0.0, 3.0, -3.0)[i % 5]
        x, y = ring(FAR_R + (0.0, 0.35, -0.15, 0.2)[i % 4], deg)
        if math.hypot(x + 16.0, y - 9.8) < 2.2 or abs((deg - 158 + 180) % 360 - 180) < 9 or abs((deg - 20 + 180) % 360 - 180) < 17 or any(math.hypot(x - u, y - v) < k + 0.55 for u, v, k in busy):      # room for the band, Juniper, the lens on f2209 to 2250 (+3 to +37 degrees) and the stories
            continue
        if -284 < deg < -210:
            n, cool = 5 + cool % 3, cool + 1
        else:
            n, warm = warm % 5, warm + 1
        out.append((f"o{n}", x, y, FAR_PAIRS[n]))
    return out


@lru_cache(None)
def _clock(name):
    a, b = HOLD[name]
    F = np.arange(WALTZ_FIRST - 60, WALTZ_LAST + 61)
    v = 1 - np.clip((F - a) / 8.0, 0, 1) + np.clip((F - b) / 10.0, 0, 1)
    return F, WALTZ_FIRST - 60 + np.concatenate([[0], np.cumsum(v)[:-1]])


def clock(name, f):
    """The frame on which a couple believes to be."""
    return np.interp(f, *_clock(name)) if name in HOLD else f


BAND = {"CHR_hoot": (-16.75, 11.05), "CHR_bramble": (-19.35, 11.35), "CHR_fergus": (-17.55, 13.35)}      # on the bandstand, Z = 0.52; 05's ATT_bandstand_* win if they exist
BANDSTAND_Z = 0.52
HERO_BOW = (2.0, -12.6)                            # where Marmalade may bow to Pip on f2209-2250, before the dance


def waltz(name, f):
    """The middle of a couple. It moves with a small surge on beat 1 of every bar and rests a little on beat 3."""
    c = COUPLES[name]
    if not isinstance(c.lane, str):                         # one of the floor
        from lib import waltz_floor
        g, x = A(f), waltz_floor.way(float(c.deg), float(c.lane), HOLD.get(name), INSIDE.get(name, 0.0), DASH.get(name))
        pos = np.stack([np.interp(g, waltz_floor.F, x[:, 0]), np.interp(g, waltz_floor.F, x[:, 1]), np.zeros_like(g)], -1)
        return Frame(pos, math.radians(c.phase) + 2 * math.pi * (clock(name, g) - WALTZ_FIRST) / c.turn, np.zeros_like(g), np.zeros_like(g))
    r, sweep, late = (LANE_IN, TURN_IN, START_IN) if c.lane == "in" else (LANE_OUT, TURN_OUT, START_OUT)
    f = A(f)
    b = (f - WALTZ_FIRST) / W.BAR
    b = b - 0.10 * np.sin(2 * math.pi * (b - 0.02)) / (2 * math.pi) * 1.6
    deg = c.deg + late + sweep * b * W.BAR / (WALTZ_LAST - WALTZ_FIRST)
    a = np.radians(deg)
    rr = r + 0.22 * np.sin(2 * math.pi * b / 3 + c.phase)
    spin = math.radians(c.phase) + 2 * math.pi * (b * W.BAR) / c.turn
    pos = np.stack([rr * np.sin(a), -rr * np.cos(a), np.zeros_like(a)], -1)
    return Frame(pos, spin, np.zeros_like(a), np.zeros_like(a))


def waltz_partner(name, i, f):
    """Dancer i of a couple: stands gap / 2 from the middle and faces it. The four children hold hands in a circle and face its middle too."""
    c = COUPLES[name]
    m = waltz(name, f)
    n = len(c.who)
    a = m.yaw + 2 * math.pi * i / n
    r = c.gap / 2 if n == 2 else c.gap
    pos = m.pos + np.stack([-r * np.sin(a), r * np.cos(a), np.zeros_like(a)], -1)
    return Frame(pos, a, m.pitch, m.roll)


# ================================================================== SH130, the sleigh
SLEIGH_FIRST, SLEIGH_LAST = 2497, 2688
SLEIGH_V = 0.86                                   # metres a frame, 20 m/s
HITCH = 3.05                                      # Juniper's middle, metres in front of the sleigh's origin


@lru_cache(None)
def _sleigh_track():
    # up over the roofs east of Main Street, past the tree on its east side, over the ring of houses, a dip, then along the railway (which runs west there)
    return Track([(17, -104, 13.0), (19, -84, 14.0), (23, -62, 14.6), (29, -40, 15.6), (35, -18, 17.2), (38, 4, 16.6), (35, 25, 13.0), (25, 41, 8.7), (15, 48.8, 6.7), (6, 51.5, 6.3), (-8, 52.0, 7.6),
                  (-26, 48, 11.6), (-42, 38, 14.4)])        # f2620 to 2660 low over the snow beside the railway, 9 m from the train (08's wish)


def _sleigh_s(f):
    t = _sleigh_track()
    at2640 = float(t.s[np.argmin(np.linalg.norm(t.q - A((6.0, 51.5, 6.3)), axis=1))])
    return at2640 + SLEIGH_V * (A(f) - 2640)


def _on_track(t, s, lag=0.0):
    s = np.atleast_1d(s)
    p, d = t.at(s), t.dir(s, 0.8)
    roll = np.clip(1.15 * t.turn(s - lag, 2.5) * 0.45 * (SLEIGH_V * 24) ** 2 / 9.81, -0.55, 0.55)
    return p, yaw_of(d), np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])), roll


def sleigh(f):
    """Origin of the sleigh. yaw, pitch (nose up), roll (positive = leaning to its left, into a left turn). It swings a moment behind Juniper."""
    p, y, k, r = _on_track(_sleigh_track(), _sleigh_s(f), lag=3.0)
    f = np.atleast_1d(A(f))
    p[:, 2] += 0.10 * np.sin(2 * math.pi * f / 48 + 0.6) + 0.04 * np.sin(2 * math.pi * f / 21)
    return Frame(p, y, k, r) if np.ndim(f) and len(p) > 1 else Frame(p[0], float(y[0]), float(k[0]), float(r[0]))


def juniper(f):
    p, y, k, r = _on_track(_sleigh_track(), _sleigh_s(f) + HITCH)
    return Frame(p, y, k, r) if len(p) > 1 else Frame(p[0], float(y[0]), float(k[0]), float(r[0]))


def in_sleigh(p, f):
    """World place of a point of the sleigh: p = (to its left, back, up) in metres, the axes it was built in (front to -Y)."""
    q = sleigh(f)
    cy, sy, cp, sp, cr, sr = math.cos(q.yaw), math.sin(q.yaw), math.cos(q.pitch), math.sin(q.pitch), math.cos(q.roll), math.sin(q.roll)
    Rz, Rx, Ry = A([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]), A([[1, 0, 0], [0, cp, sp], [0, -sp, cp]]), A([[cr, 0, sr], [0, 1, 0], [-sr, 0, cr]])
    return q.pos + Rz @ Rx @ Ry @ A(p)


# ================================================================== SH140, the ridge
def ridge():
    """(Marmalade's seat, Pip's seat, yaw in radians): side by side on the ridge, facing the tree. Pip sits on Marmalade's left, 0.42 m away."""
    s = A(W.BAKERY_SEAT)
    yaw = W.yaw_to(W.BAKERY_SEAT, W.TREE)
    lf = left(yaw)
    return s, s + (lf[0] * 0.42, lf[1] * 0.42, 0.0), yaw


# ================================================================== checks
def closest(paths):
    """Smallest distance between any two of several paths of equal length: {(a, b): (metres, index)}."""
    names, out = list(paths), {}
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            d = np.linalg.norm(A(paths[a])[:, :2] - A(paths[b])[:, :2], axis=1)
            k = int(np.argmin(d))
            out[a, b] = (float(d[k]), k)
    return out
