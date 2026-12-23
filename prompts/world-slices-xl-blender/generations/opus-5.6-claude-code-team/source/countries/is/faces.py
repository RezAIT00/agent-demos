"""What is buried in Iceland's cut faces. HOLES: where the basalt columns of the faces must leave room; run(ctx) after the slab."""
import math, traceback, numpy as np
import a3lib as A, a3finds as D, a3kit as K, people as pp
from a3faces import Face, holes, flat, light_finds
from a3geo import fbm
ROWS = 150
# side: (u, depth of the floor, half width, height)
HOLES = {"in": [(456, 5.4, 8, 3.4), (398, 5.2, 11, 3.6), (520, 34, 17, 8.5), (300, 4.6, 4.5, 3), (872, 10, 15, 7.4), (205, 78, 5, 8)], "out": [(620, 5.2, 6, 3.6), (905, 19, 30, 7.2), (984, 5.2, 11, 3.6), (505, 25, 15, 8), (760, 33, 19, 9.5), (1092, 13, 9, 6)]}
OK, BAD = [], []
# how the lava pile lies: folds (gentle tilts), faults of the rift (u, lean, offset, z0, z1), bodies of rhyolite (u, z, ru, rz)
GEO = {"in": ([(16, 640, .2, -200)], [(215, .28, -34, -400, -30), (398, .34, 26, -400, -44), (664, -.30, -30, -400, -42), (988, -.36, 38, -230, -30)], [(462, -216, 46, 34), (96, -210, 38, 52), (1112, -170, 60, 30)]),
       "out": ([(20, 560, .7, -200)], [(150, .30, 30, -400, -40), (418, -.32, -36, -400, -44), (548, .26, 22, -400, -60), (836, -.30, 32, -260, -44), (1010, .34, -27, -200, -34)], [(400, -330, 72, 50), (1080, -160, 66, 34), (540, -90, 26, 24)]),
       "rim": ([(7, 420, .1, -60)], [(-404, .32, 19, -140, -38), (-196, -.3, -23, -140, -34), (-22, .28, 17, -140, -40), (232, .34, -20, -140, -36), (420, -.3, 16, -140, -30)], [(-120, -122, 52, 36), (240, -60, 26, 20)])}


def run(ctx):
    CUT, cars, MAIN = ctx["CUT"], ctx.get("cars"), ctx["MAIN"]; m = D.mats("is"); FI, FO, FR = (Face("is", s, ROWS) for s in ("in", "out", "rim")); done = lambda k, n: k.build("is_find_" + n, m, CUT)
    for q, i in ((FI, 0), (FO, 1), (FR, 2)): q.strata([], {}, *GEO[q.side], (), 31 + i, 42.0, 1.0, True)
    def folk(k, n, pts, act="stand", look=(0, -1), seed=1, kind="is"): P = k.w(np.array(pts, float)); h = [(look[0] * k.c - look[1] * k.s, look[0] * k.s + look[1] * k.c)] * len(pts); pp.crowd([tuple(p) for p in P], h, kind=kind, seed=seed, action=act, lod=1, coll=CUT, name="is_find_folk_" + n)
    def find(f):
        try: f(); OK.append(f.__name__)
        except Exception: BAD.append(f.__name__); traceback.print_exc()
    def tube_cave(F, u, dep, n):
        """old lava tube: ice floor, ice columns, icicles, cavers with lamps, a rope from above"""
        k, d = F.pocket(u, F.z(u, dep), 16.5, 8.2, 13, CUT, seed=n, rough=.9); g = np.random.default_rng(n); k.box(-15.6, 15.6, .4, 12, .10, .32, D.ICE, 0, .1)
        for _ in range(150):
            x, y = g.uniform(-13.5, 13.5), 1 + 9 * g.random(); h = 7.9 * math.sqrt(max(.05, 1 - (x / 16.5)**2)); l = .3 + 3.6 * g.random()**3; k.add(*cone((x, y, h + .2), l, .05 * l + .06, -1), D.ICE, True, rnd=g.random())
            if g.random() < .4: k.add(*cone((x, y, .25), l * .7, .12 * l + .08, 1), D.ICE, True, rnd=g.random())
        for x, y in ((-8, 5), (5, 7), (11, 3.4)): h = 7.6 * math.sqrt(1 - (x / 16.5)**2); k.lathe([(.9, .2), (.45, 1.2), (.32, h * .5), (.5, h * .8), (1.0, h + .1)], D.ICE, (x, y), 12, smooth=True, rnd=.8)
        D.rubble(k, -14, 14, .6, 10, 70, .15, .7, n, D.BASALT, .2); [D.lantern(k, x, 1.6, .35, .13) for x in (-10, -1.5, 7.6)]; k.tube([(1, 1.2, .3), (1, 1.2, 7.8)], .03, D.FABRIC, 5); done(k, f"tube{n}"); folk(k, f"tube{n}", [(-9, 2.6, .32), (-7.6, 3, .32), (2, 1.8, .32), (8.4, 3.2, .32), (9.6, 2.4, .32)], look=(.5, .8), seed=n)
    def cone(c, l, r, sg): t = np.arange(7) * 2 * math.pi / 7; c = np.array(c, float); V = np.r_[c + np.stack([np.cos(t) * r, np.sin(t) * r, 0 * t], 1), [c + [0, 0, sg * l]]]; q = np.arange(7); f = np.stack([q, (q + 1) % 7, 0 * q + 7], 1); return V, f if sg > 0 else f[:, ::-1]
    def boat_grave(F, u, dep, n):
        k, d = F.pocket(u, F.z(u, dep), 7.6, 3.4, 3.6, CUT, seed=n, rough=.8); D.hull(k, -5.6, 3.2, .7, 1.1, .95, n, .8); D.skeleton(k, -3.4, .5, 1.6, 1.85, "man", n); D.skeleton(k, 3.4, .25, 1.6, 2.7, "horse", n); g = np.random.default_rng(n)
        for i, (x, c) in enumerate(((-4.6, .05), (-1.4, .55), (.4, .3), (1.9, .02))): k.tube([(x, .62, .75), (x, .55, .77)], .46, D.PAINT, 18, rnd=c); D.ell(k, (x, .55, .76), (.12, .08, .12), D.IRON, .5, 10, 6)
        D.box_r(k, (-1.4, 1.2, 1.30), (.95, .02, .07), D.IRON, .08); D.box_r(k, (-1.98, 1.2, 1.26), (.05, .05, .28), D.GOLD, .08); k.tube([(-5, 2.4, .2), (-4.2, 2.6, 2.7)], .025, D.WOOD, 5); D.ell(k, (-4.17, 2.6, 2.85), (.05, .02, .2), D.IRON); D.chest(k, 5.9, 1.2, .05, .7, 30, n, D.SPAR); D.lantern(k, 2.4, .5, .05, .09); done(k, f"boatgrave{n}")
    def longhouse(F, u, dep, n):
        """Viking hall in section: floor, long fire, benches, posts, loom, rotten roof with turf, midden with bones"""
        k, d = F.pocket(u, F.z(u, dep), 10.6, 3.5, 4.6, CUT, seed=n, rough=.6); g = np.random.default_rng(n); k.box(-9, 9, .3, 4.2, 0, .12, D.SOIL); k.box(-9.2, 9.2, 2.9, 4.2, .12, .55, D.WOOD, 0, .2); k.box(-4, 4, 1.0, 1.9, .12, .28, D.STONE); [D.ell(k, (g.uniform(-3.6, 3.6), 1.4 + g.normal(0, .2), .32), (.16, .12, .08), D.MAGMA if g.random() < .5 else D.DARK, g.random(), 6, 4) for _ in range(46)]
        for x in np.arange(-8.4, 8.5, 2.4): [k.box(x - .11, x + .11, y - .11, y + .11, 0, 2.7 if y > 1 else 2.35, D.WOOD, 0, g.random()) for y in (.7, 2.7)]; D.box_r(k, (x, 1.7, 2.62), (.2, 2.4, .18), D.WOOD)
        for _ in range(46): D.box_r(k, (g.uniform(-9, 9), g.uniform(.5, 4), g.uniform(2.65, 3.0)), (g.uniform(1, 2.4), .12, .08), D.WOOD, g.normal(0, .12), g.random())
        k.tube([(-1.5, .9, .3), (0, .9, 1.7), (1.5, .9, .3)], .03, D.IRON, 5); D.ell(k, (0, .95, .95), (.34, .34, .26), D.IRON); k.box(5.2, 5.3, 2.4, 2.5, .1, 2.0, D.WOOD); k.box(6.8, 6.9, 2.4, 2.5, .1, 2.0, D.WOOD); k.box(5.1, 7.0, 2.4, 2.5, 1.95, 2.05, D.WOOD); [k.box(x, x + .16, 2.36, 2.38, .5, 1.95, D.FABRIC, 0, .1 if i % 3 else .5) for i, x in enumerate(np.arange(5.3, 6.8, .18))]
        [D.urn(k, x, 1.0, .45, D.STONE, g.random(), .1) for x in (-6.4, -5.9, 4.5)]; [k.tube([(x, 2.72, 1.5), (x, 2.68, 1.52)], .42, D.PAINT, 16, rnd=c) for x, c in ((-6, .05), (-3.6, .3), (1.2, .55))]; D.rubble(k, -10, 10, .3, 2, 50, .05, .22, n, D.BONE); done(k, f"longhouse{n}")
    def silver(F, u, dep, n): k, d = F.pocket(u, F.z(u, dep), 4, 2.8, 2.6, CUT, seed=n); D.chest(k, -.9, 1.2, .02, 1.2, 160, n, D.SPAR); D.chest(k, 1.2, 1.4, .02, 1.0, 120, n + 1, D.SPAR); D.box_r(k, (2.4, 1.0, .5), (.9, .03, .07), D.IRON, 1.2); D.lantern(k, .2, .5, .02, .08); D.rubble(k, -3.4, 3.4, .4, 2, 40, .06, .25, n, D.BASALT); done(k, f"silver{n}")
    def elves(F, u, dep, n):
        """hidden people: a small village with a church inside the rock, windows lit"""
        k, d = F.pocket(u, F.z(u, dep), 11, 9, 9, CUT, seed=n, rough=1.0); g = np.random.default_rng(n); B = k.box
        for x, y, w, h, c in ((-7.4, 3, 1.5, 1.9, .05), (-4.4, 5.2, 1.6, 2.2, .3), (-3.2, 2.0, 1.1, 1.5, .6), (3.4, 4.8, 1.5, 2.1, .1), (5.4, 2.4, 1.3, 1.7, .55), (7.8, 4.0, 1.4, 1.9, .3), (1.9, 1.8, 1.0, 1.4, .02)):
            z = .35 * y; B(x - w, x + w, y - w * .8, y + w * .8, -.3, z + h, D.PAINT, 0, c); v = [(x - w * 1.1, y - w, z + h), (x + w * 1.1, y - w, z + h), (x + w * 1.1, y + w, z + h), (x - w * 1.1, y + w, z + h), (x - w * 1.1, y, z + h + w), (x + w * 1.1, y, z + h + w)]; k.add(v, [[0, 1, 5, 4], [2, 3, 4, 5]], D.LEAF, False); k.add(v, [[1, 2, 5], [3, 0, 4]], D.WHITE, False)
            for a in (-.55, .55): B(x + a * w - .28, x + a * w + .28, y - w * .8 - .05, y - w * .8, z + h * .42, z + h * .78, D.LIT, 0, g.random() * .7); B(x + a * w - .34, x + a * w + .34, y - w * .8 - .03, y - w * .8 + .01, z + h * .38, z + h * .82, D.WHITE)
            B(x - .2, x + .2, y - w * .8 - .05, y - w * .8, z - .2, z + h * .62, D.PAINT, 0, .02); B(x + w * .5, x + w * .5 + .3, y - .15, y + .15, z + h, z + h + w + .5, D.STONE)
        z = 2.0; B(-1.5, 1.5, 6, 8.5, -.3, z + 2.2, D.WHITE); v = [(-1.7, 5.9, z + 2.2), (1.7, 5.9, z + 2.2), (1.7, 8.5, z + 2.2), (-1.7, 8.5, z + 2.2), (0, 5.9, z + 3.6), (0, 8.5, z + 3.6)]; k.add(v, [[1, 2, 5, 4], [3, 0, 4, 5]], D.PAINT, False, rnd=.05); k.add(v, [[0, 1, 4]], D.WHITE, False); B(-.6, .6, 5.2, 6.2, -.3, z + 3.6, D.WHITE); k.add([(-.7, 5.1, z + 3.6), (.7, 5.1, z + 3.6), (.7, 6.3, z + 3.6), (-.7, 6.3, z + 3.6), (0, 5.7, z + 5.4)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], D.PAINT, False, rnd=.05); B(-.25, .25, 5.14, 5.2, z, z + 1.2, D.LIT, 0, .1); B(-.2, .2, 5.14, 5.2, z + 2.2, z + 2.8, D.LIT, 0, .1)
        for i in range(16): B(-.7, .7, 1.0 + i * .26, 1.26 + i * .26, -.2, .1 + i * .125, D.STONE, 0, g.random())
        [D.lantern(k, x, y, z, .07) for x, y, z in ((-1.1, 1.2, 1.2), (1.1, 1.2, 1.2), (-5.9, 1.8, 1.4), (4.0, 1.6, 1.3), (6.8, 1.9, 1.6))]; [D.ell(k, (g.uniform(-9, 9), g.uniform(.6, 7), .1 + g.uniform(0, 1)), (.6, .5, .25), D.LEAF, g.random(), 9, 5) for _ in range(44)]; done(k, f"elves{n}")
    def whale(F, u, dep, n): k, d = F.pocket(u, F.z(u, dep), 15, 7, 3.2, CUT, seed=n, rough=.9); D.skeleton(k, -12.4, .3, 1.5, 24, "whale", n); D.rubble(k, -13, 13, .3, 2.6, 90, .1, .4, n, D.BASALT); D.lantern(k, 11, .5, .1, .1); done(k, f"whale{n}")
    def wreck(F, u, dep, n): k, d = F.pocket(u, F.z(u, dep), 15, 8.5, 8, CUT, seed=n, floor=.8); D.hull(k, -12, 11.5, 1.0, 4.4, 2.3, n, .7); D.anchor(k, 12, .9, .1, 1.0); g = np.random.default_rng(n); [k.tube([(x, y, .5), (x + .02, y + .9, .5)], .42, D.WOOD, 12, rnd=g.random()) for x, y in zip(g.uniform(-11, 11, 16), g.uniform(.4, 1.2, 16))]; D.rubble(k, -13, 13, .3, 6, 90, .1, .45, n, D.BASALT); D.lantern(k, 0, .5, .1, .12); done(k, f"wreck{n}")
    def geode(F, u, dep, hw, hh, n, mat=D.SPAR): k, d = F.pocket(u, F.z(u, dep), hw, hh, hw * .8, CUT, seed=n, rough=.5, shape=D.geode_shape(hw, hh, n)); D.geode(k, hw, hh, d, n, mat, int(hw * 380)); g = np.random.default_rng(n); [D.vein(k, [(hw * 1.05 * math.cos(a), hh * .5 + hh * .54 * math.sin(a)), (hw * 1.5 * math.cos(a + .2), hh * .5 + hh * .8 * math.sin(a + .2)), (hw * 2.0 * math.cos(a + .1), hh * .5 + hh * math.sin(a + .1))], .26, n + i, D.SPAR) for i, a in enumerate(g.uniform(-.4, 3.5, 4))]; [k.box(x - .10, x + .10, d * .5, d * .5 + .2, hh * .97, hh * .99, D.LIT, 0, .5) for x in (-hw * .3, hw * .3)]; D.lantern(k, hw * .35, 1.2, hh * .10, .12); done(k, f"geode{n}")
    def pillow(F, u, w, dep, n): k = F.kit(u, F.z(u, dep), w / 2, 8); D.pillows(k, -w / 2, w / 2, 0, 8, int(w * 4.4), 1.15, n); done(k, f"pillow{n}")
    def lignite(F, u, w, dep, n): k = F.kit(u, F.z(u, dep), w / 2, 2); g = np.random.default_rng(n); [D.ell(k, (x + g.normal(0, 1), .45, .5 * math.sin(x * .13) + g.normal(0, .3)), (g.uniform(1.4, 4.5), .5, g.uniform(.15, .55)), D.DARK, .3, 10, 5, g.normal(0, .05)) for x in np.arange(-w / 2, w / 2, .9)]; D.logs(k, -w / 2, w / 2, .1, int(w / 2.2), n); done(k, f"lignite{n}")
    def road_tunnel(F, u, dep, n, hw=29):
        sh = dep - 1.4; k, d = F.pocket(u, F.z(u, dep), hw, sh, lambda X, Z: np.where(Z < 7.3, 11, 3.0), CUT, seed=n, rough=.25, line=(m[D.CONC], .5), sub=.24, shape=flat(holes(("b", -hw, hw, 0, 7.0), ("l", hw - 1, 3.4, hw * 1.2, 3.2, 3.0), ("l", -hw + 1, 3.4, -hw * 1.2, 3.2, 3.0), ("b", 7.0, 9.6, 6, sh)))); D.ladder(k, 8.3, 1.8, 1, sh - .4); k.tube([(7.6, 2.2, 5), (7.6, 2.2, sh - .3)], .22, D.IRON, 9); w = hw - .8; B = k.box; B(-w, w, .3, 9.6, 0, .12, D.BASALT); B(-w, w, .3, 1.2, .1, .35, D.CONC); B(-w, w, 8.9, 9.6, .1, .35, D.CONC); [B(x, x + 2.2, 4.94, 5.08, .12, .135, D.WHITE) for x in np.arange(-w, w, 4.4)]
        for x in np.arange(-w + 2, w, 5): B(x, x + 1.6, 4.4, 4.7, 5.9, 6.0, D.LIT, 0, .3); k.tube([(x, 9.7 - 4.6 * (1 - math.cos(a)) * 0 - 9.2 * a / math.pi, .3 + 6.4 * math.sin(a)**.6) for a in np.linspace(0, math.pi, 14)], .09, D.CONC, 5); B(x + 2, x + 2.6, 9.5, 9.62, 1.3, 1.8, D.PAINT, 0, .1)
        k.tube([(-w, 6.8, 5.6), (w, 6.8, 5.6)], .5, D.FABRIC, 10, rnd=.3); done(k, f"tunnel{n}"); g = np.random.default_rng(n); P = [(x, 2.9, .13) for x in np.arange(-w + 4, w - 3, 9.0)] + [(x, 6.9, .13) for x in np.arange(-w + 7, w - 3, 11.0)]; W = k.w(np.array(P)); an = math.atan2(k.s, k.c); A.scatter(f"is_find_cars{n}", CUT, cars, W, np.array([an - math.pi / 2 if p[1] < 5 else an + math.pi / 2 for p in P]), np.ones(len(W)), g.integers(0, 6, len(W)))
    def ice_cave(F, u, dep, n):
        k, d = F.pocket(u, F.z(u, dep), 18, 9.5, 14, CUT, seed=n, rough=1.2, mat=m[D.ICE], sub=.2); g = np.random.default_rng(n); [D.ell(k, (g.uniform(-15, 15), g.uniform(1, 11), .1), (g.uniform(.5, 1.6), .8, .3), D.ICE, g.random(), 9, 5) for _ in range(40)]
        for _ in range(70): x, y = g.uniform(-14, 14), g.uniform(1, 10); h = 9.2 * math.sqrt(max(.05, 1 - (x / 18)**2)); l = .3 + 2.6 * g.random()**2; k.add(*cone((x, y, h + .2), l, .06 * l + .07, -1), D.ICE, True, rnd=g.random())
        k.box(-15, 15, 2.6, 3.8, .2, .3, D.WOOD); [k.box(x, x + .06, 2.6, 2.66, .3, 1.35, D.IRON) for x in np.arange(-15, 15, 2)]; k.box(-15, 15, 2.6, 2.65, 1.3, 1.36, D.FABRIC, 0, .1); [D.lantern(k, x, 4.4, .3, .14) for x in (-11, -3, 5, 12)]; done(k, f"icecave{n}"); folk(k, f"icecave{n}", [(x, 3.2, .3) for x in (-12, -10.6, -7, -2, -.8, 3, 6.4, 7.6, 11)], look=(.4, 1), seed=n)
    def hot_spring(F, u, dep, n):
        k, d = F.pocket(u, F.z(u, dep), 14.5, 7.6, 10, CUT, seed=n, rough=1.0); g = np.random.default_rng(n); k.box(-13.4, 13.4, 1.6, 10, .1, .75, D.WATER); [D.ell(k, (x + g.normal(0, .3), 1.3 + g.normal(0, .25), .35), (.8, .6, .55), D.STONE, g.random(), 9, 6) for x in np.arange(-13, 13, 1.1)]; k.box(-9, -5, .4, 1.5, .1, .5, D.WOOD); D.ladder(k, 9.5, 1.2, .3, 6.6, .5, D.WOOD); [D.lantern(k, x, 1.1, 1.0, .13) for x in (-10.4, -3, 4, 11)]; done(k, f"spring{n}")
        W = k.w(np.array([(x, 4 + 3 * math.sin(x), 1.0) for x in (-9, -3, 3, 9)], float)); K.steam(f"is_find_steam{n}", CUT, W, 2.2, 5.0, n, .35, speed=.12, lean=.1); folk(k, f"spring{n}", [(-8, 1.0, .5), (-6, 1.0, .5)], look=(.3, 1), seed=n)
    def borehole(F, u, dep, n, hw=24):
        """geothermal well: steel casings from the wellhead down to a chamber of melt"""
        z = F.top(u); k, d = F.pocket(u, F.z(u, dep), hw, 12, 12, CUT, seed=n, rough=1.3); g = np.random.default_rng(n); k.box(-hw * .94, hw * .94, .4, 12, .1, 1.4, D.MAGMA, 0, .2); [D.ell(k, (g.uniform(-hw * .9, hw * .9), g.uniform(.5, 7), 1.42), (g.uniform(.6, 3), g.uniform(.4, 1.3), .10), D.BASALT, g.random(), 9, 5, g.normal(0, .06)) for _ in range(150)]; [D.ell(k, (g.uniform(-hw * .9, hw * .9), g.uniform(5, 11), g.uniform(1, 3)), (1.2, 1, 1), D.BASALT, g.random(), 8, 5) for _ in range(30)]; done(k, f"magma{n}")
        k = F.kit(u, F.z(u, dep), 3, dep); top = z - F.z(u, dep); [k.tube([(x, 0, a), (x, 0, top - .4)], r, D.IRON, 12) for x, r, a in ((0, .55, top * .45), (0, .36, 11), (4.5, .42, top * .55), (4.5, .26, 11.5), (-5, .34, top * .3))]; [k.tube([(x, 0, h), (x, 0, h + .5)], .8, D.CONC, 12) for x in (0, 4.5, -5) for h in np.arange(top * .55, top - 2, 9)]; done(k, f"bore{n}")
    def horse(F, u, dep, n): k, d = F.pocket(u, F.z(u, dep), 5.4, 3.4, 2.6, CUT, seed=n); D.skeleton(k, -2, .25, 1.1, 3.4, "horse", n); D.rubble(k, -4.4, 4.4, .3, 2, 40, .06, .24, n, D.BASALT); D.box_r(k, (2.8, .9, .3), (.95, .03, .07), D.IRON, .1); D.lantern(k, -3.4, .5, .05, .08); done(k, f"horse{n}")
    def fox_den(F, u, n): k, d = F.pocket(u, F.z(u, 7), 6.5, 7, 1.6, CUT, seed=n, shape=holes(("o", -3, 2, 1.6, .9), ("o", 2.6, 1.6, 1.9, 1.0), ("l", -3, 2, 2.6, 1.6, .34), ("l", 2.6, 1.6, 4.4, 7, .34), ("l", -3, 2, -4.6, 7, .32)), rough=.4, sub=.14); g = np.random.default_rng(n); [D.ell(k, (2.0 + i * .62, .8, 1.05), (.34, .24, .20), D.WHITE if i < 1 else D.BONE, .3, 10, 7) for i in range(3)]; [D.ell(k, (2.0 + i * .62 + .3, .66, 1.22), (.13, .12, .12), D.WHITE if i < 1 else D.BONE, .3, 8, 6) for i in range(3)]; [D.box_r(k, (g.uniform(-4.2, -2), .8, 1.25), (.3, .03, .05), D.BONE, g.uniform(0, 3)) for _ in range(14)]; done(k, f"den{n}")
    def en_tube(): tube_cave(FI, 520, 34, 1)
    def en_boat(): boat_grave(FI, 456, 5.4, 1)
    def en_hall(): longhouse(FI, 398, 5.2, 1)
    def en_whale(): whale(FI, 872, 10, 1)
    def en_pillow(): pillow(FI, 960, 90, 17, 1); pillow(FI, 1120, 80, 20, 2)
    def en_geode(): geode(FI, 566, 46, 8, 8, 1)
    def en_elves(): elves(FI, 350, 42, 1)
    def en_silver(): silver(FI, 300, 4.6, 1)
    def en_lignite(): lignite(FI, 460, 62, 56, 1)
    def en_magma(): borehole(FI, 205, 78, 1, 26)
    def ex_bore(): borehole(FO, 440, 74, 2)
    def ex_ice(): ice_cave(FO, 760, 33, 1)
    def ex_spring(): hot_spring(FO, 505, 25, 1)
    def ex_horse(): horse(FO, 620, 5.2, 1)
    def ex_tunnel(): road_tunnel(FO, 905, 19, 1)
    def ex_elves(): elves(FO, 836, 46, 2)
    def ex_hall(): longhouse(FO, 984, 5.2, 2)
    def ex_pillow(): pillow(FO, 1080, 110, 48, 3)
    def ex_geode(): geode(FO, 690, 50, 8, 8, 2, D.AMETH)
    def ex_den(): fox_den(FO, 700, 1)
    def ex_whale(): whale(FO, 1092, 44, 2) if False else lignite(FO, 620, 70, 58, 2)
    def ri_wreck(): wreck(FR, -330, 11.5, 1)
    def ri_whale(): whale(FR, -236, 11, 3)
    def ri_tube(): tube_cave(FR, -52, 24, 2)
    def ri_tunnel(): road_tunnel(FR, 140, 26, 2, 31)
    def ri_magma(): borehole(FR, -118, 74, 3, 20)
    def ri_boat(): boat_grave(FR, 214, 6, 2)
    def ri_pillow(): pillow(FR, 346, 60, 14, 4); pillow(FR, -400, 70, 18, 5)
    def ri_geode(): geode(FR, -142, 40, 9, 9, 3)
    def ri_elves(): elves(FR, 236, 40, 3)
    def ri_lignite(): lignite(FR, 160, 90, 52, 3)
    def ri_hall(): longhouse(FR, -186, 6.5, 3)
    def ri_horse(): horse(FR, 30, 6, 2)
    def deep_in(): geode(FI, 655, 62, 8, 9, 4); geode(FI, 842, 46, 6, 8, 5, D.AMETH); geode(FI, 1010, 52, 8, 8, 6); tube_cave(FI, 930, 44, 3)
    def deep_out(): geode(FO, 560, 60, 8, 9, 7); geode(FO, 1010, 54, 7, 9, 8); tube_cave(FO, 1130, 40, 4)
    def deep_rim(): geode(FR, -300, 46, 8, 9, 9, D.AMETH); geode(FR, 84, 56, 7, 9, 10); geode(FR, 320, 52, 9, 9, 11); hot_spring(FR, -200, 58, 2); elves(FR, -400, 48, 4)
    import caverns; BAD.extend(caverns.run((FI, FO, FR), MAIN, CUT, m))                    # the nine big ones first (CONTRACT point 11)
    for f in (en_tube, en_boat, en_hall, en_whale, en_pillow, en_geode, en_elves, en_silver, en_lignite, en_magma, ex_bore, ex_ice, ex_spring, ex_horse, ex_tunnel, ex_elves, ex_hall, ex_pillow, ex_geode, ex_den, ex_whale, ri_wreck, ri_whale, ri_tube, ri_tunnel, ri_magma, ri_boat, ri_pillow, ri_geode, ri_elves, ri_lignite, ri_hall, ri_horse, deep_in, deep_out, deep_rim): find(f)
    for F in (FI, FO, FR): F.close()
    light_finds("is", CUT, ctx["FAR"], 1500)
    print(f"[is] finds in the faces: {len(OK)} built", "FAILED " + str(BAD) if BAD else ""); return BAD
