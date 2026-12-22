"""Procedural skin relief and colour on top of the photo layers (all in mm, rest pose): palm-side flexion creases that run round to the finger sides, knuckle wrinkles where the photo has none, furrow network, veins, freckles.
detail(...) -> height delta (1.0 = 0.55 mm), log colour delta."""
import numpy as np; from scipy.spatial import cKDTree
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def wob(rng, x, amp, wl):   # smooth 1D noise along a line
    g = rng.normal(size=64); q = (x / wl + 32) % 63; i = q.astype(int); t = q - i; t = t * t * (3 - 2 * t); return amp * (g[i] * (1 - t) + g[i + 1] * t)
def detail(h, v, n, V, pt, W, J, FN, photo, nsd, seed=7):
    """pt = texel positions (mm); photo = 0..1 how much photo detail a texel already has; V = vertex attribute -> texel"""
    rng = np.random.default_rng(seed); N = len(pt); dh = np.zeros(N, np.float32); dc = np.zeros((N, 3), np.float32); t0 = h.b.t0 * 1000; w = lambda *a: np.asarray(W[:, [J["r_" + x] for x in a]].sum(1)).ravel(); mm = .55
    def groove(k, s, line, wd, depth, win, red=1.):   # s, line, win arrays on texels k
        g = np.exp(-((s - line) / wd) ** 2) * win; rim = np.exp(-((s - line) / (wd * 3.2)) ** 2) * win * .15; dh[k] += (-(g * depth) + rim * depth) / mm; dc[k] += (g * depth / .35)[:, None] * np.array([-.05, -.17, -.17], np.float32) * red
    for f in FN:
        js = ["2", "3"]; fw = V(w(f + "1", f + "2", f + "3", f + "_null") if f != "thumb" else w("thumb1", "thumb2", "thumb3", "thumb_null"))
        for jn in js:
            j = J[f"r_{f}{jn}"]; c = t0[j]; prev = t0[J[f"r_{f}{int(jn) - 1}"]]; nxt = t0[J[f"r_{f}3"]] if jn == "2" else t0[J[f"r_{f}_null"]]; a, b = c - prev, nxt - c; d = a / np.linalg.norm(a) + b / np.linalg.norm(b); d /= np.linalg.norm(d); z = -h.b.B0[j][:, 2]; z = z - d * (z @ d); z /= np.linalg.norm(z); x = np.cross(d, z)
            q = pt - c; s = q @ d; k = np.nonzero((np.abs(s) < 13) & (fw > .55))[0]; q, s = q[k], s[k]; X, Z = q @ x, q @ z; rad = np.hypot(X, Z); k2 = rad < 17; k, s, X, Z = k[k2], s[k2], X[k2], Z[k2]; th = np.arctan2(X, Z); pal = np.pi - np.abs(th)   # 0 = middle of the palm side, pi = back
            arc = pal * 8.; ps = arc * np.sign(X); big = 1. if jn == "2" and f != "thumb" else .8
            # palm side: main crease(s) and weaker companions, curving toward the finger tip at the sides
            L = [(-.7, .62, .50), (1.7, .42, .26)] if jn == "2" else [(0., .55, .40)]; L += [(o, .30, rng.uniform(.08, .16)) for o in (-4.6, -3., 3.2, 4.9)] + [(rng.uniform(-7, 7), .24, .06) for _ in range(4)]
            for o, wd, dp in L:
                ln = o * (1 - .25 * (arc / 14) ** 2) + .035 * arc ** 1.5 * .35 + wob(rng, ps, .35, 5.) + wob(rng, ps, .12, 1.7); reach = rng.uniform(1.45, 2.0) if dp > .2 else rng.uniform(1.0, 1.7); win = 1 - sm(pal, reach - .45, reach + .15); win = win * np.clip(.75 + wob(rng, ps, .35, 3.), .15, 1.2); groove(k, s, ln, wd * (1 + .3 * sm(pal, 1, 2)), dp * big, win)
            # back: whorl of transverse wrinkles, weaker where the photo already gives them
            pw = 1 - .75 * photo[k]; dors = np.abs(th); xa = dors * 8.; xs = th * 8.; m = 6 if jn == "2" or f == "thumb" else 4; sp = 1.45 if jn == "2" or f == "thumb" else 1.1
            for i in range(-m, m + 1):
                o = (i + rng.uniform(-.25, .25)) * sp; ln = o * (1 - .42 * np.clip(xa / 9, 0, 1.3) ** 2) + wob(rng, xs, .30, 3.) + wob(rng, xs, .12, 1.1); lim = rng.uniform(.75, 1.35); win = (1 - sm(dors, lim - .4, lim)) * pw * np.clip(.7 + wob(rng, xs, .5, 2.2), 0, 1.2); groove(k, s, ln, rng.uniform(.20, .32), rng.uniform(.10, .20) * (1 - .06 * abs(i)), win, .8)
            pf = np.exp(-(s / 5.5) ** 2) * (1 - sm(dors, .8, 1.5)); dc[k] += (pf * (.9 if jn == "2" else .55))[:, None] * np.array([-.02, -.17, -.145], np.float32)
    # furrow network: cells in space, squeezed along the limb so most lines run across it
    wr, el, mc = t0[J["r_wrist"]], t0[J["r_lowarm"]], t0[J["r_middle1"]]; ax = (mc - el) / np.linalg.norm(mc - el); nail = nsd > -.4
    lo, hi = pt.min(0) - 3, pt.max(0) + 3; band = np.concatenate([np.unique(np.floor(pt[::7] / 4).astype(np.int32), axis=0) + o for o in ((0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]); band = np.unique(band, axis=0)
    for size, sq, dep, col in ((2.3, 1.8, .085, .050), (1.05, 1.35, .050, .026)):
        per = (4 / size) ** 3 * sq; cnt = rng.poisson(per, len(band)); C = (np.repeat(band, cnt, 0) + rng.random((cnt.sum(), 3))) * 4.; st = lambda q: q + np.outer(q @ ax, ax) * (sq - 1); warp = np.stack([np.sin(pt @ np.array(u) + p) for u, p in (((1.1, .7, .3), 0), ((-.4, 1.2, .8), 1), ((.6, -.5, 1.3), 2))], 1) * .28 * size / 2
        tr = cKDTree(st(C)); Q = st(pt + warp); dd, ii = tr.query(Q, k=2, workers=8); P2 = st(C); e = (dd[:, 1] ** 2 - dd[:, 0] ** 2) / (2 * np.linalg.norm(P2[ii[:, 1]] - P2[ii[:, 0]], axis=1) + 1e-6); g = np.exp(-(e / (.085 * size)) ** 2).astype(np.float32); amp = (.45 + .55 * sm(np.sin(pt @ np.array([.11, .07, .13])) + np.sin(pt @ np.array([-.06, .15, .05]) + 1), -1.2, 1.2)) * (1 - .35 * photo) * nail; dh += -g * dep / mm * amp; dc += (g * amp * col)[:, None] * np.array([-.6, -1.3, -1.3], np.float32)
    # creases round the wrist: deep on the palm side, fine on the back
    wq = pt - wr; ws = wq @ ax; zz = -h.b.B0[J["r_middle1"]][:, 2]; zz = zz - ax * (zz @ ax); zz /= np.linalg.norm(zz); wx = np.cross(ax, zz); k = np.nonzero((np.abs(ws) < 30) & (V(w("wrist", "wrist_twist", "lowarm", "thumb0", "thumb1")) > .5))[0]; th = np.arctan2(wq[k] @ wx, wq[k] @ zz); av = np.pi - np.abs(th); xs = th * 24.
    for o, wd, dp, a0, a1 in ((3., .60, .34, 1.25, 1.75), (-4.5, .55, .27, 1.1, 1.7), (-10., .45, .15, .9, 1.6), (9., .40, .14, 1.1, 1.8), (-1., .36, .12, 3.2, 3.3), (-7.5, .34, .10, 3.2, 3.3), (5.5, .34, .10, 3.2, 3.3), (-14., .32, .08, 3.2, 3.3), (1.7, .30, .08, 3.2, 3.3), (-20., .30, .07, 3.2, 3.3)):
        ln = o + wob(rng, xs, .8, 14.) + wob(rng, xs, .25, 3.) + (2.2 * np.cos(th) if a1 > 3 else 0); win = (1 - sm(av, a0, a1)) * np.clip(.75 + wob(rng, xs, .45, 7.), .05, 1.2); groove(k, ws[k], ln, wd, dp, win, .8)
    # veins: back of the hand and the thumb side of the wrist. (point = side, along) chosen on the mesh by direction from the limb axis
    zb = -h.b.B0[J["r_middle1"]][:, 2]; ha = (mc - wr) / np.linalg.norm(mc - wr); zb = zb - ha * (zb @ ha); zb /= np.linalg.norm(zb); rs = np.cross(ha, zb); rs *= np.sign((t0[J["r_index1"]] - t0[J["r_pinky1"]]) @ rs); vm = v * 1000; al = (vm - wr) @ ha; sd = (vm - wr) @ rs; up = (vm - wr) @ zb; H_ = np.linalg.norm(mc - wr); ang = np.arctan2(sd, up)
    def curve(P):   # list of (along / hand length, angle deg from the back toward the thumb) -> surface curve
        o = []
        for a_, an in P: kk = np.abs(al - a_ * H_) < 1.5; kk &= np.cos(ang - np.radians(an)) > .97; kk &= (w("thumb2", "thumb3", "thumb_null") < .3); o.append(vm[kk].mean(0) if kk.any() else None)
        o = [q for q in o if q is not None]; o = np.array(o); t = np.linspace(0, len(o) - 1, 500); i = np.clip(t.astype(int), 0, len(o) - 2); u = (t - i)[:, None]; g_ = lambda m_: o[np.clip(i + m_, 0, len(o) - 1)]; return .5 * (2 * g_(0) + (g_(1) - g_(-1)) * u + (2 * g_(-1) - 5 * g_(0) + 4 * g_(1) - g_(2)) * u ** 2 + (3 * g_(0) - g_(-1) - 3 * g_(1) + g_(2)) * u ** 3)
    for P, wd, ht in (([(.86, 22), (.70, 14), (.52, 6), (.34, 12), (.12, 30), (-.10, 48), (-.40, 62), (-.8, 60)], 1.5, .34), ([(.88, -28), (.72, -18), (.56, -16), (.44, -4), (.34, 12)], 1.25, .28), ([(.84, -58), (.66, -42), (.50, -36), (.30, -40), (.05, -46), (-.25, -40)], 1.35, .27), ([(.56, -16), (.50, -36)], 1.0, .2), ([(.30, 78), (.10, 72), (-.10, 48)], 1.2, .24), ([(-.40, 62), (-.55, 30), (-.8, 10)], 1.1, .2), ([(-.05, 150), (-.3, 160), (-.8, 165)], 1.0, .10)):
        c = curve(P); d_, i_ = cKDTree(c).query(pt, distance_upper_bound=6., workers=8); k = np.nonzero(np.isfinite(d_))[0]; e_ = i_[k] / 499.; fade = sm(e_, 0, .12) * (1 - sm(e_, .9, 1.)) * (.75 + .25 * np.sin(e_ * 17)); wv = wd * 1.35 * (1 + .25 * np.sin(e_ * 23 + ht * 90)); g = np.exp(-(d_[k] / wv) ** 2) * fade; dh[k] += g * ht * 1.45 / mm; dc[k] += (np.exp(-(d_[k] / (wd * 2.)) ** 2) * fade)[:, None] * np.array([-.17, -.055, -.015], np.float32)
    # freckles, tiny marks, one old scratch
    vi = rng.choice(np.nonzero(n @ zb > .1)[0], 46); tr = cKDTree(vm[vi]); d_, i_ = tr.query(pt, distance_upper_bound=2.5, workers=8); k = np.nonzero(np.isfinite(d_))[0]; r_ = rng.uniform(.28, .95, 46)[i_[k]]; st_ = rng.uniform(.05, .30, 46)[i_[k]]; dc[k] += (np.exp(-(d_[k] / r_) ** 2 * 1.2) * st_)[:, None] * np.array([-.55, -1., -1.15], np.float32)
    s0, s1 = (vm[np.argmin(np.abs(al - a_ * H_) + np.abs(ang - np.radians(an)) * 40)] for a_, an in ((.62, 40), (.70, 20))); u = np.clip((pt - s0) @ (s1 - s0) / ((s1 - s0) @ (s1 - s0)), 0, 1); d_ = np.linalg.norm(pt - s0 - u[:, None] * (s1 - s0), axis=1); g = np.exp(-(d_ / .38) ** 2) * sm(u, 0, .2) * (1 - sm(u, .8, 1)); dc += g[:, None] * np.array([.03, -.10, -.08], np.float32); dh += g * .05 / mm
    return dh, dc
