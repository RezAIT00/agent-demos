"""Egypt's giants in the cut faces: the quarry of Tura and a sunken temple (entry face), a crystal cavern (exit face), the hall of Khufu's ships and a salt cavern of Siwa (rim)."""
from common import *
import deepmap as D, bigkit as K
from deep import mats2, lamps, torch, steps, ladder, pot, hz
def mats3(side):
    m = mats2(side)
    g = mat("eg_big_crystal"); p = g.pos(); n = g.noise(p * (1., 1., .3), .7, 5, .6); c = g.mix((.58, .66, .68), (.94, .95, .92), n.ss(.3, .7)); m["crystal"] = g.out(g.adds(g.bsdf(c, .09, g.bump(n, .02, .5), Specular_IOR_Level=.7), g.shader("Emission", Color=(.55, .80, .92, 1), Strength=n.ss(.40, .72) * .16)))
    g = mat("eg_big_salt"); p = g.pos(); n, n2 = g.noise(p, .4, 6, .62), g.noise(p, 3.2, 5, .7); c = g.mix((.70, .60, .55), (.95, .925, .90), n.ss(.32, .60)); c = g.mix(c, (.66, .42, .34), g.noise(p * (1., 1., 4.), .5, 4, .6).ss(.60, .74) * .5); m["salt"] = g.out(g.adds(g.bsdf(c, .42, g.bump(n2 + n * .5, .10, .8)), g.shader("Emission", Color=(1., .90, .84, 1), Strength=.035)))
    g = mat("eg_big_brine"); p = g.pos(); n = g.noise(p, .6, 4, .55); m["brine"] = g.out(g.adds(g.bsdf((.05, .34, .33), .04, g.bump(n, .02, .3), Specular_IOR_Level=.6), g.shader("Emission", Color=(.10, .75, .70, 1), Strength=g.noise(p, .05, 3, .5).ss(.3, .7) * .5)))
    return m
def start(k, ext, depth, seed, step=1.):
    f = next(q for q in D.DEEP if q["kind"] == k); d = K.Big(f, mats3(f["side"])); B = D.BIG[k]; d.hollow(ext, B["n"], depth, seed, B["b"], step); return d, np.random.default_rng(seed)
def folk(d, r, n, x, y, z=None, lift=.1):
    for _ in range(n * 3):
        if n <= 0: break
        a, b = r.uniform(*x), r.uniform(*y); q = d.floor(a, b) if z is None else z; c = d.ceil(a, b)
        if q is None or c is None or c - q < 2.6: continue
        d.man(a, b, max(q, d.floor(a, b)) + lift); n -= 1
def big_lamps(d, P, e, col=(1., .76, .46), so=1.6):
    for x, y, z in P:
        c = d.ceil(x, y); z = z if c is None else min(z, c - 1.2); d.lamp((x, y, z), e, col, so)
def boat(d, x, y, z, L=6.4, lit=True):
    t = np.linspace(-1, 1, 17); hw = L * .135 * np.clip(1 - np.abs(t) ** 2.6, 0, 1) ** .7 + .04; s = np.linspace(-1.4, 1.4, 7); d.b.grid(np.stack([np.stack([np.full(7, x + L / 2 * q), y + w * np.sin(s), z - .1 + .75 - .75 * np.cos(s) + .6 * abs(q) ** 3], 1) for q, w in zip(t, hw)]), d.m["wood"], smooth=False); d.box((x + L * .38, y, z + 1.1), (.26, .26, .34), "lamp"); lit and d.lamp((x + L * .38, y - .3, z + 1.6), 1400); [d.man(x + k, y, z + .2, a) for k, a in ((-.9, 90), (.8, 270))]
def tura(C, ST):
    d, r = start("tura", (-122, 128, -106, -76), 36., 51); F = lambda x, y, e=-104.: e if d.floor(x, y) is None else d.floor(x, y)
    for x in (-64, -38, -12, 15, 41, 64):                                                                                # square pillars the quarrymen left standing, with the marks of the benches
        for y in (10., 24.):
            a, b = d.ceil(x, y), d.floor(x, y)
            if a is None: continue
            w = r.uniform(5.4, 7.2); d.box((x + r.normal(0, 1.4), y, (a + b) / 2), (w, w, a - b + 3.), "stone", r.normal(0, .06), bev=.35); [d.box((x, y, q), (w + 1.1, w + 1.1, .5), "stone", bev=.12) for q in np.arange(b + 3.4, a - 2, 5.1)]
    for x in np.arange(-72, 73, 9.): h = r.uniform(2.5, 13.); d.box((x, 31., F(x, 28.) + h / 2), (9.6, 11., h + 1.), "stone", r.normal(0, .03), bev=.25); d.box((x + 2., 25., F(x, 25.) + h * .22), (7., 6., h * .45), "stone", r.normal(0, .05), bev=.2)
    z = F(-12, 5.) + 1.; d.b.tube([(-33, 5.2, z + 1.6), (-31, 5.2, z + 1.6), (3, 5.2, z + 1.3), (7.4, 5.2, z + 1.3)], [2.25, 2.2, 1.55, .03], 4, d.m["red"]); [d.box((x, 5.2, z - .3), (.7, 4.6, .6), "wood") for x in np.arange(-32, 2, 3.4)]; d.box((-14, 5.2, z - .75), (40, 3.4, .35), "wood"); folk(d, r, 22, (-34, 24), (1.6, 3.6)); d.tube([(7, 5.2, z), (15, 3.4, z - .1), (25, 2.8, z - .2)], .07, "linen", 5)
    for x, y in ((34, 4.6), (52, 5.2), (-52, 4.4), (-70, 6.)): z = F(x, y); d.box((x, y, z + 1.45), (3.4, 2.1, 1.9), "stone", bev=.08); d.box((x, y, z + .3), (4.6, 1.9, .35), "wood"); d.tube([(x + 2.2, y, z + .5), (x + 9., y, z + .9)], .05, "linen", 4); [d.man(x + 3. + .95 * i, y + (.5 if i % 2 else -.5), z + .1, 90) for i in range(6)]
    k = F(28, 16.); d.shared(C, "eg_big_tura_king", ST["seated_v"], ST["seated_t"], "stone", [(28, 17., k, 1.75, 0.)]); d.scaffold(21.5, 34.5, 12.4, k, k + 13.6, "wood", "wood", 3.2, 3.)
    for x, y, n in ((70, 8, 9), (-24, 14, 7), (4, 15, 8), (-44, 13, 6)): z = F(x, y); [d.box((x + 2.5 * (i % 3) + r.normal(0, .1), y, z + .7 + 1.4 * (i // 3)), (2.3, 1.6, 1.36), "stone", r.normal(0, .05), bev=.07) for i in range(n)]
    folk(d, r, 42, (-74, 74), (1.8, 20)); [d.man(x, r.uniform(1.8, 5), -101.9) for x in (-112, -104, -97, -88)]; big_lamps(d, [(x, y, F(x, y) + 11.) for x, y in ((-66, 5), (-42, 13), (-22, 6), (2, 14), (27, 7), (50, 13), (68, 5))], 7800); big_lamps(d, [(-98, 4., -97.4)], 1500)
    d.fine(); d.rocks(170, r, (-76, 76), (1.6, 24), "stone", (.2, 1.1)); [ladder(d, x, y, F(x, y), F(x, y) + h) for x, y, h in ((-58, 6.4, 8), (19, 6.4, 9), (46, 20, 7))]; [torch(d, x + s_ * 3.6, 6.3, F(x, 6.) + 3.2) for x in (-64, -38, -12, 15, 41, 64) for s_ in (-1, 1)]; [pot(d, r.uniform(-72, 72), r.uniform(1.8, 9), F(0, 4), r.uniform(.6, 1.2)) for _ in range(40)]; d.fine()
    return d.finish(C, "eg_big_tura", "eg", {"stoop": 3, "stand": 3, "talk": 1, "squat": 1}, 71)
def temple(C, ST):
    d, r = start("temple", (-153, 98, -238, -170), 42., 53, 1.15); W = -222.; d.water(W, "lake", (.7, 48.), 1.5); zb = -188.
    d.box((0, 36, -209), (118, 5., 46), "stone", bev=.5); d.box((0, 33.6, zb + 1.6), (122, 7.5, 2.8), "stone", bev=.5); d.tube([(-59, 33.2, zb - .4), (59, 33.2, zb - .4)], .8, "stone", 10); d.wall((-57, 33.3, -197.5), (114, 0, 0), (0, 0, 7.4), "back", (9, 1), (24, 3), True)
    [d.wall((x - 5.2, 33.35, -219), (10.4, 0, 0), (0, 0, 17.), "left", (1.4, 1.6), (4, 5), True) for x in (-31.5, 31.5, -56, 56)]; d.box((0, 33.6, -211), (9., .7, 21), "window"); [d.box((x, 32.6, -210), (2.6, 3., 24), "stone", bev=.2) for x in (-6., 6.)]; d.box((0, 32.4, -197.4), (17, 3.6, 3.), "stone", bev=.25); d.b.tube([(-1.6, 30.6, -197.4), (1.6, 30.6, -197.4)], 1.4, 18, d.m["gold"])
    d.shared(C, "eg_big_colossus", ST["seated_v"], ST["seated_t"], "stone", [(x, 27., -229.5, k, a) for x, k, a in ((-46.5, 3.5, .0), (-18.5, 3.5, .0), (18.5, 3.5, .0), (46.5, 3.5, .0))])
    for i, (x, y, h) in enumerate(((-72, 13, 21), (-58, 15, 30), (-33, 11, 13), (33, 11, 27), (58, 15, 9), (72, 13, 24))):                                    # what is left of the colonnade
        c = d.ceil(x, y); top = min(-226 + h + 6., (c or -190) - 3.); d.cyl((x, y, -235), (x, y, top), 2.5, 2.25, "stone", 22); [d.cyl((x, y, q), (x, y, q + .5), 2.62, 2.62, "stone", 22) for q in np.arange(-221, top - 1, 4.6)]
        if h > 20: d.cyl((x, y, top - .2), (x, y, top + 3.2), 2.3, 3.9, "stone", 22); d.cyl((x, y, top - 1.3), (x, y, top - .5), 2.55, 2.55, "blue", 22); d.box((x, y, top + 3.9), (5.2, 5.2, 1.4), "stone", bev=.2)
    for x, y, a in ((-45, 7, .3), (-26, 6, 1.2), (44, 6.5, -.5), (50, 9, .9), (24, 5, .2)): c_, s_ = math.cos(a), math.sin(a); d.cyl((x - 2 * c_, y - 2 * s_, W + .5), (x + 2 * c_, y + 2 * s_, W + .7), 2.3, 2.3, "stone", 20)
    d.b.tube([(-11, 13, -234), (-11, 13, -198), (-11, 13, -195)], [1.9, 1.25, .02], 4, d.m["red"]); d.b.tube([(11, 13, -234), (11.4, 13, -212), (11.6, 13, -211.4)], [1.9, 1.5, 1.2], 4, d.m["red"]); d.b.tube([(14, 8, -221.6), (30, 9.5, -221.2), (32.6, 9.7, -221.2)], [1.4, 1.2, .02], 4, d.m["red"])
    d.box((0, 16.5, W - .3), (7.6, 32, 2.2), "stone", bev=.12); [d.box((x, y, W + 1.4), (1.6, 3.4, 1.5), "granite", bev=.3) for x in (-3., 3.) for y in (4, 10, 16, 22)]; [d.man(r.uniform(-2, 2), y, W + .85) for y in np.linspace(3, 30, 17)]; steps(d, (-148, -197), (-92, -221), 1.2, 6.); [d.man(x, 3.4, -197 - 24 / 56 * (x + 148) + .2) for x in np.linspace(-144, -98, 9)]
    for x, y, L in ((-52, 5, 9.), (28, 4, 7.), (62, 6, 8.), (-24, 17, 7.)): boat(d, x, y, W, L)
    [d.pillar(x, y, q, "lime") for x, y, q in ((-80, 9, 3.2), (82, 8, 3.6), (76, 22, 2.8))]; d.drips(150, r, (-84, 84), (1.8, 26), "lime", (2.5, 17.), .1, W); big_lamps(d, [(-60, 9, -200), (-31, 17, -204), (0, 19, -201), (31, 17, -204), (60, 9, -200)], 13000, (1., .74, .46), 2.4); big_lamps(d, [(-34, 24, W + 2.4), (0, 27, W + 6), (34, 24, W + 2.4)], 9000, (1., .60, .26)); big_lamps(d, [(-66, 4, W + 3), (66, 4, W + 3)], 7500, (.40, .92, .95)); lamps(d, [(x, 3., -197 - 24 / 56 * (x + 148) + 5.) for x in (-134, -112)], 900)
    d.fine(); d.rocks(60, r, (-80, 80), (2, 22), "stone", (.5, 2.2), W); [torch(d, x, 31., -212) for x in (-8.2, 8.2)]; d.fine()
    return d.finish(C, "eg_big_temple", "eg", {"stand": 3, "talk": 1}, 72)
def crystal(C, ST):
    d, r = start("crystal", (-134, 128, -220, -146), 34., 57); d.water(-214.6, "lake", (.7, 40.), 1.5); n = 0
    for i in range(420):
        if n > 135: break
        x, y = r.uniform(-80, 80), 2.2 + 24 * r.random() ** 1.2; a, b = d.ceil(x, y), d.floor(x, y)
        if a is None or a - b < 9: continue
        up = r.random() < .62; L = min(float(r.lognormal(2.75, .45)), 34.); th, ph = r.uniform(.15, 1.15), r.uniform(0, 6.283); v = np.array([math.sin(th) * math.cos(ph), .55 * math.sin(th) * math.sin(ph), math.cos(th) * (1 if up else -1)]); p = np.array([x, y, b - .8 if up else a + .8]); q = p + v * L
        if q[1] < 1.2 or abs(q[0]) > 84: continue
        d.prism(p, q, .28 + L * r.uniform(.022, .060), "crystal"); n += 1
        for _ in range(int(r.integers(1, 4))): w = v + r.normal(0, .22, 3); w /= np.linalg.norm(w); l = L * r.uniform(.25, .6); e = p + w * l; e[1] > 1. and d.prism(p + r.normal(0, .5, 3) * (1, .6, .2), e, .15 + l * .035, "crystal")
    folk(d, r, 16, (-60, 60), (2, 12)); big_lamps(d, [(-62, 9, -203), (-34, 14, -199), (-4, 9, -198), (26, 14, -199), (56, 9, -203)], 15000, (1., .92, .80), 2.); big_lamps(d, [(-18, 21, -211), (42, 20, -211), (-50, 20, -211)], 7000, (.55, .85, 1.)); big_lamps(d, [(-100, 1.2, -192), (96, 1.1, -174), (18, 1., -164)], 700, (.8, .95, 1.), .5)
    for P in ([(-78, -204), (-104, -194), (-130, -199)], [(72, -192), (98, -176), (124, -181)], [(10, -186), (22, -168), (16, -150)]):                                    # veins full of crystals
        P = np.array(P, float)
        for t in np.linspace(.05, .92, 60): k = min(int(t * 2), 1); c = P[k] + (P[k + 1] - P[k]) * (t * 2 - k); L = (1 - t * .8) * r.uniform(1., 2.8); a = r.uniform(0, 6.283); d.prism((c[0] - L * .5 * math.cos(a), 1.9, c[1] - L * .5 * math.sin(a)), (c[0] + L * .5 * math.cos(a), r.uniform(.7, 1.6), c[1] + L * .5 * math.sin(a)), .16 + .08 * L, "crystal", 6)
    d.fine()
    for _ in range(900):
        x, y = r.uniform(-82, 82), r.uniform(1.4, 26); up = r.random() < .7; b = d.floor(x, y) if up else d.ceil(x, y)
        if b is None: continue
        v = np.array([r.normal(0, .5), r.normal(0, .5), 1. if up else -1.]); L = r.lognormal(.1, .6); d.prism((x, y, b - .2 * v[2]), np.array([x, y, b]) + v * L, .06 + .07 * L, "crystal", 6)
    d.rocks(60, r, (-80, 80), (1.6, 20), "lime", (.3, 1.8)); [d.box((x, y, d.floor(x, y) + .8), (.3, .3, 1.6), "yellow") for x, y in ((-40, 5), (-12, 6), (20, 5), (44, 6)) if d.floor(x, y) is not None]; d.fine()
    return d.finish(C, "eg_big_crystal", "eg", {"stand": 3, "talk": 2, "squat": 1}, 73)
def ship(d, x, y, z, L=44., half=False):
    """Khufu's ship on its cradle: long hull of cedar, papyrus-bud posts, cabin, oars. half = still being put together"""
    t = np.linspace(-1, 1, 49); t = t if not half else t[(t > -.55) & (t < .72)]; s = np.linspace(-1.3, 1.3, 11); hw = 2.95 * np.clip(1 - np.abs(t) ** 2.5, 0, 1) ** .8 + .10; sh = 4.4 * np.abs(t) ** 3.1; dp = 1.8 * np.clip(1 - np.abs(t) ** 3., 0, 1) + .22
    P = np.stack([np.stack([np.full(11, x + L / 2 * a), y + w * np.sin(s) / math.sin(1.3), z + 2.4 + q + e * (1 - np.cos(s)) / (1 - math.cos(1.3)) - e], 1) for a, w, q, e in zip(t, hw, sh, dp)]); d.b.grid(P, d.m["wood"], smooth=True); d.b.grid(P[:, ::-1] + (0, 0, .06), d.m["wood"], smooth=True); [d.b.tube(P[:, k] + (0, -.03 if k < 5 else .03, 0), .055, 4, d.m["dark"]) for k in (1, 3, 7, 9)]; [d.b.tube(P[:, k] + (0, 0, .05), .16, 6, d.m["wood"]) for k in (0, 10)]
    for a in np.linspace(-.72, .72, 13): d.box((x + L / 2 * a, y, z + .6 + 2.6 * abs(a) ** 3.1), (.4, 4.4 * (1 - abs(a) ** 2.5) + 1., 1.2 + 5 * abs(a) ** 3.1), "stone" if half else "iron", bev=.04)
    if half: [d.b.tube(P[i] + (0, 0, .1), .09, 5, d.m["wood"]) for i in range(1, len(t), 2)]; return
    k = 26; d.b.grid(np.stack([P[2:-2, 1] + (0, .1, .02), P[2:-2, -2] + (0, -.1, .02)], 1), d.m["wood"], smooth=False); zt = z + 2.5
    for sg in (-1, 1): e = x + sg * L / 2; h = z + 2.4 + 4.4; d.b.tube([(e - sg * .4, y, h - .5), (e + sg * 1.4, y, h + 1.4), (e + sg * 1.7, y, h + 4.2), (e + sg * 1.1, y, h + 6.4)], [.42, .40, .46, .30], 12, d.m["wood"]); d.b.tube([(e + sg * 1.1, y, h + 6.3), (e + sg * .8, y, h + 7.3)], [.32, .85], 14, d.m["wood"])
    d.box((x + 5, y, zt + 1.35), (9., 3.4, 2.5), "wood", bev=.06); d.box((x + 5, y, zt + 2.75), (9.8, 4., .22), "wood", bev=.06); [d.cyl((x + 5 + q, y + w, zt), (x + 5 + q, y + w, zt + 3.4), .09, .09, "wood", 6) for q in np.arange(-6.6, 6.7, 2.2) for w in (-2.1, 2.1)]; d.box((x + 5, y, zt + 3.5), (14.4, 4.8, .12), "linen"); d.box((x - 13, y, zt + 1.8), (2.2, 1.8, .12), "wood"); [d.cyl((x - 13 + q, y + w, zt - .3), (x - 13 + q, y + w, zt + 1.8), .05, .05, "wood", 5) for q in (-1, 1) for w in (-.8, .8)]
    for i in range(5):
        for w in (-1, 1): a = x - 10 - 1.9 * i; d.tube([(a + 1.4, y + w * 1.2, zt + 1.3), (a - 2.6, y + w * 4.6, zt - 1.5)], .06, "wood", 5); d.box((a - 2.9, y + w * 4.8, zt - 1.7), (.9, .1, .55), "wood", bev=.02)
def ships(C, ST):
    d, r = start("ships", (-121, 115, -95, -63), 30., 61); z0 = -91.2; d.box((0, 14., z0 - .5), (158, 27., 1.), "stone"); ship(d, -30, 8.6, z0, 44.); ship(d, 26, 19.5, z0, 42.); ship(d, 41, 7., z0, 40., True)
    for k, x in enumerate((-71, -53, -8, 4, 67)): [d.box((x + r.normal(0, .2), 22.5 + r.normal(0, .2), z0 + .75 + 1.55 * q), (11. - q * .7, 3.6, 1.5), "stone", r.normal(0, .03), bev=.14) for q in range(2 + k % 3)]          # the huge stone beams that once closed the pits, stacked along the back wall
    [d.box((8, y, -75.6), (44, .5, .7), "yellow") for y in (3., 25.)]; [d.box((x, y, (z0 - 75.9) / 2), (.7, .7, -75.9 - z0), "yellow") for x in (-13.6, 29.6) for y in (3., 25.)]; d.box((8, 14, -75.), (1.2, 23, 1.1), "yellow"); d.tube([(8, 11, -75.4), (8, 11, -80.4)], .05, "iron", 5); d.box((8, 11, -81.2), (4.4, 7., 1.5), "stone", .3, bev=.1)
    [d.box((57 + 1.05 * (i % 12), 12.4 + 3.4 * (i // 12), z0 + .75), (.55, 3., .12), "wood", r.normal(0, .04)) for i in range(36)]; [d.box((62.5, 12.4 + 3.4 * k, z0 + .4), (13.4, 1.6, .6), "iron") for k in range(3)]; d.scaffold(-52, -28, 3.6, z0, z0 + 4.6); d.scaffold(24, 58, 2.4, z0, z0 + 4.6, dx=3.4); [d.box((x, y, z0 + 1.), (2.6, 1.2, .1), "white") for x, y in ((-62, 4), (-66, 9), (2, 4), (6, 5.6), (66, 5))]
    for x, y in ((-70, 16), (-64, 21), (-57, 17)): z = z0; [d.box((x + 1.8 * (i % 2), y, z + .8 + 1.5 * (i // 2)), (1.7, 2.6, 1.4), "stone", r.normal(0, .04), bev=.06) for i in range(6)]
    folk(d, r, 48, (-74, 74), (1.6, 13), z0); [d.man(x, 3., z0 + 4.5) for x in (-49, -44, -36, -31, 29, 37, 46, 55)]; steps(d, (-116, -67), (-85, -90.6), 1.2, 5.8); [d.man(x, 3.2, -67 - 23.6 / 31 * (x + 116) + .2) for x in (-111, -105, -99, -92)]; [d.box((x, 7.6, -91 + 1.1 + q), (5.4, 1.4, .1), "wood") for x in (86, 93, 100, 107) for q in (0, 1.3, 2.6)]; [d.man(x, 2.6, -91.6) for x in (88, 96, 104)]
    [d.box((x, y, -76.8), (3., 1.2, .3), "strip") for x in np.arange(-63, 64, 18.) for y in (8., 19.)]; big_lamps(d, [(x, y, -77.6) for x, y in ((-60, 8), (-34, 15), (-8, 7), (18, 13), (44, 8), (66, 14))], 9000, (1., .84, .62)); lamps(d, [(88, 3.4, -87), (104, 3.4, -87)], 1300); lamps(d, [(-102, 3.4, -73)], 1200)
    d.fine(); [pot(d, x + r.normal(0, .3), 7.4, -91 + 1.2 + q, r.uniform(.5, .9), str(r.choice(["clay", "white", "blue"]))) for x in np.arange(84, 110, .9) for q in (0, 1.3, 2.6) if r.random() < .7]; [d.b.tube([(x + .7 * math.cos(a) * (1 + .02 * a), y + .7 * math.sin(a) * (1 + .02 * a), z0 + .1 + .02 * a) for a in np.linspace(0, 18, 40)], .06, 5, d.m["linen"]) for x, y in ((-6, 3.4), (-2, 4.6), (12, 3.6), (70, 9))]; [d.box((r.uniform(-72, 72), r.uniform(1.4, 5), z0 + .3), (.8, .5, .55), str(r.choice(["yellow", "carb", "wood"])), r.random()) for _ in range(26)]; d.fine()
    return d.finish(C, "eg_big_ships", "eg", {"stand": 3, "talk": 2, "stoop": 2, "squat": 1}, 74)
def salt(C, ST):
    d, r = start("salt", (-88, 121, -104, -78), 34., 67); W = -99.6; d.water(W, "brine", (.7, 40.), 1.5)
    for x, y, q in ((-62, 11, 3.2), (-47, 22, 4.2), (-26, 9, 2.4), (-9, 20, 4.6), (12, 8, 2.8), (31, 19, 4.), (49, 9, 3.4), (66, 17, 3.)):
        d.pillar(x, y, q, "salt", 22, rough=.16, waist=.5); [d.b.tube([(x, y, W - .6 + .5 * k), (x, y, W - .15 + .5 * k)], q * (2.7 - .5 * k), 26, d.m["salt"]) for k in range(3)]; [d.cyl((x, y, W - .5 + .5 * k), (x, y, W - .1 + .5 * k), q * (2.5 - .45 * k), q * (2.4 - .45 * k), "salt", 26) for k in range(3)]
    d.drips(210, r, (-76, 76), (1.6, 24), "salt", (1.4, 9.), .7, W)
    for _ in range(26): x, y, h = r.uniform(-74, 74), r.uniform(3, 24), r.uniform(1., 3.6); d.b.tube([(x, y, W - .6), (x, y, W + h * .45), (x, y, W + h * .85), (x, y, W + h)], [h * 1.7, h * .95, h * .32, .05], 16, d.m["salt"])
    d.box((2, 3.6, W + .35), (150, 2.8, .7), "salt", bev=.15); [d.man(r.uniform(-70, 72), r.uniform(2.6, 4.6), W + .75) for _ in range(30)]; a, b = np.array([52, 4.8, W + 1.]), np.array([84, 4.8, -96.]); d.tube([a, b], .5, "iron", 4); d.tube([a + (0, 0, .5), b + (0, 0, .5)], .42, "salt", 6); [d.cyl((x, 4.8, W), (x, 4.8, W + 1. + (x - 52) * .08), .09, .09, "yellow", 6) for x in (56, 62, 68, 74, 80)]
    for x in (84, 92, 101, 110): d.box((x, 4., -97.9), (5.2, 2.2, 1.3), "yellow" if x % 2 else "carb", bev=.12); d.b.tube([(x, 4., -97.3), (x, 4., -96.4)], [1.5, .1], 9, d.m["salt"]); [d.cyl((x + q, 2.8, -98.7), (x + q, 5.2, -98.7), .35, .35, "iron", 10) for q in (-1.6, 1.6)]
    [d.box((99, y, -99.), (40, .1, .12), "iron") for y in (3.2, 4.8)]; boat(d, -34, 6.2, W, 7.); boat(d, 24, 14, W, 7.); big_lamps(d, [(-60, 7, -89), (-34, 15, -87), (-8, 8, -87), (20, 14, -87), (46, 7, -88)], 11000, (1., .90, .78), 2.); big_lamps(d, [(-20, 25, W + 2), (38, 25, W + 2)], 7000, (.45, 1., .95)); lamps(d, [(90, 3.4, -94.4), (108, 3.4, -94.4)], 1200)
    d.fine(); [d.b.box((r.uniform(-76, 76), r.uniform(1.2, 9), W + r.uniform(.0, .5)), tuple(r.uniform(.2, .9, 3)), d.m["salt"], r.random() * 3) for _ in range(320)]; [d.tube([(x, 2.4, W + .8), (x + .9, 3.2, W + 2.4)], .03, "wood", 4) for x in np.arange(-66, 70, 9.)]; d.fine()
    return d.finish(C, "eg_big_salt", "eg", {"stoop": 3, "stand": 3, "talk": 1}, 75)
def build(C):
    ST = np.load(L.H + "/assets/statues.npz"); ONLY = os.environ.get("BIG", "").split(",") if os.environ.get("BIG") else None
    for f in (tura, temple, crystal, ships, salt):
        if ONLY is None or f.__name__ in ONLY: f(C, ST)
