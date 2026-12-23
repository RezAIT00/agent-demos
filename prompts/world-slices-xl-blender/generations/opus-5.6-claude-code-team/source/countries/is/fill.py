"""Iceland, the fill: town, sheep pen, glacier lagoon, plane wreck, blue lagoon and plant, canyon, rift, turf village, lighthouse, greenhouses, crater, mud pots, campsite, farms, fish racks, roads. Called once from build.py."""
import math, sys, traceback, numpy as np, bpy
from a3geo import *
import a3lib as A, a3kit as K, terrain as T, life as LF, mats as MT, water as WT, wedge
pp = LF.pp; sm = smooth
from wedge import _quads
simple = LF.simple
_c = {}


def init(ctx):
    keep = {k for k in globals()}; globals().update({k: v for k, v in ctx.items() if k not in keep})          # build.py's collections and helpers, never over our own names


def prep():
    X, Y, x0, y0, st = raster_grid(st=1.5); globals()["HR"] = Raster(T.height(X, Y), x0, y0, st); gy, gx = np.gradient(HR.z, st); globals()["SL"] = Raster(np.hypot(gx, gy), x0, y0, st)
    globals()["hz"] = lambda x, y: HR(np.asarray(x, float), np.asarray(y, float)); globals()["h1"] = lambda x, y: float(HR(np.array([x], float), np.array([y], float))[0])
    _c["steads"] = stead_spots()
    for x, y, an, fld, off in _c["steads"]: _c.setdefault("taken", []).extend([(x, y, 14.0)] + ([(x - 30 * math.sin(an) + d * math.cos(an), y + 30 * math.cos(an) + d * math.sin(an), 13.0) for d in (-7, 7)] if fld else []))


def street_lamps():
    """(x, y, z, heading of the arm) of every street lamp; build.py paints their light on the ground"""
    P = []
    for nm, st, off in (("east", 24, 3.7), ("east2", 24, 3.7)):
        R = next(r for r in T.ROADS if r["n"] == nm); q = K.resample(K.road_line(T.L, R), st)[1:-1]; n = K.side_of(q)
        for i, (a, b) in enumerate(zip(q, n)): s_ = 1 if i % 2 else -1; P.append((a[0] + b[0] * off * s_, a[1] + b[1] * off * s_, a[2] - .1, math.atan2(-b[1] * s_, -b[0] * s_)))
    for x, y, a in ((70, 440, 2), (84, 456, 1), (58, 452, -1), (-170, 652, 0), (-24, 646, 1), (88, 350, 2), (-112, 440, 1), (92, 626, -1), (-179, 1092, 3), (-179, 1140, 3), (322, 950, 1)): P.append((x, y, h1(x, y), a))
    return P


def mats():
    if "m" in _c: return _c["m"]
    wv = [(.76, .75, .71), (.58, .055, .040), (.74, .72, .66), (.05, .18, .38), (.70, .46, .07), (.10, .24, .15), (.62, .61, .57), (.10, .30, .38), (.42, .10, .07), (.60, .50, .34), (.30, .32, .34), (.64, .63, .60)]
    rv = [(.62, .045, .028), (.045, .17, .46), (.60, .13, .03), (.05, .33, .16), (.62, .055, .035), (.66, .40, .045), (.05, .36, .42), (.56, .04, .03)]
    _c["m"] = [simple("is_fwall", (.6, .6, .56), .55, .30, wv, bump=.10), simple("is_froof", (.4, .04, .03), .5, .45, rv, bump=.10), simple("is_ftrim", (.66, .65, .61), .6, .3), bpy.data.materials["is_hglass"] if "is_hglass" in bpy.data.materials else LF.window_glass(),
               simple("is_fstone", (.15, .145, .14), .9, .7, scale=3.0), LF.turf_mat(), simple("is_fwood", (.085, .055, .035), .75, .5, [(.05, .03, .02), (.13, .09, .06), (.20, .16, .12), (.10, .035, .02)], bump=.16), simple("is_fmetal", (.42, .43, .44), .38, .4, metal=.7),
               simple("is_fcol", (.5, .5, .5), .5, .3, [(.60, .05, .03), (.03, .16, .42), (.66, .42, .04), (.05, .30, .16), (.62, .62, .58), (.62, .24, .04), (.03, .28, .36), (.05, .05, .055)]), simple("is_fdark", (.022, .022, .024), .5, .3), A.glow_material("is_flamp", CC, [(1, .72, .38), (1, .80, .52)], 60.0, .1), simple("is_fwhite", (.70, .70, .68), .45, .2)]
    return _c["m"]
W, R_, TR, GL, ST, TU, WD, ME, CO, DK, LP, WH = range(12)


def house(H, g, o, an, wd, ln, h, p, wall, roof, yard=True, deep=5):
    """corrugated-iron house with its small parts: gutters, pipes, chimney, porch, steps, dormers, aerial, bins, shed, washing line, trampoline"""
    B = lambda *a, **k: H.box(o, an, *a, **k); r = g.random
    B(-wd / 2 - .1, wd / 2 + .1, -.1, ln + .1, -deep, .32, ST); H.gable((o[0], o[1], o[2] + .3), an, wd, ln, h, p, wall, roof, mw=W, mr=R_); z0 = .3
    for z in ([1.0] if h < 4.4 else [1.0, 3.6]):
        for x in np.arange(-wd / 2 + 1.2, wd / 2 - .6, 2.3):
            if not (z < 2 and abs(x - .0) < .9): H.window(o, an, x, 0, z + z0, .85, 1.15, 0, r())
            H.window((o[0] + math.cos(an + math.pi / 2) * ln, o[1] + math.sin(an + math.pi / 2) * ln, o[2]), an + math.pi, x, 0, z + z0, .85, 1.15, 0, r())
        for y in np.arange(1.5, ln - .8, 2.35):
            for sd in (-1, 1): H.window(o, an, sd * wd / 2, y, z + z0, .9, 1.15, sd, r())
    H.window(o, an, 0, 0, h + z0 + .35, .8, .95, 0, r())
    if r() < .55:                                                                            # porch
        H.gable((o[0] - math.sin(an) * -1.5, o[1] + math.cos(an) * -1.5, o[2] + .3), an, 2.0, 1.5, 2.15, .8, wall, roof, mw=W, mr=R_, over=.12); B(-.45, .45, -1.57, -1.48, .32, 2.3, CO, r()); y0 = -1.5
    else: B(-.48, .48, -.07, .02, .3, 2.35, CO, r()); B(-.9, .9, -.9, 0, 2.5, 2.6, R_, roof); y0 = 0
    for i in range(3): B(-.75, .75, y0 - .35 * (i + 1), y0 - .35 * i, -.6, .28 - i * .12, ST)
    B(.62, .74, y0 - .1, y0 - .02, 2.0, 2.2, LP, r())
    for sd in (-1, 1):                                                                       # gutters, downpipes
        k = wd / 2 + .32; B(sd * k - .06, sd * k + .06, -.3, ln + .3, h + z0 - .42, h + z0 - .30, WH); B(sd * (wd / 2 + .05) - .04, sd * (wd / 2 + .05) + .04, .1, .18, 0, h + z0 - .35, WH)
    yc = ln * g.uniform(.3, .7); B(-.35, .35, yc - .3, yc + .3, h + p * .7, h + z0 + p + .75, ST); B(-.12, .12, yc - .12, yc + .12, h + p, h + z0 + p + 1.05, DK)
    if h < 4.4 and r() < .5:                                                                 # dormers on the roof
        for y in ([ln * .5] if ln < 9 else [ln * .3, ln * .7]):
            for sd in (-1, 1): q = H.tf(np.array([[sd * wd * .42, y - .0, 0]]), o, an)[0]; H.gable((q[0], q[1], o[2] + h + .35), an + (math.pi / 2 if sd > 0 else -math.pi / 2), 1.7, wd * .36, 1.0, .75, wall, roof, mw=W, mr=R_, over=.1); H.window((q[0], q[1], o[2] + h + .35), an + (math.pi / 2 if sd > 0 else -math.pi / 2), 0, 0, .25, .8, .85, 0, r())
    if r() < .7: x = wd * .3; B(x - .02, x + .02, .5, .54, h, h + p + 2.3, ME); B(x - .5, x + .5, .5, .53, h + p + 2.1, h + p + 2.13, ME); B(x - .35, x + .35, .5, .53, h + p + 1.8, h + p + 1.83, ME)
    if r() < .5: B(-wd / 2 - .5, -wd / 2 - .05, 1.0, 1.06, h - .6, h - .05, WH)
    if not yard: return
    for i in range(g.integers(1, 4)): B(wd / 2 + .3, wd / 2 + .9, .6 + i * .7, 1.2 + i * .7, -.5, 1.05, CO, r())       # wheelie bins
    if r() < .6: x, y = -wd / 2 - g.uniform(2.6, 4), ln * .8; H.gable(tuple(H.tf(np.array([[x, y, 0]]), o, an)[0]), an, 2.4, 3.0, 2.0, .8, r(), r(), mw=WD if r() < .5 else W, mr=R_, over=.12)                       # shed
    if r() < .45:                                                                            # trampoline with its net
        c = H.tf(np.array([[wd / 2 + 3.4, ln * .6, 0]]), o, an)[0]; a = np.linspace(0, 6.283, 17); R1 = 1.75
        P = np.stack([np.stack([c[0] + np.cos(a) * R1, c[1] + np.sin(a) * R1, 0 * a + c[2] + zz], 1) for zz in (.72, .84)]); H.a.add(P, _quads(2, 17), CO, rnd=.2); v = np.r_[P[1], [[c[0], c[1], c[2] + .78]]]; H.a.add(v, [[i, i + 1, 17] for i in range(16)], DK, rnd=.5)
        for q in a[:-1:2]: H.box((c[0] + math.cos(q) * R1, c[1] + math.sin(q) * R1, c[2]), 0, -.03, .03, -.03, .03, -.5, 2.4, ME)
    if r() < .5:                                                                             # washing line
        x0, y1 = -wd / 2 - 1.6, ln * .15; B(x0 - .04, x0 + .04, y1, y1 + .08, -.5, 1.9, WD); B(x0 - .04, x0 + .04, y1 + 5, y1 + 5.08, -.5, 1.9, WD); B(x0 - .01, x0 + .01, y1, y1 + 5, 1.8, 1.82, DK); y = y1 + .2
        while y < y1 + 4.4: w = g.uniform(.35, .9); B(x0 - .012, x0 + .012, y, y + w, 1.8 - g.uniform(.5, 1.0), 1.8, CO, r()); y += w + g.uniform(.05, .3)
    if r() < .5:                                                                             # firewood, boat on a trailer
        B(wd / 2 + .1, wd / 2 + .6, ln * .55, ln * .9, -.3, 1.1, WD, .4)
    a0, a1, b0, b1 = -wd / 2 - 4.6, wd / 2 + 5.4, y0 - 3.2, ln + 3.0                          # picket fence round the plot
    if r() < .6:
        for x in np.arange(a0, a1, .42):
            if abs(x) > .8: B(x - .05, x + .05, b0 - .02, b0 + .02, -.8, .85, WH)
        for sd in (a0, a1): B(sd - .03, sd + .03, b0, b1, .45, .55, WH); B(sd - .03, sd + .03, b0, b1, .1, .2, WH)


def protos():
    """14 house prototypes, joined, for scattering; colour also varies per instance"""
    c = bpy.data.collections.new("is_src_house"); c.use_fake_user = True; g = np.random.default_rng(3); spec = []
    for i in range(14):
        H = LF.House(); wd, ln, h, p = g.uniform(6.2, 8.6), g.uniform(8, 13), [3.1, 5.4, 3.2, 5.6, 3.0, 4.2, 5.5][i % 7], g.uniform(2.3, 3.5); H.box((0, 0, 0), 0, -.01, .01, -.01, .01, -.01, .01, 0); house(H, g, (0, -ln / 2, 0), 0, wd, ln, h, p, (i * .083 + .04) % 1, (i * .27 + .06) % 1)
        H.a.build(f"is_house_{i:02d}", mats(), c); spec.append((wd, ln))
    return c, spec


# ------------------------------------------------------------------ the fishing town round the fjord
def town(rng):
    c, spec = protos(); N_ = 16000; x, y = rng.uniform(200, 428, N_), rng.uniform(912, 1172, N_); f = T._fj(x, y); rd = T.L.road(x, y); e = np.minimum(T.edge_in(x, y), T.edge_out(x, y))
    ok = (f > 11) & (f < 66) & (rd > 7.5) & (e > 17) & (np.hypot(x, y) < 1176) & (SL(x, y) < .46) & (hz(x, y) < 24); score = np.abs(rd - 10) + .25 * f; o = np.argsort(score + rng.uniform(0, 14, N_))
    keep = [(231, 1006, 19), (229, 1042, 19), (330, 938, 21), (262, 1010, 10), (262, 1036, 10), (242, 968, 14), (372, 1008, 13), (345, 1062, 12), (306, 942, 12), (356, 958, 10)]
    k = K.poisson(x[o], y[o], 14.2, ok[o], 120, keep); x, y = x[o][k], y[o][k]; d = 2.; gx, gy = T._fj(x + d, y) - T._fj(x - d, y), T._fj(x, y + d) - T._fj(x, y - d); an = np.arctan2(gy, gx) - math.pi / 2 + rng.normal(0, .12, len(x)) + np.where(rng.random(len(x)) < .28, math.pi / 2, 0)
    fp = np.array([hz(x + a, y + b) for a in (-6, 0, 6) for b in (-6, 0, 6)]); k = np.ptp(fp, axis=0) < 7.0; x, y, an = x[k], y[k], an[k]          # no houses on the cliff
    z = np.max([hz(x + a, y + b) for a in (-4, 4) for b in (-5, 5)], 0); A.scatter("is_town_houses", MAIN, c, np.c_[x, y, z + .05], an, rng.uniform(.94, 1.08, len(x)), rng.integers(0, 14, len(x))); _c["town"] = np.c_[x, y, z]
    H = LF.House(); B = H.box
    for (cx, cy), w, l, wall in (((231, 1006), 15, 30, .06), ((229, 1042), 14, 26, .30)):                                   # fish halls with gates, vents, crates
        an_ = math.radians(82); z_ = max(h1(cx + a, cy + b) for a in (-7, 7) for b in (-12, 12)); oo = (cx + math.sin(an_ - math.pi / 2 + math.pi) * 0 - math.cos(an_) * 0, cy, z_); H.gable((cx - math.cos(an_) * l * .0 + 0, cy - l / 2, z_), 0, w, l, 6.2, 2.4, wall, .2, mw=W, mr=R_); o_ = (cx, cy - l / 2, z_); B(o_, 0, -w / 2 - .2, w / 2 + .2, -.2, l + .2, -9, .4, ST)
        for yy in np.arange(3, l - 3, 5.2): B(o_, 0, w / 2 - .02, w / 2 + .08, yy, yy + 3.2, .4, 4.2, CO, .1 + .5 * (yy % 2)); B(o_, 0, w / 2, w / 2 + 1.4, yy - .3, yy + 3.5, 4.4, 4.55, ME); B(o_, 0, w / 2 + .05, w / 2 + .3, yy + 1.4, yy + 1.8, 5.0, 5.2, LP, .3)
        for yy in np.arange(3, l - 1, 4.0): B(o_, 0, -.5, .5, yy, yy + 1.0, 8.2, 9.6, ME)
        for i in range(34): yy = rng.uniform(1, l - 2); s_ = rng.integers(1, 4); B(o_, 0, w / 2 + 2.2 + rng.uniform(0, 3), w / 2 + 3.4 + rng.uniform(0, 3), yy, yy + 1.1, -.4, .75 * s_, CO, rng.random())
    for i, (a, b) in enumerate(((243, 963), (249, 957), (237, 957))):                                                     # oil tanks in a bund
        z_ = h1(a, b); t = np.linspace(0, 6.283, 29); P = np.stack([np.stack([a + np.cos(t) * r, b + np.sin(t) * r, 0 * t + z_ + zz], 1) for r, zz in ((2.7, -2), (2.7, 5.4), (2.5, 5.7), (0, 6.1))]); H.a.add(P, _quads(4, 29), WH if i else CO, rnd=.55)
        for q in range(9): B((a, b, z_), i, 2.7, 3.2, -.02, .02, q * .6, q * .6 + .05, ME); B((a, b, z_), i, 3.15, 3.2, -.25, .25, q * .6, q * .6 + .05, ME)
    # church on its own knoll above the harbour, school, swimming pool with hot tubs, floodlit pitch
    cx, cy = 372, 1008; z_ = max(h1(cx + a, cy + b) for a in (-6, 6) for b in (-8, 8)); o = (cx, cy, z_); an_ = math.radians(118); H.gable(o, an_, 8, 15, 5.0, 4.6, .30, .92, mw=W, mr=R_); B(o, an_, -4.2, 4.2, -.2, 15.2, -5, .3, ST); B(o, an_, -1.9, 1.9, -3.4, .4, -3, 10.5, W, .30); ap = np.array([(-2.1, -3.6, 10.4), (2.1, -3.6, 10.4), (2.1, .6, 10.4), (-2.1, .6, 10.4), (0, -1.5, 18)]); H.a.add(H.tf(ap, o, an_), [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], R_, rnd=.92)
    for yy in (2, 5, 8, 11):
        for sd in (-1, 1): H.window(o, an_, sd * 4, yy, 1.5, 1.0, 2.2, sd, rng.random())
    B(o, an_, -.7, .7, -3.48, -3.38, 0, 2.6, WD, .9); B(o, an_, -.06, .06, -1.56, -1.44, 17.8, 19.8, WH); B(o, an_, -.5, .5, -1.56, -1.44, 19.0, 19.12, WH)
    cx, cy = 330, 938; z_ = h1(cx, cy); o = (cx, cy, z_ + .06); an_ = math.radians(30); B(o, an_, -17, 4, -8, 8, -.6, .02, TU, 0); turfm = CO                                                                # pitch
    for a, b, c_, d_ in ((-16.6, 3.6, -7.7, -7.6), (-16.6, 3.6, 7.6, 7.7), (-16.6, -16.5, -7.7, 7.7), (3.5, 3.6, -7.7, 7.7), (-6.55, -6.45, -7.7, 7.7)): B(o, an_, a, b, c_, d_, .02, .035, WH)
    for x_ in (-16.4, 3.4): B(o, an_, x_ - .05, x_ + .05, -1.6, -1.5, 0, 2, WH); B(o, an_, x_ - .05, x_ + .05, 1.5, 1.6, 0, 2, WH); B(o, an_, x_ - .05, x_ + .05, -1.6, 1.6, 1.95, 2.05, WH)
    for x_ in (-17.5, 4.5):
        for y_ in (-8.4, 8.4): B(o, an_, x_ - .08, x_ + .08, y_ - .08, y_ + .08, -1, 9, ME); B(o, an_, x_ - .5, x_ + .5, y_ - .15, y_ + .15, 8.8, 9.3, LP, .8)
    B(o, an_, 6, 17, -7, 7, -.6, .06, ST); B(o, an_, 7, 13.5, -5.5, 2.5, .0, .16, WH)
    WT_ = WT.pool("is_swimwater", (.02, .30, .40), (.10, .55, .62), 2.5, .4); P = H.tf(np.array([(7.4, -5.1, .18), (13.1, -5.1, .18), (13.1, 2.1, .18), (7.4, 2.1, .18)]), o, an_); pools = [P]
    for i, (a, b) in enumerate(((8.4, 4.6), (11, 4.8), (13.8, 4.4), (15.2, .5))): t = np.linspace(0, 6.283, 17)[:-1]; q = H.tf(np.stack([a + np.cos(t) * .95, b + np.sin(t) * .95, 0 * t + .30], 1), o, an_); q2 = q - [0, 0, .5]; c0 = H.tf(np.stack([a + np.cos(t) * 1.15, b + np.sin(t) * 1.15, 0 * t + .34], 1), o, an_); j = np.arange(16); H.a.add(np.r_[c0, c0 - [0, 0, .5], q], np.r_[np.stack([j, (j + 1) % 16, (j + 1) % 16 + 16, j + 16], 1)[:, ::-1], np.stack([j, (j + 1) % 16, (j + 1) % 16 + 32, j + 32], 1)], WH, smooth=False); pools.append(q[:, :])
    ac = A.Acc(["depth", "foam"])
    for q in pools: ac.add(np.r_[q, [q.mean(0)]], [[i, (i + 1) % len(q), len(q)] for i in range(len(q))], 0, depth=1.6)
    ac.build("is_swimpool", [WT_], MAIN)
    H.gable(tuple(H.tf(np.array([[21, -7, 0]]), o, an_)[0]), an_, 9, 14, 3.4, 1.6, .02, .3, mw=W, mr=R_)
    # east pier with a pontoon, containers on the quay, crane, bollards, nets
    q1 = (322, 1014, 1.3); an1 = math.radians(168); B(q1, an1, -18, 14, -2.6, 2.6, -6, 0, WD, .3)
    for x_ in np.arange(-17, 14, 2.6):
        for y_ in (-2.5, 2.5): B(q1, an1, x_ - .16, x_ + .16, y_ - .16, y_ + .16, -9, .7, WD, .1)
    q2 = (334, 1046, .45); an2 = math.radians(160); B(q2, an2, -4, 26, -1, 1, -.5, 0, WD, .8)
    for x_ in range(0, 26, 4):
        for sd in (-1, 1): B(q2, an2, x_ - .35, x_ + .35, sd * 4.5 - 3.6, sd * 4.5 + 3.6, -.4, -.02, WD, .8)
    for i in range(26): a, b = rng.uniform(253, 262), rng.uniform(994, 1050); B((a, b, h1(a, b)), math.radians(82) + (i % 2) * math.pi / 2, 0, 6.0 if i < 12 else 1.2, 0, 2.4 if i < 12 else 1.2, -.5, (2.6 if i < 12 else .8) * (1 + i % 2), CO, rng.random())
    cr = (263, 1040, 1.35); B(cr, 0, -.5, .5, -.5, .5, -1, 7, CO, .3); v, f, *_ = A.tube([(263, 1040, 8), (269, 1038, 13), (274, 1036, 14.5)], [.32, .2, .12], 6); H.a.add(v, f, CO, rnd=.3); v, f, *_ = A.tube([(274, 1036, 14.5), (274, 1036, 5)], .03, 4); H.a.add(v, f, DK)
    for i in range(16):                                                                                                       # nets and floats heaped on the quay
        a, b = rng.uniform(250, 262), rng.uniform(985, 1060); v0, f0 = A.sphere(9, 6); s_ = rng.uniform(.8, 1.7); H.a.add(v0 * [s_, s_ * .8, s_ * .5] * (1 + .15 * rng.normal(0, 1, (len(v0), 1))) + [a, b, h1(a, b) + .2], f0, CO, rnd=rng.random())
    # harbour light on the pier head, flag poles
    B((304, 1018, 1.3), 0, -.5, .5, -.5, .5, -4, 4.2, CO, .02); B((304, 1018, 1.3), 0, -.35, .35, -.35, .35, 4.2, 5.0, LP, .9)
    H.a.build("is_town", mats(), MAIN)
    # boats
    bo = A.link_lib("shared/boats.blend", ["boat_trawler", "boat_fisher_blue", "boat_skiff", "boat_sloop", "boat_rowing_wood"]); tr = bpy.data.collections["trawler"] if "trawler" in bpy.data.collections else None; it = []
    B2 = lambda c_, L_: K.empties("is_bt_" + c_.name, MAIN, c_, L_)
    if tr: B2(tr, [(314, 1006, 0, math.radians(76)), (316, 1090, 0, math.radians(-12)), (340, 1130, 0, .3)])
    B2(bo["boat_trawler"], [(283, 1062, 0, .1), (330, 1022, 0, math.radians(80)), (352, 1108, 0, .5), (-196, 1094, 0, 1.2)]); B2(bo["boat_fisher_blue"], [(289, 1034, 0, 1.4), (322, 1058, 0, .4), (330, 1086, 0, .9), (-212, 1120, 0, .3), (-214, 1068, 0, 2.2)])
    c2, s2 = math.cos(an2), math.sin(an2); B2(bo["boat_skiff"], [(334 + x_ * c2 - sd * 4.4 * s2 + c2 * 1.7, 1046 + x_ * s2 + sd * 4.4 * c2 + s2 * 1.7, 0, an2 + (0 if sd > 0 else math.pi)) for x_ in range(0, 25, 4) for sd in (-1, 1)]); B2(bo["boat_sloop"], [(300, 1096, 0, .8), (322, 1140, 0, .6)])
    # life: people on the quays, at the pool, at the pitch, in the streets
    for nm, p_, hd, s_ in (("plaza", (257, 1016), 0, 1), ("market", (256, 1044), 80, 2), ("plaza", (324, 1013), 40, 3), ("match", (324, 934), 60, 4), ("queue", (340, 946), 30, 5), ("street", (252, 1070), 8, 6), ("street", (352, 990), 25, 7), ("plaza", (366, 1000), 0, 8), ("cafe", (308, 950), 180, 9), ("audience", (296, 955), 0, 10)):
        z_ = h1(*p_) + .12 if p_ != (324, 1013) else 1.32; pp.group(nm, (*p_, z_), hd, kind="is", lod=2, coll=MAIN, seed=s_, scale=.55 if nm == "match" else 1.)
    k = min(26, len(_c["town"])); q = _c["town"][rng.permutation(len(_c["town"]))[:k]]; veh = _veh(); it = []
    A.scatter("is_town_cars", MAIN, veh, np.c_[q[:, 0] + 6, q[:, 1] - 7, hz(q[:, 0] + 6, q[:, 1] - 7) + .03], rng.uniform(0, 6.28, k), np.ones(k), rng.integers(0, 6, k))


def _veh():
    if "veh" not in _c:
        veh = A.link_lib("shared/vehicles.blend", ["car_bronco", "car_defender", "car_hatch", "car_rv", "car_van", "car_compact"]); c = bpy.data.collections.new("is_src_veh"); c.use_fake_user = True
        for i, (nm, c_) in enumerate(sorted(veh.items())): e = bpy.data.objects.new(f"is_veh_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = c_; c.objects.link(e)
        _c["veh"] = c
    return _c["veh"]                                                                          # order: bronco compact defender hatch rv van


# ------------------------------------------------------------------ sheep pen, turf village, farms
def sheep_pen(rng, sheep):
    cx, cy = 196., 762.; ac = A.Acc(["rnd", "u"]); sec = 20; seg = lambda p, h=1.3: K.fence(ac, p, hz, h, 2.0, 6, 4, .13, True); a = np.linspace(0, 6.2832, 73); gate = 1.35
    k = np.abs((a - gate + math.pi) % 6.2832 - math.pi) > .16; ring = np.stack([cx + 28 * np.cos(a), cy + 28 * np.sin(a)], 1); g0 = np.flatnonzero(~k); seg(np.r_[ring[g0[-1] + 1:], ring[:g0[0]]]); seg(np.stack([cx + 8.5 * np.cos(a[::3]), cy + 8.5 * np.sin(a[::3])], 1))
    for i in range(sec): t = i / sec * 6.2832 + .1; seg([(cx + 8.5 * math.cos(t), cy + 8.5 * math.sin(t)), (cx + 28 * math.cos(t), cy + 28 * math.sin(t))])
    for s_ in (-1, 1): t = gate + s_ * .17; seg([(cx + 28 * math.cos(t), cy + 28 * math.sin(t)), (cx + 44 * math.cos(gate + s_ * .30), cy + 44 * math.sin(gate + s_ * .30)), (cx + 62 * math.cos(gate + s_ * .42), cy + 60 * math.sin(gate + s_ * .42))])
    ac.build("is_pen", mats(), MAIN); P, yw = [], []
    for i in range(sec):
        if i % 5 == 3: continue
        t0 = i / sec * 6.2832 + .1; n = int(rng.integers(12, 24)); t = t0 + (.05 + .9 * rng.random(n) * .97) * 6.2832 / sec; r = 10 + 16.5 * np.sqrt(rng.random(n)) * rng.uniform(.6, 1); P.append(np.stack([cx + r * np.cos(t), cy + r * np.sin(t)], 1)); yw.append(rng.normal(rng.uniform(0, 6.28), .8, n))
    n = 90; s_ = rng.random(n); t = gate + rng.normal(0, .10, n) * (1 + s_); r = 32 + 34 * s_; P.append(np.stack([cx + r * np.cos(t), cy + r * np.sin(t)], 1)); yw.append(np.full(n, gate + math.pi / 2) + rng.normal(0, .35, n)); P, yw = np.concatenate(P), np.concatenate(yw)
    i = K.poisson(P[:, 0], P[:, 1], .85); P, yw = P[i], yw[i]; A.scatter("is_sheep_pen", MAIN, sheep, np.c_[P, hz(P[:, 0], P[:, 1]) - .02], yw, rng.uniform(.88, 1.1, len(P)), rng.integers(0, 3, len(P))); print("[is] sheep in the pen", len(P))
    for i, (r, t, nm) in enumerate(((3, 0, "plaza"), (31, 3.3, "audience"), (31, 4.6, "street"), (32, 5.6, "market"))): p = (cx + r * math.cos(t), cy + r * math.sin(t)); fold("%s" % nm, p, math.degrees(-t) - 90, 20 + i, .95 if i else .8)
    t = rng.uniform(0, 6.28, 34); r = rng.uniform(10, 26, 34); folk([(cx + a * math.cos(b), cy + a * math.sin(b)) for a, b in zip(r, t)], 31, {"stand": 2, "walk": 0, "wave": 2} if False else {"stand": 3, "wave": 1}, "pen")
    x = np.array([cx - 34 + 5.4 * i for i in range(9)] + [cx + 14 + 4.4 * i for i in range(5)]); y = np.array([cy - 37 - .5 * i for i in range(9)] + [cy - 40.] * 5); A.scatter("is_pen_cars", MAIN, _veh(), np.c_[x, y, hz(x, y) + .04], rng.normal(0, .08, 14), np.ones(14), rng.choice([0, 2, 5, 3, 1], 14))


def fold(nm, p, hd, seed, scale=1.0):
    """crowd module on the ground: full in NEAR (follows the slope), light in FAR"""
    z = h1(*p) + .02; f = lambda x, y: h1(x, y) + .02
    pp.group(nm, (*p, z), hd, kind="is", lod=1, coll=NEAR, seed=seed, fit=f, scale=scale); pp.group(nm, (*p, z), hd, kind="is", lod=2, coll=FAR, seed=seed, fit=f, scale=scale)


def folk(P, seed, act, nm, hd=None):
    P = [(a, b, h1(a, b)) for a, b in P]; pp.crowd(P, hd, "is", seed, act, 1, NEAR, name=f"is_ppl_{nm}"); pp.crowd(P, hd, "is", seed, "stand", 2, FAR, name=f"is_ppl_{nm}_far")


def turf_house(H, o, ta, w, h, pk, L_=9.0, i=0, col=.01):
    H.gable(o, ta, w - .9, .6, h + .1, pk * .92, col, .9, over=.05, mw=W, mr=WD); H.box(o, ta, -.45, .45, -.06, .02, 0, 1.75, CO, .3 + .1 * i); H.window(o, ta, 0, 0, h + .25, .6, .7)
    if w > 4.5: H.window(o, ta, -w * .27, 0, .75, .55, .75); H.window(o, ta, w * .27, 0, .75, .55, .75)
    u, v = np.meshgrid(np.linspace(0, 1, 26), np.linspace(0, 1, 18), indexing="ij"); s_ = u * 2 - 1; px = s_ * (w / 2 + .75); pz = (h + pk) * (1 - np.abs(s_)**1.55 * .93) + .28 - np.where(np.abs(s_) > .93, 1.6, 0); py = .12 + v * L_; pz = pz * np.interp(v, [0, .82, 1], [1, .96, .05]); pz = pz + .14 * fbm((px + i * 7) / .9, py / .9, 4, 300 + i)
    q = H.tf(np.stack([px, py, pz], -1), o, ta); H.a.add(q, _quads(26, 18), TU, u=0); lip = np.stack([np.stack([px[:, 0], py[:, 0] * 0 - .12, pz[:, 0] - .02], -1), np.stack([px[:, 0] * .86, py[:, 0] * 0 - .02, pz[:, 0] - .42], -1)], 1); H.a.add(H.tf(lip, o, ta), _quads(26, 2), TU, u=0); H.a.add(H.tf(np.stack([lip[:, 0], np.stack([px[:, 0], py[:, 0], pz[:, 0]], -1)], 1), o, ta), _quads(26, 2), TU, u=0)


def turf_village(rng):
    H = LF.House(); n = 0
    for cx, cy, ta, k in ((92, 803, 200, 4), (112, 812, 215, 3), (104, 792, 20, 3), (124, 800, 260, 2), (84, 816, 160, 2), (118, 824, 200, 1)):
        ta = math.radians(ta); x0 = -2.4 * (k - 1)
        for i in range(k): w = rng.uniform(3.8, 5.6); p = H.tf(np.array([[x0 + i * 4.7, rng.uniform(-.4, .4), 0]]), (cx, cy, 0), ta)[0]; turf_house(H, (p[0], p[1], h1(p[0], p[1]) + .05), ta, w, rng.uniform(1.4, 2.0), rng.uniform(2.0, 2.9), rng.uniform(7, 11), n, [.02, .16, .02, .32, .75][n % 5]); n += 1
    for line in ([(80, 794), (90, 788), (112, 784), (132, 790), (138, 806), (130, 826), (108, 834), (84, 828), (76, 812), (80, 794)],):                       # dry-stone wall round the home field
        p = K.resample(chaikin(np.array(line, float), 2), .9)
        for a, b, q in zip(p[:-1, 0], p[:-1, 1], rng.random(len(p))): H.box((a, b, h1(a, b)), rng.uniform(0, 3), -.55, .55, -.36, .36, -.6, .7 + .25 * q, ST, q) if not (118 < a < 124 and b < 792) else None
    for i in range(9): a, b = rng.uniform(84, 130), rng.uniform(792, 826); v0, f0 = A.sphere(12, 7); s_ = rng.uniform(1.0, 1.7); H.a.add(v0 * [s_, s_, s_ * 1.2] + [a, b, h1(a, b) + .3], f0, WD, rnd=.42)          # hay cocks
    dry_racks(H, [(130, 812, .4), (134, 818, .4)], rng); H.a.build("is_turfvillage", mats(), MAIN); fold("plaza", (103, 800), 30, 41); fold("street", (96, 796), 70, 42); folk([(rng.uniform(84, 130), rng.uniform(790, 826)) for _ in range(16)], 43, {"stand": 2, "photo": 2, "wave": 1}, "turf")


def dry_racks(H, items, rng, rows=4, ln=11):
    """A-frames with split cod hung up in pairs"""
    for x, y, an in items:
        o = (x, y, h1(x, y))
        for r in range(rows):
            yy = r * 1.5
            for k in np.arange(0, ln + .1, 2.75):
                for sg in (-1, 1): v, f, *_ = A.tube(H.tf(np.array([(k, yy + sg * .9, -.5), (k, yy, 2.6)]), o, an), .055, 4); H.a.add(v, f, WD, rnd=.4)
            v, f, *_ = A.tube(H.tf(np.array([(-.4, yy, 2.5), (ln + .4, yy, 2.5)]), o, an), .05, 4); H.a.add(v, f, WD, rnd=.4)
            for k in np.arange(.15, ln, .24): h = rng.uniform(.45, .75); H.box(o, an, k, k + .16, yy - .10, yy - .06, 2.42 - h, 2.42, WD, .55); H.box(o, an, k + .02, k + .18, yy + .06, yy + .10, 2.42 - h * .9, 2.42, WD, .55)


def farms(rng, sheep, horse):
    H = LF.House(); g = np.random.default_rng(12)
    def barn(x, y, an, w, l, h=3.6):                                                        # arched barn of corrugated steel
        o = (x, y, max(h1(x + a, y + b) for a in (-4, 4) for b in (-6, 6))); t = np.linspace(0, math.pi, 15); P = np.stack([np.stack([-np.cos(t) * w / 2, 0 * t + yy, np.sin(t) * h * 1.25 + .4], 1) for yy in np.linspace(0, l, 8)]); H.a.add(H.tf(P, o, an), _quads(8, 15), R_, rnd=.95, u=np.tile(P[0, :, 2], 8)); H.box(o, an, -w / 2, w / 2, 0, l, -5, .45, ST)
        for yy in (0.05, l - .05): q = np.c_[-np.cos(t) * w / 2, 0 * t + yy, np.sin(t) * h * 1.25 + .4]; H.a.add(H.tf(np.r_[q, [[0, yy, .4]]], o, an), [[i, i + 1, 15] for i in range(14)], W, rnd=.7)
        H.box(o, an, -1.8, 1.8, -.08, .02, .4, 3.4, CO, .02)
    # hay farm on the lowland
    for x, y, an, s_ in ((-118, 428, 60, 1), (-128, 441, 150, 4)): z = max(h1(x + a, y + b) for a in (-4, 4) for b in (-5, 5)); house(H, g, (x, y, z), math.radians(an), 7.5, 11, 5.2, 2.8, .02 if s_ == 1 else .13, .05)
    barn(-106, 440, math.radians(75), 10, 20); barn(-137, 424, math.radians(60), 8, 14); H.box((-112, 452, h1(-112, 452)), 0, -.01, .01, -.01, .01, 0, .1, WH)
    for x, y in ((-104, 420), (-101, 424)): t = np.linspace(0, 6.283, 21); z = h1(x, y); P = np.stack([np.stack([x + np.cos(t) * r, y + np.sin(t) * r, 0 * t + z + zz], 1) for r, zz in ((1.9, -2), (1.9, 7.6), (1.5, 8.6), (.3, 9.2))]); H.a.add(P, _quads(4, 21), ME, rnd=.5)
    # horse farm beside the canyon: stables, riding ring
    z = max(h1(94 + a, 618 + b) for a in (-5, 5) for b in (-5, 5)); house(H, g, (90, 612, h1(90, 612) + .4), math.radians(20), 7, 10, 3.2, 3.0, .30, .02); barn(103, 616, math.radians(10), 9, 18); K.fence(H.a, [(80 + 9 * math.cos(t), 628 + 9 * math.sin(t)) for t in np.linspace(0, 6.283, 25)], hz, 1.35, 2.4, WH, 3, .12, True)
    K.fence(H.a, [(74, 640), (108, 646), (124, 628), (126, 606)], hz, 1.2, 3.0, WD, 3, .1); K.fence(H.a, [(60, 744), (100, 738), (150, 742), (160, 730)], hz, 1.1, 3.2, WD, 3, .1); H.a.build("is_farms", mats(), MAIN)
    # wrapped bales: white, a few pink and green
    v, f = A.sphere(14, 8); r2 = np.clip(np.hypot(v[:, 0], v[:, 1]) * 3, 0, 1); bale = A.Acc(["rnd", "u"]).add(np.stack([np.sign(v[:, 0]) * np.abs(v[:, 0])**.5 * .66 * 1.0, np.sign(v[:, 1]) * np.abs(v[:, 1])**.7 * .66, np.sign(v[:, 2]) * np.abs(v[:, 2])**.38 * .6 + .55], 1), f, 0, rnd=.5)
    m, n = A.material("is_balewrap"); r = n("ObjectInfo").outputs["Random"]; c = n.ramp(r, [(0, (.72, .73, .72)), (.70, (.62, .20, .34)), (.80, (.22, .42, .26)), (.90, (.05, .05, .055))], "CONSTANT"); A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.28, Normal=n("Bump", Strength=.5, Distance=.04, Height=n.noise(n("TexCoord").outputs["Object"], 5, 5, .7).outputs[0]).outputs[0]))
    bs = bpy.data.collections.new("is_src_bale"); bs.use_fake_user = True; bale.build("is_bale", [m], bs); P = []
    for x0, y0, an, nx, ny in ((-150, 520, 1.2, 9, 5), (-140, 452, .3, 6, 2), (-96, 400, 1.9, 7, 3), (150, 592, .4, 8, 3), (186, 716, 1.2, 7, 3), (-196, 566, 1.3, 5, 3)):
        for i in range(nx):
            for j in range(ny): a, b = i * 7.5 + rng.normal(0, 1.2), j * 8.5 + rng.normal(0, 1); P.append((x0 + a * math.cos(an) - b * math.sin(an), y0 + a * math.sin(an) + b * math.cos(an)))
    P += [(-98 + 1.45 * (i % 12), 446 + 1.5 * (i // 12)) for i in range(36)]; P = np.array(P); k = (T.L.road(P[:, 0], P[:, 1]) > 2) & (np.abs(P[:, 0]) < P[:, 1] * TAN - 3) & (np.abs(T.cliff(P[:, 0], P[:, 1])) > 5) & (T._pool(P[:, 0], P[:, 1])[0] < -2) & (SL(P[:, 0], P[:, 1]) < .35); P = P[k]; A.scatter("is_bales", MAIN, bs, np.c_[P, hz(P[:, 0], P[:, 1]) - .06], rng.uniform(0, 6.28, len(P)), rng.uniform(.95, 1.1, len(P)))
    # herds all over the land: sheep in threes on the slopes, horses in bands
    S, Hh = [], []
    for _ in range(4000):
        x, y = rng.uniform(-240, 330), rng.uniform(150, 940)
        if len(S) >= 150 or not open_land(x, y): continue
        for _ in range(int(rng.integers(2, 6))): S.append((x + rng.normal(0, 3), y + rng.normal(0, 3)))
    for x, y, k in ((84, 628, 7), (30, 690, 10), (124, 690, 9), (-10, 560, 9), (128, 486, 8), (66, 300, 8), (-160, 400, 9), (190, 640, 9), (150, 590, 7), (232, 742, 8), (58, 752, 12), (-70, 250, 6)):
        for _ in range(k): Hh.append((x + rng.normal(0, 7), y + rng.normal(0, 6)))
    for nm, c, nv, P in (("is_sheep_hills", sheep, 3, S), ("is_horse_bands", horse, 4, Hh)): P = np.array(P); k = np.array([(open_land(a, b) or nm != "is_sheep_hills") and min(T.edge_in(a, b), T.edge_out(a, b)) > 2.5 for a, b in P]); P = P[k]; i = K.poisson(P[:, 0], P[:, 1], 1.8); P = P[i]; A.scatter(nm, MAIN, c, np.c_[P, hz(P[:, 0], P[:, 1]) - .02], rng.uniform(0, 6.28, len(P)), rng.uniform(.9, 1.1, len(P)), rng.integers(0, nv, len(P))); print("[is]", nm, len(P))
    folk([(80 + 6 * math.cos(t), 628 + 6 * math.sin(t)) for t in (0, 2, 4)] + [(-116, 446), (-124, 432), (92, 624), (98, 634)], 44, {"stand": 3, "wave": 1}, "farm")


def open_land(x, y, m=4.0):
    x, y = np.array([x], float), np.array([y], float); return bool((T.edge_in(x, y) > 6) & (T.edge_out(x, y) > 6) & (T.L.road(x, y) > m) & (T.L.river(x, y) > 9) & (T._rv(x, y) > 9) & (np.abs(T.cliff(x, y)) > 7) & (T.shore(x, y)[0] > 28) & (T._fj(x, y) > 14) & (T._pool(x, y)[0] < -3) & (T._lag(x, y) > 6) & (SL(x, y) < .55) & (hz(x, y) < 78) & (T._gl(x, y) > 100))


# ------------------------------------------------------------------ steam country: blue lagoon, plant, mud pots, greenhouses, crater
def steam_country(rng):
    lz = T.LZ(); w = lagoon_water(); x, y = np.meshgrid(np.arange(-20, 72, 1.5), np.arange(394, 466, 1.5), indexing="ij"); q = _quads(*x.shape, True); g = T._lag(x, y); q = q[(g.ravel()[q] < 3).any(1)]
    wedge._mesh("is_lagoonwater", np.stack([x, y, 0 * x + lz], -1).reshape(-1, 3), q, MAIN, w, attrs={"depth": np.clip(-g, -1, 30).astype(np.float32), "foam": 0 * x})
    a_ = np.linspace(0, 2 * math.pi, 361); cx_, cy_ = 26., 428.; rr_ = np.arange(1.0, 60, .25); gg = T._lag(cx_ + np.cos(a_)[:, None] * rr_, cy_ + np.sin(a_)[:, None] * rr_); r0 = np.array([rr_[np.argmax(q_ > 0)] for q_ in gg]); r0 = np.convolve(np.pad(r0[:-1], 3, "wrap"), np.ones(7) / 7, "valid"); r0 = np.r_[r0, r0[:1]]; ca, sa = np.cos(a_), np.sin(a_)          # shore line, seen from the middle
    of_ = np.array([-2.6, -1.5, -.8, -.3, .1, .5, 1.0, 1.7, 2.6]); wd_ = 1 + .55 * fbm(ca * 6, sa * 6, 4, 951) + .25 * fbm(ca * 26, sa * 26, 3, 952); R2 = r0[:, None] + of_ * wd_[:, None]; hh_ = np.array([-1.0, -.35, -.10, .05, .16, .20, .13, .02, -.35]); X2, Y2 = cx_ + ca[:, None] * R2, cy_ + sa[:, None] * R2; Z2 = np.where(of_ < .6, lz + hh_, np.maximum(lz + hh_, hz(X2, Y2) + np.array([0, 0, 0, 0, 0, .1, .08, .05, -.2]))) + .10 * fbm(X2 / 1.1, Y2 / 1.1, 4, 953); Z2[-1] = Z2[0]
    sm_, n = A.material("is_silica"); co = n("TexCoord").outputs["Object"]; q_ = n.noise(co, 1.4, 6, .7).outputs[0]; A.out(n, n("BsdfPrincipled", Base_Color=n.mix(n.rng(n.noise(co, .5, 6, .72).outputs[0], .48, .66), n.ramp(q_, [(.34, (.42, .47, .47)), (.55, (.70, .74, .73)), (.7, (.80, .82, .80))]), (.20, .19, .175)), Roughness=.45, Normal=n("Bump", Strength=.8, Distance=.10, Height=n.noise(co, 5.5, 6, .72).outputs[0]).outputs[0])); wedge._mesh("is_silicaedge", np.stack([X2, Y2, Z2], -1).reshape(-1, 3), _quads(361, 9, True), MAIN, sm_)
    K.mist("is_lagoonmist", MAIN, (cx_, cy_, lz + .02), 40, 29, 3.4, .11, 5, cut=.45)
    n = 1500; a, b = rng.uniform(-34, 88, n), rng.uniform(384, 474, n); d = T._lag(a, b); k = (d > .3) & (d < 22) & (rng.random(n) < np.exp(-d / 9)) & (T.L.road(a, b) > 2) & ~((np.abs((a - LAGOON_HOUSE[0]) * math.cos(LAGOON_HOUSE[2]) + (b - LAGOON_HOUSE[1]) * math.sin(LAGOON_HOUSE[2]) + 4) < 23) & (np.abs(-(a - LAGOON_HOUSE[0]) * math.sin(LAGOON_HOUSE[2]) + (b - LAGOON_HOUSE[1]) * math.cos(LAGOON_HOUSE[2]) - 3) < 11)); s = np.clip(rng.lognormal(-.35, .55, n), .3, 2.6); A.scatter("is_lagoon_lava", MAIN, c_rock, np.c_[a, b, hz(a, b) - s * .22][k], rng.uniform(0, 6.28, k.sum()), s[k], rng.integers(0, NR, k.sum()))
    H = LF.House(); B = H.box; o = (*LAGOON_HOUSE[:2], lz); an = LAGOON_HOUSE[2]                       # bath house: dark boxes with tall glass, decks, bridge
    for a0, a1, b0, b1, h in ((-12, 0, 0, 9, 4.4), (0, 15, 2, 12, 5.6), (-22, -12, 3, 9, 3.6)):
        B(o, an, a0, a1, b0, b1, -3, h, DK); B(o, an, a0 - .3, a1 + .3, b0 - .3, b1 + .3, h, h + .25, WD, .1)
        for x_ in np.arange(a0 + .4, a1 - 1.5, 2.0): B(o, an, x_, x_ + 1.6, b0 - .06, b0 + .02, .6, h - .5, GL, rng.random())
    B(o, an, -24, 16, -5, 0, -1.2, .30, WD, .7); B(o, an, -3, -1, -16, -5, -.4, .32, WD, .7); lagoon_decks(H, lz)
    for x_ in (-3, -1):
        for y_ in np.arange(-16, -4, 1.8): B(o, an, x_ - .05, x_ + .05, y_ - .05, y_ + .05, -1.4, 1.3, WD, .6)
        B(o, an, x_ - .04, x_ + .04, -16, -5, 1.2, 1.3, WD, .6)
    # the plant: turbine halls, cooling towers, pylons, silver pipes from the bore holes
    zz = h1(84, 470); o = (84, 470, zz); an = math.radians(15)
    for x_ in (-16, -4, 8): H.gable(tuple(H.tf(np.array([[x_, -9, 0]]), o, an)[0]), an, 11, 20, 7.0, 1.8, .84, .95, mw=W, mr=R_); B(o, an, x_ - 5.6, x_ + 5.6, -9.2, 11.2, -5, .5, ST); B(o, an, x_ - 2, x_ + 2, -9.1, -8.95, .5, 4.6, CO, .15); [H.window(o, an, x_ + d_, -9, 5.2, 1.6, 1.0, 0, rng.random()) for d_ in (-3.5, 3.5)]
    TW = []
    for i in range(4):
        p = H.tf(np.array([[-14 + i * 7.2, 17, 0]]), o, an)[0]; z = h1(p[0], p[1]); B((p[0], p[1], z), an, -3, 3, -3.4, 3.4, -3, 6.0, W, .84); t = np.linspace(0, 6.283, 21); P = np.stack([np.stack([p[0] + np.cos(t) * r, p[1] + np.sin(t) * r, 0 * t + z + h], 1) for r, h in ((2.7, 5.9), (2.2, 7.2), (2.5, 8.6), (2.3, 8.6), (2.0, 7.2))]); H.a.add(P, _quads(5, 21), WH); TW.append((p[0], p[1], z + 8.2))
        for q in range(5): B((p[0], p[1], z), an, -3.1, 3.1, -3.45, -3.38, .5 + q, .8 + q, DK)
    def pipe(pts, r=.42):
        p = K.resample(np.array(pts, float), 5.0); z = hz(p[:, 0], p[:, 1]) + 1.1; z = np.convolve(np.pad(z, 2, "edge"), np.ones(5) / 5, "valid"); v, f, *_ = A.tube(np.c_[p, z], r, 10); H.a.add(v, f, ME, rnd=.5)
        for a, b in zip(p, z): B((a[0], a[1], b), 0, -.12, .12, -.5, .5, -2.2, -r + .05, DK)
    WELL = [(120, 480), (134, 448), (52, 486), (30, 480), (112, 500), (70, 392), (-24, 452)]
    pipe([(118, 480), (106, 484), (106, 476), (98, 478)]); pipe([(132, 450), (118, 456), (116, 470), (100, 474)]); pipe([(52, 484), (60, 480), (60, 472), (68, 470)]); pipe([(32, 478), (46, 474), (48, 466), (66, 466)]); pipe([(112, 498), (104, 492), (100, 484)]); pipe([(74, 460), (70, 452), (58, 448)], .3)
    for a, b in WELL: v, f = A.sphere(14, 10); H.a.add(v * [2.3, 2.3, 2.2] + [a, b, h1(a, b) + .2], f, ME, rnd=.5); B((a, b, h1(a, b)), 0, -.3, .3, 1.8, 3.4, 0, 3.2, ME)
    # mud pots: boardwalk between grey pools, sulphur vents
    MP = [(108, 401, 3.0), (115, 396, 2.2), (120, 402, 1.7), (106, 393, 1.8), (117, 406, 1.4), (102, 398, 1.2)]; mud = WT.pool("is_mud", (.085, .085, .085), (.16, .16, .155), .3, .9); ac = A.Acc(["depth", "foam"])
    for a, b, r in MP: t = np.linspace(0, 6.283, 25)[:-1]; rr = r * (1 + .14 * np.sin(t * 3 + a)); z = min(hz(a + np.cos(t) * r, b + np.sin(t) * r)); ac.add(np.r_[np.stack([a + np.cos(t) * rr, b + np.sin(t) * rr, 0 * t + z + .16], 1), [[a, b, z + .16]]], [[i, (i + 1) % 24, 24] for i in range(24)], 0, depth=.4, foam=.02)
    ac.build("is_mudpots", [mud], MAIN)
    p = K.resample(chaikin(np.array([(100, 388), (104, 397), (112, 399), (111, 391), (120, 391), (124, 398)], float), 2), 1.0)
    for i in range(len(p) - 1): d = p[i + 1] - p[i]; B((*p[i], h1(*p[i]) + .35), math.atan2(d[1], d[0]), 0, 1.06, -.7, .7, -.10, 0, WD, .7 + .1 * (i % 2))
    # greenhouses: glass, white bars, benches of plants, warm light
    gl, n = A.material("is_greenglass"); fr = n("LayerWeight", Blend=.3).outputs["Fresnel"]; A.out(n, n("MixShader", i0=n.m("ADD", .12, n.m("MULTIPLY", fr, .75), clamp=True), i1=n("BsdfTransparent", Color=(.84, .90, .88, 1)), i2=n("BsdfGlossy", Color=(.95, .97, 1, 1), Roughness=.04)))
    lm = A.glow_material("is_growlamp", CC, [(1, .62, .20), (1, .50, .28)], 26.0, 1.2); pl, n = A.material("is_greencrop"); c = n.ramp(n.noise(n("TexCoord").outputs["Object"], 1.6, 6, .75), [(.35, (.02, .06, .012)), (.52, (.06, .16, .03)), (.62, (.10, .22, .04)), (.72, (.42, .06, .03))]); q_ = n("BsdfPrincipled", Base_Color=c, Roughness=.7); n.put(q_, "Emission Color", n.mix(1.0, c, (1, .62, .25), "MULTIPLY")); n.put(q_, "Emission Strength", n.m("MULTIPLY", A.night_value(n, CC), 3.0)); A.out(n, q_)
    G = A.Acc(["rnd"]); o0 = (56, 338, 0); a0 = math.radians(20)
    for r in range(2):
        for k in range(5):
            c0 = H.tf(np.array([[-21 + k * 9.4, -17 + r * 18, 0]]), o0, a0)[0]; z = max(h1(*H.tf(np.array([[-21 + k * 9.4 + i, -17 + r * 18 + j, 0]]), o0, a0)[0][:2]) for i in (0, 8) for j in (0, 16)); o = (c0[0], c0[1], z)
            for b_ in range(2):
                x0 = b_ * 4.3; V = np.array([(x0, 0, .5), (x0 + 4.3, 0, .5), (x0 + 4.3, 0, 2.9), (x0 + 2.15, 0, 4.2), (x0, 0, 2.9)]); V = np.r_[V, V + [0, 16, 0]]; G.add(H.tf(V, o, a0), [[0, 4, 9, 5], [4, 3, 8, 9], [3, 2, 7, 8], [2, 1, 6, 7]], 0, smooth=False); G.f.append((np.array([[0, 1, 2, 4], [6, 5, 9, 7]]) + G.n - 10, 0, False)); G.f.append((np.array([[2, 3, 4], [9, 8, 7]]) + G.n - 10, 0, False))
                B(o, a0, x0, x0 + 4.3, 0, 16, -3, .5, WH)
                for yy in np.arange(0, 16.1, 1.6):
                    for (p0, p1) in (((x0, .5), (x0, 2.9)), ((x0, 2.9), (x0 + 2.15, 4.2)), ((x0 + 2.15, 4.2), (x0 + 4.3, 2.9)), ((x0 + 4.3, 2.9), (x0 + 4.3, .5))): v, f, *_ = A.tube(H.tf(np.array([(p0[0], yy, p0[1]), (p1[0], yy, p1[1])]), o, a0), .04, 4); H.a.add(v, f, WH)
                for (xx, zz_) in ((x0, 2.9), (x0 + 2.15, 4.2), (x0 + 4.3, 2.9)): v, f, *_ = A.tube(H.tf(np.array([(xx, 0, zz_), (xx, 16, zz_)]), o, a0), .05, 4); H.a.add(v, f, WH)
                for xx in (x0 + .5, x0 + 1.75, x0 + 3.0): v, f = A.box((0, 0, 0), (.8, 15, 1)); v = v + [xx + .4, 8, .5 + rng.uniform(.6, .9)]; G.add(H.tf(v, o, a0), f, 1, smooth=False)
                for yy in np.arange(1, 15.5, 2.4): v, f = A.box((x0 + 2.15, yy, 3.0), (2.6, .30, .08)); G.add(H.tf(v, o, a0), f, 2, smooth=False, rnd=rng.random())
    G.build("is_greenhouses", [gl, pl, lm], MAIN); house(H, np.random.default_rng(5), (88, 350, h1(88, 350) + .3), math.radians(110), 7, 10, 3.2, 2.8, .14, .3)
    # crater lake
    cx, cy, cz = T.CRATER; t = np.linspace(0, 6.283, 49); r = np.linspace(0, 22, 8); tt, rr = np.meshgrid(t, r, indexing="ij"); wedge._mesh("is_craterlake", np.stack([cx + np.cos(tt) * rr, cy + np.sin(tt) * rr, 0 * tt + cz - 7.6], -1).reshape(-1, 3), _quads(49, 8), MAIN, WT.pool("is_craterwater", (.010, .12, .16), (.035, .29, .30), 2.2, .35), attrs={"depth": np.clip(6 - rr * .28, .1, 6), "foam": 0 * tt})
    H.a.build("is_geothermal", mats(), MAIN); P = [(a, b, z) for a, b, z in TW]; K.steam("is_plumes", MAIN, P, 9, 30, 1, .75, lean=.45, cross=3); K.steam("is_wellsteam", MAIN, [(a, b, h1(a, b) + 2) for a, b in WELL], 5, 17, 2, .6, lean=.5); q = [(a + rng.normal(0, 1.5), b + rng.normal(0, 1.5), h1(a, b)) for a, b, r in MP for _ in range(3)] + [(rng.uniform(98, 126), rng.uniform(388, 410), 0) for _ in range(8)]; [K.plume(f"is_plume_{i}", MAIN, (a, b, (z if z else h1(a, b))), H_, w0, w1, .12 if i == 6 else .5, d_, 3 + i) for i, (a, b, z, H_, w0, w1, d_) in enumerate(((*TW[0][:2], TW[0][2] - 1, 84, 2.6, 17, 1.0), (*TW[2][:2], TW[2][2] - 1, 102, 2.8, 20, 1.0), (120, 480, 0, 62, 1.0, 11, .8), (30, 480, 0, 54, 1.0, 10, .8), (-24, 452, 0, 48, .9, 9, .8), (112, 400, 0, 46, 5.0, 12, .55), (98, 306, 0, 40, 1.6, 9, .7), (-48, 322, 0, 44, 1.6, 9, .7), (150, 506, 0, 36, 1.4, 8, .7)))]; K.steam("is_ventsteam", MAIN, [(a, b, h1(a, b)) for a, b, _ in q], 3.2, 8.5, 3, .55, lean=.4)
    n = 60; a, b = rng.uniform(-10, 62, 400), rng.uniform(402, 456, 400); k = np.flatnonzero(T._lag(a, b) < -1.5)[:n]; K.steam("is_lagoonmist", MAIN, np.c_[a[k], b[k], np.full(len(k), lz - .1)], 8, 3.4, 4, .32, speed=.05, lean=.5)
    # bathers, visitors
    k = np.flatnonzero(T._lag(a, b) < -2)[60:130]; P = [(a[i], b[i], lz - 1.12) for i in k]; pp.crowd(P, None, "is", 51, "stand", 2, MAIN, name="is_ppl_bathers")
    for nm, p, hd, s_ in (("plaza", (60, 440), 0, 52), ("queue", (78, 438), 90, 53), ("audience", (106, 388), 0, 54), ("street", (52, 222), 0, 55), ("plaza", (62, 208), 20, 56)): pp.group(nm, (*p, h1(*p) + (.32 if s_ == 52 else .03)), hd, kind="is", lod=2, coll=MAIN, seed=s_, fit=None if s_ == 52 else (lambda x, y: h1(x, y) + .02))
    x = np.array([88 + 4.6 * i for i in range(7)] + [66 + 3.2 * i for i in range(5)]); y = np.array([432 - .6 * i for i in range(7)] + [196 + 3.4 * i for i in range(5)]); A.scatter("is_bath_cars", MAIN, _veh(), np.c_[x, y, hz(x, y) + .04], np.r_[np.full(7, .1), np.full(5, 1.0)], np.ones(12), rng.integers(0, 6, 12))


# ------------------------------------------------------------------ a small eruption in front of the glacier: cone, fountain, lava river, people who came to look
def moss_mat():
    """woolly fringe moss: yellow-green on top, brown between the cushions, grey dry patches, fine wool as bump"""
    m, n = A.material("is_mosscushion"); co = n("TexCoord").outputs["Object"]; r, t = n.attr("rnd").outputs[2], n.attr("age").outputs[2]; f = n.noise(co, 3.2, 6, .72).outputs[0]; w = n.noise(co, 34.0, 3, .7).outputs[0]; oi = n("ObjectInfo").outputs["Random"]
    c = n.ramp(n.m("ADD", n.m("ADD", n.m("MULTIPLY", r, .62), n.m("MULTIPLY", f, .30)), n.m("MULTIPLY", oi, .12)), [(.22, (.088, .066, .032)), (.34, (.070, .082, .016)), (.46, (.108, .128, .018)), (.58, (.150, .162, .022)), (.70, (.190, .188, .032)), (.84, (.135, .132, .092))]); c = n.mix(1.0, c, n.ramp(w, [(.34, (.45, .45, .42)), (.52, (1, 1, 1)), (.68, (1.45, 1.4, 1.3))]), "MULTIPLY"); c = n.mix(n.rng(t, .55, .05), c, (.036, .032, .014))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.98, Normal=n("Bump", Strength=.9, Distance=.05, Height=n.m("ADD", n.m("MULTIPLY", w, .5), f)).outputs[0]); n.put(p, "Sheen Weight", .12); n.put(p, "Sheen Tint", (.60, .68, .25, 1)); A.out(n, p); return m


def lagoon_water():
    """milky blue: white at the silica shore, turquoise, deep powder blue in the middle, drifting clouds of silt, breeze on the skin"""
    m, n = A.material("is_bluelagoon"); co = n("TexCoord").outputs["Object"]; d = n.attr("depth").outputs[2]; tm = n.m("DIVIDE", LF.frame_value(n), 30.0); mv = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", tm, .12), Y=n.m("MULTIPLY", tm, .05), Z=n.m("MULTIPLY", tm, .04)).outputs[0]).outputs[0]
    sw = n.noise(n.mix(.35, mv, n.noise(mv, .07, 4, .6).outputs[1]), .085, 6, .62, .9).outputs[0]; k = n.m("ADD", d, n.m("MULTIPLY", n.m("SUBTRACT", sw, .5), 17.0)); c = n.ramp(n.rng(k, -1, 21), [(0, (.62, .74, .72)), (.12, (.40, .66, .68)), (.34, (.17, .50, .57)), (.65, (.075, .355, .46)), (1, (.045, .26, .38))])
    rp = n.m("ADD", n.m("MULTIPLY", n.noise(n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", tm, .5), Y=n.m("MULTIPLY", tm, .3), Z=n.m("MULTIPLY", tm, .25)).outputs[0]).outputs[0], 1.1, 5, .6).outputs[0], .7), n.m("MULTIPLY", n.noise(mv, 4.6, 3, .6).outputs[0], .3)); gu = n.rng(n.noise(mv, .045, 4, .6).outputs[0], .42, .60)
    p = n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(gu, .04, .16), IOR=1.33, Normal=n("Bump", Strength=n.mixf(gu, .25, .75), Distance=.07, Height=rp).outputs[0]); n.put(p, "Subsurface Weight", .35); n.put(p, "Subsurface Radius", (.25, .9, 1.1)); A.out(n, p); return m


def lagoon_decks(H, lz):
    """what joins the bath house to the water: a long jetty, a stepped deck on the shore, a foot bridge, a bar hut and a mask hut standing in the lagoon, benches, towels, railings, lamps"""
    B = H.box; g = np.random.default_rng(66)
    def deck(p, q, w, z=.42, rail=True, lamps=3.6):
        p, q = np.array(p, float), np.array(q, float); L_ = float(np.hypot(*(q - p))); an = math.atan2(q[1] - p[1], q[0] - p[0]) - math.pi / 2; o = (p[0], p[1], lz)
        for y in np.arange(0, L_, .34): B(o, an, -w / 2, w / 2, y, y + .31, z - .08, z, WD, .55 + .4 * g.random())
        for y in np.arange(.4, L_, 2.4): [B(o, an, sd * (w / 2 - .12) - .09, sd * (w / 2 - .12) + .09, y - .09, y + .09, -2.2, z + (1.02 if rail else .06), WD, .2) for sd in (-1, 1)]
        if rail: [B(o, an, sd * (w / 2 - .12) - .04, sd * (w / 2 - .12) + .04, .3, L_, z + h, z + h + .06, WD, .3) for sd in (-1, 1) for h in (.55, .98)]
        for y in np.arange(1.2, L_, lamps): B(o, an, w / 2 - .20, w / 2 - .06, y - .07, y + .07, z + (1.04 if rail else .06), z + (1.24 if rail else .30), LP, g.random())
        return o, an, L_
    S = LAGOON_HOUSE; c, s = math.cos(S[2]), math.sin(S[2]); w = lambda a, b: (S[0] + a * c - b * s, S[1] + a * s + b * c)          # frame of the bath house
    deck(w(-2, -4.6), w(-2, -26), 2.6); o, an, L_ = deck(w(-7.6, -26), w(3.6, -26), 3.4, rail=False); deck(w(9, -4.8), w(13, -17), 2.0)
    for sd, (a, b), h, wl, rf in ((1, (-12.5, -20.5), 2.7, .29, .19), (-1, (9.5, -23), 2.5, .04, .06)):                              # bar and silica-mask hut in the water
        x, y = w(a, b); H.gable((x, y, lz + .3), S[2] + .25 * sd, 4.2, 5.4, h, 1.2, wl, rf, mw=WD if sd > 0 else W, mr=R_); B((x, y, lz), S[2] + .25 * sd, -2.9, 2.9, -1.6, 6.2, -2, .34, WD, .7); B((x, y, lz), S[2] + .25 * sd, -1.7, 1.7, -.75, -.05, .3, 1.42, WD, .3); B((x, y, lz), S[2] + .25 * sd, -1.9, 1.9, -.9, .1, 1.42, 1.5, WH); B((x, y, lz), S[2] + .25 * sd, -1.5, 1.5, -.06, .02, 1.55, 2.5, GL, .8); [B((x, y, lz), S[2] + .25 * sd, u - .12, u + .12, -.5, -.3, 1.5, 1.78, CO, g.random()) for u in np.arange(-1.4, 1.5, .4)]; B((x, y, lz), S[2] + .25 * sd, -.1, .1, -.95, -.85, 2.5, 2.7, LP, .3)
    for i in range(7): x, y = w(-21 + 4.6 * i, -3.4); B((x, y, lz + .3), S[2], -.35, .35, -.95, .95, .28, .36, WD, .8); B((x, y, lz + .3), S[2], -.35, .35, .85, .95, .3, .95, WD, .8); B((x, y, lz + .3), S[2], -.33, .33, -.6, .4, .36, .40, CO, g.random())          # loungers
    pp.crowd([(*w(-2 + u, v), lz + .42) for u, v in ((.4, -8), (-.5, -13), (.3, -19), (-3.6, -25.6), (-1, -26.4), (1.8, -25.8), (-6.4, -26.2))], [(c * q, s * q + .2) for q in (1, -1, .5, -1, .2, 1, -.6)], "is", 161, {"stand": 2, "photo": 1, "wave": 1}, 1, MAIN, name="is_ppl_jetty")


LAGOON_HOUSE = (58.7, 443.2, math.radians(-62))
def eruption(rng):
    vx, vy = T.VENT; zv = float(T.height(np.array([vx]), np.array([vy]))[0]); m, n = A.material("is_lavariver"); uv = n("SeparateXYZ", Vector=n("UVMap").outputs[0]); t = n.m("DIVIDE", LF.frame_value(n), 30.0); u = n.m("SUBTRACT", uv.outputs[0], n.m("MULTIPLY", t, .9)); ac = n.m("ABSOLUTE", uv.outputs[1])
    q = n("CombineXYZ", X=n.m("MULTIPLY", u, .55), Y=uv.outputs[1]).outputs[0]; q = n.mix(.22, q, n.noise(q, 1.3, 5).outputs[1]); e = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=q, Scale=.9).outputs[0]; big = n.noise(q, .55, 5, .65).outputs[0]
    cr = n.m("MULTIPLY", n.rng(e, .015, .11), n.rng(n.m("ADD", big, n.m("MULTIPLY", ac, .16)), .40, .62)); he = n.m("SUBTRACT", 1.0, n.m("MULTIPLY", cr, .93)); c = n.ramp(he, [(.05, (.004, .001, .001)), (.25, (.16, .008, .001)), (.55, (.80, .055, .003)), (.8, (1, .15, .010)), (1, (1, .34, .035))])
    p = n("BsdfPrincipled", Base_Color=(.018, .017, .018), Roughness=.5, Normal=n("Bump", Strength=.8, Distance=.25, Height=cr).outputs[0]); n.put(p, "Emission Color", c); n.put(p, "Emission Strength", 3.4); A.out(n, p); g = np.random.default_rng(8)
    def river(nm, pts, w, end=.35):
        p_ = K.resample(chaikin(np.array(pts, float), 3), 1.2); d = A.nrm(np.gradient(p_, axis=0)); nn = np.c_[-d[:, 1], d[:, 0]]; s_ = np.linspace(0, 1, len(p_)); W_ = w * (1 - (1 - end) * s_) * (1 + .30 * fbm(p_[:, 0] / 6, p_[:, 1] / 6, 3, 41)) * sm(0, .04, s_) * sm(1.0, .93, s_); a_ = np.linspace(-1, 1, 9); X = p_[:, None] + nn[:, None] * (a_[None, :, None] * W_[:, None, None]); z = T.height(p_[:, 0], p_[:, 1]); z = np.convolve(np.pad(z, 3, "edge"), np.ones(7) / 7, "valid"); z = z + .5
        wedge._mesh(nm, np.dstack([X, z[:, None] + .16 * (1 - a_[None]**2)]).reshape(-1, 3), _quads(len(p_), 9, True), MAIN, m, uv=np.stack([np.repeat(np.r_[0, np.cumsum(np.hypot(*np.diff(p_, axis=0).T))][:, None], 9, 1), np.repeat(a_[None] * w, len(p_), 0)], -1).reshape(-1, 2))
    for i, (P, w) in enumerate(T.CHAN): river(f"is_lavariver_{i}", P, w * .92)
    x, y = g.uniform(50, 232, 900), g.uniform(815, 910, 900); f = T.fresh(x, y); k = np.flatnonzero((f > .75) & (np.min([r_(x, y) for r_, w in T._chan], 0) > 5) & (np.hypot(x - vx, y - vy) > 30))[:16]          # toes that broke out at the front
    for i in k: a = g.uniform(0, 6.28); L_ = g.uniform(5, 12); river(f"is_lavatoe_{i}", [(x[i], y[i]), (x[i] + .5 * L_ * math.cos(a), y[i] + .5 * L_ * math.sin(a)), (x[i] + L_ * math.cos(a + .5), y[i] + L_ * math.sin(a + .5))], g.uniform(.5, 1.1))
    t_ = np.linspace(0, 6.283, 33); rr = np.linspace(0, 5.2, 7); tt, r2 = np.meshgrid(t_, rr, indexing="ij"); wedge._mesh("is_lavalake", np.stack([vx + np.cos(tt) * r2, vy + np.sin(tt) * r2, 0 * tt + zv + 1.3], -1).reshape(-1, 3), _quads(33, 7), MAIN, m, uv=np.stack([tt * 5, r2], -1).reshape(-1, 2))
    # the fountain: 5000 clots on ballistic arcs, each on its own loop
    k = 26000; me = bpy.data.meshes.new("is_lavafountain"); me.vertices.add(k); me.vertices.foreach_set("co", np.c_[g.normal(0, .9, k), g.normal(0, .9, k), np.zeros(k)].astype(np.float32).ravel()); vz = 26 * g.beta(3.2, 1.7, k); sp = np.abs(g.normal(0, 2.0, k)) * (.35 + .65 * vz / 26) + .1; a = g.uniform(0, 6.283, k); Tl = 2 * vz / 9.81 + .6
    for nm, v in (("ph", g.random(k)), ("sz", np.clip(g.lognormal(-2.75, .62, k), .025, .30)), ("tl", Tl)): me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    me.attributes.new("vel", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.c_[np.cos(a) * sp, np.sin(a) * sp, vz].astype(np.float32).ravel()); fm, n = A.material("is_lavaclot"); ag = n.attr("age").outputs[2]; A.out(n, n("Emission", Color=n.ramp(ag, [(0, (1, .25, .018)), (.35, (1, .115, .005)), (.7, (.72, .030, .001)), (1, (.05, .003, .0))]), Strength=n.rng(ag, 0, 1, 4.0, .8))); me.materials.append(fm)
    ob = bpy.data.objects.new("is_lavafountain", me); MAIN.objects.link(ob); ob.location = (vx, vy, zv + 1.4); G = bpy.data.node_groups.new("is_lavafountain_gn", "GeometryNodeTree"); G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); n = A.N(G); gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    def at(nm, ty="FLOAT"): nd = n("GeometryNodeInputNamedAttribute", {"data_type": ty}, Name=nm); return next(o for o in nd.outputs if o.enabled and o.name == "Attribute")
    ca = n.m("FRACT", n.m("ADD", n.m("DIVIDE", n.m("DIVIDE", n("GeometryNodeInputSceneTime").outputs["Frame"], 30.0), at("tl")), at("ph"))); t = n.m("MULTIPLY", ca, at("tl")); v = n("SeparateXYZ", Vector=at("vel", "FLOAT_VECTOR")); of = n("CombineXYZ", X=n.m("ADD", n.m("MULTIPLY", v.outputs[0], t), n.m("MULTIPLY", n.m("MULTIPLY", t, t), .16)), Y=n.m("MULTIPLY", v.outputs[1], t), Z=n.m("SUBTRACT", n.m("MULTIPLY", v.outputs[2], t), n.m("MULTIPLY", n.m("MULTIPLY", t, t), 4.905)))
    s1 = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Offset=of.outputs[0]); sa = n("GeometryNodeStoreNamedAttribute", {"data_type": "FLOAT", "domain": "POINT"}, Geometry=s1.outputs[0], Name="age", Value=ca); mp = n("GeometryNodeMeshToPoints", Mesh=sa.outputs[0], Radius=n.m("MULTIPLY", at("sz"), n.rng(ca, 0, 1, 1.0, .6))); G.links.new(n("GeometryNodeSetMaterial", Geometry=mp.outputs[0], Material=fm).outputs[0], go.inputs[0]); ob.modifiers.new("fountain", "NODES").node_group = G
    K.plume("is_eruptionplume", MAIN, (vx, vy, zv + 13), 125, 3.2, 31, .60, 1.05, 1, (.27, .245, .235), 5.0, glow=.16)
    q = np.array(T.CHAN[0][0], float); q = K.resample(q, 11.0); K.steam("is_lavahaze", MAIN, [(a, b, h1(a, b)) for a, b in q[3::3]], 9, 7, 62, .13, col=(.80, .80, .82), speed=.08, lean=.9); a, b = T.PONDS["bog_d"][0]; K.steam("is_pondsteam", MAIN, [(a + dx, b + dy, h1(a, b)) for dx, dy in ((-6, 2), (0, -2), (7, 1), (3, 5))], 9, 22, 63, .5, lean=.5)
    for i, (nm, px, py, hd) in enumerate((("audience", 74, 846, 28), ("audience", 92, 838, 8), ("plaza", 62, 858, 45), ("audience", 122, 842, -10), ("street", 84, 832, 0))):          # the crowd on the moss in front of it
        if T.fresh(np.array([float(px)]), np.array([float(py)]))[0] < .3: pp.group(nm, (px, py, h1(px, py) + .03), hd, kind="is", lod=2, coll=MAIN, seed=640 + i, fit=lambda x, y: h1(x, y) + .02)
    H = LF.House(); [H.box((a, b, h1(a, b)), .3, -.05, .05, -.05, .05, -.5, 1.3, CO, .75) for a, b in [(60 + 5 * i, 852 - 1.1 * i + 2 * math.sin(i)) for i in range(14)]]; H.a.build("is_eruptionposts", mats(), MAIN); print("[is] eruption at", round(vx), round(vy), round(zv, 1), "toes", len([o for o in MAIN.objects if o.name.startswith("is_lavatoe")]))


HAMLETS = [("ring", (236, 722), 0, 3), ("ring", (212, 640), 0, 4), ("ring", (180, 548), 0, 2), ("church", (150, 774), 0, 4), ("river", (-60, 800), 0, 2), ("low", (-190, 580), 0, 3), ("low", (-126, 416), 0, 3), ("low", (-54, 276), 0, 2), ("ring", (128, 410), 0, 2), ("farm", (136, 580), 0, 2), ("ring", (70, 214), 0, 2), ("church", (20, 794), 0, 2), ("rift", (-40, 545), 0, 2)]
def stead_spots():
    """farms stand in small groups along road and river, all with the front to the road, each with a home field behind. (x, y, yaw, field 0/1, metres to the road)"""
    out = []; no = [(38, 812, 26), (104, 806, 28), (196, 762, 40), (56, 338, 34), (84, 470, 32), (-113, 778, 14), (-28, 800, 26), (94, 618, 26), (-120, 432, 26), (112, 398, 22), (-178, 648, 24), (27, 214, 46), (-20, 640, 16), (-232, 697, 20), (-109, 496, 18), (96, 878, 50), (262, 706, 15), (268, 736, 18), (221, 673, 20), (240, 664, 26), (262, 653, 20)]          # the last three: the film camera passes here at scene 586-591
    LN = {R["n"]: (np.asarray(T.L.line(R, 3.0))[:, :2], R["w"]) for R in T.ROADS}; LN["river"] = (K.resample(np.asarray(T.river_line(), float), 3.0)[:, :2], 11.0)
    def free(a, b, x, y, an, lv):                                                            # is the point (a, b) of the farm usable?
        c, s_ = np.cos(an)[:, None], np.sin(an)[:, None]; X, Y = x[:, None] + a * c - b * s_, y[:, None] + a * s_ + b * c; h = hz(X, Y)
        ok = ((T.L.stream(X, Y) > .5).sum(1) < 2) & (T.L.road(X, Y).min(1) > 2.5) & (T.edge_out(X, Y).min(1) > 3) & (T.edge_in(X, Y).min(1) > 3) & (T.L.river(X, Y).min(1) > 7) & (T._rv(X, Y).min(1) > 9) & (T._pool(X, Y)[0].max(1) < -1) & (np.abs(T.cliff(X, Y)).min(1) > 6) & (T.shore(X, Y)[0].min(1) > 28) & (T.fresh(X, Y).max(1) < .3) & (T._lag(X, Y).min(1) > 9) & (T._gl(X, Y).min(1) > 100) & (h.max(1) - h.min(1) < lv)
        for a_, b_, r_ in no: ok &= np.hypot(X - a_, Y - b_).min(1) > r_ - 6
        return ok, h.max(1) - h.min(1)
    ya, yb = (q.ravel() for q in np.meshgrid(np.linspace(-12, 11, 6), np.linspace(-8, 11, 5))); fa, fb = (q.ravel() for q in np.meshgrid(np.linspace(-18, 18, 6), np.linspace(16, 44, 6)))
    for nm, (cx, cy), side, cnt in HAMLETS:
        q, hw = LN[nm]; sl = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; s0 = sl[np.argmin(np.hypot(q[:, 0] - cx, q[:, 1] - cy))]; t = A.nrm(np.gradient(q, axis=0)); t = np.stack([np.convolve(np.pad(t[:, k], 8, "edge"), np.ones(17) / 17, "valid") for k in (0, 1)], 1); t = A.nrm(t); C = []
        for sd in ((side,) if side else (-1, 1)):
            for of in (14.5, 18.0, 23.0, 30.0):
                n_ = sd * np.stack([t[:, 1], -t[:, 0]], 1); P = q + n_ * (hw + of); an = np.arctan2(-n_[:, 0], n_[:, 1]); ok, dh = free(ya, yb, P[:, 0], P[:, 1], an, 8.5); fk, fd_ = free(fa, fb, P[:, 0], P[:, 1], an, 15.0)
                for k in np.flatnonzero(ok & (np.abs(sl - s0) < 120)): C.append((abs(sl[k] - s0) * .35 + dh[k] * 5 + (0 if fk[k] else 26) + of * .6, float(P[k, 0]), float(P[k, 1]), float(an[k]), int(fk[k]), hw + of, sd))
        C.sort(); got = []
        for c in C:
            if len(got) >= cnt: break
            if all(math.hypot(c[1] - g_[0], c[2] - g_[1]) > 36 for g_ in out): got.append((*c[1:6], c[6])); out.append(c[1:6])
    return out


def _yard(x, y, st):
    """x, y in the frame of a farm: a along the road, b away from it"""
    c, s_ = math.cos(st[2]), math.sin(st[2]); dx, dy = x - st[0], y - st[1]; return dx * c + dy * s_, -dx * s_ + dy * c


def tracks(x, y):
    """metres to the nearest farm track: road to yard, round the yard, through the gate along the field"""
    d = np.full(np.broadcast(x, y).shape, 99.0)
    for st in _c.get("steads", []):
        a, b = _yard(x, y, st); a = a + .7 * np.sin(b / 6); d = np.minimum(d, np.hypot(np.abs(a) - .75 * (b > 13), np.maximum(np.maximum(-st[4] - b, b - (42 if st[3] else 12)), 0)) + .9 * (b > 13)); d = np.minimum(d, np.hypot(a / 1.7, b - 1) - 3.0)
    return d


def steads(rng, sheep):
    """farms along road and river: house and barn face the road, yard and track, shelter belt and stone wall on the weather side, fenced home field with bales behind"""
    H = LF.House(); g = np.random.default_rng(77); S, V, BL, ST_, TR = [], [], [], [], []; spots = _c.get("steads", [])
    for i, st in enumerate(spots):
        x, y, an, fld, off = st; c, s_ = math.cos(an), math.sin(an); w = lambda a, b: (x + a * c - b * s_, y + a * s_ + b * c); top = lambda p, r: max(h1(p[0] + a, p[1] + b) for a in (-r, 0, r) for b in (-r, 0, r)); rf = [.06, .19, .06, .44, .31, .06, .81, .19][i % 8]; wl = [.04, .20, .04, .54, .04, .37, .04, .13][(i * 3) % 8]
        p = w(-7, -4); house(H, g, (*p, top(p, 4)), an, g.uniform(6.5, 8), g.uniform(8.5, 10.5), [3.1, 5.2, 3.3][i % 3], 2.8, wl, rf, yard=i % 2 == 0); p = w(7, -3); z = top(p, 5); B = lambda *a, **k: H.box((*p, z), an, *a, **k); L_ = g.uniform(11, 15); B(-4.2, 4.2, -.1, L_ + .1, -5, .4, ST); H.gable((*p, z + .3), an, 8, L_, 3.6, 2.6, .04 if i % 2 else wl, [.06, .56, .19][i % 3], mw=W, mr=R_); B(-1.6, 1.6, -.1, 0, .3, 3.2, CO, .02); B(-1.5, -.05, -.14, -.08, .45, 3.0, WH); B(.05, 1.5, -.14, -.08, .45, 3.0, WH)
        for yy in np.arange(2, L_ - 1, 2.6): [H.window((*p, z), an, sd * 4, yy, 2.4, 1.0, .7, sd, g.random()) for sd in (-1, 1)]
        p = w(-3, 10); H.gable((*p, top(p, 2)), an, 4, 5, 2.4, 1.3, .04, rf, mw=W, mr=R_); V.append((*w(-1.2, -9), an + g.uniform(-.2, .2)))
        if i % 3 == 0: V.append((*w(2.6, 1), an + 1.5))
        p = w(-13, -9); H.box((*p, h1(*p)), 0, -.05, .05, -.05, .05, -.5, 7.5, WH); H.box((*p, h1(*p)), an, 0, 1.5, -.02, .02, 6.3, 7.3, CO, .20)
        for q in ([w(a, b) for a, b in ((-18, -10), (-2.4, -10))], [w(a, b) for a, b in ((2.4, -10), (18, -10))]): K.fence(H.a, q, hz, 1.05, 2.6, WD, 2, .10, False)
        TR += [(*w(-18.5 + g.normal(0, .25), b), g.uniform(.22, .36)) for b in np.arange(-8, 14, 1.55)] + [(*w(-16.6 + g.normal(0, .3), b), g.uniform(.17, .28)) for b in np.arange(-7, 12, 1.9)]                 # shelter belt of young spruce
        q = K.resample(np.array([w(-18, 14.2), w(-3, 14.0)] if fld else [w(-16, 14), w(14, 14)], float), .46)[:, :2]                                                                                               # dry stone wall behind it
        for k in range(3): ST_.append(np.c_[q + g.normal(0, .07, (len(q), 2)), hz(q[:, 0], q[:, 1]) + .05 + k * .29, g.uniform(.19, .30, len(q))])
        if fld:
            for q in ([(3, 14.5), (18.5, 14.5), (18.5, 45), (-18.5, 45), (-18.5, 14.5)],): K.fence(H.a, [w(a, b) for a, b in q], hz, 1.1, 2.8, WD, 3, .10, False)
            BL += [w(13.4 + 1.45 * (k % 3), 17 + 1.5 * (k // 3)) for k in range(12)] + [w(-14 + 7 * (k % 4) + g.normal(0, .8), 22 + 6.5 * (k // 4) + g.normal(0, .9)) for k in range(12) if g.random() < .7]; S += [w(g.uniform(-16, 12), g.uniform(18, 43)) for _ in range(9)]
        else: S += [w(g.normal(0, 7), g.uniform(17, 26)) for _ in range(7)]; BL += [w(12.5 + 1.5 * (k % 2), 1 + 1.6 * (k // 2)) for k in range(6)]
    H.a.build("is_steads", mats(), MAIN); V, S, BL, ST_, TR = np.array(V), np.array(S), np.array(BL), np.concatenate(ST_), np.array(TR); A.scatter("is_stead_cars", MAIN, _veh(), np.c_[V[:, :2], hz(V[:, 0], V[:, 1]) + .05], V[:, 2], np.ones(len(V)), rng.integers(0, 6, len(V))); k = (np.minimum(T.edge_in(S[:, 0], S[:, 1]), T.edge_out(S[:, 0], S[:, 1])) > 2) & (T.L.road(S[:, 0], S[:, 1]) > 3) & (np.min(np.hypot(S[:, None, 0] - BL[None, :, 0], S[:, None, 1] - BL[None, :, 1]), 1) > 1.6); S = S[k]; S = S[K.poisson(S[:, 0], S[:, 1], 1.5)]; A.scatter("is_stead_sheep", MAIN, sheep, np.c_[S, hz(S[:, 0], S[:, 1]) - .02], rng.uniform(0, 6.28, len(S)), rng.uniform(.9, 1.1, len(S)), rng.integers(0, 3, len(S)))
    A.scatter("is_stead_walls", MAIN, c_rock, ST_[:, :3], rng.uniform(0, 6.28, len(ST_)), ST_[:, 3], rng.integers(0, NR, len(ST_)), rng.normal(0, .35, (len(ST_), 2)))
    k = (T.L.road(TR[:, 0], TR[:, 1]) > 1.5) & (T.L.stream(TR[:, 0], TR[:, 1]) < .5); TR = TR[k]; tc = bpy.data.collections.new("is_src_spruce"); tc.use_fake_user = True; [tc.children.link(q) for q in A.link_lib("shared/jp_trees.blend", [f"TREE_cedar_{v}_FAR" for v in "ABC"]).values()]; A.scatter("is_stead_spruce", MAIN, tc, np.c_[TR[:, :2], hz(TR[:, 0], TR[:, 1]) - .1], rng.uniform(0, 6.28, len(TR)), TR[:, 2], rng.integers(0, len(tc.children), len(TR)))
    bs = next((c for c in bpy.data.collections if "bale" in c.name.lower()), None); bs and A.scatter("is_stead_bales", MAIN, bs, np.c_[BL, hz(BL[:, 0], BL[:, 1]) - .06], rng.uniform(0, 6.28, len(BL)), np.ones(len(BL)), rng.integers(0, max(1, len(bs.objects)), len(BL))); print("[is] farmsteads", len(spots), "with field", sum(q[3] for q in spots), [(round(q[0]), round(q[1])) for q in spots])


def waters(rng):
    rm = bpy.data.materials["is_river"]
    for k, R in enumerate(T.RIVERS):
        p = np.array(R["p"], float); q = np.c_[chaikin(p[:, :2], 2)]; q = K.resample(np.c_[q, 0 * q[:, 0]], 1.0)[:, :2]; q = q[np.minimum(T.edge_in(q[:, 0], q[:, 1]), T.edge_out(q[:, 0], q[:, 1])) > .3]; s = K.arclen(q); zb = T.L.f["rz"](q[:, 0], q[:, 1]); sp = [s[np.argmin(np.hypot(q[:, 0] - a, q[:, 1] - b))] for a, b, _ in p]; zb = np.interp(s, sp, p[:, 2]); zb = np.minimum.accumulate(zb); nn = K.side_of(q); a = np.linspace(-1, 1, 11); w = R["w"] + 1.6
        P = q[:, None] + nn[:, None] * a[None, :, None] * w * (1 + .16 * fbm(s / 7, 0 * s, 3, 5))[:, None, None]; sl = np.abs(np.gradient(zb, s)); foam = np.clip(.02 + sl * 2.0 + .30 * np.clip(fbm(s / 3, 0 * s + 3, 4, 7), 0, 1), 0, 1)[:, None] + .12 * np.clip(fbm(P[..., 0] / 1.7, P[..., 1] / 1.7, 5, 801) * 2, 0, 1); f = _quads(len(q), 11, False); st = (sl > 1.2); keep = ~(st[:, None] * np.ones(11, bool)).ravel()[f].any(1)
        wedge._mesh(f"is_canyonriver_{k}", np.dstack([P, np.repeat(zb[:, None], 11, 1) + .42]).reshape(-1, 3), f[keep], MAIN, rm, attrs={"foam": np.clip(foam, 0, 1), "depth": 0 * foam + .7}, uv=np.stack([np.repeat(s[:, None], 11, 1), np.repeat(a[None] * w, len(s), 0)], -1).reshape(-1, 2))
    def fall(nm, a, b, z1, z0, wd, sd, layers=6):
        """sheet falls from a to b (xy), z1 to z0"""
        ac = A.Acc(["across", "tau", "layer", "edge"]); d = np.array(b, float) - a; d /= np.linalg.norm(d); t_ = np.array([-d[1], d[0]]); tm = math.sqrt(2 * (z1 - z0) / 9.81)
        for ly in range(layers):
            aa, ta = np.meshgrid(np.linspace(-1, 1, 40), np.linspace(-.35, tm, 60), indexing="ij"); tp = np.maximum(ta, 0); o_ = 2.2 * ta * (ta < 0) * 2.6 + (1.5 + .33 * ly) * tp + .35 * fbm(aa * 3 + ly * 5, ta * 1.4, 4, 700 + ly + sd) * (1 + tp); z = z1 + .1 * ly - .5 * 9.81 * tp**2 + np.where(ta < 0, -ta * .2, 0); w = wd * (1 + .06 * tp**1.5 + .04 * ly)
            ac.add(np.stack([a[0] + d[0] * o_ + t_[0] * aa * w, a[1] + d[1] * o_ + t_[1] * aa * w, z], -1).reshape(-1, 3), _quads(40, 60), 0, across=(aa * w).ravel(), tau=ta.ravel(), layer=ly * 1.37 + 1, edge=aa.ravel())
        ac.build(nm, [bpy.data.materials["is_fall"]], MAIN); e = np.array(a) + d * (1.9 * tm); P = np.stack([e[0] + rng.normal(0, wd * .6, 10), e[1] + rng.normal(0, wd * .6, 10), np.full(10, z0 - .3)], 1); K.steam(nm + "_mist", MAIN, P, wd * 2.0, (z1 - z0) * .55, sd, .5, speed=.2, lean=.2)
    fall("is_gull_1", (47.5, 583.8), (51, 582.6), 51.9, 44.9, 5.2, 1); fall("is_gull_2", (58.6, 579.6), (62.5, 578), 44.2, 25.8, 5.4, 2); fall("is_seljafall", (-109, 496), (-118, 494), 50.0, 7.3, 2.1, 3)
    ac = A.Acc(["depth", "foam"])                                                           # ponds in the bog
    for nm, ((cx, cy), (a, b), rot) in T.PONDS.items(): t = np.linspace(0, 6.283, 41); r = np.linspace(0, 1.45, 9); tt, rr = np.meshgrid(t, r, indexing="ij"); an = math.radians(rot); u, v = np.cos(tt) * rr * a, np.sin(tt) * rr * b; x, y = cx + u * math.cos(an) - v * math.sin(an), cy + u * math.sin(an) + v * math.cos(an); m, w = T._pool(x, y); f = _quads(41, 9); f = f[(m.ravel()[f] > -2.2).any(1)]; ac.add(np.stack([x, y, 0 * x + T.PZ[nm]], -1), f, 0, depth=np.clip(m * .3, .05, 1.6).ravel())
    ac.build("is_ponds", [WT.pool("is_bogwater", (.012, .016, .014), (.05, .045, .025), .8, .3)], MAIN)
    ac = A.Acc(["depth", "foam"])
    for R in T.RIFTS: q = K.resample(chaikin(np.array(R, float), 2), 2.0)[3:-3]; nn = K.side_of(q); z = hz(q[:, 0], q[:, 1]); z = np.minimum.accumulate(np.convolve(np.pad(z, 6, "edge"), np.ones(13) / 13, "valid")) if False else np.full(len(q), 0.) + np.convolve(np.pad(z, 6, "edge"), np.ones(13) / 13, "valid") + .5; P = np.stack([np.c_[q + nn * w_, z] for w_ in (-1.9, 0, 1.9)], 1); ac.add(P, _quads(len(q), 3, False), 0, depth=2.5)
    ac.build("is_riftwater", [WT.pool("is_riftblue", (.006, .055, .085), (.03, .20, .24), 3.5, .12)], MAIN)


def ice_lagoon(rng):
    m, n = A.material("is_berg"); co = n("TexCoord").outputs["Object"]; z = n("SeparateXYZ", Vector=co).outputs[2]; ns = n.noise(co, 1.1, 6, .68).outputs[0]
    c = n.ramp(n.m("ADD", n.m("MULTIPLY", z, .55), n.m("MULTIPLY", n.m("SUBTRACT", ns, .5), .9)), [(-.0, (.10, .42, .58)), (.16, (.30, .60, .72)), (.34, (.66, .80, .86)), (.6, (.84, .89, .91))]); c = n.mix(n.rng(n.noise(n("Mapping", Vector=co, Rotation=(.4, .2, 0), Scale=(.4, .4, 5)).outputs[0], 1.0, 6, .7).outputs[0], .58, .66, 0, .75), c, (.05, .05, .052))
    hh = n.m("ADD", n.m("MULTIPLY", n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=co, Scale=2.4, Smoothness=.4).outputs[0], .7), ns); p = n("BsdfPrincipled", Base_Color=c, Roughness=.42, Normal=n("Bump", Strength=.9, Distance=.12, Height=hh).outputs[0]); A.out(n, n("MixShader", i0=.35, i1=p, i2=n("BsdfTranslucent", Color=n.mix(.6, c, (.10, .55, .75)))))
    src = bpy.data.collections.new("is_src_berg"); src.use_fake_user = True
    for i in range(7): src.objects.link(iceblock(f"is_berg_{i}", 900 + i, 5, m, [(1, .7, .75), (1, .9, .35), (.9, .6, 1.0), (1, .5, .5), (1, 1, .28), (.8, .7, .9), (1, .8, .5)][i]))
    N_ = 4000; x, y = rng.uniform(-262, -62, N_), rng.uniform(800, 1000, N_); sd = T.shore(x, y)[0]; k = np.exp(-(((x + 112) / 46)**2 + ((y - 898) / 42)**2)); s = np.clip(rng.lognormal(.75, .55, N_), .8, 7.5) * np.interp(k, [0, .3], [.55, 1]); ok = (sd < -s * .9 - 1) & (rng.random(N_) < .05 + k) & (np.array([min(math.hypot(a - q[0], b - q[1]) - q[3] for q in STACKS) for a, b in zip(x, y)]) > 5)
    i = K.poisson(x, y, s * 1.7 + .8, ok, 130); A.scatter("is_lagoonbergs", MAIN, src, np.c_[x[i], y[i], s[i] * .06], rng.uniform(0, 6.28, len(i)), s[i], rng.integers(0, 7, len(i)), rng.normal(0, .12, (len(i), 2))); print("[is] lagoon bergs", len(i)); big = [(x[j], y[j], s[j]) for j in i if 1.8 < s[j] < 4.5]
    ms = simple("is_sealskin", (.16, .15, .14), .38, .8, [(.10, .095, .09), (.22, .20, .18), (.30, .27, .23)], scale=7.0); sc = bpy.data.collections.new("is_src_seal"); sc.use_fake_user = True
    for v_ in range(3):
        ac = A.Acc(["rnd"]); b = [.05, .35, -.2][v_]; q = np.array([(b * .3, .95, .34 + .22 * v_ * .5), (b * .2, .80, .36 + .1 * v_), (0, .58, .30), (0, .2, .27), (0, -.2, .25), (b * .3, -.6, .17), (b * .8, -.88, .12), (b, -1.08, .14)]); v, f, *_ = A.tube(K.resample(q, .1), np.interp(np.linspace(0, 1, len(K.resample(q, .1))), [0, .06, .14, .3, .5, .72, .9, 1], [.05, .125, .15, .25, .31, .22, .09, .03]), 12); v[:, 2] = np.maximum(v[:, 2], .0) * .92; ac.add(v, f, 0, rnd=.2 + .3 * v_)
        for sd_ in (-1, 1): v, f = A.sphere(8, 5); ac.add(v * [.22, .09, .03] + [sd_ * .33, .38, .06], f, 0, rnd=.1); ac.add(v * [.07, .20, .025] + [b + sd_ * .08, -1.2, .14], f, 0, rnd=.1)
        ac.build(f"is_seal_{v_}", [ms], sc)
    P = [(a + rng.normal(0, r * .25), b + rng.normal(0, r * .25), r * .40) for a, b, r in big[:12] for _ in range(2)]; xs, ys = rng.uniform(-160, -90, 600), rng.uniform(845, 875, 600); sd = T.shore(xs, ys)[0]; k = np.flatnonzero((sd > 1.5) & (sd < 9))[:26]; P += [(xs[i], ys[i], h1(xs[i], ys[i])) for i in k]; xs, ys = rng.uniform(-205, -165, 900), rng.uniform(700, 790, 900); sd = T.shore(xs, ys)[0]; k = np.flatnonzero((sd > 5) & (sd < 12) & (np.hypot(xs + 200, ys - 690) > 26))[:14]; P += [(xs[i], ys[i], h1(xs[i], ys[i])) for i in k]
    A.scatter("is_seals", MAIN, sc, np.array(P), rng.uniform(0, 6.28, len(P)), rng.uniform(.9, 1.2, len(P)), rng.integers(0, 3, len(P))); print("[is] seals", len(P))
    ac = A.Acc(["rnd", "u"]); a = np.linspace(0, 6.283, 41); r_ = lambda t: np.stack([np.sign(np.cos(t)) * np.abs(np.cos(t))**.6 * 1.1, np.sin(t) * 2.9, .30 + .22 * np.clip(np.sin(t), 0, 1)**2], 1); v, f, *_ = A.tube(r_(a), .28, 8, False); ac.add(v, f, CO, rnd=.65); v, f = A.box((0, 0, .2), (1.6, 4.6, .1)); ac.add(v, f, DK); v, f = A.box((0, -2.9, .5), (.4, .5, .9)); ac.add(v, f, DK)
    for i in range(9): v, f = A.sphere(7, 5); q = np.array([[-.55, .55][i % 2], 1.6 - (i // 2) * .8, 0]); ac.add(v * [.24, .2, .42] + q + [0, 0, .80], f, CO, rnd=.65 + .02 * i); ac.add(v * [.12, .12, .14] + q + [0, 0, 1.33], f, WD, rnd=.6)          # passengers in orange suits
    zc = bpy.data.collections.new("is_src_zodiac"); zc.use_fake_user = True; ac.build("is_zodiac", mats(), zc)
    for i, pts in enumerate(([(-172, 872), (-160, 880), (-160, 896), (-174, 902), (-186, 890)], [(-196, 868), (-184, 884), (-196, 906), (-216, 900), (-216, 878)], [(-190, 915), (-176, 940), (-190, 966), (-214, 940)])):
        e = bpy.data.objects.new(f"is_zod_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = zc; MAIN.objects.link(e); e.location = (0, 0, .02); K.keyed_loop(e, pts)
    fold("audience", (-100, 852), 0, 61); fold("plaza", (-118, 853), 0, 62)


# ------------------------------------------------------------------ wreck, lighthouse, campsite, cabins
def beach_and_cliff(rng):
    al, n = A.material("is_alu"); co = n("TexCoord").outputs["Object"]; ns = n.noise(co, 1.3, 7, .72).outputs[0]; pn = n("TexBrick", Vector=n("CombineXYZ", X=n.attr("u").outputs[2], Y=n.attr("rnd").outputs[2], Z=0.0).outputs[0], Scale=1.0); pn.inputs["Mortar Size"].default_value = .012; pn.inputs["Brick Width"].default_value = 1.1; pn.inputs["Row Height"].default_value = .55
    c = n.mix(n.rng(ns, .42, .66), (.62, .63, .64), (.30, .29, .27)); c = n.mix(n.rng(n.noise(co, 3.5, 6, .75), .60, .70), c, (.26, .13, .06)); A.out(n, n("BsdfPrincipled", Base_Color=c, Metallic=n.rng(ns, .4, .62, .9, .35), Roughness=n.rng(ns, .35, .65, .28, .62), Normal=n("Bump", Strength=.6, Distance=.02, Height=n.m("ADD", n.m("MULTIPLY", pn.outputs[1], -1.0), n.noise(co, 1.0, 4).outputs[0])).outputs[0]))
    ac = A.Acc(["rnd", "u"]); L_ = 16.0; ys = np.linspace(0, L_, 81); t = np.linspace(0, 2 * math.pi, 49); prof = np.interp(ys, [0, .5, 1.4, 3.0, 5, 11, 16], [.18, .55, .85, 1.12, 1.25, 1.25, .92]); zc = np.interp(ys, [0, 1.5, 3, 11, 16], [-.35, -.18, 0, 0, .28]); yy, tt = np.meshgrid(ys, t, indexing="ij"); pr = prof[:, None]; dent = 1 + .035 * fbm(yy / 1.1, np.cos(tt) * 2 + 4, 4, 91) - .10 * np.exp(-((yy - 7) / 2.2)**2) * np.clip(np.sin(tt), 0, 1)**3
    P = np.stack([np.cos(tt) * pr * dent, yy, zc[:, None] + np.sin(tt) * pr * 1.06 * dent], -1); f = _quads(81, 49, True); cy_, ct = yy.ravel()[f].mean(1), tt.ravel()[f].mean(1); sn = np.sin(ct); cs = np.cos(ct)
    win = (np.abs(sn - .22) < .14) & (cy_ > 3.6) & (cy_ < 12.4) & ((cy_ * 1.0) % 1.15 < .55); cock = (cy_ > 1.5) & (cy_ < 2.35) & (sn > .30) & (sn < .72) & (np.abs((ct * 5) % 1 - .5) < .42); door = (cs < -.55) & (cy_ > 12.6) & (cy_ < 14.0) & (sn > -.55) & (sn < .62); torn = (fbm(cy_ / 1.3, ct * 1.8, 4, 92) > .42) & (cy_ > 10); end = cy_ > 15.2 + .5 * fbm(ct * 3, ct * 0, 3, 93)
    ac.add(P, f[~(win | cock | door | torn | end)], 0, rnd=(tt * 1.25).ravel(), u=yy.ravel())
    for q in np.arange(1.2, 15, 1.0): pr_ = np.interp(q, ys, prof) * .97; v, f_, *_ = A.tube(np.stack([np.cos(t) * pr_, 0 * t + q, np.interp(q, ys, zc) + np.sin(t) * pr_ * 1.05], 1), .04, 4, False); ac.add(v, f_, 1, rnd=.5)          # ribs
    v, f_ = A.box((0, 8, -.72), (1.9, 12.5, .05)); ac.add(v, f_, 1)
    for sd in (-1, 1):                                                                        # wing stubs with open ends, nacelles without engines
        u, v = np.meshgrid(np.linspace(0, 1, 12), np.linspace(0, 6.283, 25), indexing="ij"); ch = 3.4 - 1.1 * u; x = sd * (1.0 + u * (4.6 if sd > 0 else 3.4)); ac.add(np.stack([x, 6.2 + .4 * u + np.cos(v) * ch / 2, -.55 + .22 * u + np.sin(v) * .30 * (1 - .3 * u) * (.6 + .4 * np.cos(v))], -1), _quads(12, 25, sd > 0), 0, rnd=(v * .8).ravel(), u=(u * 4).ravel())
        q = np.linspace(0, 6.283, 21); r = [.62, .74, .72, .55]; P = np.stack([np.stack([sd * 2.9 + np.cos(q) * r_, 0 * q + y_, -.45 + np.sin(q) * r_], 1) for r_, y_ in zip(r, (3.6, 4.2, 5.6, 7.2))]); ac.add(P, _quads(4, 21, True), 0, rnd=.3, u=.5)
    wr = ac.build("is_planewreck", [al, simple("is_wreckdark", (.09, .085, .08), .6, .6)], MAIN); wx, wy = -232, 697; wr.location = (wx, wy, h1(wx, wy) + .62); wr.rotation_euler = (math.radians(-2.5), math.radians(5), math.radians(112))
    k = 26; a, r = rng.uniform(0, 6.28, k), rng.uniform(3, 9, k); s = rng.uniform(.12, .5, k); A.scatter("is_wreckstones", MAIN, c_rock, np.c_[wx - 7 + np.cos(a) * r, wy - 2 + np.sin(a) * r, hz(wx - 7 + np.cos(a) * r, wy - 2 + np.sin(a) * r)], a, s, rng.integers(0, NR, k))
    P = [(wx + a, wy + b) for a, b in ((-3, 4.5), (-5, 5.2), (-9, 5), (2.5, -3.4), (-12, -4.6), (-14, 3.5), (5, 4), (-7, -4.2))]; pp.crowd([(a, b, h1(a, b)) for a, b in P], [(wx - 6 - a, wy - b) for a, b in P], "is", 63, {"photo": 4, "stand": 2, "wave": 1}, 1, NEAR, name="is_ppl_wreck"); pp.crowd([(a, b, h1(a, b)) for a, b in P], None, "is", 63, "stand", 2, FAR, name="is_ppl_wreck_far")
    # lighthouse on the cliff
    H = LF.House(); B = H.box; lx, ly = -113, 778; lz = h1(lx, ly); t = np.linspace(0, 6.283, 33); P = np.stack([np.stack([lx + np.cos(t) * r, ly + np.sin(t) * r, 0 * t + lz + z], 1) for r, z in ((2.7, -4), (2.6, 0), (2.45, 1.8), (2.45, 1.8), (2.25, 4.6), (2.25, 4.6), (2.05, 7.4), (2.05, 7.4), (1.85, 10.2), (1.85, 10.2), (1.72, 12.4))])
    for i, m_, c_ in ((0, WH, .5), (1, WH, .5), (3, CO, .02), (5, WH, .5), (7, CO, .02), (9, WH, .5)): H.a.add(P[i:i + 2], _quads(2, 33), m_, rnd=c_)
    disc = lambda r0, r1, z0, z1, m_, c_=.5, k=33: H.a.add(np.stack([np.stack([lx + np.cos(np.linspace(0, 6.283, k)) * r, ly + np.sin(np.linspace(0, 6.283, k)) * r, np.full(k, lz + z)], 1) for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0))]), _quads(5, k), m_, smooth=False, rnd=c_)
    disc(0, 2.6, 12.4, 12.7, WH); disc(0, .55, 13.0, 14.6, LP, .8); disc(1.36, 1.44, 12.7, 13.1, CO, .02); disc(1.36, 1.44, 14.8, 15.0, CO, .02); H.a.add(np.stack([np.stack([lx + np.cos(t) * r, ly + np.sin(t) * r, 0 * t + lz + z], 1) for r, z in ((1.7, 14.9), (1.1, 15.8), (.12, 16.4), (.10, 17.4))]), _quads(4, 33), CO, rnd=.02)
    for q in t[:-1:2]: B((lx + math.cos(q) * 1.4, ly + math.sin(q) * 1.4, lz), q, -.04, .04, -.04, .04, 12.7, 15, ME); B((lx + math.cos(q) * 2.5, ly + math.sin(q) * 2.5, lz), q, -.03, .03, -.03, .03, 12.7, 13.8, ME)
    disc(2.47, 2.53, 13.75, 13.8, ME); disc(2.47, 2.53, 13.25, 13.3, ME)
    for z, a in ((2.4, .4), (5.4, 1.2), (8.2, 2.0), (10.6, .2), (3.0, 3.6), (8.8, 5.0)): r = 2.45 - z * .06; B((lx + math.cos(a) * r, ly + math.sin(a) * r, lz), a, -.1, .12, -.35, .35, z, z + 1.0, GL, .3)
    house(H, np.random.default_rng(8), (-98, 786, h1(-98, 786) + .2), math.radians(-100), 6.4, 9, 3.0, 2.6, .02, .02, deep=3); K.fence(H.a, [(-120, 762), (-124, 776), (-122, 792), (-112, 806)], hz, 1.1, 2.6, WH, 3, .1); fold("audience", (-104, 770), 260, 64); _c["light"] = (lx, ly, lz + 13.8)
    # campsite and car park at the fall
    for i in range(5): pass
    TN = bpy.data.collections.new("is_src_tent"); TN.use_fake_user = True; tm, n = A.material("is_camptent"); cc_ = n.ramp(n("ObjectInfo").outputs["Random"], [(0, (.62, .16, .03)), (.2, (.05, .24, .34)), (.4, (.16, .34, .08)), (.58, (.66, .48, .05)), (.75, (.55, .05, .05)), (.88, (.42, .42, .40))], "CONSTANT"); pt = n("BsdfPrincipled", Base_Color=cc_, Roughness=.6); n.put(pt, "Emission Color", n.mix(1.0, cc_, (1, .7, .35), "MULTIPLY")); n.put(pt, "Emission Strength", n.m("MULTIPLY", A.night_value(n, CC), n.m("MULTIPLY", n.m("GREATER_THAN", n("ObjectInfo").outputs["Random"], .35), 2.6))); A.out(n, n("MixShader", i0=.35, i1=pt, i2=n("BsdfTranslucent", Color=cc_)))
    for i in range(3): u, v = np.meshgrid(np.linspace(0, 6.283, 29), np.linspace(0, 1, 9), indexing="ij"); R1 = [1.3, 1.7, 1.2][i]; r = R1 * np.cos(v * math.pi / 2)**.75; ac = A.Acc(["rnd"]); ac.add(np.stack([np.cos(u) * r, np.sin(u) * r * [1, 1.35, 1.7][i], np.sin(v * math.pi / 2) * [1.25, 1.6, 1.15][i] * (1 + .05 * np.cos(u * 4))], -1), _quads(29, 9, False), 0); ac.build(f"is_tent_{i}", [tm], TN)
    x, y = rng.uniform(-196, -150, 900), rng.uniform(598, 662, 900); ok = (T.L.road(x, y) > 3) & (T.cliff(x, y) < -12) & (T.edge_in(x, y) > 8) & (np.hypot(x + 178, y - 648) > 15); i = K.poisson(x, y, 5.2, ok, 34); A.scatter("is_tents", MAIN, TN, np.c_[x[i], y[i], hz(x[i], y[i]) - .05], rng.uniform(0, 6.28, len(i)), rng.uniform(.9, 1.15, len(i)), rng.integers(0, 3, len(i)))
    for a, b in zip(x[i][::3], y[i][::3]): o = (a + 2.6, b + 1.4, h1(a + 2.6, b + 1.4)); B(o, .4, -.8, .8, -.4, .4, .68, .74, WD, .7); B(o, .4, -.8, .8, -.75, -.5, .40, .45, WD, .7); B(o, .4, -.8, .8, .5, .75, .40, .45, WD, .7); B(o, .4, -.6, -.5, -.6, .6, -.2, .7, WD, .7); B(o, .4, .5, .6, -.6, .6, -.2, .7, WD, .7)
    folk([(a + rng.normal(0, 2.4), b + rng.normal(0, 2.4)) for a, b in zip(x[i], y[i])], 65, {"stand": 4, "wave": 1}, "camp"); fold("queue", (-166, 662), 40, 66); o = (-160, 650, h1(-160, 650)); H.gable(o, .4, 5, 9, 2.6, 1.2, .3, .95, mw=W, mr=R_)
    x = np.array([-186 + 3.4 * i for i in range(6)] + [-184 + 4.2 * i for i in range(5)] + [-28 + 3.6 * i for i in range(7)]); y = np.array([640 + 1.3 * i for i in range(6)] + [652 + 1.5 * i for i in range(5)] + [644 - .5 * i for i in range(7)]); A.scatter("is_fall_cars", MAIN, _veh(), np.c_[x, y, hz(x, y) + .05], np.r_[np.full(6, .4), np.full(5, .4), np.full(7, .1)] + rng.normal(0, .05, 18), np.ones(18), np.r_[[0, 1, 2, 3, 1, 5], [4, 4, 5, 4, 4], rng.integers(0, 6, 7)])
    # cabins and fish racks on the west shore
    for i, (y, s_) in enumerate(((1070, 1), (1086, -1), (1100, 1), (1116, -1), (1134, 1), (1152, -1), (1166, 1))): x = -186 + s_ * 8.5; house(H, np.random.default_rng(70 + i), (x, y, max(h1(x + a, y + b) for a in (-4, 4) for b in (-4, 4)) + .05), math.radians(-90 * s_ + 6), 5.6, 7.5, 2.7, 2.3, .13 if i % 3 else .72, [.9, .05][i % 2], deep=4)
    dry_racks(H, [(-201, y, .05) for y in (1076, 1092, 1128, 1144)], rng, 3, 9); B((-206, 1108, 1.0), 0, -16, 8, -1.2, 1.2, -5, 0, WD, .4)
    for x_ in np.arange(-221, -200, 3.0): B((x_, 1108, 1.0), 0, -.15, .15, -1.3, -1.0, -6, .8, WD, .1); B((x_, 1108, 1.0), 0, -.15, .15, 1.0, 1.3, -6, .8, WD, .1)
    H.a.build("is_westshore", mats(), MAIN); pp.group("plaza", (-196, 1110, h1(-196, 1110) + .03), 0, kind="is", lod=2, coll=MAIN, seed=67, fit=lambda a, b: h1(a, b) + .02); pp.group("street", (-186, 1128, h1(-186, 1128) + .1), 0, kind="is", lod=2, coll=MAIN, seed=68)


# ------------------------------------------------------------------ roads, traffic, power lines, fences, people on the paths
def network(rng):
    ed = lambda x, y: np.minimum(T.edge_in(x, y), T.edge_out(x, y)) > .4
    K.roads(CC, T.L, MAIN, lambda R: 0 if R["w"] >= 2.5 else 1, [K.road_material("is_asphalt", "asphalt", CC), K.road_material("is_track", "track", CC)], lampf, ed)
    conc, steel = simple("is_bridgeconc", (.34, .33, .31), .85, .6), simple("is_bridgesteel", (.50, .06, .035), .5, .4); br = K.bridges(CC, T.L, MAIN, [conc, steel], lambda x, y: T.L.river(x, y) < 5.5, 1.1, True); print("[is] bridges", [(b[0], b[1].round(), b[2].round()) for b in br])
    H = LF.House(); R = lambda nm: K.road_line(T.L, next(r for r in T.ROADS if r["n"] == nm)); G = lambda x, y: hz(x, y); nn = lambda q, d: q[:, :2] + K.side_of(q) * d; ring = R("ring"); pw_ = nn(ring, 13)[20:-14]; pw_ = pw_[np.minimum(T.edge_in(pw_[:, 0], pw_[:, 1]), T.edge_out(pw_[:, 0], pw_[:, 1])) > 4]; K.powerline(H.a, pw_, G, 42, 9.5, WD, wmat=ME); K.powerline(H.a, nn(R("low"), -11)[20:-10], G, 40, 8.5, WD, wmat=ME)
    K.powerline(H.a, [(90, 488), (104, 520), (118, 580), (134, 640), (158, 700), (157, 790), (206, 856), (248, 900), (262, 930)], G, 62, 18, ME, 3.4, ME, 2.4, True)
    for nm, d in (("ring", -6.5), ("ring", 7.5), ("low", 6.0), ("church", 5.0), ("low", -6)):
        q = nn(R(nm), d); ok = np.array([bool((T.L.river(a, b) > 6) & (T.L.road(a, b) > 1.5) & (min(T.edge_in(a, b), T.edge_out(a, b)) > 1)) for a, b in q]); e = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
        for a, b in zip(e[::2], e[1::2]):
            if b - a > 6: K.fence(H.a, q[a:b], hz, 1.1, 3.6, WD, 3, .10)
    P = [(x, y, z) for x, y, z in ring[::9]]                                                  # yellow edge posts, signs
    q = K.resample(ring, 25); s_ = K.side_of(q)
    for i in range(len(q)):
        if min(T.edge_in(*q[i, :2]), T.edge_out(*q[i, :2])) < 7: continue
        for sd in (-1, 1): a, b = q[i, :2] + s_[i] * sd * 4.4; H.box((a, b, h1(a, b)), 0, -.05, .05, -.05, .05, -.2, .95, CO, .3)
        if i % 5 == 2: a, b = q[i, :2] + s_[i] * 5.2; an = math.atan2(s_[i][1], s_[i][0]); H.box((a, b, h1(a, b)), an, -.04, .04, -.04, .04, -.3, 2.6, ME); H.box((a, b, h1(a, b)), an, -.75, .75, -.03, .03, 1.7, 2.6, CO, [.3, .15, .8][i % 3])
    H.a.build("is_wayside", mats(), MAIN)
    veh = _veh(); ls = bpy.data.collections.new("is_src_vlights"); ls.use_fake_user = True; A.car_lights("is_vl_0", CC, ls); tot = 0
    for nm, k, lp in (("ring", 26, 1), ("low", 12, 2), ("church", 6, 3), ("east", 5, 4), ("east2", 6, 4), ("rift", 5, 3), ("plant", 4, 5)):
        q = R(nm); L_ = K.arclen(q)[-1]; s0 = (np.arange(k) + rng.uniform(.1, .9, k)) * L_ / k; dr = np.where(np.arange(k) % 2, 1, -1) * lp; hw = next(r for r in T.ROADS if r["n"] == nm)["w"]; of = np.full(k, hw * .48) * np.sign(dr); ix = rng.choice([4, 1, 0, 5, 3, 2], k); A.traffic(f"is_tr_{nm}", MAIN, veh, q + [0, 0, .07], s0, dr, of, ix); A.traffic(f"is_trl_{nm}", MAIN, ls, q + [0, 0, .07], s0, dr, of, 0 * ix); tot += k
    print("[is] vehicles on the road", tot)
    LP_ = street_lamps(); K.lamp_posts(H2 := LF.House().a, LP_, 6.0, ME, LP); H2.build("is_streetlamps", mats(), MAIN)
    # walkers: rift path, crater rim, canyon edge, beach; a riding party on the old track
    q = R("rift"); W_ = [[(-40 + 3 * math.sin(i), 600 - i * 14) for i in range(9)], [(40, 598), (54, 594), (70, 588), (88, 584)], [(T.CRATER[0] + 33 * math.cos(a), T.CRATER[1] + 33 * math.sin(a)) for a in np.linspace(.3, 5.8, 14)], [(-215, 662), (-200, 672), (-176, 676), (-150, 696)], [(-28, 812), (0, 806), (30, 800), (60, 794)]]
    pp.walkers(W_, "is", 71, "walk", 1, NEAR, ground=h1, many=9, name="is_ppl_trails"); pp.walkers(W_, "is", 71, "walk", 2, FAR, ground=h1, many=5, name="is_ppl_trails_far")
    for nm, p, hd, s_ in (("audience", (50, 598), 160, 72), ("plaza", (-32, 590), 0, 73), ("plaza", (-18, 640), 0, 74), ("street", (-46, 545), 12, 75), ("audience", (36, 252), 190, 76)): fold(nm, p, hd, s_)


# ------------------------------------------------------------------ ground: heath, tussocks, stones, lupins as joined tiles
def spot(x, y, r, tries=700, far=26):
    """nearest dry, free, fairly level place to (x, y) for something of radius r; it is then taken"""
    g = np.random.default_rng(abs(int(x * 7 + y))); a, q = g.uniform(0, 6.28, tries), far * np.sqrt(np.linspace(0, 1, tries)); X, Y = x + q * np.cos(a), y + q * np.sin(a); t = np.linspace(0, 6.28, 13); xx, yy = X[:, None] + np.r_[0, r * np.cos(t)], Y[:, None] + np.r_[0, r * np.sin(t)]
    h = hz(xx, yy); ok = (T.L.stream(xx, yy).max(1) < .35) & (T.L.road(xx, yy).min(1) > 4.5) & (T.edge_out(xx, yy).min(1) > 2.5) & (T.L.river(xx, yy).min(1) > 7) & (T._pool(xx, yy)[0].max(1) < -1.5)
    for a_, b_, r_ in _c.setdefault("taken", []): ok &= np.hypot(X - a_, Y - b_) > r + r_ + 1
    if not ok.any(): print("[is] no room at", x, y); return None
    c = q + 9 * (h.max(1) - h.min(1)) + 1e6 * ~ok; i = int(np.argmin(c)); _c["taken"].append((X[i], Y[i], r)); return float(X[i]), float(Y[i])


def east_rim(rng, horse):
    """what the camera sees when it leaves over the edge: a hot pot with a hut, a ruined sheepfold, a riding party, a rim walk with a railing, cairns, hikers, a foot bridge"""
    H = LF.House(); B = H.box; stones = []; log = {}
    def wall(P, w=.55, hh=1.15, gap=()):                                                     # dry stone: courses of loose blocks
        P = np.asarray(P, float); q = K.resample(P, .46); n = len(q)
        for k in range(4):
            j = np.arange(n); lo = np.interp(fbm(q[:, 0] / 5, q[:, 1] / 5, 3, 940), [-.5, .1, .5], [1, 4, 4.4]); keep = (k < lo) & (rng.random(n) < .97); m = int(keep.sum())
            for sd in (-1, 1): a, b = q[keep, 0] + rng.normal(0, .06, m) + sd * w * .24, q[keep, 1] + rng.normal(0, .06, m) + sd * w * .18; stones.append(np.c_[a, b, hz(a, b) + .02 + k * .29 + rng.normal(0, .03, m), rng.uniform(.17, .27, m)])
    s = spot(262, 706, 10.5)
    if s:
        log["hot pot"] = s; x0, y0 = s; z0 = h1(x0, y0) + .10; t = np.linspace(0, 6.283, 61)[:-1]; rr = 3.9 * (1 + .16 * np.cos(2 * t + .6) + .06 * np.cos(5 * t)); px, py = x0 + rr * np.cos(t), y0 + rr * np.sin(t); f_ = np.array([.03, .4, .75, 1.0])[:, None]; tt = np.r_[t, t[:1]]; rt = np.r_[rr, rr[:1]]; v = np.stack([x0 + f_ * rt * np.cos(tt), y0 + f_ * rt * np.sin(tt), 0 * f_ * rt + z0], -1); wedge._mesh("is_hotpot", v.reshape(-1, 3), _quads(4, 61), MAIN, WT.pool("is_hotpotwater", (.10, .34, .38), (.36, .58, .60), .7, .25), attrs={"depth": np.repeat([1.0, .9, .6, .2], 61).astype(np.float32), "foam": np.zeros(244, np.float32)})
        for k in (0, 1): a = t + k * .05; f = 1.09 + .15 * k; stones.append(np.c_[x0 + rr * f * np.cos(a), y0 + rr * f * np.sin(a), np.full(60, z0 + .03 - .1 * k), rng.uniform(.26, .46, 60)])
        K.steam("is_hotpotmist", MAIN, [(x0 + a, y0 + b, z0 - .1) for a, b in ((0, 0), (1.8, 1), (-1.6, -.8))], 5, 3.6, 41, .34, speed=.06, lean=.5); pp.crowd([(x0 + 2.4 * math.cos(a), y0 + 2.2 * math.sin(a), z0 - 1.02) for a in (.3, 1.3, 2.6, 3.7, 4.4, 5.5)], [(-math.cos(a), -math.sin(a)) for a in (.3, 1.3, 2.6, 3.7, 4.4, 5.5)], "is", 141, "stand", 1, MAIN, name="is_ppl_hotpot")
        o = (x0 - 5.4, y0 + 4.6, h1(x0 - 5.4, y0 + 4.6) + .1); turf_house(H, o, math.radians(-60), 4.4, 2.0, 1.5, 4.6, 3, .72)
        for i in range(12): B((x0 - 4.6, y0 + 1.6, z0 + .06), -.9, -.62 + 0 * i, .62, i * .32 - 1.6, i * .32 - 1.32, -.5, .08, WD, .7)
        B((x0 + 4.9, y0 + 2.2, z0), .5, -.9, .9, -.2, .2, .42, .48, WD, .5); [B((x0 + 4.9, y0 + 2.2, z0), .5, q - .05, q + .05, -.15, .15, -.4, .42, WD, .5) for q in (-.7, .7)]; B((x0 - 2.6, y0 + 5.0, z0), .4, -.05, .05, -.05, .05, -.4, 1.7, WD, .3); B((x0 - 2.6, y0 + 5.0, z0), .4, -.9, .9, -.04, .04, 1.5, 1.6, WD, .3)
        for i in range(5): B((x0 - 2.6, y0 + 5.0, z0), .4, -.8 + i * .34, -.56 + i * .34, -.05, .05, .75, 1.5, CO, rng.random())          # towels
        folk([(x0 - 6.8, y0 + .6), (x0 - 5.9, y0 - .4), (x0 + 5.4, y0 - 1.4), (x0 + 3.4, y0 + 5.6)], 142, {"stand": 2, "photo": 1}, "hotpot_dry")
    s = spot(268, 736, 9.5)
    if s:
        log["old sheepfold"] = s; x0, y0 = s; a = np.linspace(.35, 6.0, 40); wall(np.c_[x0 + 8 * np.cos(a), y0 + 7 * np.sin(a)]); wall([(x0 - 7.6, y0 + .5), (x0 + 1.5, y0 + .2), (x0 + 1.8, y0 - 6.4)]); wall([(x0 + 7.8, y0 + 2.4), (x0 + 13, y0 + 5)])
        n = 16; a, r = rng.uniform(0, 6.28, n), 5.6 * np.sqrt(rng.random(n)); P = np.c_[x0 + r * np.cos(a), y0 + r * np.sin(a)]; P = P[K.poisson(P[:, 0], P[:, 1], 1.1)]; sh = next(c for c in bpy.data.collections if c.name.startswith("IS_SHEEP")); A.scatter("is_sheep_fold", MAIN, sh, np.c_[P, hz(P[:, 0], P[:, 1]) - .02], rng.uniform(0, 6.28, len(P)), rng.uniform(.9, 1.05, len(P)), rng.integers(0, 3, len(P)))
    # riding party on the old track: horse, rider, a loose herd behind
    hs = [o for o in horse.objects if o.type == "MESH"] or list(horse.all_objects); me = hs[0].data; co = np.array([v.co[:] for v in me.vertices]); mw = np.array(hs[0].matrix_world); co = co @ mw[:3, :3].T + mw[:3, 3] * [0, 0, 1]; ax = int(np.ptp(co[:, 1]) > np.ptp(co[:, 0])); mid = (co[:, ax].max() + co[:, ax].min()) / 2; hd = 1 if co[co[:, ax] > mid, 2].max() > co[co[:, ax] < mid, 2].max() else -1; back = float(co[np.abs(co[:, ax] - mid) < .15, 2].max()); face_ = math.atan2(hd * (ax == 1), hd * (ax == 0)); print("[is] horse faces", round(face_, 2), "back", round(back, 2))
    q = K.resample(np.array([(230., 726), (240, 716), (247, 704), (246, 692), (240, 680), (238, 668)]), 3.6); d = A.nrm(np.gradient(q, axis=0)); n = min(len(q), 13); q, d = q[:n], d[:n]; off = rng.normal(0, .5, (n, 2)); q = q + off; ok = T.L.stream(q[:, 0], q[:, 1]) < .6; q, d = q[ok], d[ok]; yw = np.arctan2(d[:, 1], d[:, 0]) - face_; A.scatter("is_ridinghorses", MAIN, horse, np.c_[q, hz(q[:, 0], q[:, 1]) - .02], yw, np.ones(len(q)), rng.integers(0, 4, len(q)))
    pp.crowd([(a, b, h1(a, b) + back - .10) for a, b in q[:9]], [tuple(e) for e in d[:9]], "is", 143, "sit", 1, MAIN, name="is_ppl_riders"); _c.setdefault("taken", []).extend([(a, b, 1.6) for a, b in q])
    # rim walk: gravel path, posts and rope, a deck with a railing over the drop, cairns, hikers
    y = np.arange(664, 804, 2.0); x = y * TAN - 6.5 / math.cos(math.radians(22.5)) + 1.6 * fbm(y / 14, y * 0, 3, 941); z = hz(x, y); L_ = np.c_[x, y]; ok = (T.L.stream(x, y) < .5) & (T.L.river(x, y) > 6)
    for i in range(0, len(y) - 1):
        if ok[i] and i % 2 == 0: B((x[i], y[i], z[i]), 0, .75, .85, -.05, .05, -.3, .95, WD, .5)
        if not ok[i]: an = math.atan2(y[i + 1] - y[i], x[i + 1] - x[i]) - math.pi / 2; zb = max(z[max(i - 3, 0):i + 4]) + .25; [B((x[i], y[i], zb), an, -.6, .6, j * .4 - .05, j * .4 + .30, 0, .07, WD, .6) for j in range(6)]; [B((x[i], y[i], zb), an, sd * .62 - .03, sd * .62 + .03, 0, 2.2, .9, .97, WD, .6) for sd in (-1, 1)]; [B((x[i], y[i], zb), an, sd * .62 - .04, sd * .62 + .04, 0, .08, -1.2, .95, WD, .6) for sd in (-1, 1)]
    for a_ in range(3):
        if ok[a_ * 24 + 8]:
            i = a_ * 24 + 8; o = (x[i] + 1.2, y[i], z[i] + .35); B(o, math.radians(-22.5), -1.6, 3.2, -3.0, 3.0, -.12, 0, WD, .7); [B(o, math.radians(-22.5), 3.12, 3.2, j - .04, j + .04, 0, 1.1, ME) for j in np.arange(-3, 3.1, 1)]; B(o, math.radians(-22.5), 3.1, 3.22, -3, 3, 1.06, 1.12, WD, .5); B(o, math.radians(-22.5), 3.14, 3.18, -3, 3, .5, .54, ME); [B(o, math.radians(-22.5), -1.6, 3.2, j, j + .05, 1.06, 1.12, WD, .5) for j in (-3, 2.95)]; [B(o, math.radians(-22.5), u - .1, u + .1, j - .1, j + .1, -4, -.12, WD, .2) for u in (-1.4, 2.6) for j in (-2.8, 2.8)]
            c, s_ = math.cos(math.radians(-22.5)), math.sin(math.radians(-22.5)); P = [(o[0] + c * u - s_ * v, o[1] + s_ * u + c * v, o[2]) for u, v in ((2.5, -2), (2.6, -.6), (2.4, 1.1), (1.2, 2.2), (.2, -1.4))]; pp.crowd(P, [(1, -.4)] * 5, "is", 144 + a_, {"photo": 2, "stand": 2, "wave": 1}, 1, MAIN, name=f"is_ppl_rimdeck_{a_}"); log[f"rim deck {a_}"] = o[:2]
    i = np.arange(3, len(y) - 2, 5); i = i[ok[i]]; folk([(x[j] + rng.normal(0, .3), y[j] + rng.normal(0, .8)) for j in i for _ in range(2)], 150, "walk", "rimwalk")
    for a, b in ((250, 722), (238, 700), (252, 686), (276, 748), (292, 772), (240, 664)):          # cairns
        n = 26; k = np.arange(n); r = .62 * (1 - k / n) + .05; an = k * 2.4; stones.append(np.c_[a + r * np.cos(an) * .8, b + r * np.sin(an) * .8, h1(a, b) + .05 + k * .058, .30 - .006 * k])
    st = np.concatenate(stones); A.scatter("is_drystone", MAIN, c_rock, st[:, :3], rng.uniform(0, 6.28, len(st)), st[:, 3], rng.integers(0, NR, len(st)), rng.normal(0, .35, (len(st), 2))); H.a.build("is_eastrim", mats(), MAIN); print("[is] east rim", {k: tuple(round(q) for q in v) for k, v in log.items()}, "stones", len(st))


def cover(rng):
    lf = A.leaf_material("is_heathleaf", [(0, (.22, .060, .020)), (.12, (.25, .13, .028)), (.26, (.20, .19, .035)), (.50, (.12, .20, .032)), (.76, (.070, .150, .025)), (1, (.20, .26, .05))], trans=.3); gb = A.leaf_material("is_tussockblade", [(0, (.10, .12, .035)), (.35, (.20, .20, .065)), (.7, (.34, .29, .12)), (1, (.42, .36, .19))], trans=.35)
    lu = A.leaf_material("is_lupinbloom", [(0, (.17, .11, .58)), (.5, (.27, .17, .72)), (.8, (.46, .30, .80)), (1, (.06, .12, .035))], trans=.3); ms = simple("is_mossdome", (.10, .14, .04), .95, .5, [(.10, .14, .035), (.15, .17, .05), (.07, .10, .03), (.19, .17, .08)], scale=4.0); sn = MT.rock("is_tilestone", .25, scale=.4); lv = simple("is_lavastone", (.022, .021, .023), .7, .7, [(.012, .012, .014), (.030, .028, .029), (.022, .021, .023), (.055, .040, .036)], scale=2.0); mo = moss_mat(); M_ = [lf, gb, lu, mo, sn, lv, mo]; c = {}
    for k, nm in enumerate(("heath", "bog", "stony", "lupin", "lava", "moss")):
        c[nm] = bpy.data.collections.new("is_src_tile_" + nm); c[nm].use_fake_user = True
        for i in range(4):
            Ls = dict(heath=[dict(n=330, kind="leaf", h=(.16, .42), r=.32, mat=0, k=32, leaf=.060, clump=22, tone=(0, .75)), dict(n=60, kind="dome", h=(.1, .28), r=.42, mat=3), dict(n=26, kind="stone", h=(.1, .3), r=.30, mat=4), dict(n=90, kind="blade", h=(.2, .5), r=.16, mat=1, k=14)],
                      bog=[dict(n=300, kind="blade", h=(.35, .85), r=.30, mat=1, k=22, clump=12), dict(n=110, kind="dome", h=(.12, .34), r=.42, mat=3), dict(n=60, kind="leaf", h=(.12, .3), r=.25, mat=0, k=10, leaf=.10)],
                      stony=[dict(n=130, kind="stone", h=(.1, .3), r=.28, mat=4, spread=.11), dict(n=90, kind="dome", h=(.08, .22), r=.38, mat=3), dict(n=70, kind="leaf", h=(.1, .3), r=.25, mat=0, k=9, leaf=.11), dict(n=60, kind="blade", h=(.15, .4), r=.14, mat=1, k=12)],
                      lupin=[dict(n=430, kind="leaf", h=(.45, .95), r=.13, mat=2, k=12, leaf=.10, tone=(0, .85), spread=.08), dict(n=300, kind="leaf", h=(.25, .55), r=.30, mat=0, k=8, leaf=.17, tone=(.7, .9), spread=.08)],
                      lava=[dict(n=250, kind="stone", h=(.1, .3), r=.40, mat=5, spread=.12), dict(n=36, kind="skin", h=(.10, .26), r=.7, mat=6, hole=-.10, res=.20)],
                      moss=[dict(n=300, kind="skin", h=(.08, .30), r=.62, mat=6), dict(n=60, kind="stone", h=(.1, .3), r=.30, mat=4), dict(n=60, kind="blade", h=(.15, .4), r=.14, mat=1, k=10), dict(n=40, kind="leaf", h=(.1, .25), r=.25, mat=0, k=12, leaf=.07)])[nm]
            K.tile(f"is_tile_{nm}_{i}", c[nm], M_, 9.0, 40 + k * 10 + i, Ls)
    st = 7.4; x, y = np.meshgrid(np.arange(-300, 440, st), np.arange(70, 1190, st)); x = (x + (np.arange(x.shape[0])[:, None] % 2) * st / 2 + rng.uniform(-1.4, 1.4, x.shape)).ravel(); y = (y + rng.uniform(-1.4, 1.4, y.shape)).ravel()
    ok = (T.edge_in(x, y) > 5.5) & (T.edge_out(x, y) > 5.5) & (np.hypot(x, y) < 1192) & (T.L.road(x, y) > 4.2) & (T.L.river(x, y) > 3.5) & (T._rv(x, y) > 13) & (T.shore(x, y)[0] > 30) & (T._fj(x, y) > 10) & (T._pool(x, y)[0] < -3.5) & (T._lag(x, y) > 5) & (SL(x, y) < .62) & (hz(x, y) < 96) & (T._gl(x, y) > 96) & (np.hypot(x - T.GEYSER[0], y - T.GEYSER[1]) > 17) & (np.hypot(x - 112, y - 398) > 16) & (np.hypot(x - T.CRATER[0], y - T.CRATER[1]) > 30) & (np.hypot(x - 196, y - 762) > 32)
    for a, b, r in ((56, 338, 30), (84, 474, 27), (330, 938, 21), (38, 812, 17), (104, 806, 0), *_c.get("taken", [])): ok &= np.hypot(x - a, y - b) > r + (1.2 if r < 12 else 0)
    ok &= T._lv(x, y) > 12; x, y = x[ok], y[ok]; w = wetness(x, y); rk = rockiness(x, y); lp = purple(x, y); fr, rh, lm = T.fresh(x, y), T.rhyo(x, y), lime(x, y); kind = np.where(fr > .5, 4, np.where(rh > .45, -1, np.where(lp > .5, 3, np.where((lm > .5) & (rk < .8), 5, np.where(rk > .55, 2, np.where(w > .5, 1, 0)))))); skip = rng.random(len(x)) < .10
    nrm = np.stack([-(hz(x + 3, y) - hz(x - 3, y)) / 6, -(hz(x, y + 3) - hz(x, y - 3)) / 6], 1)
    for i, nm in enumerate(("heath", "bog", "stony", "lupin", "lava", "moss")):
        k = (kind == i) & ~skip; tl = np.stack([np.arctan(-nrm[k, 1]) * -1, np.arctan(nrm[k, 0])], 1) * [-1, 1]; yaw = 0 * x[k]; A.scatter(f"is_cover_{nm}", MAIN, c[nm], np.c_[x[k], y[k], hz(x[k], y[k]) - .03], yaw, rng.uniform(.92, 1.12, k.sum()), rng.integers(0, 4, k.sum()), np.stack([np.arctan(-nrm[k, 1]), np.arctan(nrm[k, 0])], 1)); print("[is] cover", nm, int(k.sum()))
    # rock ribs and loose blocks where the ground is bare, scree under the ridge
    n = 9000; x, y = rng.uniform(-300, 440, n), rng.uniform(80, 1185, n); s = np.clip(rng.lognormal(-.1, .65, n), .4, 4.5); rk = rockiness(x, y); ok = (T.edge_in(x, y) > 2 + s) & (T.edge_out(x, y) > 2 + s) & (np.hypot(x, y) < 1190) & (T.L.road(x, y) > 2 + s) & (T._rv(x, y) > 8) & (T.shore(x, y)[0] > 26) & (T._fj(x, y) > 8) & (T._gl(x, y) > 92) & (T._pool(x, y)[0] < 0) & (T._lag(x, y) > 2) & (rng.random(n) < sm(.35, .75, rk) * .55) & (np.hypot(x - 196, y - 762) > 32) & np.all([np.hypot(x - a, y - b) > r + 1 for a, b, r in [(0, 0, 1)] + _c.get("taken", [])], 0); s = s * np.interp(SL(x, y), [.2, .8], [.8, 1.2])
    A.scatter("is_groundrocks", MAIN, c_rock, np.c_[x, y, hz(x, y) - s * .26][ok], rng.uniform(0, 6.28, ok.sum()), s[ok], rng.integers(0, NR, ok.sum()), rng.normal(0, .3, (ok.sum(), 2))); print("[is] ground rocks", int(ok.sum()))


FIELDS = [(38, 812, 30), (106, 808, 30), (-135, 450, 40), (100, 625, 34), (150, 748, 24), (-150, 520, 26), (-96, 400, 24), (150, 592, 26), (186, 716, 22), (-196, 566, 24), (64, 366, 20)]
def purple(x, y):
    """lupins: drifts beside the roads and round the church"""
    q = 1.15 * fbm(x / 78, y / 78, 4, 901) + .35 * fbm(x / 20, y / 20, 4, 902) + .26 * np.exp(-(T.L.road(x, y) / 14)**2) + .30 * np.exp(-(np.hypot(x - T.CHURCH[0], y - T.CHURCH[1]) / 60)**2); return sm(.30, .42, q) * (1 - T.fresh(x, y)) * (1 - T.rhyo(x, y)) * (1 - fields(x, y)) * sm(42, 64, np.hypot(x - T.VENT[0], y - T.VENT[1])) * (T.shore(x, y)[0] > 26)


def lime(x, y):
    """woolly fringe moss: on old lava, on slopes, and always as a bright seam round the new lava"""
    f = T.fresh(x, y); q = 1.1 * fbm(x / 105 + 5, y / 105, 4, 931) + .35 * fbm(x / 24, y / 24, 4, 933) + .30 * T.lavamask(x, y) + .30 * sm(.18, .45, SL(x, y)); d = np.minimum.reduce([r(x, y) - w for r, w in T._fresh]); q = np.maximum(q, .55 * sm(26, 6, d + 8 * fbm(x / 14, y / 14, 4, 932)))
    return sm(-.02, .20, q) * (1 - f) * (1 - T.rhyo(x, y)) * (1 - fields(x, y)) * (T.shore(x, y)[0] > 24)


def fields(x, y):
    """home fields: the only lawn-green ground"""
    return np.maximum.reduce([sm(r + 9, r - 5, np.hypot(x - a, y - b) + 9 * fbm(x / 22, y / 22, 4, 924)) for a, b, r in FIELDS] + [sm(1.2, -1.2, np.maximum(np.abs(_yard(x, y, q)[0]) - 18, np.abs(_yard(x, y, q)[1] - 29.7) - 15) + 1.2 * fbm(x / 9, y / 9, 3, 925)) if q[3] else sm(20, 9, np.hypot(x - q[0], y - q[1]) + 7 * fbm(x / 22, y / 22, 4, 924)) for q in _c.get("steads", [])]) * sm(.55, .25, SL(x, y))


def wetness(x, y):
    return np.clip(.75 * T.L.stream(x, y) + sm(22, 4, -T._pool(x, y)[0]) + sm(.12, .34, fbm(x / 48, y / 48, 5, 921)) * (SL(x, y) < .22), 0, 1)


def rockiness(x, y):
    return np.clip(sm(.30, .62, SL(x, y) + .12 * fbm(x / 8, y / 8, 4, 922)) + sm(.16, .40, fbm(x / 52 + 9, y / 52, 5, 73)) * .9 + T.lavamask(x, y) * .55 + sm(60, 84, hz(x, y) + 9 * fbm(x / 25, y / 25, 4, 923)) * (T._gl(x, y) < 260), 0, 1)


def everything(ctx):
    init(ctx); rng = np.random.default_rng(404); an = {c.name.split(".")[0]: c for c in bpy.data.collections if c.name.startswith(("IS_HORSE", "IS_SHEEP"))}; sheep, horse = an["IS_SHEEP"], an["IS_HORSE"]
    bad = []; only = [a[5:] for a in sys.argv if a.startswith("only=")]
    for nm, f in (("waters", waters), ("town", town), ("sheep pen", lambda r: sheep_pen(r, sheep)), ("turf village", turf_village), ("farms, herds", lambda r: farms(r, sheep, horse)), ("steam country", steam_country), ("ice lagoon", ice_lagoon), ("wreck, lighthouse, camp, cabins", beach_and_cliff), ("eruption", eruption), ("farmsteads", lambda r: steads(r, sheep)), ("roads, traffic", network), ("east rim", lambda r: east_rim(r, horse)), ("ground cover", cover)):
        if only and nm.split(",")[0] not in only: continue
        try: f(rng)
        except Exception: bad.append(nm); traceback.print_exc()
        lap("fill: " + nm)
    if bad: print("[is] FAILED PLACES:", bad, flush=True)
    return bad
