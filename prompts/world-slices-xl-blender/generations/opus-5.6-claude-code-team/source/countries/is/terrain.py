"""Iceland: layout and height function, wedge-local metres."""
import sys, os
import numpy as np
from a3geo import *

SEA = [(-380, 742), (-318, 744), (-285, 730), (-255, 717), (-226, 713), (-200, 719), (-180, 733), (-168, 756), (-162, 790), (-158, 830), (-150, 868),
       (-134, 902), (-122, 930), (-134, 958), (-168, 990), (-196, 1030), (-208, 1080), (-206, 1130), (-204, 1300), (-800, 1300), (-800, 742)]
SEA_S = np.concatenate([chaikin(SEA[:19], 3), np.array(SEA[19:], float)])
shore = shore_field("countries/is/cache/shore", SEA_S, 0, len(SEA_S) - 2)
# foot line of the escarpment, from the tip outwards; the fall drops in the alcove at FALL
CLIFF = chaikin([(-28, 250), (-52, 330), (-84, 420), (-112, 500), (-134, 570), (-141, 625), (-134, 664), (-117, 692), (-101, 705), (-96, 714), (-100, 724), (-114, 738), (-126, 762),
                 (-130, 800), (-118, 845), (-92, 880), (-55, 905), (-10, 930), (60, 975), (160, 1040)], 2)
FALL = (-97.0, 714.0)
TOP = 62.0
GEYSER = (-28.0, 800.0)
CHURCH = (38.0, 812.0)
GL = np.array([(-118, 934), (-92, 958), (-50, 992), (0, 1032), (48, 1080), (88, 1130), (130, 1200)], float)     # glacier centre line, snout first
FJORD = [(330, 1230), (300, 1130), (272, 1068), (262, 1010), (276, 975), (300, 968), (322, 985), (338, 1030), (372, 1100), (410, 1230)]

_dem = Dem("countries/is/cache/svina.npz", (707, 1085), (-112, 938), .165, rot=-12, blur=0)
_g = raster_grid()
_cd, _ca, _cs = poly_dist(_g[0], _g[1], CLIFF)
_cl = Raster(_cd * -_cs, _g[2], _g[3], _g[4])                 # + = behind the cliff (plateau side)
_gd, _ga, _gs = poly_dist(_g[0], _g[1], chaikin(GL, 2))
_gl, _gal = Raster(_gd, _g[2], _g[3], _g[4]), Raster(_ga, _g[2], _g[3], _g[4])
_fd, _, _ = poly_dist(_g[0], _g[1], chaikin(FJORD, 2, True), True)
_fj = Raster(np.where(inside(_g[0], _g[1], chaikin(FJORD, 2, True)), -_fd, _fd), _g[2], _g[3], _g[4])


CRATER = (27.0, 214.0, 14.0)
RIFTS = [[(-88, 612), (-74, 560), (-62, 506), (-46, 452)], [(-66, 592), (-54, 548), (-46, 520)], [(-40, 470), (-26, 428), (-20, 400)]]
_rift = [Raster(poly_dist(_g[0], _g[1], chaikin(a, 2))[0], _g[2], _g[3], _g[4]) for a in RIFTS]


# colour provinces: fresh black lava (one flow with an open vent in front of the glacier, one round the blue lagoon, one at the tip), painted rhyolite hills
VENT = (96.0, 878.0); CONE = 14.0
CHAN = [([(100, 878), (112, 876.5), (126, 874), (142, 868), (158, 862), (176, 857), (194, 851), (210, 841)], 3.4), ([(126, 874), (134, 882), (146, 885), (160, 881)], 1.7), ([(90, 880), (80, 887), (68, 893), (58, 898)], 1.5), ([(158, 862), (166, 852), (176, 845)], 1.5)]
FLOWS = [([(50, 902), (76, 888), (96, 878), (126, 874), (158, 862), (190, 852), (214, 838), (230, 822)], 26), ([(-20, 508), (-10, 486), (6, 468), (34, 463), (60, 452), (72, 428), (64, 398), (38, 386), (8, 388), (-18, 406), (-26, 436), (-10, 468)], 20), ([(-44, 566), (-34, 536), (-20, 508)], 9), ([(6, 112), (-8, 150), (-24, 196), (-40, 240)], 9), ([(150, 560), (172, 585), (184, 612)], 12), ([(86, 873), (104, 869)], 23)]          # the last one is the foot of the cone
_fresh = [(Raster(poly_dist(_g[0], _g[1], chaikin(a, 2))[0], _g[2], _g[3], _g[4]), w) for a, w in FLOWS]
_chan = [(Raster(poly_dist(_g[0], _g[1], chaikin(a, 2))[0], _g[2], _g[3], _g[4]), w) for a, w in CHAN]
RHYO = [(120, 396, 40), (74, 292, 40), (106, 330, 32), (-52, 318, 34), (150, 500, 26), (-20, 262, 24)]


def fresh(x, y):
    """0..1 black lava, with the lobed edge of a real flow"""
    n = 12 * fbm(x / 30, y / 30, 4, 611) + 5 * fbm(x / 8, y / 8, 4, 612); return np.maximum.reduce([smooth(w + 3, w - 1.5, q(x, y) + n) for q, w in _fresh]) * smooth(80, 90, _gl(x, y)) * smooth(954, 936, y + .35 * np.abs(x + 40) + 5 * n / 12)


def rhyo(x, y):
    n = .42 * fbm(x / 26, y / 26, 5, 621) + .12 * fbm(x / 6, y / 6, 4, 622); return np.maximum.reduce([smooth(1.0, .74, np.hypot(x - a, y - b) / r + n) for a, b, r in RHYO]) * (1 - fresh(x, y))


def relief(x, y):
    """relief of the new provinces, worked out only where there is one"""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); near = np.minimum.reduce([q(x, y) - w for q, w in _fresh] + [np.hypot(x - a, y - b) - 1.7 * r for a, b, r in RHYO] + [np.hypot(x - VENT[0], y - VENT[1]) - 40]) < 22; out = np.zeros(x.shape)
    if near.any(): out[near] = _relief(x[near], y[near])
    return out


def _relief(x, y):
    """blocky surface of the young lava, furrowed rhyolite domes, the cone of the vent; nothing on roads, pads, banks"""
    n = np.hypot(x - VENT[0], y - VENT[1]); clr = smooth(3.5, 9, L.road(x, y)) * smooth(10, 20, _rv(x, y)) * smooth(9, 18, L.river(x, y)) * smooth(1, 7, _lag(x, y)) * smooth(-2, -9, _pool(x, y)[0]) * smooth(4, 12, edge_in(x, y)) * smooth(4, 12, edge_out(x, y))
    for p in PADS[:-1]: a = math.radians(p.get("rot", 0)); u, v = (x - p["c"][0]) * math.cos(a) + (y - p["c"][1]) * math.sin(a), -(x - p["c"][0]) * math.sin(a) + (y - p["c"][1]) * math.cos(a); clr = clr * smooth(1.08, 1.45, np.hypot(u / p["r"][0], v / p["r"][1]))
    clr = clr * smooth(1.0, 1.25, np.hypot(x - CHURCH[0], y - CHURCH[1]) / 20) * smooth(26, 46, np.hypot(x - CRATER[0], y - CRATER[1]) - 14); ch = np.min([q(x, y) - w for q, w in _chan], 0)
    f = fresh(x, y); a = f * (1.5 + 1.9 * np.clip(fbm(x / 9, y / 9, 4, 613, ridged=True) + .1, 0, 1.3) + .8 * fbm(x / 2.6, y / 2.6, 4, 614, ridged=True)) * (.12 + .88 * smooth(-.6, 3.4, ch)) * smooth(17, 30, n)
    h = rhyo(x, y); e = smooth(12, 50, np.minimum(edge_in(x, y), edge_out(x, y))); a = a + h * e * (7.5 * smooth(-.25, .55, fbm(x / 30, y / 30, 3, 623)) + 2.4 * fbm(x / 10, y / 10, 5, 624, ridged=True)) * smooth(6, 26, L.road(x, y))
    an = np.arctan2(y - VENT[1], x - VENT[0]); q = n * (1 + .10 * fbm(np.cos(an) * 1.7, np.sin(an) * 1.7, 4, 615)) + .7 * fbm(x / 3, y / 3, 4, 616); ring = np.where(q > 8, CONE * np.clip(1 - (q - 8) / 21, 0, 1)**1.35, CONE - 10 * smooth(8, 3, q)); da = np.arctan2(np.sin(an + .06), np.cos(an + .06)); ring = ring * (1 - .80 * np.exp(-(da / .34)**2) * smooth(0, 5, n))
    return a * clr + ring


def smax_(a, b, k):
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return lerp(b, a, h) + k * h * (1 - h)


def edge_out(x, y):
    return -x * math.cos(HALF) + y * math.sin(HALF)


def edge_in(x, y):
    return x * math.cos(HALF) + y * math.sin(HALF)


def cliff(x, y):
    return _cl(x, y)


def plateau(x, y):
    eo = edge_out(x, y)
    n1 = fbm(x / 110, y / 110, 6, 5)
    t = np.clip((eo + 16 * n1 * smooth(10, 70, eo)) / 226, 0, 1)
    z = 3.0 + (TOP - 3.0) * t**1.12 * (1.62 - .62 * t) + 3.2 * n1 * smooth(8, 60, eo)                # even slope under 20 degrees, so the low sun still grazes it
    lava = fbm(x / 11, y / 11, 5, 8, ridged=True)
    z = z + lavamask(x, y) * (2.3 * lava + .8 * fbm(x / 2.7, y / 2.7, 4, 12, ridged=True)) * smooth(4, 30, eo)
    return z * lerp(.42, 1, smooth(220, 480, y))


def lavamask(x, y):
    m = smooth(.02, .30, fbm(x / 75 + 3, y / 75, 4, 61))
    keep = np.exp(-((x - CHURCH[0])**2 + (y - CHURCH[1])**2) / 52**2) + np.exp(-((x - GEYSER[0])**2 + (y - GEYSER[1])**2) / 40**2)
    return np.clip(m - 1.4 * keep, 0, 1) * smooth(5, 25, cliff(x, y))


def river_line():
    return chaikin([(6, 882), (-16, 872), (-40, 856), (-60, 838), (-67, 812), (-58, 775), (-66, 738), (-84, 720), (-97, 714)], 3)          # from the springs at the foot of the young lava to the lip of the fall


_rd, _ra, _ = poly_dist(_g[0], _g[1], river_line())
RIV_L = float(np.linalg.norm(np.diff(river_line(), axis=0), axis=1).sum())
river_bed = lambda ra: 59.6 + .011 * (RIV_L - ra)                                      # falls evenly to the lip
_ral = Raster(_ra, _g[2], _g[3], _g[4])
_rv = Raster(_rd, _g[2], _g[3], _g[4])
_low = chaikin([(-104, 713), (-122, 716), (-143, 722), (-160, 738), (-172, 752)], 3)          # from the pool to the sea
_ld, _, _ = poly_dist(_g[0], _g[1], _low)
_lv = Raster(_ld, _g[2], _g[3], _g[4])


def raw(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    sd, al, _, _ = shore(x, y)
    c = cliff(x, y)
    ei, eo = edge_in(x, y), edge_out(x, y)
    r = np.hypot(x, y)
    n1, n2 = fbm(x / 60, y / 60, 6, 15), fbm(x / 9, y / 9, 5, 16)
    # low ground: beach, then grassy apron
    low = np.interp(sd, [0, 10, 26, 48, 80, 200], [0, .75, 1.9, 3.1, 3.7, 5.2]) + smooth(20, 60, sd) * (.55 * n1 + .10 * n2)
    low = low + smooth(640, 540, y) * smooth(5, 50, ei) * (3.0 + 5 * n1)
    talus = smooth(-26, -1, c) * (7.0 + 3.5 * n1) * smooth(0, 14, np.hypot(x - FALL[0] + 9, y - FALL[1]) - 7)
    low = low + talus * smooth(0, 20, sd)
    pool = np.hypot((x - (-110)) / 1.15, y - 714)
    low = np.where(sd > 0, lerp(np.minimum(low, .2) - 2.4 * smooth(13, 4, pool), low, smooth(11, 17, pool + 1.5 * n2)), low)
    low = np.where(sd > 0, lerp(np.minimum(low, .75), low, smooth(2.0, 7.0, _lv(x, y) + 1.2 * n2)), low)
    up = plateau(x, y)
    rv = _rv(x, y)
    bz = river_bed(_ral(x, y)); vf = smooth(40, 12, rv) * smooth(-2, 3, c)
    up = lerp(up, bz + 2.3 + .35 * (up - bz - 2.3), vf); up = lerp(up, bz + .5 * n2, smooth(12.5, 5.5, rv + 2.2 * n2) * smooth(-2, 3, c))      # a shallow valley, then the bed
    z = lerp(low, up, smooth(1.2, 5.5, c + .6 * n2))
    # glacier valley with the real flank ridges
    g, ga = _gl(x, y), _gal(x, y); g = np.where(g < 150, g + smooth(30, 60, g) * smooth(150, 112, g) * 6.5 * fbm(x / 30, y / 30, 3, 37), g)          # the valley walls are broken rock, not a smooth curve
    dem = np.clip(_dem(x, y) - 92, 0, None)
    ridge = 165 * (1 - np.exp(-dem * .30 / 165 * 1.5))
    ridge = ridge * smooth(70, 112, g) * smooth(-6, 60, sd)
    ridge = ridge * smooth(905, 1000, y + .35 * np.abs(x + 40)) * smooth(84, 175, eo + 22 * n1 * smooth(60, 110, eo))      # falls away to the coast road on the +X side
    gul = np.abs(fbm(np.arctan2(y - 1085, x + 40) * 4.6 + .55 * fbm(x / 46, y / 46, 3, 41), r / 170 + .4 * fbm(x / 60, y / 60, 2, 42), 2, 36)); ridge = ridge * (1 - .40 * np.clip(1 - gul / .42, 0, 1)**1.6 * smooth(8, 50, ridge)); ridge = ridge + smooth(4, 40, ridge) * (5 * fbm(x / 14, y / 14, 6, 33, ridged=True) + 1.6 * fbm(x / 3.5, y / 3.5, 4, 34, ridged=True))
    z = np.maximum(z, ridge)
    bed = np.interp(ga, [0, 30, 120, 330], [-2, 6, 34, 92])
    z = np.where(g < 92, lerp(bed, np.maximum(z, bed), smooth(62, 92, g)), z)
    mor = bed - np.maximum(g - 74, 0) * (.62 + .10 * n1) + smooth(74, 90, g) * (3.0 * fbm(x / 12, y / 12, 5, 39, ridged=True) + 1.0 * fbm(x / 3, y / 3, 4, 40)); z = np.where((g > 74) & (g < 260) & (sd > 0), lerp(z, np.maximum(z, mor), smooth(-6, 40, sd)), z)          # side moraine: the ice does not end on a wall
    spur = np.clip(.62 + .75 * fbm(x / 46, y / 46, 5, 35, ridged=True), .38, 1)                      # edge clearance follows spurs and gullies, not a plane
    lim = 4 + np.maximum(np.minimum(ei, eo), 0) / .45 * .88 * spur
    z = np.where(z > .45 * lim, lim * (1 - .55 * np.exp(-np.maximum(z / lim - .45, 0) / .55)), z)
    z = lerp(np.minimum(z, 10 + 3 * n1), z, smooth(2, 45, 1200 - r))
    # fjord with the harbour, at the +X rim corner
    f = _fj(x, y)
    z = np.where(f < 60, lerp(np.interp(f, [-40, -12, 0, 8, 60], [-14, -7, -.3, 1.8, 5]), z, smooth(12, 60, f)), z)
    # scoria crater with a lake, glacial knobs of bare rock breaking through the plateau, a rift
    q = np.hypot(x - CRATER[0], y - CRATER[1]); an = np.arctan2(y - CRATER[1], x - CRATER[0]); rr = 31 * (1 + .07 * fbm(np.cos(an) * 1.6, np.sin(an) * 1.6, 4, 71))
    ring = 11 * np.exp(-((q - rr) / 13)**2) * (1 + .25 * np.cos(an - 1)) + .8 * fbm(x / 5, y / 5, 4, 72) * smooth(80, 30, q); w = np.exp(-(np.maximum(q - rr, 0) / 24)**2)
    z = np.where(q < rr, lerp(CRATER[2] - 9, CRATER[2] + ring, smooth(.52, 1.0, q / rr)), lerp(z, CRATER[2], w) + ring * (q < 90))
    kn = smooth(.18, .50, fbm(x / 52 + 9, y / 52, 5, 73)) * smooth(6, 30, c) * smooth(10, 40, eo) * (r < 1150) * (ridge < 3) * (1 - lavamask(x, y)); kn = kn * (1 - np.exp(-((x - CHURCH[0])**2 + (y - CHURCH[1])**2) / 40**2)) * (1 - np.exp(-((x - GEYSER[0])**2 + (y - GEYSER[1])**2) / 34**2)) * smooth(14, 34, rv)
    z = z + kn * (4.6 * np.clip(fbm(x / 17, y / 17, 5, 74, ridged=True) + .25, 0, 1.4) + 1.3 * fbm(x / 4, y / 4, 4, 75, ridged=True))
    ft = np.minimum.reduce([poly(x, y) for poly in _rift]); fw = 2.6 + 1.5 * fbm(x / 9, y / 9, 3, 76); z = z - (9.5 + 2 * n1) * smooth(fw + 1.6, fw - .4, ft) * smooth(8, 16, c) + 1.8 * np.exp(-((ft - fw - 3) / 4)**2) * smooth(8, 16, c)
    # sea bed
    dd = -sd
    sb = -np.interp(dd, [0, 10, 30, 60, 110, 300], [0, 1.0, 3.2, 8, 15, 22]) + smooth(15, 50, dd) * 1.6 * n1
    return np.where(sd > 0, z, np.minimum(sb, -.02 * dd))


# ------------------------------------------------------------------ canyon, ponds, pads, tracks, streams (see fill.py for what stands there)
import a3land
LAGOON = chaikin([(-8, 418), (6, 402), (28, 398), (52, 406), (64, 422), (56, 440), (36, 446), (20, 458), (0, 452), (-12, 438)], 3, True)
PONDS = {"bog_a": ((-150, 470), (21, 12), 35), "bog_b": ((-104, 352), (13, 8), 70), "bog_c": ((104, 640), (13, 7), 20), "bog_d": ((150, 850), (16, 9), -30), "bog_e": ((34, 700), (9, 5), 10), "bog_f": ((-62, 268), (8, 12), 0), "bog_g": ((226, 640), (7, 12), 15)}
CANYON = [(-66, 652, 57.6), (-42, 632, 56.6), (-8, 606, 54.6), (26, 592, 52.4), (47, 584, 51.4), (50, 583, 44.6), (59, 579.5, 43.8), (62, 578, 25.5), (84, 566, 23.0), (104, 562, 20.5), (122, 545, 17.0), (138, 530, 13.0), (152, 517, 9.0), (166, 498, 5.5), (190, 482, 2.0), (212, 474, .6)]
RIVERS = [dict(p=CANYON, w=3.6, v=11), dict(p=[(-101, 498, 50), (-109, 496, 49.5), (-118, 494, 7), (-132, 484, 5.2), (-146, 473, 4.6)], w=1.6, v=9)]
ROADS = [dict(n="ring", p=[(18, 92), (36, 130), (62, 176), (78, 260), (112, 360), (146, 455), (178, 540), (202, 610), (224, 690), (250, 770), (277, 850), (297, 912), (296, 950), (276, 968)], w=3.6, sm=36),
         dict(n="low", p=[(36, 130), (4, 172), (-34, 236), (-74, 318), (-112, 396), (-146, 440), (-176, 480), (-190, 540), (-192, 596), (-186, 640)], w=2.7, sm=24),
         dict(n="plant", p=[(146, 455), (112, 462), (84, 452), (76, 436), (70, 412)], w=2.6, sm=20),
         dict(n="church", p=[(250, 770), (214, 776), (170, 772), (128, 776), (92, 782), (62, 800), (52, 806), (18, 794), (0, 786), (-8, 792)], w=2.5, sm=20),
         dict(n="rift", p=[(112, 360), (76, 372), (40, 376), (6, 380), (-6, 402), (-22, 470), (-36, 520), (-44, 566), (-40, 606)], w=2.3, sm=16),
         dict(n="east", p=[(276, 968), (252, 990), (246, 1030), (254, 1078), (268, 1118)], w=2.6, sm=24, min=2.6), dict(n="east2", p=[(297, 948), (326, 958), (350, 985), (366, 1030), (392, 1090)], w=2.6, sm=24, min=2.6),
         dict(n="farm", p=[(178, 540), (150, 560), (122, 596), (106, 610)], w=1.8, sm=14), dict(n="west", p=[(-188, 1060), (-187, 1100), (-186, 1140), (-187, 1172)], w=1.8, sm=14)]
PADS = [dict(c=(196, 762), r=(33, 33), bl=14, keep=.55, round=1), dict(c=(104, 806), r=(24, 13), rot=12, bl=10, keep=.7), dict(c=(56, 338), r=(24, 19), rot=20, bl=14, keep=.25), dict(c=(84, 470), r=(24, 13), rot=15, bl=12, keep=.2),
        dict(c=(-113, 778), r=(8, 8), bl=8, keep=.4, round=1), dict(c=(94, 618), r=(17, 11), bl=9, keep=.6), dict(c=(-178, 648), r=(15, 9), rot=70, bl=8, keep=.3), dict(c=(-120, 432), r=(13, 9), rot=60, bl=9, keep=.4), dict(c=(112, 398), r=(14, 11), bl=8, keep=.6, round=1),
        dict(c=(-4, 800), r=(8, 6), bl=6, keep=.4), dict(c=(230, 1024), r=(10, 36), bl=11, z=3.0), dict(c=(330, 938), r=(18, 9), rot=30, bl=8, keep=.4), dict(c=(-20, 640), r=(9, 7), bl=8, keep=.4), dict(c=(36, 420), r=(56, 40), bl=26, round=1, keep=.12)]
_lag = Raster(np.where(inside(_g[0], _g[1], LAGOON), -1, 1) * poly_dist(_g[0], _g[1], LAGOON, True)[0], _g[2], _g[3], _g[4])
L = a3land.Land("countries/is/cache/land", raw, PADS, RIVERS, ROADS, drain=dict(a0=500, a1=900, deep=.8, cap=5, bed=.45), ver=4)


def _pool(x, y):
    """metres inside the nearest pond (+) and its water level"""
    m = np.full(np.shape(x), -1e3); w = np.zeros(np.shape(x))
    for k, ((cx, cy), (a, b), rot) in PONDS.items():
        if k not in PZ: h = L(*(q := (np.array([cx, cx + a, cx - a, cx, cx]), np.array([cy, cy, cy, cy + b, cy - b]))), raw(*q)); PZ[k] = float(np.min(h)) - .25
        an = math.radians(rot); u, v = (x - cx) * math.cos(an) + (y - cy) * math.sin(an), -(x - cx) * math.sin(an) + (y - cy) * math.cos(an)
        d = (1 - np.hypot(u / a, v / b) * (1 + .30 * fbm(x / 9, y / 9, 4, 81))) * min(a, b); w = np.where(d > m, PZ[k], w); m = np.maximum(m, d)
    return m, w
PZ = {}


def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); z = raw(x, y); sd = shore(x, y)[0]; n = fbm(x / 7, y / 7, 5, 82); c = cliff(x, y)
    can = smooth(560, 540, y) + smooth(30, 62, x); z1 = L(x, y, z, 2.8 * n * np.clip(can, 0, 1)); keep = (sd > 2) & (_rv(x, y) > 14) & (_fj(x, y) > 6) & (_lv(x, y) > 9) & (np.hypot((x + 110) / 1.15, y - 714) > 20) & ((np.abs(c) > 4) | (L.river(x, y) < 14))
    rb, rd = L.f["rz"](x, y), L.river(x, y); up = z1 - rb + 1.1 * fbm(x / 6, y / 6, 4, 83); t = 3.4; q = up / t; led = rb + t * (np.floor(q) + smooth(.62, 1.0, q - np.floor(q)))          # the canyon is cut through a pile of lava beds: ledges
    z1 = lerp(z1, np.where(up > 1.5, led, z1), smooth(22, 14, rd) * smooth(20, 40, x) * smooth(2, 6, L.road(x, y)) * smooth(210, 190, x))
    z = np.where(keep, z1, z); m, w = _pool(x, y); z = np.where(m > -5, lerp(np.minimum(z, w + .22 - .9 * smooth(0, 4, m)), z, smooth(0, -5, m)), z)
    g = _lag(x, y); z = z + relief(x, y); z = np.where(g < 6, lerp(LZ() - np.interp(-g, [0, 3, 12], [0, .7, 1.5]), z, smooth(0, 6, g)), z); b_ = LZ() + .55 * smooth(-.4, 2.6, g); return np.where((g > -.4) & (g < 24), lerp(np.maximum(z, b_), z, smooth(9, 24, g)), z)          # a bank all round, the water never stands above the land


def LZ():
    if "lag" not in PZ: q = (np.array([26.]), np.array([424.])); PZ["lag"] = float(L(*q, raw(*q))[0]) - .1
    return PZ["lag"]


def glacier_top(x, y):
    """Ice surface (without crevasses), and signed distance to the ice margin (+ inside)."""
    g, ga = _gl(x, y), _gal(x, y)
    w = np.interp(ga, [0, 14, 40, 120, 330], [30, 52, 66, 72, 80]) + 5 * fbm(x / 30, y / 30, 4, 77)
    m = w - g
    mid = np.interp(ga, [0, 6, 25, 90, 200, 330], [9, 17, 26, 51, 84, 101])
    z = mid * (1 - .16 * np.clip(g / w, 0, 1.2)**2.4) - 9 * smooth(10, 0, m)
    front = (x - GL[0][0]) * .72 + (y - GL[0][1]) * .69 + 5 * fbm(x / 12, y / 12, 4, 78)
    m = np.minimum(m, front + 9)
    return z, m, g, ga
