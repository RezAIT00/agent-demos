"""Second village, the edge of Cairo with its brick towers, pigeon towers, workers' village and quarry, farmsteads, ferry stage."""
from fillkit import *
import village
def dish(b, M, r=.55): th = np.linspace(0, 2 * np.pi, 13); q = np.linspace(0, r, 5); el, az = .75, 2.6; R1 = np.array([[1, 0, 0], [0, math.cos(el), -math.sin(el)], [0, math.sin(el), math.cos(el)]]); Mx = np.eye(4); Mx[:3, :3] = rotz(az)[:3, :3] @ R1; Mx[:3, 3] = (0, 0, .95); b.grid(np.stack([q[:, None] * np.cos(th), q[:, None] * np.sin(th), np.repeat(.8 * q[:, None] ** 2, 13, 1)], -1), DSH, M=M @ Mx); b.cyl((0, 0, 0), (0, 0, .95), .035, .035, 5, MET, M=M)
def pigeon(b, M, h=11., r=2.4):
    """mud pigeon tower: cone with rows of holes and perch sticks"""
    z = np.linspace(0, 1, 9); pr = np.c_[r * (1 - .52 * z ** 1.2), h * z]; lathe(b, pr, 18, MUB, M); lathe(b, [(r * .48, h), (r * .40, h + .5), (r * .22, h + .95), (0, h + 1.1)], 18, LIW, M); lathe(b, [(r * .52, h - .3), (r * .60, h - .1), (r * .52, h + .1)], 18, LIW, M)
    for k, zz in enumerate(np.arange(2.2, h - .4, .62)):
        rr = np.interp(zz / h, z, pr[:, 0]); a = np.arange(0, 2 * np.pi, .62 / rr) + (k % 2) * .31 / rr; c = np.c_[rr * np.cos(a), rr * np.sin(a), np.full(len(a), zz)]; boxes(b, c, (.10, .20, .22), DARK, M, rz=a); k % 3 == 1 and boxes(b, c[::2] * [1.09, 1.09, 1] - [0, 0, .16], (.6, .05, .05), SWO, M, rz=a[::2])
def block(b, rng, M, w, d, fl, done):
    """unfinished Cairo apartment house: concrete frame, brick infill, balconies, washing, roof with rebar, dishes, tanks, pigeon loft"""
    fh = 3.0; h = fl * fh; nx, ny = max(2, int(w / 3.6)), max(2, int(d / 3.8)); face = int(rng.choice([LIM, LIW, BRI, MUB], p=[.32, .22, .30, .16])); boxes(b, [(0, 0, h / 2)], (w, d, h), BRI, M); boxes(b, grid3(0, 0, np.arange(fl + 1) * fh), (w + .14, d + .14, .30), CNC, M)
    for k in range(4):
        ww, dd, n = (w, d, nx) if k % 2 == 0 else (d, w, ny); Mk = M @ rotz(k * math.pi / 2); X = np.linspace(-ww / 2, ww / 2, n + 1); boxes(b, grid3(X, -dd / 2 - .02, h / 2), (.34, .14, h), CNC, Mk); xc = (X[1:] + X[:-1]) / 2
        if face != BRI and k in (0, done): boxes(b, [(0, -dd / 2 - .06, h / 2)], (ww + .1, .10, h), face, Mk)
        P = grid3(xc, -dd / 2 - .12, np.arange(fl) * fh + 1.65); m = rng.random(len(P)) < .88; boxes(b, P[m], (1.35, .10, 1.45), SWO if rng.random() < .5 else DSH, Mk); boxes(b, P[m] - [0, .05, 0], (1.15, .06, 1.25), WIN, Mk, rng.random(m.sum())); s = rng.random(len(P)) < .4; boxes(b, P[s & m] + [.62, -.12, 0], (.55, .05, 1.3), int(rng.choice([SBL, SGR, SWO])), Mk)
        if k in (0, 2, done):
            q = P[(rng.random(len(P)) < .55) & (P[:, 2] > 3)]; boxes(b, q - [0, .45, 1.10], (2.5, 1.1, .14), CNC, Mk); boxes(b, q - [0, .97, .65], (2.5, .08, .85), int(rng.choice([BRI, LIW, CNC])), Mk); u = q[rng.random(len(q)) < .6]
            if len(u): t = (u[:, None] + np.c_[np.arange(5) * .46 - .92, np.full(5, -1.06), np.full(5, -.05)][None]).reshape(-1, 3); boxes(b, t, np.c_[np.full(len(t), .36), np.full(len(t), .03), rng.uniform(.5, 1.0, len(t))], rng.choice([CRE, CBL, CWH, CYE, CWH, CAN], len(t)), Mk)
        u = P[rng.random(len(P)) < .22]; boxes(b, u - [.95, .12, .3], (.75, .3, .55), DSH, Mk)
    boxes(b, [(sx * (w / 2 - .1), sy * (d / 2 - .1), h + .8) for sx in (-1, 1) for sy in (-1, 1)] + [(0, sy * (d / 2 - .1), h + .8) for sy in (-1, 1)], (.34, .34, 1.6), CNC, M); [b.cyl((*(M @ (x, y, h + 1.5, 1))[:3],), (*(M @ (x + .03, y, h + 2.4, 1))[:3],), .025, .02, 3, MET) for x in (-w / 2 + .1, w / 2 - .1) for y in (-d / 2 + .1, d / 2 - .1)]; boxes(b, [(0, sg * (d / 2), h + .45) for sg in (-1, 1)], (w, .14, .9), BRI, M); boxes(b, [(w * .22, d * .18, h + 1.4)], (3., 3., 2.8), BRI, M)
    for _ in range(int(rng.integers(4, 9))): dish(b, M @ T(rng.uniform(-w * .42, w * .42), rng.uniform(-d * .42, d * .42), h + .1), rng.uniform(.45, .8))
    for _ in range(int(rng.integers(1, 4))): x, y = rng.uniform(-w * .35, w * .2), rng.uniform(-d * .35, d * .3); b.cyl((x, y, h + .7), (x, y, h + 2.1), .62, .62, 12, int(rng.choice([WHI, SBL, DSH])), M=M); boxes(b, [(x, y, h + .4)], (1.2, 1.2, .6), BRI, M)
    if rng.random() < .35: x, y = -w * .25, d * .2; boxes(b, [(x, y, h + 3.2)], (2.4, 2.4, 2.2), SWO, M); [b.cyl((x + i, y + j, h), (x + i, y + j, h + 2.4), .06, .06, 4, SWO, M=M) for i in (-1.1, 1.1) for j in (-1.1, 1.1)]; boxes(b, grid3(x + np.arange(-.9, 1, .45), y - 1.22, [h + 2.7, h + 3.3, h + 3.9]), (.24, .05, .24), DARK, M); boxes(b, [(x, y, h + 4.4)], (2.9, 2.9, .10), CBL, M)
    t = np.arange(-w / 2 + .6, w / 2 - .5, .5); boxes(b, np.c_[t, 0 * t - d * .12, 0 * t + h + 1.35], np.c_[0 * t + .38, 0 * t + .03, rng.uniform(.5, .95, len(t))], rng.choice([CRE, CBL, CWH, CYE, CWH], len(t)), M); boxes(b, [(0, -d / 2 - .8, 3.05)], (w, 1.5, .1), int(rng.choice([CRE, SGR, SBL, CAN])), M); boxes(b, grid3(np.linspace(-w * .36, w * .36, 3), -d / 2 - .16, 1.4), (w * .26, .1, 2.4), LMP if False else BLB if rng.random() < .25 else SWO, M)
def cairo(C, mt, rng):
    n_, cx, cy, hx, hy, a, zp, _ = L.PADS[1]; b = Build(); GX, GY = 13.2, 14.5; N = 0; P, H_ = [], []
    for i in range(6):
        for j in range(5):
            x, y = cx - hx + 7 + i * GX + rng.normal(0, .5), cy - hy + 6.6 + j * GY + (i % 2) * 1.2
            if float(edge(np.array([x + 7]), np.array([y - 7]))[0]) < 7 or float(L.road_d(np.array([x]), np.array([y]))[0]) < 8.5: continue
            if i == 2 and j == 2: continue
            block(b, rng, T(x, y, zp - .1, (0 if j % 2 else math.pi) + rng.normal(0, .03)), rng.uniform(9.5, 11.6), rng.uniform(9.5, 11.2), int(rng.integers(5, 13)), 1 + int(rng.integers(0, 3))); N += 1
        P += [(cx - hx + 7 + i * GX + 6.4, cy - hy + 14 + k * 24, zp + .06) for k in (0, 1)]; H_ += [0, 180]
    x, y = cx - hx + 7 + 2 * GX, cy - hy + 6.6 + 2 * GY; b2 = Build(); village.minaret(b2, x, y, zp); b.merge(b2, matmap={3: ROOF, 12: LIM, 13: LIW, 14: GLD, 15: WIN, 16: BLB}); [pigeon(b, T(cx - hx + dx, cy + hy + 4 + dy, hz(cx - hx + dx, cy + hy + 4 + dy)), h, r) for dx, dy, h, r in ((4, 1, 12, 2.6), (10, 3, 9, 2.1), (70, 0, 10, 2.3))]
    # wires across the lanes, rubble, stalls
    for _ in range(26): p, q = rng.uniform((cx - hx, cy - hy), (cx + hx, cy + hy)), rng.uniform(8, 14); an = rng.random() * 6.3; cable(b, (*p, zp + 9), (p[0] + q * math.cos(an), p[1] + q * math.sin(an), zp + 9 + rng.uniform(-2, 2)), .8, .03, DARK, 7)
    [awn(b, T(p[0] + rng.uniform(-1, 1), p[1] + 7 * s, zp, rng.random() * 3), 3., 2.4, 2.5, int(rng.choice([CRE, CBL, CYE, CAN]))) for p in P for s in (-1, 0)]; b.out("eg_cairo", mt, C["MAIN"]); print("[eg] cairo blocks", N)
    for i, (p, h) in enumerate(zip(P, H_)): pp.pair("street", p, h, kind="eg", seed=70 + i, near=C["NEAR"], far=C["FAR"])
    pp.pair("market", (cx + 6, cy - 2, zp + .06), 0, kind="eg", seed=84, near=C["NEAR"], far=C["FAR"]); import a4traffic as TR
    v = TR.vehicles(["car_minivan", "car_oldsedan", "car_hatch"], 1); S = bpy.data.collections.new("eg_src_parkc"); [S.objects.link(o) for o in v]; k = 34; X = np.c_[cx - hx + 7 + rng.integers(0, 6, k) * GX + rng.choice([-5.6, 6.0], k), rng.uniform(cy - hy, cy + hy, k)]; X = X[edge(X[:, 0], X[:, 1]) > 6]; scatter("eg_parkedcairo", S, np.c_[X, np.full(len(X), zp + .05)], rng.choice([0, math.pi], len(X)) + rng.normal(0, .06, len(X)), 1., rng.integers(0, 3, len(X)), C["MAIN"]); G_ = np.array([p[:2] for p in P] + [(p[0], p[1] + 11) for p in P]); pools("eg_cairopools", C["MAIN"], G_, 7., L.wide, (1., .56, .22), .8)
def mudvillage(C, mt, rng, name, vx, vy, vr, vs, nmax, seed, core=None):
    """houses with light walls, courtyards, ovens, straw roofs"""
    b = Build(); P = []
    for _ in range(2200):
        a, r = rng.random() * 6.283, rng.random() ** .5; x, y = vx + math.cos(a) * r * vr * .95, vy + math.sin(a) * r * vs * .95; w, d = rng.uniform(5.5, 10.5), rng.uniform(5, 8.5); R_ = math.hypot(w, d) / 2 * .93
        if edge(np.array([x]), np.array([y]))[0] < R_ + 3 or float(L.road_d(np.array([x]), np.array([y]))[0]) < R_ + 1 or abs((y - vy) - .1 * (x - vx)) < R_ * .7 + 1.5: continue
        if all(math.hypot(x - p[0], y - p[1]) > (R_ + p[2]) * .88 for p in P): P.append((x, y, R_, w, d))
        if len(P) >= nmax: break
    for x, y, _, w, d in P:
        z = hz(x, y); h = float(rng.choice([3.2, 3.6, 6.3, 6.6], p=[.38, .27, .2, .15])); M = T(x, y, z, .1 + rng.normal(0, .08)); mt_ = int(rng.choice([MUA, MUB, MUC, LIM], p=[.35, .3, .2, .15])); battered(b, w, d, -.7, h, .16, M, mt_, 3, 4); boxes(b, [(0, sg * (d / 2 - .3), h + .2) for sg in (-1, 1)] + [(sg * (w / 2 - .3), 0, h + .2) for sg in (-1, 1)], [(w - .3, .28, .5)] * 2 + [(.28, d - .3, .5)] * 2, mt_, M)
        for k, (ww, dd) in enumerate(((w, d), (d, w), (w, d), (d, w))): Mk = M @ rotz(k * math.pi / 2); n = max(1, int(ww / 2.6)); q = grid3((np.arange(n) - (n - 1) / 2) * ww / n, -dd / 2 + .06, np.arange(max(1, int(h // 3))) * 3. + 1.7); q = q[rng.random(len(q)) < .8]; boxes(b, q, (.95, .16, 1.2), LIM, Mk); boxes(b, q - [0, .07, 0], (.75, .06, 1.0), WIN, Mk, rng.random(len(q))); u = q[rng.random(len(q)) < .5]; boxes(b, u - [0, .11, 0], (.4, .05, 1.0), int(rng.choice([SBL, SGR, SWO])), Mk)
        boxes(b, [(rng.uniform(-w * .3, w * .3), -d / 2 - .02, 1.05)], (1.05, .16, 2.1), int(rng.choice([SBL, SGR, SWO])), M); c = rng.random()
        if c < .35: n = 9; boxes(b, np.c_[rng.uniform(-w * .35, w * .35, n), rng.uniform(-d * .35, d * .35, n), np.full(n, h + .22)], (1., .5, .36), STR, M, rz=rng.random(n) * 3)
        elif c < .6: dish(b, M @ T(rng.uniform(-w * .3, w * .3), 0, h)); b.cyl((w * .2, d * .2, h), (w * .2, d * .2, h + 1.2), .45, .45, 12, WHI, M=M)
        elif c < .8: boxes(b, [(0, 0, h + 2.1)], (w * .7, d * .6, .12), THA, M); [b.cyl((i * w * .33, j * d * .28, h), (i * w * .33, j * d * .28, h + 2.1), .05, .05, 4, SWO, M=M) for i in (-1, 1) for j in (-1, 1)]
        if rng.random() < .4: lump(b, rng, (M @ (w / 2 + 1.1, -d * .2, .35, 1))[:3], .8, MUB, .8, .1); boxes(b, [(w / 2 + 1.1, -d * .2 - .75, .4)], (.5, .2, .4), DARK, M)
        if rng.random() < .35: t = np.arange(6) * .5; boxes(b, np.c_[t - 1.2, 0 * t - d / 2 - 1.6, 0 * t + 1.6], np.c_[0 * t + .4, 0 * t + .03, rng.uniform(.5, .95, 6)], rng.choice([CRE, CBL, CWH, CYE], 6), M); [b.cyl((q_, -d / 2 - 1.6, 0), (q_, -d / 2 - 1.6, 2.15), .04, .04, 4, SWO, M=M) for q_ in (-1.6, 1.7)]
    if core: core(b)
    b.out("eg_" + name, mt, C["MAIN"]); print("[eg]", name, len(P)); return P
def second(C, mt, rng):
    vx, vy, vr, vs = L.VILLAGE2
    def core(b): pigeon(b, T(vx - 24, vy - 21, hz(vx - 24, vy - 21)), 12, 2.7); pigeon(b, T(vx - 18, vy - 25, hz(vx - 18, vy - 25)), 9.5, 2.2); pigeon(b, T(vx - 29, vy - 17, hz(vx - 29, vy - 17)), 8.5, 2.1); M = T(vx - 2, vy - 1.5, hz(vx, vy)); boxes(b, [(0, 0, 2.6)], (8, 7, 5.6), LIW, M); lathe(b, [(2.7, 5.2), (2.7, 6.2), (2.2, 7.6), (1.2, 8.6), (0, 9.)], 18, SGR, M); lathe(b, [(1.15, 0), (1.0, 11), (1.5, 11.4), (1.5, 11.8), (.8, 11.9), (.75, 14), (1., 14.2), (.5, 15.4), (0, 16.4)], 14, LIW, M, c=(5.6, 1, 0)); lathe(b, [(1.54, 11.85), (1.62, 11.9), (1.54, 11.95)], 14, BLB, M, c=(5.6, 1, 0))
    mudvillage(C, mt, rng, "village2", vx, vy, vr, vs, 34, 61, core); [pp.pair("street", (vx + x, vy + .1 * x, hz(vx + x, vy + .1 * x) + .05), 84, kind="eg", seed=90 + i, near=C["NEAR"], far=C["FAR"]) for i, x in enumerate((-10,))]; pp.pair("market", (vx - 14, vy + 3, hz(vx - 14, vy + 3) + .05), 90, kind="eg", seed=93, near=C["NEAR"], far=C["FAR"]); G_ = np.array([(vx + t, vy + .1 * t) for t in np.arange(-28, 20, 8.)]); pools("eg_village2pools", C["MAIN"], G_, 6., L.wide, (1., .5, .2), .6)
def workers(C, mt, rng):
    """pyramid builders' town as excavated walls, bread ovens, the quarry with an unfinished obelisk still in the rock"""
    n_, cx, cy, hx, hy, a, zp, _ = L.PADS[7]; b = Build(); N = 0
    for i in range(9):
        for j in range(4):
            x0, y0 = cx - hx + 6 + i * 10.6 + (j % 2) * 1.5, cy - hy + 7 + j * 11.5 + 1.5
            if x0 > cx + 2 or rng.random() < .1: continue
            w, d = rng.uniform(7.5, 9.4), rng.uniform(7, 9.4); M = T(x0 + w / 2, y0 + d / 2, zp, rng.normal(0, .03)); q = [(-w / 2, 0, .55, d), (w / 2, 0, .55, d), (0, -d / 2, w, .55), (0, d / 2, w, .55), (rng.uniform(-.2, .2) * w, d * .22, .45, d * .55), (-w * .2, rng.uniform(-.1, .1) * d, w * .55, .45)]
            for x, y, ww, dd in q: k = max(2, int(max(ww, dd) / 1.6)); t = (np.arange(k) + .5) / k - .5; h = np.clip(rng.uniform(.5, 1.6) + .7 * fbm(t * 4 + x0, t * 0 + y0, 3, 3), .2, 2.2); boxes(b, np.c_[x + t * ww * (ww > dd), y + t * dd * (dd >= ww), h / 2 - .1], np.c_[np.full(k, ww / k + .02 if ww > dd else ww), np.full(k, dd / k + .02 if dd >= ww else dd), h + .2], MUA if (i + j) % 3 else LBL, M)
            for _ in range(3): lathe(b, [(.34, 0), (.30, .35), (.20, .5), (.26, .6)], 9, MUC, M, c=(rng.uniform(-w * .35, w * .35), rng.uniform(-d * .35, d * .35), 0)); N += 1
    # quarry steps and the obelisk
    Q = T(cx + 52, cy - 2, zp); u, v = np.meshgrid(np.linspace(-34, 34, 69), np.linspace(-23, 22, 46), indexing="ij"); e = np.maximum(np.abs(u) / 34, np.abs(v) / 23); lv = np.floor((1 - np.clip((e - .55) / .42, 0, 1)) * 4 + .8 * fbm(np.floor(u / 3), np.floor(v / 3), 2, 3)) ; dp = -np.clip(lv, 0, 4) * 1.15; ob = (np.abs(v + 2) < 2.3 + .012 * (u + 20)) & (np.abs(u) < 19); tr = (np.abs(v + 2) < 3.5 + .012 * (u + 20)) & (np.abs(u) < 20.2) & ~ob; dp = np.where(ob, -2.6, np.where(tr, -5.4, dp)); b.grid(np.stack([u, v, dp + .15 + .05 * fbm(u, v, 3, 9)], -1), LBL, np.stack([u, v], -1), M=Q, smooth=False, flip=False); battered(b, 37.5, 4.2, -2.6, -.55, .05, Q @ T(0, -2), GRN, 2, 2); n = 40; boxes(b, np.c_[rng.uniform(-30, 30, n), rng.uniform(5, 19, n), np.full(n, -3.6)], np.c_[rng.uniform(1, 2.6, n), rng.uniform(.9, 1.8, n), rng.uniform(.8, 1.4, n)], LBL, Q, rz=rng.random(n) * 3); R_ = 0
    b.out("eg_workers", mt, C["MAIN"]); pp.groups("plaza", [(cx - 60, cy + 2, zp + .1), (cx + 52, cy + 17, zp - 2.2)], [0, 40], kind="ke_safari", lod=2, coll=C["MAIN"], seed=97)
def build(C):
    mt = fillmats(); cairo(C, mt, np.random.default_rng(61)); second(C, mt, np.random.default_rng(62)); workers(C, mt, np.random.default_rng(63))
