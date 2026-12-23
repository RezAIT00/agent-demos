"""Small props for the ground right beside the flight path (agent 2). Each prop is a function(b, m, r): b = Build, m = material index by name, r = random generator; origin on the ground, metres.
stock(cc, names, seed, n) builds n different ones of each as sources for scatter()."""
from a2lib import *
from a2np import *
from mkit import *
from plants import source
I = np.eye(4)
def mats(cc):
    fl = lambda n, c, r=.7, **k: flat(f"{cc}_sm_{n}", c, r, **k)
    def rg(n, a, b_, sc, ro=.9, bump=.02): g = mat(f"{cc}_sm_{n}"); p = g.obj(); q = g.noise(p, sc, 5, .65); c = g.mix(a, b_, (q + g.attr("rnd") * .5 - .25).ss(.3, .7)); return g.out(g.bsdf(c, ro, g.bump(q, bump, .9)))
    lf = mat(f"{cc}_sm_leaf"); r = lf.attr("rnd"); c = lf.mix((.055, .115, .018), (.20, .32, .055), (lf.noise(lf.obj(), 5., 4, .6) * .6 + r * .5).ss(.25, .8)); lf.out(lf.mixs(lf.bsdf(c, .45), lf.shader("BsdfTranslucent", Color=c), .28))
    return dict(wood=rg("wood", (.13, .08, .042), (.30, .20, .115), 9.), pale=rg("pale", (.36, .27, .16), (.56, .45, .29), 11.), straw=rg("straw", (.44, .33, .15), (.66, .53, .28), 26., .95, .012), clay=rg("clay", (.40, .20, .11), (.60, .36, .21), 8.), mud=rg("mud", (.25, .17, .10), (.42, .30, .19), 7.), stone=rg("stone", (.20, .19, .17), (.40, .38, .34), 9.), sand=rg("sandstone", (.46, .35, .22), (.64, .52, .36), 9.), iron=fl("iron", (.12, .115, .11), .45, Metallic=.8), rust=rg("rust", (.16, .07, .035), (.30, .14, .07), 18., .85, .01), red=fl("red", (.46, .035, .025), .5), white=fl("white", (.74, .73, .69), .5), blue=fl("blue", (.035, .13, .38), .55), green=fl("green", (.05, .22, .09), .55), yellow=fl("yellow", (.68, .46, .05), .55), black=fl("black", (.018, .017, .016), .55), pink=fl("pink", (.80, .42, .52), .6), orange=fl("orange", (.80, .22, .03), .45), purple=fl("purple", (.30, .12, .46), .55), cloth=rg("cloth", (.52, .46, .36), (.72, .66, .55), 14., .95, .006), leaf=lf.m, frog=rg("frog", (.10, .20, .03), (.24, .36, .07), 30., .35, .004), skin=rg("lizard", (.20, .16, .09), (.38, .32, .19), 40., .6, .004), glass=fl("glass", (.10, .20, .16), .05), copper=fl("copper", (.62, .28, .12), .3, Metallic=1.))
def ell(b, c, r, mm, n=(12, 8), M=None, rnd=None, k=0.):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n[0] + 1), np.linspace(0, np.pi, n[1] + 1), indexing="ij"); f = 1 + k * fbm(np.cos(u) * np.sin(v) * 1.7 + c[0] * 9, np.sin(u) * np.sin(v) * 1.7 + np.cos(v) * 1.3, 3, 5) * 2; f[-1] = f[0]; b.grid(np.stack([c[0] + r[0] * f * np.cos(u) * np.sin(v), c[1] + r[1] * f * np.sin(u) * np.sin(v), c[2] + r[2] * f * np.cos(v)], -1), mm, None, smooth=True, M=M, rnd=rnd)
def rod(b, p, q, r0, mm, r1=None, n=7, M=None): b.cyl(p, q, r0, r1 or r0, n, mm, M=M)
# ---- farm and village things used in both countries
def basket(b, m, r, fill="leaf"):
    R, h = r.uniform(.20, .30), r.uniform(.18, .30); lathe(b, [(R * .72, 0), (R * .9, h * .4), (R, h), (R * .94, h), (R * .84, h * .4), (R * .6, .03), (0, .03)], 18, m["straw"]); [b.tube([(R * (.74 + .26 * z / h + .02) * math.cos(a), R * (.74 + .26 * z / h + .02) * math.sin(a), z) for a in np.linspace(0, 6.283, 19)], .011, 4, m["pale"]) for z in np.linspace(.03, h, 6)]; b.tube([(R * math.cos(a), 0, h + R * 1.0 * math.sin(a)) for a in np.linspace(0, np.pi, 11)], .013, 5, m["pale"]); [ell(b, (r.normal(0, R * .4), r.normal(0, R * .4), h * .85 + r.uniform(0, .06)), np.array([1, .8, .7]) * r.uniform(.045, .085), m[fill], (7, 5), None, r.random()) for _ in range(22)]
def bucket(b, m, r): R = r.uniform(.13, .17); k = m[str(r.choice(["blue", "iron", "red", "green"]))]; lathe(b, [(R * .8, 0), (R, .30), (R * 1.06, .30), (R * 1.06, .28), (R * .97, .28), (R * .78, .02), (0, .02)], 18, k); b.tube([(R * math.cos(a), 0, .29 - .17 * math.sin(a) * (1 if r.random() < 2 else 1)) for a in np.linspace(0, np.pi, 11)], .006, 4, m["iron"])
def rope(b, m, r): t = np.linspace(0, 6.283 * r.integers(4, 7), 90); R = .15 + .05 * np.sin(t * 1.7); b.tube(np.c_[R * np.cos(t), R * np.sin(t), .02 + .10 * t / t[-1] + .012 * np.sin(t * 3)], .013, 5, m["straw"]); b.tube([(.2, 0, .02), (.36, .1, .015), (.5, .05, .015), (.66, .2, .015)], .013, 5, m["straw"])
def hoe(b, m, r): a = r.uniform(.12, .35); rod(b, (0, 0, 0), (math.sin(a) * 1.25, 0, math.cos(a) * 1.25), .016, m["pale"]); b.box((-.05, 0, .05), (.20, .15, .012), m["iron"], M=T(0, 0, 0)); rod(b, (.35, .25, .012), (.62, .55, .012), .013, m["pale"]); b.tube([(.62, .55, .012), (.72, .66, .014), (.70, .80, .014), (.58, .86, .014)], [.012, .012, .009, .002], 5, m["iron"])
def crate(b, m, r, fill="leaf"): w, d, h = .55, .36, .28; [b.box((0, s * d / 2, z), (w, .014, .075), m["pale"]) for s in (-1, 1) for z in (.05, .14, .23)]; [b.box((s * w / 2, 0, z), (.014, d, .075), m["pale"]) for s in (-1, 1) for z in (.05, .14, .23)]; [b.box((s * w / 2 * .95, q * d / 2 * .92, h / 2), (.03, .03, h), m["wood"]) for s in (-1, 1) for q in (-1, 1)]; b.box((0, 0, .02), (w, d, .014), m["pale"]); [ell(b, (r.uniform(-.21, .21), r.uniform(-.12, .12), .20 + r.uniform(0, .08)), np.array([1, 1, .85]) * r.uniform(.04, .06), m[fill], (8, 6), None, r.random()) for _ in range(26)]
def stool(b, m, r): b.box((0, 0, .27), (.34, .30, .03), m["wood"], bev=.006); [rod(b, (sx * .13, sy * .11, .26), (sx * .16, sy * .14, 0), .014, m["wood"]) for sx in (-1, 1) for sy in (-1, 1)]; [rod(b, (-.15, s * .125, .1), (.15, s * .125, .1), .009, m["wood"]) for s in (-1, 1)]
def stones(b, m, r, mm="stone"): [ell(b, (r.normal(0, .28), r.normal(0, .28), .02), np.array([1, r.uniform(.7, 1.1), r.uniform(.45, .75)]) * r.uniform(.03, .15), m[mm], (9, 6), None, r.random(), .16) for _ in range(9)]
def frog(b, m, r):
    ell(b, (0, 0, .032), (.036, .026, .021), m["frog"], (12, 8)); ell(b, (.034, 0, .044), (.022, .021, .015), m["frog"], (10, 7)); [ell(b, (.040, s * .013, .058), (.0065,) * 3, m["black"], (7, 5)) for s in (-1, 1)]
    for s in (-1, 1): b.tube([(-.022, s * .022, .030), (.004, s * .044, .034), (-.022, s * .040, .010), (.010, s * .050, .004)], [.012, .009, .006, .004], 6, m["frog"]); b.tube([(.024, s * .018, .030), (.034, s * .032, .016), (.044, s * .034, .003)], [.007, .005, .004], 5, m["frog"])
def lizard(b, m, r):
    t = np.linspace(0, 1, 16); b.tube(np.c_[-.20 + .40 * t, .035 * np.sin(t * 7 + r.random() * 6) * (1 - t), .022 + .016 * t], np.interp(t, [0, .35, .6, .78, .84, .93, 1], [.002, .011, .021, .018, .013, .017, .004]), 8, m["skin"])
    for x, s in ((.05, 1), (.05, -1), (.13, 1), (.13, -1)): b.tube([(x, s * .012, .026), (x + .012, s * .042, .024), (x + .030, s * .052, .002)], [.007, .005, .003], 5, m["skin"])
def turtle(b, m, r):
    ell(b, (0, 0, .055), (.15, .12, .062), m["skin"], (16, 8)); [ell(b, (.09 * math.cos(a), .072 * math.sin(a), .094), (.03, .026, .016), m["mud"], (7, 5)) for a in np.arange(0, 6.2, 1.05)]; b.tube([(.12, 0, .05), (.19, 0, .075), (.225, 0, .08)], [.026, .023, .012], 8, m["skin"]); [b.tube([(x, s * .09, .04), (x + .05 * np.sign(x), s * .16, .01)], [.022, .013], 6, m["skin"]) for x in (-.09, .09) for s in (-1, 1)]
def snails(b, m, r):
    for _ in range(5):
        x, y, s = r.normal(0, .10), r.normal(0, .10), r.uniform(.6, 1.2); t = np.linspace(0, 11, 26); q = .016 * s * np.exp(-t * .14); b.tube(np.c_[x + q * np.cos(t), np.full(26, y) + .0011 * t * s, .016 * s + q * np.sin(t)], q * .62 + .0005, 6, m["mud"]); b.tube([(x - .012 * s, y, .004), (x + .02 * s, y, .004), (x + .034 * s, y, .010)], [.004 * s, .005 * s, .002], 5, m["pale"])
def leaves(b, m, r, n, L, w, tilt, mm="leaf", spread=.03, tip=None):
    """tuft of folded blades"""
    for _ in range(n): a, l, k = r.random() * 6.283, L * r.uniform(.6, 1.15), r.uniform(*tilt); t = np.linspace(0, 1, 6); R, Z = l * t * np.sin(k * (.45 + .75 * t)), l * t * np.cos(k * (.45 + .75 * t)); x0, y0 = r.normal(0, spread, 2); ww = w * np.sin(np.pi * np.clip(t * .92 + .08, 0, 1)) ** .7; b.grid(np.stack([np.c_[x0 + R * math.cos(a) - s * ww * math.sin(a), y0 + R * math.sin(a) + s * ww * math.cos(a), Z + abs(s) * ww * .35] for s in (-1, 0, 1)], 1), m[mm], None, smooth=True, rnd=r.random())
def flowers(b, m, r, mm="yellow", n=7, h=(.10, .24), petals=8, R=.02):
    leaves(b, m, r, 9, .16, .014, (.9, 1.45))
    for _ in range(n):
        x, y, q, z = r.normal(0, .06), r.normal(0, .06), r.random(), r.uniform(*h); lx, ly = r.normal(0, .03, 2); b.tube([(x * .5, y * .5, 0), (x, y, z * .6), (x + lx, y + ly, z)], .0025, 4, m["leaf"], rnd=q); ell(b, (x + lx, y + ly, z + .004), (R * .4, R * .4, R * .3), m["yellow"], (6, 4)); a = np.arange(petals) / petals * 6.283
        for t in a: c, s = math.cos(t), math.sin(t); P = np.array([(0, 0, 0), (R * .55, -R * .30, .004), (R, 0, .001), (R * .55, R * .30, .004)]) @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); b.add(P + np.array([x + lx, y + ly, z + .004]), quads=[[0, 1, 2, 3]], mat=m[mm], rnd=q)
def pad(b, m, r, n=9, R=(.10, .22), bloom="pink", spread=.42):
    """floating leaves with a notch, some flowers"""
    for i in range(n):
        q = r.uniform(*R); x, y = r.normal(0, spread, 2); a0 = r.random() * 6.283; a = a0 + np.linspace(.16, 6.283 - .16, 17); b.add(np.r_[[[x, y, .012]], np.c_[x + q * np.cos(a), y + q * np.sin(a), .010 + .012 * np.sin(a * 3) + .008]], tris=[(0, k + 1, k + 2) for k in range(16)], mat=m["leaf"], rnd=r.random())
        if bloom and r.random() < .28:
            for lay, (nn, L, k) in enumerate(((8, .095, 1.15), (7, .085, .75), (5, .065, .35))):
                for j in range(nn): t = j / nn * 6.283 + lay * .4; u = np.linspace(0, 1, 5); rr, zz = L * u * math.sin(k), .035 + L * u * math.cos(k); w = .024 * np.sin(np.pi * np.clip(u * .85 + .12, 0, 1)); b.grid(np.stack([np.c_[x + rr * math.cos(t) - s * w * math.sin(t), y + rr * math.sin(t) + s * w * math.cos(t), zz + abs(s) * .008] for s in (-1, 0, 1)], 1), m[bloom], None, smooth=True)
            ell(b, (x, y, .055), (.017, .017, .014), m["yellow"], (7, 5))
def stock(cc, items, C, seed=5, n=2):
    """items: {name: function(b, m, r)} -> (collection for scatter, {name: [indices]})"""
    M_ = mats(cc); mt = list(M_.values()); m = {k: i for i, k in enumerate(M_)}; src = source(f"{cc}_src_small"); names = sorted(items); idx = {}; k = 0
    for nm in names:
        idx[nm] = []
        for j in range(n): b = Build(); items[nm](b, m, np.random.default_rng(seed + 31 * k)); b.out(f"{cc}_sm_{k:03d}_{nm}", mt, src); idx[nm].append(k); k += 1
    return src, idx
def spread(name, src, idx, P, z, weights, rng, coll, scl=(.85, 1.2), rot=None):
    nm = list(weights); w = np.array([weights[k] for k in nm], float); pick = rng.choice(len(nm), len(P), p=w / w.sum()); ix = np.array([rng.choice(idx[nm[i]]) for i in pick], int)
    scatter(name, src, np.c_[P, z], rot, rng.uniform(*scl, len(P)), ix, coll, sway=0.); print(f"[{name[:2]}] small", name, len(P)); return pick
