"""08. SH010, the opening flight, as plain numbers: the camera and the hero flake. Works in Blender and in plain Python.

    from lib import flight010 as F
    m = F.move()              dp.Move with one row per frame: m.pos[f - 1], m.aim[f - 1], m.lens[f - 1], m.project(f, point)
    F.flake(f)                (position, 3x3 rotation as rows of the world axes) of the hero flake; f may only be 1..480
    F.NOSE                    where it lands on f449 (from lib/hero_path.py if that has one)

One path, one time law, no cuts: cloud, valley, train, over its tender through the steam, ice, gate, street, cat.
"""
from functools import lru_cache

import numpy as np

from lib import dp

from lib import hero_path as _H

NOSE = tuple(float(v) for v in _H.nose(449))

FIRST, LAST = 1, 480
A = lambda v: np.array(v, float)

# ------------------------------------------------------------------ the path. (frame, x, y, z)
#   f1-48 almost still above the clouds, f49-96 the fall through them, f97 out of their underside; then a held glide f112-165, one straight line at 21 m/s, low enough that the
#   lit village fills the middle of the picture, the horizon stands at 59 % of its height and the aurora above it
CLOUD = (52.0, 96.0)                       # underside and tops of the deck this path falls through (06 builds it there)
P112, P165 = A((0.5, -284.3, 33.2)), A((-0.5, -237.5, 27.0))
_line = lambda f: P112 + (P165 - P112) * (f - 112) / 53.0
PATH = [
    (1, 0.0, -353.0, 113.0), (24, 0.05, -352.7, 112.9), (48, 0.15, -351.9, 112.5), (60, 0.25, -349.6, 109.8), (70, 0.35, -343.4, 98.5), (80, 0.45, -330.4, 78.5), (90, 0.55, -313.2, 56.2),
    (97, 0.58, -301.7, 43.6), (104, 0.56, -292.4, 36.4), (112, *_line(112)), (125, *_line(125)), (140, *_line(140)), (153, *_line(153)), (165, *_line(165)), (176, -1.25, -222.5, 23.4),
    (186, -2.0, -201.4, 16.6), (193, -2.5, -191.8, 11.9), (200, -3.0, -186.5, 9.55), (206, -3.3, -183.9, 9.75), (212, -3.4, -180.6, 10.35), (218, -3.2, -175.9, 9.9),
    (225, -2.4, -168.9, 7.3), (233, -1.1, -160.0, 3.5), (241, 0.2, -150.3, 1.05), (250, 1.05, -139.6, 0.12), (263, 1.1, -125.6, 0.02), (276, 0.6, -111.8, 0.35),
    (289, 0.0, -98.2, 1.25), (304, -0.45, -82.0, 1.62), (322, -0.25, -66.6, 1.72), (340, 0.35, -53.4, 1.72), (356, 0.45, -43.2, 1.68), (372, 0.10, -34.9, 1.60), (388, 0.20, -28.9, 1.48),
    (404, 0.62, -24.7, 1.34), (420, 1.16, -21.9, 1.20), (436, 1.62, -20.3, 1.10), (452, 1.84, -19.62, 1.05), (466, 1.90, -19.38, 1.04), (480, 1.91, -19.28, 1.035)]
# what it looks at
_to = lambda f, dx, pitch: (f, *(A([k[1:] for k in PATH if k[0] == f][0]) + A((dx, 100 * np.cos(np.radians(pitch)), 100 * np.sin(np.radians(pitch))))))
AIM = [
    _to(1, -3.0, 28.0), _to(24, -2.9, 27.6), _to(48, -2.4, 24.0), _to(60, -1.4, 9.0), _to(70, -0.6, -5.5), _to(80, -0.3, -11.0), _to(90, -0.3, -7.5), _to(97, -0.4, -4.6), _to(112, -0.5, -3.1), _to(125, -0.5, -3.1),
    _to(140, -0.4, -3.2), _to(153, -0.3, -3.5),
    (170, -0.8, -150.0, 19.5), (182, -5.2, -169.5, 9.6), (192, -9.2, -180.0, 7.9), (201, -10.2, -178.6, 7.6), (209, -9.6, -168.0, 6.6), (218, -5.6, -152.0, 3.8), (228, -1.0, -136.0, 1.9), (241, 0.0, -118.0, 1.9),
    (262, 0.0, -95.0, 3.4), (280, 0.0, -74.0, 3.6), (300, 0.0, -52.0, 4.1), (330, 0.0, -28.0, 3.9), (360, 0.0, -14.5, 3.0), (388, 0.0, -14.5, 1.8), (412, 0.0, -14.5, 1.16), (436, 0.0, -14.5, 1.00), (480, 0.0, -14.5, 0.97)]
LENS = [(1, 100), (62, 100), (78, 56), (97, 34), (150, 34), (172, 28), (190, 24), (330, 24), (365, 28), (395, 40), (430, 60), (449, 65), (480, 65)]
SMOOTH = [(1, 9), (60, 7), (97, 6), (160, 6), (190, 4.5), (225, 4.5), (250, 7), (480, 8)]
ROLL = [(1, 0), (170, 0), (190, -3), (204, -6), (218, 3), (232, 5), (248, 1), (262, -3), (280, -2), (300, 2), (330, -1.6), (356, 1.2), (390, 0), (480, 0)]

# ------------------------------------------------------------------ the hero flake, as the lens sees it: (frame, x, y, depth), x and y from 0 to 1
FLAKE_SCREEN = [(1, 0.375, 0.500, 1.075), (24, 0.382, 0.503, 1.07), (48, 0.415, 0.503, 0.95), (57, 0.460, 0.500, 0.56), (63, 0.485, 0.500, 0.30), (67, 0.500, 0.500, 0.13), (70, 0.500, 0.500, 0.03), (72, 0.500, 0.500, -0.09), (80, 0.500, 0.500, -0.60), (96, 0.5, 0.5, -1.8)]
FLAKE_BACK = [(386, 0.70, 1.55, 0.42), (396, 0.66, 0.98, 0.50), (406, 0.42, 0.70, 0.72), (417, 0.60, 0.64, 1.20), (428, 0.49, 0.60, 2.05), (438, 0.55, 0.60, 3.0), (449, 0.5, 0.55, 4.1)]
HIT = 449

# ------------------------------------------------------------------ the time in the street (00: at 26 m/s nobody could see the houses, 70 to 94 pixels a frame at the edges).
# The way and the looks stay; only when the lens is where is new: a whoosh over the ice and through the gate, then 9 m/s past the faces of picture C1 (f304-335, the manager wants them sharp), then no more than 15 m/s
# to the square. (frame, metres a frame). On f318 (picture C1) and from f430 on everything is where it was.
SLOW = (250, 318, 430)
SPEED = [(258, None), (278, 1.79), (293, 0.86), (304, 0.378), (318, 0.372), (335, 0.378), (350, 0.52), (364, 0.6177), (388, 0.6177), (408, 0.29), (424, None)]


@lru_cache(None)
def _path():
    p = dp.curve([(k[0], k[1:]) for k in PATH], FIRST, LAST, SMOOTH, "spline")
    a = dp.curve([(k[0], k[1:]) for k in AIM], FIRST, LAST, [(1, 9), (170, 8), (190, 5), (225, 5), (250, 8), (480, 9)], "spline")
    return p, a


@lru_cache(None)
def clock():
    """For each frame the frame of the old timing at which the lens was at the same place."""
    p, _ = _path()
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    v = np.gradient(way)
    q = np.arange(FIRST, LAST + 1, dtype=float)
    g = q.copy()
    A0, C, B = SLOW
    k = [(A0, v[A0 - 1])] + [(f, v[f - 1] if w is None else w) for f, w in SPEED] + [(B, v[B - 1])]
    fr = np.arange(A0, B + 1, dtype=float)
    w = dp._pchip(np.array([x[0] for x in k], float), np.array([[x[1]] for x in k], float), fr)[:, 0]
    step = lambda u: np.concatenate([[0], np.cumsum((u[1:] + u[:-1]) / 2)])
    for a, b in ((A0, C), (C, B)):                                # what is left to the exact place goes into a soft bump between the two frames
        i, j = a - A0, b - A0
        d = (way[b - 1] - way[a - 1]) - (step(w)[j] - step(w)[i])
        bump = np.sin(np.pi * np.clip((fr - a) / (b - a), 0, 1)) ** 2
        w = w + bump * d / step(bump)[-1]
    g[A0 - 1:B] = np.interp(way[A0 - 1] + step(w), way, q)
    return g


@lru_cache(None)
def move():
    p, a = _path()
    g = clock()
    q = np.arange(FIRST, LAST + 1, dtype=float)
    at = lambda v: np.stack([np.interp(g, q, v[:, i]) for i in range(v.shape[1])], 1)
    p, a = at(p), at(a)
    lens, roll = at(dp.curve(LENS, FIRST, LAST, 6)), at(dp.curve(ROLL, FIRST, LAST, 6))
    m = dp.Move(FIRST, LAST, p, a, lens=lens, fstop=[(1, 5.6), (66, 5.6), (80, 2.8), (120, 5.6), (385, 5.6), (400, 2.8), (480, 2.2)], roll=roll, smooth=6)
    # focus: on the flake, through it to the valley, and back to the flake, then the eyes behind it
    fl = np.array([flake(f, m)[0] for f in range(FIRST, LAST + 1)])
    depth = ((fl - m.pos) * m.fwd).sum(1)
    far = dp.curve([(1, 60), (97, 200), (170, 60), (200, 12), (230, 30), (300, 16), (360, 10), (400, 5)], FIRST, LAST, 8)[:, 0]
    f = np.arange(FIRST, LAST + 1)
    k1, k2 = dp.ramp(f, 62, 73), dp.ramp(f, 384, 404)
    lg = lambda v: np.log(np.maximum(v, 0.05))
    m.focus = np.exp(np.where(f < 230, lg(depth) * (1 - k1) + lg(far) * k1, lg(far) * (1 - k2) + lg(depth) * k2))
    return m


def _screen(m, f, x, y, d):
    """World place of a point on the screen of frame f at a depth."""
    i = f - FIRST
    r, u, b = m.basis(i)
    s = d / m.lens[i]
    return m.pos[i] - b * d + r * (x - 0.5) * dp.SENSOR * s + u * (y - 0.5) * dp.SENSOR_H * s


@lru_cache(None)
def _screen_keys():
    return (dp.curve([(k[0], k[1:]) for k in FLAKE_SCREEN], FIRST, 96, 2.2, "spline"), dp.curve([(k[0], k[1:]) for k in FLAKE_BACK], 380, HIT, 4, "spline", ("fly", "ease")))


def flake(f, m=None):
    """(position, rotation matrix) on a frame. It lies in its own XZ plane and faces -Y, like the asset."""
    m = m or move()
    f = int(f)
    one, two = _screen_keys()
    i = min(max(f, FIRST), LAST) - FIRST
    if f <= 96:
        p = _screen(m, f, *one[f - 1])
        g = np.radians(99.0)                                      # the lens leaves through the gap between two arms, 28 mm from the hub, f71 (06: at most four covered frames)
        r, u, _ = m.basis(i)
        p = p + (r * np.cos(g) + u * np.sin(g)) * 0.028 * float(dp.ramp(f, 60, 69))
        spin, yaw, pitch = 0.30 * (f - 1), 9 * np.sin((f - 14) / 26.0), 5 * np.sin((f + 9) / 31.0)
    elif f < 380:
        return m.pos[i] - m.fwd[i] * 3.0 + A((0, 0, 1.5)), np.eye(3)
    else:
        q = min(f, HIT)
        p = _screen(m, q, *two[q - 380])
        k = float(dp.ramp(q, 418, HIT))
        p = p * (1 - k) + A(NOSE) * k
        if f > HIT:                                              # it sits on the tip and goes wherever his head goes (09's baked performance)
            from lib import hero_path as hp
            p = A(hp.nose(f, "SH010"))
        p = p - m.fwd[i] * 0.022 * k                              # flat on the tip, not inside it
        t = max(0, HIT - f)
        w = min(1.0, t / 30.0)
        spin, yaw, pitch = 12 + 1.9 * t, 34 * w * np.sin(t / 8.0), -14 - 26 * w * np.cos(t / 9.0) + 26 * w * 0
    j = i if f <= HIT else HIT - FIRST
    r, u, b = m.basis(j)
    B = np.stack([r, -b, u], 1)                                  # columns: the flake's X, Y, Z in the world, facing the lens
    return p, B @ _rot(yaw, pitch, spin)


def _rot(yaw, pitch, spin):
    a, b, c = np.radians((yaw, pitch, spin))
    ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    Z, X, Y = A([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]), A([[1, 0, 0], [0, cb, -sb], [0, sb, cb]]), A([[cc, 0, sc], [0, 1, 0], [-sc, 0, cc]])
    return Z @ X @ Y
