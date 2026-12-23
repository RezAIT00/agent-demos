"""Egypt: where everything is. Pure numpy."""
import os, sys, math, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [ROOT + "/shared"]
from a2np import *
RIVER = spline([(-215, 425), (-172, 462), (-122, 522), (-62, 571), (20, 598), (105, 606), (190, 612), (262, 634), (330, 652)], 500); RIV_W = 33.; RIV_Z = -1.6
# centre x, y, base, height, rotation, plateau z
KHUFU = (158., 896., 230.3, 138.5, 0., 15.); KHAFRE = (-88., 984., 215.3, 136.4, 0., 21.); MENK = (-266., 880., 103.4, 62., 0., 15.)
QUEENS = [(304., 846., 44., 26., 0., 14.), (304., 908., 44., 26., 0., 14.), (-318., 960., 34., 21., 0., 14.), (-283., 958., 31., 20., 0., 14.), (-249., 962., 31., 20., 0., 14.)]
PYR = [KHUFU, KHAFRE, MENK] + QUEENS
SPHINX = (84., 672., math.radians(62.)); SPH_Z = 5.5                # chest position, direction the body runs (clockwise from +Y), so it faces the other way
CAUSE = [np.array([(96, 742), (20, 868)], float), np.array([(196, 716), (180, 778)], float)]
VILLAGE = (62., 498., 78., 44.); TOMB = (690., 709., -37.5, -28.5)  # r0, r1, z0, z1 of the opening in the entry face
FIELDS = (-175., 380., 235., 720.)
# ==== fill: places, pads, roads, canals (brief fill.md) ====
VILLAGE2 = (171., 524., 33., 26.)
PADS = [("temple", -50., 342., 27., 48., .344, 4.4, 14), ("cairo", 104., 408., 41., 33., 0., 3.6, 11), ("monastery", 68., 292., 19., 16., .2, None, 9), ("coach", 228., 752., 38., 20., 0., 8.5, 12), ("dig", -62., 822., 34., 24., .1, 11.4, 5), ("mastaba", 188., 1096., 142., 60., 0., 16.5, 18), ("mastaba2", -306., 1043., 86., 50., .06, 15., 14), ("workers", -84., 1138., 100., 27., 0., 19., 16), ("bedouin", -206., 754., 26., 19., .3, None, 12), ("sphtemple", 53.6, 656., 13., 17., math.radians(28.), 4.9, 5)]
AVENUE = np.array([(-68, 392), (-103, 490)], float); OASIS = (12., 186., 17., 13.); OASIS_Z = 1.2; CRUISE = (150., 607.)
ROADS = [dict(n="giza", hw=3.6, p=[(334, 768), (300, 752), (268, 726), (190, 722), (150, 730), (100, 758), (46, 770), (27, 800), (31, 900), (31, 1008), (60, 1028), (190, 1032), (330, 1030), (440, 1036)]), dict(n="west", hw=3.0, p=[(27, 800), (-14, 796), (-70, 790), (-130, 806), (-210, 782), (-290, 800), (-346, 812)]), dict(n="quarry", hw=2.8, p=[(31, 1008), (20, 1060), (8, 1102), (-100, 1104), (-190, 1100), (-300, 1100), (-420, 1040)]),
         dict(n="desert", hw=2.8, p=[(140, 562), (139, 505), (128, 452), (112, 420), (100, 372), (86, 332), (58, 316), (40, 262), (30, 214), (-6, 168), (-4, 100)]), dict(n="temple", hw=2.8, p=[(-112, 498), (-122, 468), (-104, 420), (-98, 386), (-92, 350)])]
SAQIA = []
def _lines():
    """corniche along the south bank and the main canal behind the fields, both follow the river"""
    a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(RIVER, axis=0), axis=1))]; d = np.gradient(RIVER, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([-d[:, 1], d[:, 0]], 1); w = RIV_W * (1 + .14 * np.sin(a / 47.) + .10 * np.sin(a / 19. + 1)); sm = np.convolve(np.pad(w, 30, mode="edge"), np.ones(61) / 61, "valid"); out = []
    for off in (15., 116.): P = RIVER - n * (sm + off)[:, None]; e = edge(P[:, 0], P[:, 1]); P = P[(e > -3) & ((off < 50) | (P[:, 0] > -24))]; out.append(resample(P[::12], 2.5))       # the canal ends at a basin east of the temple avenue
    return out
CORNICHE, CANAL = _lines(); CANAL_W = 2.6; ROADS = [dict(n="corniche", hw=3.8, p=None)] + ROADS
for R_ in ROADS: R_["p"] = CORNICHE if R_["p"] is None else resample(R_["p"]); R_["a"] = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R_["p"], axis=0), axis=1))]
def zone_d(x, y):
    """distance to the nearest place, road, canal (negative inside)"""
    d = np.full(np.shape(x), 1e3)
    for n, cx, cy, hx, hy, a, z, bl in PADS: d = np.minimum(d, rect_d(x, y, cx, cy, hx, hy, a))
    for R in ROADS: d = np.minimum(d, polynear(x, y, R["p"][::2], 30.)[0] - R["hw"] - .8)
    d = np.minimum(d, polynear(x, y, CANAL[::2], 30.)[0] - CANAL_W - 1.); d = np.minimum(d, polynear(x, y, AVENUE, 30.)[0] - 9.); d = np.minimum(d, (np.hypot((x - VILLAGE2[0]) / VILLAGE2[2], (y - VILLAGE2[1]) / VILLAGE2[3]) - 1) * 26); return np.minimum(d, (np.hypot((x - VILLAGE[0]) / VILLAGE[2], (y - VILLAGE[1]) / VILLAGE[3]) - 1) * 44)
def road_d(x, y): return np.min([polynear(x, y, R["p"], 40.)[0] - R["hw"] for R in ROADS], 0)
def oasis_d(x, y): cx, cy, rx, ry = OASIS; a = np.arctan2((y - cy) / ry, (x - cx) / rx); return (np.hypot((x - cx) / rx, (y - cy) / ry) - 1 - .22 * fbm(np.cos(a) * 1.4 + 7, np.sin(a) * 1.4, 3, 311)) * min(rx, ry)
def _pads(z, x, y):
    for n, cx, cy, hx, hy, a, zp, bl in PADS:
        d = rect_d(x, y, cx, cy, hx, hy, a); m = d < bl
        if m.any():
            if zp is None: zp = PADZ.get(n, 6.)
            z = np.where(m, lerp(z, zp, ss(bl, 0, d)), z)
    d = np.hypot((x - VILLAGE2[0]) / VILLAGE2[2], (y - VILLAGE2[1]) / VILLAGE2[3]); z = lerp(z, 3.3 + .3 * fbm(x / 20, y / 20, 3, 45), ss(1.3, .95, d)); d = polynear(x, y, AVENUE, 24.)[0]; z = lerp(z, 3.6, ss(16, 9, d))
    d = oasis_d(x, y); m = d < 60
    if m.any(): z = np.where(m, lerp(z, np.minimum(z, OASIS_Z + .5 + .11 * np.maximum(d, 0)), ss(60, 22, d)), z); z = np.where(m, lerp(z, OASIS_Z - .1 - 2.4 * ss(0, 9, -d), ss(1.4, -1, d)), z)
    return z
PADZ = dict(monastery=9., bedouin=8.)
def _canal(z, x, y): d = polynear(x, y, CANAL, 14.)[0]; z = lerp(z, np.minimum(z, 2.6), ss(13, 5, d)); return np.where(d < CANAL_W + 1.6, lerp(z, 1.0, ss(CANAL_W + 1.5, CANAL_W - .8, d)), z)
def _road(z, x, y, R):
    d, s = polynear(x, y, R["p"], R["hw"] + 6.); m = d < 900
    if m.any(): z = z.copy(); z[m] = lerp(z[m], np.interp(s[m], R["a"], R["z"]), ss(R["hw"] + 5.5, R["hw"] + .7, d[m]))
    return z
def grade():
    if "z" in ROADS[0]: return
    zs = []
    for R in ROADS: n = 24; k = np.exp(-np.linspace(-2.2, 2.2, 2 * n + 1) ** 2); k /= k.sum(); h = height(R["p"][:, 0], R["p"][:, 1], roads=False); h = np.maximum(h, 1.7); zs.append(np.convolve(np.pad(h, n, mode="edge"), k, "valid") + .08)
    for R, z in zip(ROADS, zs): R["z"] = z
_W = {}
def wide(x, y, what="h"):
    """bilinear lookup in a 2 m grid of the whole wedge. h height, z distance to places and roads, r distance to roads, d distance to the water, f distance beyond the green strip, n 1 on the pyramid side"""
    if not _W:
        def fn(): X, Y = np.meshgrid(np.arange(-500, 501, 2.), np.arange(50, 1211, 2.), indexing="ij"); z, rd, far, west, plat, north = height(X, Y, True); return dict(h=z, z=zone_d(X, Y), r=road_d(X, Y), d=rd, f=far, n=north.astype(np.float32))
        _W.update(cached("wide", __file__, fn, H + "/assets"))
    a = _W[what]; x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); u, v = np.clip((x + 500) / 2, 0, 499.99), np.clip((y - 50) / 2, 0, 579.99); i, j = u.astype(int), v.astype(int); fx, fy = u - i, v - j; return (a[i, j] * (1 - fy) + a[i, j + 1] * fy) * (1 - fx) + (a[i + 1, j] * (1 - fy) + a[i + 1, j + 1] * fy) * fx
def dunes(x, y, a=1.):
    """asymmetric transverse dunes, wind from +az 240: long windward side, steep slip face, sinuous crests"""
    w = math.radians(28); u = x * math.cos(w) + y * math.sin(w); v = -x * math.sin(w) + y * math.cos(w); z = 0.
    for L_, am, s in ((118., 11., 1), (57., 4.6, 2), (23., 1.25, 3)):
        p = (u + 30 * fbm(v / 95 + s * 7, u / 260, 3, 100 + s) * L_ / 60 + 9 * fbm(u / 40, v / 40, 3, 120 + s)) / L_ ; f = p % 1; pr = np.where(f < .72, (f / .72) ** 1.35, ((1 - f) / .28) ** 1.05); z = z + am * pr * np.clip(.62 + 1.25 * fbm(u / (L_ * 2.6), v / (L_ * 1.7), 3, 140 + s), .05, 1.35)
    return z * a
def river_d(x, y):
    d, s, a = polydist(x, y, RIVER); w = RIV_W * (1 + .14 * np.sin(a / 47.) + .10 * np.sin(a / 19. + 1)) + 1.6 * fbm(x / 9, y / 9, 3, 33); return d - w, s, a
def height(x, y, full=False, roads=True):
    x, y = np.asarray(x, float), np.asarray(y, float); ed = edge(x, y); rd, side, arc = river_d(x, y)
    base = 1.2 + .5 * fbm(x / 60, y / 60, 4, 3); north = side > 0
    strip = np.where(north, 26 + 13 * fbm(x / 60, y / 60, 3, 9), 134 + 22 * fbm(x / 90, y / 90, 3, 11)); far = np.maximum(rd - strip, 0)
    west = ss(-70, -190, x) * ss(0, 60, far)                          # big dune field on the entry side
    plat = np.where(north, ss(4, 46, far) * ss(-150, -10, x + (y - 700) * .25), 0) * 12.5
    pl2 = ss(735, 800, y); plat = np.maximum(plat, 14.5 * pl2)
    steps = 1.7 * (np.floor(plat / 3.1 + .6 * fbm(x / 17, y / 17, 4, 21)) * 3.1 - plat) * 0
    rough = 1.5 * fbm(x / 21, y / 21, 6, 23, ridged=True) * ss(1, 9, plat) * (1 - ss(740, 775, y) * .75)
    sand = dunes(x, y) * ss(2, 55, far); amt = np.clip(west + (1 - north) * 1. * ss(0, 40, far) + .30 * pl2 * ss(0, 1, 1 - west), 0, 1)
    z = base + plat + steps + rough * (1 - west) + sand * np.maximum(amt * (1 - .72 * ss(3, 12, plat)), .10)
    # pyramids stand on levelled rock
    for cx, cy, b, h, a, zz in PYR:
        q = np.maximum(np.abs(x - cx), np.abs(y - cy)) - b / 2; z = lerp(z, zz + .25 * fbm(x / 5, y / 5, 3, 41), ss(20, 7, q))
    # Sphinx sits in its quarry ditch
    sx, sy, sa = SPHINX; dx, dy = x - sx, y - sy; u = dx * math.sin(sa) + dy * math.cos(sa); v = dx * math.cos(sa) - dy * math.sin(sa); q = np.maximum(np.abs(u - 21) - 47, np.abs(v) - 22); z = lerp(z, SPH_Z + .15 * fbm(x / 4, y / 4, 3, 43), ss(6, 0, q))
    vx, vy, vr, vs = VILLAGE; z = lerp(z, 3.4 + .4 * fbm(x / 20, y / 20, 3, 45), ss(1.25, .9, np.hypot((x - vx) / vr, (y - vy) / vs)))
    # causeways
    for c in CAUSE: d = polydist(x, y, c)[0]; z = np.where(d < 9, np.maximum(z, lerp(z, z + .8, ss(7, 5.5, d))), z)
    shp = z.shape; xf, yf = np.atleast_1d(x).ravel(), np.atleast_1d(y).ravel(); z = _pads(np.atleast_1d(z).ravel(), xf, yf)
    if roads:
        grade()
        for R in ROADS: z = _road(z, xf, yf, R)
    z = _canal(z, xf, yf).reshape(shp)
    # banks and bed
    z = lerp(z, np.minimum(z, .15 + .085 * np.maximum(rd, 0)), ss(26, 4, rd)); bank = RIV_Z + 1.75 * ss(-1.5, 3.5, rd) + .25 * fbm(x / 2.5, y / 2.5, 3, 47); z = np.where(rd < 3.5, np.minimum(z, bank), z); z = np.where(rd < -1.5, RIV_Z - .1 - 6.5 * ss(-1.5, -20, rd), z)
    lim = 6.5 + 3 * fbm(x / 40, y / 40, 3, 61) + np.maximum(ed, 0) * .42; z = np.minimum(z, lim)
    # crest of the entry edge: a wind-blown dune lip above the tomb
    r = np.hypot(x, y); lip = ss(75, 10, np.abs(r - 700)) * ss(46, 6, ed) * (x < 0); z = z + lip * (1.6 + 1.2 * fbm(r / 14, ed / 9, 3, 63))
    return (z, rd, far, west, plat, north) if full else z
if __name__ == "__main__" and sys.argv[1:2] == ["cache"]: [dict(wide=wide)[n](0., 600.) for n in sys.argv[2:]]
elif __name__ == "__main__":
    import cv2
    X, Y = np.meshgrid(np.arange(-500, 500, 2.), np.arange(1200, 0, -2.)); z, rd, far, west, plat, north = height(X, Y, True); ok = (edge(X, Y) > 0) & (np.hypot(X, Y) < 1200) & (np.hypot(X, Y) > 60)
    gx, gy = np.gradient(z, 2.); sh = np.clip(.6 + .5 * (-gy * .9 + gx * .3) / np.sqrt(1 + gx * gx + gy * gy) * 1.6, 0, 1); im = np.stack([sh * 200, sh * 225, sh * 255], -1).astype(np.uint8); im[(far <= 0) & (rd > 3)] = im[(far <= 0) & (rd > 3)] // 2 + np.array([20, 70, 30], np.uint8); im[rd < 0] = (170, 110, 40)
    for cx, cy, b, h, a, zz in PYR: cv2.rectangle(im, (int((cx - b / 2 + 500) / 2), int((1200 - cy - b / 2) / 2)), (int((cx + b / 2 + 500) / 2), int((1200 - cy + b / 2) / 2)), (60, 120, 200), -1)
    sx, sy, sa = SPHINX; p = lambda x, y: (int((x + 500) / 2), int((1200 - y) / 2)); cv2.line(im, p(sx, sy), p(sx + 57 * math.sin(sa), sy + 57 * math.cos(sa)), (0, 0, 255), 6); vx, vy, vr, vs = VILLAGE; cv2.ellipse(im, p(vx, vy), (int(vr / 2), int(vs / 2)), 0, 0, 360, (0, 0, 120), 1); im[~ok] = 30
    P2 = lambda q: (int((q[0] + 500) / 2), int((1200 - q[1]) / 2)); im[oasis_d(X, Y) < 0] = (200, 120, 40); [cv2.polylines(im, [np.array([P2(q) for q in Q])], False, c, w) for Q, c, w in [(R["p"], (0, 200, 255), 2) for R in ROADS] + [(CANAL, (255, 160, 0), 2), (AVENUE, (255, 255, 0), 3)]]
    for n, cx, cy, hx, hy, an, z_, bl in PADS + [("village2", *VILLAGE2, 0, 0, 0)]: c_, s_ = math.cos(an), math.sin(an); Q = [(cx + u * hx * c_ - v * hy * s_, cy + u * hx * s_ + v * hy * c_) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; cv2.polylines(im, [np.array([P2(q) for q in Q])], True, (255, 255, 255), 1); cv2.putText(im, n, P2((cx - 20, cy)), 0, .34, (255, 255, 255), 1); print(n, "z", round(float(height(np.array([cx]), np.array([cy]))[0]), 1), "corner to face", round(min(float(edge(np.array([q[0]]), np.array([q[1]]))[0]) for q in Q), 1))
    for R in ROADS: print("road", R["n"], round(R["a"][-1]), "m, z", R["z"].min().round(1), R["z"].max().round(1), "steepest", np.abs(np.diff(R["z"]) / np.diff(R["a"])).max().round(2))
    cv2.imwrite(H + "/stills/map.png", im); e = ok & (edge(X, Y) < 3); print("edge z", z[e].min(), z[e].max(), "max", z[ok].max())
