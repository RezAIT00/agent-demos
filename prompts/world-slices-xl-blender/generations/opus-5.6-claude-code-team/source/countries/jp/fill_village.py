"""Farm with thatched houses, greenhouses and plots; school with baseball ground; hot-spring street on its stream; ropeway; fishing village on the mountain lake; boat houses on the big lake."""
from fillkit import *
from fill_town import rooftop
def boat(b, M, l=6.2, w=1.6, col=WWH, cabin=False, stripe=NOR):
    t = np.linspace(-1, 1, 11); hw = w / 2 * np.clip(1 - np.maximum(t, 0) ** 2.4 * .96 - np.maximum(-t, 0) ** 4 * .25, .03, 1); sh = .55 + .30 * np.maximum(t, 0) ** 2; P = np.stack([np.stack([hw * k, t * l / 2, np.where(abs(k) == 1, sh, -.25 if abs(k) < .6 else .05)], 1) for k in (-1, -.8, -.3, .3, .8, 1)], 1); b.grid(P, col, M=M, smooth=False, flip=True); b.grid(P[:, ::-1] * [.93, .97, 1.] + [0, 0, .02], LWD, M=M, smooth=False, flip=True); b.grid(np.stack([P[:, 0], P[:, 0] * [1.03, 1, 1] - [0, 0, .16]], 1), stripe, M=M, smooth=False); b.grid(np.stack([P[:, -1], P[:, -1] * [1.03, 1, 1] - [0, 0, .16]], 1), stripe, M=M, smooth=False, flip=True); boxes(b, [(0, y * l, .32) for y in (-.28, 0, .2)], (w * .8, .22, .05), LWD, M); boxes(b, [(0, -l / 2 - .12, .45)], (.3, .3, .9), DRK, M)
    if cabin: boxes(b, [(0, -.3, 1.15)], (w * .62, l * .24, 1.5), WWH, M); boxes(b, [(0, -.3, 1.45)], (w * .64, l * .245, .5), WIN, M, .9); boxes(b, [(0, -.3, 1.95)], (w * .75, l * .3, .08), BLU, M); b.cyl((0, -.6, 1.9), (0, -.6, 4.1), .04, .03, 5, ALU, M=M); [b.cyl((0, -.6, 3.6), (sg * w * .9, .8, 4.4), .025, .02, 4, ALU, M=M) for sg in (-1, 1)]; boxes(b, [(sg * w * .28, y, 2.1) for sg in (-1, 1) for y in (-1.2, .2, .9)], (.22, .22, .30), 21, M)
def rack(b, M, l=6.):
    """drying rack with nets and fish"""
    for x in np.linspace(-l / 2, l / 2, 4): b.cyl((x, -.7, 0), (x, 0, 2.1), .05, .04, 5, LWD, M=M); b.cyl((x, .7, 0), (x, 0, 2.1), .05, .04, 5, LWD, M=M)
    [b.cyl((-l / 2 - .3, y, z), (l / 2 + .3, y, z), .03, .03, 4, LWD, M=M) for y, z in ((0, 2.1), (-.34, 1.1), (.34, 1.1))]; x = np.arange(-l / 2, l / 2, .24); boxes(b, np.c_[x, x * 0, x * 0 + 1.84], (.10, .04, .42), ALU, M); boxes(b, [(0, -.36, .75)], (l * .8, .03, .65), BLU, M)
def koinobori(b, x, y, z, a=0., h=11.):
    b.cyl((x, y, z), (x, y, z + h), .09, .05, 7, ALU); b.cyl((x - .4, y, z + h), (x + .4, y, z + h), .3, .3, 8, GLD)
    for i, (c, l) in enumerate(((DRK, 5.), (RED, 4.2), (NOR, 3.4), (19, 2.7))): t = np.linspace(0, 1, 9); p = np.c_[t * l * math.cos(a) , t * l * math.sin(a), -.28 * l * t ** 1.6 + .12 * np.sin(t * 9 + i)] + [x + .1, y, z + h - .8 - i * 1.35]; b.tube(p, .42 * (l / 5) ** .5 * np.array([.8, 1, 1, .95, .85, .7, .5, .35, .75]), 8, c); b.tube(p[:2], .44 * (l / 5) ** .5, 8, LAU)
def farm(C, mt, rng):
    b = Build(); M = T(-96, 372, 6., .12); E = lambda x, y, z=0: (M @ np.array([x, y, z, 1.]))[:3]
    for x, y, a, w, d in ((-24, 20, .2, 13, 9.5), (-6, 22, -.1, 12, 9), (13, 20, .15, 12.5, 9.2)): lhouse(b, rng, M @ T(x, y, 0, a), w, d, True, WOD if x != -6 else PLA, True, lit=.95)
    for x, y, a in ((27, 21, 1.5), (28, 6, 1.6)): lhouse(b, rng, M @ T(x, y, 0, a), 8.5, 6.5, False, SID)
    # greenhouses: five vinyl tunnels
    for i in range(5):
        x0 = -30 + i * 7.2; th = np.linspace(0, np.pi, 13); Y = np.linspace(-26, -4, 12); b.grid(np.stack([np.stack([x0 + 2.8 * np.cos(th), 0 * th + y, .7 + 2.3 * np.sin(th) ** .8], 1) for y in Y]), VIN, M=M, flip=False); [b.tube(np.c_[x0 + 2.83 * np.cos(th), 0 * th + y, .7 + 2.33 * np.sin(th) ** .8], .035, 4, ALU, M=M) for y in Y]; boxes(b, [(x0 + s * 2.8, -15, .35) for s in (-1, 1)], (.06, 22, .7), VIN, M); boxes(b, [(x0, -26, 1.3), (x0, -4, 1.3)], (1.8, .1, 2.2), ALU, M)
        for q in (-1.7, -.6, .6, 1.7): n = 40; boxes(b, np.c_[np.full(n, x0 + q) + rng.normal(0, .06, n), np.linspace(-25, -5, n), rng.uniform(.3, .55, n)], (.5, .5, .8), CAB, M, rz=rng.random(n) * 3)
    # vegetable plots in rows with crops of four kinds
    for k, (x0, x1, y0, y1, c, h, w, st) in enumerate(((8, 20, -27, -6, CAB, .34, .55, .62), (21.5, 34, -27, -14, LEA, .75, .42, .5), (21.5, 34, -12.5, -2, CAB, .22, .30, .34), (-32, -8, 1, 11, LEA, .5, .4, .5), (-5, 20, -3, 10, CAB, .30, .50, .55))):
        X = np.arange(x0 + .5, x1, 1.15); boxes(b, np.c_[X, np.full(len(X), (y0 + y1) / 2), np.full(len(X), .08)], (.75, y1 - y0, .3), EAR, M); q = grid3(X, np.arange(y0 + .4, y1, st), .24 + h / 2); q[:, :2] += rng.normal(0, .05, (len(q), 2)); q = q[rng.random(len(q)) < .94]; s = rng.uniform(.75, 1.2, len(q))[:, None]; boxes(b, q, np.c_[w * s, w * s, h * s], c, M, rz=rng.random(len(q)) * 1.57)
    for x, y in ((3, -14), (28, -20), (-20, 6)): b.cyl(E(x, y), E(x, y, 1.9), .05, .04, 5, LWD); b.cyl(E(x - .8, y, 1.45), E(x + .8, y, 1.45), .04, .04, 5, LWD); boxes(b, [(x, y, 1.25)], (.6, .25, .8), NOR, M); b.cyl(E(x, y, 1.75), E(x, y, 2.15), .32, .05, 9, THA)
    boxes(b, [(24 + i * 1.5, 13, .6) for i in range(4)], (1.2, 1.2, 1.2), THA, M); [koinobori(b, *E(x, y), a=.6 + .1 * x / 9) for x, y in ((-15, 13), (4, 14), (20, 13))]; n = 34; wood = np.c_[rng.uniform(17, 22, n), np.full(n, 25.5) + rng.uniform(-.3, .3, n), rng.uniform(.2, 1.4, n)]; [b.cyl((x, y - .5, z), (x, y + .5, z), .13, .13, 6, LWD, M=M) for x, y, z in wood]
    b.out("jp_farm", mt, C["MAIN"]); q = [E(8 + 3 * i, -30 + 27 * (i % 2) * .4 + 6) for i in range(4)]; pp.pair("field", tuple(E(14, -16)), 90, kind="jp_farm", seed=3, near=C["NEAR"], far=C["FAR"]); pp.pair("field", tuple(E(6, 4)), 0, kind="jp_farm", seed=4, near=C["NEAR"], far=C["FAR"])
def school(C, mt, rng):
    b = Build(); M = T(102, 393, 8.); w, d, h = 58, 9.5, 11.2; S_ = M @ T(4, 24.5); boxes(b, [(0, 0, h / 2)], (w, d, h), CON, S_)
    for f in range(3): z = 1.95 + f * 3.6; P = grid3((np.arange(24) - 11.5) * 2.36, [-d / 2 - .03, d / 2 + .03], z); boxes(b, P, (2.05, .08, 1.75), WIN, S_, np.repeat(rng.random(12) * .8 + .1, 4)); boxes(b, [(0, sg * (d / 2 + .10), z - 1.08) for sg in (-1, 1)], (w, .3, .16), WHI, S_); boxes(b, grid3((np.arange(13) - 6) * 4.72, [-d / 2 - .12, d / 2 + .12], z), (.42, .24, 3.6), CON, S_)
    boxes(b, [(0, -d / 2 - 1.2, h / 2 + 1.5)], (7.5, 3., h + 3.), WHI, S_); a = np.linspace(0, 6.283, 25); b.cyl((0, -d / 2 - 2.71, h + 1.), (0, -d / 2 - 2.78, h + 1.), 1.15, 1.15, 24, LAU, M=S_); [boxes(b, [(p, -d / 2 - 2.82, h + 1. + q)], (.09 + .6 * (q == 0), .04, .09 + .8 * (q > 0)), DRK, S_) for p, q in ((.3, 0.), (0, .4))]; boxes(b, [(0, -d / 2 - 2.75, 1.6)], (4.4, .1, 3.), SHP, S_, .8); rt = Build(); rooftop(rt, rng, w, d, h, False); b.merge(rt, S_)
    # gym with a barrel roof, pool, dirt ground with diamond, nets and stands
    G_ = M @ T(31, 6, 0); boxes(b, [(0, 0, 3.5)], (15, 24, 7), SID, G_); t = np.linspace(0, np.pi, 13); b.grid(np.stack([np.stack([7.9 * np.cos(t), 0 * t + y, 6.9 + 3. * np.sin(t)], 1) for y in np.linspace(-12.5, 12.5, 9)]), ALU, M=G_, smooth=True); [b.add(np.c_[7.9 * np.cos(t), 0 * t + y, 6.9 + 3. * np.sin(t)], tris=[[0, i, i + 1] if y > 0 else [0, i + 1, i] for i in range(1, 12)], mat=WHI, M=G_) for y in (-12.5, 12.5)]; boxes(b, grid3([-7.55, 7.55], np.linspace(-9, 9, 6), 5.2), (.08, 2.2, 1.3), WIN, G_, .8)
    P_ = M @ T(31, -17, 0); boxes(b, [(0, 0, .5)], (13, 21, 1.), CON, P_); boxes(b, [(0, 0, 1.03)], (10, 18, .06), BLU, P_); boxes(b, [(x, 0, 1.08) for x in (-3, -1, 1, 3)], (.12, 18, .03), WWH, P_); boxes(b, [(x, 9.6, 1.35) for x in (-4, -2, 0, 2, 4)], (.6, .6, .5), WHI, P_)
    F_ = M @ T(-9, -8, .06, math.radians(0)); R_ = 56.; boxes(b, [(0, -1, 0)], (61, 46, .10), SAND, F_); hm = np.array([-25., -19.]); r2 = 1 / math.sqrt(2); bases = [hm + 27.4 * .8 * np.array(q) for q in ((1, 0), (1, 1), (0, 1))]; boxes(b, [(*hm, .08)] + [(*q, .10) for q in bases], (.6, .6, .06), WWH, F_); L_ = 50; boxes(b, [(hm[0] + 25, hm[1], .06)], (L_, .12, .02), WWH, F_); boxes(b, [(hm[0], hm[1] + 20, .06)], (.12, 40, .02), WWH, F_); mo = hm + 11. * np.array([1, 1]); lathe(b, [(2.6, .05), (1.2, .28), (0, .30)], 14, EAR, F_, c=(*mo, 0)); u, v = np.meshgrid(np.linspace(0, np.pi / 2, 14), [24., 47.], indexing="ij"); b.grid(np.stack([np.clip(hm[0] + v * np.cos(u), -30, 30), np.clip(hm[1] + v * np.sin(u), -23, 21.5), 0 * u + .09], -1), MOS, M=F_, flip=False); th = np.linspace(-2.6, 1.0 - np.pi, 0)
    for k in range(9): a = math.radians(170 + k * 13.75); x, y = hm[0] + 5.5 * math.cos(a), hm[1] + 4.2 * math.sin(a); x, y = max(x, -31.5), max(y, -23.5); b.cyl((x, y, 0), (x, y, 8.), .09, .07, 6, 19, M=F_)
    boxes(b, [(-30.6, -19 + i * 5, 1.) for i in range(4)], (1.6, 4.6, 2.2), CON, F_); X = np.linspace(-31, 31, 32); [b.cyl((x, 22.4, 0), (x, 22.4, 5.), .05, .05, 5, 19, M=F_) for x in X[::3]]; [b.cyl((-31, 22.4, z), (31, 22.4, z), .015, .015, 3, ALU, M=F_) for z in np.arange(.4, 5.1, .5)]; b.cyl((29, -20, 0), (29, -20, 9.5), .08, .05, 7, ALU, M=F_); boxes(b, [(29.9, -20, 8.7)], (1.7, .03, 1.1), WWH, F_); boxes(b, [(30.05, -20.03, 8.7)], (.5, .04, .5), RED, F_)
    for x, y in ((-28, 19), (28, 19), (28, -8), (-29, 3)): b.cyl((x, y, 0), (x, y, 13), .16, .11, 7, ALU, M=F_); boxes(b, [(x, y, 13 + .5 * k) for k in (0, 1)], (2.2, .35, .42), 21, F_)
    P = [(-39.5, -29.5), (39.5, -29.5), (39.5, 29.8), (-39.5, 29.8)]; wallrun(b, np.array([(102 + x, 393 + y) for x, y in ((-39.5, 12), P[0], (-6, -29.5))]), 1.4, .2, .3, CON, z=8.); wallrun(b, np.array([(102 + x, 393 + y) for x, y in ((2, -29.5), P[1], P[2])]), 1.4, .2, .3, CON, z=8.); b.out("jp_school", mt, C["MAIN"])
    W = lambda x, y, z=.12: tuple((F_ @ np.array([x, y, z, 1.]))[:3]); D = [mo, hm + [.2, -.8], hm + [1, 0], *[q + [1.5, 1.] for q in bases], hm + [20, 13], hm + [14, 38], hm + [32, 32], hm + [40, 13], hm + [22, 1.5]]; pp.crowd([W(*q) for q in D], [225, 45, 60, 250, 225, 200, 230, 200, 225, 250, 0], kind="jp", seed=81, action={"stand": 2, "cheer": 1}, lod=2, coll=C["MAIN"], name="jp_crowd_baseball"); pp.groups("audience", [W(-24 + i * 9.5, 24.6 - 0, .1) for i in range(5)] , [180] * 5, kind="jp", lod=2, coll=C["MAIN"], seed=5); pp.groups("plaza", [W(40, -14), W(8, 17, 0), W(-16, 17, 0)], [0, 90, 200], kind="jp", lod=2, coll=C["MAIN"], seed=6)
def ryokan(rng, w, d, fl):
    """wooden inn with galleries, white gables and glowing paper windows, front towards -y"""
    b = Build(); fh = 3.0; h = fl * fh; boxes(b, [(0, 0, h / 2)], (w, d, h), WOD, None, .4); boxes(b, [(0, 0, -.6)], (w + .3, d + .3, 1.4), ISH); n = max(3, int(w / 1.9)); X = (np.arange(n) - (n - 1) / 2) * w / n
    for f in range(fl):
        z = f * fh; P = grid3(X, [-d / 2 - .03, d / 2 + .03], z + 1.55); boxes(b, P, (w / n - .28, .08, 1.95), WIN, None, .35 + .65 * rng.random(len(P))); boxes(b, grid3(np.r_[X - .33 * w / n, X, X + .33 * w / n], [-d / 2 - .09], z + 1.55), (.05, .05, 1.95), LWD); boxes(b, grid3([-w / 2 - .03, w / 2 + .03], np.linspace(-d * .3, d * .3, 3), z + 1.6), (.08, 1.3, 1.3), WIN, None, rng.random(6))
        if f: boxes(b, [(0, -d / 2 - .65, z)], (w + .4, 1.3, .16), WOD); boxes(b, [(0, -d / 2 - 1.26, z + 1.0), (0, -d / 2 - 1.26, z + .35)], (w + .4, .08, .08), LWD); boxes(b, grid3(np.arange(-w / 2, w / 2 + .1, .34), -d / 2 - 1.26, z + .55), (.05, .05, .95), LWD); boxes(b, grid3(np.linspace(-w / 2 - .1, w / 2 + .1, 4), -d / 2 - 1.2, z + fh / 2), (.16, .16, fh), WOD)
        else: signq(b, (w * .18, -d / 2 - .35, 2.95), 3., .75, int(rng.integers(0, 32)), I); boxes(b, [(0, -d / 2 - .8, 2.55)], (w + .4, 1.7, .12), TIL); [boxes(b, [(x, -d / 2 - 1.4, 2.15)], (.34, .34, .52), LAN if rng.random() < .6 else 22) for x in np.linspace(-w / 2, w / 2, 5)]; noren(b, -w * .2, -d / 2 - .2, 2.3, 1.8, I, NOR)
    if fl > 2 and rng.random() < .6: boxes(b, [(0, .4, h + 1.1)], (w * .42, d * .6, 2.4), PLA); boxes(b, [(0, .4 - d * .3 - .04, h + 1.2)], (w * .3, .06, 1.2), WIN, None, .95); irimoya(b, w * .42, d * .6, h + 2.2, .7, T(0, .4), 1.7, k=.4, lift=.2)
    hip(b, w, d, h, 1.5, 1.4, TIL, I, .35, .28, 7) if fl > 2 else irimoya(b, w, d, h, 1.2, I, d * .42, k=.5, lift=.3); return b
def onsen(C, mt, rng):
    b = Build(); A, B_ = L.GINZAN; ax = (B_ - A) / np.linalg.norm(B_ - A); ln = np.linalg.norm(B_ - A); nn = np.array([-ax[1], ax[0]]); a = math.atan2(ax[1], ax[0]); z0 = 4.6; V = [ryokan(rng, w, d, f) for w, d, f in ((12, 9, 4), (9.5, 8.5, 3), (14, 9.5, 3), (10, 9, 4), (8.5, 8, 2), (11, 9, 3))]; W_ = (12, 9.5, 14, 10, 8.5, 11); D_ = (9, 8.5, 9.5, 9, 8, 9); k = 0
    lo, hi = 12., ln - 5
    for sd in (-1, 1):
        s = lo; last = -1
        while s < hi - 9:
            k = int(rng.integers(0, 6)); k = (k + 1) % 6 if k == last else k; last = k; c = A + ax * (s + W_[k] / 2) + nn * sd * (8.3 + D_[k] / 2)
            if edge(c[0:1], c[1:2])[0] > 9: b.merge(V[k], T(*c, z0, a + (0 if sd > 0 else math.pi)))
            s += W_[k] + rng.uniform(.6, 1.6)
    # stream between stone banks, little weirs, arched red bridges, gas lamps, footbaths
    t = np.linspace(0, ln, 60); P = A + ax * t[:, None]; E_ = edge(P[:, 0], P[:, 1]) > 1.; P = P[E_]; ribbon(b, P, 3.7, np.full(len(P), 3.25), WTR, 5, 0.)
    for sd in (-1, 1): Q = P + nn * sd * 3.8; b.grid(np.stack([np.c_[Q, np.full(len(Q), z)] for z in (2.4, 4.72)] + [np.c_[Q + nn * sd * .55, np.full(len(Q), 4.72)]], 1), ISH, np.stack(np.broadcast_arrays(t[E_][:, None], np.array([0., 2.3, 2.9])[None]), -1), smooth=False, flip=sd > 0); ribbon(b, P + nn * sd * 6.2, 1.95, np.full(len(P), 4.70), STO, 3, 0.); [boxes(b, [(*q, 5.15)], (.10, .10, .9), WOD) for q in Q[::2]]; b.tube(np.c_[Q, np.full(len(Q), 5.55)], .05, 4, RED)
    for s in np.arange(16, ln - 4, 15.5):
        c = A + ax * s; y = np.linspace(-4.6, 4.6, 11); zz = 4.7 + 1.0 * (1 - (y / 4.6) ** 2); Mb = T(*c, 0, a); b.grid(np.stack([np.stack([0 * y + x, y, zz + z], 1) for x, z in ((-1.2, 0), (1.2, 0), (1.2, -.3), (-1.2, -.3), (-1.2, 0))], 1), RED, M=Mb, smooth=False)
        for x in (-1.15, 1.15): b.tube(np.c_[0 * y + x, y, zz + .95], .06, 5, VRM, M=Mb); boxes(b, np.c_[0 * y + x, y, zz + .45], (.09, .09, .95), VRM, Mb)
    GL = []
    for s in np.arange(9, ln - 3, 7.5):
        for sd in (-1, 1): q = A + ax * (s + 2.5 * sd) + nn * sd * 4.7; GL.append(q); b.cyl((*q, 4.6), (*q, 7.4), .06, .045, 6, DRK); boxes(b, [(*q, 7.65)], (.36, .36, .5), 21); b.cyl((*q, 7.9), (*q, 8.2), .3, .02, 6, DRK)
    for s in (20, 52, 74): q = A + ax * s - nn * 5.8; boxes(b, [(*q, 4.95)], (3.4, 1.5, .5), ISH, None, rz=a); boxes(b, [(*q, 5.17)], (2.8, .9, .1), WTR, None, rz=a)
    b.out("jp_onsenstreet", mt, C["MAIN"]); pools("jp_onsenpools", C["MAIN"], np.array(GL), 4.2, lambda x, y: np.maximum(L.wide(x, y), 3.3) + .1, (1., .55, .24), 1.); hs = lambda s, o: (A + ax * s + nn * o); pp.walkers([[tuple(hs(s, o)) for s in np.linspace(9, ln - 3, 9)] for o in (-6.3, 6.3)], kind="jp", seed=72, lod=2, coll=C["MAIN"], ground=lambda x, y: 4.74, many=22, name="jp_crowd_onsen")
    q = np.array([hs(s, o) for s in np.arange(12, ln - 5, 5.) for o in (-5.2, 5.4)]); pp.crowd([(*c, 4.74) for c in q], list(rng.uniform(0, 360, len(q))), kind="jp", seed=73, action={"stand": 2, "talk": 3, "photo": 2}, lod=2, coll=C["MAIN"], name="jp_crowd_onsen2")
def ropeway(C, mt, rng):
    b = Build(); A, B_ = L.ROPE; ax = (B_ - A) / np.linalg.norm(B_ - A); ln = np.linalg.norm(B_ - A); a = math.atan2(ax[1], ax[0]); zA, zB = hz(*A), hz(*B_); nn = np.array([-ax[1], ax[0]]); st = lambda s: A + ax * s; pts = [(4., zA + 6.4)]
    for s in (ln * .30, ln * .55, ln * .80): p = st(s); z = hz(*p); lattice(b, 15, 3.2, 1.2, RED, T(*p, z - 1, a), 6, .11); boxes(b, [(*p, z + 14.2)], (1.2, 7.4, .5), ALU, None, rz=a); pts.append((s, z + 14.6))
    pts.append((ln - 4., zB + 6.4)); t = np.linspace(4, ln - 4, 140); Z = np.interp(t, *np.array(pts).T); S_ = np.array([q[0] for q in pts])
    for u, v in zip(S_[:-1], S_[1:]): m = (t > u) & (t < v); k = (t[m] - u) / (v - u); Z[m] -= .11 * (v - u) * .35 * 4 * k * (1 - k)
    for o in (-3.1, 3.1): b.tube(np.c_[st(0) + nn * o + ax * t[:, None], Z], .045, 5, DRK); b.tube(np.c_[st(0) + nn * o + ax * t[:, None], Z - .5], .025, 4, DRK)
    for (p, z, sg) in ((A, zA, 1), (B_, zB, -1)):
        S = T(*p, z, a + (0 if sg > 0 else math.pi)); boxes(b, [(-4, 0, 2.2), (-3, 0, 5.4)], [(11, 13, 5.), (12, 12, .4)], CON, S); boxes(b, [(-4, -6.55, 2.), (-4, 6.55, 2.)], (9, .1, 2.2), WIN, S, .9); boxes(b, grid3([-8.6, 2.4], [-5.6, 5.6], 7.), (.4, .4, 3.4), RED, S); roof(b, 13, 12.4, 8.6, 2.2, .9, RED, S @ T(-3.2, 0), None, 1.2, .02, .16, PLA); signq(b, (-4, -6.7, 4.2), 5., 1.2, 7, S); [b.cyl((1.2, o, 6.4), (1.2, o + .3, 6.4), 1.6, 1.6, 18, YEL, M=S) for o in (-3.1, 2.8)]
    b.out("jp_ropeway", mt, C["MAIN"]); g = Build(); boxes(g, [(0, 0, -4.1)], (2.7, 4.4, 2.5), RED); boxes(g, [(0, 0, -3.8)], (2.74, 4.44, 1.15), WIN, None, .95); boxes(g, [(0, 0, -2.75)], (2.8, 4.5, .2), WWH); g.cyl((0, 0, -2.7), (0, 0, 0), .10, .10, 7, ALU); boxes(g, [(0, 0, -.1)], (.35, 1.8, .4), DRK); SRC = bpy.data.collections.new("jp_src_gondola"); go = g.out("jp_gondola_0", mt, SRC)
    import a4traffic as TR
    TR.shuttle("jp_ropegondola_a", C["MAIN"], [go], np.c_[st(0) + nn * 3.1 + ax * t[:, None], Z], [ln / 2 - 4], [0], ln / 2 - 9, 225); TR.shuttle("jp_ropegondola_b", C["MAIN"], [go], np.c_[st(0) - nn * 3.1 + ax * t[:, None], Z][::-1], [ln / 2 - 4], [0], ln / 2 - 9, 225)
def tiplake(C, mt, rng):
    """fishing village round the mountain lake at the inner tip"""
    b = Build(); cx, cy, rx, ry = L.LAKE2; zw = L.LAKE2_Z; a = np.linspace(0, 2 * np.pi, 73); r = np.array([1.35 for _ in a]); v = np.stack([np.c_[cx + rx * k * np.cos(a), cy + ry * k * np.sin(a), np.full(73, zw)] for k in (0, 1.25)]); b.grid(v, WTR, v[..., :2], flip=True, smooth=False); R_ = []; n = 0
    def shore(t):
        for k in np.arange(.8, 1.5, .01):
            x, y = cx + rx * k * math.cos(t), cy + ry * k * math.sin(t)
            if hz(x, y) > zw + .05: return x, y, math.atan2(y - cy, x - cx)
        return x, y, t
    for t in np.linspace(0, 2 * np.pi, 21)[:-1]:
        x, y, q = shore(t); hx, hy = x + 7.5 * math.cos(q), y + 7.5 * math.sin(q); h = hz(hx, hy); R_.append((x, y, q)); u = float(edge(np.array([hx]), np.array([hy]))[0])
        if u > 7 and float(L.road_d(np.array([hx]), np.array([hy]))[0]) > 4.5: lhouse(b, rng, T(hx, hy, max(h, zw + .6), q + math.pi / 2), rng.uniform(6.2, 8), 6.4, None, WOD if rng.random() < .6 else None, rng.random() < .25); n += 1
    for i in range(0, 20, 2):                                                                                                # jetties with boats, racks between the houses
        x, y, q = R_[i]; l = rng.uniform(7, 12); M = T(x + .8 * math.cos(q), y + .8 * math.sin(q), zw, q + math.pi); boxes(b, [(l / 2, 0, .55)], (l, 1.5, .10), LWD, M); [b.cyl((s, o, -2.), (s, o, 1.0), .09, .08, 6, WOD, M=M) for s in np.arange(1, l, 2.2) for o in (-.7, .7)]; [boat(b, M @ T(l * k, o, 0, rng.normal(math.pi / 2, .1)), 5.6, 1.5, WWH if rng.random() < .6 else LWD, rng.random() < .4, int(rng.choice([NOR, RED, 19, BLU]))) for k, o in ((.45, 1.9), (.75, -1.9))]; x, y, q = R_[i + 1]; rack(b, T(x + 1.6 * math.cos(q), y + 1.6 * math.sin(q), max(hz(x + 1.6 * math.cos(q), y + 1.6 * math.sin(q)), zw + .1), q + math.pi / 2))
    tr = __import__("fill_castle").small_torii(); b.merge(tr, T(cx + 4, cy - 12, zw - .6, .3, 2.6)); print("tip houses", n); [boat(b, T(cx + rng.uniform(-14, 14), cy + rng.uniform(-20, 20), zw, rng.random() * 6.3), 6, 1.6, WWH, True) for _ in range(6)]
    for i in range(3): k = .45 + .2 * i; q = np.linspace(0, 2 * np.pi, 22); b.tube(np.c_[cx + rx * .5 * np.cos(q) * k, cy + 8 + ry * .4 * np.sin(q) * k, np.full(22, zw + .06)], .13, 5, YEL if i % 2 else RED) if i < 1 else None
    b.out("jp_tiplake", mt, C["MAIN"]); q = [R_[i] for i in range(20)]; pp.crowd([(x + 2.6 * math.cos(t), y + 2.6 * math.sin(t), max(hz(x + 2.6 * math.cos(t), y + 2.6 * math.sin(t)), zw)) for x, y, t in q for _ in (0,)], [math.degrees(-t) for x, y, t in q], kind="jp_farm", seed=74, action={"stand": 2, "stoop": 2, "squat": 1}, lod=2, coll=C["MAIN"], name="jp_crowd_fish"); pools("jp_tippools", C["MAIN"], np.array([(x + 3 * math.cos(t), y + 3 * math.sin(t)) for x, y, t in q if float(edge(x + 3 * math.cos(t), y + 3 * math.sin(t))) > 6.5]), 5., lambda x, y: np.maximum(L.wide(x, y), zw) + .05, (1., .6, .3), .7)
def funaya(C, mt, rng):
    """boat houses standing in the big lake, houses behind them on the exit bank"""
    b = Build(); cx, cy, rx, ry = L.LAKE; zw = L.LAKE_Z; ld = lambda x, y: float(L.fast(x, y, "l")); n = 0; S = []
    def shore(t):
        for k in np.arange(.7, 1.5, .008):
            x, y = cx + rx * k * math.cos(t), cy + ry * k * math.sin(t)
            if ld(x, y) > -.2: return x, y
        return x, y
    T_ = np.radians(np.r_[np.linspace(-118, -28, 11), np.linspace(24, 58, 5)])
    for t in T_:
        x, y = shore(t); x2, y2 = shore(t + .03); q = math.atan2(y2 - y, x2 - x); no = np.array([math.sin(q), -math.cos(q)]); c = np.array([x, y]) - no * 1.0; dc, zc = L.dcam([c[0]], [c[1]])
        if polydist(np.array([x]), np.array([y]), L.OUTLET)[0][0] < 9 or edge(np.array([c[0]]), np.array([c[1]]))[0] < 6 or (dc[0] < 8 and zc[0] < zw + 11): continue
        M = T(*c, zw, q + math.pi); w = rng.uniform(5.4, 6.8); d = 8.6; col = int(rng.choice([WOD, WOD, PLA, SID])); [b.cyl((sx * w / 2 * .94, sy * d / 2 * .94, -3), (sx * w / 2 * .94, sy * d / 2 * .94, .6), .16, .16, 7, WOD, M=M) for sx in (-1, 1) for sy in (-1, 0, 1)]; boxes(b, [(sg * w / 2, 0, 1.5) for sg in (-1, 1)] + [(0, d / 2, 1.5)], [(.14, d, 2.4)] * 2 + [(w, .14, 2.4)], WOD, M); boxes(b, [(0, .8, .2)], (w - .4, d - 2.2, .14), LWD, M) if n % 2 else boat(b, M @ T(0, -1.2, 0, math.pi), 6.4, 1.7, WWH, False, int(rng.choice([NOR, 19, BLU]))); boxes(b, [(0, 0, 2.75)], (w + .1, d + .1, .22), WOD, M); boxes(b, [(0, 0, 4.05)], (w, d, 2.5), col, M); boxes(b, [(0, -d / 2 - .03, 4.1)], (w * .8, .08, 1.5), WIN, M, .85); boxes(b, grid3(np.linspace(-w * .4, w * .4, 5), -d / 2 - .08, 4.1), (.07, .06, 1.6), LWD, M); boxes(b, [(0, -d / 2 - .5, 2.95)], (w, 1., .1), LWD, M); boxes(b, [(0, -d / 2 - .95, 3.75), (0, -d / 2 - .95, 3.4)], (w, .06, .06), LWD, M); boxes(b, grid3(np.linspace(-w / 2, w / 2, 9), -d / 2 - .95, 3.35), (.05, .05, .85), LWD, M); boxes(b, grid3([-w / 2 - .04, w / 2 + .04], [-2, 1.6], 4.1), (.08, 1.2, 1.1), WIN, M, rng.random(4)); roof(b, d, w, 5.2, w * .30, .7, TIL if rng.random() < .7 else RUS, M @ rotz(math.pi / 2), None, .55, .05, .14, col); boxes(b, [(w / 2 + .3, 1.4, 3.6)], (.32, .8, .6), WHI, M); X = np.arange(-w * .3, w * .32, .45); boxes(b, np.c_[X, 0 * X - d / 2 - .9, 0 * X + 3.5], np.c_[0 * X + .36, 0 * X + .03, rng.uniform(.4, .8, len(X))], rng.choice([LAU, NOR, RED, LAU], len(X)), M); n += 1; S.append((*c, q))
        k = 1.35; bx, by = np.array([x, y]) + no * 9.5
        if edge(np.array([bx]), np.array([by]))[0] > 7 and polydist(np.array([bx]), np.array([by]), L.LANE)[0][0] > 9 and polydist(np.array([bx]), np.array([by]), L.OUTLET)[0][0] > 11: lhouse(b, rng, T(bx, by, hz(bx, by), q + math.pi), 7.2, 6.8, True)
    # quay with nets, crates, floats, racks and a small light on the exit bank south of the stream, fishing boats moored in front
    for t in np.radians([-20, -10, 14]):
        x, y = shore(t); q = t + math.pi / 2
        if polydist(np.array([x]), np.array([y]), L.OUTLET)[0][0] > 7: rack(b, T(x + 2.5 * math.cos(t), y + 2.5 * math.sin(t), hz(x + 2.5 * math.cos(t), y + 2.5 * math.sin(t)), q), 5.)
    for i, t in enumerate(np.radians(np.arange(-112, -20, 9.))): k = .80; x, y = cx + rx * k * math.cos(t), cy + ry * k * math.sin(t); d_, zc = L.dcam([x], [y]); d_[0] > 6 and boat(b, T(x, y, zw, t + rng.normal(1.57, .3)), rng.uniform(5.5, 7.5), 1.8, WWH, i % 2 == 0, int(rng.choice([NOR, RED, 19, BLU])))
    print("boat houses", n); b.out("jp_funaya", mt, C["MAIN"])
def build(C):
    mt = fillmats(); farm(C, mt, np.random.default_rng(11)); school(C, mt, np.random.default_rng(12)); onsen(C, mt, np.random.default_rng(13)); ropeway(C, mt, np.random.default_rng(14)); tiplake(C, mt, np.random.default_rng(15)); funaya(C, mt, np.random.default_rng(16))
