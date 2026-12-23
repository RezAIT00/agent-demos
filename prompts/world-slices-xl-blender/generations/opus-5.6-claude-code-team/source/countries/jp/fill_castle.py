"""White castle on its stone base, temple with raked garden, hillside path of hundreds of red torii with its shrine."""
from fillkit import *
def slits(b, w, d, z, h, M, rng, n=None):
    for k, (ww, dd) in enumerate(((w, d), (d, w), (w, d), (d, w))): Mk = M @ rotz(k * math.pi / 2); m = n or max(2, int(ww / 2.3)); X = (np.arange(m) - (m - 1) / 2) * ww / m; P = grid3(X, -dd / 2 - .02, z + h * .52); boxes(b, P, (1.05, .06, h * .38), WIN, Mk, rng.random(len(P)) * .7 + .3); boxes(b, (P[:, None] + np.array([(-.33, -.03, 0), (0, -.03, 0), (.33, -.03, 0)])).reshape(-1, 3), (.11, .07, h * .38), PLA, Mk); boxes(b, grid3(0, -dd / 2 - .03, [z + h * .28, z + h * .76]), (ww, .10, .10), PLA, Mk)
def keep(b, M, tiers, z0, rng, gables=(1, 3), gold=True, over=1.5):
    z = z0
    for i, (w, d, h) in enumerate(tiers):
        boxes(b, [(0, 0, z + h / 2)], (w, d, h + .2), PLA, M); slits(b, w, d, z, h, M, rng)
        if i == 0: boxes(b, [(0, 0, z + .45)], (w + .12, d + .12, .9), WOD, M)
        if i == len(tiers) - 1: z = irimoya(b, w, d, z + h - .1, over, M, d * .52, k=.55, lift=.55, gold=gold); break
        w2, d2, _ = tiers[i + 1]; off = over + (w - w2) / 2; D = d / 2 + over; hip(b, w, d, z + h - .35, off * .52, over, TIL, M, 1 - off / D, .42)
        for y in np.arange(-w / 2 - over + .4, w / 2 + over, .55): boxes(b, [(y, sg * (d / 2 + over * .5), z + h - .32) for sg in (-1, 1)], (.12, over, .12), PLA, M)
        if i in gables:
            gw = min(w * .42, 6.2)
            for a in ((0, math.pi) if i % 2 else (math.pi / 2, -math.pi / 2, 0, math.pi)): dd = d if a in (0, math.pi) else w; Mg = M @ rotz(a) @ rotz(math.pi / 2, (0, -dd / 2 - over * .1, 0)); roof(b, over * 1.5, gw, z + h - .15, gw * .36, .35, TIL, Mg, None, .5, .10, .14, PLA)
        z += h
    return z
def castle(C, mt, rng):
    b = Build(); cx, cy, z0 = 168, 776, 21.5; M = T(cx, cy, 0, -.10); zi = z0 + 4.6; battered(b, 45, 36, z0 - 5, zi, 3.4, M); K = M @ T(3, 5, 0); battered(b, 19.5, 16.5, zi - .5, zi + 6.6, 3.6, K); top = keep(b, K, [(18.6, 15.6, 4.3), (16.0, 13.0, 3.7), (13.2, 10.2, 3.4), (10.4, 7.6, 3.1), (8.2, 5.6, 3.3)], zi + 6.6, rng); K2 = M @ T(-13.5, 8.5, 0); battered(b, 9.5, 9, zi - .5, zi + 3.6, 1.8, K2); keep(b, K2, [(8.6, 8.2, 3.6), (6.8, 6.4, 3.1), (5.2, 4.8, 2.9)], zi + 3.6, rng, (0,), True, 1.15)
    boxes(b, [(-7.2, 7.5, zi + 5.6)], (6.5, 4.2, 3.4), PLA, M); roof(b, 6.5, 4.2, zi + 7.2, 1.6, .7, TIL, M @ T(-7.2, 7.5, 0), None, .5, .06, .14, PLA)
    for sx, sy in ((-1, -1), (1, -1), (1, 1)): keep(b, M @ T(sx * 19.6, sy * 14.8, 0), [(5.6, 5.2, 3.3), (4.3, 3.9, 2.7)], zi, rng, (), False, .95)
    E = lambda P: (np.c_[P, np.zeros(len(P))] @ M[:3, :3].T + M[:3, 3])[:, :2]; [wallrun(b, E(np.array(P, float)), 2.3, .5, .4, z=zi) for P in ([(-16.5, -17.4), (-4, -17.4)], [(4, -17.4), (16.5, -17.4)], [(-21.9, -12), (-21.9, 17.4), (16.5, 17.4)], [(21.9, -12), (21.9, 12)])]
    boxes(b, [(sg * 3.1, -17.6, zi + 1.4) for sg in (-1, 1)], (1.6, 2.4, 3.8), ISH, M); boxes(b, [(0, -17.6, zi + 4.1)], (9.4, 3.4, 2.6), PLA, M); slits(b, 9.4, 3.4, zi + 2.8, 2.6, M @ T(0, -17.6), rng, 3); irimoya(b, 9.4, 3.4, zi + 5.3, .9, M @ T(0, -17.6), 2.2, k=.4); n = 24; boxes(b, [(0, -18.8 - i * .62, zi - .12 - i * .20) for i in range(n)], (5.2, .7, .5), ISH, M); boxes(b, [(0, -18.4, zi + 1.4)], (4.4, .25, 3.0), WOD, M)
    # outer wall on the pad edge, storehouses, banners
    Q = np.array([(-31, -25.5), (31, -25.5), (31, 25.5), (-31, 25.5), (-31, -25.5)], float); wallrun(b, E(np.vstack([[[4, -25.5]], Q[1:4], Q[:1], [[-4, -25.5]]])), 2.0, .45, .5, z=z0); boxes(b, [(sg * 3.6, -25.5, z0 + 1.7) for sg in (-1, 1)], (.7, .7, 3.4), WOD, M); roof(b, 8.4, 2.6, z0 + 3.4, 1.0, .5, TIL, M @ T(0, -25.5), None, .5, .05, .12, WOD)
    for x, y in ((-26, -8), (-26, 4), (26.4, -10)): boxes(b, [(x, y, z0 + 1.9)], (4.6, 8.4, 3.8), PLA, M); roof(b, 8.4, 4.6, z0 + 3.7, 1.6, .5, TIL, M @ T(x, y, 0, math.pi / 2), None, .55, .05, .14, PLA)
    for i, x in enumerate(np.linspace(-20, 20, 12)):
        if abs(x) > 4: b.cyl((x, -24, z0), (x, -24, z0 + 4.6), .05, .04, 5, WOD, M=M); boxes(b, [(x + .36, -24, z0 + 3.2)], (.66, .03, 2.6), int([RED, NOR, LAU][i % 3]), M)
    b.out("jp_castle", mt, C["MAIN"]); [lamp(f"jp_flood_castle{i}", C["MAIN"], tuple((np.array([x, y, 0, 1]) @ M.T)[:2]) + (z0 + 1.5,), 60000, (1., .74, .46), (cx + 3, cy + 5, zi + 18), 80, .5) for i, (x, y) in enumerate(((-24, -21), (24, -21), (29, 20)))]; print("castle top", round(top, 1))
def hall(b, M, w, d, rng, h=4.4, over=2.5, base=1.1, col=WOD, rk=.62):
    boxes(b, [(0, 0, base / 2 - .3)], (w + 3.4, d + 3.4, base + .6), ISH, M); boxes(b, [(0, 0, base + .10)], (w + 2.4, d + 2.4, .2), LWD, M); boxes(b, [(0, 0, base + h / 2)], (w, d, h), col, M); n = int(w / 2.2) | 1; m = max(3, int(d / 2.4)); X = np.linspace(-w / 2 - .9, w / 2 + .9, n + 1); Y = np.linspace(-d / 2 - .9, d / 2 + .9, m)
    for x, y in [(x, s * (d / 2 + .9)) for x in X for s in (-1, 1)] + [(s * (w / 2 + .9), y) for y in Y[1:-1] for s in (-1, 1)]: b.cyl((x, y, base), (x, y, base + h), .19, .17, 8, col, M=M)
    boxes(b, grid3((X[1:] + X[:-1]) / 2, [-d / 2 - .04, d / 2 + .04], base + h * .42), (w / n * .82, .08, h * .7), WIN, M, .5 + .5 * rng.random(2 * n)); boxes(b, [(0, s * (d / 2 + .9), base + h - .2) for s in (-1, 1)] + [(0, s * (d / 2 + .9), base + h - .75) for s in (-1, 1)], (w + 2.4, .22, .30), col, M); boxes(b, [(s * (w / 2 + .9), 0, base + h - .2) for s in (-1, 1)], (.22, d + 2.4, .30), col, M); boxes(b, [(0, -d / 2 - 1.9 - i * .36, base - .1 - i * .24) for i in range(4)], (w * .3, .42, .26), ISH, M); P = [(x, s * (d / 2 + 1.6), base + h - .02) for x in np.arange(-w / 2 - 2, w / 2 + 2, .42) for s in (-1, 1)]; boxes(b, P, (.11, 2.2, .13), PLA if col == VRM else col, M); return irimoya(b, w + 1.8, d + 1.8, base + h, over, M, d * rk, k=.55, lift=.7)
def temple(C, mt, rng):
    b = Build(); cx, cy, z0 = 110, 748, 11.; M = T(cx, cy, z0, .06); hall(b, M @ T(8.5, 8.5), 14, 10, rng); hall(b, M @ T(-13, 13, 0), 9.5, 6.4, rng, 3.2, 1.5, .7, rk=.52)
    # raked garden: long lines, rings round the stones
    x, y = np.meshgrid(np.linspace(-22.5, -4.5, 210), np.linspace(-6.5, 6.5, 150), indexing="ij"); R_ = [(-19, 2.2, 1.5), (-17.6, 3.1, .8), (-14.6, -2.4, 1.2), (-10.2, 2.6, 1.0), (-9.1, 1.9, .6), (-7.4, -3.4, .9), (-20.5, -3.6, .7)]; d = np.min([np.hypot((x - a) / 1.25, y - c) - r for a, c, r in R_], 0); w = ss(1.9, 1.5, d); h = .035 * np.sin(y * 2 * np.pi / .42) * (1 - w) + .035 * np.sin(d * 2 * np.pi / .36) * w; b.grid(np.stack([x, y, .13 + h], -1), GRV, np.stack([x, y], -1), M=M, flip=False); [(rockat(b, rng, M @ np.array([a, c, .25, 1]) @ np.eye(4)[:, :3], r * .8, ISH, .9), b.grid(np.stack([np.stack([a + 1.3 * r * q * np.cos(t), c + r * q * np.sin(t), .17 + .08 * (1 - q ** 2) + 0 * t], -1) for q in np.linspace(0, 1.12, 4) for t in [np.linspace(0, 6.2832, 15)]]), MOS, M=M, flip=False)) for a, c, r in R_]
    boxes(b, [(-13.5, 6.7, .12), (-13.5, -6.7, .12), (-22.7, 0, .12), (-4.3, 0, .12)], [(18.8, .35, .3), (18.8, .35, .3), (.35, 13.6, .3), (.35, 13.6, .3)], STO, M); E = lambda P: (np.c_[np.array(P, float), np.zeros(len(P))] @ M[:3, :3].T + M[:3, 3])[:, :2]; wallrun(b, E([(-24, 19.5), (-24, -19.5), (3.2, -19.5)]), 2.1, .4, .4, z=z0); wallrun(b, E([(13.8, -19.5), (23.6, -19.5), (23.6, 19.5)]), 2.1, .4, .4, z=z0); wallrun(b, E([(-24, -7.6), (-3.5, -7.6)]), 1.6, .3, .3, LWD, z=z0)
    # two storey gate, bell tower, stone lanterns, paving, graves
    G_ = M @ T(8.5, -19.5); [b.cyl((x, y, 0), (x, y, 4.6), .24, .22, 9, VRM, M=G_) for x in (-4.2, -1.6, 1.6, 4.2) for y in (-1.6, 1.6)]; boxes(b, [(0, 0, 4.7), (0, 0, 6.3)], [(10., 5., .35), (8.6, 3.6, 2.8)], VRM, G_); boxes(b, [(sg * 2.9, 0, 2.2) for sg in (-1, 1)], (2.4, 3., 4.4), PLA, G_); slits(b, 8.6, 3.6, 5., 2.8, G_, rng, 4); hip(b, 8.6, 3.6, 4.9, .7, 1.3, TIL, G_, 1 - 1.35 / 3.1, .3); irimoya(b, 8.6, 3.6, 7.6, 1.6, G_, 3., k=.45, lift=.5)
    B_ = M @ T(18.5, -8.5); boxes(b, [(0, 0, .5)], (4.6, 4.6, 1.4), ISH, B_); [b.cyl((x * 1.6, y * 1.6, 1.2), (x * 1.35, y * 1.35, 4.6), .16, .14, 7, WOD, M=B_) for x in (-1, 1) for y in (-1, 1)]; irimoya(b, 3.2, 3.2, 4.5, 1.2, B_, 2.3, k=.45); lathe(b, [(0, 4.0), (.35, 3.95), (.55, 3.6), (.62, 2.6), (.72, 2.35)], 14, BRZ, B_)
    boxes(b, [(8.5, y, .08) for y in np.arange(-18, 1.2, 1.3)], (3.2, 1.22, .16), STO, M); boxes(b, [(x, 0 - 5.8, .08) for x in np.arange(-3, 17, 1.2)], (1.1, 1.6, .16), STO, M); sl = stonelantern(); [b.merge(sl, M @ T(8.5 + s * 2.6, y, 0)) for y in (-15, -10.5, -6, -1.5) for s in (-1, 1)]
    g = grid3(np.arange(-22, -2, 1.9), [-17.8, -15.6, -13.4, -11.2], 0.); g[:, :2] += rng.normal(0, .06, (len(g), 2)); m = rng.random(len(g)) < .9; g = g[m]; hh = rng.uniform(.6, 1.1, len(g)); boxes(b, g + [0, 0, .12], (.95, .95, .3), STO, M); boxes(b, g + [0, 0, .42], (.62, .62, .3), STO, M); boxes(b, np.c_[g[:, :2], .57 + hh / 2], np.c_[np.full((len(g), 2), .34), hh], STO, M); k = rng.random(len(g)) < .4; boxes(b, g[k] + [.3, .55, .9], (.09, .02, 1.7), LWD, M)
    b.cyl((M @ (0, -12, 0, 1))[:3], (M @ (0, -12, 1.1, 1))[:3], .9, 1.0, 12, BRZ); b.out("jp_temple", mt, C["MAIN"]); lamp("jp_flood_temple", C["MAIN"], (cx + 9, cy - 8, z0 + 1.), 16000, (1., .62, .32), (cx + 8, cy + 8, z0 + 6), 90, .4)
def small_torii():
    b = Build(); [b.cyl((s * 1.12, 0, -.6), (s * 1.02, 0, 2.55), .125, .115, 7, VRM) for s in (-1, 1)]; [b.cyl((s * 1.13, 0, -.6), (s * 1.12, 0, .28), .16, .16, 7, DRK) for s in (-1, 1)]; boxes(b, [(0, 0, 2.05)], (2.5, .10, .20), VRM); x = np.linspace(-1.62, 1.62, 7); z = 2.60 + .10 * (np.abs(x) / 1.62) ** 2.2
    for hw, z0, z1, m in ((.13, -.05, .16, VRM), (.20, .16, .23, DRK)): P = np.stack([np.stack([x, 0 * x + yy, z + zz], 1) for yy, zz in ((-hw, z0), (-hw, z1), (hw, z1), (hw, z0), (-hw, z0))], 1); b.grid(P, m, smooth=False); [b.add(P[i, :4], quads=[[0, 1, 2, 3]] if i else [[3, 2, 1, 0]], mat=m) for i in (0, -1)]
    return b
def fushimi(C, mt, rng):
    b = Build(); P = L.INARI; a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; tr = small_torii(); s = np.arange(3., a[-1] - 7, .47); n = 0
    d = np.gradient(P, axis=0); z = L.wide(P[:, 0], P[:, 1]); at = lambda q: (np.interp(q, a, P[:, 0]), np.interp(q, a, P[:, 1]), np.interp(q, a, z), math.atan2(np.interp(q, a, d[:, 1]), np.interp(q, a, d[:, 0])))
    for q in s:
        if (q % 31) > 28.4: continue                                                                                        # gaps with a landing and lanterns
        x, y, zz, h = at(q); b.merge(tr, T(x, y, zz, h - math.pi / 2, rng.uniform(.94, 1.10))); n += 1
    q = np.arange(0, a[-1], .42); X = np.array([at(v) for v in q]); boxes(b, X[:, :3] - [0, 0, .10], (.46, 1.9, .34), STO, rz=X[:, 3])
    sl = stonelantern()
    for q in np.arange(29.6, a[-1] - 4, 31): x, y, zz, h = at(q); [b.merge(sl, T(x - math.sin(h) * w, y + math.cos(h) * w, zz, h)) for w in (-1.9, 1.9)]
    # big torii and fox statues at the foot, shrine at the top
    x, y, zz, h = at(1.); [b.merge(tr, T(x - 2.2 * math.cos(h) * k, y - 2.2 * math.sin(h) * k, zz - .1, h - math.pi / 2, 2.2 - .3 * k)) for k in (0, 1)]
    for w in (-3.4, 3.4): fx, fy = x - math.sin(h) * w, y + math.cos(h) * w; F_ = T(fx, fy, hz(fx, fy), h + math.pi / 2); boxes(b, [(0, 0, .7)], (.9, 1.2, 1.4), STO, F_); b.tube(np.array([(0, .35, 1.4), (0, .15, 1.9), (0, -.15, 2.25), (0, -.5, 2.4)]), [.26, .22, .15, .05], 7, WWH, M=F_); boxes(b, [(-.09, -.08, 2.42), (.09, -.08, 2.42)], (.05, .10, .2), WWH, F_); b.tube(np.array([(0, .4, 1.5), (0, .7, 1.9), (0, .55, 2.4)]), [.10, .16, .03], 6, WWH, M=F_); boxes(b, [(0, -.28, 1.98)], (.34, .10, .12), RED, F_)
    x, y, zz, h = at(a[-1]); S_ = T(x, y + 4, hz(x, y + 4) + .1, 0); hall(b, S_, 5.2, 3.6, rng, 2.6, 1.3, .9, VRM, .7); [boxes(b, [(sx * 2.4, -2.5, 2.7)], (.32, .32, .5), LAN, S_) for sx in (-1, 0, 1)]; print("torii", n); b.out("jp_inari", mt, C["MAIN"])
    G = [(x + rng.normal(0, .2), y) for x, y in ((np.interp(v, a, P[:, 0]), np.interp(v, a, P[:, 1])) for v in np.arange(6, a[-1], 8.))]; pools("jp_inaripools", C["MAIN"], np.array(G), 3.6, lambda x, y: L.wide(x, y) + .05, (1., .45, .18), .7)
    pp.walkers([[(px, py) for px, py in P[::4]]], kind="jp", seed=71, lod=2, coll=C["MAIN"], ground=lambda x, y: hz(x, y) + .10, many=26, name="jp_crowd_inari")
def build(C):
    mt = fillmats(); castle(C, mt, np.random.default_rng(5)); temple(C, mt, np.random.default_rng(6)); fushimi(C, mt, np.random.default_rng(7))
