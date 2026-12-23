"""Crystal shards, step 1 (CPU): corners measured on the reference at frames 642/656/670 + the solved camera move -> 3D glass pieces.
For every facet it also picks the tilt of the face behind it, so that light bent by the glass comes from the right part of the painted
light room (assets/gen/shard_env.exr).  Writes assets/gen/shards.json for src/bl/shards.py."""
import os, sys, json, math, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, ROOT + '/src/lib')
KN = [638., 645., 652., 659., 666., 673., 680.]
# x, y (towards the glass), z, tilt, pan, roll: a steady push with a slow roll, solved from 546 tracked points (median error 2 of 1204)
CAM = np.array([[.532, -14.952, -.051, .001, -.027, .109], [.345, -13.225, .017, -.002, -.018, .090], [.165, -11.576, .033, -.002, -.007, .052], [-.003, -9.982, .002, .003, .006, -.001], [-.203, -8.406, -.014, .011, .019, -.063], [-.418, -6.874, .078, .010, .033, -.138], [-.519, -5.325, .129, .018, .076, -.224]])
def cam(f):
    f = np.atleast_1d(np.asarray(f, float)); g = np.clip(f, 638, 680); o = np.zeros((len(f), 6)); n = len(KN); h = 7.
    m = np.gradient(CAM, h, axis=0); i = np.clip(((g - 638) / h).astype(int), 0, n - 2); t = ((g - 638) / h - i)[:, None]
    o = (2 * t ** 3 - 3 * t ** 2 + 1) * CAM[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (-2 * t ** 3 + 3 * t ** 2) * CAM[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1]
    e = (f - g)[:, None]; return o + e * np.where(e < 0, m[0], np.array([m[-1][0], m[-1][1], m[-1][2], 0, m[-1][4] * .4, m[-1][5]]))
def basis(c):
    """camera axes (right, forward, up) as rows"""
    def ap(d):
        x, y, z = d; rx, ry, rz = c[3:]; x, y = x * math.cos(ry) + y * math.sin(ry), y * math.cos(ry) - x * math.sin(ry); y, z = y * math.cos(rx) + z * math.sin(rx), z * math.cos(rx) - y * math.sin(rx); x, z = x * math.cos(rz) + z * math.sin(rz), z * math.cos(rz) - x * math.sin(rz); return np.array([x, y, z])
    return np.stack([ap(v) for v in np.eye(3)], 1)
FR = (642, 656, 670); CF = [(c[:3], basis(c)) for c in cam(FR)]
def proj(X, k): p = CF[k][1] @ (np.asarray(X) - CF[k][0]); return np.array([602 + 1000 * p[0] / p[1], 256 - 1000 * p[2] / p[1]])
def ray(u, k): d = CF[k][1].T @ np.array([(u[0] - 602) / 1000, 1., (256 - u[1]) / 1000]); return CF[k][0], d
def tri(m, y0=-1.2, w=14.):
    """point from up to three marks; weak pull (w = pixels per unit) towards depth y0"""
    ks = [k for k in range(3) if m[k] is not None]; k0 = 1 if m[1] is not None else ks[0]; o, d = ray(m[k0], k0); best = None
    for y in np.linspace(-4.5, 3., 151):
        X = o + d * (y - o[1]) / d[1]; e = sum(np.hypot(*(proj(X, k) - m[k])) ** 2 for k in ks) + (w * (y - y0)) ** 2
        if best is None or e < best[0]: best = (e, X)
    X = best[1]
    for _ in range(30):                                                      # polish all three coordinates
        J, r = [], []
        for k in ks:
            p = proj(X, k); r += list(p - m[k]); J += [[(proj(X + np.eye(3)[a] * 1e-3, k)[b] - p[b]) / 1e-3 for a in range(3)] for b in range(2)]
        r.append(w * (X[1] - y0)); J.append([0, w, 0]); X = X - np.linalg.lstsq(np.array(J), np.array(r), rcond=None)[0]
    return X, max(np.hypot(*(proj(X, k) - m[k])) for k in ks)
def offs(X, m, k):
    """sideways move that puts X exactly on its mark at measured frame k (marks far outside the frame do not count)"""
    if m[k] is None or not (-60 < m[k][0] < 1264 and -40 < m[k][1] < 552): return None
    o, d = ray(m[k], k); return o + d * (X[1] - o[1]) / d[1] - X
# ---- the light room: an equirectangular picture of soft boxes around the crystal, painted here
wh, cr, pk, mg, dm, bl, pb, vi, cy, gn, rd, gd = [np.array(c, float) for c in ((3.0, 2.9, 3.1), (3.3, 2.75, 2.35), (2.3, .62, 1.35), (1.15, .012, .33), (.30, .004, .085), (.05, .20, 1.10), (.75, 1.45, 2.3), (.34, .03, 1.15), (.03, 1.25, 1.55), (.03, 1.15, .06), (1.2, .02, .06), (1.9, .85, .10))]
#        azimuth, elevation (degrees from straight ahead), half sizes, roll, colours a -> b, gain
BOX = [(-34, 10, 9, 13, 10, cr, wh, 1.), (-30, -17, 11, 8, -14, wh, pb, .95), (30, 14, 10, 9, 20, wh, cr, 1.05), (33, -14, 9, 12, -12, cr, pk, 1.), (4, 30, 13, 7, 4, pb, wh, .9), (-8, -31, 14, 7, -6, wh, cr, .95),
 (-17, 24, 7, 6, 20, gn, gn * .6, 1.), (17, 27, 5, 5, -10, cy, bl, 1.), (18, -25, 7, 6, 12, gn, cy, .9), (-22, -31, 5, 5, 0, cy, bl, .9), (-46, -6, 6, 13, 6, mg, pk, 1.), (47, 1, 6, 13, -5, mg, vi, 1.), (-50, 22, 9, 8, 0, bl, vi, 1.), (48, 25, 8, 9, 0, bl, pb, .8), (-47, -28, 9, 8, 0, vi, mg, 1.), (45, -28, 8, 8, 0, pk, mg, 1.),
 (-22, 1, 4.5, 6, 8, pk, mg, .8), (22, 1, 4.5, 6, -8, mg, pk, .9), (10, 18, 3.5, 5, 24, bl, vi, 1.), (-9, 17, 3, 4, -18, mg, rd, .9), (8, -17, 3.6, 4, 8, vi, mg, .9), (-10, -18, 4, 4, 18, gd, rd, .8),
 (-75, 0, 12, 30, 0, pk, wh, .8), (76, 4, 12, 30, 0, wh, pb, .8), (0, 58, 40, 9, 0, wh, pk, .8), (0, -58, 40, 9, 0, pk, vi, .8), (-120, 25, 5, 38, 12, wh, wh, 1.8), (128, 18, 4, 40, -10, wh, pb, 1.6), (180, 48, 30, 5, 0, wh, wh, 1.7), (170, -40, 34, 4, 5, pk, wh, 1.5), (-150, -12, 4, 26, 0, mg, pk, 1.6), (150, -5, 3, 22, 0, cr, gd, 1.2)]
def h2(x, y): v = np.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - np.floor(v)
def vn(x, y): i, j = np.floor(x), np.floor(y); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v
def fbm(x, y): return sum(vn(x * 2 ** k + 7.3 * k, y * 2 ** k + 3.1 * k) * .5 ** (k + 1) for k in range(5))
sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
def env(D):
    """light from direction D (..., 3)"""
    D = D / np.linalg.norm(D, axis=-1, keepdims=True); az = np.degrees(np.arctan2(D[..., 0], D[..., 1])); el = np.degrees(np.arcsin(np.clip(D[..., 2], -1, 1))); n = fbm(az * .06 + 9, el * .06 + 4); n2 = fbm(az * .22, el * .22 + 11)
    side = sm(28, -14, az + el * .3)[..., None]; r = np.hypot(az, el); c = np.array([.011, .0011, .0065]) * (1 - side) + np.array([.058, .0024, .021]) * side; c = c * (.55 + .9 * n)[..., None]; c = c + (np.array([.10, .003, .036]) * sm(-14, -40, az)[..., None] + np.array([.018, .008, .085]) * sm(9, 24, el)[..., None] * sm(-14, 14, az)[..., None] + np.array([.06, .003, .05]) * sm(-12, -26, el)[..., None]) * (.4 + 1.2 * n2)[..., None]
    c = c + np.array([.05, .006, .05]) * sm(60, 95, np.abs(az))[..., None]
    for a, e, w, h, ro, c0, c1, g in BOX:
        da = (az - a + 180) % 360 - 180; k = np.cos(np.radians(e)); x = da * k; y = el - e; q = math.radians(ro); u, v = (x * math.cos(q) + y * math.sin(q)) / w, (y * math.cos(q) - x * math.sin(q)) / h; d = (np.abs(u) ** 5 + np.abs(v) ** 5) ** .2 + (n2 - .5) * .22 + (n - .5) * .35
        m = sm(1.16, .66, d) * (.42 + .75 * sm(1., .0, np.hypot(u + .25, v - .2)) + .55 * (n2 - .5)); t = sm(-.7, .8, u * .8 + v * .5 + (n - .5) * 1.6)[..., None]; c = c * (1 - sm(1.16, .66, d))[..., None] + (c0 * (1 - t) + c1 * t) * (m * g)[..., None]
    return c
def bake(p, w=4096):
    h = w // 2; u = (np.arange(w) + .5) / w; v = (np.arange(h) + .5) / h; ph = -(u - .5) * 2 * np.pi; th = (v - .5) * np.pi; T, P = np.meshgrid(th, ph, indexing='ij'); im = env(np.stack([np.cos(T) * np.cos(P), np.cos(T) * np.sin(P), np.sin(T)], -1)).astype('f4')[::-1]
    import OpenEXR; OpenEXR.File({'compression': OpenEXR.ZIP_COMPRESSION, 'type': OpenEXR.scanlineimage}, {'RGB': np.ascontiguousarray(im)}).write(p)
# ---- marks: corner -> (642, 656, 670); None = out of frame
_ = None
def S(name, V, F, T=.35, sh=.72, y0=-1.2, st='clean', w=14., col=None, bev=.014, ior=1.50, ext=None): return dict(name=name, V=V, F=F, T=T, sh=sh, y0=y0, st=st, w=w, col=col or {}, bev=bev, ior=ior, ext=ext or {})
SOL = [
 S('A', dict(a=((500, 161), (514, 157), (541, 143)), b=((523, 225), (561, 242), (632, 261)), c=((640, 378), (722, 408), (850, 452)), e=((752, 520), (862, 532), (1060, 560)), f=((562, 165), (603, 128), (665, 57)), m=((597, 240), (640, 200), (725, 150)), n=((630, 322), (700, 310), (800, 255)), o=((690, 380), (780, 375), (950, 372)), p=((790, 520), (900, 530), (1120, 530)), r=((600, 137), (650, 85), (742, 15)), s=((655, 250), (727, 218), (838, 122)), t=((700, 345), (800, 340), (935, 252)), u=((820, 540), (950, 560), (1180, 580))),
   dict(win='a b c e p o n m f', dark='f m n g', bri='f g n o p u t s r'), T=.62, sh=.80, st='A', bev=.018),
 S('T', dict(a=((459, -30), (452, -40), (432, -50)), b=((462, 105), (460, 80), (445, 38)), c=((498, 151), (512, 141), (535, 118)), d=((575, 128), (603, 100), (655, 34)), e=((548, 62), (560, 64), (590, 10)), f=((505, -30), (500, -40), (500, -60)), g=((625, 106), (685, 47), (790, -66)), h=((520, -30), (612, -40), (700, -130))), dict(win='a b c d e f', bri='f e d g h'), T=.55, sh=.78, st='T', bev=.018),
 S('K', dict(a=((497, 163), (512, 160), (539, 146)), b=((560, 141), (600, 111), (665, 46)), c=((628, 109), (688, 50), (795, -60)), d=((626, 101), (684, 41), (788, -72)), e=((558, 131), (596, 101), (657, 36)), f=((499, 156), (514, 153), (541, 139))), dict(a='a b c d e f'), T=.12, sh=.7, y0=-1.5, st='rod', bev=.010),
 S('B', dict(a=((133, 112), (20, 122), _), b=((250, 190), (200, 205), (88, 252)), c=((342, 300), (332, 362), (312, 450)), d=((293, 345), (268, 427), _), e=((262, 290), (240, 400), _), f=((165, 162), (120, 237), (0, 355)), g=((250, 215), (178, 250), (52, 322)), h=((300, 290), (270, 335), (212, 425)), i=((318, 322), (302, 395), _)), dict(left='a g h i d e f', bri='a b c i h g'), T=.55, sh=.78, st='B', bev=.016),
 S('C', dict(a=((335, 322), (323, 387), (322, 478)), b=((365, 308), (365, 355), (352, 447)), c=((480, 403), (540, 468), _), d=((640, 530), (740, 625), _), e=((640, 580), (735, 700), _), f=((505, 465), (548, 548), _), g=((350, 335), (345, 378), (338, 470)), h=((492, 440), (545, 512), _)), dict(up='b c d h g', lo='g h d e f a', cap='a b g'), T=.42, sh=.78, st='C', bev=.013),
 S('St', dict(a=((424, 208), (434, 230), (420, 270)), b=((429, 212), (440, 234), (427, 275)), c=((345, 308), (334, 368), (320, 462)), d=((314, 332), (320, 392), (302, 508)), e=((306, 330), (310, 388), (290, 500)), f=((336, 300), (324, 358), (308, 452))), dict(a='a b c d e f'), T=.10, sh=.6, y0=-1.6, st='rod', bev=.009),
 S('D', dict(a=((-80, 78), (-300, 60), _), b=((372, 40), (285, -32), _), c=((352, -40), (262, -110), _), d=((-80, -90), (-300, -140), _), e=((140, -10), (-20, -60), _)), dict(lo='a b c e', up='a e c d'), T=.7, sh=.8, y0=-2.2, st='ice', bev=.016),
 S('D2', dict(a=((-60, 190), (-190, 190), _), b=((60, 147), (-60, 140), _), c=((117, 133), (10, 106), _), d=((137, 74), (48, 38), _), e=((100, 58), (10, 10), _), f=((-60, 60), (-190, 20), _), g=((50, 95), (-60, 60), _)), dict(x='a b c g f', y='c d e f g'), T=.6, sh=.8, y0=-2.2, st='ice', bev=.014),
 S('Z', dict(a=((135, 112), (20, 122), _), b=((187, 80), (80, 69), _), c=((280, 118), (228, 110), (120, 122)), d=((291, 132), (240, 126), (130, 150)), e=((270, 142), (213, 150), (118, 184)), f=((283, 172), (232, 178), (126, 202)), g=((252, 190), (203, 206), (86, 250)), h=((200, 130), (120, 128), _)), dict(up='a b c d h', lo='a h d e f g'), T=.45, sh=.8, st='smoke', bev=.010),
 S('G1', dict(a=((245, 45), (180, 42), (22, 30)), b=((275, 78), (206, 49), (50, 38)), c=((342, 131), (304, 121), (215, 104)), d=((335, 130), (292, 123), (212, 132)), e=((262, 82), (188, 76), (75, 92))), dict(a='a b c d e'), T=.2, sh=.72, st='clean'),
 S('G1b', dict(a=((236, 40), (176, 10), (40, -5)), b=((282, 78), (204, 44), (110, 40)), c=((344, 132), (308, 122), (217, 104)), d=((276, 82), (198, 47), (105, 45))), dict(a='a b c d'), T=.10, sh=.6, y0=-1.4, st='rod', bev=.009),
 S('G2', dict(a=((305, 40), (263, 28), (206, 48)), b=((368, 92), (342, 81), (282, 90)), c=((384, 118), (356, 108), (303, 126)), d=((347, 124), (322, 116), (245, 124)), e=((325, 92), (292, 86), (224, 92))), dict(a='a b c d e'), T=.24, sh=.74, st='clean'),
 S('G3', dict(a=((348, 125), (323, 117), (246, 126)), b=((385, 119), (357, 109), (304, 127)), c=((397, 148), (380, 153), (339, 166)), d=((340, 128), (309, 134), (224, 134))), dict(a='a b c d'), T=.2, sh=.74, st='clean'),
 S('SA', dict(a=((325, 5), (278, -8), (212, 8)), b=((352, 10), (330, 10), (290, -4)), c=((400, 75), (392, 78), (345, 50)), d=((427, 134), (418, 130), (392, 119)), e=((384, 96), (352, 78), (292, 68))), dict(a='a b c d e'), T=.22, sh=.6, st='spike', bev=.010),
 S('SB', dict(a=((350, -20), (322, -20), (258, -20)), b=((372, 8), (352, 10), (300, 10)), c=((424, 112), (402, 84), (350, 62)), d=((388, 82), (380, 80), (312, 46))), dict(a='a b c d'), T=.18, sh=.6, y0=-1., st='spike', bev=.010),
 S('U', dict(a=((368, -20), (345, -20), (300, -20)), b=((432, -20), (426, -20), (402, -30)), c=((440, 60), (440, 62), (412, 30)), d=((449, 112), (444, 97), (421, 63)), e=((400, 62), (396, 58), (350, 38))), dict(a='a b c d e'), T=.4, sh=.75, y0=-.8, st='slab'),
 S('W1', dict(a=((362, 154), (368, 212), (254, 190)), b=((388, 158), (398, 197), (326, 190)), c=((417, 197), (414, 220), (402, 254)), d=((380, 217), (388, 241), (374, 273)), e=((354, 201), (364, 234), (292, 246))), dict(a='a b c d e'), T=.24, sh=.74, w=20, st='clean'),
 S('W1b', dict(a=((398, 222), (386, 243), (384, 270)), b=((420, 200), (414, 222), (400, 250)), c=((428, 212), (426, 236), (418, 280)), d=((400, 236), (402, 260), (396, 306))), dict(a='a b c d'), T=.16, sh=.72, st='clean', bev=.009),
 S('V', dict(a=((330, 232), (310, 265), (348, 368)), b=((350, 204), (340, 234), (366, 322)), c=((372, 216), (372, 241), (380, 330)), d=((348, 230), (330, 266), (362, 366))), dict(a='a b c d'), T=.14, sh=.7, w=24, st='clean', bev=.008),
 S('W2', dict(a=((432, 205), (448, 239), (438, 270)), b=((490, 255), (518, 281), (545, 317)), c=((501, 284), (518, 290), (581, 347)), d=((466, 304), (440, 286), (480, 346)), e=((398, 262), (428, 270), (455, 332)), f=((410, 236), (432, 255), (418, 311))), dict(a='a b c d e f'), T=.28, sh=.74, w=20, st='rain'),
 S('W2b', dict(a=((470, 306), (442, 289), (476, 349)), b=((500, 288), (518, 292), (582, 349)), c=((512, 325), (522, 332), (610, 401)), d=((468, 312), (478, 312), (560, 392))), dict(a='a b c d'), T=.2, sh=.74, w=20, st='clean'),
 S('W3', dict(a=((400, 278), (437, 295), (566, 393)), b=((432, 288), (472, 310), (601, 410)), c=((466, 306), (512, 346), (582, 462)), d=((468, 318), (514, 362), (560, 501)), e=((436, 326), (478, 386), (525, 505)), f=((400, 316), (440, 380), (484, 470)), g=((384, 296), (412, 362), (492, 444))), dict(a='a b c d e f g'), T=.32, sh=.76, w=20, st='clean'),
 S('W3b', dict(a=((396, 236), (440, 285), (490, 300)), b=((428, 210), (420, 306), (500, 330)), c=((400, 260), (394, 334), (452, 380)), d=((380, 282), (377, 346), (440, 366))), dict(a='a b c d'), T=.14, sh=.7, w=26, st='clean', bev=.009),
 S('WB', dict(a=((523, 225), (561, 242), (632, 261)), b=((572, 263), (622, 279), (706, 291)), c=((640, 330), (706, 338), (830, 352)), d=((700, 392), (790, 392), (962, 416)), e=((632, 336), (708, 357), (846, 392)), f=((560, 270), (596, 272), (690, 306))), dict(a='a b c d e f'), T=.16, sh=.7, y0=-1.8, st='white', bev=.010),
 S('N1', dict(a=((500, 227), (525, 243), (588, 279)), b=((558, 306), (612, 312), (700, 352)), c=((700, 490), (788, 505), (930, 548)), d=((690, 500), (770, 515), (900, 560)), e=((548, 318), (600, 322), (686, 362))), dict(a='a b c d e'), T=.13, sh=.6, y0=-1.6, st='spike', bev=.009),
 S('N2', dict(a=((495, 262), (533, 304), (584, 344)), b=((512, 290), (556, 338), (640, 420)), c=((541, 362), (582, 392), (702, 512)), d=((524, 330), (560, 372), (650, 462))), dict(a='a b c d'), T=.13, sh=.6, st='clean', bev=.009),
 S('N3', dict(a=((520, 262), (606, 358), (690, 408)), b=((600, 380), (640, 388), (740, 460)), c=((720, 510), (772, 515), (900, 580)), d=((700, 520), (740, 520), (850, 590)), e=((580, 372), (622, 392), (712, 466))), dict(a='a b c d e'), T=.16, sh=.6, st='spike', bev=.009),
 S('N4', dict(a=((505, 352), (552, 396), (636, 468)), b=((542, 388), (590, 436), (690, 500)), c=((622, 452), (690, 512), (800, 590)), d=((600, 452), (640, 505), (740, 590)), e=((530, 400), (584, 450), (672, 520))), dict(a='a b c d e'), T=.18, sh=.6, st='spike', bev=.009),
 S('N5', dict(a=((548, 379), (600, 419), (694, 476)), b=((600, 405), (660, 440), (770, 495)), c=((720, 500), (790, 530), (900, 600)), d=((690, 520), (740, 540), (850, 620)), e=((590, 425), (640, 462), (740, 525))), dict(a='a b c d e'), T=.18, sh=.6, st='spike', bev=.009),
 S('N6', dict(a=((612, 322), (652, 345), (742, 343)), b=((650, 350), (684, 364), (792, 380)), c=((720, 430), (780, 450), (900, 490)), d=((700, 440), (740, 450), (860, 490)), e=((640, 362), (672, 376), (770, 396))), dict(a='a b c d e'), T=.15, sh=.6, st='spike', bev=.009),
 S('N7', dict(a=((636, 376), (756, 455), _), b=((660, 420), (800, 500), _), c=((700, 520), (840, 600), _), d=((636, 520), (770, 600), _), e=((638, 440), (762, 500), _)), dict(a='a b c d e'), T=.25, sh=.7, st='ice', bev=.010),
 S('H1', dict(a=((545, 398), (590, 470), _), b=((585, 432), (640, 500), _), c=((625, 500), (700, 600), _), d=((540, 540), (590, 650), _), e=((478, 520), (505, 620), _), f=((512, 440), (545, 515), _), g=((550, 455), (600, 535), _)), dict(x='a b c d g', y='a g d e f'), T=.6, sh=.8, y0=-1.4, st='ice', bev=.012),
]
GEM = [dict(m=((800, 262), (911, 235), _), r=.17, y0=-3.2, k=1), dict(m=((985, 5), (870, -30), _), r=.62, y0=-.4, k=2), dict(m=((1195, 74), _, _), r=.46, y0=-1.5, k=3), dict(m=((700, 14), (775, -6), _), r=.18, y0=-1., k=4), dict(m=((1080, 300), _, _), r=.10, y0=-3.4, k=5), dict(m=(_, (1040, 60), _), r=.13, y0=.5, k=6)]
LUT = [None]; MOVE = 1.6; NC = 2200
def look(D):
    """env() from a small table: the search needs hundreds of thousands of samples"""
    if LUT[0] is None: u = (np.arange(1440) + .5) / 1440 * 2 * np.pi - np.pi; v = (np.arange(720) + .5) / 720 * np.pi - np.pi / 2; T, A = np.meshgrid(v, u, indexing='ij'); LUT[0] = env(np.stack([np.cos(T) * np.sin(A), np.cos(T) * np.cos(A), np.sin(T)], -1))
    D = D / np.linalg.norm(D, axis=-1, keepdims=True); return LUT[0][np.clip(((np.arcsin(np.clip(D[..., 2], -1, 1)) / np.pi + .5) * 720).astype(int), 0, 719), np.clip(((np.arctan2(D[..., 0], D[..., 1]) / np.pi + 1) * 720).astype(int), 0, 1439)]
def refr(d, n, eta):
    c = -(d * n).sum(-1, keepdims=True); k = 1 - eta * eta * (1 - c * c); return np.where(k > 0, eta * d + (eta * c - np.sqrt(np.maximum(k, 0))) * n, d - 2 * (d * n).sum(-1, keepdims=True) * n), k[..., 0] > 0
def nrm(v): return v / np.linalg.norm(v, axis=-1, keepdims=True)
def main():
    import cv2; ref = {}; have = os.path.isdir(ROOT + '/work/ref/full'); keep = {}
    out = dict(cam=[], sol=[], gem=[]); p = ROOT + '/assets/gen/shards.json'
    if os.path.exists(p): keep = {(q['name'], k): v for q in json.load(open(p))['sol'] for k, v in q['col'].items()}
    if have:
        L = list(range(465, 516)) + list(range(632, 861))
        for k, f in enumerate(FR): im = cv2.imread(ROOT + '/work/ref/full/%05d.jpg' % L.index(f))[..., ::-1] / 255.; ref[k] = np.where(im < .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4)
    for f in np.arange(630, 693.5, .5): c = cam(f)[0]; out['cam'].append([float(f), *map(float, c[:3]), *map(float, basis(c).ravel())])
    r = np.random.RandomState(3); th = r.rand(NC) * 6.2832; am = np.sqrt(r.rand(NC)) * .85; E = []; got = {}
    for s in SOL:
        P = {k: tri(m, s['y0'], s['w']) for k, m in s['V'].items()}; off = {k: [offs(v[0], s['V'][k], q) for q in range(3)] for k, v in P.items()}; err = max(v[1] for v in P.values()); P = {k: v[0] for k, v in P.items()}
        if s['name'] == 'A': P['g'] = P['n'] * .52 + P['s'] * .48 + [0, -.04, 0]
        if s['name'] == 'A': off['g'] = [None] * 3
        ks = list(P); mv = []
        for q in range(3): a_ = [off[k][q] for k in ks]; g_ = [x for x in a_ if x is not None]; me = np.mean(g_, 0) if g_ else np.zeros(3); mv.append([(x if x is not None else me).tolist() for x in a_])
        V = np.array([P[k] for k in ks]); ce = V.mean(0); C0 = CF[1][0]; dv = nrm(ce - C0)
        for g in {'A': 'f m n o p', 'B': 'g h i', 'C': 'g h', 'D': 'e', 'D2': 'g', 'Z': 'h', 'H1': 'g', 'T': 'd e f'}.get(s['name'], '').split(): V[ks.index(g)] -= dv * s['T'] * .42           # ridges stand towards the camera
        B = V + (ce - V) * (1 - s['sh']) * np.array([1, 0, 1]) + dv * s['T']; fs = {}; col = {}; tl = {}
        nf, nb = {}, {}
        for fn, vs in s['F'].items():
            ix = [ks.index(v) for v in vs.split()]; fs[fn] = ix; c = V[ix].mean(0); u = nrm(np.linalg.svd(V[ix] - c)[2][2]); u = u if u[1] < 0 else -u; b = nrm(np.linalg.svd(B[ix] - B[ix].mean(0))[2][2]); b = b if b[1] < 0 else -b
            tg = []
            for k in range(3):
                q = np.array([proj(V[i], k) for i in ix]); q = q.mean(0) + (q - q.mean(0)) * .7
                if not have: tg.append(keep.get((s['name'], fn), [None] * 3)[k]); continue
                im = ref[k]; z = im.shape[1] / 1204; m = np.zeros(im.shape[:2], 'u1'); cv2.fillPoly(m, [np.int32(q * z)], 1); tg.append([float(v) for v in np.median(im[m > 0], axis=0)] if m.sum() > 60 else None)
            col[fn] = tg; T = np.stack([np.cos(th) * am, np.zeros(NC), np.sin(th) * am], 1); T[0] = 0; ck = [None] * 3; ak = [None] * 3; n2 = nrm(b + T)
            for k in range(3):
                if tg[k] is None: continue
                acc = 0.
                for jx, jz in ((0, 0), (.05, 0), (-.05, 0), (0, .05), (0, -.05)):
                    d = nrm(c - CF[k][0] + np.array([jx * 6, 0, jz * 6]))[None]; d1, _k = refr(d, u[None], 1 / s['ior']); d2, ok = refr(np.repeat(d1, NC, 0), n2, s['ior']); acc = acc + np.where(ok[:, None], look(d2), .02) / 5
                t = np.array(tg[k]) * 1.35; e = np.abs(np.log(acc + .02) - np.log(t + .02)).sum(1) + 1.1 * np.abs(acc / (acc.sum(1, keepdims=True) + .02) - t / (t.sum() + .02)).sum(1); ck[k] = e + .12 * am; ak[k] = acc
            # one tilt per measured frame, joined by the cheapest path: the picture in the facet slides as the camera passes
            nf[fn] = u.tolist(); c0_ = [np.zeros(NC) if x is None else x for x in ck]; D01 = MOVE * np.hypot(T[:, None, 0] - T[None, :, 0], T[:, None, 2] - T[None, :, 2]); a1 = c0_[0][:, None] + D01; j0 = a1.argmin(0); f1 = a1.min(0) + c0_[1]; a2 = f1[:, None] + D01; j1 = a2.argmin(0); f2 = a2.min(0) + c0_[2]; k2 = int(f2.argmin()); k1 = int(j1[k2]); k0 = int(j0[k1]); tl[fn] = [T[i].tolist() for i in (k0, k1, k2)]; nb[fn] = [nrm(b + T[i]).tolist() for i in (k0, k1, k2)]; cost = f2; j = k2; got[(s['name'], fn)] = [None if ck[i] is None else np.round(ak[i][q], 2).tolist() for i, q in enumerate((k0, k1, k2))]; E.append((s['name'], fn, round(float(cost[j]), 2), round(err, 1), round(float(ce[1]), 2)))
        out['sol'].append(dict(mv=mv, name=s['name'], V=V.tolist(), B=B.tolist(), F=fs, tilt=tl, nf=nf, nb=nb, col=col, st=s['st'], bev=s['bev'], ior=s['ior']))
    for g in GEM: X, e = tri(g['m'], g['y0'], 20.); out['gem'].append(dict(p=X.tolist(), r=g['r'], k=g['k'])); E.append(('gem', g['k'], round(e, 1), np.round(X, 2).tolist()))
    json.dump(out, open(p, 'w')); [print(*e, 'want', [None if c is None else [round(1.35 * v, 2) for v in c] for c in next(z for z in out['sol'] if z['name'] == e[0])['col'][e[1]]], 'got', got[(e[0], e[1])]) if '-v' in sys.argv and (e[0], e[1]) in got else print(*e) for e in E]
    if '-env' in sys.argv or not os.path.exists(ROOT + '/assets/gen/shard_env.exr'): bake(ROOT + '/assets/gen/shard_env.exr')
if __name__ == '__main__': main()
