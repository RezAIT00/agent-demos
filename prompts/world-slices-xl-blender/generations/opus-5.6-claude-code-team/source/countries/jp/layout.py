"""Japan: where everything is. Pure numpy, shared by terrain, scatter, camera."""
import os, sys, math, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [ROOT + "/shared"]
from a2np import *

FUJI, FH = (0., 1030.), 285.
RAIL_Z = 11.6                                                       # top of slab track
TRACK = spline([(30, 262), (14, 340), (-4, 440), (-20, 540), (-31, 640), (-38, 720), (-42, 800), (-44, 860)], 600)
PAGODA = (34., 704.); PAG_Z = 15.0
LAKE = (196., 652., 40., 33.); LAKE_Z = -.6                         # cx, cy, rx, ry
OUTLET = spline([(222, 650), (238, 647.5), (252, 643.5), (272, 637)], 40); OUT_W = 4.6      # stream from the lake over the exit rim
LANE = spline([(-60, 590), (-22, 596), (0, 602), (28, 611.5), (62, 621), (104, 632), (134, 636), (152, 640)], 260)
PADDY_BOX = (-262., 470., -46., 742.)
_F = None
def fuji(x, y):
    global _F
    if _F is None: _F = dict(np.load(H + "/assets/fuji_polar.npz"))
    dx, dy = x - FUJI[0], y - FUJI[1]; e = np.where(dy < 0, 1.17, 1.0); r = np.hypot(dx, dy * e); a = np.arctan2(dx, dy) % (2 * np.pi)
    ed = np.maximum(edge(x, y), 0); wob = 1 + .05 * fbm(np.cos(a) * 1.7 + 5, np.sin(a) * 1.7, 3, 7); rw = r * wob
    R1, r0 = 372., 26.; s = np.clip((rw - r0) / (R1 - r0), 0, 1); p = 1.5 + (FH - 1.5) * (1 - s) ** 1.42 * (1 - .06 * np.sin(s * np.pi))
    q0 = rw / r0 + .13 * fbm(np.cos(a) * 3.1 + 2, np.sin(a) * 3.1 + rw / 14., 4, 61); p = p + (5.5 * fbm(np.cos(a) * 1.9 + 8, np.sin(a) * 1.9, 4, 63) + 1.6 * fbm(np.cos(a) * 9, np.sin(a) * 9 + 4, 3, 65)) * np.exp(-((rw - r0 - 1) / 9.) ** 2)      # uneven rim
    st_ = (1.05 - q0) / .52; p = np.where(rw < r0 * 1.25, p - 34 * (ss(0, 1, st_) * .82 + .06 * np.floor(np.clip(st_, 0, 1) * 5) * .6) - 3.5 * ss(.55, .1, q0) + 2.2 * fbm(x / 4., y / 4., 4, 67) * ss(1.1, .8, q0), p)      # walls in steps, scree, flat floor
    # real relief: residual of the DEM against its radial mean
    rr = np.clip(rw * 17., 0, 8100) / _F["r"][1]; aa = a / (2 * np.pi) * _F["h"].shape[1]; i, j = rr.astype(int), aa.astype(int) % _F["h"].shape[1]; fi, fj = rr - i, aa - np.floor(aa); j1 = (j + 1) % _F["h"].shape[1]; h = _F["h"]
    v = (h[i, j] * (1 - fj) + h[i, j1] * fj) * (1 - fi) + (h[i + 1, j] * (1 - fj) + h[i + 1, j1] * fj) * fi; m = np.interp(rw * 17., _F["r"], _F["mean"])
    p = p + (v - m) * .085 * ss(0, 60, ed) * (1 - ss(290, 372, rw))
    # erosion gullies fanning out from the top, deeper mid-slope
    g = 0; 
    for k, (n, am) in enumerate(((23, 4.2), (61, 2.2), (137, 1.0))):
        w = a * n / (2 * np.pi) * 1. ; w = w + 1.5 * fbm(np.cos(a) * 5 + k * 9 + rw / 130., np.sin(a) * 5 + rw / 70., 4, 31 + k); q = np.abs((w % 1) - .5) * 2; g = g - am * (1 - q) ** 2.2 * (.35 + 1.3 * ss(-.3, .4, fbm(np.cos(a) * 9 + 3 * k, np.sin(a) * 9 + rw / 60., 3, 47 + k)))
    p = p + g * ss(34, 130, rw) * (1 - ss(250, 372, rw)) + 1.6 * fbm(x / 14, y / 14, 5, 77) * ss(20, 60, rw)
    return p, rw, a

# ---- paddies: jittered lattice of quads, terraced towards Fuji
def paddies():
    rng = np.random.default_rng(11); ang = math.radians(-9); c, s = math.cos(ang), math.sin(ang); o = np.array([-150., 606.])
    U = np.array([-128, -98, -69, -36, -4, 30, 62, 92, 124.]); V = np.array([-152, -128, -106, -80, -57, -36, -10, 14, 36, 60, 82, 106, 130.])
    P = np.array([[o + np.array([[c, -s], [s, c]]) @ (np.array([u, v]) + rng.normal(0, 2.1, 2) * [1, .8]) for v in V] for u in U]); cells = []
    for i in range(len(U) - 1):
        for j in range(len(V) - 1):
            q = np.array([P[i, j], P[i + 1, j], P[i + 1, j + 1], P[i, j + 1]]); m = q.mean(0)
            if edge(q[:, 0], q[:, 1]).min() < 9: continue
            if polydist(q[:, 0], q[:, 1], TRACK)[0].min() < 13: continue
            if np.hypot(m[0] - FUJI[0], (m[1] - FUJI[1]) * 1.17) < 372: continue
            lvl = 1.35 + .0042 * (m[1] - 470) + rng.normal(0, .05); cells.append(dict(q=q, z=lvl, i=i, j=j, rice=rng.random(), id=len(cells)))
    return cells
CELLS = paddies()
def inquad(x, y, q, shrink=0.):
    """signed distance-ish: min distance to the 4 edges, positive inside (ccw quad)"""
    d = np.full(np.shape(x), 1e9)
    for k in range(4):
        a, b = q[k], q[(k + 1) % 4]; e = b - a; n = np.array([-e[1], e[0]]) / np.linalg.norm(e); d = np.minimum(d, (x - a[0]) * n[0] + (y - a[1]) * n[1])
    return d
def inquad_soft(x, y, q):
    """like inquad, with rounded corners and hand-made, wavy banks"""
    D = []
    for k in range(4): a, b = q[k], q[(k + 1) % 4]; e = b - a; n = np.array([-e[1], e[0]]) / np.linalg.norm(e); D.append((x - a[0]) * n[0] + (y - a[1]) * n[1] + .30 * math.sin(k * 5.1 + a[0]) - .12)
    D = np.stack(D); lo = D.min(0); return np.minimum(lo - 1.5 * np.log(np.exp(-(D - lo) / 1.5).sum(0)) + 1.15 * fbm(x / 10.5, y / 10.5, 3, 401) + .55 * fbm(x / 3.1, y / 3.1, 3, 403), inquad(x, y, q) - .52 - .22 * fbm(x / 1.9, y / 1.9, 2, 405))      # never without a bank on the line between two fields
def paddy_field(x, y):
    """(bed height, mask 0..1, distance into cell)"""
    z = np.full(np.shape(x), np.nan); D = np.full(np.shape(x), -1e3)
    for c in CELLS:
        q = c["q"]; lo, hi = q.min(0) - 7, q.max(0) + 7; m = (x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1])
        if not m.any(): continue
        d = inquad_soft(x[m], y[m], q); w = np.zeros(x.shape, bool); w[m] = d > D[m]; k = d > D[m]; D[w] = d[k]; z[w] = c["z"]
    return z, D

def ground(x, y):
    """broad natural ground without paddies"""
    ed = edge(x, y); n = fbm(x / 70, y / 70, 5, 3); z = 1.6 + .0045 * (y - 470) + 1.3 * n
    fz, rw, _ = fuji(x, y); k = 3.; hh = np.clip(.5 + .5 * (fz - z) / k, 0, 1); z = lerp(z, fz, hh) + k * hh * (1 - hh)
    # pagoda hill
    d = np.hypot((x - PAGODA[0] - 6) / 1.12, y - PAGODA[1] - 14) + 9 * fbm(x / 34, y / 34, 4, 15); hill = 17.5 * ss(74, 17, d) + 1.2 * fbm(x / 11, y / 11, 4, 19) * ss(80, 40, d); z = np.maximum(z, z * .35 + hill)
    dp = np.hypot(x - PAGODA[0], y - PAGODA[1]); z = np.where(dp < 60, np.minimum(z, PAG_Z + .055 * np.maximum(dp - 13, 0) ** 1.2), z); z = lerp(z, PAG_Z, ss(16.5, 12.5, dp))
    # inner tea hills and cedar tip
    t = ss(420, 300, y) * ss(8, 60, ed); z = z + t * (13 + 11 * fbm(x / 62, y / 62, 4, 23)); z = z + 10 * ss(330, 150, y) * ss(6, 40, ed)
    # tunnel hill at the inner end of the line
    d = np.hypot((x - 26) / 1.1, (y - 268) / .9); z = np.maximum(z, 33 * ss(78, 10, d) * ss(3, 40, ed) + 2)
    # east wooded ridge between lake and Fuji
    d = np.hypot((x - 168) / 1.7, (y - 772) / .8) + 10 * fbm(x / 40, y / 40, 4, 29); z = np.maximum(z, 24 * ss(80, 15, d) * ss(4, 34, ed) + 2)
    return z
def lake_d(x, y):
    cx, cy, rx, ry = LAKE; a = np.arctan2((y - cy) / ry, (x - cx) / rx); return (np.hypot((x - cx) / rx, (y - cy) / ry) - 1 - .13 * fbm(np.cos(a) * 1.4 + 3, np.sin(a) * 1.4, 3, 41)) * min(rx, ry)
# ==== fill: places, pads, roads, local line (brief fill.md) ====
GA = math.atan2(835 - 752, -238 + 278)                                   # axis of the hot-spring town, runs uphill
PADS = [("castle", 168, 776, 33, 27, 0., 21.5, 12), ("temple", 110, 748, 25, 21, .06, 11., 9), ("school", 102, 393, 41, 31, 0., 8., 12), ("farm", -96, 372, 36, 30, .12, 6., 16), ("onsen", -258, 793, 50, 21, GA, 4.6, 9), ("fifth", 92, 892, 24, 13, .3, None, 10), ("ropelow", -216, 826, 10, 9, .8, None, 8), ("ropetop", -96, 950, 9, 8, .8, None, 7),
        ("solar", -386, 1046, 34, 40, .35, None, 20), ("lodge", 262, 1010, 17, 14, 0., None, 9), ("yard", 162, 452, 20, 9, 0., 2.3, 4), ("range", -88.9, 279.3, 13, 38, HALF, 5., 10)]
ROADS = [dict(n="south", hw=3.4, p=[(-164, 404), (-120, 408), (-60, 411), (-8, 420), (40, 437), (84, 448), (130, 449), (185, 452)]), dict(n="farm", hw=2.4, p=[(-52, 411), (-52, 388), (-54, 352), (-72, 332), (-108, 330), (-128, 316)]), dict(n="tip", hw=2.6, p=[(-8, 420), (-22, 385), (-34, 340), (-54, 290), (-50, 240), (-42, 205), (-47, 172), (-44, 140)]),
         dict(n="school", hw=2.4, p=[(80, 480), (80, 448), (79, 432), (74, 424)]), dict(n="ring", hw=3.0, p=[(-299, 726), (-282, 742), (-248, 747), (-215, 751), (-150, 757), (-90, 758), (-56, 752), (-18, 764), (24, 774), (62, 776), (84, 766), (92, 726), (118, 722), (150, 736), (206, 722), (246, 712), (289, 702)]),
         dict(n="fuji", hw=2.6, p=[(24, 774), (74, 790), (84, 797), (70, 803), (-16, 806), (-26, 813), (-14, 820), (70, 822), (80, 829), (68, 835), (-10, 838), (-18, 845), (-6, 851), (62, 852), (72, 859), (58, 865), (22, 868), (16, 875), (30, 880), (92, 884)])]
for R_ in ROADS: R_["p"] = resample(R_["p"]); R_["a"] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R_["p"], axis=0), axis=1))]
LOCAL = resample([(-173, 420), (-120, 421), (-60, 425), (-10, 436), (40, 453), (90, 465), (140, 467), (193, 470)]); LOCAL_A = np.r_[0, np.cumsum(np.linalg.norm(np.diff(LOCAL, axis=0), axis=1))]
LOCAL_Z = 2.9 + 5.6 * ss(8, 78, LOCAL[:, 0])                            # rail level: on the ground in the fields, a viaduct in town
INARI = resample([(118, 772), (129, 788), (117, 806), (131, 824), (119, 845), (133, 866), (125, 884)], 1.)
LAKE2 = (0., 146., 33., 41.); LAKE2_Z = 7.4                            # mountain lake with the fishing village
GINZAN = np.array([(-278 - 4, 752 - 8), (-238 + 3, 835 + 6)], float)     # stream through the hot-spring town
ROPE = np.array([(-216, 826), (-96, 950)], float)
def tea_zone(x, y):
    """bright rows round the foot of Fuji, left of the line and right of the castle"""
    f = np.hypot(x - FUJI[0], (y - FUJI[1]) * np.where(y < FUJI[1], 1.17, 1.)); left = (x < -52) & (x > -318) & (y < 905); right = (x > 196) & (x < 330) & (y > 745) & (y < 905); return (f > 268 + 16 * fbm(x / 50, y / 50, 3, 301)) & (f < 400) & (left | right) & (edge(x, y) > 9) & (height_pre_road(x, y) > 2.4) & (fbm(x / 70, y / 70, 3, 303) > -.34)
def lake2_d(x, y):
    cx, cy, rx, ry = LAKE2; a = np.arctan2((y - cy) / ry, (x - cx) / rx); return (np.hypot((x - cx) / rx, (y - cy) / ry) - 1 - .16 * fbm(np.cos(a) * 1.4 + 7, np.sin(a) * 1.4, 3, 311)) * min(rx, ry)
def zone_d(x, y):
    """distance to the nearest reserved place, road or rail (negative inside): nothing wild grows there"""
    d = np.full(np.shape(x), 1e3)
    for n, cx, cy, hx, hy, a, z, bl in PADS: d = np.minimum(d, rect_d(x, y, cx, cy, hx, hy, a))
    for R in ROADS: d = np.minimum(d, polynear(x, y, R["p"][::2], 30.)[0] - R["hw"] - .8)
    d = np.minimum(d, polynear(x, y, LOCAL[::4], 30.)[0] - 4.5); d = np.minimum(d, polynear(x, y, INARI[::4], 30.)[0] - 3.); d = np.minimum(d, lake2_d(x, y) - 1.5); d = np.minimum(d, rect_d(x, y, -92, 372, 46, 42, .12)); d = np.minimum(d, polynear(x, y, ROPE, 30.)[0] - 5.); return np.minimum(d, rect_d(x, y, 95, 468, 100, 26))
def strip(x, y):
    """the slope between the tip road and the western face: terraced plots instead of forest"""
    return (x < -24) & (y > 140) & (y < 334) & (edge(x, y) < 62) & (wide(x, y) < 10.) & (lake2_d(x, y) > 9)
def _pads(z, x, y):
    for n, cx, cy, hx, hy, a, zp, bl in PADS:
        d = rect_d(x, y, cx, cy, hx, hy, a); m = d < bl
        if m.any():
            if zp is None: zp = _padz(n, cx, cy)
            z = np.where(m, lerp(z, zp, ss(bl, 0, d)), z)
    d = lake2_d(x, y); m = (d < 34) & (y < 260)
    if m.any(): z = np.where(m, lerp(z, np.minimum(z, LAKE2_Z + .7 + .20 * np.maximum(d, 0)), ss(34, 14, d)), z); z = np.where(m, lerp(z, LAKE2_Z - .1 - 3.2 * ss(0, 14, -d), ss(1.6, -1., d)), z)
    d = polynear(x, y, GINZAN, 8.)[0]; return np.where(d < 5.5, lerp(z, np.minimum(z, 2.9), ss(5.2, 4.0, d)), z)
_PZ = {}
def _padz(n, cx, cy):
    if n not in _PZ: _PZ[n] = float(fuji(np.array([cx], float), np.array([cy], float))[0][0])
    return _PZ[n]
def _road(z, x, y, R):
    d, s = polynear(x, y, R["p"], R["hw"] + 6.); m = d < 900
    if m.any(): z = z.copy(); z[m] = lerp(z[m], np.interp(s[m], R["a"], R["z"]), ss(R["hw"] + 5.5, R["hw"] + .7, d[m]))
    return z
def grade():
    """road profiles: the ground under the line, smoothed over 30 m; computed once"""
    if "z" in ROADS[0]: return
    for R in ROADS: n = 24 if R["n"] in ("ring", "fuji", "tip") else 12; k = np.exp(-np.linspace(-2.2, 2.2, 2 * n + 1) ** 2); k /= k.sum(); h = height_pre_road(R["p"][:, 0], R["p"][:, 1]); R["z"] = np.convolve(np.pad(h, n, mode="edge"), k, "valid") + .05
def road_d(x, y): return np.min([polynear(x, y, R["p"], 40.)[0] - R["hw"] for R in ROADS], 0)
def height_pre_road(x, y): return height(x, y, roads=False)
def height(x, y, detail=False, roads=True):
    x, y = np.asarray(x, float), np.asarray(y, float); z = ground(x, y); ed = edge(x, y)
    # flat town shelf
    town = ss(-34, -14, x) * ss(214, 180, x) * ss(446, 470, y) * ss(652, 634, y); z = lerp(z, 2.2 + .1 * fbm(x / 30, y / 30, 3, 5), town)
    d = polynear(x, y, TRACK[::2], 26.)[0].reshape(x.shape); under = ss(24, 9, d) * ss(11, 7, z); z = lerp(z, 2.0 + .25 * fbm(x / 9, y / 9, 3, 6), under)
    ld = lake_d(x, y); z = lerp(z, LAKE_Z - .1 - 3.4 * ss(0, 16, -ld), ss(1.5, -1., ld)); z = lerp(z, np.minimum(z, .5 + .16 * np.maximum(ld, 0)), ss(22, 3, ld) * ss(16, 9, z))
    od = polynear(x, y, OUTLET, 24.)[0].reshape(x.shape) + .9 * fbm(x / 6, y / 6, 3, 43); z = lerp(z, np.minimum(z, LAKE_Z + .55 + .22 * np.maximum(od - OUT_W, 0)), ss(16, 7, od) * (x > 205)); z = lerp(z, np.minimum(z, LAKE_Z - 1.5), ss(OUT_W + .7, OUT_W - 1.6, od) * (x > 215))
    pz, D = paddy_field(x, y); ok = ~np.isnan(pz) & (D > -2.8)
    bund = np.where(D > .55, pz - .13, np.where(D > -.9, pz + .30, pz + .30)); w = ss(-2.8, -1.2, D) * ok
    if detail: bund = np.where(np.isnan(pz), 0, pz) + .30 - .43 * ss(.25, .75, D + .10 * fbm(x / .8, y / .8, 3, 55)) + .05 * fbm(x / .5, y / .5, 4, 57) * ss(1.2, .1, D)
    z = np.where(ok, lerp(z, bund, w), z)
    shp = z.shape; z, xf, yf = np.atleast_1d(z).ravel(), np.atleast_1d(x).ravel(), np.atleast_1d(y).ravel(); z = _pads(z, xf, yf)
    if roads:
        grade()
        for R in ROADS: z = _road(z, xf, yf, R)
        d, sa = polynear(xf, yf, LOCAL, 10.); lz = np.interp(sa, LOCAL_A, LOCAL_Z); z = np.where(lz < 5.2, lerp(z, lz - .55, ss(8.5, 3.6, d)), z)       # embankment of the local line
    z = z.reshape(shp)
    # keep the radial edges near datum so the closed disc looks whole
    lim = 6.5 + 2.5 * fbm(x / 25, y / 25, 3, 61) + np.maximum(ed, 0) * .9; z = np.minimum(z, lim)
    return z
_W = {}
def wide(x, y, what="h"):
    """bilinear lookup in a 2 m grid of the whole wedge. h height, z distance to places and roads, r distance to roads, t tea fields"""
    if not _W: X, Y = np.meshgrid(np.arange(-500, 501, 2.), np.arange(50, 1211, 2.), indexing="ij"); _W.update(cached("wide", __file__, lambda: dict(h=height(X, Y), z=zone_d(X, Y), r=road_d(X, Y), t=tea_zone(X, Y).astype(np.float32)), H + "/assets"))
    a = _W[what]; x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); u, v = np.clip((x + 500) / 2, 0, 499.99), np.clip((y - 50) / 2, 0, 579.99); i, j = u.astype(int), v.astype(int); fx, fy = u - i, v - j; return (a[i, j] * (1 - fy) + a[i, j + 1] * fy) * (1 - fx) + (a[i + 1, j] * (1 - fy) + a[i + 1, j + 1] * fy) * fx
CAMP = np.array([(-320.9, 624.7, 45), (-276, 641, 38), (-219, 643, 21), (-160, 622, 6.8), (-117, 603, 4.3), (-78, 594, 4.5), (-44, 593, 5.25), (-8, 600, 9.6), (28, 612, 14.5), (62, 624, 19.), (104, 640, 16.5), (160, 651, 8.2), (219, 648, 3.6), (266, 640, 2.2), (320.9, 624.7, -32)]); CAMD = spline(CAMP, 300)
def dcam(x, y):
    """(horizontal distance to the camera path, camera height there)"""
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel(); d = np.hypot(x[:, None] - CAMD[None, :, 0], y[:, None] - CAMD[None, :, 1]); k = d.argmin(1); return d[np.arange(len(x)), k], CAMD[k, 2]
STREETS = [LANE[60:]] + [np.array([(a, y + .02 * (a - 90)) for a in np.linspace(x0, 184, 80)]) for y, x0 in ((578, 0), (548, 0), (518, -4), (488, -6))] + [np.array([(80 + .03 * (b - 540), b) for b in np.linspace(480, 612, 60)])]
def steps_x(y): return 33. + .02 * (y - 690)                          # stone stairs from the lane up to the pagoda
_G = {}
def fast(x, y, what="h"):
    """bilinear lookup in a 1 m grid around the town, lake and pagoda: x -80..280, y 440..760. what: h height, t track distance, l lake distance, k distance to the lane"""
    if not _G:
        X, Y = np.meshgrid(np.arange(-80, 281.), np.arange(440, 761.), indexing="ij"); _G.update(cached("fast", __file__, lambda: dict(h=height(X, Y), t=polydist(X, Y, TRACK[::4])[0], l=lake_d(X, Y), k=polydist(X, Y, LANE[::3])[0]), H + "/assets"))
    a = _G[what]; x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); u, v = np.clip(x + 80, 0, 359.999), np.clip(y - 440, 0, 319.999); i, j = u.astype(int), v.astype(int); fx, fy = u - i, v - j
    return (a[i, j] * (1 - fy) + a[i, j + 1] * fy) * (1 - fx) + (a[i + 1, j] * (1 - fy) + a[i + 1, j + 1] * fy) * fx
SPRING = (694., -21.5, 17., 7.6)                                      # hot-spring pocket in the entry face: r, z, half width, half height
def spring_hole(r, z):
    cr, cz, a, b = SPRING; u, v = (r - cr) / a, (z - cz) / b; return np.hypot(u, v * np.where(v < 0, 1.25, 1.)) < 1 + .16 * fbm(r / 4.3, z / 4.3, 4, 71)
if __name__ == "__main__" and sys.argv[1:2] == ["cache"]: [dict(wide=wide, fast=fast)[n](0., 600.) for n in sys.argv[2:]]
elif __name__ == "__main__":
    import cv2
    X, Y = np.meshgrid(np.arange(-500, 500, 2.), np.arange(1200, 0, -2.)); z = height(X, Y); ok = (edge(X, Y) > 0) & (np.hypot(X, Y) < 1200) & (np.hypot(X, Y) > 60)
    gx, gy = np.gradient(z, 2.); sh = np.clip(.6 + .5 * (-gy * .9 + gx * .3) / np.sqrt(1 + gx * gx + gy * gy), 0, 1); im = np.stack([sh * 255] * 3, -1).astype(np.uint8)
    pz, D = paddy_field(X, Y); im[(D > .6)] = (200, 150, 90); im[lake_d(X, Y) < 0] = (200, 120, 40); im[~ok] = 30
    for L, c in ((TRACK, (0, 0, 255)), (LANE, (0, 255, 255))):
        for p in L: cv2.circle(im, (int((p[0] + 500) / 2), int((1200 - p[1]) / 2)), 1, c, -1)
    P2 = lambda p: (int((p[0] + 500) / 2), int((1200 - p[1]) / 2)); im[tea_zone(X, Y) & (zone_d(X, Y) > 1)] = (60, 200, 120); im[lake2_d(X, Y) < 0] = (200, 120, 40)
    for R in ROADS: cv2.polylines(im, [np.array([P2(p) for p in R["p"]])], False, (0, 200, 255), 2)
    for Q, c in ((LOCAL, (255, 0, 255)), (INARI, (0, 60, 255)), (GINZAN, (255, 160, 0)), (ROPE, (255, 255, 0))): cv2.polylines(im, [np.array([P2(p) for p in Q])], False, c, 2)
    for n, cx, cy, hx, hy, an, z_, bl in PADS: c_, s_ = math.cos(an), math.sin(an); cv2.polylines(im, [np.array([P2((cx + u * hx * c_ - v * hy * s_, cy + u * hx * s_ + v * hy * c_)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])], True, (255, 255, 255), 1); cv2.putText(im, n, P2((cx - 20, cy)), 0, .38, (255, 255, 255), 1)
    for n, cx, cy, hx, hy, an, z_, bl in PADS: c_, s_ = math.cos(an), math.sin(an); e_ = min(edge(np.array([cx + u * hx * c_ - v * hy * s_]), np.array([cy + u * hx * s_ + v * hy * c_]))[0] for u in (-1, 1) for v in (-1, 1)); print(n, "height", round(float(height(np.array([cx * 1.]), np.array([cy * 1.]))[0]), 1), "corner to face", round(float(e_), 1))
    for R in ROADS: print("road", R["n"], round(R["a"][-1]), "m, z", R["z"].min().round(1), R["z"].max().round(1), "steepest", np.abs(np.diff(R["z"]) / np.diff(R["a"])).max().round(2))
    cv2.circle(im, (int((PAGODA[0] + 500) / 2), int((1200 - PAGODA[1]) / 2)), 4, (0, 0, 200), -1); cv2.imwrite(H + "/stills/map.png", im)
    print("cells", len(CELLS), "max z", z[ok].max(), "edge z", z[ok & (edge(X, Y) < 3)].min(), z[ok & (edge(X, Y) < 3)].max())
