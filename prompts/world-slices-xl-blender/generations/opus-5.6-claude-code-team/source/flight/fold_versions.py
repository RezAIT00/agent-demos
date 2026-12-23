"""Fold candidates. Each returns dict(keys=[(f, pos, look dir, up, lens)] in world space, fold=f->(8,), gap=f->m, core=f->(z, scale, power))."""
import numpy as np
from fmath import *
U, V = az(337.5), az(67.5)                      # U: from the centre to the Kenya/Japan gap. V: the way we cross it
Z = np.array([0, 0, 1.])
def wave(t0, dur, over=0., peak=90.):
    """per-wedge start frames -> fold angles. over: overshoot in degrees that settles."""
    t0 = np.asarray(t0, float)
    def f(x):
        q = (x - t0) / dur; e = ease(q); return peak * e + over * np.sin(np.pi * np.clip((q - .75) / .9, 0, 1)) ** 2
    return f
def local(cc, fold, gap):                       # helper: local frame of a wedge at frame f
    def g(f, p, d=None):
        A, t = wedge(cc, gap(f), float(fold(f)[CODES.index(cc)])); return (A @ np.asarray(p, float) + t) if d is None else A @ np.asarray(d, float)
    return g
def seq(L, *rows):
    """rows in a wedge's own frame: (f, pos, dir, up, lens)"""
    return [(f, L(f, p), L(f, None, d), L(f, None, u), l) for f, p, d, u, l in rows]
def core_std(f): return -250 - 190 * ss(1430, 1540, f), 1 + 1.1 * ss(1420, 1560, f), 1 + 3 * ss(1400, 1540, f)
def gap_std(f): return 150 - 136 * ss(1375, 1480, f)

def A():
    """Backflip. Everything folds together. We fly inwards over Japan while the far side climbs, then pitch right over backwards."""
    fold = wave([1385] * 8, 135); L = local("jp", fold, gap_std); n = np.array
    k = seq(L, (1376, (-215, 640, 48), (.85, -.5, -.02), Z, 20), (1400, (-95, 585, 55), (.35, -.93, .03), Z, 18), (1430, (-25, 470, 72), (.05, -1, .12), Z, 16), (1465, (0, 345, 150), (0, -.9, .42), (0, .42, .9), 15),
            (1500, (0, 290, 420), (0, -.35, .94), (0, .94, .35), 14.5), (1535, (0, 300, 800), (0, .45, .89), (0, .89, -.45), 14.5), (1565, (0, 330, 1050), (0, .93, .36), (0, .36, -.93), 15), (1590, (0, 400, 1122), (0, 1, .0), (0, 0, -1), 17), (1606, (0, 520, 1122), (0, 1, 0), (0, 0, -1), 19), (1622, (0, 700, 1122), (0, 1, 0), (0, 0, -1), 22))
    return dict(keys=k, fold=fold, gap=gap_std, core=core_std)
def B():
    """Wave round. Countries stand up one after another, clockwise, chasing us. We spiral over the centre, then sink through the ring."""
    fold = wave([1372 + 13 * i for i in (0, 1, 2, 3, 4, 5, 6, 7)], 105); k = []
    for f, a, r, z, da, dz, roll, l in ((1376, 355, 640, 70, 100, -.10, 10, 20), (1400, 15, 470, 120, 140, -.12, 18, 18), (1430, 50, 330, 170, 190, -.10, 22, 16), (1460, 100, 230, 120, 245, -.02, 24, 15), (1490, 160, 170, -60, 305, .10, 28, 14), (1520, 225, 130, -330, 370, .32, 35, 14), (1550, 290, 90, -640, 430, .75, 45, 14), (1575, 345, 40, -800, 480, 2.2, 60, 15)):
        d = unit(az(da) + Z * dz); s = np.cross(d, Z); u = unit(np.cross(s, d)); q = np.radians(roll); k.append((f, az(a, r, z), d, u * np.cos(q) + unit(s) * np.sin(q), l))
    up = k[-1][3]; k += [(1592, np.array([0, 0, -760.]), Z, unit(up * [1, 1, 0]), 17), (1607, np.array([0, 0, -620.]), Z, unit(up * [1, 1, 0]), 19), (1622, np.array([0, 0, -430.]), Z, unit(up * [1, 1, 0]), 22)]
    return dict(keys=k, fold=fold, gap=gap_std, core=core_std)
def C():
    """Far side first. The horizon ahead stands up, the wave runs round both sides and closes behind us; Japan lifts us last. Backflip with a quarter roll, so the Taj is sideways and Fuji hangs overhead."""
    d = np.array([4, 3, 2, 1, 0, 1, 2, 3.]); fold = wave(1372 + d * 19, 100, over=5.); L = local("jp", fold, gap_std); a = np.radians
    def tw(d, u, q): d, u = unit(np.array(d, float)), np.array(u, float); s = np.cross(d, u); return tuple(u * np.cos(a(q)) + s * np.sin(a(q)))
    R = [(1376, (-215, 640, 46), (.85, -.5, -.03), Z, 20, 0), (1400, (-95, 590, 40), (.35, -.93, .04), Z, 18, 0), (1430, (-30, 490, 44), (.04, -1, .16), Z, 16, 0), (1460, (0, 385, 75), (0, -.92, .39), (0, .39, .92), 15, 4), (1490, (10, 300, 215), (0, -.62, .78), (0, .78, .62), 14, 18),
         (1520, (15, 265, 520), (0, -.05, 1), (0, 1, .05), 14, 42), (1548, (0, 280, 860), (0, .62, .78), (0, .78, -.62), 14, 66), (1572, (0, 325, 1080), (0, .96, .28), (0, .28, -.96), 15, 84), (1592, (0, 400, 1122), (0, 1, 0), (0, 0, -1), 17, 90), (1607, (0, 525, 1122), (0, 1, 0), (0, 0, -1), 19, 90), (1622, (0, 700, 1122), (0, 1, 0), (0, 0, -1), 22, 90)]
    return dict(keys=seq(L, *[(f, p, dd, tw(dd, u, q), l) for f, p, dd, u, l, q in R]), fold=fold, gap=gap_std, core=core_std)
def D():
    """Corkscrew. Up to the lip, then a dive down the axis past the core while the walls slam shut and over-fold. 270 degrees of roll, then a hard pull-up at the bottom."""
    fold = wave([1378] * 8, 112, over=14.); k = []; n = np.array
    up0 = U
    def rl(q): return U * np.cos(np.radians(q)) + V * np.sin(np.radians(q))
    k = [(1376, U * 690 + V * 150 + Z * 80, unit(V * .8 - U * .6 - Z * .05), Z, 20), (1400, U * 480 + V * 175 + Z * 175, unit(-U - V * .1 - Z * .18), unit(Z + V * .3), 18), (1428, U * 250 + V * 140 + Z * 190, unit(-U * .7 - V * .2 - Z * .75), unit(U * .5 + Z), 15), (1452, U * 150 + V * 90 + Z * 60, unit(-Z - U * .2), rl(20), 14), (1480, U * 120 + V * 40 - Z * 180, unit(-Z), rl(95), 14), (1508, U * 110 - V * 20 - Z * 470, unit(-Z), rl(175), 14), (1532, U * 90 - V * 40 - Z * 700, unit(-Z - rl(215) * .6), rl(225), 14)]
    k += [(1555, U * 50 - V * 20 - Z * 800, unit(rl(235) + Z * .1), unit(-Z * .0 + Z), 14), (1575, U * 15 - Z * 790, unit(rl(235) * .5 + Z), unit(Z * .5 - rl(235)), 15), (1592, -Z * 745, Z, -rl(235), 17), (1607, -Z * 620, Z, -rl(235), 19), (1622, -Z * 430, Z, -rl(235), 22)]
    return dict(keys=k, fold=fold, gap=gap_std, core=core_std)

# ---------- the ring ----------
def ringmap(fold, gap):
    """Curled polar space: azimuth a, distance along the ground y, height h -> world point and basis (round the ring, up from the ground, out to the rim)."""
    def g(f, a, y, h):
        th = np.radians(float(np.mean(np.sort(fold(f))[2:6]))); r = gap(f) + HINGE; e, n = az(a), Z; c, s = np.cos(th), np.sin(th)
        return e * (r + (y - HINGE) * c - h * s) + Z * ((y - HINGE) * s + h * c), (az(a + 90), Z * c - e * s, e * c + Z * s)
    return g
def ring(rows, fold, gap=gap_std, core=None):
    """rows: (f, azimuth, y, h, pitch up, yaw to the rim, roll, lens)"""
    G = ringmap(fold, gap); k = []
    for f, a, y, h, pit, yaw, rol, l in rows:
        p, (t, n, o) = G(f, a, y, h); P, Y, R = np.radians([pit, yaw, rol]); d = (t * np.cos(Y) + o * np.sin(Y)) * np.cos(P) + n * np.sin(P); u = n * np.cos(P) - (t * np.cos(Y) + o * np.sin(Y)) * np.sin(P); s = np.cross(d, u)
        k.append((f, p, d, u * np.cos(R) + s * np.sin(R), l))
    return dict(keys=k, fold=fold, gap=gap, core=core or core_ring)
def core_ring(f): return -250 - 60 * ss(1430, 1540, f), 1 + .9 * ss(1430, 1560, f), 1 + 3 * ss(1400, 1540, f)
def E():
    """Ring. We just keep flying clockwise, low, the way the whole film has gone, but the world ahead curls up and over. Half a barrel roll puts Egypt on the ceiling, then we fall up into the sun."""
    fold = wave(1370 + np.array([10, 6, 3, 0, 0, 3, 6, 10.]) * 1.2, 112, over=3.)
    return ring([(1364, -14, 726, 46, 0, 0, 0, 20), (1385, -5, 690, 56, 3, 0, 0, 19), (1408, 5, 688, 72, 9, -3, 0, 18), (1435, 15, 745, 88, 18, -7, 0, 17), (1462, 25, 775, 112, 26, -9, 4, 16.5), (1490, 35, 788, 150, 32, -10, 18, 16), (1516, 44, 790, 205, 37, -10, 56, 16), (1540, 52, 790, 290, 45, -8, 106, 16), (1562, 59, 792, 410, 58, -4, 148, 16.5), (1582, 65, 797, 580, 74, -1, 171, 17.5), (1602, 69, 799, 820, 87, 0, 180, 19.5), (1622, 70, 800, 1122, 90, 0, 180, 23)], fold)
def F():
    """Ring, calmer: gravity stays with the ground under us, longer lens, the pull-up into the core does the flip."""
    fold = wave([1370] * 8, 125, over=3.)
    return ring([(1366, -13, 742, 46, 0, -3, 0, 22), (1390, -2, 775, 60, 4, -5, 0, 21), (1420, 9, 800, 85, 12, -8, 0, 20), (1455, 21, 812, 120, 22, -11, 0, 19), (1490, 33, 812, 165, 31, -12, 0, 18), (1520, 43, 805, 215, 38, -12, -8, 18), (1548, 53, 798, 310, 50, -8, -30, 18), (1570, 60, 797, 450, 68, -4, -60, 18), (1588, 65, 799, 640, 82, 0, -84, 19), (1605, 67, 800, 860, 89, 0, -90, 21), (1622, 68, 800, 1122, 90, 0, -90, 24)], fold)
VERSIONS = dict(A=A, B=B, C=C, D=D, E=E, F=F)
