"""The Great Sphinx, built from the photogrammetric survey of 1979 (ARCE Sphinx Project 1979-1983 Archive, Ulrich Kapp and Mark Lehner, Open Context, CC BY 4.0): drawings d-ss-013 (front, profile),
d-ss-028 (north side), d-ss-019 (sections). work/sph_trace.py traces profile and outlines into assets/sphinx_survey.npz. System Python.   python prep_sphinx.py [head|body] [preview]
local frame: +u towards the rump, face looks towards -u, v = right seen from the front, z up, floor 0. u = survey depth - 521.5, z = survey height - 10.6"""
import os, sys, numpy as np, cv2
from scipy.ndimage import map_coordinates, label, gaussian_filter, gaussian_filter1d, distance_transform_edt as edt
from skimage.measure import marching_cubes
H = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(7); NB = gaussian_filter(rng.normal(size=(64, 64, 64)), .7, mode="wrap").astype(np.float32); NB /= NB.std() * 1.6
def n3(p, s, o=4, off=0.):
    t, a = 0., 1.
    for i in range(o): t = t + a * map_coordinates(NB, np.broadcast_arrays(*[np.asarray(q / s * 2**i + off * 7.3 + i * 11.1, np.float32) for q in p]), order=1, mode="grid-wrap"); a *= .5
    return t / 1.9
def su(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def sx(a, b, k): return -su(-a, -b, k)
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def el(p, c, r): q = [np.abs((x - y) / z) for x, y, z in zip(p, c, r)]; return (np.sqrt(q[0]**2 + q[1]**2 + q[2]**2) - 1) * min(r)
def bx(p, lo, hi, r=.1): q = [np.abs(x - (a + b) / 2) - (b - a) / 2 + r for x, a, b in zip(p, lo, hi)]; return np.sqrt(sum(np.maximum(a, 0)**2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
SV = np.load(H + "/assets/sphinx_survey.npz"); ZS = SV["z"]; PR = SV["prof"] + 1.9
# ---- how far each rock layer stands out or is worn back, measured on three lines (left outline, right outline, front profile)
def resid(z, c, a, b): m = (z > a) & (z < b) & ~np.isnan(c); q = np.interp(z, z[m], c[m]); return (q - gaussian_filter1d(q, 1.15 / .02)) * st(a, a + .5, z) * st(b, b - .5, z)
LAY = [resid(ZS, -SV["left"], 5.2, 11.2), resid(ZS, SV["right"], 6.2, 11.4), resid(ZS, -SV["prof"], 4.6, 13.2) * .6]; LAY = [np.where(ZS < 6.2, resid(ZS, -SV["prof"], 4.6, 13.2) * .5, l) for l in LAY]
def ledges(u, v, z):
    """outward relief of the layers, blended between the three measured lines along the body, beds dip a little to the south"""
    h = z + .30 * n3((u, v, z), 13., 3, 1.) - .018 * (u - 4) + .02 * v; a, b, c = (np.interp(h, ZS, l) for l in LAY); w = np.clip(.5 + 1.6 * n3((u, v, z * .2), 15., 2, 30.), 0, 1); s = np.where(v < 0, a * (1 - w) + c * w, b * (1 - w) + c * w); return s
TOPU = [0, 4, 11.3, 18.4, 26.3, 30.6, 37.1, 40.5, 42.6, 43.4, 45.6, 50]; TOPZ = [12.3, 12.6, 12.5, 12.1, 12.4, 12.7, 13.0, 12.5, 12.0, 11.2, 10.6, 10.2]                  # back line
RZ_ = [-1, .6, 2.1, 3.9, 5.8, 7.05, 8.0, 8.6, 9.5, 10.6, 11.2, 12., 12.6]; RU = [54.3, 54.1, 53.8, 52.1, 51., 49.9, 47.2, 46.4, 46.7, 45.6, 43.6, 42.6, 40.2]                 # rump line
CASU = [-1, 3.8, 3.9, 4.7, 6, 13, 18.6, 18.7, 27.6, 29.3, 34, 37.5, 38.3, 41.8, 47, 50, 55]; CASZ = [5.6, 6.5, 6.3, 5.4, 4.9, 4.9, 5.6, 3.4, 3.4, 4.7, 5.2, 6.3, 7.8, 8.7, 8.0, 7.05, 6.5]    # top of the masonry skin
def casing(u, v): q = np.floor((u + .5 * np.sign(v)) / 1.1) * 1.1; t = np.interp(q, CASU, CASZ) + .55 * np.sin(q * .9 + v * 0) * .6 + .5 * np.sin(q * .37 + np.sign(v)); return np.floor(t / .40) * .40
def body(p):
    u, v, z = p; av = np.abs(v); q = (u, av, z); zz = np.interp(u, TOPU, TOPZ); hw = np.interp(u, [0, 4, 8, 12, 18, 24, 28, 33, 38, 44, 50, 54], [6.3, 6.35, 5.9, 5.2, 4.75, 4.75, 5.2, 6.1, 6.7, 6.6, 5.6, 4.6])
    hw = hw * (1 + (np.interp(z + .5 * n3((u, v, z), 5., 3, 61.), [0, 5, 7, 9, 10.8, 12.6], [1, .99, .92, .83, .75, .62]) - 1) * st(17, 9, u)); low = n3((u, v, z * .7), 7.5, 3, 40.); sec = lambda w, h: ((av / w)**2.9 + (np.maximum(z, 0) / h)**3.6)**(1 / 3.2) - 1
    d = sec(hw, zz) * 4.6
    # chest: the measured profile line, falling back towards the sides; rump line at the back
    zq = np.clip(z, 4.0, 13.2); hq = zq + .22 * n3((u * 0, v, z), 4.2, 3, 2.) * st(.4, 1.6, av); uf = np.interp(hq, ZS, gaussian_filter1d(PR, 2)); uf = np.minimum(uf, 4.4) + 1.9 * np.minimum(av / 6., 1.15)**2.6 + .35 * n3((u * 0, v, z * 1.4), 2.6, 4, 3.) * st(.3, 1.5, av)
    d = sx(d, (uf - u) * .85, .5); ur = np.interp(z + .5 * n3((u * 0, v, z), 3., 3, 5.), RZ_, RU) - 2.6 * (av / 6.)**2.4; d = sx(d, (u - ur) * .8, .6)
    d = su(d, el(q, (41.0, 4.6, 4.6), (9.6, 4.3, 6.6)), 1.6); d = su(d, el(q, (6.2, 4.4, 6.4), (5.6, 2.2, 5.2)), 1.5)                                                       # haunches, shoulders
    amp = np.clip(1.05 + 1.5 * low, .25, 1.9); d = d - ledges(u, v, z) * amp * 1.25 * st(12.6, 11.6, z) + .62 * low + .34 * n3(p, 3.1, 4, 4.) + .13 * n3(p, 1.1, 4, 2.) + .05 * n3(p, .45, 3, 3.)
    d = d + .95 * np.exp(-((av - 3.5 - .22 * (9 - z) + .6 * n3((u, v, z), 3., 3, 62.)) / .75)**2) * st(3.5, .5, u) * st(4.2, 6.5, z) * st(12.4, 11., z); d = d + 1.15 * np.maximum(n3((u, v, z * .30), 3.4, 3, 12.) - .30, 0) * st(2, 5, z)                                                                                         # vertical runnels
    for c, w, dp in ((36.6, .26, 1.25), (30.9, .09, .40), (33.6, .11, .34), (22.4, .08, .30), (11.6, .07, .26)): fis = np.abs(u - c + 2.6 * n3((u * 0 + c, v * .6, z), 6., 4, c) + .16 * (z - 8)); d = d + dp * np.exp(-(fis / (w * (1 + .10 * np.maximum(z - 6, 0))))**2) * st(2.5, 5.5, z) * (1 if w > .2 else np.clip(.35 + 2.2 * n3((u, v, z), 4.5, 3, c * 2), 0, 1))
    # restored masonry skin, stepped top edge, courses set back every few metres
    zc = zz + .5; sk = sec(hw + .42, zc) * 4.6; sk = sx(sk, (uf - .45 - u) * .85, .3); sk = sx(sk, (u - ur - .35) * .8, .4); sk = su(sk, el(q, (41.0, 5.0, 4.0), (10.2, 4.4, 6.6)), 1.6); top = casing(u, v); sk = np.maximum(sk + .11 * np.floor(z / 1.6) + .05 * n3(p, 2.2, 3, 4.) + .03 * (np.abs(((z / .40) % 1) - .5) * 2)**8, (z - top) * .9); d = np.minimum(d, sk)
    # forelegs: 5.9 m broad, flat on top, four toes; outer line opens towards the shoulders
    vo = np.interp(u, [-18.2, -8, -1, 4], [7.25, 7.7, 8.7, 8.6]); vi = np.interp(u, [-18.2, 0], [1.42, 1.30]); c, h = (vo + vi) / 2, (vo - vi) / 2; ht = np.interp(u, [-18.2, -17.2, -15.6, -13, 0, 5], [1.9, 2.55, 2.9, 3.02, 3.45, 3.6])
    leg = (((np.abs(av - c) / h)**4.5 + (np.maximum(z, 0) / ht)**4.)**(1 / 4.2) - 1) * 2.1; tx = (av - vi) / (vo - vi) * 4; tm = np.abs(((tx + .5) % 1) - .5); fr = -18.15 + .75 * (2 * np.abs((tx % 1) - .5))**3 + .5 * (np.abs(av - c) / h)**3 + .7 * (z / 3.)**3; leg = sx(leg, np.maximum(fr - u, u - 6.), .4)
    leg = leg + .55 * np.exp(-(tm * (vo - vi) / 4 / .15)**2) * (tx > .5) * (tx < 3.5) * st(-13.6, -15.4, u - .35 * z) + .06 * n3(p, 1.9, 3) + .03 * (np.abs(((z / .36) % 1) - .5) * 2)**8 + .10 * np.maximum(n3(p, 2.8, 3, 33.), 0); d = np.minimum(d, leg)
    # hind paws along the flank, box piers behind and before them
    ht = np.interp(u, [27.4, 28.2, 30, 34, 39], [2.0, 2.9, 3.45, 3.75, 3.9]); ft = (((np.abs(av - 6.6) / 2.25)**4. + (np.maximum(z, 0) / ht)**3.6)**(1 / 3.8) - 1) * 1.9; tq = (av - 4.4) / 4.4 * 4; tm = np.abs(((tq + .5) % 1) - .5); ft = sx(ft, np.maximum(27.4 + .6 * (np.abs(av - 6.6) / 2.2)**3 + .7 * (z / 3.4)**3 - u, u - 39.), .4) + .4 * np.exp(-(tm * 1.1 / .14)**2) * (tq > .5) * (tq < 3.5) * st(31.6, 30.2, u) + .05 * n3(p, 1.7, 3, 51.) + .03 * (np.abs(((z / .36) % 1) - .5) * 2)**8; d = su(d, ft, .3)
    cs = .035 * (np.abs(((z / .48) % 1) - .5) * 2)**10 + .035 * n3(p, 1.2, 3, 8.); d = np.minimum(d, bx(q, (38.7, 5, -2), (42.9, 10.2, 2.9)) + cs); d = np.minimum(d, bx((u, v, z), (23.8, -8.0, -2), (27.0, -3, 2.3)) + cs); d = np.minimum(d, bx((u, v, z), (1.5, 6, -2), (6.0, 11.0, 3.5)) + cs); t_ = np.interp(u, [44, 47, 52, 55], [5.5, 6.6, 8., 9.]); return su(d, np.sqrt((av - t_ * 0 - 6.6)**2 + (z - .7)**2 + np.maximum(np.abs(u - 49) - 5, 0)**2) - .55, .3)
# ---- head: layers drawn on the front view, each with its own measured depth
S_ = .02; RV, RZ = np.arange(-6.4, 6.4, S_), np.arange(10.4, 20.8, S_); VV, ZZ = np.meshgrid(RV, RZ, indexing="ij")
cr = lambda P: np.array([((x - 755) / 135.4, 20.538 - y / 135.4) for x, y in P], float)                                                             # pixel of the head crop -> v, z
px = lambda Q: np.round(np.c_[(Q[:, 1] - RZ[0]) / S_, (Q[:, 0] - RV[0]) / S_]).astype(np.int32)                                                     # cv2 draws x = column = z
def poly(Q): m = np.zeros(VV.shape, np.uint8); cv2.fillPoly(m, [px(Q)], 1); return (edt(m == 0) - edt(m == 1)).astype(np.float32) * S_
def line(*Q):
    m = np.zeros(VV.shape, np.uint8)
    for q in Q: cv2.polylines(m, [px(cr(q))], False, 1, 1)
    return edt(m == 0).astype(np.float32) * S_
def n2(s, o=4, off=0.): return n3((VV * 0 + off, VV, ZZ), s, o, off)
FL = [(423, 108), (440, 230), (447, 290), (455, 345), (460, 480), (463, 560), (475, 650), (500, 730), (518, 800), (560, 840), (640, 860), (757, 868)]; FR = [(1077, 100), (1077, 180), (1065, 270), (1060, 350), (1055, 480), (1045, 560), (1030, 620), (1008, 700), (985, 765), (935, 805), (880, 842), (757, 868)]
def face():
    pm = np.interp(ZZ, ZS, gaussian_filter1d(PR, 1.5)); k = np.interp(14.42, ZS, PR); pm = np.where(ZZ < 14.42, k + .02, pm); g = gaussian_filter1d(np.interp(RZ, ZS, np.where(ZS < 14.42, k, PR)), .5 / S_); ps = np.broadcast_to(g[None], VV.shape) + .10
    l, r = cr(FL), cr(FR); wl, wr = -np.interp(ZZ, l[::-1, 1], l[::-1, 0]), np.interp(ZZ, r[::-1, 1], r[::-1, 0]); t = np.clip(np.where(VV < 0, -VV / np.maximum(wl, .05), VV / np.maximum(wr, .05)), 0, 1.1)
    D = ps + (pm - ps) * np.exp(-(VV / .52)**2) + np.interp(t, [0, .3, .5, .66, .76, .84, .88, .915, .945, .975, 1., 1.1], [0, .02, .08, .2, .42, .7, .95, 1.2, 1.5, 1.85, 2.4, 3.2]); D = D + st(17.9, 19.6, ZZ) * .55 * t**2
    # head band and cloth above the brow, stump of the cobra
    b = poly(cr([(430, 345), (505, 345), (520, 312), (580, 291), (660, 280), (757, 276), (880, 282), (960, 300), (1012, 332), (1032, 357), (1090, 357), (1100, 60), (757, 10), (400, 60)])); D = D - .17 * st(.02, -.05, b) + .06 * np.exp(-((b + .42) / .05)**2) * (np.abs(VV) > .3)
    c = poly(cr([(733, 276), (700, 130), (697, 70), (757, 45), (815, 70), (815, 130), (790, 276)])); D = D - .20 * st(.03, -.08, c) * st(20.1, 19.4, ZZ + .3 * n2(.5)) + .07 * np.exp(-(line([(747, 270), (750, 100)], [(785, 270), (787, 105)]) / .04)**2)
    D = D + .035 * (np.abs(((VV / .155) % 1) - .5) * 2)**4 * st(-.45, -.55, b) * (np.abs(VV) > .5) * np.clip(n2(1.8, 3, 6.) * 2 + .4, 0, 1)
    # eyes in their hollows: the right one as drawn, the left one more worn; brows and make-up line in low relief
    for E, w, o in (([(797, 435), (828, 392), (868, 371), (905, 365), (946, 373), (984, 400), (1006, 431), (952, 446), (870, 441)], 1., (912, 407)), ([(510, 432), (540, 402), (575, 378), (612, 369), (652, 372), (690, 398), (709, 437), (640, 452), (560, 451)], .72, (610, 409))):
        e = poly(cr(E)); q = cr([o])[0]; R = np.hypot(VV - q[0], ZZ - q[1]); D = D + .30 * st(.50, .02, e) - w * .215 * np.sqrt(np.clip(-e / .25, 0, 1)) + w * .105 * np.exp(-(e / .04)**2) - w * .165 * np.exp(-((e - .11) / .055)**2) * (ZZ > q[1] - .12) + w * (e < 0) * (.055 * np.exp(-((R - .32) / .04)**2) + .06 * np.exp(-(R / .11)**2))
    D = D - .085 * st(.17, .07, line([(722, 338), (650, 324), (575, 332), (512, 358)])) * .8 - .085 * st(.17, .07, line([(800, 338), (860, 324), (930, 331), (992, 357), (1032, 398)])) - .045 * st(.08, .03, line([(1003, 432), (1036, 424)], [(512, 430), (482, 428)]))
    # nose: only the scar is left, with the two chisel channels; nostril wings as traces
    s = poly(cr([(735, 420), (782, 420), (800, 520), (838, 610), (830, 655), (757, 668), (684, 655), (676, 610), (715, 520)])); sr = s + .16 * n2(.38, 3, 36.); br = st(16.18, 16.62, ZZ + .5 * n2(.35, 3, 37.)); nb = np.minimum.reduce([np.hypot(VV - cr([o_])[0][0], ZZ - cr([o_])[0][1]) for o_ in ((688, 636), (829, 634))])
    D = D - .16 * st(.05, -.10, s) * br + (1 - br) * st(.03, -.03, sr) * (.055 + .30 * n2(.40, 4, 31.) + .10 * n2(.15, 3, 38.)) - .09 * np.exp(-(nb / .10)**2) + .10 * np.exp(-(line([(770, 398), (768, 450), (790, 492)], [(828, 505), (806, 560)], [(681, 595), (677, 632), (700, 655), (728, 657)]) / .055)**2)
    # mouth: wide, level, lower lip fuller
    m = poly(cr([(637, 728), (668, 700), (700, 680), (728, 687), (757, 692), (790, 684), (830, 672), (862, 694), (893, 718), (830, 754), (760, 763), (690, 744)])); sl = line([(637, 728), (690, 716), (757, 720), (830, 712), (893, 718)]); D = D - .10 * np.sqrt(np.clip(-m / .20, 0, 1)) + .10 * np.exp(-(sl / .045)**2) + .05 * np.exp(-((m - .05) / .06)**2) + .06 * np.exp(-(line([(690, 790), (757, 800), (825, 790)]) / .09)**2)
    # open bedding planes right across the face, chipped jaw, pits
    wb = .05 * n2(.7, 4, 3.)
    for ry, a, b_, dp in ((556, -1.2, 2.1, .09), (572, -2.1, -.7, .07), (585, .5, 2.0, .06), (607, -1.8, -.6, .06), (720, -1.9, 1.9, .10), (640, -2.1, 2.1, .03), (500, -2.1, -.9, .03)): zl = 20.538 - ry / 135.4; D = D + dp * np.exp(-((ZZ - zl - wb - .012 * VV) / .035)**2) * st(a - .1, a + .2, VV) * st(b_ + .1, b_ - .2, VV) * np.clip(.6 + n2(.9, 3, ry * .1), .1, 1.3)
    D = D + .16 * np.maximum(n2(1.3, 4, 14.) - .22, 0) + .035 * n2(.9, 4, 15.) + .018 * n2(.22, 4, 16.); F = np.r_[l, r[::-1][1:], cr([(1030, 78), (965, 66), (880, 52), (757, 42), (640, 50), (520, 72)])]; return D, poly(F)
def head(ax):
    U, V, Z = ax; u, v, z = np.meshgrid(U, V, Z, indexing="ij"); p = (u, v, z); av = np.abs(v); at = lambda F: map_coordinates(F, np.meshgrid((V - RV[0]) / S_, (Z - RZ[0]) / S_, indexing="ij"), order=1, mode="nearest")[None]
    D, F = face(); d = sx(sx(at(gaussian_filter(D, 1.1)) - u, at(F), .10), u - np.interp(z, [17., 18.6], [9., 5.95]), .1); d = np.maximum(d, 14.12 + .10 * np.maximum(u - 2.2, 0) - z); d = sx(d, (z - np.interp(u, [2, 4, 6, 7.2, 8.4, 9.4, 10.4], [20.2, 20.26, 20.22, 20.05, 19.7, 19.1, 18.2]) - .05 * n3(p, 1.4, 3, 47.)) * .9, .15)
    # ears
    for E, sg in (([(345, 310), (390, 292), (430, 298), (452, 345), (442, 420), (447, 520), (453, 560), (430, 555), (390, 500), (355, 440), (340, 380)], -1), ([(1063, 302), (1110, 297), (1150, 330), (1168, 390), (1155, 460), (1112, 525), (1075, 560), (1052, 560), (1058, 430)], 1)):
        e = poly(cr(E)); De = 4.62 + .10 * np.abs(np.abs(VV) - 2.35) + .24 * st(-.09, -.17, e) - .16 * st(-.26, -.36, e) + .03 * n2(.6, 3, 9.); d = np.minimum(d, sx(sx(at(De) - u, at(e), .10), u - 5.9, .1))
    # headcloth: measured outline, broad wings standing 3 m behind the face, rounding off towards the back; pleats fan upwards
    m = (ZS > 14.3) & (ZS < 20.21); zz = ZS[m]; A, B = SV["left"][m].copy(), SV["right"][m].copy(); lo = zz < 14.9; A[lo] = np.interp(zz[lo], [14.3, 14.75, 14.9], [-4.72, -5.05, -5.17]); B[lo] = np.interp(zz[lo], [14.3, 14.6, 14.9], [4.75, 4.93, 5.0]); W = poly(np.r_[np.c_[A, zz], np.c_[B, zz][::-1]])
    bk = np.interp(z, [14.3, 15., 16.1, 16.9, 18.4, 19.3, 19.9, 20.25], [10.6, 10.8, 11.1, 11.4, 10.4, 9.4, 8.4, 6.0]); s = np.sqrt(np.clip(1 - np.clip((u - 5.6) / (bk - 5.6), 0, 1)**2.3, .0036, 1)); w = map_coordinates(W, [(v / s - RV[0]) / S_, (z - RZ[0]) / S_], order=1, mode="nearest") * s
    th = z - np.clip((z - 15.6) / 3.2, 0, 1.1) * (np.minimum(av, 5.2) - 2.6) * .55 - .05 * np.maximum(u - 6, 0); pl = np.abs(((th / .30) % 1) - .5) * 2; worn = np.clip(.75 + 1.5 * n3(p, 2.6, 3, 2.), .05, 1.15) * st(19.6, 18.4, z); rel = .075 * st(.55, .95, pl) * worn
    n = sx(sx(4.95 + .30 * (av - 2.3) + .5 * st(17.5, 20, z) - u, w, .16), u - bk, .2) + rel + .16 * n3(p, 2.8, 4, 44.) + .05 * n3(p, .8, 3, 45.); n = sx(n, 14.42 + .19 * np.maximum(u - 5.8, 0) + .12 * n3(p, 1.1, 3, 46.) - z, .08); d = np.minimum(d, n)
    # neck: soft layers under the chin, wide at the shoulders
    N = poly(cr([(400, 780), (385, 855), (350, 865), (340, 900), (305, 905), (315, 960), (312, 1010), (322, 1075), (250, 1115), (190, 1180), (110, 1290), (100, 1372), (1410, 1372), (1390, 1220), (1290, 1140), (1230, 1095), (1190, 1050), (1140, 1010), (1130, 965), (1075, 958), (1070, 935), (1098, 905), (1095, 880), (1030, 850), (1000, 780)])); h = np.clip(ZZ + .10 * n2(1.6, 4, 21.), 10.5, 13.45)          # the neck stays back, only the jaw itself overhangs
    Dn = .16 * st(13.2, 14.3, ZZ + .55 * n2(1.7, 4, 26.)) - .30 * np.maximum(n2(1.2, 4, 28.) + .05, 0) * st(12.6, 13.6, ZZ) + np.interp(h, ZS, gaussian_filter1d(PR, 2)) + .135 * np.abs(VV)**1.95 * st(10.6, 13., ZZ) + .16 * (np.abs(VV) / 2)**2 + .30 * n2(1.5, 4, 22.) + .10 * n2(.5, 4, 23.); nk = sx(sx(at(Dn) - u, at(N), .25), u - 10.9 + .8 * (av / 3.)**2 - .35 * np.maximum(12.6 - z, 0), .5) + .10 * n3(p, 1.3, 4, 24.) + .25 * np.maximum(n3((u, v, z * 3.), 2.4, 4, 25.) - .1, 0); d = su(d, nk, .10); d = su(d, el((u, v, z), (5.0, -.05, 13.9), (1.75, 1.45, .95)) + .12 * n3(p, 1.1, 4, 51.), .45); d = su(d, bx((u, av, z), (6.3, -1, 12.4), (10.1, 2.9, 16.6), .5) + .22 * n3(p, 1.8, 4, 48.) + .16 * np.maximum(n3((u, v, z * 3.), 2.4, 4, 25.), 0), .25)
    d = su(d, bx((u, av, z), (6.5, 1.6, 8.6), (9.0, 4.1, 14.75), .3) + .20 * n3(p, 1.7, 4, 49.) + .14 * np.maximum(n3((u, v, z * 3.), 2.2, 4, 50.), 0), .18)          # rock and old mortar behind the piers, no open slot beside the neck
    # masonry piers of the last century that carry the wings
    k = np.floor(z / .305); jt = .03 * (np.abs(((z / .305) % 1) - .5) * 2)**12 + .03 * (np.abs((((u + v) / .72 + .5 * (k % 2)) % 1) - .5) * 2)**22
    for a, b, stp in ((-4.95, -2.45, .10), (2.1, 4.72, .045)): o = np.where(v < 0, 1, -1) * np.minimum(np.floor((14.5 - z) / .305), 6) * stp; d = np.minimum(d, bx((u, v, z), (5.6, a, 8.6), (9.2, b, 14.62), .05) * 1. + np.where((v < 0) == (a < 0), np.clip(o * np.sign(-a) * (np.abs(v) > 4), 0, 1) * .55, 0) + jt)
    return d + .022 * n3(p, .30, 3, 5.) + .022 * (np.abs(((z + .12 * n3(p, 3., 3, 3.)) / .62 % 1) - .5) * 2)**9 * np.clip(.3 + 1.6 * n3(p, 2., 3, 27.), 0, 1)
def run(f, lo, hi, s, name, out, grid=True):
    ax = [np.arange(a, b, s, dtype=np.float32) for a, b in zip(lo, hi)]; d = f(np.meshgrid(*ax, indexing="ij") if grid else ax).astype(np.float32); d[0], d[-1], d[:, 0], d[:, -1], d[:, :, -1] = 1, 1, 1, 1, 1
    lb, nl = label(d < 0); big = np.argmax(np.bincount(lb.ravel())[1:]) + 1; d[(lb > 0) & (lb != big)] = .5 * s
    v, t, n, _ = marching_cubes(d, 0., spacing=(s, s, s)); v += np.array(lo); out[name + "_v"] = v.astype(np.float32); out[name + "_t"] = t[:, ::-1].astype(np.int32); out[name + "_n"] = n; print(name, d.shape, len(t), "tris", v.min(0).round(2), v.max(0).round(2), flush=True)
def look(V, N, T, az, name, px=70):
    """quick shaded picture without Blender: orthographic, every triangle filled, nearest wins"""
    a = np.radians(az); f = np.array([-np.cos(a), -np.sin(a), 0]); r = np.array([np.sin(a), -np.cos(a), 0]); r = -r; x, y, dz = V @ r, V[:, 2], V @ f; L = .62 * f - .62 * r + .48 * np.array([0, 0, 1]); L /= np.linalg.norm(L); c = V[T].mean(1); nn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); nn *= np.sign((nn * N[T[:, 0]]).sum(1) * SG)[:, None]; k = (nn @ f) > 0; sh = np.clip(nn @ L, 0, 1); o = np.flatnonzero(k); o = o[np.argsort(dz[T[o]].mean(1))]
    P = np.stack([(x - x.min()) * px + 4, (y.max() - y) * px + 4], 1); im = np.zeros((int(P[:, 1].max()) + 6, int(P[:, 0].max()) + 6), np.uint8); q = np.round(P[T[o]] * 8).astype(np.int32); g = ((.07 + .93 * sh[o])**.6 * 255).astype(int)
    for a_, b_ in zip(q, g): cv2.fillConvexPoly(im, a_, int(b_), shift=3)
    cv2.imwrite(name, im)
if __name__ == "__main__":
    w = sys.argv[1:]; pv = "preview" in w; S = H + "/stills/"
    for k in [q for q in ("head", "body") if q in w] or ["head", "body"]:
        o = {}
        if k == "head": run(head, (1.2, -5.9, 9.5), (12.6, 5.9, 20.6), .10 if pv else .064, "head", o, False)
        else: run(body, (-19.4, -12, -1.2), (55.4, 12, 14.2), .32 if pv else .168, "body", o)
        V, N, T = o[k + "_v"], o[k + "_n"], o[k + "_t"]; SG = np.sign((N * (V - V.mean(0))).sum())
        for az, nm in ((0, "front"), (40, "three"), (90, "side")): look(V, N, T, az, f"{S}sph_{k[0]}_{nm}.png", (45 if pv else 80) if k == "head" else 16)
        if k == "body": o["body_m"] = st(.15, -.05, V[:, 2] - np.where(V[:, 0] < -.4, 99, casing(V[:, 0], V[:, 1]))).astype(np.float32)
        if not pv: np.savez_compressed(f"{H}/assets/sphinx_{k}.npz", **{a: b for a, b in o.items() if not a.endswith("_n")})
