"""Paint the four stained-glass wings of the garden butterfly (all drawn in code) -> assets/gen/gwing_{ff,fh,nf,nh}.png (rgba) + _aux.png (streak, bright lead lines, panel dome).
Drawing space: a 620 x 606 board, y down, wings as they sit on the flower; hinge at (535, 445).  ff/fh = pair behind, nf/nh = pair in front."""
import numpy as np, cv2, os, sys
from concurrent.futures import ProcessPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O = ROOT + '/assets/gen/'; HG = np.array([535., 445.]); K = 6.
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
L = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
C = {k: np.array(c, float) for k, c in dict(teal=(.03, .78, .66), mint=(.50, .95, .82), white=(.96, .62, .72), pink=(.92, .13, .42), mag=(.80, .006, .24), rose=(.72, .01, .09), wine=(.10, .003, .040), vio=(.22, .03, .40), blue=(.10, .24, .72), amb=(.90, .20, .022), brown=(.20, .022, .012), red=(.55, .008, .02), dark=(.07, .006, .03)).items()}
W = dict(
 ff=dict(box=(160, 208, 550, 455), out=[(168, 234), (174, 222), (190, 215), (215, 216), (260, 231), (310, 256), (352, 289), (390, 325), (450, 375), (505, 420), (540, 446), (480, 442), (420, 440), (350, 438), (300, 436), (262, 430), (243, 418), (233, 398), (225, 366), (212, 326), (190, 286), (173, 252)],
   veins=[[(182, 224), (250, 240), (308, 267), (360, 308), (400, 345), (535, 445)], [(347, 305), (270, 262), (174, 241)], [(350, 318), (270, 281), (184, 262)], [(347, 330), (270, 303), (194, 288)], [(342, 343), (275, 330), (208, 316)], [(345, 356), (285, 353), (218, 346)], [(366, 372), (295, 376), (225, 373)], [(385, 404), (300, 409), (233, 404)], [(350, 300), (352, 318), (341, 343), (352, 362), (385, 385), (535, 445)], [(385, 385), (384, 404), (400, 430)]],
   pan=[((215, 220), 'mag pink pink', 0), ((255, 248), 'pink mint teal', 0), ((250, 263), 'white mint teal', 0), ((250, 282), 'pink white teal', 0), ((250, 308), 'pink white mint', 0), ((260, 338), 'pink white mint', 1), ((270, 364), 'mag pink white', 1), ((280, 392), 'mag mag pink', 0), ((300, 423), 'rose pink pink', 0), ((370, 340), 'red mag pink', 0), ((430, 415), 'red rose mag', 0)], green=[(350, 312), (352, 330)]),
 fh=dict(box=(198, 405, 550, 582), out=[(238, 414), (222, 420), (210, 440), (206, 465), (210, 495), (222, 526), (246, 552), (280, 569), (318, 575), (350, 566), (400, 545), (470, 500), (520, 465), (537, 446), (470, 440), (400, 436), (330, 432), (280, 424)],
   veins=[[(216, 438), (255, 436), (300, 440), (360, 446), (535, 446)], [(207, 472), (250, 466), (305, 463), (350, 452)], [(305, 463), (258, 486), (212, 505)], [(305, 463), (330, 480), (300, 506), (262, 520), (230, 536)], [(330, 480), (370, 490), (320, 530), (266, 562)], [(370, 490), (420, 490), (360, 540), (322, 573)], [(330, 480), (430, 462), (535, 448)]],
   pan=[((260, 428), 'mag mint mint', 0), ((250, 450), 'pink mint teal', 0), ((255, 476), 'wine vio pink', 0), ((255, 502), 'pink white teal', 1), ((275, 530), 'pink white white', 1), ((320, 550), 'mag pink pink', 0), ((390, 540), 'red mag mag', 0), ((400, 455), 'rose mag mag', 0)], green=[(305, 463), (318, 471), (290, 468)]),
 nf=dict(box=(360, 128, 550, 455), out=[(405, 136), (396, 146), (390, 165), (391, 195), (392, 225), (390, 255), (386, 290), (381, 325), (370, 356), (420, 400), (500, 440), (536, 447), (536, 415), (528, 370), (517, 320), (503, 268), (483, 216), (457, 174), (428, 145)],
   veins=[[(408, 147), (446, 180), (474, 222), (491, 268), (505, 320), (517, 372), (530, 440)], [(489, 262), (455, 222), (424, 196), (391, 184)], [(489, 266), (455, 240), (424, 221), (392, 213)], [(488, 270), (464, 262), (428, 254), (391, 250)], [(488, 270), (469, 288), (468, 320), (484, 372), (532, 445)], [(468, 294), (430, 288), (387, 287)], [(470, 332), (430, 312), (384, 312)], [(476, 352), (440, 338), (384, 332)]],
   pan=[((405, 165), 'white teal teal', 0), ((425, 210), 'white mint teal', 0), ((420, 237), 'pink white teal', 0), ((425, 270), 'pink white mint', 1), ((425, 300), 'mag pink white', 1), ((425, 325), 'mag mag pink', 0), ((440, 380), 'red mag mag', 0), ((485, 320), 'red rose mag', 0), ((470, 200), 'rose mag pink', 0)], green=[(489, 268), (481, 276), (492, 258)]),
 nh=dict(box=(322, 328, 550, 566), out=[(382, 347), (400, 337), (430, 336), (463, 347), (490, 378), (510, 414), (537, 444), (520, 462), (490, 480), (455, 502), (415, 528), (375, 552), (347, 560), (332, 545), (328, 515), (333, 480), (342, 445), (352, 410), (365, 372)],
   veins=[[(537, 445), (500, 428), (472, 407), (438, 374), (399, 339)], [(472, 407), (428, 386), (368, 364)], [(472, 407), (468, 375), (440, 337)], [(508, 432), (503, 395), (480, 362)], [(472, 407), (450, 424), (420, 432), (385, 424), (349, 420)], [(420, 432), (392, 452), (336, 474)], [(420, 432), (440, 456), (490, 452), (537, 446)], [(440, 456), (400, 484), (330, 512)], [(528, 452), (440, 494), (340, 552)], [(462, 416), (460, 436), (468, 453)], [(488, 420), (484, 436), (489, 452)], [(400, 484), (372, 500), (332, 533)]],
   pan=[((410, 362), 'amb brown brown', 0), ((385, 352), 'amb brown brown', 0), ((390, 385), 'amb brown brown', 0), ((440, 358), 'amb brown brown', 0), ((478, 390), 'amb brown amb', 0), ((500, 410), 'amb amb amb', 0), ((390, 405), 'red dark dark', 0), ((380, 440), 'rose wine wine', 0), ((445, 440), 'amb brown rose', 0), ((475, 435), 'amb amb red', 0), ((500, 440), 'amb red amb', 0), ((390, 468), 'mag pink teal', 1), ((350, 505), 'mag vio teal', 1), ((440, 475), 'red mag vio', 0), ((440, 505), 'red mag pink', 0)], green=[(420, 432), (411, 437), (428, 442)]))
def curve(p, n=80):
    from scipy.interpolate import CubicSpline
    p = np.asarray(p, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)]; return CubicSpline(d, p, axis=0)(np.linspace(0, d[-1], n)) if len(p) > 2 else np.linspace(p[0], p[1], n)
def loop(p, n=700):
    from scipy.interpolate import PchipInterpolator
    p = np.asarray(p, float); q = np.r_[p[-3:], p, p[:3]]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; g = np.linspace(d[3], d[3 + len(p)], n); s = np.stack([PchipInterpolator(d, q[:, i])(g) for i in (0, 1)], 1); k = np.exp(-.5 * (np.arange(-12, 13) / 5.) ** 2); k /= k.sum(); return np.stack([np.convolve(np.r_[s[-12:, i], s[:, i], s[:12, i]], k, 'valid') for i in (0, 1)], 1)
def bake(k):
    cv2.setNumThreads(2); w = W[k]; x0, y0, x1, y1 = w['box']; S = (int((x1 - x0) * K), int((y1 - y0) * K)); px = lambda p: (np.asarray(p, float) - [x0, y0]) * K; rng = np.random.RandomState(5); cov = np.zeros((S[1], S[0]), 'u1'); cv2.fillPoly(cov, [np.int32(px(loop(w['out'])) * 16)], 255, cv2.LINE_AA, 4)
    yy, xx = np.mgrid[:S[1], :S[0]].astype('f4'); x, y = xx / K + x0, yy / K + y0; r = np.hypot(x - HG[0], y - HG[1]); inn = cov > 127; rim = cv2.distanceTransform(inn.astype('u1'), cv2.DIST_L2, 5) / K; v = np.zeros_like(cov)
    for p in w['veins']:                       # veins that end near the rim run on into it
        q = curve(p)
        for e, a_ in ((0, 1), (-1, -2)):
            t = np.int32(px(q[e])); d_ = q[e] - q[a_]; d_ /= np.linalg.norm(d_) + 1e-9
            if not (0 <= t[0] < S[0] and 0 <= t[1] < S[1]) or rim[t[1], t[0]] < 13: q = np.r_[q, [q[-1] + d_ * 14]] if e else np.r_[[q[0] + d_ * 14], q]
        cv2.polylines(v, [np.int32(px(q))], False, 1, 2)
    dv = np.minimum(cv2.distanceTransform(1 - v, cv2.DIST_L2, 5) / K, rim - 1.6); lwm = 3.3 if k[0] == 'n' else 2.8
    def cl(sg): c = cv2.resize(cv2.GaussianBlur(rng.rand(S[1] // 6 + 1, S[0] // 6 + 1).astype('f4'), (0, 0), sg * K / 6), S, interpolation=cv2.INTER_CUBIC); return (c - c.min()) / np.ptp(c)
    cloud, nz = cl(6.), cl(3.); n, lab, st, _ = cv2.connectedComponentsWithStats(((dv > lwm) & inn).astype('u1'), connectivity=4); keep = [i for i in range(1, n) if st[i, 4] > 500]; big = np.isin(lab, keep); _, li = cv2.distanceTransformWithLabels(1 - big.astype('u1'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); lut = np.zeros(li.max() + 1, int); lut[li[big]] = lab[big]; core0 = big; lab = lut[li]
    c = np.ones((S[1], S[0], 3), 'f4') * C['wine'].astype('f4'); dots = np.zeros((S[1], S[0]), 'f4')
    for i in keep:
        M = lab == i; core = M & core0; m = np.array([x[core].mean(), y[core].mean()]); hit = [z for z in w['pan'] if lab[tuple(np.int32(px(z[0]))[::-1])] == i]; z = hit[0] if hit else min(w['pan'], key=lambda q: np.hypot(*(np.array(q[0]) - m))); cols, dt = z[1].split(), z[2]
        a, b = np.percentile(r[core], [3, 97]); u = np.clip((r[M] - a) / max(b - a, 1e-3), 0, 1) + .22 * (nz[M] - .5); c0, c1, c2 = (C[q] for q in cols); q = L(L(c0 * np.ones((M.sum(), 3)), c1, sm(.0, .50, u)), c2, sm(.55, .92, u)); wd = dv[core].max(); ed = 1 - sm(.0, min(5., wd * .9), dv[M] - lwm); am = 'amb' in cols or 'brown' in cols or 'dark' in cols
        q = L(q, (C['brown'] if am else C['mag']) * .8 + q * .2, ed * .55 * (1 - .5 * sm(.6, 1., u))); c[M] = q
        if dt:
            for ro in np.arange(a + (b - a) * .30, b - (b - a) * .20, 5.2):
                C_ = core & (np.abs(r - ro) < .4) & (dv > wd * .5)
                if C_.sum() < 3 or rng.rand() < .2: continue
                Y, X = np.where(C_); j = rng.randint(len(Y)); R = rng.uniform(1.1, 2.3); cv2.circle(dots, (int(X[j]), int(Y[j])), int(R * K), 1., 4, cv2.LINE_AA); cv2.circle(dots, (int(X[j]), int(Y[j])), max(int(R * K / 3), 1), .5, -1, cv2.LINE_AA)
    sv = np.clip(.5 + (cv2.GaussianBlur(cv2.warpPolar(np.random.RandomState(3).rand(1500, 160).astype('f4'), S, tuple(float(q) for q in px(HG + [30, 0])), 420 * K, cv2.WARP_INVERSE_MAP), (0, 0), 5) - .5) * 7, 0, 1); c = c * (.78 + .14 * sv + .44 * cloud)[..., None]; c = L(c, C['wine'], np.clip(dots, 0, 1) * .65)
    lead = 1 - sm(lwm - .45, lwm + .35, dv); hi = np.exp(-((dv - lwm - .95) / .55) ** 2) * (.25 + .75 * sm(.35, .7, nz)) + .75 * np.exp(-((rim - .9) / .5) ** 2); c = L(c, np.array([.085, .003, .038]), lead * .97); c = L(c, C['amb'] if k == 'nhx' else np.array([1., .45, .60]), np.clip(hi * 1.25, 0, 1) * inn * .85); g = np.zeros(S[::-1], 'f4')
    for p in w['green']: q = px(p); g += np.exp(-((xx - q[0]) ** 2 + (yy - q[1]) ** 2) / (3.2 * K) ** 2)
    c = L(c, np.array([.25, .85, .18]), np.clip(g, 0, 1) * np.clip(hi * 1.6, 0, 1)); dome = np.clip(1 - np.exp(-np.clip(dv - lwm + .4, 0, 99) / 2.4), 0, 1)
    cv2.imwrite(O + f'gwing_{k}.png', np.uint8(np.clip(np.dstack([np.clip(c[..., ::-1], 0, 1) ** (1 / 2.2), cov / 255.]), 0, 1) * 255), [16, 1]); cv2.imwrite(O + f'gwing_{k}_aux.png', np.uint8(np.dstack([dome, np.clip(hi, 0, 1), sv]) * 255), [16, 1]); return k, len(keep)
if __name__ == '__main__':
    os.makedirs(O, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: print(list(ex.map(bake, W)))
    if len(sys.argv) > 1:                      # preview: the four wings stacked as they sit in the shot
        im = np.zeros((606, 620, 3))
        for k in ('fh', 'ff', 'nf', 'nh'):
            a = cv2.imread(O + f'gwing_{k}.png', -1) / 255.; x0, y0, x1, y1 = W[k]['box']; a = cv2.resize(a, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); s = im[y0:y1, x0:x1]; s[:] = s * (1 - a[..., 3:]) + a[..., :3] * a[..., 3:]
        r = cv2.imread(ROOT + '/work/ref/a/00540.jpg'); k = 1280 / 1204; r = cv2.resize(r[int(60 * k):int(490 * k), int(440 * k):int(880 * k)], (620, 606), interpolation=cv2.INTER_CUBIC); cv2.imwrite(sys.argv[1], cv2.resize(np.hstack([np.uint8(im * 255), r])[120:], None, fx=1.5, fy=1.5))
