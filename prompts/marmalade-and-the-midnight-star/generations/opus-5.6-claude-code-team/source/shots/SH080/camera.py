"""08. SH080, The Climb. 28 to 26 mm, a spiral round the tree, 3.5 to 4 m AHEAD of him and above him, looking back and down (Gate A): his face comes towards us, the dark village falls away below.
At the slip (f1585-1612) the lens stays above on the side of the firm bough, so he drops away from us and then swings towards us. After f1645 it sinks below him: the star stands over him at the end."""
import numpy as np

from lib import dp, hero_path as hp

F0, F1 = 1441, 1680
# metres from his smoothed head (x, y, z). Found on 06's tree of 22 Dec, 22:05 (build/08_try/lens080.py): never nearer than 0.8 m to anything; in the holds he is free but for f1671-1673, outside them f1538-1544 and f1648-1649
# have twigs in the way (06 cuts them). f1680: star, cap and nest stand clear of each other. After a change of the tree: build/08_tree_pts.py, then climb.py --check
OFF = [(1441, (1.00, 2.12, 2.70)), (1453, (1.15, 2.47, 1.81)), (1465, (1.72, 2.59, 0.39)), (1477, (2.66, 2.26, 0.20)), (1489, (1.79, 3.19, 0.61)), (1501, (0.85, 3.18, 1.10)),
       (1513, (0.01, 3.19, 1.22)), (1525, (-0.29, 3.23, 0.38)), (1537, (0.13, 3.40, 0.21)), (1549, (-0.71, 3.38, 1.07)), (1561, (-1.72, 2.96, 1.08)), (1573, (-2.14, 1.80, 0.76)),
       (1585, (-3.03, 0.26, 0.59)), (1597, (-3.38, -0.22, 1.31)), (1609, (-3.09, -0.81, 1.65)), (1621, (-2.98, -1.45, 1.21)), (1633, (-3.28, -2.32, 0.45)), (1644, (-2.13, -3.23, 0.00)),
       (1656, (0.37, -3.61, -0.14)), (1668, (2.40, -2.50, -1.00)), (1680, (2.20, -1.95, -0.60))]
LIFT = [(1441, 0), (1453, -0.03), (1459, -0.12), (1465, -0.02), (1471, 0.27), (1477, 0.17), (1483, 0.07), (1495, 0), (1501, 0.20), (1507, 0.21), (1513, 0), (1519, -0.14), (1525, 0.09), (1531, 0.23), (1537, 0.09), (1549, 0.04),
        (1555, 0.07), (1561, 0.21), (1567, 0.04), (1573, -0.08), (1576, -0.20), (1580, 0.50), (1585, 0.30), (1591, 0.09), (1603, 0), (1615, -0.12), (1621, 0.23), (1627, 0.36), (1633, 0.02), (1639, -0.17), (1645, -0.20), (1651, -0.06),
        (1657, -0.22), (1663, -0.52), (1669, -0.57), (1675, -0.28), (1680, -0.12)]


# where his face must be read (09, board/requests/08-from-09-sh080-face-frames.md): there the aim follows the head closer and the exposure is short; between them everything may blur
HOLDS = [(1441, 1453), (1489, 1498), (1521, 1532), (1547, 1557), (1589, 1616), (1628, 1647), (1664, 1680)]


def hold(ramp=4):
    F, w = np.arange(F0, F1 + 1), np.zeros(F1 - F0 + 1)
    for x, y in HOLDS:
        w = np.maximum(w, np.clip(np.minimum(F - x + ramp, y - F + ramp) / ramp, 0, 1))
    return w * w * (3 - 2 * w)


IN, ROOM, END = (0.25, 0.80), 0.05, 5.0                               # calm(): well inside the picture (share of its height), room beyond the wanted aim, how firmly the last frames are held


def calm(pos, want, head, f35):
    """Direction of the lens, solved for the whole shot at once (00, 23 Dec 02:05: nobody may notice the camera). The place stays, so nothing new comes before him. In degrees, (turn, tilt) per frame:
    little change of the turning (3 and 100: second and third difference), in the holds his head stands calm in the picture (4), near the wanted aim (0.1), and the head never leaves a box of the picture.
    Until then the aim went from sigma 4 to 1.5 within the 4 frames of hold(): knocks of 1.7 to 2.9 degrees/frame^2 at f1500, 1546, 1559, 1617, 1626; only the last is a landing."""
    def ang(v):
        v = v / np.linalg.norm(v, axis=1)[:, None]
        return np.degrees(np.stack([np.unwrap(np.arctan2(v[:, 1], v[:, 0])), np.arcsin(v[:, 2])], 1))
    n, F, I = len(pos), np.arange(F0, F1 + 1), np.eye(len(pos))
    g0, h, h0 = dp._gauss(ang(want - pos), None, 3.0), ang(np.asarray(hp.track("head", F0, F1, 0.7, "SH080")) - pos), ang(head - pos)
    w = np.max([dp.ease(np.clip(np.minimum(F - x + 10, y - F + 10) / 10, 0, 1)) for x, y in HOLDS], 0)
    near = 0.1 + END * dp.ramp(F, 1664, 1676)                                            # the last picture (he, nest, star) is composed: it stays
    D, D2, D3 = (np.diff(I, k, axis=0) for k in (1, 2, 3))
    W = D.T @ np.diag((w[1:] + w[:-1]) * 2.0) @ D
    A, B = 3 * D2.T @ D2 + 100 * D3.T @ D3 + W + np.diag(near), W @ h + near[:, None] * g0
    off = lambda p, size: np.degrees(np.arctan((p - 0.5) * size / f35))                 # share of the picture -> degrees off the middle
    was = 0.5 + np.tan(np.radians(h0[:, 1] - ang(want - pos)[:, 1])) * f35 / dp.SENSOR_H  # how high his head stood with the wanted aim: never more than ROOM above that or twice ROOM below, unless well inside
    top, low = np.clip(was + ROOM, IN[1], 0.92), np.clip(was - 2 * ROOM, 0.15, IN[0])
    side = off(0.62, 36.0) / np.cos(np.radians(h0[:, 1]))
    lo, hi = np.stack([h0[:, 0] - side, h0[:, 1] - off(top, dp.SENSOR_H)], 1), np.stack([h0[:, 0] + side, h0[:, 1] - off(low, dp.SENSOR_H)], 1)
    K, u, z = np.linalg.inv(A + 30 * I), np.zeros((n, 2)), np.clip(np.linalg.solve(A, B), lo, hi)
    for _ in range(3000):                                                               # ADMM: smooth and inside the box
        g = K @ (B + 30 * (z - u))
        z = np.clip(g + u, lo, hi)
        u += g - z
    y, p = np.radians(g).T
    return pos + np.stack([np.cos(p) * np.cos(y), np.cos(p) * np.sin(y), np.sin(p)], 1) * np.linalg.norm(want - pos, axis=1)[:, None]


def move():
    pos = np.asarray(hp.track("head", F0, F1, 11, "SH080")) + dp.curve(OFF, F0, F1, 4, "spline")
    head = np.asarray(hp.track("head", F0, F1, 4.0, "SH080"))
    low = dp.curve([(1441, 0.10), (1470, -0.12), (1580, -0.15), (1601, -0.25), (1612, -0.25), (1626, -0.10), (1650, 0.10), (1664, 0.35), (1680, 0.75)], F0, F1, 9)
    w = hold()[:, None]
    head = head * (1 - w) + np.asarray(hp.track("head", F0, F1, 1.5, "SH080")) * w
    # he leaps out of a slow frame: the aim goes with every leap, so that his head stays between .2 and .85 of the height
    low = low + dp.curve(LIFT, F0, F1, 2, "spline")
    lens = [(1441, 28), (1600, 26), (1660, 26), (1680, 24)]
    aim = calm(pos, head + np.array([0, 0, 1.0]) * low, np.asarray(hp.track("head", F0, F1, 0, "SH080")), dp.curve(lens, F0, F1, 3)[:, 0])
    return dp.Move(F0, F1, pos, aim, lens=lens, fstop=4.0, focus=head, smooth=3)


def shutter(m):
    """0.5, in the holds 0.25 and less where his head still runs through the picture: smeared over at most 14 of 1920 pixels, but never under 0.12."""
    h = np.asarray(hp.track("head", F0, F1, 0, "SH080"))
    q = np.array([m.project(f, p)[:2] for f, p in zip(m.frames, h)]) * (1920, 804)
    v = np.linalg.norm(np.gradient(q, axis=0), axis=1)
    k = hold()
    short = dp._gauss(np.clip(14.0 / np.maximum(v, 1.0), 0.12, 0.25)[:, None], None, 0.6)[:, 0]
    return 0.5 * (1 - k) + short * k


def apply(shot, scene, objs):
    from core import render                                        # here, so that move() works without Blender
    m = move()
    dp.apply(shot, scene, m)
    render.key_shutter(scene, [(f, round(float(k), 4)) for f, k in zip(m.frames, shutter(m))])
