"""The open desert: walled monastery, white chalk mushrooms, whale skeleton, rock arch, expedition, acacias and shrubs, gazelles, vultures, and a small find in every quiet spot."""
from fillkit import *
def monastery(C, mt, rng):
    n_, cx, cy, hx, hy, a, zp, _ = L.PADS[2]; M = T(cx, cy, hz(cx, cy), a); b = Build(); W, D = 32., 26.; t = np.linspace(-.5, .5, 13)
    for k in range(4):
        w, d = (W, D) if k % 2 == 0 else (D, W); Mk = M @ rotz(k * math.pi / 2); x = np.linspace(-w / 2, w / 2, 17); h = 8.2 + .35 * np.sin(x * .8 + k) + .2 * rng.normal(size=17); b.grid(np.stack([np.c_[x, np.full(17, -d / 2 - o), hh] for o, hh in ((.75, np.full(17, -.6)), (.45, h * .5), (.12, h - .3), (-.1, h), (-.7, h), (-.8, np.full(17, -.3)))], 1), MUB, np.stack(np.broadcast_arrays(x[:, None], np.array([0, 4, 8, 8.4, 9, 17.])[None]), -1), M=Mk, flip=True); lathe(b, [(2.1, -.6), (1.75, 5), (1.5, 9.0), (1.65, 9.1), (1.65, 9.7), (1.3, 9.7)], 16, MUB, Mk, c=(-w / 2, -d / 2, 0)); boxes(b, grid3(np.linspace(-w / 2 + 3, w / 2 - 3, 9), -d / 2 - .30, 6.6), (.25, .5, .7), DARK, Mk)
    boxes(b, [(0, -D / 2 - .7, 2.2)], (4.6, 2.0, 5.6), LIW, M); boxes(b, [(0, -D / 2 - 1.75, 1.5)], (2., .14, 3.), SWO, M)
    def dome(x, y, z, r, m=LIW): lathe(b, [(r * 1.05, z), (r * 1.05, z + r * .5)] + [(r * math.cos(q), z + r * .5 + r * 1.02 * math.sin(q)) for q in np.linspace(0, np.pi / 2, 8)], 20, m, M, c=(x, y, 0)); boxes(b, [(x, y, z + r * 1.52 + .5), (x, y, z + r * 1.52 + .65)], [(.09, .09, 1.1), (.6, .09, .09)], MET, M)
    boxes(b, [(5, 3, 3.)], (13, 9, 6.4), LIW, M); [dome(x, y, 6.1, r) for x, y, r in ((5, 3, 2.7), (1, 5, 1.5), (9, 5, 1.5), (1, 1, 1.5), (9, 1, 1.5))]
    for x in (-3.8, -.4): battered(b, 2.7, 2.7, 0, 13.4, .15, M @ T(x, -3.5), LIW, 2, 2); boxes(b, grid3([x], [-3.5], [11.2]), (2.85, 1.1, 1.9), DARK, M); boxes(b, grid3([x], [-3.5], [11.2]), (1.1, 2.85, 1.9), DARK, M); dome(x, -3.5, 13.4, 1.35)
    battered(b, 8, 8, -.5, 12.5, .3, M @ T(-10.5, 6.5), MUB, 3, 3); boxes(b, grid3([-12.5, -10.5, -8.5], 2.55, [5, 8, 10.6]), (.6, .3, 1.), DARK, M); dome(-10.5, 6.5, 12.5, 1.6); [boxes(b, [(x, -9.4, 1.7)], (3.3, 4.6, 3.6), LIM if i % 2 else MUB, M) or lathe(b, [(1.7 * math.cos(q), 3.4 + 1.1 * math.sin(q)) for q in np.linspace(0, np.pi / 2, 6)], 12, LIW, M, c=(x, -9.4, 0)) or boxes(b, [(x, -7.05, 1.1)], (.9, .1, 2.), SBL, M) for i, x in enumerate((-12.6, -8.9, 4.4, 8.1, 11.8))]
    b.out("eg_monastery", mt, C["MAIN"]); P = [(M @ (x, y, .05, 1))[:3] for x, y in ((-6, -6), (-4.6, -7), (0, -16), (1.4, -17), (12, -3), (-5, 2), (3, -5))]; pp.crowd([tuple(p) for p in P], list(rng.uniform(0, 360, len(P))), kind="eg", seed=201, action={"stand": 1, "talk": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_monks"); an = np.array([(M @ (x, y, 0, 1))[:2] for x, y in ((0, -17), (12, -2), (-3, 0))]); pools("eg_monpools", C["MAIN"], an, 6., L.wide, (1., .6, .28), .6)
def free(x, y, m):
    x, y = np.asarray(x, float), np.asarray(y, float); from flora import dcam, sph; k = (L.wide(x, y, "z") > m) & (edge(x, y) > m + 2) & (np.hypot(x, y) < 1190 - m) & (np.hypot(x, y) > 64 + m) & (L.wide(x, y, "d") > 9 + m) & (L.oasis_d(x, y) > 14 + m) & ~sph(x, y) & (dcam(x.ravel(), y.ravel()).reshape(x.shape) > m + 5)
    for cx, cy, w, *_ in L.PYR: k &= np.maximum(np.abs(x - cx), np.abs(y - cy)) > w / 2 + m + 2
    for c in L.CAUSE: k &= polydist(x, y, c)[0] > 7 + m
    return k
def chalk(C, mt, rng):
    """chalk rocks as in the White Desert: worn stumps in groups on cracked chalk floors, all cut by the same north wind; no two alike, none round"""
    b = Build(); n = 0; ok = lambda x, y: free(x, y, 2.) & (np.hypot((x + 40) / 34, (y - 246) / 44) < 1) | free(x, y, 2.) & (np.hypot((x - 66) / 22, (y - 212) / 30) < 1); W = 1.95      # wind direction
    def rock(x, y, s, kind, res=(31, 21)):
        a, q = np.linspace(0, 2 * np.pi, res[0]), np.linspace(0, 1, res[1]); A, Q = np.meshgrid(a, q); sd = rng.random() * 99; h = dict(stump=3.4, tower=5.4, table=1.5, neck=3.9)[kind] * s
        pr = np.interp(q, *dict(stump=((0, .12, .35, .6, .82, .94, 1), (1.9, 1.45, 1.15, 1.30, 1.18, .86, 0)), tower=((0, .15, .4, .62, .8, .93, 1), (1.75, 1.3, .98, .90, .74, .50, 0)), table=((0, .35, .8, .95, 1), (3.0, 2.7, 2.35, 1.9, 0)), neck=((0, .1, .26, .40, .52, .74, .90, 1), (1.75, 1.25, .86, .92, 1.22, 1.30, .92, 0)))[kind])
        c, k = np.cos(A), np.sin(A); lay = np.floor(Q * h / .42 + 1.2 * fbm(c * .8 + sd, k * .8, 3, 5)); led = np.sin(lay * 12.9 + sd) * .10 + .10 * ((Q * h / .42) % 1)                                                     # beds of different hardness
        R = pr[:, None] * (1 + .62 * fbm(c * 1.05 + sd, k * 1.05 + Q * .9, 4, 7) + .26 * fbm(c * 3.1 + sd, k * 3.1 + Q * h * .8, 4, 9) + led * (Q < .93)); R[:, -1] = R[:, 0]; X, Y = R * c * 1.45 * s, R * k * .80 * s; X = X + .30 * h * Q ** 1.6 * rng.normal(0, .5) + .3 * s * fbm(Q * 3 + sd, Q * 0, 3, 11); lean = rng.normal(0, .10)
        top = h * Q * (1 + .16 * fbm(X * .8 / s + sd, Y * .8 / s, 3, 13)); cw, sw = math.cos(W + lean), math.sin(W + lean); b.grid(np.stack([x + X * cw - Y * sw, y + X * sw + Y * cw, hz(x, y) - .4 + top], -1), CHK, np.stack([A * 2, Q * h], -1), flip=False, smooth=False)
    for x, y in poisson(rng, 26, (-110, 150, 100, 300), 15., ok, 60):
        g = rng.uniform(.8, 1.5); k = int(rng.integers(3, 7)); rr, aa = np.linspace(0, 1, 9), np.linspace(0, 2 * np.pi, 41); Rr = g * 6.2 * (1 + .55 * fbm(np.cos(aa) * 1.3 + x, np.sin(aa) * 1.3 + y, 4, 15)); Rr[-1] = Rr[0]; PX, PY = x + rr[:, None] * Rr * np.cos(aa), y + rr[:, None] * Rr * np.sin(aa)
        b.grid(np.stack([PX, PY, L.wide(PX, PY) + .16 * (1 - rr[:, None] ** 5) - .12 + .13 * fbm(PX / 1.6, PY / 1.6, 4, 17)], -1), CHK, np.stack([PX, PY], -1), flip=False, smooth=False)                    # chalk floor
        for i in range(k):
            t, d = rng.random() * 6.28, (rng.uniform(1.8, 5.6) * g if i else 0.); px, py = x + d * math.cos(t), y + d * math.sin(t)
            if not ok(np.array([px]), np.array([py]))[0]: continue
            rock(px, py, rng.uniform(.85, 1.55) * g if i == 0 else rng.uniform(.30, .85) * g, str(rng.choice(["stump", "tower", "table", "neck"], p=[.36, .26, .22, .16])), (31, 21) if i == 0 else (19, 13)); n += 1
        [lump(b, rng, (x + rng.normal(0, 4.4 * g), y + rng.normal(0, 4.4 * g), hz(x, y) + .02), rng.uniform(.10, .45), CHK, .55, .55, (8, 6)) for _ in range(16)]
    b.out("eg_chalkrocks", mt, C["MAIN"]); print("[eg] chalk rocks", n)
def whale(C, mt, rng):
    """fossil whale lying in the sand, ring of stones, a sign, two palaeontologists"""
    x, y = -14., 118.; b = Build(); s = np.linspace(0, 15.5, 44); X = x - 5 + s * .82; Y = y + 2.4 * np.sin(s / 5.2); Z = L.wide(X, Y) + .22
    for i, (p, q, r) in enumerate(zip(X, Y, Z)):
        k = np.interp(s[i], (0, 3, 8, 15.5), (.26, .34, .32, .12)); an = math.atan2(.46 * math.cos(s[i] / 5.2), .82); M = T(p, q, r, an); b.cyl((-.13, 0, 0), (.13, 0, 0), k, k, 9, LIW, M=M); boxes(b, [(0, 0, k * 1.35), (0, -k * 1.5, 0), (0, k * 1.5, 0)], [(.08, .10, k * 1.2), (.14, k * 1.3, .06), (.14, k * 1.3, .06)], LIW, M)
        if 2.2 < s[i] < 8.4: [b.tube([M @ np.array([0, o * r_ * math.sin(t), -.2 + .9 * (1 - math.cos(t)) * 0 + .75 * math.sin(t * 1.4) , 1]) @ np.eye(4)[:, :3] for t, r_ in zip(np.linspace(.15, 1.7, 7), np.linspace(1.4, 1.9, 7))], np.linspace(.07, .035, 7), 5, LIW) for o in (-1, 1)]
    H_ = T(X[0], Y[0], Z[0], math.pi + .5); [b.tube([(H_ @ (q, o * (.55 * (1 - q / 3.4) + .08), .12, 1))[:3] for q in np.linspace(0, 3.2, 8)], np.linspace(.24, .07, 8), 6, LIW) for o in (-1, 1)]; lump(b, rng, (H_ @ (-.1, 0, .25, 1))[:3], .62, LIW, .7, .2); [boxes(b, [(*(H_ @ (q, o * (.55 * (1 - q / 3.4) + .08), .32, 1))[:3],)], (.08, .06, .2), LIW) for q in np.linspace(.8, 3, 8) for o in (-1, 1)]
    a = np.linspace(0, 2 * np.pi, 46); [lump(b, rng, (x + 1 + 10.5 * math.cos(t), y + 5.4 * math.sin(t), hz(x + 1 + 10.5 * math.cos(t), y + 5.4 * math.sin(t)) + .05), rng.uniform(.18, .3), LBL, .7, .25, (7, 5)) for t in a]; q = (x + 2, y - 7.); [b.cyl((q[0] + o, q[1], hz(*q)), (q[0] + o, q[1], hz(*q) + 1.2), .05, .05, 5, SWO) for o in (-.6, .6)]; boxes(b, [(*q, hz(*q) + 1.2)], (1.6, .08, .8), SWO); b.out("eg_whale", mt, C["MAIN"]); pp.crowd([(x + 3, y - 2.6, hz(x + 3, y - 2.6)), (x + 4.4, y + 3.2, hz(x + 4, y + 3)), (x + 1, y - 8.6, hz(x + 1, y - 8.6)), (x + 2.6, y - 8.8, hz(x + 2, y - 8.6))], [10, 190, 0, 10], kind="us", seed=211, action={"stoop": 1, "stand": 1, "photo": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_whale")
def arch(C, mt, rng):
    """natural arch and two needles of layered sandstone"""
    b = Build(); x, y = -44., 178.; a = .5; t = np.linspace(-.12, np.pi + .12, 27); v = np.linspace(0, 2 * np.pi, 15); d = np.array([math.cos(a), math.sin(a)]); G = np.zeros((27, 15, 3))
    for i, q in enumerate(t): r = 1.35 + 1.5 * abs(math.cos(q)) ** 2.2; c = np.array([6.2 * math.cos(q), 0, 8.4 * math.sin(q) - .8]); k = r * (1 + .28 * fbm(np.cos(v) + i * .32, np.sin(v) + 3, 4, 9)); k[-1] = k[0]; e = np.array([math.cos(q), 0, math.sin(q)]); G[i] = c + e * (k * np.cos(v))[:, None] + np.array([0, 1.25, 0]) * (k * np.sin(v))[:, None]
    b.grid(np.concatenate([np.array([x, y]) + G[..., :1] * d + G[..., 1:2] * np.array([-d[1], d[0]]), hz(x, y) + G[..., 2:]], -1), SST, np.stack(np.meshgrid(t * 7, v, indexing="ij"), -1), flip=True)
    for ox, oy, h, r in ((11, 6, 9, 1.9), (-12, 4, 6.5, 2.2), (15, 1, 4, 1.8)): q, A = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 2 * np.pi, 15), indexing="ij"); R = r * (1.25 - .75 * q ** 1.5) * (1 + .3 * fbm(np.cos(A) + ox, np.sin(A) + q * 3, 4, 3)) * np.where(q > .995, 0, 1); R[:, -1] = R[:, 0]; b.grid(np.stack([x + ox + R * np.cos(A), y + oy + R * np.sin(A), hz(x + ox, y + oy) - .5 + h * q], -1), SST, np.stack([A * r, q * h], -1), flip=False)
    b.out("eg_arch", mt, C["MAIN"])
def L_dcam(x, y): from flora import dcam; return float(dcam(np.array([x]), np.array([y]))[0])
def ruin(b, r, M, near):
    """broken house walls: squared stone in courses, or mud brick melted to a round crest; blocks missing towards the ends, some lying beside"""
    st = r.random() < .55; an = math.atan2(M[1, 0], M[0, 0]); W = lambda u, v: (M @ np.array([u, v, 0, 1.]))[:2]
    for (u0, v0), (u1, v1) in (((-6, 0), (5.6, 0)), ((-6, 5), (.6, 5)), ((-6, .9), (-6, 4.2))):
        l = math.hypot(u1 - u0, v1 - v0); t = math.atan2(v1 - v0, u1 - u0); ph = r.random() * 9; h = .50 if st else .62
        for f in range(3):
            q = -.25 * (f % 2)
            while q < l:
                w = r.uniform(.8, 1.6) if st else r.uniform(1.2, 2.1); m = q + w / 2; q += w; keep = 1. if f == 0 else (.95 if f == 1 else .60) - .55 * abs(math.sin(m * .55 + ph)) - .25 * f * (m > l * .7)
                if r.random() > keep: continue
                p = W(u0 + math.cos(t) * m, v0 + math.sin(t) * m); z = hz(*p) + .08 + f * h * (1. if st else .82); d = (w - .03, .72, h - .01) if st else (w + .12, .80 - .10 * f, h + .10)
                if near: wblock(b, (*p, z + .12), d, LBL if st else MUA, None, r.random(), .07 if st else .22, .035 if st else .09, r.uniform(0, 90), an + t + r.normal(0, .02), .5, False)
                else: battered(b, d[0], d[1], -.1, h, .05 if st else .14, T(*p, z, an + t), LBL if st else MUA, 2, 2)
    for _ in range(7):
        p = W(r.uniform(-7, 6), r.uniform(-2.5, 7)); d = (r.uniform(.5, 1.1), r.uniform(.4, .7), r.uniform(.3, .5))
        if near: wblock(b, (*p, hz(*p) + .08), d, LBL if st else MUA, None, r.random(), .10, .05, r.uniform(0, 90), r.random() * 3)
        else: battered(b, d[0], d[1], -.1, d[2], .06, T(*p, hz(*p), r.random() * 3), LBL if st else MUA, 2, 2)
def finds(C, mt, rng):
    """a small story in every quiet spot: cairns, block piles, wall stubs, shafts with a windlass, bones, wells, fallen columns, survey posts"""
    b = Build(); P = poisson(rng, 900, (-480, 80, 480, 1185), 21., lambda x, y: free(x, y, 5.) & ((L.wide(x, y, "f") > 6) | (L.wide(x, y, "d") > 150)), 60); cnt = np.zeros(8, int); men = []
    for x, y in P:
        z = hz(x, y); M = T(x, y, z, rng.random() * 6.3); k = int(rng.choice(8, p=[.12, .27, .16, .09, .08, .08, .10, .10])) if y > 640 else int(rng.choice(8, p=[.24, .16, .12, .02, .20, .12, .06, .08])); cnt[k] += 1
        g = lambda u, v, dz=0.: (lambda q: (q[0], q[1], hz(*q) + dz))((M @ (u, v, 0, 1))[:2])
        if k == 0: h = 0.; [(lump(b, rng, (x, y, z + .2 + h + .16 * i), .75 - .10 * i, LBL, .6, .25, (9, 6))) for i in range(6)]; b.cyl((x, y, z), (x, y, z + 2.6), .04, .03, 5, SWO); boxes(b, [(*(M @ (.35, 0, 2.3, 1))[:3],)], (.7, .02, .4), CRE, None, rz=1.)
        elif k == 1: m = int(rng.integers(9, 24)); u = rng.normal(0, 2.8, (m, 2)); [battered(b, *(s := rng.uniform((.8, .6), (2.3, 1.4))), -.2, rng.uniform(.5, 1.1), .06, T(*g(*q), rng.random() * 3) @ rotz(0), LBL, 2, 2) for q in u]
        elif k == 2: from_path = L_dcam(x, y); rng.random(48); ruin(b, np.random.default_rng(int(x * 7 + y * 13) % 99991), M, from_path < 75)
        elif k == 3: boxes(b, [(0, sg * 1.3, .3) for sg in (-1, 1)] + [(sg * 1.3, 0, .3) for sg in (-1, 1)], [(3.4, .7, .9)] * 2 + [(.7, 1.9, .9)] * 2, LBL, M); boxes(b, [(0, 0, .42)], (1.9, 1.9, .05), DARK, M); [b.cyl((sg * 1.5, o, .5), (sg * 1.5, 0, 2.2), .05, .05, 5, SWO, M=M) for sg in (-1, 1) for o in (-.7, .7)]; b.cyl((-1.6, 0, 2.2), (1.6, 0, 2.2), .10, .10, 8, SWO, M=M); b.cyl((0, 0, 2.2), (0, 0, .4), .02, .02, 4, SWO, M=M); heap(b, rng, *(M @ (4.6, 1, 0, 1))[:2], 2.6, 1.3, SND); men += [(*g(2.6, 0), rng.random() * 360), (*g(-1, 2.5), rng.random() * 360)]
        elif k == 4: u = np.linspace(-1.1, 1.3, 9); [b.tube([g(q, o * .62 * math.sin(t), .05 + .62 * math.sin(t * .9)) for t in np.linspace(.1, 2.1, 6)], .03, 4, LIW) for q in u for o in (-1, 1)]; b.tube([g(q, 0, .10) for q in np.linspace(-2.6, 2., 12)], .07, 5, LIW); lump(b, rng, g(2.9, .5, .12), .28, LIW, .6, .2, (8, 6)); [b.tube([g(2.9 + .2 * i, .5 + o * .25 * i ** .7, .25 + .12 * i) for i in range(4)], .03, 4, LIW) for o in (-1, 1)]; [b.cyl(g(*rng.normal(0, 2, 2), .05), g(*rng.normal(0, 2, 2), .05), .035, .035, 5, LIW) if False else None for _ in range(3)]
        elif k == 5: lathe(b, [(1.25, -.3), (1.2, .8), (.9, .85), (.88, .1), (0, .1)], 14, LBL, M); [b.cyl((sg * 1.2, 0, 0), (sg * 1.2, 0, 2.3), .08, .07, 6, SWO, M=M) for sg in (-1, 1)]; b.cyl((-1.3, 0, 2.3), (1.3, 0, 2.3), .06, .06, 6, SWO, M=M); [lathe(b, [(.05, 0), (.24, .1), (.28, .4), (.13, .6)], 8, MUC, M, c=(1.9 + .6 * i, .5 * (i % 2), 0)) for i in range(4)]; boxes(b, [(0, -3.2, .25)], (3.2, 1., .6), LBL, M); men += [(*g(1.8, -1.2), rng.random() * 360)]
        elif k == 6: q = rng.random() * 3; [b.cyl(g(-4 + 2.2 * i, .15 * (i % 2), .55), g(-4 + 2.2 * i + 1.9, .2 * (i % 2), .55), .72, .70, 14, SST) for i in range(4)]; lathe(b, [(1.1, -.2), (1.1, .4), (.8, .45), (.76, 1.9), (0, 1.95)], 14, SST, T(*g(-6.5, 2))); battered(b, 1.9, 1.9, 0, .8, -.25, T(*g(5.8, .8)), SST, 2, 2)
        else: [b.cyl(g(u, v), g(u, v, 1.2), .03, .03, 4, SWO) for u in (-3, 0, 3) for v in (-3, 0, 3)]; [b.tube([g(u, v, .9) for v in (-3, 0, 3)], .012, 3, CRE) for u in (-3, 0, 3)]; [b.cyl(g(4.6 + .5 * math.cos(t), .5 * math.sin(t)), g(4.6, 0, 1.5), .03, .025, 4, SWO) for t in (0, 2.1, 4.2)]; boxes(b, [g(4.6, 0, 1.6)], (.25, .3, .3), CYE); men += [(*g(5.4, 0), 90.), (*g(-1, 1.4), rng.random() * 360)]
    trimwedge(b.out("eg_finds", mt, C["MAIN"]), .1); pp.crowd([m[:3] for m in men], [m[3] for m in men], kind="eg", seed=221, action={"stand": 2, "stoop": 1, "squat": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_finds"); print("[eg] finds", len(P), cnt, "people", len(men))
def nature(C, mt, rng):
    dp = linkcol("shared/desert_plants.blend", ["shrub_sage_a", "shrub_brush_a", "shrub_brush_b", "shrub_thin_a", "shrub_green_b", "grass_dry_a", "grass_dry_b"]); br = linkcol("shared/broadleaf.blend", ["TREE_young_FAR", "TREE_slim_FAR"]); den = lambda x, y: np.clip(.35 + 1.5 * fbm(x / 34., y / 34., 4, 231), .03, 1)
    # bushes stand in clumps where water gathers; close to the camera path hardly any single ones
    EYE = np.array([(-168, 618), (-110, 622), (-40, 620), (45, 624), (110, 640), (173, 658)]); away = lambda P: np.sqrt(((np.asarray(P)[:, None] - EYE[None])**2).sum(2)).min(1)
    c_ = poisson(rng, 230, (-480, 70, 480, 1190), 17., lambda x, y: free(x, y, 3.) & (L.wide(x, y, "f") > 6) & (rng.random(np.shape(x)) < den(x, y)), 80); c_ = c_[(away(c_) > 26) | (rng.random(len(c_)) < .25)]
    P = np.concatenate([np.c_[rng.normal(x, w, n), rng.normal(y, w * .6, n)] for (x, y), n, w in zip(c_, rng.integers(7, 26, len(c_)), rng.uniform(1.8, 5.5, len(c_)))]); S_ = poisson(rng, 620, (-480, 70, 480, 1190), 9., lambda x, y: free(x, y, .6) & (L.wide(x, y, "f") > 2) & (rng.random(np.shape(x)) < den(x, y)), 60); P = np.concatenate([P, S_[away(S_) > 115]]); P = P[free(P[:, 0], P[:, 1], .6) & (L.wide(*P.T, "f") > 2)]
    k = L.wide(*P.T); g_ = group("eg_src_desertbush", list(dp.values())); scatter("eg_desertbush", g_, np.c_[P, k - .06], None, rng.uniform(.45, 1.35, len(P)) * np.where(rng.random(len(P)) < .1, 1.3, 1.), rng.choice(len(dp), len(P), p=[.28, .19, .15, .15, .02, .11, .10]), C["MAIN"], sway=.0)
    A = poisson(rng, 95, (-480, 70, 480, 1190), 23., lambda x, y: free(x, y, 3.) & (L.wide(x, y, "f") > 6) & (rng.random(np.shape(x)) < den(x, y)), 60); scatter("eg_acacias", group("eg_src_acacia", [tinted(br[k_], 1.15, .47, .8, "eg") for k_ in br]), on(A, -.1), None, np.c_[rng.uniform(.6, .95, (len(A), 1)).repeat(2, 1), rng.uniform(.38, .55, len(A))], None, C["MAIN"]); print("[eg] desert bushes", len(P), "acacias", len(A))
    an = linkcol("shared/animals.blend", ["HERD_GAZELLE_A", "HERD_GAZELLE_B"]); ok = lambda x, y: free(x, y, 11.); Q = poisson(rng, 11, (-420, 150, 420, 1150), 85., ok, 80); [inst(C, f"eg_gazelles_{i}", an["HERD_GAZELLE_" + "AB"[i % 2]], tuple(q), rng.random() * 6.3) for i, q in enumerate(Q)]; bd = linkcol("shared/birds.blend", ["FLOCK_VULTURES", "FLOCK_CROWS"]); [place(C, f"eg_birds_{i}", bd[n], x, y, z, 0, s) for i, (n, x, y, z, s) in enumerate((("FLOCK_VULTURES", -230, 700, 0, .9), ("FLOCK_VULTURES", 60, 1050, 10, 1.), ("FLOCK_CROWS", 82, 408, 30, 1.), ("FLOCK_CROWS", 20, 230, 14, .8), ("FLOCK_VULTURES", -20, 300, 0, .7)))]; print("[eg] gazelle herds", len(Q))
def expedition(C, mt, rng):
    """convoy of off-roaders on the dune crest, tyre tracks, dune riders, kite"""
    import a4traffic as TR
    v = TR.vehicles(["car_defender", "car_pickup"], 1); S = bpy.data.collections.new("eg_src_expo"); [S.objects.link(o) for o in v]; b = Build(); ln = spline([(-236, 640), (-206, 616), (-170, 604), (-138, 584), (-118, 560)], 60); ln = ln[free(ln[:, 0], ln[:, 1], 1.)]
    if len(ln) > 12: t = np.gradient(ln, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([-t[:, 1], t[:, 0]], 1); [ribbon(b, ln + n * o, .16, L.wide(*(ln + n * o).T) + .03, MUA, 3, 0.) for o in (-.8, .8)]; i = np.linspace(4, len(ln) - 5, 5).astype(int); scatter("eg_convoy", S, on(ln[i], .02), np.arctan2(-t[i, 0], t[i, 1]) + math.pi, 1., np.arange(5) % 2, C["MAIN"]); pp.crowd([(*(ln[j] + n[j] * 2.4), hz(*(ln[j] + n[j] * 2.4))) for j in i], [90] * 5, kind="us", seed=241, action={"photo": 2, "stand": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_expo"); b.out("eg_tracks", mt, C["MAIN"])
def build(C):
    mt = fillmats(); monastery(C, mt, np.random.default_rng(91)); chalk(C, mt, np.random.default_rng(92)); whale(C, mt, np.random.default_rng(93)); arch(C, mt, np.random.default_rng(94)); finds(C, mt, np.random.default_rng(95)); nature(C, mt, np.random.default_rng(96)); expedition(C, mt, np.random.default_rng(97))
