"""Traces in the sand: wind drifts at the feet of the pyramids and behind walls, foot and camel prints, tyre tracks, a second dig with people beside the path (f 345), walls half buried,
and the slope below the bus road at Khufu's foot (f 432): stone parapet, souvenir stalls, visitors, resting camels, carriages of the guards."""
from fillkit import *
from fill_desert import ruin
import terrain, folk
from flora import dcam
from wisps import material as wmat, cards
R_G, U_G = axis(60, 1200, 1.75), axis(-1, 1, 1 / 340)          # the same numbers as in terrain.py
def gz(x, y):
    """height of the real ground mesh (terrain.py's grid), so thin things neither float nor sink"""
    x, y = np.asarray(x, float), np.asarray(y, float); sh = np.broadcast(x, y).shape; x, y = np.broadcast_to(x, sh).ravel(), np.broadcast_to(y, sh).ravel(); r, u = np.hypot(x, y), np.arctan2(x, y) / HALF; i, j = np.clip(np.searchsorted(R_G, r) - 1, 0, len(R_G) - 2), np.clip(np.searchsorted(U_G, u) - 1, 0, len(U_G) - 2); fr, fu = (r - R_G[i]) / (R_G[i + 1] - R_G[i]), (u - U_G[j]) / (U_G[j + 1] - U_G[j])
    h = lambda a, b: L.height(R_G[a] * np.sin(U_G[b] * HALF), R_G[a] * np.cos(U_G[b] * HALF)); return ((h(i, j) * (1 - fr) + h(i + 1, j) * fr) * (1 - fu) + (h(i, j + 1) * (1 - fr) + h(i + 1, j + 1) * fr) * fu).reshape(sh)
WIND = 1.95
def upface(o):
    """all faces look up, the sand material reads the slope from the normal"""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); f = [q for q in bm.faces if q.normal.z < 0]; bmesh.ops.reverse_faces(bm, faces=f); bm.to_mesh(o.data); bm.free(); return o
def mound(b, x, y, l, w, h, a, m=0, n=(17, 11)):
    """tongue of blown sand lying downwind of something: steep head, long thin tail"""
    s, t = np.meshgrid(np.linspace(-.35, 1, n[0]), np.linspace(-1, 1, n[1]), indexing="ij"); hw = w * np.clip(np.interp(s, [-.35, -.1, .15, 1], [.35, .9, 1., .10]), 0, 1); X, Y = s * l, t * hw + .10 * w * np.sin(s * 5 + x); H_ = h * np.interp(s, [-.35, 0, .12, .5, 1], [0, .85, 1., .45, 0]) * np.clip(1 - np.abs(t) ** 2.2, 0, 1) * (1 + 1.25 * fbm(X / 2.6 + x, Y / 2.1, 4, 5))
    c, k = math.cos(a), math.sin(a); px, py = x + X * c - Y * k, y + X * k + Y * c; b.grid(np.stack([px, py, gz(px, py) + H_ - .05 - .16 * (np.maximum(np.abs(t), np.where((s < -.3) | (s > .97), 1, 0)) > .97)], -1), m, np.stack([px, py], -1), flip=False, smooth=True)
def pdrifts(C, gm, rng):
    """sand piled against the lowest courses"""
    b = Build(); n = 0
    for j, (cx, cy, B, HT, _, z) in enumerate(L.PYR[:3]):
        for side in range(4):
            t0 = -B / 2 + rng.uniform(4, 14)
            while t0 < B / 2 - 8:
                w = rng.uniform(9, 26); D = rng.uniform(1.4, 4.4) * (.75 if j == 2 else 1.); t0 += w * rng.uniform(.8, 1.3); tc = t0; t0 += w * rng.uniform(.5, 1.6)
                if tc > B / 2 - 5: break
                u, d = np.meshgrid(np.linspace(-1.5, 1.5, 25), np.linspace(-1., 1., 15), indexing="ij"); T_ = tc + u * w * .62 + 1.2 * np.sin(d * 3 + tc); E_ = np.where(d < 0, d * D * .95, d * D * 3.0); nx, ny = ((0, -1), (1, 0), (0, 1), (-1, 0))[side]; tx, ty = ny, -nx; X = cx + nx * (B / 2 + E_ + .3) + tx * T_; Y = cy + ny * (B / 2 + E_ + .3) + ty * T_
                if edge(X, Y).min() < 3 or np.hypot(X, Y).max() > 1190 or float(np.min(L.road_d(X.ravel(), Y.ravel()))) < 1.2: continue
                h = D * np.exp(-(np.abs(u) * 1.25) ** 2.4) * np.where(d < 0, 1 + .25 * d, (1 - d) ** 1.7) * (1 + .55 * fbm(X / 6., Y / 6., 4, 61)); b.grid(np.stack([X, Y, L.height(X, Y) + h - .10 - .25 * ((np.abs(u) > 1.45) | (d > .99))], -1), 0, np.stack([X, Y], -1), flip=((tx * ny - ty * nx) > 0), smooth=True); n += 1
    upface(b.out("eg_drifts", [gm], C["MAIN"])); print("[eg] sand drifts", n)
def m_print():
    g = mat("eg_prints"); p = g.pos(); d = g.attr("dark"); n = g.noise(p, 9., 4, .6); c = g.mix((.57, .415, .25), (.63, .475, .30), n); return g.out(g.bsdf(g.mix(c, (.235, .160, .088), d * .85), .95, g.bump(n, .01, .5)))
def prints(C, rng):
    rings, zs, dk = np.array([0., .62, .95, 1.5]), np.array([.004, .006, .030, -.012]), np.array([1., 1., .15, 0.]); an = np.arange(8) * math.pi / 4; T0 = np.stack([(rings[:, None] * np.cos(an)).ravel(), (rings[:, None] * np.sin(an)).ravel(), np.repeat(zs, 8)], 1); q = np.array([[a * 8 + k, a * 8 + (k + 1) % 8, a * 8 + 8 + (k + 1) % 8, a * 8 + 8 + k] for a in range(3) for k in range(8)])[:, ::-1]; X, Y, A, SX, SY = [], [], [], [], []
    def walk(P, st, lat, sx, sy, n=1, wob=.12):
        P = spline(P, 600); arc = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]
        for _ in range(n):
            s = np.arange(rng.random() * st, arc[-1], st); s = s + rng.normal(0, .05 * st, len(s)); x, y = np.interp(s, arc, P[:, 0]), np.interp(s, arc, P[:, 1]); dx, dy = np.interp(s + .4, arc, P[:, 0]) - np.interp(s - .4, arc, P[:, 0]), np.interp(s + .4, arc, P[:, 1]) - np.interp(s - .4, arc, P[:, 1]); a = np.arctan2(dy, dx); o = lat * np.where(np.arange(len(s)) % 2, 1, -1) + wob * np.sin(s / 7 + rng.random() * 6) * 3 + rng.normal(0, .5) * (n > 1); X.append(x - np.sin(a) * o); Y.append(y + np.cos(a) * o); A.append(a + rng.normal(0, .12, len(s))); SX.append(np.full(len(s), sx) * rng.uniform(.9, 1.15, len(s))); SY.append(np.full(len(s), sy) * rng.uniform(.9, 1.15, len(s)))
    CAR = [(-262, 752), (-228, 712), (-190, 684), (-150, 672), (-112, 668), (-78, 676), (-50, 700)]; walk(CAR, .62, .24, .125, .115, 5, .10)                                        # behind the caravan
    for P in ([(-122, 648), (-136, 640), (-146, 628), (-158, 634), (-176, 650)], [(-122, 648), (-108, 634), (-104, 622), (-96, 612)], [(-172, 676), (-156, 656), (-140, 652), (-124, 652)], [(-150, 690), (-138, 668), (-132, 648), (-140, 630), (-131, 618)], [(-96, 700), (-104, 676), (-112, 655)], [(-60, 742), (-84, 706), (-100, 672), (-114, 654)], [(-186, 640), (-168, 646), (-150, 640), (-138, 622)]): walk(P, .70, .13, .15, .062, 2)
    for P in ([(226, 728), (232, 712), (244, 700), (262, 692), (284, 690)], [(206, 716), (214, 702), (232, 690), (250, 676)], [(262, 716), (254, 700), (240, 686), (222, 678)], [(200, 700), (222, 706), (250, 710), (280, 704)]): walk(P, .70, .13, .15, .062, 4)
    X, Y, A, SX, SY = (np.concatenate(v) for v in (X, Y, A, SX, SY)); k = (edge(X, Y) > 2) & (dcam(X, Y) > 3); X, Y, A, SX, SY = (v[k] for v in (X, Y, A, SX, SY)); n = len(X); c, s = np.cos(A)[:, None], np.sin(A)[:, None]; u, v = T0[None, :, 0] * SX[:, None], T0[None, :, 1] * SY[:, None]; V = np.stack([X[:, None] + u * c - v * s, Y[:, None] + u * s + v * c, gz(X, Y)[:, None] + T0[None, :, 2] * (SX / .15)[:, None]], -1).reshape(-1, 3); Q = (q[None] + np.arange(n)[:, None, None] * 32).reshape(-1, 4); m = m_print()
    mesh("eg_prints", V, None, Q, None, dict(dark=np.tile(np.repeat(dk, 8), n)), None, [m], coll=C["NEAR"], smooth=False); print("[eg] prints", n)
    # tyre tracks of the dig's pick-up and of a buggy
    pr, ph, pd = np.array([-.30, -.18, -.12, .12, .18, .30]), np.array([-.012, .045, .010, .010, .045, -.012]), np.array([0, .05, .9, .9, .05, 0]); V, Q, D, n = [], [], [], 0
    for P, tr in (([(-250, 790), (-214, 742), (-184, 700), (-160, 664), (-140, 646), (-131, 637)], 1.55), ([(-60, 780), (-78, 730), (-98, 690), (-110, 664), (-120, 640), (-138, 632), (-160, 660), (-196, 690)], 1.3), ([(300, 735), (282, 716), (262, 700), (236, 700), (214, 710), (196, 700)], 1.5)):
        P = spline(P, 700); P = P[(edge(P[:, 0], P[:, 1]) > 3)]; t = np.gradient(P[:, :2], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); nn = np.stack([-t[:, 1], t[:, 0]], 1)
        for o in (-tr / 2, tr / 2): W = P[:, None, :2] + nn[:, None] * (o + pr[None, :, None]); tread = .010 * (np.arange(len(P)) % 2)[:, None] * (np.abs(pr) < .15); V.append(np.concatenate([W, (gz(W[..., 0], W[..., 1]) + ph + tread)[..., None]], -1).reshape(-1, 3)); i = np.arange(len(P) * 6).reshape(-1, 6) + n; Q.append(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)[:, ::-1]); D.append(np.tile(pd, len(P))); n += len(P) * 6
    o = mesh("eg_tyretracks", np.vstack(V), None, np.vstack(Q), None, dict(dark=np.concatenate(D)), None, [m], coll=C["NEAR"], smooth=True); me = o.data; me.calc_loop_triangles(); me.polygons[0].normal.z < 0 and me.flip_normals()
def dig2(C, mt, gm, rng):
    """house walls coming out of the sand: brick stumps in rooms, strings, sieves, awnings, spoil, two dozen people"""
    cx, cy, a = -121., 649., .22; M = T(cx, cy, 0., a); w = lambda u, v: (M @ np.array([u, v, 0, 1.]))[:2]; b = Build(); S_ = Build(); P, H_ = [], []
    for (u0, v0), (u1, v1), m in (((-11, -6), (9, -6), MUA), ((-11, 0), (4, 0), MUA), ((-11, 6), (9, 6), MUB), ((-11, -6), (-11, 6), MUA), ((-5, -6), (-5, 6), MUB), ((1.5, -6), (1.5, 0), MUA), ((4, 0), (4, 6), MUB), ((9, -6), (9, 6), MUA), ((4, 2.8), (9, 2.8), MUA)):
        l = math.hypot(u1 - u0, v1 - v0); t = math.atan2(v1 - v0, u1 - u0); n = int(l / .95); ph = rng.random() * 9
        for i in range(n):
            q = (i + .5) / n; p = w(u0 + (u1 - u0) * q, v0 + (v1 - v0) * q); h = .75 + .45 * math.sin(i * .5 + ph) + rng.uniform(-.15, .2)
            if rng.random() < .08: continue
            battered(b, 1.02, .62, -.3, h, .05, T(*p, hz(*p), a + t), m, 2, 2); h > .85 and battered(b, .7, .56, h, h + rng.uniform(.12, .3), .04, T(*p, hz(*p), a + t), m, 2, 2)
    for u in np.arange(-13, 12, 4.): [b.cyl((*w(u, v), hz(*w(u, v)) - .1), (*w(u, v), hz(*w(u, v)) + 1.1), .03, .025, 5, SWO) for v in (-8, 8)]; b.tube([(*w(u, v), hz(*w(u, v)) + 1.02) for v in np.linspace(-8, 8, 9)], .012, 4, CWH)
    for v in (-8, -3, 3, 8): b.tube([(*w(u, v), hz(*w(u, v)) + 1.0) for u in np.linspace(-13, 11, 9)], .012, 4, CWH)
    for u, v, m in ((-15.5, 9.5, CWH), (13.5, 5.5, CAN)): p = w(u, v); Q = T(*p, hz(*p), a + rng.normal(0, .1)); awn(b, Q, 6.4, 4.6, 2.7, m); boxes(b, [(0, 0, .8)], (4.2, 1.3, .08), SWO, Q); boxes(b, np.c_[rng.uniform(-1.8, 1.8, 11), rng.uniform(-.5, .5, 11), np.full(11, .95)], (.3, .22, .2), rng.choice([MUC, LIW, CBL, MUA], 11), Q); P += [w(u + o, v - 1.7) for o in (-1.4, .6)]
    for u, v in ((13, -2.5), (13.5, -7), (-14.5, 2.)): p = w(u, v); Q = T(*p, hz(*p), a + .4); [b.cyl((s, o, 0), (s * .3, o * .3, 2.2), .045, .045, 5, SWO, M=Q) for s in (-.8, .8) for o in (-.6, .6)]; boxes(b, [(0, 0, 1.15)], (1.5, 1., .14), SWO, Q); P += [w(u - 1.2, v + .3), w(u + 1.3, v - .2)]
    for u, v in rng.uniform((-10, -5), (8, 5), (22, 2)): p = w(u, v); lathe(b, [(.03, 0), (.20, .08), (.27, .34), (.24, .36), (.17, .10), (0, .08)], 10, STR if rng.random() < .6 else MUC, T(*p, hz(*p) + .02))
    b.out("eg_dig2", mt, C["MAIN"]); [mound(S_, *w(u, v), l, wd, h, t) for u, v, l, wd, h, t in ((17, -4, 7, 3.6, 2.1, .3), (15, 11, 6, 3., 1.7, 1.), (-18, -4, 8, 3.8, 2.3, 3.6), (-4, -11, 7, 2.4, 1.2, 4.6))]
    P += [w(*q) for q in ((-9, -3.5), (-7.4, -2), (-8, 3), (-6.3, 4.4), (-3, -4), (-1.2, -2.2), (0, 3.6), (2.4, 2.), (-2.4, 4.6), (3.4, -3.6), (5.6, -1.4), (7, -4), (6.2, 4.4), (7.6, 1.2), (10.6, .4), (-12.6, 5.), (-13, -5), (11.4, -9), (5, 9.5), (-3, 9.6))]; pp.crowd([(x, y, hz(x, y) + .03) for x, y in P], list(rng.uniform(0, 360, len(P))), kind="eg", seed=251, action={"stoop": 4, "squat": 3, "stand": 2}, lod=1, coll=C["MAIN"], name="eg_crowd_dig2")
    # walls half under the sand and the drifts behind them
    B_ = Build()
    for i, (x, y, t) in enumerate(((-146, 660, .3), (-137, 630, 1.4), (-101, 664, 2.2), (-162, 684, .9), (-92, 690, .2), (-112, 700, 1.7), (-136, 700, 2.6))):
        if float(dcam(np.array([x]), np.array([y]))[0]) < 13 or float(L.road_d(np.array([x]), np.array([y]))[0]) < 4: continue
        r = np.random.default_rng(300 + i); ruin(B_, r, T(x, y, hz(x, y), t), True); [mound(S_, x + r.uniform(-4, 4), y + r.uniform(-3, 4), r.uniform(5, 9), r.uniform(1.6, 3.), r.uniform(.5, 1.1), WIND + r.normal(0, .2)) for _ in range(3)]
    B_.out("eg_walls2", mt, C["MAIN"]); r = np.random.default_rng(311); k = 0
    for x, y in poisson(r, 110, (-230, 610, -40, 790), 6.5, lambda x, y: (edge(x, y) > 14) & (L.road_d(x, y) > 6) & (dcam(np.ravel(x), np.ravel(y)).reshape(np.shape(x)) > 5) & (L.river_d(x, y)[0] > 52) & (np.hypot(x + 121, y - 649) > 17) & (fbm(x / 26, y / 26, 3, 313) > -.02), 40): mound(S_, x, y, r.uniform(2.4, 7.), r.uniform(.6, 1.5), r.uniform(.14, .42), WIND + r.normal(0, .14), 0, (13, 9)); k += 1
    upface(S_.out("eg_sandtongues", [gm], C["MAIN"])); print("[eg] dig 2 people", len(P), "sand tongues", k)
def slope(C, mt, rng):
    R = next(q for q in L.ROADS if q["n"] == "giza"); Q = clip(R["p"], R["z"]); Q = Q[(Q[:, 0] > 176) & (Q[:, 0] < 326)]; arc = np.r_[0, np.cumsum(np.hypot(*np.diff(Q[:, :2], axis=0).T))]; at = lambda s: np.array([np.interp(s, arc, Q[:, i]) for i in range(3)]); sd = lambda s: (lambda t: np.array([-t[1], t[0]]) / max(np.hypot(*t), 1e-6))((at(s + .5) - at(s - .5))[:2]); sg = 1 if sd(arc[-1] / 2)[1] < 0 else -1; b = Build(); P = []
    for s in np.arange(1.2, arc[-1] - 1, 1.62):                                                                           # parapet of rough blocks on the valley side, kerb stones on the other
        n = sd(s) * sg; p = at(s)[:2] + n * (R["hw"] + .95); t = math.atan2(*(at(s + .5) - at(s - .5))[[1, 0]])
        if edge(*p[:, None])[0] < 4: continue
        if (s // 19) % 4 != 3: wblock(b, (*p, max(at(s)[2], hz(*p)) + .30), (1.56, .55, .86), WBL, None, rng.random(), .06, .04, rng.uniform(0, 90), t + rng.normal(0, .02), .6, False); (s // 1.62) % 5 == 0 and wblock(b, (*p, max(at(s)[2], hz(*p)) + .62), (.8, .8, 1.5), WBL, None, rng.random(), .07, .04, rng.uniform(0, 90), t, .6, False)
        z0 = hz(*p); at(s)[2] - z0 > .5 and battered(b, 1.64, .9, -.6, at(s)[2] - z0 + .1, .0, T(*p, z0, t), LBL, 2, 2)
        q = at(s)[:2] - n * (R["hw"] + .5)
        if abs(q[0] - 228) > 40 and edge(*q[:, None])[0] > 4: boxes(b, [(*q, hz(*q) + .10)], (1.5, .28, .34), LIW, None, rz=t)
    ST = [s for s in np.arange(14, arc[-1] - 12, 7.4) if (s // 19) % 4 != 3][:14]; pools_ = []
    for i, s in enumerate(ST):                                                                                          # stalls below the wall
        n = sd(s) * sg; p = at(s)[:2] + n * (R["hw"] + rng.uniform(5.6, 8.)); t = math.atan2(*(at(s + .5) - at(s - .5))[[1, 0]]) + (math.pi if sg < 0 else 0) + rng.normal(0, .08)
        if edge(*p[:, None])[0] < 6: continue
        Ms = T(*p, hz(*p), t); awn(b, Ms, 4.4, 3., 2.6, int(rng.choice([CRE, CBL, CYE, CWH, CAN, SGR]))); boxes(b, [(0, .2, .45)], (3.7, 1.2, .9), SWO, Ms); boxes(b, np.c_[rng.uniform(-1.7, 1.7, 18), rng.uniform(-.3, .7, 18), np.full(18, 1.02)], np.c_[rng.uniform(.12, .34, 18), rng.uniform(.12, .3, 18), rng.uniform(.12, .45, 18)], rng.choice([GLD, CRE, CBL, LIW, GRN, CYE, RUG], 18), Ms); boxes(b, [(-2.1, 0, 1.35), (2.1, 0, 1.35)], (.05, 2.3, 1.7), RUG, Ms); [lathe(b, [(.05, 0), (.24, .1), (.28, .4), (.13, .62), (.17, .7)], 9, MUC, Ms, c=(2.7 + .55 * k, .6 * (k % 2), 0)) for k in range(4)]; pools_.append(p); P += [(Ms @ (rng.uniform(-1.5, 1.5), 1.35, 0, 1))[:2], (Ms @ (rng.uniform(-1.6, 1.6), -1.3, 0, 1))[:2], (Ms @ (rng.uniform(-2.6, 2.6), -2.4, 0, 1))[:2]]
    for x, y in ((214, 704), (246, 702), (268, 700), (236, 684)): z = hz(x, y); b.cyl((x, y, z), (x, y, z + 1.9), .05, .05, 6, SWO); boxes(b, [(x, y, z + 1.9)], (1.3, .08, .75), CBL if x < 250 else SWO, None, rz=rng.normal(0, .5)); lathe(b, [(.30, 0), (.34, .8), (.30, .82), (.26, .1), (0, .1)], 12, MET, T(x + 2.2, y, z))
    for x, y in ((224, 694), (262, 704), (208, 690)): z = hz(x, y); [boxes(b, [(x + 2.6 * i, y, z + .42), (x + 2.6 * i, y + .3, z + .8)], [(2., .5, .12), (2., .08, .5)], SWO) for i in range(2)]; [boxes(b, [(x + 2.6 * i + k, y, z + .2)], (.12, .5, .4), LIW) for i in range(2) for k in (-.8, .8)]
    trimwedge(b.out("eg_slope", mt, C["MAIN"]), .1); pools("eg_slopepools", C["MAIN"], np.array(pools_), 5., L.wide, (1., .62, .28), .6)
    G = [(212, 710, "us"), (228, 700, "jp"), (244, 692, "us"), (258, 706, "eg"), (276, 702, "us"), (222, 684, "eg"), (266, 688, "jp"), (286, 712, "us"), (204, 698, "eg"), (250, 680, "us")]; G = [g for g in G if edge(np.array([g[0]]), np.array([g[1]]))[0] > 8 and float(L.road_d(np.array([float(g[0])]), np.array([float(g[1])]))[0]) > 4]
    for k in ("us", "jp", "eg"): q = [(x, y, hz(x, y) + .04) for x, y, kk in G if kk == k]; q and pp.groups("plaza", q, list(rng.uniform(0, 360, len(q))), kind=k, lod=2, coll=C["MAIN"], seed=261 + len(q), obname=f"eg_slope_{k}")
    pp.crowd([(x, y, hz(x, y) + .04) for x, y in P], list(rng.uniform(0, 360, len(P))), kind="eg", seed=263, action={"stand": 3, "talk": 2, "squat": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_slope"); folk.beasts(np.random.default_rng(5)); i = 0          # camels waiting for riders
    for cx, cy in ((234, 708), (270, 712), (216, 694)):
        for _ in range(4):
            x, y = cx + rng.normal(0, 3.4), cy + rng.normal(0, 2.4); k = "rider" if i % 4 else "cargo"; o = bpy.data.objects.new(f"eg_slopecamel_{i:02d}", None); o.instance_type = "COLLECTION"; K_ = bpy.data.collections[f"eg_{k}_{[0, 7, 11][i % 3]:02d}"]; o.instance_collection = K_; s = rng.uniform(.98, 1.1); o.location = (x, y, hz(x, y) - .03); o.rotation_euler = (0, 0, rng.random() * 6.28); o.scale = (s, s, s); C["MAIN"].objects.link(o); i += 1
    print("[eg] slope: stalls", len(pools_), "people", len(P), "groups", len(G), "camels", i)
def build(C):
    mt = fillmats(); gm = terrain.m_ground(); pdrifts(C, gm, np.random.default_rng(401)); prints(C, np.random.default_rng(402)); dig2(C, mt, gm, np.random.default_rng(403)); slope(C, mt, np.random.default_rng(404)); rng = np.random.default_rng(405)
    n = 9; x, y = rng.uniform(-150, -84, n), rng.uniform(655, 742, n); k = dcam(x, y) > 24; x, y = x[k], y[k]; n = len(x); cards("eg_sandsnakes", C["NEAR"], np.c_[x, y, L.height(x, y) - .1], rng.uniform(14, 26, n), rng.uniform(.8, 1.7, n), math.radians(28) + rng.normal(0, .2, n), wmat("eg_snakesand", (.80, .60, .38), .42, .5, 1.1, rise=False, cut=(.44, .76)), rng, curl=.25, lean=.6)
