"""Real crops in rows for the fields beside the flight path: strips 0.9 m long, three of each kind, scattered in NEAR."""
import math, numpy as np
import smallkit as K
from plants import patch, source, leaf
SP = {0: ("cabbage", .62), 1: ("leek", .74), 2: ("canola", .46), 3: ("earth", .70), 5: ("phlox", .56)}
def strips():
    r = np.random.default_rng(921); G = source("jp_src_strip"); M = K.mats("jp"); mt = list(M.values()); m = {q: i for i, q in enumerate(M)}; IX = {}; k = 0; line = lambda n, w: np.c_[r.uniform(-.5, .5, n), r.normal(0, w, n)]
    lk, st, lo = leaf("jp_crop_leek", (.42, .46, .30), (.065, .125, .055), (.13, .21, .095), tr=.2), leaf("jp_crop_stem", (.060, .100, .024), (.13, .20, .045), (.30, .34, .06), tr=.3), leaf("jp_crop_low", (.040, .070, .018), (.10, .16, .035), (.18, .25, .06), tr=.3)
    def clods(b, r, n, w, h):
        for _ in range(n): K.ell(b, (r.uniform(-.5, .5), r.normal(0, w), h * r.random()), np.array([1., r.uniform(.6, 1.), r.uniform(.5, .8)]) * r.uniform(.02, .07), m["mud"], (8, 6), None, r.random(), .3)
    def petals(b, r, P, R, mm, nq=5):
        """small open flowers, every petal one leaf-shaped plate"""
        for p in P:
            q = r.random(); n = r.normal(0, .45, 3) + (0, 0, 1); n /= np.linalg.norm(n); u = np.cross(n, (1, .2, 0)); u /= np.linalg.norm(u); v = np.cross(n, u); s = R * r.uniform(.75, 1.2)
            for a in np.arange(nq) / nq * 6.283 + r.random() * 6: d = u * math.cos(a) + v * math.sin(a); e = np.cross(n, d); b.add(np.array([p, p + d * s * .6 - e * s * .36, p + d * s + n * s * .1, p + d * s * .6 + e * s * .36]), quads=[[0, 1, 2, 3]], mat=m[mm], rnd=q)
    for j in range(3):
        n_ = lambda kind: f"jp_strip_{k:02d}_{kind}"; rr = np.random.default_rng(930 + j)
        def put(kind): 
            nonlocal k
            IX.setdefault(kind, []).append(k); k += 1
        b = K.Build(); clods(b, rr, 10, .16, .02)
        for x in (-.24, .22): q = K.Build(); K.leaves(q, m, rr, 12, .27, .12, (.55, 1.35), spread=.02); K.leaves(q, m, rr, 8, .17, .085, (.1, .6), spread=.015); K.ell(q, (0, 0, .09), (.08, .08, .07), m["leaf"], (10, 7), None, .7, .2); b.merge(q, K.T(x + rr.normal(0, .03), rr.normal(0, .03), 0, rr.random() * 6))
        b.out(n_("cabbage"), mt, G); put("cabbage")
        P = np.c_[np.arange(-.48, .5, .07), rr.normal(0, .012, 14)]; patch(n_("leek"), G, lk, r, P, [.58, .66, .52][j], .022, .42, 7, .010, 4, .2); put("leek")
        b = K.Build(); clods(b, rr, 26, .17, .06); b.out(n_("earth"), mt, G); put("earth")
        b = K.Build(); X = np.c_[rr.uniform(-.5, .5, 34), rr.normal(0, .15, 34)]; H = rr.uniform(.72, 1.08, 34)
        for (x, y), h in zip(X, H): lx, ly = rr.normal(0, .05, 2); b.tube([(x, y, 0), (x + lx * .4, y + ly * .4, h * .6), (x + lx, y + ly, h)], .0055, 4, m["leaf"], rnd=.2 + .3 * rr.random()); K.leaves(b, m, rr, 0, .1, .02, (.4, 1.)); petals(b, rr, np.c_[x + lx + rr.normal(0, .028, 15), y + ly + rr.normal(0, .028, 15), h + rr.uniform(-.13, .05, 15)], .017, "yellow", 4)
        for x, y in line(9, .13): q = K.Build(); K.leaves(q, m, rr, 5, .30, .05, (.5, 1.3), spread=.02); b.merge(q, K.T(x, y, rr.uniform(.05, .35), rr.random() * 6))
        b.out(n_("canola"), mt, G); put("canola")
        b = K.Build(); X = line(230, .19); petals(b, rr, np.c_[X, .055 + .05 * np.cos(X[:, 1] * 6) + rr.normal(0, .012, 230)], .017, ("pink", "pink", "purple")[j], 5); q_ = b; q_.out(n_("phlox"), mt, G); put("phlox")
        patch(n_("canolafoot"), G, st, r, line(70, .16), .5, .012, .5, 1, .02, 2, .3); put("canolafoot"); patch(n_("phloxfoot"), G, lo, r, line(260, .20), .075, .013, .9, 1, .02, 1, .4); put("phloxfoot"); patch(n_("bank"), G, [lo, st, lo][j], r, r.normal(0, .17, (90, 2)), [.20, .34, .27][j], .011, .8, 2, .04, 3, .4); put("bank")
    return G, IX
def field(ST, k, w, l, at, rn, ok):
    """rows of one field; at(u, v) -> world x, y; ok(x, y) -> bool"""
    nm, sp = SP[k]
    def add(n, u, v, turn=0., s=(.85, 1.15)):
        p, q = at(u, v), at(u + .4, v); g = ok(p[:, 0], p[:, 1])
        if g.any(): ST.setdefault(n, []).append(np.c_[p, np.arctan2(q[:, 1] - p[:, 1], q[:, 0] - p[:, 0]) + turn, rn.uniform(*s, len(p))][g])
    for y in np.arange(-l / 2 + .55, l / 2 - .3, sp):
        if k in (2, 5) and abs(abs(y + l * .12) - .85) < .20: continue                                            # wheel tracks
        u = np.arange(-w / 2 + .5, w / 2 - .4, .86) + rn.normal(0, .06); u = u[rn.random(len(u)) > .04]; f = .92 + .14 * math.sin(y * .7 + w); v = y + rn.normal(0, .03, len(u)); add(nm, u, v, s=(.84 * f, 1.16 * f))
        if k in (2, 5): add(nm + "foot", u[::2] + .1, v[::2], s=(1., 1.45))
        if k in (0, 1): add("earth", u[::6] + .2, v[::6] + sp / 2, s=(.4, .7))
    for s in (-1, 1): u = np.arange(-w / 2, w / 2, .7); add("bank", u, s * l / 2 + rn.normal(0, .18, len(u)), s=(.55, 1.3)); v = np.arange(-l / 2, l / 2, .7); add("bank", s * w / 2 + rn.normal(0, .18, len(v)), v, math.pi / 2, (.55, 1.3))
