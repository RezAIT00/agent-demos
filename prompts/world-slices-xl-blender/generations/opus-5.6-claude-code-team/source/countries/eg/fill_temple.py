"""Temple in the Luxor manner: pylon with flag masts, obelisks and colossi, courts and halls of papyrus columns, avenue of sphinxes down to a quay; the megalithic temple in front of the Great Sphinx with its ditch walls."""
from fillkit import *
def column(b, M, h, r, kind="bud", broken=1., n=14):
    """papyrus column: base drum, swelling shaft, closed or open capital, abacus"""
    pr = [(r * 1.45, 0), (r * 1.45, .35), (r * .86, .36), (r * 1.02, .36 + h * .10), (r * .90, h * .70)]
    if broken < 1: pr = [(a, min(z, h * broken)) for a, z in pr[:4]] + [(r * .95, h * broken), (0, h * broken + .1)]; lathe(b, pr, n, SST, M); return
    if kind == "bud": pr += [(r * .92, h * .74), (r * 1.14, h * .78), (r * 1.06, h * .87), (r * .74, h * .94)]
    else: pr += [(r * .92, h * .78), (r * 1.0, h * .84), (r * 1.75, h * .94), (r * 1.80, h * .95), (r * .9, h * .951)]
    lathe(b, pr, n, SST, M); boxes(b, [(0, 0, h * .97)], (r * 1.55, r * 1.55, h * .07), SST, M); [lathe(b, [(r * .93, h * q), (r * .965, h * (q + .006)), (r * .93, h * (q + .012))], n, SST, M) for q in (.70, .715, .73)]
def tower(b, M, w, d, h, off):
    battered(b, w, d, -.5, h, off, M, SST, 7, 9); z = np.array([0, .25, .5, .8, 1.0]) * 1.6; o = np.array([0, .10, .35, .85, .90]); W, D = w - 2 * off, d - 2 * off
    for k in range(4):
        A, B_ = (W / 2, D / 2) if k % 2 == 0 else (D / 2, W / 2); b.grid(np.stack([np.stack([s * (A + o), -(B_ + o), h + z], 1) for s in (-1, 1)]), SST, M=M @ rotz(k * math.pi / 2), smooth=False)
    boxes(b, [(0, 0, h + 1.65)], (W + 1.7, D + 1.7, .12), SST, M); C_ = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]; [b.cyl((x, y, 0), (x - math.copysign(off, x), y - math.copysign(off, y), h), .28, .24, 7, SST, M=M) for x, y in C_]
def obelisk(b, M, h=22.): boxes(b, [(0, 0, .45), (0, 0, 1.5)], [(4.4, 4.4, 1.2), (3.2, 3.2, 1.2)], SGR_, M); battered(b, 2.5, 2.5, 2.1, 2.1 + h, .42, M, SGR_, 2, 2); battered(b, 1.66, 1.66, 2.1 + h, 4.2 + h, .80, M, GLD, 2, 2)
SGR_ = GRN
def luxor(C, mt, rng):
    n_, cx, cy, hx, hy, a, zp, _ = L.PADS[0]; M = T(cx, cy, zp, a + math.pi); b = Build()                                                                 # local -y looks down the avenue
    F = lambda x, y, z=0., r=0., s=1.: M @ T(x, y, z, r, s)
    for s in (-1, 1): tower(b, F(s * 13.2, -41), 20.5, 7.6, 19., 1.5); [(boxes(b, [(s * x, -45.0, 9)], (1.1, .5, 18), DARK, M), b.cyl((M @ (s * x, -45.5, 0, 1))[:3], (M @ (s * x, -45.0, 26.5, 1))[:3], .30, .14, 9, SWO), b.grid(np.stack([np.stack([np.full(7, s * x + .2 + u * 3.0), -45.1 + .35 * np.sin(np.linspace(0, 5, 7) + u * 4) * u, 25.8 - u * .5 - np.linspace(0, 1, 7) * 3.2], 1) for u in np.linspace(0, 1, 7)]), [SBL, SBL + 4, CWH][int(x) % 3] if False else int(rng.choice([CBL, CRE, CWH])), M=M, flip=False)) for x in (7.4, 18.6)]
    boxes(b, [(0, -41, 12.8)], (6.2, 5.6, 3.2), SST, M); boxes(b, [(0, -43.9, 13.)], (5.8, .2, 1.4), SST, M)
    [obelisk(b, F(s * 7.2, -52.5)) for s in (-1, 1)]
    # first court: double row of bud columns with architraves, second: colonnade of tall open papyrus, then sun court and hypostyle hall
    def rows(X, Y, h, r, kind, miss, arch=True):
        for x in X:
            ok = []
            for y in Y: q = rng.random(); br = 1. if q > miss else rng.uniform(.12, .8); column(b, F(x, y, .35), h, r, kind, br); ok.append(br == 1.)
            if arch: [boxes(b, [(x, (Y[i] + Y[i + 1]) / 2, .35 + h + r * .8)], (r * 1.7, abs(Y[i + 1] - Y[i]) + .02, r * 1.6), SST, M) for i in range(len(Y) - 1) if ok[i] and ok[i + 1]]
    boxes(b, [(0, 2, .1)], (47, 84, .6), LBL, M); rows((-20.5, -16.6, 16.6, 20.5), np.arange(-34, -9, 4.1), 8.6, .85, "bud", .10); rows((-10, 10), [-33], 8.6, .85, "bud", 0, False); rows((-4.4, 4.4), np.arange(-5, 15, 4.9), 14.5, 1.35, "open", 0.); rows((-20, -16.4, 16.4, 20), np.arange(-3, 17, 4.), 8.2, .8, "bud", .22); rows(np.linspace(-14.5, 14.5, 8), np.arange(20, 33, 4.1), 8.4, .82, "bud", .05)
    # walls with relief, broken along the top
    for x0, y0, x1, y1, h in ((-23, -37, -23, 34, 9), (23, -37, 23, 34, 9), (-23, 34, -8, 34, 8), (8, 34, 23, 34, 8), (-8, 34, -8, 46, 7), (8, 34, 8, 46, 7), (-8, 46, 8, 46, 7), (-7.6, -7, -7.6, 16, 6), (7.6, -7, 7.6, 16, 6)):
        l_ = math.hypot(x1 - x0, y1 - y0); n = max(3, int(l_ / 2.1)); t = (np.arange(n) + .5) / n; k = np.clip(1. - .55 * np.maximum(fbm(t * l_ / 9 + x0, t * 0 + y0, 3, 7) * 2, 0), .25, 1); k = np.round(k * h / 1.05) * 1.05; an = math.atan2(y1 - y0, x1 - x0); c = np.c_[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, k / 2]; Mw = F(x0, y0, 0, an); boxes(b, np.c_[t * l_, 0 * t, k / 2], np.c_[np.full(n, l_ / n + .01), np.full(n, 1.3), k], SST, Mw)
    [boxes(b, [(x, y, 9.7)], (4.4, 8.6, .6), SST, M) for x, y in ((-12.4, 24), (-8.2, 24), (12.4, 28), (0, 28))]; q = 46; fall = np.c_[rng.uniform(-27, 27, q), rng.uniform(-46, 46, q), np.full(q, .45)]; boxes(b, fall, np.c_[rng.uniform(.8, 2.2, q), rng.uniform(.7, 1.4, q), rng.uniform(.6, 1.1, q)], SST, M, rz=rng.random(q) * 3); [b.cyl((*(M @ (x, y, .7, 1))[:3],), (*(M @ (x + 1.3 * math.cos(e), y + 1.3 * math.sin(e), .7, 1))[:3],), .8, .8, 14, SST) for x, y, e in rng.uniform((-26, -44, 0), (26, 44, 6), (14, 3))]
    # mud-brick enclosure wall in waves, broken; sacred lake; ticket hut and shade roofs
    P = np.array([(-30, -46), (-31, 20), (-30, 50), (30, 50), (31, 10), (30, -46)], float)
    for p, r in zip(P[:-1], P[1:]):
        l_ = np.linalg.norm(r - p); t = np.linspace(0, 1, int(l_ / 2) + 2); d = (r - p) / l_; nn = np.array([-d[1], d[0]]); c = p + (r - p) * t[:, None] + nn * (.7 * np.sin(t * l_ / 6))[:, None]; h = 4.2 * np.clip(.65 + 1.0 * fbm(t * l_ / 14 + p[0], t * 0, 3, 5), .15, 1.1); W_ = np.stack([np.c_[c + nn * o, hh * h - .4 * (hh == 0)] for o, hh in ((-1.5, 0), (-1.05, 1), (1.05, 1), (1.5, 0))], 1); b.grid(W_, MUA, M=M, smooth=False, flip=False)
    boxes(b, [(-33.5, -52, 1.4)], (4, 3, 2.8), LIW, M); awn(b, F(-26, -56), 9, 6, 3.2, CAN); awn(b, F(25, -56), 9, 6, 3.2, CRE); b.out("eg_luxor", mt, C["MAIN"])
    S = {k: statue(k, mt[SST if k == "avenue" else GRN], bpy.data.collections.new("eg_src_" + k)) for k in ("avenue", "seated", "standing")}
    def place(k, X, s=1.): P = np.array([(M @ (x, y, z, 1))[:3] for x, y, z, r in X]); scatter("eg_statues_" + k, S[k].users_collection[0], P, np.array([a + math.pi + r + math.pi / 2 for *_, r in X]), s, None, C["MAIN"])
    place("seated", [(s * 4.9, -47.2, .3, 0) for s in (-1, 1)], .92); place("standing", [(s * x, -46.6, .2, 0) for s in (-1, 1) for x in (10.6, 15.2)] + [(s * 13.2, y, .4, -s * math.pi / 2) for s in (-1, 1) for y in np.arange(-32, -10, 4.1)], .78)
    # avenue: two rows of sphinxes on plinths, paving, palms come from flora; quay with steps and landing stage at the river
    A, B_ = L.AVENUE; d = (B_ - A) / np.linalg.norm(B_ - A); n = np.array([-d[1], d[0]]); ln = np.linalg.norm(B_ - A); t = np.arange(3, ln - 2, 4.6); X, R_ = [], []
    for s in (-1, 1): p = A + d * t[:, None] + n * s * 5.6; k = rng.random(len(p)) > .06; X.append(on(p[k], .12)); R_ += [math.atan2(-s * n[1], -s * n[0]) + math.pi] * k.sum()
    scatter("eg_avenue", S["avenue"].users_collection[0], np.vstack(X), np.array(R_), 1.05, None, C["MAIN"]); b = Build(); q = np.arange(0, ln, 2.5); P = A + d * q[:, None]; ribbon(b, P, 4.0, L.wide(*P.T) + .16, LBL, 3, 0.); [b.grid(np.stack([np.c_[P + n * s * o, L.wide(*(P + n * s * o).T) + h] for o, h in ((4.0, .0), (4.0, .5), (4.5, .5), (4.5, 0))], 1), LBL, smooth=False, flip=s > 0) for s in (-1, 1)]
    e = B_.copy()
    while float(L.wide(*e, "d")) > 1.5: e = e + d * .5
    Mq = T(*e, 0, a); boxes(b, [(0, -5, 1.0), (0, 1.5, .1)], [(26, 9, 3.6), (18, 5, 1.2)], LBL, Mq); boxes(b, [(0, -.3 + i * .55, 2.6 - i * .42) for i in range(8)], (9, .6, .5), LBL, Mq); [boxes(b, [(s * 12, -1.4, 3.6)], (1.2, 1.2, 1.8), LBL, Mq) or b.cyl((*(Mq @ (s * 9, 2, -3, 1))[:3],), (*(Mq @ (s * 9, 2, 1.8, 1))[:3],), .16, .14, 7, SWO) for s in (-1, 1)]; b.out("eg_avenue_paving", mt, C["MAIN"]); print("[eg] quay", e.round(1), "avenue sphinxes", len(R_))
    lamp("eg_flood_luxor0", C["MAIN"], tuple((M @ (0, -62, 2.2, 1))[:3]), 160000, (1., .66, .34), tuple((M @ (0, -41, 11, 1))[:3]), 100, .6); lamp("eg_flood_luxor1", C["MAIN"], tuple((M @ (0, -20, 1.5, 1))[:3]), 60000, (1., .60, .28), tuple((M @ (0, 5, 9, 1))[:3]), 110, .5); lamp("eg_flood_luxor2", C["MAIN"], tuple((M @ (0, 16, 1.5, 1))[:3]), 40000, (1., .60, .28), tuple((M @ (0, 30, 5, 1))[:3]), 120, .5)
    Bl = np.vstack([A + d * v + n * s * 4.9 for v in np.arange(1, ln, 9.2) for s in (-1, 1)]); b = Build(); [b.cyl((*q, hz(*q)), (*q, hz(*q) + .8), .08, .08, 6, MET) or b.cyl((*q, hz(*q) + .8), (*q, hz(*q) + 1.0), .11, .11, 6, LMP) for q in Bl]; b.out("eg_avenue_lamps", mt, C["MAIN"]); pools("eg_avenuepools", C["MAIN"], Bl, 4., L.wide, (1., .55, .22), .6)
    W = lambda x, y, z=.2: tuple((M @ (x, y, z, 1))[:3]); G_ = [W(0, -24, .45), W(-12, -52), W(11, -57), W(3, 10, .45)] + [(*q, hz(*q) + .2) for q in A + d * np.array([14., 48., 82.])[:, None]]
    for i, g in enumerate(G_): pp.pair("plaza", g, i * 57, kind="ke_safari" if i % 2 else "us", seed=40 + i, near=C["NEAR"], far=C["FAR"])
    pp.pair("queue", W(-27, -52), 150, kind="us", seed=48, near=C["NEAR"], far=C["FAR"])
def quay(b, rng, Q, t, n, z0):
    """old harbour front on the river side: courses of big limestone blocks from the flood plain up to the Sphinx terrace, some of the top ones gone, steps down to the fields"""
    a = np.arange(len(Q)) * 1.1; top = z0 + 1.15; L_ = a[-1]; at = lambda s, A: np.stack([np.interp(s, a, A[:, k]) for k in (0, 1)], -1)
    for k in range(12):
        z, s = top - 1.05 * (k + .5), rng.uniform(-1, 0)
        while s < L_ - .6:
            w = rng.uniform(1.7, 3.1); m = s + w / 2; c, d, o = at(m, Q), at(m, t), at(m, n); s += w; p = c + o * (.25 + .11 * k + rng.normal(0, .05)); g = float(L.wide(*(p + o * 1.3)))
            if g > z + .7 or (k == 0 and rng.random() < .42) or (k == 1 and rng.random() < .07) or abs(m - L_ * .52) < 1.9 and k < 2: continue
            wblock(b, (*p, z), (w - .04, 1.9, 1.04), LBL, None, rng.random(), .13, .055, rng.uniform(0, 90), math.atan2(d[1], d[0]))
    m = L_ * .52; c, d, o = at(m, Q), at(m, t), at(m, n)                                                       # stairs through the gap
    for k in range(26):
        z = z0 - .08 - .26 * k; p = c + o * (1.2 + .36 * k)
        if z < float(L.wide(*p)) - .25: break
        boxes(b, [(*p, z - .5)], (3.4, .42, 1.2), LBL, rz=math.atan2(d[1], d[0]))
    for _ in range(26): s = rng.uniform(2, L_ - 2); p = at(s, Q) + at(s, n) * rng.uniform(3.2, 7.5); q = rng.uniform(.5, 1.5); wblock(b, (*p, float(L.wide(*p)) + q * .18), (q * 1.4, q, q * .8), LBL, None, rng.random(), .16, .07, rng.uniform(0, 90), rng.uniform(0, 3))
def sphinx_temple(C, mt, rng):
    """ditch walls round the Great Sphinx, valley temple of huge weathered blocks, stele chapel, wooden walkway for visitors"""
    sx, sy, sa = L.SPHINX; z0 = L.SPH_Z; du, dv = np.array([math.sin(sa), math.cos(sa)]), np.array([math.cos(sa), -math.sin(sa)]); W = lambda u, v: np.array([sx, sy]) + du * u + dv * v; b = Build()
    P = [W(u, v) for u, v in ((-6, -23.5), (20, -23.), (48, -23.5), (66, -20), (69.5, -8), (69, 9), (65, 20.5), (46, 23.5), (20, 23), (-4, 23.5))]; Q = resample(np.array(P), 1.1); t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([t[:, 1], -t[:, 0]], 1); mid = W(20, 0); n *= np.sign(((Q - mid) * n).sum(1))[:, None]; out = Q + n * 4.; gz = L.wide(*out.T); low = np.flatnonzero((gz < z0 + 1.) & (np.arange(len(Q)) > len(Q) // 3)); cutq = low[0] if len(low) else len(Q); quay(b, rng, Q[cutq - 6:], t[cutq - 6:], n[cutq - 6:], z0); Q, t, n, out, gz = (q[:cutq] for q in (Q, t, n, out, gz)); h = np.maximum(gz - z0 + .3, .3); h = h * ss(0, 9, np.arange(len(Q)) * 1.1) * ss(0, 7, (len(Q) - np.arange(len(Q))) * 1.1); v = np.linspace(0, 1, 15); a_ = np.arange(len(Q)) * 1.1; led = np.interp(v * 8 + .0, np.arange(9), [0, .55, .2, .8, .25, .65, 1.0, .5, .9])
    X = np.stack([np.c_[Q + n * (led[j] * 1.1 + .9 * fbm(a_ / 6, a_ * 0 + vv * 3, 4, 5) + .5 * vv)[:, None], z0 - .4 + (h + .4) * vv] for j, vv in enumerate(v)] + [np.c_[out + n * 2.5, L.wide(*(out + n * 2.5).T) + .05]], 1); b.grid(X, LBL, np.stack(np.broadcast_arrays(a_[:, None], (np.r_[v, 1.3] * 5)[None]), -1), smooth=False, flip=True)
    # valley temple: thick block walls round a court with square granite pillars
    M = T(*W(-34, 0), 4.9, math.pi / 2 - sa); H_ = 5.2
    for x0, y0, x1, y1, h in ((-10, -15, -10, -3, 4.6), (-10, 3, -10, 15, 5.4), (10, -15, 10, -4, 4.2), (10, 4, 10, 15, 5.0), (-10, -15, 10, -15, 4.8), (-10, 15, 10, 15, 3.8), (-3, -15, -3, -6, 3.4), (4, 6, 4, 15, 4.4)):
        l_ = math.hypot(x1 - x0, y1 - y0); an = math.atan2(y1 - y0, x1 - x0); Mw = M @ T(x0, y0, 0, an); c = 0
        for f in range(int(h / 1.25)):
            x = 0.
            while x < l_: w = min(rng.uniform(1.8, 3.6), l_ - x + .3); (f < 2 or rng.random() < .85) and wblock(b, (x + w / 2, rng.normal(0, .08), .6 + f * 1.25), (w - .03, 2.1 + rng.normal(0, .12), 1.24), LBL, Mw, rng.random(), .15, .06, rng.uniform(0, 90), rng.normal(0, .008), .42, False); x += w
    # foundation: courses of big blocks under all four sides, down to the falling ground, and the paved floor
    nf = 0; low = 0.
    for x0, y0, x1, y1 in ((-10, -16, -10, 16), (10, -16, 10, 16), (-11, -15, 11, -15), (-11, 15, 11, 15)):
        l_ = math.hypot(x1 - x0, y1 - y0); Mw = M @ T(x0, y0, 0, math.atan2(y1 - y0, x1 - x0))
        for f in range(12):
            x = -(f % 2) * .9; zt = 4.9 - f * 1.15
            while x < l_:
                w = min(rng.uniform(1.9, 3.7), l_ - x + .4); g_ = min(float(L.wide(*(Mw @ np.array([x + w / 2, o, 0, 1.]))[:2])) for o in (-1.9, 1.9)); low = min(low, g_ - 4.9)
                if g_ < zt + .12: wblock(b, (x + w / 2, rng.normal(0, .05), -.55 - f * 1.15), (w - .03, 2.35 + .16 * f + rng.normal(0, .08), 1.17), LBL, Mw, rng.random(), .15, .07, rng.uniform(0, 90), rng.normal(0, .006), .42 if f < 2 else .75, False); nf += 1
                x += w
    u, v_ = np.meshgrid(np.linspace(-9.4, 9.4, 27), np.linspace(-14.6, 14.6, 41), indexing="ij"); b.grid(np.stack([u, v_, .05 + .05 * fbm(u / 2.2, v_ / 2.2, 3, 71)], -1), LBL, np.stack([u, v_], -1) / 1.6, M=M, smooth=False, flip=False); print("[eg] sphinx temple foundation blocks", nf, "lowest ground", round(low, 1))
    for x in (-6, -1.5, 3, 7): [(wblock(b, (x, y, (4.4 if q else 2.6 + (x + 6) % 1.7) / 2 - .1), (1.12, 1.12, 4.4 if q else 2.6 + (x + 6) % 1.7), GRN, M, rng.random(), .10, .05, rng.uniform(0, 90), rng.normal(0, .012)), q and wblock(b, (x, y + 1.6 * np.sign(-y), 4.78), (1.2, 4.2, .98), GRN, M, rng.random(), .10, .05, rng.uniform(0, 90), rng.normal(0, .015))) for y in (-6, 6) for q in (rng.random() < .62,)]
    # Dream Stele between the paws with a low chapel
    Ms = T(*W(-3.7, 0), z0 - .1, math.pi / 2 - sa); t = np.linspace(0, np.pi, 11); pr = np.r_[[(1.09, 0)], np.c_[1.09 * np.cos(t), 2.75 + .85 * np.sin(t)], [(-1.09, 0)]]
    for x, fl in ((-.35, False), (.35, True)): vv = np.c_[np.full(len(pr), x), pr]; vv = np.r_[[[x, 0, 1.6]], vv]; k = np.arange(1, len(pr)); tri = np.stack([0 * k, k, k + 1], 1); b.add(vv, tris=tri[:, ::-1] if not fl else tri, mat=GRN, uv=vv[:, 1:], M=Ms)
    b.grid(np.stack([np.c_[np.full(len(pr), x), pr] for x in (-.35, .35)]), GRN, M=Ms, smooth=False, flip=False); boxes(b, [(-.38, 0, 2.95), *[(-.37, 0, .5 + .28 * i) for i in range(7)]], [(.04, 1.5, .7)] + [(.04, 1.8, .13)] * 7, SGR_ if False else DARK, Ms); boxes(b, [(.4, s * 1.5, .8) for s in (-1, 1)] + [(-1.4, s * 1.9, .45) for s in (-1, 1)], [(1.6, .5, 1.8)] * 2 + [(2., .35, 1.)] * 2, LBL, Ms)
    # viewing terrace on the south side with railing
    R_ = np.array([W(u, 17.6) for u in np.arange(-8, 60, 2.)]); zz = np.full(len(R_), z0 + .95); ribbon(b, R_, 1.4, zz, SWO, 3, 0.); [b.tube(np.c_[R_ + dv * s * 1.4, zz + q], .035, 4, SWO) for s in (-1, 1) for q in (.55, 1.05)]; boxes(b, [(*p, z + .1) for p, z in zip(np.vstack([R_ + dv * 1.4, R_ - dv * 1.4]), np.r_[zz, zz])], (.09, .09, 1.9), SWO); b.out("eg_sphinxditch", mt, C["MAIN"]); pp.crowd([(*(R_[i] + dv * rng.uniform(-1, 1)), zz[i] + .03) for i in range(1, len(R_) - 1)], list(rng.uniform(120, 250, len(R_) - 2)), kind="us", seed=51, action={"stand": 2, "photo": 3, "talk": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_terrace")
def build(C):
    mt = fillmats(); luxor(C, mt, np.random.default_rng(51)); sphinx_temple(C, mt, np.random.default_rng(52))
