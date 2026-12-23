"""Brazil: layout and height function, wedge-local metres."""
import sys, os
import numpy as np
from a3geo import *

SEA = [(-330, 455), (-232, 492), (-190, 535), (-174, 590), (-172, 650), (-174, 700), (-167, 750), (-151, 800), (-127, 850), (-102, 892), (-86, 925),
       (-96, 948), (-124, 954), (-152, 948), (-185, 936), (-225, 930), (-264, 946), (-292, 980), (-300, 1020), (-288, 1065), (-252, 1097), (-205, 1108),
       (-160, 1094), (-130, 1066), (-104, 1060), (-70, 1074), (-42, 1102), (-22, 1140), (-10, 1300), (-760, 1300), (-760, 455)]
SEA_S = np.concatenate([chaikin(SEA[:29], 3), np.array(SEA[29:], float)])
N_OPEN = len(SEA_S) - 2
shore = shore_field("countries/br/cache/shore", SEA_S, 0, N_OPEN)
CORC = (85.0, 806.0)            # Christ
CORC_Z = 138.0                  # summit terrace level
SUGAR = (-212.0, 1014.0, 168.0)
URCA = (-88.0, 1002.0, 82.0)
FAVELA = (48.0, 648.0, 62.0)

_c = Dem("countries/br/cache/corcovado.npz", (571, 554), CORC, .19, rot=-128, blur=3)
_s = Dem("countries/br/cache/sugarloaf.npz", (489, 293), SUGAR[:2], .40, rot=-60, blur=6)


FAV2 = (218.0, 918.0, 50.0)
GLORIA = (30.0, 1040.0)
LAGOA = chaikin([(188, 640), (222, 632), (252, 650), (268, 690), (266, 738), (246, 776), (216, 788), (190, 766), (170, 730), (164, 690), (170, 658)], 3, True); LAGOA_Z = 1.5
NORTH = np.array([(-70, 1080), (-20, 1062), (4, 1036), (18, 985), (40, 962), (72, 962), (118, 966), (165, 984), (215, 992), (262, 984), (305, 964), (345, 930), (400, 900), (520, 1150), (470, 1290), (-70, 1290)], float)
_g = raster_grid()
_sg = lambda P: Raster(np.where(inside(_g[0], _g[1], P), -1, 1) * poly_dist(_g[0], _g[1], P, True)[0], _g[2], _g[3], _g[4])
_lg, _np = _sg(LAGOA), _sg(NORTH)


def edge_dist(x, y):
    """metres to the nearer radial edge"""
    return np.minimum(x * math.cos(HALF) + y * math.sin(HALF), -x * math.cos(HALF) + y * math.sin(HALF))


def dome(x, y, c, H, R0, p, q, el=1.0, rot=0.0, wob=.10, seed=0):
    dx, dy = x - c[0], y - c[1]
    ca, sa = math.cos(rot), math.sin(rot)
    u, v = dx * ca + dy * sa, (-dx * sa + dy * ca) * el
    r = np.hypot(u, v)
    th = np.arctan2(v, u)
    rr = R0 * (1 + wob * fbm(np.cos(th) * 1.3 + seed, np.sin(th) * 1.3 + r / 160, 4, seed))
    t = np.clip(r / rr, 0, 1)
    return H * (1 - t**p)**(1 / q)


def raw(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    sd, al, _, _ = shore(x, y)
    e = edge_dist(x, y)
    r = np.hypot(x, y)
    # land base: beach, city shelf, inland rise
    beach = np.interp(sd, [0, 6, 14, 30, 45, 47, 95, 140, 260], [0, .42, 1.05, 2.5, 3.0, 3.25, 3.4, 4.2, 6.5])
    n1 = fbm(x / 90, y / 90, 6, 3)
    n2 = fbm(x / 22, y / 22, 5, 9)
    bay = smooth(945, 915, y) * smooth(560, 600, y)                          # the urban crescent stays flat
    inland = smooth(135, 210, sd)
    forest = 15 + 26 * np.clip(n1 + .25, 0, 1.2) + 3.5 * n2
    z = beach + inland * forest * smooth(6, 80, e) + .25 * n2 * smooth(100, 150, sd)
    # inner forest hills, falling to the tip
    hills = 44 * np.clip(fbm(x / 120 + 4, y / 120, 5, 31, ridged=True), 0, 1)
    z = z + smooth(560, 470, y) * smooth(18, 110, e) * hills * smooth(95, 200, y) * smooth(20, 90, sd)
    # rocky coast where there is no beach
    rocky = np.maximum(smooth(560, 520, y), smooth(925, 950, y))
    z = np.where(sd > 0, z + rocky * smooth(0, 7, sd) * (3.2 + 2.2 * fbm(x / 7, y / 7, 5, 55)), z)
    # favela hill
    hf = dome(x, y, FAVELA, FAVELA[2], 98, 1.9, 1.05, 1.15, .4, .14, 4) * (1 + .06 * n2)
    z = smax(z, hf, 6)
    # Corcovado: real elevation (compressed) carrying a steeper granite tower
    d = np.hypot(x - CORC[0], y - CORC[1])
    real = np.clip(_c(x, y) - 60, 0, None) * .185
    real = real * smooth(250, 120, d)
    tow = dome(x, y, CORC, CORC_Z, 128, 1.45, 1.15, 1.25, 1.0, .20, 11)
    crag = 5.5 * fbm(x / 26, y / 26, 6, 71, ridged=True) + 2.0 * fbm(x / 6, y / 6, 4, 72, ridged=True)
    cz = np.maximum(real * smooth(8, 90, d) * .92, tow) + crag * smooth(9, 40, d) * smooth(20, 60, tow)
    z = smax(z, cz, 7)
    z = np.where(d < 16, lerp(CORC_Z, z, smooth(10.5, 16, d)), z)
    # Sugarloaf + Urca: sheer granite domes with a vegetated shoulder
    dx, dy = x - SUGAR[0], y - SUGAR[1]
    s1 = dome(x, y, SUGAR, SUGAR[2], 86, 2.9, 1.75, 1.18, .5, .10, 21)
    s2 = dome(x, y, (SUGAR[0] + 26, SUGAR[1] - 10), SUGAR[2] * .66, 96, 2.2, 1.5, 1.05, .2, .13, 22)
    ribs = 2.6 * fbm(np.arctan2(dy, dx) * 9, np.hypot(dx, dy) / 60, 5, 23)
    s = smax(s1, s2, 10) + ribs * smooth(4, 40, s1) + np.clip(_s(x, y), 0, 300) * .04
    u = dome(x, y, URCA, URCA[2], 74, 2.0, 1.25, 1.1, .3, .12, 25) + 1.6 * fbm(x / 16, y / 16, 5, 26)
    land = smooth(-1, 9, sd)
    z = smax(z, s * smooth(-2, 6, sd), 5)
    z = smax(z, u * smooth(-2, 8, sd), 6)
    # the city stands on a level plain right up to the foot of the rock
    plain = smooth(552, 566, y) * smooth(905, 890, y) * smooth(156, 136, sd + 9 * n2) * smooth(40, 50, sd) * smooth(20, 0, x)
    z = np.where(sd > 0, lerp(z, np.minimum(z, 3.45 + .4 * smooth(100, 150, sd)), plain), z)
    # the northern plain with the city centre, and the lagoon behind Corcovado
    np_ = _np(x, y)
    z = np.where((sd > 0) & (np_ < 46), lerp(3.4 + .5 * n1 + .6 * smooth(60, 160, sd), z, smooth(-4, 46, np_ + 7 * n2)), z)
    z = np.where((sd > 0) & (y > 1050), np.minimum(z, np.maximum(2.7, z * smooth(1100, 1040, y))), z) if False else z
    z = smax(z, dome(x, y, GLORIA, 17, 30, 2.0, 1.2, 1.1, .4, .12, 31) * smooth(0, 8, sd), 3)
    z = smax(z, dome(x, y, FAV2, FAV2[2], 78, 1.9, 1.05, 1.1, -.3, .16, 41) * (1 + .06 * n2), 6)
    lg = _lg(x, y)
    z = np.where(lg < 60, lerp(3.0 + .12 * np.clip(lg - 8, 0, 20) * 0, z, smooth(15, 60, lg + 6 * n2)), z)
    # clearance and edges
    z = np.minimum(z, np.where(sd > 0, 3.0 + e / .45 * .80, z))
    rim = smooth(2, 30, 1200 - r)
    z = np.where(sd > 0, lerp(np.minimum(z, 9 + 2 * n1), z, rim), z)
    # sea bed
    dd = -sd
    bed = -np.interp(dd, [0, 8, 20, 32, 46, 62, 84, 108, 150, 400], [0, 1.1, 2.4, 3.6, 8.5, 18, 31, 42, 46, 50])
    bed = bed + smooth(35, 80, dd) * (5.0 * fbm(x / 34, y / 34, 5, 41) + 1.3 * fbm(x / 7, y / 7, 5, 42))
    reef = reef_mask(x, y)
    bed = bed + reef * smooth(26, 60, dd) * (10 + 9 * fbm(x / 13, y / 13, 5, 44, ridged=True) + 2.0 * fbm(x / 3.2, y / 3.2, 4, 45, ridged=True))
    bed = np.minimum(bed, -.02 * dd)
    lb = np.interp(-lg, [-3.2, 0, 4, 14, 50], [3.0, LAGOA_Z - .25, .2, -1.6, -3.4])
    return np.where(sd > 0, np.where(lg < 3.2, np.minimum(z, lb), z), bed)


def smax(a, b, k):
    b = b - 1.3 * k * np.exp(-np.maximum(b, 0) / (.8 * k))          # a dome that is zero must not lift the ground
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1)
    return lerp(b, a, h) + k * h * (1 - h)


FLY = np.array([(-345, 612), (-284, 640), (-254, 656), (-232, 669), (-213, 679), (-190, 690)], float)
_fx, _fy, _f0, _f1, _fs = raster_grid(-420, -100, 540, 800, 2.0)
_fly = Raster(poly_dist(_fx, _fy, FLY)[0], _f0, _f1, _fs)


def reef_mask(x, y):
    m = 0 * x
    for cx, cy, rx in ((-258, 698, 34), (-292, 762, 30), (-246, 622, 32), (-318, 820, 38), (-222, 716, 20), (-292, 688, 26), (-216, 640, 20)):
        m = np.maximum(m, np.exp(-(((x - cx)**2 + (y - cy)**2) / rx**2)))
    inb = (np.abs(np.asarray(x) + 260) < 158) & (np.abs(np.asarray(y) - 670) < 128)
    return m * np.where(inb, .12 + .88 * smooth(4, 19, _fly(x, y) + 5 * fbm(np.asarray(x) / 14, np.asarray(y) / 14, 4, 46)), 1)   # the camera swims through a canyon


# ------------------------------------------------------------------ what people did to the land: level ground, roads, the river (see fill.py for what stands there)
import a3land
def _off(P, d):
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); return P + np.stack([t[:, 1], -t[:, 0]], 1) * d
RIVER = [dict(p=[(74, 322, 39), (56, 334, 38), (38, 344, 37), (16, 352, 36), (9, 354, 35), (5, 355.5, 7.5), (-12, 362, 6.6), (-40, 378, 5.8), (-64, 400, 5.0), (-86, 430, 4.0), (-118, 458, 3.0), (-150, 484, 2.0), (-178, 506, 1.0), (-200, 524, -.4)], w=4.0, v=26)]
PADS = [dict(c=(58, 330), r=(12, 8), z=42, bl=34, round=1), dict(c=(24, 372), r=(4, 4), z=34, bl=22, round=1),
        dict(c=(292, 860), r=(62, 24), rot=58, z=4.6, bl=34), dict(c=(318, 1030), r=(78, 64), z=3.8, bl=10, round=1), dict(c=(2, 172), r=(34, 40), bl=26, keep=.5, round=1), dict(c=(-34, 262), r=(20, 14), bl=18, keep=.6, round=1),
        dict(c=(66, 418), r=(9, 9), z=47, bl=30, round=1), dict(c=(128, 492), r=(9, 7), z=44, bl=26, round=1), dict(c=(-62, 498), r=(30, 17), rot=20, bl=18), dict(c=(70, 936), r=(9, 11), z=20.5, bl=20, round=1),
        dict(c=(98, 505), r=(20, 13), rot=-15, bl=14, keep=.4, round=1), dict(c=(-118, 508), r=(22, 15), rot=30, bl=12, round=1)]
ROADS = [dict(n="norte", p=[(-46, 896), (-36, 925), (-14, 948), (18, 966), (62, 975), (104, 980), (160, 1000), (212, 1003), (258, 988), (312, 964), (348, 944), (348, 905), (336, 868), (320, 826), (300, 788), (285, 764)], w=6.5, sm=26),
         dict(n="lagoa", p=_off(chaikin(LAGOA, 1, True), 10.5)[::3], w=4.6, closed=True, sm=30),
         dict(n="sul", p=[(-129, 556), (-96, 530), (-30, 526), (38, 542), (106, 564), (142, 596), (160, 634)], w=5.0, sm=24),
         dict(n="serra", p=[(-96, 530), (-66, 516), (-38, 482), (-52, 448), (-22, 414), (14, 398), (48, 382), (46, 346), (22, 316), (32, 280), (8, 236), (14, 190), (-6, 150), (2, 104)], w=2.9, sm=18),
         dict(n="mirante", p=[(14, 398), (44, 402), (78, 432), (110, 470), (138, 512), (128, 552), (106, 564)], w=2.7, sm=18),
         dict(n="teresa", p=[(104, 980), (112, 958), (92, 938), (70, 934), (48, 920), (52, 904), (92, 906), (140, 918), (176, 948), (212, 968), (252, 950), (268, 916), (256, 886)], w=2.7, sm=16),
         dict(n="centro", p=[(104, 980), (100, 1040), (96, 1092), (108, 1124), (170, 1118), (250, 1104), (292, 1100), (392, 1092), (392, 1030), (376, 968), (348, 944)], w=5.0, sm=30),
         dict(n="porto", p=[(18, 966), (12, 1000), (-6, 1030), (2, 1062), (-4, 1100), (12, 1140), (40, 1166), (100, 1172), (180, 1164), (262, 1148), (330, 1126), (392, 1092)], w=4.6, sm=30),
         dict(n="vargas", p=[(212, 1003), (210, 1050), (204, 1112)], w=4.4, sm=20)]
L = a3land.Land("countries/br/cache/land", raw, PADS, RIVER, ROADS, drain=dict(a0=900, a1=1500, deep=.95, cap=5, bed=.3), ver=4)


def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    z = raw(x, y); sd = shore(x, y)[0]; return np.where((sd > 1) & (_lg(x, y) > 3), L(x, y, z, 2.2 * fbm(x / 9, y / 9, 4, 47)), z)
