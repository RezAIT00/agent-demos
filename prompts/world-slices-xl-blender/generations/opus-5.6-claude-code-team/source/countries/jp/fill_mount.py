"""On and round Fuji: fifth station with car park, mountain huts, observatory, dairy pasture, solar field, wind turbines, forest shrine on the rim, campground."""
from fillkit import *
def fifth(C, mt, rng):
    b = Build(); z = hz(92, 892); M = T(92, 892, z, .3)
    for x, w, fl, k in ((-15, 11, 3, 2), (-3, 9, 2, 9), (8, 12, 3, 14)): Mh = M @ T(x, 7.4); h = fl * 3.1; boxes(b, [(0, 0, h / 2)], (w, 7.5, h), WOD if k != 9 else PLA, Mh); [boxes(b, grid3(np.linspace(-w * .36, w * .36, 4), -3.78, 1.6 + 3.1 * f), (1.7, .08, 1.7), SHP if f == 0 else WIN, Mh, rng.random(4) * .5 + .5) for f in range(fl)]; [boxes(b, [(0, -4.4, 3.1 * f + 3.0)], (w + .3, 1.3, .14), LWD, Mh) for f in range(fl - 1)]; roof(b, w, 7.5, h, 4.2, .8, RED if k == 2 else TIL, Mh, None, .6, .02, .18, WOD); signq(b, (0, -4.5, 3.6), w * .7, 1.1, k, Mh)
    boxes(b, [(0, -3.6, .05)], (46, 16, .14), ASP, M); X = np.arange(-20, 21, 2.7); boxes(b, [(x, -8.6, .13) for x in X] + [(x, .4, .13) for x in X], (.10, 4.8, .02), WLN, M); hall(b, M @ T(20, 6.5), 4.6, 3.4, rng, 2.6, 1.2, .7, VRM, .7); b.merge(small_torii(), M @ T(20, .8, 0, 0, 1.8)); boxes(b, [(x, -11.6, .5) for x in np.arange(-22, 23, 2.)], (.12, .12, 1.), LWD, M); b.tube((np.c_[np.linspace(-22, 22, 9), np.full(9, -11.6), np.full(9, .95), np.ones(9)] @ M.T)[:, :3], .05, 4, LWD); b.out("jp_fifthstation", mt, C["MAIN"])
    import a4traffic as TR
    P, R_, K = [], [], []
    for x in X[:-1] + 1.35:
        for y in (-8.6, .4):
            if rng.random() < .72: P.append((M @ (x, y, .14, 1))[:3]); R_.append(.3 + (math.pi if rng.random() < .4 else 0)); K.append(int(rng.choice(5, p=[.3, .25, .2, .15, .1])))
    v = TR.vehicles(["car_compact", "car_hatch", "car_minivan", "car_sedan", "car_van"], 1); S = bpy.data.collections.new("jp_src_parked"); [S.objects.link(o) for o in v]; order = sorted(range(5), key=lambda i: v[i].name); rank = {j: i for i, j in enumerate(order)}; scatter("jp_parked5", S, np.array(P), np.array(R_), 1., np.array([rank[k] for k in K]), C["MAIN"]); print("parked", len(P)); pp.groups("plaza", [tuple((M @ (x, -2.5, .14, 1))[:3]) for x in (-12, 9)], [0, 120], kind="jp", lod=2, coll=C["MAIN"], seed=11); pp.groups("queue", [tuple((M @ (18, -4, .14, 1))[:3])], [20], kind="jp", lod=2, coll=C["MAIN"], seed=12)
def huts(C, mt, rng):
    """three small groups of huts on the climbing trail: low stone and timber sheds dug into the slope, stones on the roof"""
    b = Build(); G_ = []
    for a, r in ((187.5, 176), (191.5, 138), (186.5, 104)):
        q = math.radians(a); x, y = L.FUJI[0] + r * math.sin(q), L.FUJI[1] + r * math.cos(q) / 1.17; up = math.atan2(L.FUJI[1] - y, L.FUJI[0] - x); M = T(x, y, 0, up - math.pi / 2)
        for i in range(1): xx = 0.; p = (M @ (xx, 0, 0, 1))[:2]; z = min(hz(*p), hz(*(M @ (xx, -2.2, 0, 1))[:2])); w = rng.uniform(5.2, 7.2); H_ = T(*p, z - .15, up - math.pi / 2); boxes(b, [(0, .6, 1.0)], (w, 4.4, 2.4), LWD, H_); boxes(b, [(sg * (w / 2 + .25), .8, .7) for sg in (-1, 1)], (.6, 4.2, 2.2), ISH, H_); boxes(b, grid3(np.linspace(-w * .3, w * .3, 3), -1.62, 1.15), (.9, .06, .8), WIN, H_, .9); boxes(b, [(0, .5, 2.28)], (w + .8, 5.0, .12), RUS, H_); boxes(b, [(-w * .12, 1.3, 2.37)], (w * .7, 3.2, .16), LAU, H_); n = 12; boxes(b, np.c_[rng.uniform(-w / 2, w / 2, n), rng.uniform(-1.6, 2.6, n), np.full(n, 2.42)], (.34, .3, .2), ISH, H_, rz=rng.random(n) * 3); G_.append(p)
    t = np.linspace(330, 40, 260); sw = np.arcsin(np.sin(np.linspace(0, 11 * np.pi, 260))) / (np.pi / 2); a = math.radians(188) + sw * np.interp(t, [30, 330], [.05, .13]); P = np.c_[L.FUJI[0] + t * np.sin(a), L.FUJI[1] + t * np.cos(a) / 1.17]; TR_ = len(mt); mt.append(flat("jp_trailearth", (.19, .145, .095), .95)); ribbon(b, P, .7, L.wide(*P.T) + .15, TR_, 3, .06); b.out("jp_huts", mt, C["MAIN"]); pp.walkers([[tuple(q) for q in P[i:i + 60:6]] for i in (0, 60, 120, 180)], kind="jp", seed=75, lod=2, coll=C["MAIN"], ground=lambda x, y: hz(x, y) + .12, many=9, name="jp_crowd_climb")
def dish(b, M, r=11.):
    """big radio dish on its turning mount"""
    boxes(b, [(0, 0, 1.6)], (12, 12, 3.2), CON, M); lathe(b, [(5., 3.2), (4.6, 5.)], 20, WWH, M); [b.cyl((sg * 4.2, -2.5, 5), (sg * 3.2, 0, 13), .38, .3, 7, WWH, M=M) or b.cyl((sg * 4.2, 2.5, 5), (sg * 3.2, 0, 13), .38, .3, 7, WWH, M=M) for sg in (-1, 1)]; b.cyl((-3.4, 0, 13), (3.4, 0, 13), .7, .7, 10, WWH, M=M); el = math.radians(52); c, s = math.cos(el), math.sin(el); D = M @ np.array([[1, 0, 0, 0], [0, s, -c, 0], [0, c, s, 13.4], [0, 0, 0, 1.]]); q = np.linspace(0, r, 9); pr = np.c_[q, 1.4 + q ** 2 / (4 * r * .42)]; lathe(b, pr, 40, WWH, D); lathe(b, pr[::-1] - [0, .18], 40, WHI, D)
    for k in range(16): a = k * math.pi / 8; b.tube(np.c_[q * math.cos(a), q * math.sin(a), pr[:, 1] - .35 - .9 * (1 - q / r)], .10, 4, ALU, M=D)
    for k in range(4): a = k * math.pi / 2 + .785; b.cyl((r * .72 * math.cos(a), r * .72 * math.sin(a), 1.4 + (r * .72) ** 2 / (4 * r * .42)), (0, 0, r * .50 + 1.6), .12, .10, 5, WWH, M=D)
    b.cyl((0, 0, r * .46 + 1.4), (0, 0, r * .55 + 1.6), .8, .6, 10, WWH, M=D)
def dome(b, M, r): boxes(b, [(0, 0, .2)], (2 * r + 1.6, 2 * r + 1.6, .6), CON, M); t = np.linspace(0, np.pi / 2, 9); lathe(b, [(r, 0), (r, r * .8)] + [(r * 1.04 * math.cos(q), r * .8 + r * 1.04 * math.sin(q)) for q in t], 28, WWH, M); boxes(b, [(0, -r * .62, r * 1.45)], (r * .5, r * .9, r * .9), DRK, M); boxes(b, [(0, -r - .1, 1.1)], (1.2, .3, 2.2), DRK, M)
def observatory(C, mt, rng):
    b = Build(); z = hz(262, 1010); M = T(262, 1010, z, .3); dish(b, M @ T(-4, 2), 11.); dome(b, M @ T(12, -6), 4.4); dome(b, M @ T(12, 7), 3.2); boxes(b, [(-13, -9, 1.7)], (8, 6, 3.4), WWH, M); boxes(b, [(-13, -12.05, 1.9)], (7, .08, 1.4), WIN, M, .9)
    for i in range(6): p = np.array([298 + 9. * i, 1000 + 21 * i]); e = edge(p[:1], p[1:])[0]; zz = hz(*p); e > 9 and (b.cyl((*p, zz - .5), (*p, zz + 3.), .3, .25, 8, WWH), lathe(b, [(0, .0), (1.6, .35), (2.6, 1.05)], 16, WWH, np.array([[1, 0, 0, p[0]], [0, .7, -.7, p[1]], [0, .7, .7, zz + 3], [0, 0, 0, 1.]])), lathe(b, [(2.6, .9), (1.6, .2), (0, -.15)], 16, WWH, np.array([[1, 0, 0, p[0]], [0, .7, -.7, p[1]], [0, .7, .7, zz + 3], [0, 0, 0, 1.]])))
    b.out("jp_observatory", mt, C["MAIN"])
def solar(C, mt, rng):
    b = Build(); a = .35; M = T(-386, 1046, 0, a); X, Y = np.arange(-31, 32, 2.12), np.arange(-37, 38, 4.4); tl = math.radians(28); n = 0
    for y in Y:
        for x0 in range(0, len(X) - 1, 6):
            xs = X[x0:x0 + 6]; c = (M @ (xs.mean(), y, 0, 1))[:2]; z = hz(*c); W_ = len(xs) * 2.12 - .3; Mr = T(*c, z, a) @ np.array([[1, 0, 0, 0], [0, math.cos(tl), -math.sin(tl), 0], [0, math.sin(tl), math.cos(tl), 1.25], [0, 0, 0, 1.]]); boxes(b, [(0, 0, 0)], (W_, 3.2, .06), PAN, Mr); boxes(b, [(0, sg * 1.6, 0) for sg in (-1, 1)], (W_, .05, .09), ALU, Mr); [b.cyl((*(T(*c, z, a) @ (q, 0, -.3, 1))[:3],), (*(T(*c, z, a) @ (q, 0, 1.2, 1))[:3],), .06, .06, 5, ALU) for q in (-W_ * .35, W_ * .35)]; n += 1
    boxes(b, [(*(M @ (33, -36, 0, 1))[:2], hz(*(M @ (33, -36, 0, 1))[:2]) + 1.4)], (5, 2.6, 2.8), WHI, None, rz=a); print("solar tables", n); b.out("jp_solar", mt, C["MAIN"])
    # five wind turbines on the outer slope; the rotors turn whole rounds per 1800 frames
    b = Build(); S = [(-296, 1118), (-205, 1150), (-110, 1166), (205, 1154), (316, 1112)]; hh = 44.
    for x, y in S: z = hz(x, y); b.cyl((x, y, z - 1), (x, y, z + hh), 1.55, .85, 18, WWH); boxes(b, [(x, y - .8, z + hh + .9)], (1.9, 5.6, 2.), WWH); boxes(b, [(x + 5, y, z + 1.2)], (3, 2.4, 2.4), 19)
    b.out("jp_windtowers", mt, C["MAIN"]); r = Build(); t = np.linspace(0, 1, 10); ch = np.interp(t, [0, .08, .2, 1], [.7, .8, 1.9, .35]); tw = np.radians(np.interp(t, [0, .2, 1], [60, 22, 2]))
    for k in range(3): a = k * 2 * math.pi / 3; ca, sa = math.cos(a), math.sin(a); R3 = np.array([[ca, 0, sa, 0], [0, 1, 0, 0], [-sa, 0, ca, 0], [0, 0, 0, 1.]]); th = np.linspace(0, 2 * np.pi, 9); P = np.stack([np.stack([c * (.5 * np.cos(th) * math.cos(w) - .07 * np.sin(th) * math.sin(w)), c * (.5 * np.cos(th) * math.sin(w) + .07 * np.sin(th) * math.cos(w)), np.full(9, .8 + 21. * u)], 1) for u, c, w in zip(t, ch, tw)]); r.grid(P, WWH, M=R3)
    lathe(r, [(0, 1.6), (.7, 1.1), (1.05, 0), (1.05, -.9)], 14, WWH, np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])); me = r.out("jp_rotor", mt, None, obj=False) if False else r.out("jp_rotor_0", mt, C["MAIN"]); objs = [me]
    for i, (x, y) in enumerate(S):
        o = me if i == 0 else bpy.data.objects.new(f"jp_rotor_{i}", me.data); i and C["MAIN"].objects.link(o); o.location = (x, y - 3.9, hz(x, y) + hh + .9); d = o.driver_add("rotation_euler", 1).driver; d.type = "SCRIPTED"; d.expression = f"frame*{2 * math.pi * 14 / 1800:.7f}+{i * 1.3}"
def pasture(C, mt, rng):
    """dairy farm on the highland east of Fuji: barn, silos, fences, cows"""
    b = Build(); P0 = np.array([330., 965.]); z = hz(*P0); M = T(*P0, z, .5); boxes(b, [(0, 0, 2.2)], (22, 9, 4.6), RED, M); roof(b, 22, 9, 4.4, 4., .8, WHI, M, None, 1.2, -.12, .16, RED); boxes(b, grid3(np.linspace(-9, 9, 8), -4.55, 2.2), (1.3, .08, 1.), WIN, M, .8); boxes(b, [(-11.05, 0, 1.9)], (.1, 3.4, 3.4), WHI, M); [(b.cyl((x, 7.5, -.5), (x, 7.5, 11), 1.9, 1.9, 16, BLU if x > 10 else CON, M=M), lathe(b, [(1.95, 11.), (1.4, 12.1), (0, 12.6)], 16, WWH, M, c=(x, 7.5, 0))) for x in (9.4, 13.8)]; lhouse(b, rng, M @ T(-16, 9, hz(*(M @ (-16, 9, 0, 1))[:2]) - z), 9, 7, True); n = 26; q = np.c_[rng.uniform(-26, 24, n), rng.uniform(-34, -12, n)]; q = np.array([(M @ (*v, 0, 1))[:2] for v in q]); [b.cyl((*v, hz(*v) + .6), (v[0] + 1.1, v[1] + .5, hz(*v) + .6), .62, .62, 12, WWH if i % 3 else THA) for i, v in enumerate(q[:14])]
    for k in range(4):                                                                                                      # fences following the ground
        c = [(-30, -40), (30, -40), (30, -9), (-30, -9), (-30, -40)]; u = np.linspace(0, 1, 16)[:, None]; Q = np.array(c[k]) + (np.array(c[k + 1]) - np.array(c[k])) * u; Q = np.array([(M @ (*v, 0, 1))[:2] for v in Q]); zz = L.wide(*Q.T); boxes(b, np.c_[Q, zz + .5], (.12, .12, 1.3), WWH); [b.tube(np.c_[Q, zz + h], .05, 4, WWH) for h in (.5, 1.0)]
    b.out("jp_dairy", mt, C["MAIN"]); an = linkcol("shared/animals.blend", ["HERD_CATTLE_A", "HERD_CATTLE_B", "HERD_GAZELLE_A", "HERD_GAZELLE_B"])
    for k, o in an.items(): print("[jp] herd", k, len(o.objects) if hasattr(o, "objects") else o)
    herds = [("HERD_CATTLE_A", -10, -24, .3), ("HERD_CATTLE_B", 14, -26, 1.9)]; [inst(C, f"jp_cows_{i}", an[k], (M @ (x, y, 0, 1))[:2], r) for i, (k, x, y, r) in enumerate(herds)]; [inst(C, f"jp_deer_{i}", an[k], (x, y), r) for i, (k, x, y, r) in enumerate((("HERD_GAZELLE_A", 142, 742, .2), ("HERD_GAZELLE_B", 66, 756, 2.2), ("HERD_GAZELLE_A", 150, 842, 4.), ("HERD_GAZELLE_B", 306, 818, 1.)))]
def inst(C, name, col, p, r, s=1.):
    """one instance of a collection laid on the slope"""
    x, y = p; e = 6.; gx, gy = (hz(x + e, y) - hz(x - e, y)) / (2 * e), (hz(x, y + e) - hz(x, y - e)) / (2 * e); o = bpy.data.objects.new(name, None); o.instance_type = "COLLECTION"; o.instance_collection = col; from mathutils import Vector, Matrix
    n = Vector((-gx, -gy, 1)).normalized(); q = n.to_track_quat("Z", "Y").to_matrix().to_4x4(); o.matrix_world = Matrix.Translation((x, y, (hz(x, y) * 2 + hz(x + e, y) + hz(x - e, y) + hz(x, y + e) + hz(x, y - e)) / 6)) @ q @ Matrix.Rotation(r, 4, "Z") @ Matrix.Scale(s, 4); C["MAIN"].objects.link(o); return o
def camp(C, mt, rng):
    """campground with tents and fires on the western shoulder, shrine and torii on the rim behind Fuji"""
    b = Build(); G_ = []; cols = [RED, BLU, YEL, 19, NP, WWH]
    for cx, cy in ((-330, 985), (380, 1040)):
        for i in range(17):
            x, y = cx + rng.uniform(-22, 22), cy + rng.uniform(-18, 18)
            if edge(np.array([x]), np.array([y]))[0] < 6 or L.wide(x, y, "z") < 2: continue
            M = T(x, y, hz(x, y), rng.random() * 6.3); c = int(rng.choice(cols[:4])); w, d, h = 1.5, 1.9, 1.7; v = np.array([(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0), (0, -d * .8, h), (0, d * .8, h)]); b.add(v, tris=[[0, 1, 4], [2, 3, 5]], quads=[[1, 2, 5, 4], [3, 0, 4, 5]], mat=c, uv=v[:, :2], M=M); boxes(b, [(0, -d - 1.2, .4), (.9, -d - 1.0, .3)], [(1.1, .6, .06), (.5, .5, .5)], LWD, M); i % 3 == 0 and (G_.append((x, y)), boxes(b, [(1.9, -2.4, .12)], (.5, .5, .2), 21, M))
    x, y = 40, 1172; hall(b, T(x, y, hz(x, y), math.pi), 6.5, 4.6, rng, 3., 1.6, .9, VRM, .7); [b.merge(small_torii(), T(x, y - 0 + 9 + 4 * i, hz(x, min(y + 9 + 4 * i, 1192)), 0, 1.6)) for i in range(3)]; b.out("jp_camps", mt, C["MAIN"]); len(G_) and pools("jp_camppools", C["MAIN"], np.array(G_), 5., lambda x, y: L.wide(x, y) + .05, (1., .45, .16), 1.2); pp.groups("plaza", [(-330, 985, hz(-330, 985)), (380, 1040, hz(380, 1040))], [0, 90], kind="jp", lod=2, coll=C["MAIN"], seed=14)
def summit(C, mt, rng):
    """Fuji's crater and its back: lava ribs breaking through the snow, crater shrine and weather station, snow fences, the northern zigzag trail with climbers"""
    b = Build(); fx, fy = L.FUJI; pol = lambda a, r: (fx + r * np.sin(a), fy + r * np.cos(a) / np.where(np.cos(a) < 0, 1.17, 1.)); n = 0
    g = mat("jp_lavarock"); p = g.pos(); nz = g.noise(p, .8, 6, .65); cc_ = g.mix((.028, .024, .023), (.085, .062, .050), nz.ss(.38, .62)); cc_ = g.mix(cc_, (.74, .78, .84), g.nrm().z.ss(.72, .92) * g.noise(p, 1.9, 5, .6).ss(.42, .56)); lava = g.out(g.bsdf(cc_, .9, g.bump(nz, .16, .9))); mt = list(mt) + [lava]; LV = len(mt) - 1
    for k in range(46):                                                                                                     # ribs of broken lava run downhill from the rim, snow lies on their tops
        a0 = k / 46 * 6.283 + rng.normal(0, .05); r0, r1 = rng.uniform(34, 110), rng.uniform(130, 214)
        if abs(math.atan2(math.sin(a0 - math.radians(188)), math.cos(a0 - math.radians(188)))) < .2: continue
        for r in np.arange(r0, r1, 2.6):
            if rng.random() < .50 + .45 * math.sin(r / 9. + k * 2.): continue
            a = a0 + .06 * math.sin(r / 23 + k) + rng.normal(0, 1.1 / r); x, y = pol(a, r); s = rng.uniform(.45, 1.5)
            if edge(np.array([x]), np.array([y]))[0] < 5 or math.hypot(x, y) > 1192: continue
            u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 10), np.linspace(0, np.pi * .62, 5), indexing="ij"); sd = rng.random() * 90; f = 1 + 1.0 * fbm(np.cos(u) * np.sin(v) * 1.9 + sd, np.sin(u) * np.sin(v) * 1.9 + r, 4, 5); f[-1] = f[0]; f[:, 0] = f[0, 0]; q = np.stack([f * np.cos(u) * np.sin(v) * s, f * np.sin(u) * np.sin(v) * s * rng.uniform(.8, 1.7), f * np.cos(v) * s * .75], -1); M = T(x, y, 0, -a + rng.normal(0, .5)); w = (np.concatenate([q[..., :2], 0 * q[..., :1], 0 * q[..., :1] + 1], -1) @ M.T)[..., :2]; b.grid(np.concatenate([w, (L.wide(w[..., 0], w[..., 1]) - .30 + q[..., 2])[..., None]], -1), LV, w, flip=False, smooth=False); n += 1
    G_ = lambda a, r, da=0.: T(*pol(a, r), hz(*pol(a, r)), -a + da)
    S_ = G_(math.radians(196), 29.5, math.pi) @ T(0, 0, -.5, 0, .5); hall(b, S_, 6., 4.6, rng, 2.8, 1.8, .9, VRM, .6); b.merge(small_torii(), S_ @ T(0, -7.5, -.2, 0, 1.9)); boxes(b, [(sg * 5., 1, 1.) for sg in (-1, 1)] + [(0, 4.4, 1.1)], [(.9, 8, 2.4)] * 2 + [(11, .9, 2.6)], ISH, S_)
    W_ = G_(math.radians(330), 31); boxes(b, [(0, 0, 1.8), (6.5, 1, 1.4)], [(9, 6, 4.2), (4.5, 5, 3.4)], WWH, W_); boxes(b, grid3([-3, -1, 1, 3], -3.04, 2.4), (1.1, .08, 1.), WIN, W_, .8); boxes(b, [(0, 0, 4.0), (6.5, 1, 3.2)], [(9.6, 6.6, .3), (5., 5.4, .3)], RED, W_); lathe(b, [(2.1, 4.0), (2.1, 4.8)] + [(2.3 * math.cos(q), 5.1 + 2.3 * math.sin(q)) for q in np.linspace(-.3, np.pi / 2, 9)], 20, WWH, W_, c=(-1.8, 0, 0)); [b.cyl((x, 3.6, 0), (x, 3.6, h), .07, .04, 6, ALU, M=W_) for x, h in ((3.6, 9), (8, 7))]; [boxes(b, [(x, 3.6, h)], (1.6, .06, .06), ALU, W_) for x, h in ((3.6, 8.6), (3.6, 7.4), (8, 6.6))]
    for j, r in enumerate((62, 92, 124, 158)):                                                                              # rows of snow fences on the far side
        for a in np.arange(-.75 + .12 * (j % 2), .8, .24):
            q = np.linspace(a, a + 11. / r, 6); x, y = pol(q, r); z = L.wide(x, y); 
            if edge(x, y).min() < 4 or np.hypot(x, y).max() > 1192: continue
            boxes(b, np.c_[x, y, z + .8], (.14, .14, 2.4), WOD); [b.tube(np.c_[x, y, z + h], .06, 4, LWD) for h in (.5, 1., 1.5, 1.9)]
    t = np.linspace(210, 32, 170); sw = np.arcsin(np.sin(np.linspace(0, 9 * np.pi, 170))) / (np.pi / 2); a = math.radians(38) + sw * np.interp(t, [30, 210], [.08, .20]); P = np.stack(pol(a, t), 1); ribbon(b, P, .6, L.wide(*P.T) + .16, EAR, 3, 0.); boxes(b, np.c_[P[::5], L.wide(*P[::5].T) + .7], (.09, .09, 1.6), RED); a = np.linspace(0, 2 * np.pi, 120); R_ = np.stack(pol(a, 29.5), 1); ribbon(b, R_, .55, L.wide(*R_.T) + .14, EAR, 3, 0.)
    b.out("jp_summit", mt, C["MAIN"]); gr = lambda x, y: hz(x, y) + .12; pp.walkers([[tuple(q) for q in P[i:i + 50:6]] for i in (0, 45, 90, 118)], kind="jp", seed=76, lod=2, coll=C["MAIN"], ground=gr, many=8, name="jp_crowd_climbnorth"); pp.walkers([[tuple(q) for q in R_[i:i + 40:5]] for i in (0, 38, 78)], kind="jp", seed=77, lod=2, coll=C["MAIN"], ground=gr, many=9, name="jp_crowd_crater"); print("[jp] lava rocks", n)
def deer(C, mt, rng):
    """sika deer on every open slope, serow under the tree line"""
    an = linkcol("shared/animals.blend", ["HERD_GAZELLE_A", "HERD_GAZELLE_B"]); ok = lambda x, y: (L.wide(x, y, "z") > 7) & (edge(x, y) > 16) & (np.hypot(x, y) < 1180) & (L.fuji(x, y)[1] > 235) & (L.wide(x, y) > 1.) & (L.lake_d(x, y) > 14) & (polydist(x, y, L.TRACK[::6])[0] > 22) & (L.paddy_field(x, y)[1] < -10) & (L.dcam(np.ravel(x), np.ravel(y))[0].reshape(np.shape(x)) > 26); q = poisson(rng, 9, (-430, 160, 430, 1170), 95., ok, 120); [inst(C, f"jp_sika_{i}", an["HERD_GAZELLE_" + "AB"[i % 2]], tuple(p), rng.random() * 6.3, .95) for i, p in enumerate(q)]; print("[jp] deer herds", len(q))
def build(C):
    global hall, small_torii
    from fill_castle import hall, small_torii
    mt = fillmats(); fifth(C, mt, np.random.default_rng(21)); huts(C, mt, np.random.default_rng(22)); observatory(C, mt, np.random.default_rng(23)); solar(C, mt, np.random.default_rng(24)); pasture(C, mt, np.random.default_rng(25)); camp(C, mt, np.random.default_rng(26)); summit(C, mt, np.random.default_rng(27)); deer(C, mt, np.random.default_rng(28))
