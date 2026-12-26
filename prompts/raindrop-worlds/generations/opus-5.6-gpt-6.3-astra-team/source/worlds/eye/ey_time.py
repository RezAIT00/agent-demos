"""EYE timeline: every animated number of world 6, as arrays over frames 1420..1801. 10 units = 1 mm of eye. The eye looks along +Z, face up = +Y, lake = z 0."""
import numpy as np
from ey_util import sstep, sstep5, pchip, spline

F0, F1 = 1420, 1801
FR = np.arange(F0, F1 + 1)
R_IRIS, P_CITY = 60.0, 20.0                      # city radius, lake radius while it is a city
O_BALL = np.array([0, 0, -103.0]); R_BALL = 120.0   # eyeball
APEX = 29.0                                       # cornea apex
TEAR0, TEAR, TEAR_R = np.array([25.0, -55.0, 12.0]), np.array([27.0, -61.0, 31.0]), 14.0      # tear centre when it is born / full, radius
WIN_C = np.array([-165.0, 170.0, 330.0])          # the window that lights the eye


def at(arr, f): return arr[int(f) - F0]


# ------------------------------------------------ pupil radius
SNAP = 1546
pupil = pchip([1420, 1496, 1500, 1511, 1518, 1538, 1546, 1551, 1558, 1566, 1600, 1606, 1611, 1620, 1660, 1700, 1740, 1801],
              [20, 20, 20.7, 13.2, 15.0, 21.0, 21.6, 7.8, 9.8, 8.8, 9.4, 15.5, 8.4, 9.6, 10.4, 12, 14, 15], FR)
pupil += np.where(FR > 1566, .22 * np.sin(FR * .21) + .15 * np.sin(FR * .47 + 1), 0) * sstep(1566, 1590, FR)

# ------------------------------------------------ blink: 0 open, 1 closed
blink = pchip([1420, 1597, 1598.5, 1602, 1603.4, 1610, 1614, 1801], [0, 0, .06, .97, 1.0, .10, 0, 0], FR)
squint = pchip([1420, 1545, 1550, 1562, 1596, 1614, 1630, 1660, 1700, 1801], [-.12, -.12, .10, .02, 0, .06, .08, .06, .02, 0], FR)   # small lid tension; wide open until the snap
lid = np.clip(blink + squint * (1 - blink), -.2, 1)

# ------------------------------------------------ light levels
city = pchip([1420, 1516, 1545, 1597, 1603, 1690, 1712, 1801], [1, 1, .04, .02, .02, .02, .04, .04], FR)     # canals, windows, lamps
tall = pchip([1420, 1518, 1546, 1603, 1604, 1801], [1, 1, .06, .0, .0, .0], FR)                      # height of the buildings
window_l = pchip([1420, 1482, 1498, 1520, 1560, 1801], [0, 0, .45, .7, 1, 1], FR)                       # the cold window light
cornea_on = sstep(1480, 1487, FR)          # the far side is there before the horizon opens (1488)
ball_open = (FR < 1489) * 1.0          # until the lens is inside (1489) the near side is not there at all
# seen from outside the glass bends and mirrors only while the lens is well away from it, so none of the three crossings has a jump: out 1521/1522, in 1573/1574, out 1587/1588
cornea_n = sstep(1521, 1541, FR) * (1 - sstep(1558, 1573, FR)) + sstep(1587, 1600, FR)
panes_in = sstep(1522, 1532, FR) * (1 - sstep(1561, 1572, FR)) + sstep(1589, 1598, FR)          # the window's picture

# ------------------------------------------------ the city rises out of the iris behind the golden wave and sinks again behind the green one
run1 = np.interp(FR, [1420, 1675, 1694, 1801], [-.3, -.12, 1.3, 1.3]); run2 = np.interp(FR, [1420, 1694, 1712, 1801], [-.3, -.12, 1.3, 1.3]); run3 = np.interp(FR, [1420, 1713, 1732, 1801], [-.3, -.12, 1.3, 1.3])
def rel(q): e = lambda f: 1 - sstep(-.07, .07, q - f); return e(run2) * (1 - e(run3))

# ------------------------------------------------ tear: size 0..1, fall
LETGO = 1670
tear = pchip([1420, 1604, 1611, 1622, 1636, 1650, LETGO, 1801], [0, 0, .16, .52, .90, .97, 1.03, 1.03], FR)
tear_fall = np.where(FR > LETGO, .26 * np.maximum(FR - LETGO, 0) ** 1.75, 0)

# ------------------------------------------------ camera
CORNEA_C = np.array([0, 0, -49.0])
def mirror_point(c, w, gz):
    """place on the cornea where a lens at c sees the window point w. gz = gaze (pitch, yaw) in degrees"""
    p, y = np.radians(gz); ax = np.array([np.sin(y) * np.cos(p), np.sin(p), np.cos(y) * np.cos(p)]); oc = O_BALL + 54 * ax; n = np.array([0, 0, 1.0])
    for _ in range(60): q = oc + 78 * n; a = (c - q) / np.linalg.norm(c - q) + (w - q) / np.linalg.norm(w - q); n = .5 * n + .5 * a / np.linalg.norm(a); n /= np.linalg.norm(n)
    return oc + 78 * n, n

_K = [  # frame, place, aim
    (1471, (0, 0, 72), (0, 0, 0)), (1479, (0, -9, 56), (0, -1, 0)), (1486, (-.2, -23, 32), (0, -6, 0)), (1492, (-.3, -30, 16), (0, -8, 2)), (1498, (-.2, -26, 9.4), (0, 0, 3.5)), (1504, (0, -18, 5.4), (0, 14, 5.0)), (1510, (0, -10, 3.0), (0, 20, 6.6)),
    (1515, (0, -5.5, 4.6), (0, 19, 6)), (1520, (0, -5, 21), (0, 19, 1)), (1526, (0, -5, 53), (0, 11, 0)), (1536, (1, -3, 96), (0, 1, 2)), (1546, (3, -2, 119), (0, 1, 6)), (1553, (11, -4, 118), (3, 0, 8)), (1559, (30, -3, 102), (18, 0, 5)), (1565, (50, -2, 56), (24, 0, 4)), (1570, (49, -.6, 26), (25, -.4, 3.5)), (1575, (41, -.4, 14.6), (22, -.5, 2.6)), (1580, (35.5, -.5, 11.0), (21, -.6, 2.2)), (1584, (32, -.6, 11.4), (18, -.6, 2.2)), (1588, (25, -.2, 27), (9, 0, 2)),
    (1592, (13, 2, 62), (-1, 2, 4)), (1597, (0, 3, 105), (-1, 3, 11)), (1602, (-3, 1, 109), (0, 2, 12)), (1611, (6, -10, 107), (3, -4, 12)), (1622, (19, -48, 95), (17, -31, 19)), (1633, (33, -80, 80), (24, -48, 25)), (1644, (8, -95, 66), (22, -49, 27)), (1655, (-27, -85, 59), (22, -48, 28)), (1665, (-39, -66, 67), (21, -48, 27)),
    (1674, (-30, -66, 78), (21, -57, 26)), (1682, (-10, -72, 88), (15, -56, 23)), (1692, (-4, -46, 84), (3, -14, 14)),
    (1702, (20, -46, 62), (5, -8, 5)), (1711, (45, -30, 45), (6, 1, 2)), (1720, (39, 5, 47), (-4, 5, 3)), (1729, (6, 22, 61), (-13, 13, 15))]
_kf = np.array([k[0] for k in _K]); _kp = np.array([k[1] for k in _K], float); _ka = np.array([k[2] for k in _K], float)

# the last leg: along one line onto the mirror image of the window pane
PANE = np.array([0., 0., 0.])        # set below: world point of the pane centre
def _win():
    n = WIN_C / np.linalg.norm(WIN_C); u = np.cross([0, 1.0, 0], n); u /= np.linalg.norm(u); v = np.cross(n, u); return n, u, v
PW, PH, BAR = 112., 140., .055        # one pane, and the bar between panes (part of a pane)
WN, WU, WV = _win(); PANE = WIN_C + WU * PW * (.5 + BAR / 2) - WV * PH * (.5 + BAR / 2)     # lower right pane
GZ_END = np.array([0., 0.])
_dir = np.array([-.16, .20, 1.0]); _dir /= np.linalg.norm(_dir)
_dist = np.interp(FR, [1420, 1801], [0, 0]) + np.exp(pchip([1692, 1706, 1722, 1740, 1760, 1780, 1801], np.log([84, 72, 60, 46, 31, 21, 15.5]), np.clip(FR, 1692, 1801)))
_lm = mirror_point(PANE * .3 + np.array([-10, 15, 60.]), PANE, GZ_END)[0]
for _ in range(20): _lm = mirror_point(_lm + _dir * 55, PANE, GZ_END)[0]
_legp = _lm[None] + _dir[None] * _dist[:, None]
_i = lambda f: f - F0
LEG = 1739; _kf = np.concatenate([_kf, [LEG]]); _kp = np.concatenate([_kp, _legp[[_i(LEG)]]]); _ka = np.concatenate([_ka, [_lm]])
_sw = spline(_kf, _kp, FR, m0=[0, -.05, -78 / 45], m1=(_legp[_i(LEG + 1)] - _legp[_i(LEG - 1)]) / 2); _aim = spline(_kf, _ka, FR, m0=[0, 0, 0], m1=[0, 0, 0])
_st = np.stack([0 * FR, 0 * FR, 150 - 78 / 45 * (FR - 1426)], 1).astype(float)
cam = np.where((FR <= 1471)[:, None], _st, np.where((FR >= LEG)[:, None], _legp, _sw))
aim = np.where((FR <= 1471)[:, None], 0, np.where((FR >= LEG)[:, None], _lm[None], _aim))
lens = pchip([1420, 1524, 1546, 1556, 1570, 1586, 1597, 1620, 1645, 1680, 1715, 1755, 1801], [24, 24, 27, 27, 22, 22, 27, 28, 31, 29, 24, 24, 24], FR)
roll = pchip([1420, 1524, 1546, 1556, 1572, 1580, 1590, 1597, 1612, 1636, 1660, 1684, 1702, 1712, 1722, 1738, 1801], [0, 0, -7, -8, 62, 78, 30, 7, 5, -4, -9, 0, 12, 20, 12, 0, 0], FR)      # degrees

# ------------------------------------------------ gaze (degrees about the eyeball centre): x = look up, y = look right. The eye follows the lens in jumps
def look_at(f, k=1.0):
    c = at(cam, f) - O_BALL; return np.array([np.degrees(np.arctan2(c[1], np.hypot(c[0], c[2]))), np.degrees(np.arctan2(c[0], c[2]))]) * k
_g = [(1420, (0, 0)), (1590, (0, 0)), (1593, (3.5, -7)), (1597, (3.5, -7)), (1603, (-5, 0)), (1609, look_at(1609)), (1613, look_at(1616)), (1621, look_at(1616)), (1623, (-12, 7)), (1640, (-12, 7)), (1642, (-13, 4)), (1654, (-13, 4)), (1656, (-12, 6)), (1672, (-12, 6)), (1675, (-15, 6)), (1684, (-15, 6)), (1688, (0, 0)), (1801, (0, 0))]
gaze = pchip([g[0] for g in _g], np.array([g[1] for g in _g], float), FR)

tear_view = cam - (TEAR + np.array([0, 0, 0])); tear_view /= np.linalg.norm(tear_view, axis=1, keepdims=True)      # from the tear to the lens

# ------------------------------------------------ the loop: reflection -> plate
refl_an = sstep(1694, 1708, FR)        # physical reflection -> computed reflection
refl_uv = sstep(1698, 1784, FR) ** 1.35       # true mirror coordinates -> window coordinates
refl_uv = np.where((FR > 1716) & (FR < 1755), np.maximum(refl_uv, pchip([1716, 1726, 1734, 1742, 1749, 1755], [refl_uv[1716 - F0], .20, .36, .52, .61, refl_uv[1755 - F0]], np.clip(FR, 1716, 1755))), refl_uv)      # grows from 1726 on; unchanged from 1755
refl_op = sstep5(1712, 1776, FR)       # see-through -> opaque plate
refl_boost = np.exp(np.interp(FR, [1420, 1706, 1772, 1801], [np.log(3.2), np.log(3.2), 0, 0]))   # the window is a bright light until we fall into it


def basis(f):
    """camera matrix columns (right, up, back) and place"""
    c = at(cam, f); a = at(aim, f); d = a - c; d /= np.linalg.norm(d)
    r = np.array([1.0, 0, 0]) - d[0] * d; r /= np.linalg.norm(r); u = np.cross(r, d); q = np.radians(at(roll, f))
    return np.stack([r * np.cos(q) + u * np.sin(q), -r * np.sin(q) + u * np.cos(q), -d], 1), c


if __name__ == "__main__":
    print("mirror point", _lm, "pane", PANE)
    for f in range(1426, 1802, 5):
        print(f, np.round(at(cam, f), 1), np.round(at(aim, f), 1), "gaze", np.round(at(gaze, f), 1), "pupil %.1f lid %.2f lens %.0f tear %.2f" % (at(pupil, f), at(lid, f), at(lens, f), at(tear, f)))
    v = np.linalg.norm(np.diff(cam, axis=0), axis=1); print("speed", [(int(FR[i]), round(float(v[i]), 2)) for i in range(48, len(v), 5)])
