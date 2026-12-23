"""The stream from the lake to the exit rim, right under the camera at f 278-292: worn boulders with moss, irises and reeds at the water, thick grass, ferns, shrubs, cherries, bamboo, a shrine rope across the lip."""
from common import *
from plants import *
import smallkit as K
from smallkit import ell, rod, leaves, flowers, stones
import spots
def boulder(b, r, lo=False):
    n = (25, 15) if lo else (49, 29); u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n[0]), np.linspace(0, np.pi, n[1]), indexing="ij"); s = r.random() * 90; X, Y, Z = np.cos(u) * np.sin(v), np.sin(u) * np.sin(v), np.cos(v); f = 1 + .55 * fbm(X * 1.1 + s, Y * 1.1 + Z * 1.3, 3, 5)
    for _ in range(7): d = r.normal(size=3); d /= np.linalg.norm(d); q = X * d[0] + Y * d[1] + Z * d[2]; f = np.minimum(f, r.uniform(.62, .95) / np.maximum(q, .05) * (1 + .05 * fbm(X * 3 + s, Y * 3 + Z * 2, 3, 8)))      # split faces, worn round at their edges
    f = f * (1 + .10 * fbm(X * 4 + s, Y * 4 + Z * 5, 5, 6)); f[-1] = f[0]; f[:, 0] = f[:, 0].mean(); f[:, -1] = f[:, -1].mean(); b.grid(np.stack([X * f, Y * f * r.uniform(.7, 1.), Z * f * r.uniform(.55, .8)], -1), 0, None, smooth=True)
def build(C):
    rng = np.random.default_rng(811); M_, NR = C["MAIN"], C["NEAR"]; H = lambda x, y: L.height(np.asarray(x, float), np.asarray(y, float)); od = lambda x, y: polydist(np.ravel(x), np.ravel(y), L.OUTLET)[0].reshape(np.shape(x)); dc = lambda x, y: L.dcam(np.ravel(x), np.ravel(y))[0].reshape(np.shape(x)); BX = (212, 596, 330, 706); W = L.OUT_W
    g = mat("jp_gorgerock"); p = g.pos(); A = g.tex("dark_rock_02", p, 2.3, box=True); n, n2 = g.noise(p, .9, 6, .65), g.noise(p, 5., 5, .65); c = g.mix(g.hsv(A["col"], .5, .6, 2.1), g.mix((.12, .112, .10), (.23, .215, .19), n), .55); wet = p.z.ln(L.LAKE_Z + .75, L.LAKE_Z + .15); c = g.mix(c, (.42, .43, .36), g.noise(p, 2.6, 6, .7).ss(.62, .68) * .5); c = g.mix(c, g.mix((.040, .075, .012), (.105, .155, .030), n2), (g.nrm().z + (n - .5) * 1.5).ss(.62, .92) * (1 - wet)); c = g.mix(c, g.hsv(c, .5, 1.1, .34), wet)
    rock = g.out(g.bsdf(c, g.mixf(.88, .16, wet), g.bump(n2 * .5 + n, .06, .9, g.nmap(A["nor"], 1.2)))); RS = source("jp_src_gorgerock")
    for i in range(8): b = Build(); boulder(b, np.random.default_rng(820 + i)); b.out(f"jp_boulder_{i}", [rock], RS)
    rot = lambda n_: np.c_[rng.normal(0, .35, n_), rng.normal(0, .35, n_), rng.uniform(0, 6.28, n_)]
    # the lip: boulders that split the stream into five strands
    k = int(np.argmin(np.abs(edge(L.OUTLET[:, 0], L.OUTLET[:, 1])))); q = L.OUTLET[k]; tg = np.array([math.cos(math.radians(112.5)), -math.sin(math.radians(112.5))]); inn = np.array([math.cos(HALF), -math.sin(HALF)]); P, S = [], []
    for o in (-2.95, -.75, 1.05, 3.25, -5.2, 5.3):
        for j in range(5): e = rng.uniform(.75, 4.2); P.append(q + tg * (o + rng.normal(0, .35)) - inn * e); S.append(rng.uniform(.35, .85) * (1.35 if abs(o) > 4 else 1.))
    S = np.array(S); scatter("jp_lipboulders", RS, np.c_[np.array(P), L.LAKE_Z - .15 + S * .12], rot(len(P)), S, None, M_, sway=0.)
    # banks: big stones in the water line, small ones between
    ok = lambda x, y: (np.abs(od(x, y) - W - .35) < 1.7) & (x > 214) & (edge(x, y) > .8) & (dc(x, y) < 70); a = poisson(rng, 520, BX, 1.05, ok, 60); s = np.clip(rng.lognormal(-1.05, .55, len(a)), .10, .95); scatter("jp_bankboulders", RS, np.c_[a, np.maximum(H(*a.T), L.LAKE_Z - .25) + s * .10], rot(len(a)), s, None, NR, sway=0.)
    ok = lambda x, y: (od(x, y) > W - .8) & (od(x, y) < W + 9) & (x > 214) & (edge(x, y) > .6) & (dc(x, y) < 45); a = poisson(rng, 2400, BX, .55, ok, 40); s = np.clip(rng.lognormal(-2.5, .55, len(a)), .03, .28); scatter("jp_bankpebbles", RS, np.c_[a, H(*a.T) + s * .2], rot(len(a)), s, None, NR, sway=0.)
    # grass: three heights, long at the water, short and mixed with flowers above
    gm = leaf("jp_gorgereedgrass", (.060, .095, .022), (.19, .22, .062), (.36, .42, .10), tr=.5); g2 = leaf("jp_gorgegrass", (.070, .125, .024), (.20, .30, .062), (.40, .52, .12), tr=.52); GS = source("jp_src_gorgegrass")
    for i, (h_, m_, n_, sp) in enumerate(((.26, g2, 190, .30), (.40, g2, 170, .30), (.62, gm, 130, .26), (.18, g2, 230, .34))): patch(f"jp_ggrass_{i}", GS, m_, rng, rng.normal(0, sp, (n_, 2)), h_, .011, .75, 2, .04, 3)
    land = lambda x, y: (od(x, y) > W + .25) & (x > 212) & (L.lake_d(x, y) > 1.) & (edge(x, y) > .5) & (polydist(np.ravel(x), np.ravel(y), L.LANE)[0].reshape(np.shape(x)) > 2.4); ok = lambda x, y: land(x, y) & (dc(x, y) < 52)
    a = poisson(rng, 15000, BX, .46, ok, 14); d = od(*a.T) - W; ix = np.where(d < 2.2, rng.choice([1, 2], len(a)), rng.choice(4, len(a), p=[.42, .24, .04, .30])); scatter("jp_gorgegrass", GS, np.c_[a, H(*a.T) - .02], None, rng.uniform(.65, 1.3, len(a)) * np.clip(.75 + 1.3 * fbm(a[:, 0] / 5, a[:, 1] / 5, 3, 831) + .25, .45, 1.4), ix, NR, sway=.05)
    # irises, ferns, reeds, wild flowers
    def iris(b, m, r):
        leaves(b, m, r, 13, .62, .020, (.05, .5), spread=.07)
        for _ in range(int(r.integers(2, 5))):
            x, y, h = r.normal(0, .07), r.normal(0, .07), r.uniform(.55, .78); rod(b, (x, y, 0), (x, y, h), .006, m["leaf"]); [b.grid(np.stack([np.c_[x + t * .085 * math.cos(w) - sd * .030 * np.sin(np.pi * np.clip(t * .9 + .08, 0, 1)) * math.sin(w), y + t * .085 * math.sin(w) + sd * .030 * np.sin(np.pi * np.clip(t * .9 + .08, 0, 1)) * math.cos(w), h + (.05 * t - .13 * t * t if dn else .10 * t)] for sd in (-1, 0, 1)], 1), m["purple"], None, smooth=True, rnd=r.random()) for t in (np.linspace(0, 1, 6),) for dn in (1, 0) for w in np.arange(3) * 2.094 + dn * 1.047]; ell(b, (x, y, h), (.012, .012, .016), m["yellow"], (6, 4))
    def fern(b, m, r):
        for w in np.linspace(0, 6.283, 12)[:-1] + r.random():
            l, k = r.uniform(.45, .75), r.uniform(.7, 1.15); t = np.linspace(0, 1, 15); R, Z = l * np.sin(k * (.35 + .9 * t)) * t, l * np.cos(k * (.35 + .9 * t)) * t; b.tube(np.c_[R * math.cos(w), R * math.sin(w), Z], .003, 3, m["leaf"], rnd=.3)
            for i in range(2, 15): wd = .16 * l * 1.5 * math.sin(math.pi * min(t[i] * .85 + .14, 1)); [b.add(np.array([(R[i] * math.cos(w), R[i] * math.sin(w), Z[i]), (R[i] * math.cos(w) - s * wd * .5 * math.sin(w) + .035 * math.cos(w), R[i] * math.sin(w) + s * wd * .5 * math.cos(w) + .035 * math.sin(w), Z[i] - .004), (R[i] * math.cos(w) - s * wd * math.sin(w) + .02 * math.cos(w), R[i] * math.sin(w) + s * wd * math.cos(w) + .02 * math.sin(w), Z[i] - .03), (R[i] * math.cos(w) - s * wd * .5 * math.sin(w) - .008 * math.cos(w), R[i] * math.sin(w) + s * wd * .5 * math.cos(w) - .008 * math.sin(w), Z[i] - .012)]), quads=[[0, 1, 2, 3]], mat=m["leaf"], rnd=r.random()) for s in (-1, 1)]
    def reed(b, m, r): leaves(b, m, r, 26, 1.15, .014, (.05, .42), spread=.10); [(rod(b, (x, y, 0), (x + .03, y, h), .005, m["straw"]), b.cyl((x + .03, y, h - .05), (x + .035, y, h + .10), .014, .012, 8, m["wood"])) for x, y, h in zip(r.normal(0, .09, 4), r.normal(0, .09, 4), r.uniform(1., 1.4, 4))]
    src, idx = K.stock("jpg", dict(iris=iris, fern=fern, reed=reed, violet=lambda b, m, r: flowers(b, m, r, "purple", 9, (.06, .14), 5, .014), daisy=lambda b, m, r: flowers(b, m, r, "white", 9, (.10, .24), 11, .016), butter=lambda b, m, r: flowers(b, m, r, "yellow", 9, (.12, .26), 5, .012)), C, 833, 4)
    ok = lambda x, y: (np.abs(od(x, y) - W + .1) < .75) & (x > 214) & (edge(x, y) > 1.) & (dc(x, y) < 60) & (fbm(x / 4.5, y / 4.5, 3, 835) > -.10); a = poisson(rng, 420, BX, .62, ok, 60); K.spread("jp_gorge_iris", src, idx, a, np.maximum(H(*a.T), L.LAKE_Z - .12) - .02, dict(iris=7, reed=4), rng, NR, (.8, 1.25))
    ok = lambda x, y: land(x, y) & (dc(x, y) < 42); a = poisson(rng, 1900, BX, 1.0, ok, 40); K.spread("jp_gorge_flowers", src, idx, a, H(*a.T) - .02, dict(fern=7, violet=5, daisy=7, butter=6), rng, NR, (.8, 1.35))
    # shrubs and trees, well clear of the path
    sh = linkcol("shared/shrubs.blend", [f"SHRUB_{a}_HERO" for a in "AB"]); ch = linkcol("shared/cherry.blend", [f"TREE_cherry{a}_MID" for a in "ABC"]); bl = linkcol("shared/broadleaf.blend", ["TREE_maple_MID", "TREE_young_MID"]); bb = linkcol("shared/jp_trees.blend", ["BAMBOO_CLUMP_MID"])
    far = lambda x, y, m: land(x, y) & (dc(x, y) > m) & (dc(x, y) < 62) & (od(x, y) < 46) & (edge(x, y) > 3.) & ((L.lake_d(x, y) > 15) | (od(x, y) < 14))
    a = poisson(rng, 70, BX, 3.0, lambda x, y: far(x, y, 6.) & (od(x, y) > W + 1.5) & spots.clear(x, y), 60); scatter("jp_gorgeshrubs", group("jp_src_gorgeshrub", list(sh.values())), np.c_[a, H(*a.T) - .08], None, rng.uniform(.35, .85, len(a)), None, NR)
    a = poisson(rng, 22, BX, 8.2, lambda x, y: far(x, y, 11.5) & (edge(x, y) > 5.) & spots.clear(x, y), 80); scatter("jp_gorgetrees", group("jp_src_gorgetree", [*ch.values(), *bl.values(), bb["BAMBOO_CLUMP_MID"]]), np.c_[a, H(*a.T) - .15], None, rng.uniform(.55, .85, len(a)), rng.choice(6, len(a), p=[.25, .25, .24, .0, .0, .26]), M_, sway=.008); print("[jp] gorge trees", len(a))
    # shrine rope with paper streamers over the lip, between two posts
    b = Build(); r = np.random.default_rng(5); e0, e1 = [np.array([*(q + tg * s_ * (W + 2.2) - inn * 6.5), 0.]) for s_ in (-1, 1)]
    for e in (e0, e1): e[2] = float(H(e[0], e[1])); b.cyl((e[0], e[1], e[2] - .4), (e[0], e[1], e[2] + 1.15), .075, .065, 12, 0); b.cyl((e[0], e[1], e[2] + 1.15), (e[0], e[1], e[2] + 1.22), .10, .09, 12, 0)
    t = np.linspace(0, 1, 121); R_ = e0 + (e1 - e0) * t[:, None]; R_[:, 2] = e0[2] + (e1[2] - e0[2]) * t + 1.0 - .55 * 4 * t * (1 - t); f1 = R_[1] - R_[0]; f1 /= np.linalg.norm(f1); s1 = np.array([-f1[1], f1[0], 0]); [b.tube(R_ + .022 * (np.cos(t * 260 + w)[:, None] * s1 + np.sin(t * 260 + w)[:, None] * np.array([0, 0, 1.])), .024, 5, 1) for w in (0, 2.09, 4.19)]
    for i in range(8, 116, 12): c_ = R_[i]; [b.add(np.array([c_ + f1 * (j * .05 + a_) + np.array([0, 0, -.05 - .085 * j - z_]) for a_, z_ in ((-.035, 0), (.035, 0), (.035, .09), (-.035, .09))]), quads=[[0, 1, 2, 3]], mat=2) for j in range(3)]
    b.out("jp_shimenawa", [flat("jp_gorgepost", (.20, .13, .08), .85), flat("jp_ricerope", (.50, .40, .22), .95), flat("jp_shide", (.78, .77, .73), .8)], NR)
