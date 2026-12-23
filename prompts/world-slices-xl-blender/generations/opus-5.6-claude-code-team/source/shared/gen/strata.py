"""Paints real-looking strata sections (system Python). colour jpg + 16-bit relief png. python strata.py jp|eg  -> countries/<cc>/assets/face_*.{jpg,png}
relief png: 0..65535 -> -2..+2 m (out of the wall positive)"""
import sys, os, math, numpy as np, cv2
from scipy.spatial import cKDTree
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [ROOT + "/shared"]
from a2np import ss, lerp, fbm
def inoise(h, w, cx, cy, o=5, seed=0, gain=.5):
    """fast fbm image, feature size cx, cy in pixels, about -1..1"""
    out = np.zeros((h, w), np.float32); a, tot = 1., 0.; rng = np.random.default_rng(seed)
    for i in range(o):
        gw, gh = int(math.ceil(w / cx)) + 4, int(math.ceil(h / cy)) + 4
        if cx < 1.2 and cy < 1.2 and tot > 0: break
        gw, gh = min(gw, w), min(gh, h); g = rng.normal(0, .5, (gh, gw)).astype(np.float32); W, HH = int((gw - 3) * cx) if gw < w else w, int((gh - 3) * cy) if gh < h else h
        M = np.float32([[min(cx, 1e9) if gw < w else 1, 0, -cx * rng.random()], [0, cy if gh < h else 1, -cy * rng.random()]]); out += a * cv2.warpAffine(g, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); tot += a * a; a *= gain; cx, cy = cx / 2.03, cy / 2.03
    return out / math.sqrt(tot)
def cells(h, w, sx, sy, seed, rnd=.9):
    """voronoi: (F1, F2 - F1, id random) with cells sx * sy px"""
    rng = np.random.default_rng(seed); gx, gy = np.meshgrid(np.arange(-1, w / sx + 2), np.arange(-1, h / sy + 2)); P = np.stack([gx.ravel(), gy.ravel()], 1) + rng.random((gx.size, 2)) * rnd
    s = max(1, int(min(sx, sy) / 14)); X, Y = np.meshgrid(np.arange(0, w, s) / sx, np.arange(0, h, s) / sy); d, i = cKDTree(P).query(np.stack([X.ravel(), Y.ravel()], 1), k=2, workers=2)
    r = rng.random(len(P)); f = lambda a, m=cv2.INTER_LINEAR: cv2.resize(a.reshape(X.shape).astype(np.float32), (w, h), interpolation=m); return f(d[:, 0]), f(d[:, 1] - d[:, 0]), f(r[i[:, 0]], cv2.INTER_NEAREST)
C = lambda *v: np.array(v, np.float32)
# (thickness m, colour, second colour, hardness 0..1, kind). colours are linear albedo
JP = [(1.3, C(.030, .022, .015), C(.055, .040, .025), .15, "soil"), (1.1, C(.20, .115, .045), C(.26, .155, .07), .2, "ash"), (.5, C(.42, .37, .29), C(.52, .47, .38), .3, "pumice"), (1.8, C(.15, .085, .04), C(.21, .125, .06), .2, "ash"), (1.4, C(.045, .038, .036), C(.085, .07, .064), .25, "scoria"),
      (.7, C(.22, .075, .035), C(.32, .12, .055), .3, "scoria"), (6.5, C(.105, .100, .100), C(.165, .155, .15), .95, "lava"), (1.3, C(.24, .085, .045), C(.33, .13, .07), .35, "scoria"), (2.6, C(.10, .068, .046), C(.15, .105, .07), .2, "ash"), (.45, C(.46, .42, .35), C(.55, .5, .42), .3, "pumice"), (1.7, C(.04, .034, .032), C(.08, .066, .06), .25, "scoria"),
      (9.5, C(.078, .078, .082), C(.13, .128, .13), 1., "column"), (1.6, C(.26, .09, .045), C(.36, .15, .075), .35, "scoria"), (3.2, C(.135, .090, .058), C(.19, .135, .09), .25, "ash"), (12., C(.092, .086, .084), C(.15, .14, .135), .95, "lava"), (2.2, C(.21, .075, .04), C(.3, .12, .06), .35, "scoria"), (15., C(.060, .060, .066), C(.105, .102, .108), 1., "column"),
      (5., C(.085, .062, .05), C(.13, .1, .08), .4, "agglo"), (22., C(.072, .066, .066), C(.12, .112, .11), .95, "lava"), (3., C(.17, .06, .035), C(.24, .095, .05), .35, "scoria"), (38., C(.05, .048, .052), C(.09, .086, .09), 1., "column"), (60., C(.052, .042, .040), C(.085, .07, .064), .8, "agglo"), (9., C(.12, .10, .085), C(.20, .17, .14), .35, "boulder"), (15., C(.21, .20, .18), C(.31, .29, .26), .95, "quartz"), (40., C(.060, .074, .063), C(.122, .140, .120), .85, "gneiss"), (11., C(.035, .033, .034), C(.06, .058, .058), .20, "schist"),
      (56., C(.10, .094, .094), C(.21, .20, .195), .8, "gneiss"), (17., C(.26, .11, .07), C(.36, .17, .10), .92, "quartz"), (13., C(.032, .030, .031), C(.055, .053, .054), .22, "schist"), (400., C(.055, .046, .045), C(.13, .11, .105), .85, "gneiss")]
EG = [(1.8, C(.50, .36, .20), C(.58, .43, .26), .05, "sand"), (1.6, C(.38, .25, .13), C(.46, .32, .18), .2, "gravel"), (4.2, C(.54, .44, .30), C(.64, .54, .39), .8, "lime"), (.7, C(.30, .27, .19), C(.38, .34, .25), .15, "marl"), (5.0, C(.50, .37, .22), C(.60, .47, .31), .65, "cross"), (.9, C(.33, .15, .07), C(.42, .21, .10), .55, "iron"),
      (3.6, C(.60, .52, .39), C(.70, .62, .49), .9, "lime"), (1.0, C(.36, .32, .23), C(.44, .39, .29), .15, "marl"), (6.5, C(.52, .36, .19), C(.63, .47, .28), .7, "cross"), (2.4, C(.42, .22, .10), C(.52, .30, .15), .5, "cross"), (13.5, C(.58, .47, .32), C(.68, .57, .42), .85, "lime"), (1.2, C(.32, .27, .19), C(.40, .35, .25), .15, "marl"), (7., C(.50, .31, .15), C(.60, .41, .22), .65, "cross"),
      (1.5, C(.29, .12, .055), C(.38, .17, .08), .6, "iron"), (11., C(.54, .44, .30), C(.63, .54, .39), .85, "lime"), (2., C(.28, .23, .17), C(.36, .30, .22), .2, "marl"), (16., C(.44, .24, .11), C(.55, .34, .17), .7, "cross"), (9., C(.47, .38, .26), C(.56, .47, .34), .8, "lime"), (26., C(.36, .18, .09), C(.45, .25, .13), .7, "cross"), (24., C(.25, .16, .11), C(.33, .23, .16), .8, "gravel"), (50., C(.15, .10, .085), C(.21, .15, .12), .9, "lava"), (9., C(.33, .21, .13), C(.43, .30, .20), .35, "boulder"), (16., C(.34, .29, .235), C(.44, .39, .32), .95, "quartz"), (46., C(.15, .11, .095), C(.28, .215, .18), .8, "gneiss"), (12., C(.048, .046, .045), C(.085, .08, .076), .20, "schist"),
      (58., C(.17, .105, .085), C(.32, .22, .175), .85, "gneiss"), (18., C(.27, .22, .19), C(.36, .30, .265), .92, "quartz"), (13., C(.05, .044, .042), C(.085, .075, .07), .22, "schist"), (400., C(.10, .064, .053), C(.20, .13, .105), .85, "gneiss")]
NEWK = dict(boulder=1.5, schist=1.5, quartz=1.15, gneiss=.45)
# granite bodies in the basement (centre along the face, centre height, half width, half height) and walls of younger rock that rose through everything (foot, top depth, lean, width)
GRAN = dict(eg=dict(face_in=[(900, -186, 74, 40), (352, -268, 92, 58)], face_out=[(452, -262, 96, 62), (905, -188, 70, 40)], face_rim=[(-395, -104, 62, 27), (392, -108, 66, 25)]), jp=dict(face_in=[(800, -196, 84, 44), (360, -285, 88, 56)], face_out=[(870, -178, 78, 44), (330, -268, 86, 60)], face_rim=[(-392, -104, 60, 26), (388, -106, 66, 26)]))
DYKE = dict(face_in=[(1050, 38, .16, 4.5), (742, 72, -.22, 6.5), (455, 58, .30, 5.), (245, 46, -.15, 7.)], face_out=[(1085, 44, -.18, 5.), (640, 88, .24, 6.5), (330, 52, -.28, 5.5), (205, 60, .10, 7.)], face_rim=[(-300, 34, .25, 4.5), (120, 48, -.3, 5.5), (440, 40, .12, 4.)])

def paint(LY, r0, r1, z1, z0, w, seed, top, out, rough_px=None):
    """r0..r1 left to right, z1 (up) .. z0 (down)"""
    mpp = (r1 - r0) / w; h = int(round((z1 - z0) / mpp)); r = r0 + (np.arange(w) + .5) * mpp; z = (z1 - (np.arange(h) + .5) * mpp)[:, None].astype(np.float32); px = 1 / mpp
    N = lambda cx, cy, o=5, s=0, g=.5: inoise(h, w, max(cx * px, 1.), max(cy * px, 1.), o, seed * 100 + s, g); fine = mpp < .12
    T = np.interp(r, *top).astype(np.float32)[None]; depth = T - z
    # absolute noise on a coarse grid, so close-up patches line up with the big picture
    cs = max(1, int(1.2 / mpp)); rc, zc = np.meshgrid(r[::cs], z[::cs, 0]); A = lambda cx, cy, o, s: cv2.resize(fbm(rc / cx, zc / cy, o, seed * 100 + s).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * 2.
    fold = 3.2 * A(190, 400, 3, 1) + 1.1 * A(38, 60, 4, 2) + .30 * N(5, 4, 4, 3); fault = np.zeros((1, w), np.float32); rng = np.random.default_rng(seed + 5)
    zz = -(z - T * .8) + fold * ss(.5, 8, depth)                        # stratigraphic depth
    des = LY[0][4] == "sand"; crush = np.zeros((h, w), np.float32)          # desert face: real faults, pinched beds, an old land surface with tilted beds under it
    if des:
        rf = np.random.default_rng(seed + 77); big = np.arange(-520, 1240, 170) + rf.uniform(-60, 60, 11); sml = rf.uniform(-520, 1240, 34)
        for x0, th_, sl, wd in [(q, rf.choice([-1, 1]) * rf.uniform(3.2, 9.), rf.choice([-1, 1]) * rf.uniform(.22, .62), rf.uniform(.5, 1.3)) for q in big] + [(q, rf.uniform(-1.7, 1.7), rf.uniform(-.7, .7), .16) for q in sml]:
            ds = (r[None] - x0) + (z + 30) * sl + 1.6 * np.sin(z / 9 + x0) + .5 * np.sin(z / 2.3 + x0 * 3); f_ = ss(1.5, 5, depth); zz = zz + th_ * ss(-.05, .05, ds) * f_ + np.sign(th_) * .9 * np.exp(-np.abs(ds) / 5.) * np.sign(ds) * -f_ * (wd > .3); crush = np.maximum(crush, np.exp(-(ds / wd) ** 2) * f_)
    for x0 in (np.arange(-100, 1400, 118) + rng.uniform(-40, 40, 13)) if not des else ():     # small normal faults
        thr = rng.uniform(-2.6, 2.6); dip = rng.uniform(-.45, .45); zz = zz + thr * ss(-.05, .05, (r[None] - x0) + (z + 30) * dip + 1.2 * np.sin(z / 7 + x0)) * ss(6, 16, depth)
    zz = np.maximum(zz, .02) * (1 + .13 * A(120, 500, 3, 4)) + .9 * A(47, 11, 4, 20) * ss(3, 9, depth)
    zz = zz + .12 * N(1.1, .7, 4, 5) * (1 if fine else 2)
    b = np.r_[0, np.cumsum([l[0] for l in LY])]
    if True:                                                                 # every bed swells, thins out or is missing for a stretch
        rim = r[0] < 0; env = ss(474, 395, np.abs(r)) if rim else ss(1200, 1115, r); TH = []; o_ = 50. if out.endswith("out") else 0.
        for j, l in enumerate(LY):
            q = fbm(r / (70. + 34 * (j * 7 % 5)) + o_, np.full(w, j * 3.7), 4, 900 + j) * 2
            if l[4] in NEWK: TH.append(l[0] * np.clip(1 + env * NEWK[l[4]] * q, .0, 2.4)); continue
            if not des: a_ = dict(scoria=2.1, pumice=2.0, ash=1.3, agglo=.6, soil=.2).get(l[4], .35) * (1. if l[0] < 6 else .7 if l[0] < 16 else .4); TH.append(l[0] * np.clip(1 + env * (a_ * q - (.45 if l[4] in ("scoria", "pumice") else 0)), 0, 2.4)); continue
            a_ = dict(iron=2.6, marl=1.9, cross=1.25, gravel=1.1, sand=.4, lime=.75).get(l[4], .3) * (1. if l[0] < 6 else .55 if l[0] < 12 else .30) if j else .3; TH.append(l[0] * np.clip(1 + env * (a_ * q - (.75 if l[4] == "iron" else .2 if l[4] == "marl" else 0)), 0, 2.3))
        BB = np.r_[np.zeros((1, w)), np.cumsum(TH, 0)]; U = BB[12]; tilt = np.full(w, 34.) if rim else .030 * (r - 60); zz = np.where(zz > U[None], zz + tilt[None], zz).astype(np.float32) if des else zz.astype(np.float32)
        k = np.empty(zz.shape, np.int64); lay = np.empty(zz.shape, np.float32)
        for x_ in range(w): q = np.clip(np.searchsorted(BB[:, x_], zz[:, x_], "right") - 1, 0, len(LY) - 1); k[:, x_] = q; lay[:, x_] = zz[:, x_] - BB[q, x_]
    c0, c1 = np.array([l[1] for l in LY])[k], np.array([l[2] for l in LY])[k]; hard = np.array([l[3] for l in LY], np.float32)[k]; kinds = np.array([l[4] for l in LY]); K = lambda *n: np.isin(kinds, n)[k]
    n_big, n_mid, n_sm = N(14, 5, 5, 6), N(1.6, .8, 5, 7), N(.22, .16, 4, 8); lam = N(9, .16, 3, 9) + .6 * N(22, .55, 3, 10)      # laminations follow the bedding only roughly
    t = np.clip(.5 + .42 * n_big + .30 * n_mid + .22 * n_sm, 0, 1); col = c0 * (1 - t[..., None]) + c1 * t[..., None]; rel = (hard - .5) * 1.15 + .34 * n_big + .16 * n_mid + .035 * n_sm; mul = 1 + .17 * lam * (1 - .55 * K("lava", "column", "sand", "soil"))
    if des:                                                                  # stains and bleached patches cross the beds; colours are those of dusty rock, not of fresh iron
        s1, s2 = A(46, 17, 5, 31), A(17, 34, 5, 32); lum = (col @ C(.2126, .7152, .0722))[..., None]; col = lerp(lum * C(1.13, .99, .80), col, (.50 + .22 * ss(-.2, .7, s2))[..., None]); col = lerp(col, C(.47, .395, .295) * (.8 + .4 * t[..., None]), (.55 * ss(.12, .75, s1) * (1 - ss(45, 95, depth)))[..., None]); col = lerp(col, C(.17, .125, .095), (.40 * ss(.25, .9, -s1 + .25 * n_mid))[..., None])
        cb = np.clip(crush * (1 + .5 * n_mid), 0, 1); col = lerp(col, C(.36, .285, .205) * (.75 + .5 * t[..., None]), (cb * .8)[..., None]); rel = rel - .55 * cb + .16 * n_sm * cb
    else:                                                                    # volcanic face: only fresh scoria is red, most of it has weathered to brown and grey
        s1, s2 = A(46, 17, 5, 31), A(15, 9, 5, 32); lum = (col @ C(.2126, .7152, .0722))[..., None]; red = K("scoria"); f_ = np.where(red, .30 + .45 * ss(.05, .75, s2 + .4 * n_mid), .86)[..., None]; col = lerp(lum * C(1.12, .98, .86), col, f_); col = lerp(col, C(.060, .050, .046) * (.7 + .6 * t[..., None]), np.where(red, .62 * ss(.0, .7, s1 - .3 * s2), .30 * ss(.25, .9, s1))[..., None])
    # cross bedding: inclined laminae in sets
    m = K("cross"); 
    if m.any():
        st = np.floor(lay / 1.3 + .35 * N(16, 60, 2, 11)); sg = np.where(st % 2 == 0, 1., -.6); ph = (r[None] * .42 * sg + lay * 1.5 + .5 * N(3, 3, 3, 12)) * 2.4; s = np.sin(ph) * .5 + .5; mul = np.where(m, mul * (.86 + .26 * s) * (1 - .25 * ss(.93, 1., (lay / 1.3) % 1)), mul); rel = np.where(m, rel + .10 * s - .12 * ss(.9, 1., (lay / 1.3) % 1), rel)
    # basement: banded, folded gneiss, bodies of granite with blocky joints, dykes and pale veins
    def over(m_, c_, r_=None):
        nonlocal col, rel, mul, hard
        col = lerp(col, c_, m_[..., None]); mul = lerp(mul, 1., m_); rel = rel if r_ is None else lerp(rel, r_, m_); hard = np.maximum(hard, m_ * .95)
    nm, cc_ = os.path.basename(out), "eg" if des else "jp"; nm = "face_in" if nm == "face_hero" else nm; dn = ss(12, 30, depth); m = K("gneiss", "schist")
    if m.any():
        ph = zz * .80 + 9. * A(62, 30, 3, 41) + 2.6 * A(21, 11, 3, 44) + .8 * A(8, 4, 3, 42); s = np.sin(ph) * .5 + .5; s2_ = np.sin(ph * 2.7 + .8 * n_mid) * .5 + .5; q = np.clip(.62 * s ** 1.3 + .38 * s2_ + .16 * n_mid, 0, 1); amp = np.where(K("gneiss"), 1., .45)
        mul = np.where(m, mul * lerp(1., .52 + 1.02 * q, amp), mul); rel = np.where(m, rel + .34 * (q - .5) * amp, rel); lt = ss(.86, .97, s) * K("gneiss") * ss(-.35, .25, A(26, 14, 3, 43)); col = lerp(col, (c1 * 1.45 + .05) * (.85 + .3 * t[..., None]), (lt * .55)[..., None])
    ws_ = A(64, 44, 3, 51); wf = A(13, 9, 4, 52)
    G0, G1 = (C(.285, .165, .125), C(.42, .285, .225)) if des else (C(.150, .143, .136), C(.255, .245, .232)); gsp = np.clip(.5 + .42 * n_sm + .25 * N(.5, .4, 3, 54) + .55 * A(34, 20, 4, 56) + .35 * A(7, 13, 4, 57), 0, 1)[..., None]; gc = lerp(G0, G1, gsp) * (1 - .55 * ss(.42, .8, N(.35, .3, 3, 55)))[..., None]; gm = np.zeros((h, w), np.float32)
    for x0, z0, a_, b_ in GRAN[cc_].get(nm, []):
        g_ = (np.abs((r[None] - x0 + 16 * ws_) / a_) ** 2.4 + np.abs((z - z0 + 9 * A(48, 60, 3, 53)) / b_) ** 2.4) ** (1 / 2.4) - 1 + .30 * ws_ + .075 * wf + .012 * n_mid; mm = ss(.012, -.012, g_) * dn; mul = mul * (1 - .45 * np.exp(-np.clip(g_, 0, 9) / .10) * (g_ > 0) * dn); gm = np.maximum(gm, mm)
        rg = np.random.default_rng(int(abs(x0) + abs(z0)))
        for _ in range(4):                                                    # branches that forced their way up and sideways out of the body
            th = rg.uniform(.35, 2.8); p0 = np.array([x0 + a_ * .8 * math.cos(th), z0 + b_ * .8 * math.sin(th)]); ln_ = rg.uniform(35, 95); n_ = 40; an_ = th + np.cumsum(rg.normal(0, .06, n_)); pp_ = p0 + np.cumsum(np.c_[np.cos(an_), np.sin(an_)] * ln_ / n_, 0); im_ = np.zeros((h, w), np.uint8)
            for i in range(n_ - 1): cv2.line(im_, *[tuple(np.int32((np.array([(q[0] - r0), (z1 - q[1])]) * px) * 16)) for q in pp_[i:i + 2]], 255, max(1, int(px * (5.5 * (1 - i / n_) ** 1.3 + .3) * (1 + .22 * math.sin(i * .8)))), cv2.LINE_AA, 4)
            gm = np.maximum(gm, im_.astype(np.float32) / 255 * dn)
    over(gm, gc, .55 + .10 * n_mid + .05 * n_sm); D0, D1 = (C(.040, .037, .036), C(.075, .068, .064)) if des else (C(.20, .165, .125), C(.30, .255, .20)); dm = np.zeros((h, w), np.float32); da = np.zeros((h, w), np.float32)
    for x0, dt_, sl, wd_ in DYKE.get(nm, []):
        ds = (r[None] - x0) + (z + 120) * sl + 5 * np.sin(z / 31 + x0) + 1.6 * wf + 1.1 * n_mid; wv = wd_ * .5 * (1 + .35 * np.sin(z / 17 + x0)) * ss(dt_, dt_ + 70, depth); mm = ss(.12, -.12, np.abs(ds) - wv) * (wv > .25); dm = np.maximum(dm, mm); da = np.maximum(da, mm * ss(.6, 1., np.abs(ds) / np.maximum(wv, .1)))
    st_ = np.abs(((z * .9 + .5 * n_mid + .3 * n_sm) % 1) - .5); over(dm, lerp(D0, D1, t[..., None]) * (1 - .45 * da - .35 * ss(.07, .0, st_))[..., None], .75 - .35 * ss(.07, .0, st_) + .05 * n_sm)
    rv = np.random.default_rng(seed + 311); vm = np.zeros((h, w), np.uint8)
    SET = rv.uniform(.35, 2.8, 3)                                            # veins run in three families of joints
    for _ in range(int((r1 - r0) / 17)):
        q = np.array([rv.uniform(r0, r1), rv.uniform(-330 if not nm.endswith("rim") else -118, -60)]); a = rv.choice(SET) + rv.normal(0, .10); a0 = a; wd = rv.lognormal(-.75, .75); n_ = rv.integers(18, 70); st = [(q, a, wd, n_)]
        while st:
            q, a, wd, n_ = st.pop()
            for i in range(n_):
                a = lerp(a + rv.normal(0, .085), a0, .10); q2 = q + np.array([math.cos(a), -math.sin(a)]) * 1.7; k_ = wd * (1 - i / n_) * min(1., .25 + i / 7) * (1 + .5 * math.sin(i * .9 + q[0])) + .12; cv2.line(vm, *[tuple(np.int32(np.array([(u_[0] - r0) * px, (z1 - u_[1]) * px]) * 16)) for u_ in (q, q2)], 255, max(1, int(round(k_ * px))), cv2.LINE_AA, 4); q = q2
                if rv.random() < .012 and len(st) < 2: st.append((q, a + rv.choice([-1, 1]) * rv.uniform(.4, .9), wd * .6, int((n_ - i) * .7)))
    vm = vm.astype(np.float32) / 255 * dn * (1 - .75 * dm); over(vm * .76, (C(.56, .50, .43) if des else C(.50, .48, .44)) * (.72 + .45 * t[..., None]), .7 + .08 * n_sm)
    if K("boulder").any():                                                    # an old river bed full of boulders
        n = int((r1 - r0) * 26 * (1.6 if des else 1.1)); y, x = rv.integers(0, h, n), rv.integers(0, w, n); im2, al2, ic2 = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32), np.zeros((h, w, 3), np.float32)
        for yy, xx in zip(y, x):
            if kinds[k[yy, xx]] != "boulder" or gm[yy, xx] > .3: continue
            a_ = float(np.clip(rv.lognormal(.25, .55), .5, 5.)) * px; ax = (int(a_ * 16), int(a_ * rv.uniform(.42, .85) * 16)); an_ = rv.uniform(-28, 28); cc = lerp(c1[yy, xx], C(.30, .27, .24) if rv.random() < .5 else C(.10, .09, .085), rv.uniform(.2, .8) * (1. if des else .55)) * (rv.uniform(.7, 1.45) if des else rv.uniform(.75, 1.22)); cv2.ellipse(al2, (int(xx) * 16, int(yy) * 16), (int(ax[0] * 1.13), int(ax[1] * 1.15)), an_, 0, 360, .45, -1, cv2.LINE_AA, 4); cv2.ellipse(ic2, (int(xx) * 16, int(yy) * 16), ax, an_, 0, 360, tuple(map(float, cc)), -1, cv2.LINE_AA, 4); cv2.ellipse(al2, (int(xx) * 16, int(yy) * 16), ax, an_, 0, 360, 1., -1, cv2.LINE_AA, 4)
            for q in (1., .85, .65, .4): cv2.ellipse(im2, (int(xx) * 16, int(yy) * 16), (int(ax[0] * q), int(ax[1] * q)), an_, 0, 360, float(1.5 - q * 1.25), -1, cv2.LINE_AA, 4)
        col = lerp(col, ic2 * (.8 + .4 * t[..., None]), al2[..., None]); mul = np.where(al2 > .9, 1 + .12 * n_mid, mul); rel = rel + im2 * .9
    # joints: columnar and blocky lava, bedded blocks in limestone
    def joints(mask, sx, sy, s, dep, dark, wd, iv=1.):
        nonlocal rel, mul
        if not mask.any(): return
        wx = 0
        f1, e, i = cells(h, w, max(sx * px, 2.2), max(sy * px, 2.2), seed * 7 + s)
        a_ = min(sx, sy) * px * .42; dx, dy = inoise(h, w, max(sx * px * .8, 1.5), max(sy * px * .8, 1.5), 5, seed * 13 + s, .6) * a_, inoise(h, w, max(sx * px * .8, 1.5), max(sy * px * .8, 1.5), 5, seed * 17 + s, .6) * a_
        gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); mp_ = (gx + dx).astype(np.float32), (gy + dy).astype(np.float32); e = cv2.remap(e, *mp_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); i = cv2.remap(i, *mp_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        vis = np.clip(.62 + 1.1 * inoise(h, w, max(sx * px * 3.5, 2), max(sy * px * 3, 2), 3, seed * 19 + s), .06, 1.15); cr = (1 - ss(0, wd, e)) * vis; rel = np.where(mask, rel - dep * cr + (i - .5) * dep * 1.5 * iv, rel); mul = np.where(mask, mul * (1 - dark * cr) * (1 + (.30 * i - .14) * iv), mul)
    joints(K("column"), 1.5, 9., 1, .30, .62, .10); joints(K("lava"), 2.6, 1.7, 2, .30, .55, .09); joints(K("lime"), 3.4, 1.25, 3, .20, .45, .06); joints(K("agglo", "gravel"), .8, .6, 4, .12, .5, .16); joints(K("cross", "iron"), 7., 2.6, 6, .16, .4, .035); joints(K("quartz") & (gm < .5), 6.5, 3.2, 8, .34, .5, .05); joints(gm > .5, 15., 7.5, 9, .42, .55, .030, .25)
    if fine: joints(K("lava", "column", "lime"), .55, .40, 5, .05, .28, .10); joints(K("scoria", "pumice"), .16, .13, 7, .05, .5, .22)
    # clasts
    im = np.zeros((h, w), np.float32); ic = np.zeros((h, w, 3), np.float32); al = np.zeros((h, w), np.float32); dens = K("agglo", "gravel", "scoria", "ash", "soil", "marl", "lime"); area = (r1 - r0) * (z1 - z0); n = int(min(26000, area * (1.6 if fine else .06))); y, x = rng.integers(0, h, n), rng.integers(0, w, n); ok = dens[y, x]
    p_keep = np.where(K("agglo", "gravel")[y, x], 1., np.where(K("scoria")[y, x], .5, .16)); ok &= rng.random(n) < p_keep
    for yy, xx in zip(y[ok], x[ok]):
        s = (rng.lognormal(-2.3, .62) if fine else rng.lognormal(-.7, .5)) * (1.7 if kinds[k[yy, xx]] in ("agglo", "gravel") else 1); a = max(s * px, .8); ax = (int(a * 16), int(a * rng.uniform(.5, .95) * 16)); an = rng.uniform(-25, 25); g = rng.uniform(.65, 1.5); cc = (c1[yy, xx] * .5 + rng.uniform(.06, .28) * .5) * g
        cv2.ellipse(ic, (int(xx) * 16, int(yy) * 16), ax, an, 0, 360, tuple(map(float, cc)), -1, cv2.LINE_AA, 4); cv2.ellipse(al, (int(xx) * 16, int(yy) * 16), ax, an, 0, 360, 1., -1, cv2.LINE_AA, 4)
        for q in (1., .8, .55): cv2.ellipse(im, (int(xx) * 16, int(yy) * 16), (int(ax[0] * q), int(ax[1] * q)), an, 0, 360, float(min(s, .8) * (1.05 - q * .6)), -1, cv2.LINE_AA, 4)
    mul = np.where(al > .1, 1, mul); col = col * (1 - al[..., None]) + ic * al[..., None]; rel = rel + im * .8
    # cracks, seepage, dust streaks
    cr = np.zeros((h, w), np.uint8)
    for _ in range(int((r1 - r0) / 5.5)):
        q = np.array([rng.uniform(0, w), rng.uniform(.02, .9) * h]); a = rng.uniform(1.2, 1.9); pts = [q.copy()]
        for _ in range(rng.integers(12, 60)): a = lerp(a + rng.normal(0, .34), 1.57, .1); q = q + np.array([math.cos(a), math.sin(a)]) * px * .55; pts.append(q.copy())
        cv2.polylines(cr, [np.int32(np.array(pts) * 16)], False, 255, max(1, int(px * rng.uniform(.03, .10))), cv2.LINE_AA, 4)
    cr = cr.astype(np.float32) / 255; rel -= .22 * cr; mul = mul * (1 - .6 * cr)
    seep = np.clip(N(1.3, 26, 4, 14) * 1.2 - .55, 0, 1) * ss(1.5, 5, depth); dust = np.clip(N(.8, 9, 4, 15) - .35, 0, 1) * ss(.5, 3, depth) * (1 - ss(38, 95, depth)); seep = seep * (1 - .6 * ss(45, 110, depth)); mul = mul * (1 - (.26 if des else .42) * seep); col = lerp(col, np.array(LY[1][2]) * 1.05, (.42 * dust)[..., None])
    # ledges: soft beds are undercut, dust lies on top of hard ones
    gy = cv2.GaussianBlur(rel, (0, 0), max(.25 * px, .8)); ld = np.clip(np.gradient(gy, axis=0) * px * .25, -1, 1); col = lerp(col, np.array(LY[1][2]), (np.clip(ld, 0, 1) * .55)[..., None]); mul = mul * (1 + .35 * np.clip(ld, -1, 0))
    # roots in the top soil
    if LY[0][4] == "soil":
        rt = np.zeros((h, w), np.uint8); xs = rng.uniform(0, w, int((r1 - r0) * .9)) 
        for x0 in xs:
            T0 = (z1 - np.interp(r0 + x0 * mpp, *top)) * px; q = np.array([x0, T0]); a = rng.uniform(.5, 2.6); L = rng.uniform(.6, 4.2); wd = rng.uniform(.012, .07) * px; m_ = int(L / .12)
            for j in range(m_): a += rng.normal(0, .30); a = lerp(a, 1.57, .06); q2 = q + np.array([math.cos(a), math.sin(a)]) * .12 * px; cv2.line(rt, tuple(np.int32(q * 16)), tuple(np.int32(q2 * 16)), 255, max(1, int(round(wd * (1 - j / m_)))), cv2.LINE_AA, 4); q = q2
        rt = rt.astype(np.float32) / 255; col = lerp(col, C(.17, .115, .07), (rt * .85)[..., None]); rel += rt * .05
    bl = cv2.GaussianBlur(rel, (0, 0), max(.55 * px, 1.5)); mul = mul * np.clip(1 + .95 * (rel - bl), .30, 1.25)      # hollows hold shade and dirt
    deep = ss(90, 330, depth); col = col * (1 - .34 * deep)[..., None]
    col = np.clip(col * np.clip(mul, .1, 2.2)[..., None], .004, .92); srgb = np.where(col < .0031308, col * 12.92, 1.055 * col ** (1 / 2.4) - .055)
    # real ledges, metres into the wall: soft beds are washed out, hard ones stand forward in blocks. facebuild.displace moves the mesh by it, in step with the painted beds
    sf = np.array([np.clip((.66 - l[3]) / .45, 0, 1) * min(1., l[0] / 5.) for l in LY], np.float32)[k] * (1 - np.maximum(gm, dm)); f1, e, i = cells(h, w, 17 * px, 9 * px, seed * 7 + 90); f1, e, i2 = cells(h, w, 38 * px, 15 * px, seed * 7 + 91)
    B_ = sf * (3.4 + 3.2 * np.clip(A(48, 20, 3, 61) + .4, 0, 1.2)) * ss(16, 55, depth) + (1 - sf) * (2.2 * i + 2.6 * i2) * ss(26, 85, depth) * ss(-.5, .3, A(80, 30, 3, 62)) * np.where(K("sand", "soil", "marl"), 0, 1) + .8 * vm * 0
    np.save(out + "_b.npy", cv2.resize(cv2.GaussianBlur(B_.astype(np.float32), (0, 0), .45 * px), (int(w * mpp / 1.1), int(h * mpp / 1.1)), interpolation=cv2.INTER_AREA).astype(np.float16))
    cv2.imwrite(out + ".jpg", (srgb[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93]); cv2.imwrite(out + "_h.png", (np.clip(rel / 4 + .5, 0, 1) * 65535).astype(np.uint16)); cv2.imwrite(out + "_h2.png", cv2.resize((np.clip(rel / 4 + .5, 0, 1) * 65535).astype(np.uint16), (rel.shape[1] // 2, rel.shape[0] // 2), interpolation=cv2.INTER_AREA)); print(out, (w, h), f"{mpp:.3f} m/px relief {rel.min():.2f}..{rel.max():.2f}", flush=True)

if __name__ == "__main__":
    import multiprocessing as mp, importlib.util
    cc = sys.argv[1]; sys.path.insert(0, f"{ROOT}/countries/{cc}"); import layout as L
    from a2np import HALF
    r = np.linspace(60, 1200, 1141); LY = dict(jp=JP, eg=EG)[cc]; A = f"{ROOT}/countries/{cc}/assets/"
    tin = L.height(-r * math.sin(HALF), r * math.cos(HALF)); tout = L.height(r * math.sin(HALF), r * math.cos(HALF)); an = np.linspace(-HALF, HALF, 900); trim = L.height(1200 * np.sin(an), 1200 * np.cos(an)); np.savez(A + "face_tops.npz", r=r, tin=tin, tout=tout, an=an, trim=trim)
    z = 14; J = [(LY, 60, 1200, z, -446, 4096, 1, (r, tin), A + "face_in"), (LY, 60, 1200, z, -446, 4096, 1, (r, tout), A + "face_out"), (LY, -474, 474, 14 if cc == "eg" else max(14, trim.max() + 4), -150, 4096, 3, (an * 1200, trim), A + "face_rim"), (LY, 596, 806, z, -62, 4096, 1, (r, tin), A + "face_hero")]
    fw = int(os.environ.get("FACEW", 4096)); J = [j[:5] + (fw,) + j[6:-1] + (j[-1] if fw == 4096 else os.environ["FACEOUT"] + "/" + os.path.basename(j[-1]),) for j in J]          # FACEW=1024 FACEOUT=folder: quick look
    names = sys.argv[2:]; J = [j for j in J if not names or j[-1].split("face_")[1] in names]
    cv2.setNumThreads(2)
    with mp.Pool(3) as p: p.starmap(paint, [j[:6] + (j[6] + (40 if cc == 'eg' else 0),) + j[7:] for j in J])
