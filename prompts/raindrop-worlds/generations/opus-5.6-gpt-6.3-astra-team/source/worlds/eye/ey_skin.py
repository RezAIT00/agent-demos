"""Macro skin of the lids, painted once with numpy: python ey_skin.py -> tex/skin_<low|up>_{b,c,d}.png, _disp.npy
map: x -250..250, n -20..130 (0 = front edge of the lid, below 0 = the wet margin up to the eye). 10 units = 1 mm, 16 texels per unit"""
import sys, os, time; import numpy as np
try: from PIL import Image; from scipy.ndimage import gaussian_filter as G          # only for painting; Blender itself only needs sample()
except ImportError: pass
D = os.path.dirname(os.path.abspath(__file__)); K = 16; X0, X1, N0, N1 = -250, 250, -20, 130; W, H = (X1 - X0) * K, (N1 - N0) * K
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)).astype(np.float32)


def paint(upper):
    r = np.random.default_rng(21 if upper else 22); x = (X0 + (np.arange(W, dtype=np.float32) + .5) / K)[None]; n = (N0 + (np.arange(H, dtype=np.float32) + .5) / K)[:, None]
    def noise(sx, sn, oct_=1, gain=.5):          # soft noise, about -1..1; sx, sn = size of one blob in units
        out = np.zeros((H, W), np.float32); a = 1.; tot = 0
        for _ in range(oct_):
            w, h = max(4, int(500 / sx) + 3), max(4, int(150 / sn) + 3); im = Image.fromarray(r.normal(0, 1, (h, w)).astype(np.float32), "F").resize((W, H), Image.BICUBIC); out += a * np.asarray(im); tot += a * a; a *= gain; sx /= 2.; sn /= 2.
        return out / (tot ** .5 * .75)
    wx, wn = noise(26, 22, 2), noise(26, 22, 2); hx, hn = noise(5, 4), noise(5, 4)
    def lines(deg, sp, w, wob, brk=1.):          # one family of fine creases that run roughly in direction deg: (depth 0..1, distance)
        c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); u = (-(x + wx * wob + hx * .45) * s + (n + wn * wob + hn * .45) * c) / sp; i = np.floor(u); ii = i.astype(np.int64) % 4096; j = r.uniform(-.30, .30, 4096).astype(np.float32); q = r.uniform(.35, 1., 4096).astype(np.float32); d = np.abs(u - i - .5 - j[ii]) * sp
        m = ss(-.9, .5, noise(sp * 4.5, sp * 3.5) + (q[ii] - .6) * 1.4) if brk else 1.; ww = w * (.7 + .5 * q[ii]); e = .2 * sp; a_ = .32 * sp; return np.exp(-(d / ww) ** 1.35) * m * q[ii], 1 - m * (1 - (1 - np.exp(-np.minimum(d, e) / a_)) / (1 - np.exp(-e / a_)))      # second value: the soft cushion between the creases, 1 = top
    skin = ss(-5.5, 2., n); mar = 1 - ss(-4., 3., n)
    # 1. the net of fine creases: families that cross, so the fields between them are small rhombs and triangles
    fam = [lines(a, s, w, wb) for a, s, w, wb in ((6, 2.7, .22, 1.1), (-37, 3.3, .20, 1.3), (39, 3.5, .20, 1.3), (81, 4.6, .18, 1.2))]; c1 = np.max([f[0] for f in fam], 0); d1 = np.prod([f[1] for f in fam], 0)
    fam = [lines(a, s, w, .9) for a, s, w in ((24, 1.0, .10), (-58, 1.15, .10), (66, 1.3, .10))]; c2 = np.max([f[0] for f in fam], 0); d2 = np.prod([f[1] for f in fam], 0)
    # 2. crepe folds that follow the lid
    fo = [lines(a, s, w, 1.3) for a, s, w in ((4, 10., 1.1), (-7, 7.5, .8), (11, 16., 1.5))]; f3 = np.max([f[0] for f in fo], 0) * ss(5., 20., n); swell = noise(34, 9, 2)
    h = np.zeros((H, W), np.float32); depth = .72 + .28 * noise(40, 30)
    h += skin * (-c1 * .15 * depth + .26 * d1 - c2 * .045 + .075 * d2 - f3 * .55 + swell * .42 * ss(3, 22, n)) + noise(2.6, 2.2, 2) * .035
    # 3. the margin: fine wrinkles across it, a shallow groove along it
    c4 = np.max([lines(a, s, w, .8)[0] for a, s, w in ((88, 1.3, .16), (99, 2.6, .24), (77, 3.4, .22))], 0) * ss(-.6, .8, noise(9, 5, 2)); h += mar * (-c4 * .085 + noise(6, 3, 3) * .13) - .10 * np.exp(-((n + 7.4 + wn * .5) / .8) ** 2)
    hole = np.zeros((H, W), np.float32); pale = np.zeros((H, W), np.float32); red = np.zeros((H, W), np.float32)
    def stamp(cx, cn, R, fn):
        k = int(R * K); i, j = int((cn - N0) * K), int((cx - X0) * K); a0, a1, b0, b1 = max(0, i - k), min(H, i + k + 1), max(0, j - k), min(W, j + k + 1)
        if a1 > a0 and b1 > b0: yy = (np.arange(a0, a1) + .5) / K + N0 - cn; xx = (np.arange(b0, b1) + .5) / K + X0 - cx; fn((slice(a0, a1), slice(b0, b1)), xx[None].astype(np.float32), yy[:, None].astype(np.float32))
    # 4. pores, each with a soft rim, mostly slightly oval
    px, pn = np.meshgrid(np.arange(X0, X1, 6.6), np.arange(6, N1, 6.2)); px = px + (np.arange(len(px)) % 2)[:, None] * 3.3; P = np.stack([px.ravel(), pn.ravel()], 1) + r.uniform(-2.5, 2.5, (px.size, 2))
    for a, b in P:
        if r.random() < .34: continue
        R = .15 + .27 * r.random() ** 1.7; dp = .18 + R * r.uniform(.5, 1.1); ov = r.uniform(.65, 1.); an = r.uniform(0, 3.14); ca, sa = np.cos(an), np.sin(an)
        def f(q, xx, yy): e = np.sqrt((xx * ca + yy * sa) ** 2 + ((yy * ca - xx * sa) / ov) ** 2) / R; g = np.exp(-e ** 2 * 1.1); h[q] += -dp * g + .09 * np.exp(-((e - 2.1) / .9) ** 2); hole[q] = np.maximum(hole[q], g * min(.8, dp * 1.25)); red[q] = np.maximum(red[q], .5 * np.exp(-(e / 3.2) ** 2))
        stamp(a, b, 2.6, f)
    # 5. oil glands: a row of small pale rings with a dark opening
    a = -138.
    while a < 138:
        a += r.uniform(6.0, 12.5); R = r.uniform(.50, .82); b = -11.6 + r.normal(0, 1.1); z_ = r.uniform(.12, .85) * (r.random() > .22)
        def f(q, xx, yy): e = np.sqrt((xx * 1.0) ** 2 + (yy * .92) ** 2) / R; h[q] += z_ * (.20 * np.exp(-((e - .95) / .6) ** 2) - .36 * np.exp(-(e / .42) ** 2)); hole[q] = np.maximum(hole[q], .26 * z_ * np.exp(-(e / .40) ** 2)); pale[q] = np.maximum(pale[q], z_ * np.exp(-(e / 1.6) ** 2))
        stamp(a, b, 3.2, f)
    # 6. a small collar and a pit round every lash root
    import ey_anat as AN
    for d in AN.lash_set(upper, *AN.LASH_N[upper]):
        R = r.uniform(.8, 1.15) * (1.25 if upper else 1.)
        def f(q, xx, yy): e = np.sqrt(xx ** 2 + (yy / .85) ** 2) / R; h[q] += .10 * np.exp(-(e / 1.15) ** 2) - .30 * np.exp(-(e / .55) ** 2); hole[q] = np.maximum(hole[q], .72 * np.exp(-(e / .46) ** 2)); red[q] = np.maximum(red[q], .8 * np.exp(-(e / 1.6) ** 2))
        stamp(d["x"], AN.root_n(d["row"]), 3.4, f)
    # 7. small blood vessels: a dense fine net on the margin, few and soft ones under the skin
    ves = np.zeros((H, W), np.float32)
    def grow(p, ang, w, L, a, dp, pull):
        wob = 0.; m = int(L / .10)
        for i in range(m):
            wob = wob * .94 + r.normal(0, .17); ang += wob * .042 + pull * .012 * np.sin(np.pi / 2 - ang); p = p + .10 * np.array([np.cos(ang), np.sin(ang)]); ww = w * (1 - .6 * i / m); q = a * min(1., (m - i) / 12.)
            def f(s_, xx, yy): ves[s_] = np.maximum(ves[s_], q * np.exp(-(xx ** 2 + yy ** 2) / ww ** 2))
            if not (N0 < p[1] < N1 and X0 < p[0] < X1): break
            stamp(p[0], p[1], ww * 2.2, f)
            if dp < 3 and r.random() < .016: grow(p.copy(), ang + r.choice([-1, 1]) * r.uniform(.4, 1.1), ww * .7, L * r.uniform(.25, .6), a * .85, dp + 1, pull)
    for _ in range(300): grow(np.array([r.uniform(-150, 150), r.uniform(-19, -9)]), r.normal(np.pi / 2, .55), r.uniform(.05, .13), r.uniform(4, 14), r.uniform(.25, .85), 0, 1.)
    for _ in range(150): grow(np.array([r.uniform(-240, 240), r.uniform(-2, 70)]), r.uniform(0, 6.28), r.uniform(.14, .32), r.uniform(14, 45), r.uniform(.16, .42), 1, 0.)
    lo = G(h, .16 * K); disp = lo[::3, ::3].astype(np.float32); hp = h - lo; cav = np.clip(np.maximum(c1 * .85 * skin, np.maximum(f3 * .7, mar * c4 * .6)) + c2 * .25 * skin, 0, 1); crest = np.clip(.5 + (h - G(h, 2.2 * K)) * 1.1, 0, 1)
    nm = "up" if upper else "low"; s = 1.6; b16 = (np.clip(hp / s + .5, 0, 1) * 65535 + .5).astype(np.uint16); print(nm, "relief %.2f..%.2f" % (h.min(), h.max()), "fine %.2f..%.2f" % (hp.min(), hp.max()), "clipped", int((abs(hp) > s / 2).sum()))
    Image.fromarray(b16[::-1]).save(D + "/tex/skin_%s_b.png" % nm, compress_level=3); sv = lambda q, c: Image.fromarray((np.stack([np.clip(i, 0, 1) for i in c], -1)[::-1] * 255 + .5).astype(np.uint8)).save(D + "/tex/skin_%s_%s.png" % (nm, q), compress_level=3)
    sv("c", (cav, hole, crest)); sv("d", (G(ves, .7), pale, red)); np.save(D + "/tex/skin_%s_disp.npy" % nm, disp); return h, cav, hole, ves, pale


def sample(upper, x, n):
    """large relief at skin coordinates (bilinear), for the mesh"""
    A = np.load(D + "/tex/skin_%s_disp.npy" % ("up" if upper else "low")); k = K / 3.; u = np.clip((x - X0) * k - .5, 0, A.shape[1] - 1.001); v = np.clip((n - N0) * k - .5, 0, A.shape[0] - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (A[j, i] * (1 - f) + A[j, i + 1] * f) * (1 - g) + (A[j + 1, i] * (1 - f) + A[j + 1, i + 1] * f) * g


if __name__ == "__main__":
    for up in ((False, True) if len(sys.argv) < 2 else (sys.argv[1] == "up",)):
        t = time.time(); h, cav, hole, ves, pale = paint(up); i0, i1, j0, j1 = 0, 50 * K, 235 * K, 305 * K; q = h[i0:i1, j0:j1]; gx, gy = np.gradient(q, 1 / K, axis=1), np.gradient(q, 1 / K, axis=0); L = np.array([-.75, -.35, .56]); sh = np.clip((-gx * L[0] - gy * L[1] + L[2]) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1)
        c = np.stack([sh * (.80 - .25 * cav[i0:i1, j0:j1]), sh * (.55 - .2 * cav[i0:i1, j0:j1] - .25 * ves[i0:i1, j0:j1]), sh * (.45 - .2 * cav[i0:i1, j0:j1] - .25 * ves[i0:i1, j0:j1])], -1) * (1 - .7 * hole[i0:i1, j0:j1, None]); c = c + pale[i0:i1, j0:j1, None] * .08
        Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(D + "/tex/prev_%s.png" % ("up" if up else "low")); print("%.0f s" % (time.time() - t), flush=True)
