"""What is buried in Brazil's cut faces. Called from build.py after the slab: run(ctx)"""
import math, traceback, numpy as np
import a3lib as A, a3finds as D, people as pp, mats as MT, caverns
from a3faces import Face, holes, flat, light_finds
from a3geo import fbm
OK, BAD = [], []


def run(ctx):
    CUT, cars = ctx["CUT"], ctx.get("cars"); m = D.mats("br"); FI, FO, FR = (Face("br", s, 140) for s in ("in", "out", "rim")); done = lambda k, n: k.build("br_find_" + n, m, CUT); calm = {"in": [(556, 78)], "out": [(780, 76), (1070, 74)], "rim": [(202, 88), (-190, 90)]}; [(q.carve(1.9, (15.0, 8.0), 9.5, 21 + i), MT.strata(q, q.side, [(u, q.z(u, dep) + 14, 27, 18) for u, dep in calm[q.side]])) for i, q in enumerate((FI, FO, FR))]
    def folk(k, n, pts, act="stand", look=(0, -1), kind="br", seed=1): P = k.w(np.array(pts, float)); h = [(look[0] * k.c - look[1] * k.s, look[0] * k.s + look[1] * k.c)] * len(pts); pp.crowd([tuple(p) for p in P], h, kind=kind, seed=seed, action=act, lod=1, coll=CUT, name="br_find_folk_" + n)
    def find(f):
        try: f(); OK.append(f.__name__)
        except Exception: BAD.append(f.__name__); traceback.print_exc()
    def upto(z_, lo, hi): return lambda X, Z: np.where(Z < z_, lo, hi)
    def metro(F, u, dep, hw, n):
        x1 = min(hw - 3 + (dep - 6) * 1.6, hw * 1.16); xs = x1 - (dep - 6.2) * 1.6; q = dep - 1.0; k, d = F.pocket(u, F.z(u, dep), hw, q, upto(8.0, 13, 3.4), CUT, seed=int(u), shape=flat(holes(("b", -hw, hw, 0, 7.4), ("l", hw, 3.1, hw * 1.2, 3.1, 2.7), ("l", -hw, 3.1, -hw * 1.2, 3.1, 2.7), ("l", xs, 6.4, x1, dep - 2.6, 1.75), ("b", -hw * .42 - 1.5, -hw * .42 + 1.5, 7, dep - 1.4))), rough=.2, line=(m[D.CONC], .55), sub=.24); w = hw - .8; B = k.box; B(-w, w, 11.4, 11.6, 0, 6.6, D.TILE); B(-w, w, .2, 4.6, 0, 1.0, D.CONC); B(-w, w, 4.45, 4.6, 1.0, 1.03, D.GOLD); B(-w, w, 8.6, 11.4, 0, 1.0, D.CONC)
        D.stairs(k, xs - 8.5, 1.0, xs, 6.4 - 1.5, .3, 2.9); D.stairs(k, xs, 6.4 - 1.5, x1, dep - 4.2, .3, 2.9); xl = -hw * .42; [k.box(xl + a * 1.3 - .08, xl + a * 1.3 + .08, .3 + b * 2.6, .46 + b * 2.6, 1.0, dep - 1.6, D.IRON) for a in (-1, 1) for b in (0, 1)]; [k.box(xl - 1.3, xl + 1.3, .3, .4, z, z + .08, D.IRON) for z in np.arange(3, dep - 2, 2.2)]; k.box(xl - 1.1, xl + 1.1, .5, 2.7, dep * .55, dep * .55 + 2.5, D.GLASS); k.box(xl - 1.15, xl + 1.15, .5, 2.7, dep * .55 + 2.5, dep * .55 + 2.7, D.LIT, 0, .3); k.box(xl - 1.15, xl + 1.15, .5, 2.7, dep * .55 - .15, dep * .55, D.IRON)
        for x in np.arange(-w, w, 1.4): [B(x, x + 1.32, 11.32, 11.4, z, z + .5, D.TILE, 0, (x * 7.7 + z) % 1) for z in np.arange(1.1, 4.8, .55)]
        for x in np.arange(-w + 3, w - 2, 7.5): B(x - .35, x + .35, 1.4, 2.1, 1.0, 6.4, D.WHITE); B(x + 1.6, x + 4.4, .9, 1.05, 4.2, 4.9, D.PAINT, 0, .3); B(x + 1.2, x + 5.4, 1.6, 1.9, 6.1, 6.2, D.LIT, 0, .3); B(x + 1.2, x + 5.4, 9.6, 9.9, 6.1, 6.2, D.LIT, 0, .1); B(x + 2, x + 3.6, 2.6, 3.0, 1.4, 1.5, D.WOOD); B(x + 2.2, x + 3.4, 11.2, 11.3, 2.2, 4.0, D.PAINT, 0, (x * .37) % 1)
        B(-w, w, 1.2, 3.0, 6.3, 6.5, D.CONC); D.train(k, -w + 1, max(1, int((2 * w - 2) / 19.7)), 4.9, seed=n); done(k, f"metro{n}"); g = np.random.default_rng(n); folk(k, f"metro{n}", [(x, y, 1.0) for x, y in zip(g.uniform(-w + 1, xs - 10, 34), g.uniform(.5, 3.9, 34))], look=(.3, 1), seed=n); tt = np.linspace(.08, .9, 7); folk(k, f"stair{n}", [(xs + (x1 - xs) * t_, 1.0 + .9 * (i % 2), 4.9 + (dep - 9.1) * t_) for i, t_ in enumerate(tt)], "walk", (1, 0), seed=n + 9)
    def road(F, u, dep, hw, n):
        """road tunnel cut open lengthwise: two lanes, lamps, jet fans, cars and buses, a cross passage and an air shaft"""
        k, d = F.pocket(u, F.z(u, dep), hw, dep * .84, upto(7.4, 11.5, 3.0), CUT, seed=n + 40, shape=flat(holes(("b", -hw * 1.17, hw * 1.17, 0, 7.0), ("b", -6.4, -3.4, 6.5, dep - 1.6), ("b", 9, 17, 9.4, 13.0), ("l", 16, 11.0, 19.5, 6.6, 1.1))), rough=.2, line=(m[D.CONC], .6), sub=.24); B = k.box; w = hw * 1.16
        B(-w, w, .2, 11.4, -.2, .12, D.DARK, 0, .5); B(-w, w, .2, 1.2, .1, .45, D.CONC); B(-w, w, 10.2, 11.4, .1, .45, D.CONC); B(-w, w, 11.2, 11.4, .4, 3.6, D.TILE); [B(x, x + 2.6, 5.6, 5.75, .125, .14, D.WHITE) for x in np.arange(-w, w, 6)]; [B(-w, w, y, y + .13, .125, .14, D.WHITE) for y in (1.6, 9.7)]
        for x in np.arange(-w + 2, w - 1, 4.2): [B(x, x + 2.2, y, y + .35, 6.55, 6.65, D.LIT, 0, .15) for y in (3.4, 8.0)]
        for x in np.arange(-w + 8, w - 4, 17): [k.tube([(x + a, y, 5.9), (x + b, y, 5.9)], r, D.IRON, 14) for y in (4.7, 6.7) for a, b, r in ((-1.6, 1.6, .55), (-1.9, -1.6, .62), (1.6, 1.9, .62))]; B(x + 6, x + 9, 2.4, 2.55, 5.0, 6.1, D.PAINT, 0, .42); B(x + 4, x + 4.9, 11.1, 11.25, .45, 2.5, D.PAINT, 0, .02)
        B(9.2, 16.8, 2.4, 2.9, 9.4, 12.2, D.IRON); [B(x, x + 1.1, 2.3, 2.42, 9.7, 11.8, D.PAINT, 0, .3 + .1 * i) for i, x in enumerate(np.arange(9.5, 16, 1.5))]; B(9.2, 16.8, 1.0, 2.0, 12.6, 12.7, D.LIT, 0, .2); D.ladder(k, 18.9, .9, .4, 10, .5); D.ladder(k, -4.9, 2.4, .4, dep - 1.8); [k.tube([(x_, 2.2, .4), (x_, 2.2, dep - 2)], .14, D.IRON, 8) for x_ in (-5.9, -5.5, -3.8)]; done(k, f"road{n}")
        g = np.random.default_rng(n); P, Y, V = [], [], []; an = math.atan2(k.s, k.c)
        for y, sg in ((3.2, 1), (4.9, 1), (6.9, -1), (8.6, -1)):
            x = -w + 3 + g.uniform(0, 5)
            while x < w - 5: P.append((x, y, .14)); Y.append(an - sg * math.pi / 2 + g.normal(0, .01)); V.append(int(g.integers(0, 6)) if g.random() < .8 else 9); x += g.uniform(7.5, 13)
        A.scatter(f"br_find_traffic{n}", CUT, cars, k.w(np.array(P)), np.array(Y), np.ones(len(P)), np.array(V)); folk(k, f"road{n}", [(11, 1.4, 9.42), (14.4, 1.5, 9.42), (-20, .7, .46)], look=(.1, 1), seed=n)
    def sewer(F, u, dep, n):
        q = dep + 1.2; k, d = F.pocket(u, F.z(u, dep), 13, q, 4.2, CUT, seed=n + 7, shape=holes(("l", -13, 2, 13, 2, 2.0), ("l", 3, 2, 3, dep - 1.4, .75), ("l", -8, 2.4, -11.5, 5.4, .8), ("l", 8.5, 2.4, 12.5, 5.0, .6)), rough=.3, line=(m[D.STONE], .42), sub=.13); B = k.box; B(-13.6, 13.6, .5, 3.4, .15, .75, D.WATER); B(-13.6, 13.6, .1, .9, 0, 1.0, D.STONE); B(-13.6, 13.6, 3.1, 4, 0, 1.1, D.STONE); D.ladder(k, 3, .8, 1, dep - 1.5)
        for x in np.arange(-12, 12.1, 3): k.tube([(x, 2 + 1.95 * math.cos(a), 2 + 1.95 * math.sin(a)) for a in np.linspace(.0, math.pi, 12)], .13, D.CONC, 6)
        k.tube([(-7, 3.6, 3.0), (-7, 1.9, 3.0)], .35, D.CONC, 9); D.lantern(k, -3, 1.2, 2.7, .12); D.lantern(k, 6, 1.2, 2.7, .12); done(k, f"sewer{n}"); folk(k, f"sewer{n}", [(-2.0, .6, 1.0), (4.6, .55, 1.0)], look=(1, 0), seed=n)
    def geode(F, u, dep, hw, hh, n, mat=D.AMETH): k, d = F.pocket(u, F.z(u, dep), hw, hh, hw * .8, CUT, seed=n, rough=.5, shape=D.geode_shape(hw, hh, n)); D.geode(k, hw, hh, d, n, mat, int(hw * 420)); g = np.random.default_rng(n); [D.vein(k, [(hw * 1.05 * math.cos(a), hh * .5 + hh * .54 * math.sin(a)), (hw * 1.5 * math.cos(a + .2), hh * .5 + hh * .8 * math.sin(a + .2)), (hw * 2.1 * math.cos(a + .1), hh * .5 + hh * 1.0 * math.sin(a + .1))], .30, n + i, D.SPAR) for i, a in enumerate(g.uniform(-.4, 3.5, 5))]; [k.box(x - .10, x + .10, d * .5, d * .5 + .2, hh * .97, hh * .99, D.LIT, 0, .5) for x in (-hw * .3, hw * .3)]; D.lantern(k, hw * .35, 1.2, hh * .10, .12); done(k, f"geode{n}")
    def bones(F, u, dep, hw, hh, L, kind, n): k, d = F.pocket(u, F.z(u, dep), hw, hh, 3.0, CUT, seed=n, rough=.8); D.skeleton(k, -L * .5, .25, 1.5, L, kind, n); D.rubble(k, -hw * .8, hw * .8, .3, 2.6, 60, .08, .30, n); D.lantern(k, hw * .55, .5, .1, .10); done(k, f"bones{n}")
    def tree_roots(F, u, n, dep=16): z = F.top(u); k = F.kit(u, z - 8, 6, 8); D.roots(k, 0, -.05, 7.6, 8 - dep, dep * 1.0, n, .36, 9); done(k, f"roots{n}")
    def nest(F, u, n):
        g = np.random.default_rng(n); ch = [(-5, 8.5, 1.3), (-1.2, 7.6, 1.0), (3.6, 8.3, 1.5), (-3.4, 4.6, 1.6), (1.6, 4.2, 1.3), (6.2, 4.8, 1.2), (-.6, 1.3, 1.7), (4.6, 1.2, 1.3), (-6.4, 1.8, 1.1)]; li = [(0, 1), (1, 2), (0, 3), (1, 4), (2, 5), (3, 6), (4, 6), (5, 7), (3, 8), (4, 7)]
        P = [("o", x, z, r * 1.25, r * .8) for x, z, r in ch] + [("l", ch[a][0], ch[a][1], ch[b][0], ch[b][1], .26) for a, b in li] + [("l", -5, 8.5, -6, 12.6, .24), ("l", 3.6, 8.3, 4.6, 12.6, .24), ("l", -1.2, 7.6, -.8, 12.6, .22)]
        k, d = F.pocket(u, F.z(u, 13), 9, 13.2, 1.7, CUT, seed=n, shape=holes(*P), rough=.4, sub=.16); [D.ell(k, (x + g.normal(0, .3), .95, z - r * .32), (r * .85, .5, r * .42), D.SHELL, g.random(), 12, 8) for x, z, r in ch]
        for a, b in li:
            for t in g.uniform(0, 1, 9): p = np.array(ch[a][:2]) * (1 - t) + np.array(ch[b][:2]) * t; D.ell(k, (p[0], .55, p[1] - .12), (.12, .05, .05), D.CLAY, .2, 6, 4); D.box_r(k, (p[0], .5, p[1] + .06), (.16, .01, .13), D.LEAF, g.uniform(0, 3))
        done(k, f"nest{n}")
    def urns(F, u, dep, n):
        k, d = F.pocket(u, F.z(u, dep), 6, 3.4, 3.6, CUT, seed=n); g = np.random.default_rng(n); [D.urn(k, x, y, s, D.CLAY, g.random()) for x, y, s in ((-3.6, 1.6, 1.3), (-2.1, 2.3, 1.0), (-.9, 1.3, .8), (2.4, 1.7, 1.5), (3.9, 1.2, .8), (3.6, 2.5, 1.0))]; D.skeleton(k, -.6, .1, .9, 1.8, "man", n); [D.box_r(k, (x, 1.0, .12), (.9, .04, .06), D.WOOD, .1 * x) for x in (-1.6, .4, 1.4)]; [D.ell(k, (g.uniform(-4, 4), g.uniform(.4, 1.6), .05), (.06, .06, .04), D.PAINT, g.random(), 6, 4) for _ in range(50)]; D.lantern(k, 1.2, 2.2, .05, .09); done(k, f"urns{n}")
    def wreck(F, u, dep, n, L=26, h=5.0): k, d = F.pocket(u, F.z(u, dep), L * .58, h * 1.75, 8, CUT, seed=n, floor=.8, rough=1.1); D.hull(k, -L * .46, L * .44, 1.0, h, 2.6, n); g = np.random.default_rng(n); [D.cannon(k, x, .8, .1, 1.0, r) for x, r in ((-L * .3, .1), (-L * .05, 2.9), (L * .22, -.15))]; D.chest(k, L * .10, 1.3, .05, 1.5, 160, n); D.chest(k, -L * .18, 1.5, .05, 1.0, 40, n + 1); [D.urn(k, g.uniform(-L * .45, L * .45), g.uniform(.6, 1.6), g.uniform(.5, .9), D.CLAY, g.random()) for _ in range(16)]; D.anchor(k, L * .47, .9, .1, 1.1); D.rubble(k, -L * .5, L * .5, .3, 6, 90, .1, .45, n); D.lantern(k, 0, .5, .1, .12); done(k, f"wreck{n}")
    def mine(F, u, dep, n, hw, hh, drifts, chambers, veins, water=None):
        k, d = F.pocket(u, F.z(u, dep), hw, hh, lambda X, Z: 5.6 + 2.6 * np.clip(fbm(X / 6, Z / 6, 3, n + 60) * 2 + .4, 0, 1), CUT, seed=n, rough=1.5, sub=.25, m=1.05, shape=holes(*[("l", a[0], a[1], b[0], b[1], r * (1 + .10 * math.sin(3 * i_ + n))) for q_, r in drifts for i_, (a, b) in enumerate(zip(q_, q_[1:]))], *[("o", *c) for c in chambers]))
        st = D.workings(k, drifts, chambers, n); [D.vein(k, v, w, n + i, D.SPAR, .3) for i, (v, w) in enumerate(veins)]
        if water: k.box(water[0], water[1], .7, 6, water[2] - .6, water[2], D.WATER)
        done(k, f"mine{n}"); folk(k, f"mine{n}", st, look=(.3, 1), seed=n)
    def lode(F, u, dep, n, pts, mat, w=.8, size=1.0):
        """a vein of white quartz with gem crystals standing on both sides of it, in a dark selvage"""
        k = F.kit(u, F.z(u, dep), 12, 12); g = np.random.default_rng(n + 7); D.vein(k, pts, w, n, D.SPAR); p = np.array(pts, float); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        for _ in range(int(s_[-1] * 9)):
            t = g.random() * s_[-1]; q = np.array([np.interp(t, s_, p[:, i]) for i in (0, 1)]); e = np.array([np.interp(min(t + .4, s_[-1]), s_, p[:, i]) for i in (0, 1)]) - q; e /= np.hypot(*e) + 1e-6; nn = np.array((-e[1], e[0])) * g.choice([-1, 1]); q = q + nn * w * g.uniform(.1, 1.1); l = size * g.uniform(.25, 1.0) * (1.7 if g.random() < .10 else 1); D.crystal(k, (q[0], .12, q[1]), (nn[0] * .7 + g.normal(0, .5), -g.uniform(.15, .7), nn[1] * .7 + g.normal(0, .5)), l, l * g.uniform(.14, .24), mat, g.random())
        done(k, f"lode{n}")
    def cleft(F, u, dep, n, pts, r=1.0):
        """an open fault: a crooked gash full of broken blocks, ferns where water comes out, a trickle below"""
        g = np.random.default_rng(n + 3); p = np.array(pts, float); hw, hh = np.abs(p[:, 0]).max() + 3, p[:, 1].max() + 3; w_ = [r * g.uniform(.35, 1.5) for _ in p]; w_[0] *= .3; w_[-1] *= .25
        k, d = F.pocket(u, F.z(u, dep), hw, hh, 3.4, CUT, seed=n, rough=1.8, sub=.26, m=1.05, shape=holes(*[("l", *(a + (b - a) * t0), *(a + (b - a) * (t0 + .25)), w0 + (w1 - w0) * (t0 + .12)) for a, b, w0, w1 in zip(p, p[1:], w_, w_[1:]) for t0 in (0, .25, .5, .75)]))
        for a, b, w0 in zip(p, p[1:], w_):
            for _ in range(int(np.hypot(*(b - a)) * 5)): q = a + (b - a) * g.random(); e = g.uniform(.18, .75) * min(1.0, w0); D.box_r(k, (q[0] + g.normal(0, w0 * .5), g.uniform(.5, 2.2), q[1] + g.normal(0, w0 * .3)), (e * 1.4, e, e), D.STONE if g.random() < .8 else D.DARK, g.uniform(0, 3), g.random())
            for _ in range(int(np.hypot(*(b - a)) * 1.6)): q = a + (b - a) * g.random(); [D.box_r(k, (q[0] + .28 * math.cos(t), .15 - .05 * i, q[1] + .28 * math.sin(t)), (.62, .02, .13), D.LEAF, t, g.random()) for i, t in enumerate(g.uniform(-2.6, .4, 6))]
        done(k, f"cleft{n}")
    def garage(F, u, dep, n):
        x1 = 16 + (dep - 8) * 1.5; k, d = F.pocket(u, F.z(u, dep), 19, dep - 1.0, upto(7.9, 11, 3.2), CUT, seed=n, shape=flat(holes(("b", -16, 16, 0, 7.6), ("l", 9.5, 7.4, 20.5, dep - 2.4, 1.6), ("b", -12.6, -9.8, 7, dep - 1.4))), rough=.15, line=(m[D.CONC], .45), sub=.2); B = k.box; P, Y = [], []; D.stairs(k, 9.5, 6.2, 20.5, dep - 3.9, .3, 2.9); D.stairs(k, 4.6, 3.75, 9.5, 6.2, .3, 2.9); D.ladder(k, -11.2, 1.4, 3.8, dep - 1.6)
        for z in (0, 3.7): B(-15.4, 15.4, .1, 11, z - .25, z + .02, D.CONC); [B(x - .25, x + .25, y - .25, y + .25, z, z + 3.45, D.CONC) for x in (-15, -9, -3, 3, 9, 15) for y in (.8, 6)]; [B(x - 1.2, x + 1.2, 3.0, 3.2, z + 3.30, z + 3.38, D.LIT, 0, .3) for x in (-12, -6, 0, 6, 12)]; [(P.append((x, 3.2, z + .04)), Y.append(0)) for x in np.arange(-13.4, 14, 2.75) if (x * 3.3 + z) % 1 < .82]
        B(-15.6, 15.6, .1, 11, 7.4, 7.7, D.CONC); done(k, f"garage{n}"); W = k.w(np.array(P)); A.scatter(f"br_find_cars{n}", CUT, cars, W, np.full(len(W), math.atan2(k.s, k.c)), np.ones(len(W)), np.arange(len(W)) % 6)
    def piles(F, u, n, w=22):
        z = F.top(u); k = F.kit(u, z - 26, w / 2, 24); [k.tube([(x, .42, (i * 7 % 5) * 1.7), (x, .42, 24.4)], .62, D.CONC, 14, rnd=.5) for i, x in enumerate(np.arange(-w / 2, w / 2 + .1, 3.6))]; k.box(-w / 2 - 1.2, w / 2 + 1.2, -.4, 2.2, 24.2, 25.6, D.CONC); done(k, f"piles{n}")
    def pipe_run(F, u, w, dep, n): k = F.kit(u, F.z(u, dep), w / 2, 3); D.pipes(k, -w / 2, w / 2, 0, n); done(k, f"pipes{n}")
    def shells(F, u, dep, n):
        k, d = F.pocket(u, F.z(u, dep), 14, 5, 1.6, CUT, seed=n, shape=holes(("o", 0, 2.2, 13, 2.5)), rough=1.6); g = np.random.default_rng(n)
        for _ in range(2600):
            a_, r_ = g.uniform(0, 6.283), math.sqrt(g.random()); x, z = 12.6 * r_ * math.cos(a_), 2.2 + 2.4 * r_ * math.sin(a_); D.ell(k, (x, 1.3 - .2 * g.random(), z), (g.uniform(.10, .26), .09, g.uniform(.07, .16)), D.SHELL, g.random(), 6, 4, g.uniform(0, 3))
        D.skeleton(k, -7, .7, .75, 1.9, "man", n); D.skeleton(k, 3.6, 1.5, .75, 1.8, "man", n + 1); [D.urn(k, x, .9, .6, D.CLAY, g.random(), z) for x, z in ((-3.5, .5), (0, 1.8), (7.5, .5))]; done(k, f"sambaqui{n}")
    def grotto(F, u, dep, n):
        H_ = min(dep - 1.2, 27)
        k, d = F.pocket(u, F.z(u, dep), 20, H_, upto(10.5, 12, 3.6), CUT, seed=n, rough=2.4, sub=.26, shape=flat(holes(("o", 0, 3.6, 17, 6.6), ("l", 6, 8, 9.5, 13, 1.5), ("l", 9.5, 13, 8.2, H_ - 1.0, 1.0), ("o", 10, 14.5, 3.6, 2.0), ("l", -12, 6, -19, 9.6, .9), ("o", -20, 10.4, 3.0, 1.7)))); g = np.random.default_rng(n); D.roots(k, 8.2, 1.0, H_ - 1.2, 9, 2.2, n, .16, 6); [D.lantern(k, x_, 1.4, z_, .12) for x_, z_ in ((10.5, 13.2), (-20, 9.4))]; k.box(-14.2, 14.2, 1.1, 12, .2, 1.0, D.WATER); [D.ell(k, (x_ + g.normal(0, .4), .9 + g.normal(0, .3), .55), (g.uniform(.5, 1.2), .6, g.uniform(.35, .8)), D.STONE, g.random(), 9, 6) for x_ in np.arange(-14.6, 14.8, .9)]
        for _ in range(240): x, y = g.uniform(-14.5, 14.5), .7 + 9 * g.random(); h = 3.6 + 6.6 * math.sqrt(max(.03, 1 - (x / 17)**2)) + .35; l = .5 + 5.4 * g.random()**3.0; D.cone(k, (x, y, h), .07 * l + .12, -l, D.SHELL, g.random()); (g.random() < .45) and D.cone(k, (x, y, .7), .13 * l + .10, l * .62, D.SHELL, g.random())
        for x, y in ((-11, 3), (-6.5, 6.5), (5.5, 6.8), (11.5, 3.4)): h = 3.6 + 6.6 * math.sqrt(1 - (x / 17)**2); zc = np.linspace(.6, h + .3, 9); k.lathe([(.55 + .5 * abs(2 * t_ - 1)**2.4 + .08 * math.sin(i_ * 2.3), z__) for i_, (t_, z__) in enumerate(zip(np.linspace(0, 1, 9), zc))], D.SHELL, (x, y), 14)
        [D.lantern(k, x, 1.4, 1.2, .14) for x in (-9, 0, 8)]; k.box(-4, -1.4, 1.6, 2.6, 1.0, 1.35, D.WOOD); done(k, f"grotto{n}"); folk(k, f"grotto{n}", [(-3.2, 2.1, 1.35), (-2.2, 2.1, 1.35)], look=(1, 0), seed=n)
    def entry_roots(): tree_roots(FI, 505, 1); tree_roots(FI, 300, 2); tree_roots(FI, 140, 3, 12)
    def entry_nest(): nest(FI, 452, 1)
    def entry_urns(): urns(FI, 402, 7, 1)
    def entry_sloth(): bones(FI, 352, 18, 10, 8, 12.5, "sloth", 1)
    def entry_geode(): geode(FI, 538, 36, 12, 11, 1)
    def entry_mine(): mine(FI, 250, 37, 1, 29, 36, [([(-15, 34), (-11.5, 27), (-5, 18), (0, 10.5), (6.5, 3.0)], 1.35), ([(-5, 18), (-12, 17.2), (-20, 18.1), (-26, 17.0)], 1.65), ([(0, 10.5), (8, 11.2), (15, 10.3), (25, 11.8)], 1.8), ([(6.5, 3.0), (-3, 2.5), (-13, 3.1), (-19, 2.4)], 2.0), ([(6.5, 3.0), (15, 2.6), (22, 3.9)], 1.8), ([(-13, 3.1), (-15.8, 9.5), (-12.6, 17.0)], .8)],
        [(12.5, 7.0, 3.4, 4.4), (-23.5, 19.6, 3.8, 3.0), (2.0, 21.5, 2.6, 1.8)], [([(-19, 36), (-12, 24), (-3, 13.5), (4, 7), (11, -3)], .8), ([(-3, 13.5), (9, 15.6), (20, 14.4), (28, 17)], .4)])
    def entry_wreck(): wreck(FI, 912, 15, 1, 34, 6.4)
    def entry_whale(): bones(FI, 1015, 11.5, 17, 8.2, 28, "whale", 2)
    def entry_chest(): k, d = FI.pocket(792, FI.z(792, 7), 4.2, 3, 3, CUT, seed=5); D.chest(k, .6, 1.4, 0, 1.5, 220, 5); D.anchor(k, -2.4, 1.2, 0, .75); D.lantern(k, 2.8, .6, 0, .09); done(k, "chest")
    def entry_croc(): bones(FI, 640, 10, 9, 4.8, 12.5, "croc", 3)
    def exit_metro(): metro(FO, 1012, 19, 31, 1)
    def exit_sewer(): sewer(FO, 938, 9, 1)
    def exit_garage(): garage(FO, 1110, 13, 1)
    def exit_piles(): piles(FO, 1070, 1, 20); piles(FO, 896, 2, 18); piles(FO, 1156, 3, 26)
    def exit_pipes(): pipe_run(FO, 1000, 200, 6.2, 1)
    def exit_grotto(): grotto(FO, 706, 24, 1)
    def exit_roots(): tree_roots(FO, 560, 4); tree_roots(FO, 470, 5, 20); tree_roots(FO, 330, 6)
    def exit_croc(): bones(FO, 610, 12, 9, 5, 12.5, "croc", 4)
    def exit_geode(): geode(FO, 815, 32, 11, 10, 2, D.SPAR)
    def exit_urns(): urns(FO, 520, 8, 2)
    def exit_nest(): nest(FO, 420, 2)
    def exit_mine(): mine(FO, 864, 46, 2, 30, 45, [([(13, 44), (13.4, 31), (12.6, 13), (13.2, 2.4)], 1.3), ([(13, 32), (5, 32.8), (-2, 31.4), (-7, 32.5)], 1.5), ([(13, 20), (20, 19.2), (27, 20.8)], 1.6), ([(12.6, 13), (3, 11.8), (-6, 13.1), (-16, 11.9), (-26, 13.6)], 1.9), ([(13.2, 2.8), (5, 2.2), (-3, 3.2)], 1.8), ([(-16, 11.9), (-18.4, 6.4), (-23.5, 3.4)], 1.0)],
        [(-11.5, 17.4, 4.6, 5.0), (22.5, 23.2, 3.2, 2.9), (-25.5, 3.6, 3.2, 2.3)], [([(-29, 1), (-18, 9), (-10, 20), (-4, 27), (6, 38)], 1.0)], (-4.6, 12, 1.9))
    def rim_metro(): metro(FR, 232, 22, 34, 2)
    def rim_sewer(): sewer(FR, 148, 9, 2)
    def rim_pipes(): pipe_run(FR, 300, 180, 6.2, 2)
    def rim_shells(): shells(FR, 48, 8, 1)
    def rim_wreck(): wreck(FR, -205, 16, 2, 36, 6.8)
    def rim_whale(): bones(FR, -352, 12, 17, 8.2, 28, "whale", 5)
    def rim_geode(): geode(FR, 322, 44, 13, 12, 3)
    def rim_road(): road(FR, 392, 24, 32, 1)
    def rim_sloth(): bones(FR, 20, 28, 10, 8, 12.5, "sloth", 6)
    def rim_piles(): piles(FR, 180, 4, 22); piles(FR, 436, 5, 24)
    def rim_mine(): mine(FR, 98, 55, 3, 32, 40, [([(-25, 39), (-20, 32.5), (-15.5, 29)], 1.1), ([(-14, 28), (-8, 24), (-3, 19.5)], 1.15), ([(-3, 18.6), (3, 15), (9, 12)], 1.35), ([(9, 12), (15, 14.6), (21, 17)], 1.2), ([(8, 10), (1, 5.8), (-7, 6.6), (-13, 9)], 1.5), ([(21, 17), (26.4, 24), (25, 30)], .95)],
        [(-15.5, 29.4, 4.4, 2.7), (-3, 19.6, 5.2, 3.5), (9.5, 12.2, 6.2, 4.0), (21.5, 17.6, 3.6, 2.5), (-14, 9.2, 4.4, 2.7), (25, 31, 2.8, 2.0)], [([(-30, 23), (-17, 25), (-4, 16), (8, 9.5), (19, 11), (30, 3)], .7)])
    # the deep wall: what would otherwise be sixty metres of plain rock
    def deep_in(): geode(FI, 742, 66, 9, 11, 4); geode(FI, 682, 40, 5.5, 7, 5, D.SPAR); geode(FI, 1100, 48, 7, 8, 6, D.PARAIBA)
    def deep_in_mine(): cleft(FI, 606, 74, 4, [(-12, 1), (-8, 14), (-9.5, 24), (-1, 36), (3, 47), (12, 60)], 1.3); lode(FI, 556, 78, 1, [(-15, 0), (-6, 6), (2, 5), (13, 15), (19, 27)], D.EMERALD, .7, 1.1)
    def deep_in_cave():
        for u, dep in ((815, 40), (752, 40), (735, 44), (770, 36), (700, 42), (668, 44)):          # the sinkhole hall takes a lot of room here
            try: grotto(FI, u, dep, 2); print("[br] deep cave at", u, dep); return
            except ValueError: pass
        raise ValueError("no room for the deep cave")
    def deep_out(): geode(FO, 628, 60, 9, 10, 7); geode(FO, 1010, 52, 7, 8, 8, D.TOPAZ); geode(FO, 1120, 62, 6, 9, 9, D.SPAR); geode(FO, 420, 44, 6, 7, 10, D.ROSE)
    def deep_out_mine(): cleft(FO, 512, 72, 5, [(11, 0), (6, 13), (8, 25), (-2, 37), (-9, 45), (-10, 56)], 1.2); lode(FO, 780, 76, 2, [(-20, 12), (-9, 9), (1, 14), (10, 11), (22, 20)], D.PARAIBA, .6, 1.0); lode(FO, 1070, 74, 3, [(-12, 0), (-7, 10), (2, 15), (6, 27)], D.TOPAZ, .7, 1.1)
    def deep_out_cave(): grotto(FO, 930, 62, 4)
    def deep_rim(): geode(FR, -262, 33, 10, 12, 11); geode(FR, 168, 72, 7, 9, 12, D.SPAR); geode(FR, 36, 54, 7, 9, 13, D.PARAIBA); geode(FR, -420, 21, 6, 8, 14, D.ROSE)
    def deep_rim_mine(): cleft(FR, -72, 78, 6, [(-9, 0), (-3, 12), (-6, 23), (3, 35), (2, 46), (10, 58)], 1.4); lode(FR, 202, 88, 4, [(-24, 6), (-12, 12), (-2, 8), (9, 17), (25, 16)], D.TOPAZ, .7, 1.2); lode(FR, -190, 90, 5, [(-16, 22), (-7, 14), (3, 13), (14, 2)], D.EMERALD, .8, 1.2)
    def deep_rim_cave(): grotto(FR, -150, 30, 3); grotto(FR, 430, 74, 5)
    def dikes_roots(): tree_roots(FI, 420, 7, 18); tree_roots(FO, 240, 8, 20); tree_roots(FO, 610, 9, 14)
    for f in (entry_roots, entry_nest, entry_urns, entry_sloth, entry_geode, entry_mine, entry_wreck, entry_whale, entry_chest, entry_croc, exit_metro, exit_sewer, exit_garage, exit_piles, exit_pipes, exit_grotto, exit_roots, exit_croc, exit_geode, exit_urns, exit_nest, exit_mine, rim_metro, rim_sewer, rim_pipes, rim_shells, rim_wreck, rim_whale, rim_geode, rim_road, rim_sloth, rim_piles, rim_mine, deep_in, deep_in_mine, deep_in_cave, deep_out, deep_out_mine, deep_out_cave, deep_rim, deep_rim_mine, deep_rim_cave, dikes_roots): find(f)
    BAD.extend(caverns.run((FI, FO, FR), ctx["MAIN"], CUT, m))
    for F in (FI, FO, FR): F.close()
    light_finds("br", CUT, ctx["FAR"], 1500)
    print(f"[br] finds in the faces: {len(OK)} built", "FAILED " + str(BAD) if BAD else ""); return BAD
