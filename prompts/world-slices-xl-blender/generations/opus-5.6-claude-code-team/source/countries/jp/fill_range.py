"""Golf driving range by the western face: green net cage, two-storey tees, players, car park; and terraced plots on the strip down to the fishing village."""
from fillkit import *
PAD = next(p for p in L.PADS if p[0] == "range")
def build(C):
    mt = fillmats(); rng = np.random.default_rng(91); M_ = C["MAIN"]; _, cx, cy, hx, hy, a, zp, _b = PAD; M = T(cx, cy, zp, a); W = lambda x, y, z=.06: tuple((M @ np.array([x, y, z, 1.]))[:3]); b = Build()
    g = mat("jp_rangenet"); u = g.uv(); ln = ((u.x / .5).frac().lt(.06) + (u.y / .5).frac().lt(.06)).min(1.); NET = len(mt); mt.append(g.out(g.mixs(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), g.adds(g.shader("BsdfDiffuse", Color=(.02, .16, .07, 1)), g.shader("BsdfTranslucent", Color=(.02, .13, .06, 1))), ln * .5 + .20)))
    FLD = len(mt); mt.append(glow("jp_rangelamp", (1., .95, .82), .4, 40.)); g = mat("jp_rangeturf"); p = g.pos(); n = g.noise(p, .5, 5, .6); st = (g.uv().y / 6.).frac().lt(.5); mt.append(g.out(g.bsdf(g.mix(g.mix((.045, .12, .025), (.075, .17, .035), st), (.14, .16, .05), n.ss(.52, .7) * .6), .9, g.bump(g.noise(p, 9., 4, .6), .03, .6)))); TUR = FLD + 1
    # ---- ground: turf, greens, distance boards, balls, asphalt with bays
    x0, x1, yb, yf, H = -hx + 1.2, hx - 1.2, -hy + 1.2, 12.6, 23.
    q = grid3(0, 0, 0); X = np.linspace(x0, x1, 9); Y = np.linspace(yb, yf, 25); XX, YY = np.meshgrid(X, Y, indexing="ij"); b.grid(np.stack([XX, YY, .10 + .22 * fbm(XX / 6, YY / 6, 3, 5) * ss(0, 4, YY - yb)], -1), TUR, np.stack([XX, YY], -1), M=M, flip=False, smooth=True)
    for x, y, r in ((-5, 2, 2.6), (5.5, -8, 3.), (-4.5, -17, 3.2), (4, -27, 3.6), (-6.5, -31, 2.4)):
        lathe(b, [(r * 1.25, .20), (r, .42), (0, .50)], 20, GRS, M @ T(x, y)); b.cyl((x, y, .4), (x, y, 2.9), .03, .03, 5, WHI, M=M); boxes(b, [(x + .38, y, 2.6)], (.7, .03, .45), RED, M)
    for k, y in enumerate((4, -6, -16, -26)): boxes(b, [(-10.2, y, 1.1), (10.2, y, 1.1)], (1.6, .10, 1.), YEL if k % 2 else WHI, M); boxes(b, [(-10.2, y + .06, 1.1), (10.2, y + .06, 1.1)], (.9, .04, .5), NOR, M)
    n = 900; P = np.c_[rng.uniform(x0 + .5, x1 - .5, n), yf - 1 - (yf - yb - 2) * rng.beta(1.5, 1.6, n), np.full(n, .36)]; boxes(b, P, (.13, .13, .13), WHI, M)
    boxes(b, [(0, (yf + 10.6 + hy) / 2, .04)], (2 * hx - 1.6, hy - yf - 10.8, .10), ASP, M); [boxes(b, grid3(np.arange(-hx + 2, hx - 1, 2.55), y, .10), (.10, 4.4, .02), WHI, M) for y in (hy - 3.2,)]
    # ---- cage: steel masts with stays, head cables, net bellies in the wind
    ms = [(s * (hx - 1.1), y) for s in (-1, 1) for y in np.linspace(yb, yf + 1, 6)] + [(x, yb) for x in np.linspace(-hx + 1.1, hx - 1.1, 4)[1:-1]]
    for x, y in ms: lattice(b, H + 1., .85, .45, ALU, M @ T(x, y), 9, .06)
    def netq(A, B_, zt, belly):
        A, B_ = np.array(A, float), np.array(B_, float); l = np.hypot(*(B_ - A)); s = np.linspace(0, 1, 7); t = np.linspace(0, 1, 9); S_, TT = np.meshgrid(s, t, indexing="ij"); nn = np.array([-(B_ - A)[1], (B_ - A)[0]]) / l; w = belly * np.sin(np.pi * S_) * np.sin(np.pi * TT) ** .7; xy = A + (B_ - A) * S_[..., None] + nn * w[..., None]; z = .2 + (zt - .2 - .5 * np.sin(np.pi * S_)) * TT; b.grid(np.concatenate([xy, z[..., None]], -1), NET, np.stack([S_ * l, z], -1), M=M, smooth=True)
    ys = np.linspace(yb, yf + 1, 6); xs = np.linspace(-hx + 1.1, hx - 1.1, 4)
    for s in (-1, 1):
        for p_, q_ in zip(ys[:-1], ys[1:]): netq((s * (hx - 1.1), p_), (s * (hx - 1.1), q_), H, .55)
    for p_, q_ in zip(xs[:-1], xs[1:]): netq((p_, yb), (q_, yb), H, .55)
    for zc in (H, H * .5): R_ = [(-hx + 1.1, y) for y in ys[::-1]] + [(x, yb) for x in xs[1:]] + [(hx - 1.1, y) for y in ys[1:]]; [b.cyl((*p_, zc), (*q_, zc), .035, .035, 4, DRK, M=M, caps=False) for p_, q_ in zip(R_[:-1], R_[1:])]
    # ---- tee building: two floors of bays, back wall, stairs, sign, lamps
    d0 = yf + .4; D = 7.4; w = 2 * hx - 3.; nb = 8; bx = (np.arange(nb) - (nb - 1) / 2) * w / nb
    for f in range(2):
        z = .15 + 3.3 * f; boxes(b, [(0, d0 + D / 2, z)], (w, D, .30), CON, M); boxes(b, grid3(bx, d0 + 1.6, z + .17), (w / nb - .5, 2.1, .05), GRS, M); boxes(b, grid3((np.arange(nb + 1) - nb / 2) * w / nb, d0 + 1.9, z + .75), (.06, 2.6, 1.2), ALU, M); boxes(b, [(0, d0 + D - .1, z + 1.65)], (w, .2, 3.), PLA, M)
        boxes(b, grid3(bx, d0 + D + .03, z + 1.7), (1.5, .08, 1.2), WIN, M, rng.random(nb)); boxes(b, grid3(bx + .6, d0 + 3.9, z + .45), (.9, .5, .8), RED, M); boxes(b, grid3(bx - .3, d0 + 4.9, z + .4), (1.5, .45, .45), WOD, M); boxes(b, grid3(bx, d0 + .5, z + 3.0), (1.3, .18, .12), FLD, M); b.cyl((-w / 2, d0 + .1, z + 1.), (w / 2, d0 + .1, z + 1.), .03, .03, 4, ALU, M=M) if f else None
    boxes(b, grid3((np.arange(nb // 2 + 1) - nb / 4) * 2 * w / nb, d0 + .25, 3.4), (.22, .22, 6.8), WHI, M); boxes(b, [(0, d0 + D / 2 - .5, 6.95)], (w + 1., D + 1.6, .28), WHI, M); boxes(b, grid3(np.linspace(-w / 2, w / 2, 14), d0 + D / 2 - .5, 7.12), (.12, D + 1.4, .10), ALU, M)
    boxes(b, [(-w * .2, d0 + D - .6, 8.6)], (9.4, .4, 2.9), NOR, M); [signq(b, (-w * .2, d0 + D - .6 + s * .24, 8.6), 9., 2.5, 9, M @ T(0, 0, 0, 0) if s < 0 else M @ T(-w * .4, 2 * (d0 + D - .6), 0, math.pi)) for s in (-1, 1)]; boxes(b, grid3(np.linspace(-w * .2 - 4, -w * .2 + 4, 4), d0 + D - .3, 7.6), (.12, .12, 1.4), ALU, M)
    for k in range(14): boxes(b, [(w / 2 + .1 - k * .28, d0 + D + 1., .2 + k * .235)], (.30, 1.3, .08), ALU, M)
    # lamp masts light the field after dark
    lp = [(s * (hx - 1.1), y) for s in (-1, 1) for y in (yf - 6, -4, -22)]
    for x, y in lp: s = np.sign(x); boxes(b, [(x - s * .5, y + o, H - 3.) for o in (-.8, 0, .8)], (.25, .65, .5), FLD, M)
    b.out("jp_drivingrange", mt, M_); pools("jp_rangepool", M_, np.array([W(x, y)[:2] for x in (-6, 6) for y in (4, -9, -22)]), 11., lambda x, y: L.wide(x, y) + .5, (1., .95, .82), 5.)
    # ---- players, coach, cars
    P = [W(q_, d0 + 1.6, .35 + 3.3 * f) for f in range(2) for q_ in bx if rng.random() < .9]; hd = -math.degrees(a); pp.crowd(P, list(180 + hd + rng.uniform(-25, 25, len(P))), kind="jp", seed=92, action={"stand": 2, "wave": 1, "work": 3}, lod=2, coll=M_, name="jp_crowd_range")
    P = [W(q_ + .9, d0 + 5.4, .35 + 3.3 * f) for f in range(2) for q_ in bx if rng.random() < .5]; pp.crowd(P, list(180 + hd + rng.uniform(-60, 60, len(P))), kind="jp", seed=93, action={"sit": 1, "talk": 2, "stand": 1}, lod=2, coll=M_, name="jp_crowd_range2")
    import a4traffic as TR; v = TR.vehicles(["car_compact", "car_hatch", "car_minivan", "car_sedan", "car_van"], 1); S_ = bpy.data.collections.new("jp_src_rangecar"); [S_.objects.link(o) for o in v]; X = np.arange(-hx + 3.3, hx - 2, 2.55); X = X[rng.random(len(X)) < .85]; scatter("jp_parkedrange", S_, np.array([W(x, hy - 3.2, .1) for x in X]), a + rng.choice([0, math.pi], len(X)), 1., rng.integers(0, 5, len(X)), M_)
    print("[jp] driving range at", [round(v_) for v_ in W(0, 0)])
