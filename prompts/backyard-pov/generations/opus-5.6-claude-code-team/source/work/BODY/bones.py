"""Bones and tendons of an adult man's hand, sculpted on the dense rest mesh (mm along the skin normal). Palm side of the fingers stays as it is, so contacts do not move."""
import numpy as np; from scipy.spatial import cKDTree
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); un = lambda a: a / np.linalg.norm(a)
def sculpt(h, v, nn, W, J, FN, k=1.):
    """returns the offset in mm per vertex"""
    V = v * 1000; t0 = h.b.t0 * 1000; g = lambda n: t0[J["r_" + n]]; wr, el = g("wrist"), g("lowarm"); w = lambda *a: np.asarray(W[:, [J["r_" + x] for x in a]].sum(1)).ravel(); ax = un(wr - el); H = np.zeros(len(v))
    ha = un(g("middle1") - wr); zb = -h.b.B0[J["r_middle1"]][:, 2]; zb = un(zb - ha * (zb @ ha)); rs = np.cross(ha, zb); rs = un(rs * np.sign((g("index1") - g("pinky1")) @ rs)); fz = lambda q: un(-h.b.B0[J["r_" + q]][:, 2]); tree = cKDTree(V)
    def surf(p, d):   # skin point above p in direction d
        d = un(d); q = V - p; t = q @ d; l = np.linalg.norm(q - np.outer(t, d), axis=1); m = (l < 2.5) & (t > 0) & (t < 32) & (nn @ d > .15); return V[m][np.argmax(t[m] - 3 * l[m])] if m.any() else None
    def path(P, D, n=60):   # points and look directions -> curve on the skin
        P, D = np.array(P, float), np.array(D, float); t = np.linspace(0, len(P) - 1, n); i = np.clip(t.astype(int), 0, len(P) - 2); u = (t - i)[:, None]; pts = [surf(a, b_) for a, b_ in zip(P[i] * (1 - u) + P[i + 1] * u, D[i] * (1 - u) + D[i + 1] * u)]; pts = np.array([q for q in pts if q is not None]); 
        for _ in range(6): pts[1:-1] = .5 * pts[1:-1] + .25 * (pts[2:] + pts[:-2])
        tt = np.linspace(0, len(pts) - 1, 400); j = np.clip(tt.astype(int), 0, len(pts) - 2); u = (tt - j)[:, None]; return pts[j] * (1 - u) + pts[j + 1] * u
    def ridge(P, D, amp, sig, a=.12, b_=.12, dr=None):
        c = path(P, D); d, i = cKDTree(c).query(V, distance_upper_bound=sig * 3.5); m = np.isfinite(d); e = i[m] / 399.; f = sm(e, 0, a) * (1 - sm(e, 1 - b_, 1)); dd = un(np.mean(D, 0)); H[m] += amp * np.exp(-(d[m] / sig) ** 2) * f * sm(nn[m] @ dd, -.1, .45)
    def bump(p, d, amp, sig, s2=None, along=None):
        c = surf(p, d); 
        if c is None: return print("no surface for bump", p)
        q = V - c; r2 = (q ** 2).sum(1) / sig ** 2
        if along is not None: t = q @ un(along); r2 = ((q ** 2).sum(1) - t * t) / sig ** 2 + t * t / s2 ** 2
        H[:] += amp * np.exp(-r2) * sm(nn @ un(d), -.1, .4)
    M = {q: g(q + "1") for q in FN[1:]}; Z = {q: fz(q + "1") for q in FN[1:]}
    # knuckle heads and the hollows between them
    for q, a, s in (("index", 1.7, 6.0), ("middle", 2.1, 6.2), ("ring", 1.5, 5.6), ("pinky", 1.4, 5.0)): d1 = un(g(q + "2") - M[q]); bump(M[q] + d1 * 1.0, Z[q] * .95 + ha * .1, a, s, s * 1.25, d1)
    for a, b_ in (("index", "middle"), ("middle", "ring"), ("ring", "pinky")): c = (M[a] + M[b_]) / 2; bump(c + ha * 1, zb, -1.5, 4.2, 8., ha); bump(c * .62 + wr * .38, zb, -.75, 4.6, 17., ha)
    # extensor tendons fan out from the wrist
    for q, o, a in (("index", 5., .95), ("middle", 1.5, 1.15), ("ring", -2.5, 1.0), ("pinky", -7., .75)): ridge([wr + rs * o + ha * 6, wr * .45 + M[q] * .55 + rs * o * .3, M[q] - ha * 1.], [zb, zb, Z[q]], a, 2.1, .25, .08)
    # finger joints a little wider than the bones between them
    for q in FN[1:]:
        for j, a, s in (("2", .75, 4.2), ("3", .40, 3.2)):
            c = g(q + j); p_ = g(q + str(int(j) - 1)); nx = g(q + "3") if j == "2" else g(q + "_null"); d1 = un(un(c - p_) + un(nx - c)); t = (V - c) @ d1; fw = w(q + "1", q + "2", q + "3", q + "_null"); up = sm(nn @ fz(q + j), -.55, .3); H += a * np.exp(-(t / s) ** 2) * sm(fw, .5, .9) * up
            m = (p_ + c) / 2; t = (V - m) @ un(c - p_); H -= (.55 if j == "2" else .35) * np.exp(-(t / 6.) ** 2) * sm(fw, .6, .95) * up
    # thumb: long tendon to the back of the wrist, short tendon to the outer wrist, the hollow between them, knuckle
    t1, t2, t3, tn = g("thumb1"), g("thumb2"), g("thumb3"), g("thumb_null"); zt = fz("thumb3"); z2 = un(fz("thumb2")); dt = un(t2 - t1)
    lis = wr + rs * 6 - ax * 10; sty = wr + rs * 14 - ax * 6; zs = un(rs + zb * .25)
    ridge([t3 - un(t3 - t2) * 3, t2, (t2 + t1) / 2, (t1 + lis) / 2 , lis], [zt, z2, un(z2 + zb * .5), un(zb + rs * .5), zb], 1.75, 2.1, .1, .2); ridge([t2, (t1 + t2) / 2, t1, sty, sty - ax * 14], [un(z2 + rs * .2), un(rs * .7 + z2 * .5), un(rs + z2 * .2), zs, zs], 1.55, 2.2, .12, .25)
    hol = (t1 * .55 + wr * .45) + rs * 2; bump(hol, un(rs * .8 + zb * .7), -2.0, 5.2, 8.5, un(t1 - wr)); bump(t2, z2, 1.3, 5.2); bump(t3, zt, .8, 4.6); bump(sty - ax * 3, zs, 1.2, 7.0)
    # outer wrist bone (ulna head)
    bump(wr - rs * 13 - ax * 19, un(zb * .75 - rs * .75), 3.2, 7.5); bump(wr - rs * 14 - ax * 3, un(zb * .7 - rs * .7), -1.1, 5.5)
    # wrist slightly flatter and narrower just behind the hand
    s = (V - wr) @ ax; r = V - wr - np.outer(s, ax); H -= .9 * np.exp(-((s + 12) / 14) ** 2) * np.abs(sm(nn @ rs, .1, .9)) + .6 * np.exp(-((s + 14) / 14) ** 2) * sm(-(nn @ zb), .1, .8)
    H *= k; return H
