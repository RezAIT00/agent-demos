"""The working land: tea terraces round Fuji's foot, vegetable plots, orchards, flower carpet, workers, flocks, street crowds."""
from fillkit import *
def tea(C, mt, rng):
    """hedges along the contour lines, cut by paths, with frost fans and a drying shed"""
    b = Build(); fx, fy = L.FUJI; n = 0; F_ = []
    for f in np.arange(262, 402, 1.95):
        a = np.arange(-1.55, 1.55, 1.1 / f); w = f + 1.6 * np.sin(a * 23) + .8 * np.sin(a * 61 + 1); x, y = fx + w * np.sin(a), fy - w * np.cos(a) / 1.17; ok = (L.wide(x, y, "t") > .5) & (L.wide(x, y, "z") > 2.2) & (((f * 0 + 330 * a + 40) % 27) > 1.7) & (((f - 262) % 24) > 1.5); z = L.wide(x, y); ed_ = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
        for i, j in zip(ed_[::2], ed_[1::2]):
            if j - i < 9: continue
            s = slice(i, j); t = np.gradient(np.c_[x[s], y[s]], axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); nn = np.c_[-t[:, 1], t[:, 0]]; m = j - i; k = np.r_[.45, np.ones(m - 2), .45] * (1 - .55 * (rng.random(m) < .03)); h = .80 * k * (1 + .06 * np.sin(np.arange(m) * .9 + f)); jt = lambda s_: rng.normal(0, s_, m); P = np.stack([np.c_[np.c_[x[s], y[s]] + nn * (o * k + jt(.05))[:, None], z[s] + (hh + jt(.055) * (hh > 0)) * h] for o, hh in ((-.50, -.1), (-.55, .55), (-.32, .97), (.0, 1.04), (.32, .97), (.55, .55), (.50, -.1))], 1); b.grid(P, LEA, np.stack(np.broadcast_arrays(np.arange(m)[:, None] * .8, np.arange(7)[None]), -1), flip=True, rnd=rng.random()); n += m * .53
        if int((f - 262) / 1.95) % 9 == 4:
            for q in np.flatnonzero(ok)[15::28]: F_.append((x[q], y[q], z[q]))
    for x, y, z in F_: b.cyl((x, y, z - .2), (x, y, z + 6.2), .07, .05, 5, ALU); q = rng.random() * .6 - 2.; M = T(x, y, z + 6.2, q); boxes(b, [(0, -.35, 0)], (.3, .55, .3), WHI, M); boxes(b, [(0, -.66, 0), (0, -.66, 0)], [(1.7, .03, .14), (.14, .03, 1.7)], YEL, M)
    print("[jp] tea hedge m", n * 1.5, "fans", len(F_)); 
    for x, y, a in ((-130, 778, .1), (262, 748, -.2)):
        if L.wide(x, y, "z") > 6: lhouse(b, rng, T(x, y, hz(x, y), a), 14, 8, False, WOD); boxes(b, [(x + 9.5, y, hz(x + 9.5, y) + 1.2)], (3, 5, 2.4), ALU, None, rz=a)
    b.out("jp_teaterraces", mt, C["MAIN"]); P = [(x + 4, y - 1, hz(x + 4, y - 1)) for x, y, z in F_[5::max(1, len(F_) // 9)]]; pp.groups("field", P, [math.degrees(math.atan2(fx - p[0], fy - p[1])) + 90 for p in P], kind="jp_farm", lod=2, coll=C["MAIN"], seed=21)
def flat_free(x, y, m):
    return (L.wide(x, y, "z") > m) & (L.edge(x, y) > m * 1.25 + 2) & (np.hypot(x, y) < 1186 - m) & (L.fuji(x, y)[1] > 402) & (L.wide(x, y) < np.where(L.strip(x, y), 9.5, 5.2)) & (L.paddy_field(x, y)[1] < -m) & (polydist(x, y, L.TRACK[::6])[0] > 8 + m) & (L.lake_d(x, y) > m + 5) & ~((x > -34) & (x < 200) & (y > 446 - m) & (y < 646)) & (polydist(x, y, L.OUTLET)[0] > m + 9) & (np.hypot(x - L.PAGODA[0], y - L.PAGODA[1]) > 90) & (L.dcam(x, y)[0].reshape(np.shape(x)) > m + 3)
def plots(C, mt, rng):
    """fields on every flat corner that is left: cabbages, leeks, rape in flower, ploughed earth, orchard, flowers under cover"""
    import croprows as CR; ST = {}; rn = np.random.default_rng(913); SRC, IX = CR.strips(); bf = Build(); nn_ = 0
    b = Build(); N = 0; tr = []; done = []; g_ = mat("jp_canola"); p_ = g_.pos(); n1, n2, n3 = g_.noise(p_, .35, 4, .6), g_.noise(p_, 1.7, 5, .65), g_.noise(p_, 9., 3, .6); c_ = g_.mix((.075, .125, .022), (.60, .44, .035), (n2 * .55 + n3 * .45 + (n1 - .5) * .35 + (g_.uv().y - .55) * .55).ss(.40, .58)); c_ = g_.mix(c_, (.72, .60, .14), n3.ss(.58, .70) * .5); mt = list(mt) + [g_.out(g_.bsdf(c_, .9, g_.bump(n3 * .6 + n2, .16, 1.)))]; CAN = len(mt) - 1; g_ = mat("jp_phloxbed"); p_ = g_.pos(); n1, n2, n3 = g_.noise(p_, .30, 4, .6), g_.noise(p_, 1.4, 5, .65), g_.noise(p_, 11., 3, .6); c_ = g_.mix((.060, .105, .024), g_.mix((.62, .22, .40), (.66, .50, .62), n1.ss(.45, .56)), (n2 * .4 + n3 * .6 + (g_.uv().y - .5) * .5).ss(.42, .56)); mt = mt + [g_.out(g_.bsdf(c_, .9, g_.bump(n3 * .6 + n2, .12, 1.)))]; PKC = len(mt) - 1
    for w, l in ((22, 15), (15, 11), (10, 8)):
        c = poisson(rng, 440, (-430, 150, 430, 1190), .5 * (w + l) * .98, lambda x, y: flat_free(x, y, .5 * math.hypot(w, l) * .82), 40); c = np.array([p for p in c if all(np.hypot(*(p - q[:2])) > .5 * math.hypot(w, l) * .86 + q[2] for q in done)]).reshape(-1, 2)
        for p in c:
            done.append((*p, .5 * math.hypot(w, l) * .86)); a = -.157 if p[0] < -30 else (.05 if p[1] < 640 else rng.uniform(-.3, .3)); M = T(*p, 0, a); k = int(rng.choice(6, p=[.28, .22, .15, .13, .17, .05])); N += 1; g = lambda U, V, h: (lambda q: np.concatenate([q, (L.wide(q[..., 0], q[..., 1]) + h)[..., None]], -1))((np.stack([U, V, 0 * U, 0 * U + 1], -1) @ M.T)[..., :2]); u, v = np.meshgrid(np.linspace(-w / 2, w / 2, 9), np.linspace(-l / 2, l / 2, 7), indexing="ij"); b.grid(g(u, v, .10), EAR if k != 4 else MOS, np.stack([u, v], -1), flip=False)
            if k == 4: tr += [(*(M @ (x, y, 0, 1))[:2],) for x in np.arange(-w / 2 + 1.5, w / 2, 3.6) for y in np.arange(-l / 2 + 1.5, l / 2, 3.6)]; continue
            near = k in CR.SP and float(L.dcam(p[:1], p[1:])[0][0]) < 78; b_ = bf if near else b                      # real plants near the path, the old rows only for the light twin
            if near: nn_ += 1; CR.field(ST, k, w, l, lambda u, v: np.stack([u, v, 0 * u, 0 * u + 1], -1) @ M.T[:, :2], rn, lambda x, y: L.edge(x, y) > 1.)
            if k in (2, 5):                                                                    # rape in flower: a loose, wavy canopy with thin spots and wheel tracks, no ridges
                u, v = np.meshgrid(np.linspace(-w / 2 + .2, w / 2 - .2, int(w / .38)), np.linspace(-l / 2 + .2, l / 2 - .2, int(l / .38)), indexing="ij"); s_ = rng.random() * 90; e_ = np.minimum(w / 2 - np.abs(u), l / 2 - np.abs(v)) + .5 * fbm(u / 1.3 + s_, v / 1.3, 3, 61); q_ = np.clip(.72 + .55 * fbm(u / 2.6 + s_, v / 1.1, 4, 62) + .45 * fbm(u / .55, v / .55 + s_, 2, 63), .12, 1.25) * ss(.15, .9, e_) * (1 - .75 * np.exp(-((np.abs(np.abs(v + l * .12) - .85)) / .22) ** 2)); b_.grid(g(u + rng.normal(0, .07, u.shape), v + rng.normal(0, .07, u.shape), .06 + (1.0 if k == 2 else .45) * q_), CAN if k == 2 else PKC, np.stack([u, q_], -1), flip=False, smooth=False); continue
            sp, cw, ch, cm = ((1.1, .62, .42, CAB), (.7, .30, .55, LEA), (.9, .85, 1.05, YEL), (1.0, .55, .22, EAR), None, (1.3, .9, .5, PNK))[k]
            for y in np.arange(-l / 2 + .6, l / 2 - .3, sp): U = np.linspace(-w / 2 + .3, w / 2 - .3, int(w / .72)); j = rng.uniform(.55, 1.2, len(U)) * (rng.random(len(U)) > .05); P = np.stack([g(U, 0 * U + y + rng.normal(0, .05, len(U)) + o * cw * (.35 + .65 * j), .08 + hh * ch * j) for o, hh in ((-.5, 0), (-.36, .85), (.0, 1.), (.36, .85), (.5, 0))], 1); b_.grid(P, cm, np.stack(np.broadcast_arrays(U[:, None], np.arange(5)[None] * .3), -1), flip=True, rnd=rng.random())
            if rng.random() < .30: q = (M @ (w / 2 - 1.5, l / 2 - 1.2, 0, 1))[:2]; Mh = T(*q, hz(*q), a); boxes(b, [(0, 0, 1.05)], (2.2, 1.7, 2.1), int(rng.choice([WOD, RUS, ALU])), Mh); boxes(b, [(0, 0, 2.18)], (2.6, 2.1, .10), int(rng.choice([RUS, BLU, ALU])), Mh)
            if rng.random() < .25 and not near: q = (M @ (-w / 2 + 2, 0, 0, 1))[:2]; b.cyl((*q, hz(*q)), (*q, hz(*q) + 1.8), .05, .04, 5, LWD); boxes(b, [(*q, hz(*q) + 1.3)], (1.3, .2, .7), int(rng.choice([RED, NOR, LAU])), None, rz=a)
    bf.out("jp_plots_far", mt, C["FAR"])
    for nm_, L_ in ST.items(): q = np.vstack(L_); ix = np.array(IX[nm_]); scatter(f"jp_strip_{nm_}", SRC, np.c_[q[:, :2], L.wide(q[:, 0], q[:, 1]) + .08], np.c_[rn.normal(0, .02, (len(q), 2)), q[:, 2] + math.pi * rn.integers(0, 2, len(q))], q[:, 3], ix[rn.integers(0, len(ix), len(q))], C["NEAR"], sway=.02 if nm_ not in ("earth", "phlox") else 0.); print("[jp] field strips", nm_, len(q))
    print("[jp] near plots", nn_); b.out("jp_plots", mt, C["MAIN"]); print("[jp] plots", N, "orchard trees", len(tr)); ch = linkcol("shared/broadleaf.blend", ["TREE_young_FAR"]); 
    if tr: p = np.array(tr); scatter("jp_orchard", group("jp_src_orchard", [ch["TREE_young_FAR"]]), np.c_[p, L.wide(*p.T)], None, rng.uniform(.38, .55, len(p)), None, C["MAIN"])
def rice(C, mt, rng):
    """light rows of young rice in the fields that are too far for single plants"""
    b = Build(); ang = math.radians(-9); u = np.array([math.cos(ang), math.sin(ang)]); v = np.array([-u[1], u[0]]); n = 0
    for c in L.CELLS:
        m = c["q"].mean(0)
        if c["rice"] < .30: continue
        for o in np.arange(-16, 16.1, 1.05):
            t = np.arange(-20, 20.1, 2.); P = m + u * t[:, None] + v * o; ok = (L.inquad(P[:, 0], P[:, 1], c["q"]) > 1.7) & (L.dcam(*P.T)[0] > 128); k = np.flatnonzero(ok)
            if len(k) < 3: continue
            P = P[k]; h = rng.uniform(.18, .34, len(k)); b.grid(np.stack([np.c_[P + v * w, c["z"] - .06 + h * q] for w, q in ((-.24, 0), (0, 1), (.24, 0))], 1), LEA, None, flip=True, rnd=.6 + .4 * rng.random()); n += len(k)
    b.out("jp_ricerows", mt, C["MAIN"]); print("[jp] rice rows m", n * 2)
def flowers(C, mt, rng):
    """moss phlox in broad stripes above the ring road, with a path and visitors"""
    b = Build(); cx, cy, rx, ry = 254, 736, 38, 15; v = np.linspace(-1, 1, 23)
    for i, (p, q) in enumerate(zip(v[:-1], v[1:])):
        if i % 6 == 5: continue
        X = np.arange(-rx, rx + .1, 1.4); bow = 2.2 * np.sin(X / 13.); P = []
        for k in np.linspace(p, q, 4): x, y = cx + X, cy + k * ry + bow; P.append(np.c_[x, y, L.wide(x, y) + .28 + .12 * np.sin(k * 40 + X)])
        P = np.stack(P, 1); ok = (np.hypot(X / rx, (p + q) / 2) < 1) & (L.wide(P[:, 1, 0], P[:, 1, 1], "z") > 2) & (edge(P[:, 1, 0], P[:, 1, 1]) > 5); d = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0])); [b.grid(P[s:e], (PNK, PNK, LAU, PNK, PNK)[i % 5], None, flip=True, rnd=(0., 1., .5, .3, .8)[i % 5]) for s, e in zip(d[::2], d[1::2]) if e - s > 3]
    b.out("jp_flowercarpet", mt, C["MAIN"]); pp.groups("plaza", [(cx - 12, cy - 13, hz(cx - 12, cy - 13)), (cx + 14, cy + 2, hz(cx + 14, cy + 2) + .1)], [30, 200], kind="jp", lod=2, coll=C["MAIN"], seed=22)
def racks(C, mt, rng):
    """rice drying racks, a tool shed and stone Jizo figures on the corner by the western face"""
    b = Build()
    for i in range(5):
        x0, y0 = -171. - 2.6 * i * .45, 448. + 5.2 * i; q = np.linspace(-4, 4, 9)
        if edge(np.array([x0 - 4]), np.array([y0]))[0] < 3: x0 += 4
        [b.cyl((x0 + u, y0 + s * .5, hz(x0 + u, y0) - .1), (x0 + u, y0 - s * .06, hz(x0 + u, y0) + 1.8), .05, .04, 5, LWD) for u in (-3.6, 0, 3.6) for s in (-1, 1)]; [b.tube(np.c_[x0 + q, 0 * q + y0, L.wide(x0 + q, 0 * q + y0) + h], .045, 4, LWD) for h in (1.0, 1.72)]
        for h in (1.72, 1.0): u = np.arange(-3.8, 3.9, .27); [boxes(b, np.c_[x0 + u, 0 * u + y0 + s * .14, L.wide(x0 + u, 0 * u + y0) + h - .26], (.24, .10, .60), THA, None) for s in (-1, 1)]
    x, y = -166., 474.; boxes(b, [(x, y, hz(x, y) + 1.2)], (4.2, 3., 2.5), WOD); roof(b, 4.2, 3., 2.4, .9, .5, RUS, T(x, y, hz(x, y)), None, .5, .02, .1, WOD)
    for k in range(6): u, v = -160 + 1.1 * k, 446.; lathe(b, [(.26, 0), (.24, .5), (.14, .62), (.19, .72), (.17, .92), (0, 1.0)], 9, ISH, T(u, v, hz(u, v))); boxes(b, [(u, v - .1, hz(u, v) + .55)], (.42, .30, .16), RED)
    b.out("jp_racks", mt, C["MAIN"])
def life(C, mt, rng):
    M_ = C["MAIN"]; P, H_ = [], []
    for y0 in (518, 488):
        for x in np.arange(50, 172, 41.): [(P.append((x, y0 + .02 * (x - 90) + o, hz(x, y0) + .16)), H_.append(89)) for o in (-3.3, 3.3)]
    pp.groups("street", P, H_, kind="jp", lod=2, coll=M_, seed=31); pp.groups("plaza", [(82, 476, hz(82, 476) + .1), (118, 476, hz(118, 476) + .1)], [0, 40], kind="jp", lod=2, coll=M_, seed=32); cs = [L.CELLS[i] for i in rng.choice(len(L.CELLS), 9, replace=False)]; pp.groups("field", [(*c["q"].mean(0), c["z"] - .12) for c in cs if L.dcam(*c["q"].mean(0)[:, None])[0][0] > 60], [81] * sum(L.dcam(*c["q"].mean(0)[:, None])[0][0] > 60 for c in cs), kind="jp_farm", lod=2, coll=M_, seed=33)
    B_ = linkcol("shared/birds.blend", ["FLOCK_GULLS", "FLOCK_EGRETS", "FLOCK_CROWS"]); from fill_mount import inst
    for i, (n, x, y, z, s) in enumerate((("FLOCK_EGRETS", -160, 650, 3, 1.), ("FLOCK_EGRETS", -90, 540, 2, 1.), ("FLOCK_GULLS", 205, 640, 18, .7), ("FLOCK_CROWS", 110, 520, 34, 1.), ("FLOCK_GULLS", 0, 150, 12, .6), ("FLOCK_CROWS", 170, 790, 45, 1.), ("FLOCK_EGRETS", -96, 520, 8, 1.), ("FLOCK_CROWS", -260, 830, 26, .9), ("FLOCK_CROWS", 60, 1100, 60, 1.2))): o = bpy.data.objects.new(f"jp_flock_{i}", None); o.instance_type = "COLLECTION"; o.instance_collection = B_[n]; o.location = (x, y, max(hz(x, y), 0) + z); o.rotation_euler = (0, 0, i * 1.7); o.scale = (s,) * 3; M_.objects.link(o)
def build(C):
    mt = fillmats(); tea(C, mt, np.random.default_rng(41)); plots(C, mt, np.random.default_rng(42)); flowers(C, mt, np.random.default_rng(43)); rice(C, mt, np.random.default_rng(45)); life(C, mt, np.random.default_rng(44)); racks(C, mt, np.random.default_rng(46))
