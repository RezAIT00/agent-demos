"""Australia away from the path: suburbs, harbour life, garden, beach, vineyards, desert places. called by build.py"""
import sys, importlib.util; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\countries\au\src"]; sys.path.append(r"{{FOLDER}}\shared")
from kit import *; import flow as FW, people as pp, water as wt
_s = importlib.util.spec_from_file_location("ke_fill", P("countries/ke/src/fill.py")); KF = importlib.util.module_from_spec(_s); _s.loader.exec_module(KF); grid, slope, tiles, ribbon = KF.grid, KF.slope, KF.tiles, KF.ribbon
AN = "shared/animals.blend"; an = lambda k: libcoll(AN, k); near1 = lambda q: float(np.asarray(q).ravel()[0])
def route(G, a, b, step=1.5):
    """drivable way through the city from a to b that keeps off the houses"""
    import heapq
    xs, ys = np.arange(-108, 186, step), np.arange(402, 612, step); X, Y = np.meshgrid(xs, ys, indexing="ij"); d = G.clear_city(X.ravel(), Y.ravel()).reshape(X.shape); cost = 1 + 30*np.exp(-np.clip(d, 0, 9)/1.6) + 400*(d < 2.2); cost += 40*((G.sdf(X.ravel(), Y.ravel(), G.GARDEN).reshape(X.shape) < 3)); ix = lambda p: (int(np.clip(round((p[0]-xs[0])/step), 0, len(xs)-1)), int(np.clip(round((p[1]-ys[0])/step), 0, len(ys)-1))); s, t = ix(a), ix(b); D = {s: 0.}; Q = [(0., s)]; pr = {}
    while Q:
        c, u = heapq.heappop(Q)
        if u == t: break
        if c > D[u]: continue
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                v = (u[0]+di, u[1]+dj)
                if (di or dj) and 0 <= v[0] < len(xs) and 0 <= v[1] < len(ys):
                    n = c + math.hypot(di, dj)*cost[v]
                    if n < D.get(v, 1e18): D[v] = n; pr[v] = u; heapq.heappush(Q, (n, v))
    p = [t]
    while p[-1] != s: p.append(pr[p[-1]])
    q = np.array([(xs[i], ys[j]) for i, j in p[::-1]]); k = np.ones(9)/9; q = np.stack([np.convolve(np.pad(q[:, i], 4, "edge"), k, "valid") for i in (0, 1)], 1); return G.resample(q, 3.0)[0]
def violet(name, src, hue=.29, sat=.95, val=.72):
    """own copy of a blossom tree with its flowers turned from pink to jacaranda violet"""
    C = append("shared/cherry.blend", [src])[0][src]; C.name = name; C.use_fake_user = True
    for o in C.objects:
        for sl in getattr(o, "material_slots", []):
            m = sl.material
            if not m or not m.use_nodes or not any(k in m.name.lower() for k in ("sakura", "blossom", "petal", "flower")): continue
            if m.name.startswith("au_jac"): continue
            t = m.node_tree
            for l in list(t.links):
                if l.to_socket.name in ("Base Color", "Color", "Emission Color") and l.to_node.type in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT", "BSDF_DIFFUSE"): h = t.nodes.new("ShaderNodeHueSaturation"); h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = hue, sat, val; a, b = l.from_socket, l.to_socket; t.links.new(a, h.inputs["Color"]); t.links.new(h.outputs[0], b)
            m.name = "au_jac_" + m.name
    return C
def lots(G, Z, S, g, keep, W=12.2, D=20.4, off=4.3, done=None, size=None):
    """house plots along the streets: both sides, as many as fit without touching a neighbour or another street"""
    done = [] if done is None else done; out = []; axes = lambda t: (np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)]))
    def hit(c, t, c2, t2, s2, w=W/2-.15, d=D/2-.15):
        for u in (*axes(t), *axes(t2)):
            a = abs((c-c2) @ u); ra = sum(abs(v @ u)*q for v, q in zip(axes(t), (w, d))); rb = sum(abs(v @ u)*q for v, q in zip(axes(t2), (s2[0]/2-.15, s2[1]/2-.15)))
            if a > ra + rb: return False
        return True
    for si, L_ in enumerate(S):
        q, s = G.resample(L_, 1.0); T = np.gradient(q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        for sd in (1, -1):
            i = int(W/2 + 1)
            while i < len(q) - W/2 - 1:
                n_ = np.array([T[i][1], -T[i][0]])*sd; f = q[i] + n_*off; c = f + n_*D/2; t = math.atan2(-(-n_[0]), -n_[1]); cs = [f + T[i]*a*W/2 + n_*b*D for a in (-1, 1) for b in (0, .5, 1)]; xy = np.array(cs + [c]); ok = keep(xy[:, 0], xy[:, 1]).all() and all(G.seg_dist(xy[:, 0], xy[:, 1], M_)[0].min() > (off - .7 if M_ is L_ else 3.6) for M_ in S)
                if ok and not any(np.hypot(*(c-c2)) < 34 and hit(c, t, c2, t2, s2) for c2, t2, s2 in done): done.append((c, t, (W, D))); zz = Z(xy[:, 0], xy[:, 1]); out.append((*f, float(np.median(zz)*.35 + zz.max()*.65), t, float(zz.max() - zz.min()))); i += int(math.ceil(W - .5)) + (0 if g.random() < .85 else 3)
                else: i += 2
    return np.array(out)
def build(G, cols, Z, coarse=False, step=print):
    MAIN, NEAR, FAR = cols["MAIN"], cols["NEAR"], cols["FAR"]; g = np.random.default_rng(55); ZZ = lambda x, y: near1(Z(np.array([x]), np.array([y]))); cd = lambda x, y: camdist("au", x, y); seg = G.seg_dist; PL = {}; land = lambda x, y: G.coast(x, y); own = lambda f, ns: {k: (setattr(c, "use_fake_user", True), c)[1] for k, c in append(f"countries/au/assets/{f}.blend", ns)[0].items()}
    PA = own("places_au", ["au_"+k for k in ("luna", "wheel_base", "wheel_rotor", "gondola", "fort", "cruise", "container", "tug", "term", "marina", "glasshouse", "rotunda", "swim", "light", "oceanpool", "surfclub", "winery", "opalcamp", "saltworks", "tcrane", "site", "barracks", "navmark")]); SU = own("suburb", [f"au_lot_{k}" for k in "abcdefgh"] + [f"au_flats_{k}" for k in "abcd"] + [f"au_terr_{k}" for k in "abcd"] + ["au_shoprow_a", "au_shoprow_b", "au_pier"]); put = lambda k, x, y, z=None, yaw=0., s=1.0, src=None, nm=None: inst(nm or f"{k}_{int(x)}_{int(y)}", (src or PA)[k], MAIN, (x, y, ZZ(x, y) if z is None else z), (0, 0, yaw), s)
    LC = append("shared/traffic_lite.blend", ["LITE_AUSTRALIA"])[0]["LITE_AUSTRALIA"]; LC.use_fake_user = True; nc = len(LC.objects); grp = lambda nm, x, y, hd=0., kind="au", z=None, seed=0: pp.group(nm, (x, y, (ZZ(x, y) if z is None else z) + .03), hd, kind=kind, lod=2, coll=MAIN, seed=seed)
    # ---- streets and houses of the two suburbs
    n = mat("au_street"); u, v, _ = n.sep(n.uv()); a = n.noise(n.uv(), .7, 6, .7); e = n.m("ABSOLUTE", u); c = n.mix(a, (.055, .055, .056), (.115, .112, .105)); c = n.mix(n.mul(n.mul(n.ss(e, .10, .07), n.m("GREATER_THAN", n.m("FRACT", n.m("DIVIDE", v, 6)), .5)), .8), c, (.62, .61, .58)); kb = n.ss(e, 2.95, 3.0); c = n.mix(kb, c, n.mix(a, (.26, .25, .23), (.40, .385, .35))); n.out(n.bsdf(c, .85, normal=n.bump(a, .008))); SM = bpy.data.materials["au_street"]
    def street(name, q, w=3.6): f = lambda x, y: np.convolve(np.pad(np.maximum(np.maximum(Z(x, y), Z(x+1.8, y)), Z(x-1.8, y)), 3, "edge"), np.ones(7)/7, "valid"); return ribbon(name, MAIN, q, w, f, SM, .05)
    for i, q in enumerate(G.ST_NW + G.ST_E): street(f"au_street_{i}", G.resample(q, 2.0)[0])
    base = lambda x, y: (land(x, y) > 2.5) & (edge(x, y) > 3) & (np.hypot(x, y) < 1194) & (np.abs((np.stack([x, y], -1) - G.BR_S) @ G.BR_W) > 26) & (np.hypot(x-G.LIGHT[0], y-G.LIGHT[1]) > 30) & (np.abs(x-G.LUNA[0])+0 > 0)
    nwk = lambda x, y: base(x, y) & ~((np.abs(x-G.LUNA[0]) < 50) & (y < 1143)) & (y > 978) & (np.hypot(x-G.WHEEL[0], y-G.WHEEL[1]) > 14); ek = lambda x, y: base(x, y) & (y < 1031) & (seg(x, y, G.BEACH)[0] > 27)
    esp = G.resample(G.ST_E[3], 1.0)[0]; fl_ = []                               # flats and shops look over the beach
    te = np.gradient(esp, axis=0); te /= np.linalg.norm(te, axis=1, keepdims=True)
    D1, D2 = [], []; SE = [G.ST_E[k] for k in (0, 1, 2, 4, 5)] + [G.ST_E[3][:3]]; eok = lambda x, y: ek(x, y) & ((y < 999) | (x < 292)); A = lots(G, Z, G.ST_NW, g, nwk, done=D1); B_ = lots(G, Z, SE, g, eok, done=D2); TR = [np.concatenate([lots(G, Z, S_, g, f_, w_, 13.2, 4.2, d_) for S_, f_, d_ in ((G.ST_NW, nwk, D1), (SE, eok, D2))]) for w_ in (22.2, 11.4)]
    for i in range(48, len(esp)-12, 19): t = te[i]; n_ = np.array([t[1], -t[0]]); f = esp[i] + n_*4.6; fl_.append((*f, float(max(ZZ(*f), ZZ(*(f+n_*9)), ZZ(*(f+n_*17)))), math.atan2(n_[0], -n_[1])))
    H_ = np.concatenate([A, B_]); LT = pick("au_src_lots", [SU[f"au_lot_{k}"] for k in "abcdefgh"]); k = len(H_); print("HOUSES", len(A), len(B_), "steepest", H_[:, 4].max().round(1)); a3lib.scatter("au_houses", MAIN, LT, H_[:, :3], H_[:, 3], np.full(k, .728), np.random.default_rng(3).permutation(k) % 8); TT = pick("au_src_terr", [SU[f"au_terr_{q}"] for q in "abcd"]); [a3lib.scatter(f"au_terraces{j}", MAIN, TT, q[:, :3], q[:, 3], np.full(len(q), 1.0), np.arange(len(q)) % 2 + 2*j) for j, q in enumerate(TR) if len(q)]; print("TERRACES", [len(q) for q in TR])
    dn_ = D1 + D2; hc = np.array([q[0] for q in dn_]); ht = np.array([q[1] for q in dn_]); hw = np.array([q[2] for q in dn_])/2; hs = lambda x, y: np.min(np.maximum(np.abs((x[:, None]-hc[None, :, 0])*np.cos(ht) + (y[:, None]-hc[None, :, 1])*np.sin(ht)) - hw[:, 0], np.abs(-(x[:, None]-hc[None, :, 0])*np.sin(ht) + (y[:, None]-hc[None, :, 1])*np.cos(ht)) - hw[:, 1]), 1)
    fl_ = np.array(fl_); FT = pick("au_src_flats", [SU[q] for q in ("au_flats_a", "au_flats_b", "au_flats_c", "au_flats_d")]); keep = [i for i, q in enumerate(fl_) if edge(q[0], q[1]) > 14 and np.min(np.hypot(hc[len(D1):, 0]-q[0]-8*math.sin(q[3]), hc[len(D1):, 1]-q[1]+8*math.cos(q[3]))) > 16]; fl_ = fl_[keep]; a3lib.scatter("au_flats", MAIN, FT, fl_[:, :3], fl_[:, 3], np.ones(len(fl_)), np.arange(len(fl_)) % 4); PL["Kirribilli suburb, %d houses" % len(A)] = (-345, 1048); PL["Ocean headland suburb, %d houses and %d blocks of flats" % (len(B_), len(fl_))] = (315, 960)
    jac = pick("au_src_jac", [violet("au_jac_a", "TREE_cherryA_FAR"), violet("au_jac_b", "TREE_cherryB_FAR")]); gum = pick("au_src_gumf", [libcoll("shared/trees_au_ke.blend", f"gum_{q}_far") for q in "abcd"]); fig = pick("au_src_fig", [libcoll("shared/broadleaf.blend", q) for q in ("TREE_camphor_FAR", "TREE_oak_FAR", "TREE_slim_FAR")]); palm = pick("au_src_palm", [libcoll("shared/datepalm.blend", f"PALM_date_{q}_FAR") for q in "ABCD"]); shr = pick("au_src_shrub", [libcoll("shared/shrubs.blend", q) for q in ("SHRUB_CLUMP_GREEN_A", "SHRUB_CLUMP_GREEN_B", "SHRUB_CLUMP_DRY_A", "SHRUB_A_FAR", "SHRUB_C_FAR")])
    allst = lambda x, y: np.min([seg(x, y, q)[0] for q in G.ST_NW + G.ST_E], 0); ff = lambda x, y: np.min(np.hypot(x[:, None]-fl_[None, :, 0]-9*np.sin(fl_[None, :, 3]), y[:, None]-fl_[None, :, 1]+9*np.cos(fl_[None, :, 3])), 1)
    up = lambda x, y: (y > 885) & (land(x, y) > 2.5) & (edge(x, y) > 5) & (np.hypot(x, y) < 1192)
    x, y = grid(g, 6.6, lambda x, y: up(x, y) & (hs(x, y) > .8) & (allst(x, y) > 4.6) & (ff(x, y) > 14) & (np.abs((np.stack([x, y], -1) - G.BR_S) @ G.BR_W) > 30) & ~((np.abs(x-G.LUNA[0]) < 49) & (y < 1144)) & ~((y < 984) & (x < -200)) & (seg(x, y, G.BEACH)[0] > 33) & (np.hypot(x-G.LIGHT[0], y-G.LIGHT[1]) > 17) & (np.hypot(x-G.FORT[0], y-G.FORT[1]) > 40) & (np.hypot(x-G.WHEEL[0], y-G.WHEEL[1]) > 13), box=(-470, 470, 885, 1198)); q = g.random(len(x)); zt = Z(x, y) - .15
    for nm, src, lo, hi, s, m in (("jac", jac, 0, .30, (.75, 1.15), 2), ("gum", gum, .30, .55, (.4, .7), 4), ("fig", fig, .55, .68, (.45, .7), 3), ("palm", palm, .68, .74, (.5, .8), 4), ("shr", shr, .74, 1.0, (.5, .9), 5)): w = (q >= lo) & (q < hi); scat(f"au_sub_{nm}", MAIN, src, x[w], y[w], zt[w], g, s, m)
    r = [(*H_[i, :2] + np.array([math.cos(H_[i, 3]), math.sin(H_[i, 3])])*(5.0 if i % 2 else -5.0), H_[i, 2] - .1) for i in range(k) if i % 2 == 0]; r = np.array(r); scat("au_sub_gardenjac", MAIN, jac, r[:, 0], r[:, 1], r[:, 2], g, (.6, .85), 2); print("SUBURB trees", len(x)+len(r)); parked = []
    for q in G.ST_NW + G.ST_E:
        p, s = G.resample(q, 6.4); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        for i in range(1, len(p)-1):
            for sd in (1, -1):
                if g.random() < .42: a = p[i] + np.array([t[i][1], -t[i][0]])*sd*2.45; parked.append((*a, ZZ(*a) + .16, math.atan2(-t[i][0], t[i][1]) + (math.pi if sd > 0 else 0)))
    parked = np.array(parked); parked = parked[(edge(parked[:, 0], parked[:, 1]) > 4)]; a3lib.scatter("au_parked", MAIN, LC, parked[:, :3], parked[:, 3], np.ones(len(parked)), g.choice([0, 1, 2, 3, 5, 6, 8], len(parked)) % nc, slope(Z, parked[:, 0], parked[:, 1], parked[:, 3], 2.0)); print("PARKED", len(parked)); sz = lambda x, y: Z(x, y) + .12
    for i, (q, m) in enumerate(((G.ST_NW[1], 7), (G.ST_NW[2], 8), (G.ST_E[1], 6), (G.ST_E[3], 9), (G.ST_E[0], 5), (G.ST_NW[0], 6))): FW.traffic(f"au_subtraffic{i}", LC, MAIN, q, sz, m, .95, 8, True, 20+i, scale=(.80, .86), idx=[4 if i in (0, 3) and j == 2 else (0, 1, 3, 2, 8, 6, 3, 5)[(i*3 + j) % 8] for j in range(m)])
    for i, (q, hd) in enumerate(((G.ST_E[3][3:5], 0), (G.ST_NW[2][2:4], 0), (G.ST_E[1][2:4], 0), (G.ST_NW[1][1:3], 0))): m = q.mean(0); d = q[1]-q[0]; grp("street", *(m + np.array([-d[1], d[0]])/np.hypot(*d)*3.9), math.degrees(math.atan2(d[0], d[1])), seed=i)
    step("suburbs")
    # ---- Luna Park and wheel, marina, terminal with cruise ship, islands, container ship with tugs, buoys
    Q = G.QUAY_Z; inst("au_luna_i", PA["au_luna"], MAIN, (*G.LUNA, 3.2)); PL["Luna Park"] = G.LUNA; wx, wy = G.WHEEL; wz = ZZ(wx, wy); inst("au_wheel_base_i", PA["au_wheel_base"], MAIN, (wx, wy, wz)); e = inst("au_wheel_rotor_i", PA["au_wheel_rotor"], MAIN, (wx, wy, wz+20)); d = e.driver_add("rotation_euler", 1).driver; d.expression = "frame*0.0069813170079773"; PL["Ferris wheel"] = (wx, wy)
    for i in range(24):
        a0 = 2*math.pi*i/24; o = inst(f"au_gondola_{i}", PA["au_gondola"], MAIN, (wx, wy, wz)); q = o.driver_add("location", 0).driver; q.expression = f"{wx}+18*cos({a0:.5f}-frame*0.0069813170079773)"; q = o.driver_add("location", 2).driver; q.expression = f"{wz+20:.3f}+18*sin({a0:.5f}-frame*0.0069813170079773)"
    for i, (nm, x, y, hd) in enumerate((("street", -228, 1112, 90), ("plaza", -200, 1112, 0), ("queue", -258, 1110, 0), ("plaza", -184, 1122, 0), ("market", -240, 1118, 90))): grp(nm, x, y, hd, z=3.2, seed=30+i)
    mx, my = -262., 1076.; put("au_marina", mx, my, 0.); BT = {q: libcoll("shared/boats.blend", q) for q in ("boat_sloop", "boat_lugger", "boat_cruiser", "boat_express", "boat_speed", "boat_fisher_blue", "boat_trawler", "boat_superyacht", "boat_skiff")}; PL["Marina"] = (mx, my); BP = pick("au_src_berth", [BT[q] for q in ("boat_sloop", "boat_cruiser", "boat_speed", "boat_lugger", "boat_express", "boat_fisher_blue")])
    b = [(mx-33+2.6+5.2*i - .0, my + s*7.6, .05, (0 if s > 0 else math.pi) + g.normal(0, .03)) for i in range(12) for s in (-1, 1) if g.random() < .88]; b = np.array(b); a3lib.scatter("au_berthed", MAIN, BP, b[:, :3], b[:, 3], g.uniform(.72, .86, len(b)), g.choice([0, 0, 0, 1, 2, 3, 4, 5], len(b)))
    inst("au_term_i", PA["au_term"], MAIN, (-296, 950.6, Q)); PL["Cruise terminal and container cranes"] = (-296, 965); inst("au_cruise_i", PA["au_cruise"], MAIN, (-281, 936.0, 0), (0, 0, -math.pi/2)); PL["Cruise ship, 176 m"] = (-281, 936)
    for i, (nm, x, y, hd) in enumerate((("queue", -330, 955, 90), ("plaza", -300, 954, 0), ("street", -262, 954, 90), ("plaza", -362, 956, 0))): grp(nm, x, y, hd, z=Q, seed=40+i)
    co = np.array([[x, 982+3.4*(i % 2), Q+.02, math.pi/2] for i, x in enumerate(np.arange(-374, -236, 6.5))]); a3lib.scatter("au_term_cars", MAIN, LC, co[:, :3], co[:, 3], np.ones(len(co)), g.integers(0, nc, len(co)))
    def cruiseby(nm, src, p, hd, v, wake, f0=1140, T=1800, amp=.2):
        e = inst(nm, src, MAIN); h = math.radians(hd); d = np.array([math.sin(h), math.cos(h)])
        for k_ in range(0, 1801, 60): s = v*T/30/(2*math.pi)*math.sin(2*math.pi*(k_+1-f0)/T); e.location = (p[0]+d[0]*s, p[1]+d[1]*s, 0); e.rotation_euler = (0, .004*math.sin(2*math.pi*k_/600), -h); e.keyframe_insert("location", frame=k_+1); e.keyframe_insert("rotation_euler", frame=k_+1)
        wk = wt.wake(nm+"_wake", MAIN, length=wake[0], beam=wake[1], speed=v); wk.parent = e; wk.location = (0, wake[2], .16); clip_land(wk); return e
    cruiseby("au_container_i", PA["au_container"], (108, 1058), 197, 3.4, (150, 26, -60)); PL["Container ship, 186 m, with tugs"] = (108, 1058)
    for i, (x, y) in enumerate(((66, 966), (84, 1126))): cruiseby(f"au_tug_{i}", PA["au_tug"], (x, y), 197, 3.4, (60, 9, -8))
    fx, fy, _ = G.FORT; put("au_fort", fx, fy, 0.); PL["Fort Denison"] = (fx, fy); grp("plaza", fx-6, fy-6, 0, z=2.55, seed=51); gx, gy, gr = G.GOAT; inst("au_goat_i", PA["au_barracks"], MAIN, (gx, gy-4, ZZ(gx, gy-4) - .4), (0, 0, .3)); PL["Goat Island"] = (gx, gy)
    x, y = grid(g, 7.2, lambda x, y: (np.hypot(x-gx, (y-gy)*1.25) < gr-3) & (np.maximum(np.abs(x-gx-4)-22, np.abs(y-gy+6)-13) > 0), box=(gx-40, gx+40, gy-40, gy+40)); q = g.random(len(x)) < .7; scat("au_goat_gum", MAIN, gum, x[q], y[q], Z(x[q], y[q])-.2, g, (.45, .75), 4); scat("au_goat_fig", MAIN, fig, x[~q], y[~q], Z(x[~q], y[~q])-.2, g, (.45, .65), 3)
    for i, (x, y) in enumerate(((-60, 900), (10, 890), (150, 850), (196, 1100), (30, 1150), (-160, 960), (-120, 1090))): e = put("au_navmark", x, y, 0.); dr = e.driver_add("location", 2).driver; dr.expression = f"0.18*sin(frame*0.0837758+{i})"
    for i, x in enumerate((-139, -118)): inst(f"au_walshpier{i}", SU["au_pier"], MAIN, (x, 646 if i else 652, 0), (0, 0, .06), (.86, .56, .80)); grp("street", x-6.0, 666, 3, z=2.0, seed=60+i)
    PL["Walsh Bay finger wharves"] = (-128, 665); b = np.array([(-128.5, 660, .05, .06), (-107, 664, .05, 3.2), (-150, 670, .05, .1), (-106.5, 676, .05, .05)]); a3lib.scatter("au_walshboats", MAIN, BP, b[:, :3], b[:, 3], np.full(4, .9), np.array([1, 0, 3, 5]))
    x, y = grid(g, 30, lambda x, y: (Z(x, y) < -4) & (y > 780) & (edge(x, y) > 16) & (np.hypot(x, y) < 1175) & (cd(x, y) > 45) & (np.abs((np.stack([x, y], -1) - G.BR_S) @ G.BR_W) > 28) & (seg(x, y, np.array([(150, 1185), (60, 900)]))[0] > 44) & (np.hypot(x+262, y-1076) > 46) & ~((y > 905) & (y < 965) & (x < -180)) & (g.random(len(x)) < .42) & (np.hypot(x-fx, y-fy) > 38)); print("MOORED", len(x)); MB_ = pick("au_src_moor", [BT[q] for q in ("boat_sloop", "boat_lugger", "boat_sloop", "boat_cruiser", "boat_skiff", "boat_trawler", "boat_speed")]); scat("au_moored", MAIN, MB_, x, y, np.full(len(x), .05), g, (.8, 1.05), 7, yaw=.9 + g.normal(0, .16, len(x))); step("harbour")
    # ---- the ocean side: lighthouse, rock pool, beach with breakers, surf club
    lx, ly = G.LIGHT; put("au_light", lx, ly, None, .5); PL["Lighthouse on the head"] = (lx, ly); inst("au_oceanpool_i", PA["au_oceanpool"], MAIN, (246, 1062, 1.1), (0, 0, .45)); PL["Ocean pool"] = (246, 1062); cx, cy = 334., 1035.; inst("au_surfclub_i", PA["au_surfclub"], MAIN, (cx, cy, ZZ(cx, cy)+.1), (0, 0, 0)); PL["Surf beach with life savers' club"] = (340, 1055)
    BC, bs = G.resample(G.BEACH, 1.0); tb = np.gradient(BC, axis=0); tb /= np.linalg.norm(tb, axis=1, keepdims=True); nb = np.stack([-tb[:, 1], tb[:, 0]], 1)
    for j, i in enumerate(range(22, len(BC)-14, 27)): p = BC[i] - nb[i]*13; grp("beach", *p, math.degrees(math.atan2(-nb[i][0], -nb[i][1])), seed=70+j)
    surf(G, MAIN, BC, nb); step("beach")
    # ---- botanic garden with glasshouse, harbour pool, figs, palms, lawns, paths
    sx, sy = G.SWIM; inst("au_swim_i", PA["au_swim"], MAIN, (sx, sy, 0), (0, 0, math.pi)); PL["Harbour pool"] = (sx, sy); inst("au_glass_i", PA["au_glasshouse"], MAIN, (203, 553, ZZ(203, 553) - .3), (0, 0, .5)); PL["Botanic garden with glasshouse"] = (208, 560); put("au_rotunda", 232, 573); simple("au_gpath", (.42, .36, .28), .95, 0, .15, 2); GP = [G.catmull(q, 10) for q in ([(167, 598), (186, 577), (206, 575), (226, 581), (244, 592)], [(206, 575), (219, 561), (219, 545), (210, 531), (196, 534), (182, 552), (186, 577)], [(222, 562), (228, 568), (226, 581)])]
    [ribbon(f"au_gpath{i}", MAIN, G.resample(q, 1.5)[0], 1.5, Z, bpy.data.materials["au_gpath"], .03) for i, q in enumerate(GP)]; gpd = lambda x, y: np.min([seg(x, y, q)[0] for q in GP], 0); gd = lambda x, y: (G.sdf(x, y, G.GARDEN) < -2) & (edge(x, y) > 6) & (land(x, y) > 3) & (gpd(x, y) > 2.6) & (np.hypot(x-203, y-553) > 17) & (np.hypot(x-232, y-573) > 7) & (np.hypot(x-213, y-540) > 9)
    x, y = grid(g, 7.4, lambda x, y: gd(x, y) & (g.random(len(x)) < .72), box=(160, 260, 515, 606)); q = g.random(len(x))
    for nm, src, lo, hi, s, m in (("fig", fig, 0, .34, (.6, .95), 3), ("palm", palm, .34, .70, (.6, 1.0), 4), ("jac", jac, .70, .86, (.9, 1.2), 2), ("gum", gum, .86, 1, (.5, .8), 4)): w = (q >= lo) & (q < hi); scat(f"au_gdn_{nm}", MAIN, src, x[w], y[w], Z(x[w], y[w])-.12, g, s, m)
    x, y = grid(g, 3.4, lambda x, y: gd(x, y) & (gpd(x, y) < 6.5) & (wd.fbm(x/12, y/12, 3, 91) > -.02), box=(160, 260, 515, 606)); scat("au_gdn_shr", MAIN, shr, x, y, Z(x, y)-.05, g, (.22, .42), 5); mb = MB(); simple("au_flower1", (.62, .05, .10), .8, 0, .3, 9, .02); simple("au_flower2", (.72, .46, .04), .8, 0, .3, 9, .02); simple("au_flower3", (.66, .60, .70), .8, 0, .3, 9, .02); simple("au_flowerleaf", (.05, .09, .02), .9, 0, .3, 9, .02)
    for (px, py, r_) in ((213, 540, 6.5), (196, 583, 4), (222, 586, 4), (224, 557, 2.6)):
        z0 = ZZ(px, py)
        for _ in range(int(210*(r_/6.5)**2)): a, q = g.uniform(0, 6.28), r_*g.random()**.5; m = int(q/r_*3.99); mb.lathe([(.30, -.1), (.24, .25), (0, .42)], 6, 3 if g.random() < .3 else m % 3, (px+q*math.cos(a), py+q*math.sin(a), z0 + g.uniform(-.05, .08)))
    mb.ob("au_flowerbeds", MAIN, [bpy.data.materials[q] for q in ("au_flower1", "au_flower2", "au_flower3", "au_flowerleaf")]); mb = MB(); sw = G.resample(G.SEAWALL, 1.3)[0]; simple("au_seawall", (.47, .35, .21), .9, 0, .3, 1.2, .03)
    for i in range(len(sw)-1): t = sw[i+1]-sw[i]; [mb.box((*(sw[i]+t/2), z), (1.24, .75+g.uniform(-.05, .05), .52), 0, math.atan2(t[1], t[0])) for z in (-.6, -.05, .5, 1.05, 1.6, 2.15, 2.7)]
    mb.ob("au_seawall_o", MAIN, [bpy.data.materials["au_seawall"]]); [grp(nm, x, y, hd, seed=80+i) for i, (nm, x, y, hd) in enumerate((("plaza", 214, 580, 0), ("cafe", 188, 566, 120), ("plaza", 192, 588, 0), ("audience", 224, 573, 90), ("street", 206, 577, 88)))]; step("garden")
    # ---- city streets: ribbons on the ways between the houses, cars, people, site and cranes
    RT = [route(G, a, b) for a, b in (((-98, 506), (174, 462)), ((-30, 412), (16, 597)), ((64, 412), (150, 592)), ((-60, 600), (168, 588)))]
    for i, q in enumerate(RT): street(f"au_cstreet{i}", G.resample(q, 2.0)[0], 3.3); FW.traffic(f"au_ctraffic{i}", LC, MAIN, q, lambda x, y: Z(x, y) + .10, int(len(q)*3/15), 1.55, 7, True, 40+i, gap=7.0)
    for i, q in enumerate(RT):
        for j in range(18, len(q)-14, 22): t = q[j+4]-q[j]; t /= np.hypot(*t); p = q[j] + np.array([t[1], -t[0]])*4.4*(1 if j % 4 else -1); grp("street", *p, math.degrees(math.atan2(t[0], t[1])), seed=100+i*9+j)
    inst("au_site_i", PA["au_site"], MAIN, (112, 443, ZZ(112, 443)-.3)); inst("au_tcrane_a", PA["au_tcrane"], MAIN, (126.5, 443, ZZ(126, 443)-.3), (0, 0, 2.2), (1, 1, 1.45)); inst("au_tcrane_b", PA["au_tcrane"], MAIN, (-46, 474, ZZ(-46, 474)-.3), (0, 0, -.6), (1, 1, 1.3)); PL["City with streets, traffic and a building site"] = (30, 510); [grp("plaza", x, y, 0, seed=130+i) for i, (x, y) in enumerate(((106, 578), (16, 607), (-40, 634)))]
    x, y = grid(g, 9, lambda x, y: (G.clear_city(x, y) > 2.0) & (G.clear_city(x, y) < 3.4) & (G.sdf(x, y, G.CITY) < -2) & (y < 596) & (g.random(len(x)) < .7), .45, (-100, 180, 420, 600)); scat("au_streettrees", MAIN, fig, x, y, Z(x, y)-.1, g, (.30, .48), 3); step("city")
    # ---- vineyards, winery, tracks
    a_ = math.atan2(.94, .34); dv, du = (.36 if coarse else .29), (1.6 if coarse else .8); us_, vs_ = np.arange(-95, 95, du), np.arange(-95, 95, dv); U, W_ = np.meshgrid(us_, vs_, indexing="ij"); X0 = 100 - U*math.sin(math.atan2(.34, .94)) + W_*math.cos(math.atan2(.34, .94)); Y0 = 369 + U*math.cos(math.atan2(.34, .94)) + W_*math.sin(math.atan2(.34, .94)); bend = 1.5*wd.fbm(U/40, 0*U + 3, 2, 95)          # grid that runs along the rows
    X, Y = X0 + bend*.94, Y0 + bend*.34; vi = G.sdf(X, Y, G.VINE); blk = np.abs((U % 33) - 16.5); bd = wd.smooth(-1.5, -3.0, vi)*wd.smooth(16.2, 15.2, blk)*(np.hypot(X-70, Y-404) > 30)*(edge(X.ravel(), Y.ravel()).reshape(X.shape) > 5)*(G.uluru(X, Y) < .25)*(np.abs(X) < 178)
    ph_ = np.abs(((W_/2.5) % 1) - .5)*2.5; clump = .78 + .35*wd.fbm(X/1.1, Y/1.1, 3, 96) + .22*np.abs(np.sin(U*math.pi/1.6 + np.floor(W_/2.5)*1.7)); h = 1.45*np.clip(1 - (ph_/(.52 + .12*wd.fbm(X/2.3, Y/2.3, 2, 97)))**2.6, 0, 1)*clump*bd
    q = wt._grid(len(us_), len(vs_)); q = q[h.ravel()[q].max(1) > .05]; us = np.unique(q); re = np.zeros(X.size, np.int64); re[us] = np.arange(len(us)); n = mat("au_vines"); p = n.obj(); hh = n.attr("h"); a, b_ = n.noise(p, 2.8, 5, .72), n.noise(p, .06, 4); c = n.mix(a, (.030, .055, .010), (.130, .185, .036)); c = n.mix(n.mul(n.ss(b_, .52, .62), .4), c, (.27, .18, .045)); n.out(n.bsdf(n.mix(n.ss(hh, .42, .12), c, (.14, .075, .04)), .85, normal=n.bump(a, .15), spec=.1)); o = mesh("au_vineyard", np.stack([X, Y, Z(X, Y) + h - .02], -1).reshape(-1, 3)[us], re[q], MAIN, [bpy.data.materials["au_vines"]], None, dict(h=h.ravel()[us])); o.data.flip_normals() if o.data.polygons[0].normal.z < 0 else None; print("VINES", tris(o.data))
    put("au_winery", 66, 405, None, .25); PL["Vineyards with winery"] = (100, 370); grp("field", 104, 352, 20, seed=140); grp("cafe", 66, 388, 14, seed=141); FW.traffic("au_vtraffic", LC, MAIN, G.VTRACK, Z, 7, 1.3, 9, True, 60)
    # ---- red land: Kata Tjuta, salt lake, opal field, dry creek, tracks, herds
    PL["Uluru"] = tuple(G.ULU); PL["Kata Tjuta"] = (-182, 505); PL["Pink salt lake"] = tuple(G.SALT[:2]); PL["Opal field"] = tuple(G.OPAL[:2]); PL["Cattle station"] = G.STN[:2]; inst("au_salt_i", PA["au_saltworks"], MAIN, (68, 238, ZZ(68, 238)), (0, 0, .5), .8); ox, oy, _ = G.OPAL; inst("au_opal_a", PA["au_opalcamp"], MAIN, (ox+2, oy-4, 3.1), (0, 0, .4)); inst("au_opal_b", PA["au_opalcamp"], MAIN, (ox-6, oy+20, 3.1), (0, 0, 2.6), .9); heaps(G, MAIN, Z, g)
    cr = lambda x, y: seg(x, y, G.CREEK)[0]; x, y = grid(g, 9.0, lambda x, y: (cr(x, y) > 5) & (cr(x, y) < 12) & (edge(x, y) > 5) & (seg(x, y, G.ROAD)[0] > 6) & (seg(x, y, G.TRACK)[0] > 6), box=(-120, 60, 64, 310)); scat("au_rivergums", MAIN, gum, x, y, Z(x, y)-.2, g, (.55, .9), 4); PL["Dry creek with river gums"] = (-16, 214)
    dc = pick("au_src_dryc", [libcoll("shared/shrubs.blend", "SHRUB_CLUMP_DRY_A"), libcoll("shared/desert_plants.blend", "shrub_sage_b"), libcoll("shared/desert_plants.blend", "shrub_thin_b"), libcoll("shared/desert_plants.blend", "grass_dry_a")]); red = lambda x, y: (land(x, y) > 6) & (y < 700) & (G.sdf(x, y, G.CITY) > 14) & (G.sdf(x, y, G.GARDEN) > 6) & (G.sdf(x, y, G.VINE) > 4) & (np.min([seg(x, y, q)[0] for q in (G.ROAD, G.TRACK, G.OTRACK, G.VTRACK)], 0) > 5) & (np.hypot((x-G.SALT[0])/G.SALT[2], (y-G.SALT[1])/G.SALT[3]) > 1.15) & (np.hypot(x-ox, y-oy) > 30) & (cr(x, y) > 4)
    rk = lambda x, y: np.where((y > 200) & (y < 450) & (np.abs(x) < 180), G.uluru(x, y), 0) + np.where((x < -130) & (y > 430) & (y < 590), G.kata(x, y), 0); x, y = grid(g, 7.5, lambda x, y: red(x, y) & (rk(x, y) < .3) & (edge(x, y) > 3) & (cd(x, y) > 9) & (np.hypot(x-G.STN[0], y-G.STN[1]) > 36) & (wd.fbm(x/20, y/20, 3, 97) > -.12), box=(-290, 290, 64, 700)); scat("au_dryclumps", MAIN, dc, x, y, Z(x, y)-.05, g, (.45, 1.0), 4); print("DRY", len(x)); rocks(G, MAIN, Z, g, red, rk, cd)
    FW.traffic("au_ttrack", LC, MAIN, G.TRACK, Z, 6, 1.3, 7, True, 61); grp("audience", -22, 236, 10, seed=150); pk = np.array([(-34 + 3.4*i, 233 - .4*i, 0, .1 + g.normal(0, .06)) for i in range(9)]); pk[:, 2] = Z(pk[:, 0], pk[:, 1]) + .02; a3lib.scatter("au_lookout_cars", MAIN, LC, pk[:, :3], pk[:, 3], np.ones(9), np.array([2, 1, 3, 4, 2, 0, 5, 4, 3]) % nc); step("red land")
    uluru_top(MAIN, Z, g, rk, dc)
    ch = pick("au_src_cattleh", [an(f"HERD_CATTLE_{q}") for q in "ABC"]); cq = np.array([(-196, 590), (-176, 640), (-92, 498), (-128, 462), (-70, 402)], float); tiles("au_cattle_far", MAIN, ch, cq[:, 0], cq[:, 1], Z, g, 3); [FW.flow(f"au_cattle_walk{i}", an("MARCH_CATTLE_" + "AB"[i % 2]), MAIN, np.array(q, float), Z, 2, 6, 1.0, 1.7, (.95, 1.05), i, step=3, lanes=3, clump=0, roll=1.) for i, q in enumerate(([(-190, 606), (-160, 580), (-168, 560), (-206, 575)], [(-108, 440), (-92, 470), (-112, 480), (-130, 450)]))]; return PL
def uluru_top(C, Z, g, rk, dc):
    """the back of the rock: rain pools in the hollows with a pale dried rim, spinifex and stunted fig scrub that live off them"""
    ring = lambda x, y, e: np.stack([Z(x + e*math.cos(t), y + e*math.sin(t)) for t in np.linspace(0, 5.5, 8)]); low = lambda x, y, e: ring(x, y, e).mean(0) - Z(x, y); flat = lambda x, y, e: np.ptp(ring(x, y, e), 0)
    X, Y = np.meshgrid(np.arange(-75, 95, 1.0), np.arange(265, 380, 1.0), indexing="ij"); X, Y = X.ravel() + g.uniform(-.4, .4, X.size), Y.ravel() + g.uniform(-.4, .4, X.size); k = rk(X, Y) > 5; X, Y = X[k], Y[k]; sc = low(X, Y, 2.6) - .55*flat(X, Y, 1.6); o = np.argsort(-sc); X, Y, sc = X[o], Y[o], sc[o]; P = []; W = []
    for x, y in zip(X, Y):
        if len(P) < 26 and all((x-a)**2 + (y-b)**2 > 81 for a, b in P): P.append((x, y))
    f = flat(X, Y, 1.4) < 1.7; Xf, Yf = X[f], Y[f]
    for x, y in zip(Xf, Yf):
        if len(W) < 210 and all((x-a)**2 + (y-b)**2 > 20 for a, b in W): W.append((x, y))
    n = mat("au_rockpool"); n.out(n.bsdf((.018, .026, .024), .05, spec=.6)); simple("au_poolrim", (.42, .27, .19), .9, 0, .3, 2.); mb = MB(); th = np.linspace(0, 2*math.pi, 25)[:-1]; np_ = 0
    for i, (x, y) in enumerate(P):
        if flat(np.array([x]), np.array([y]), 1.2)[0] > .75: continue
        np_ += 1; r = g.uniform(.7, 1.7)*(1 + .22*np.sin(2*th + i) + .12*np.sin(3*th + 2.3*i)); zc = float(ring(np.array([x]), np.array([y]), 1.0).min()) + .04
        for m, s, dz in ((1, 1.22, 0.), (0, 1., .015)): mb.poly([(x + s*a*math.cos(t), y + .75*s*a*math.sin(t), zc + dz) for a, t in zip(r, th)], m)
    mb.ob("au_rockpools", C, [bpy.data.materials["au_rockpool"], bpy.data.materials["au_poolrim"]]); W = np.array(W); scat("au_uluru_scrub", C, dc, W[:, 0], W[:, 1], Z(W[:, 0], W[:, 1]) - .06, g, (.28, .7), 4); print("ULURU pools", np_, "scrub", len(W))
def heaps(G, C, Z, g):
    """opal field: every shaft has its cone of pale spoil, a timber collar, some a windlass"""
    n = mat("au_heap"); a, b = n.noise(n.obj(), 1.3, 6, .7), n.noise(n.obj(), 9, 4, .7); r = n.rnd(); c = n.mix(a, (.50, .37, .29), (.74, .64, .56)); c = n.mix(n.mul(r, .5), c, (.62, .40, .29)); n.out(n.bsdf(c, .95, normal=n.bump(n.add(a, n.mul(b, .4)), .10), spec=.1)); simple("au_heap_wood", (.16, .095, .055), .85); simple("au_heap_hole", (.006, .005, .004), 1.); M = [bpy.data.materials[k] for k in ("au_heap", "au_heap_wood", "au_heap_hole")]; hid = coll("au_src_heaps"); hid.use_fake_user = True
    for i in range(6):
        mb = MB(); th, rr = np.meshgrid(np.linspace(0, 2*math.pi, 41), np.linspace(0, 1, 15)); k = 1 + .20*np.sin(th*2 + i) + .10*np.sin(th*5 + 2*i); x, y = 1.9*k*rr*np.cos(th), 1.6*k*rr*np.sin(th); h = (1.25 + .4*(i % 3))*np.clip(1 - rr, 0, 1)**1.15*(1 + .22*wd.fbm(x/.7 + i*9, y/.7, 4, 7)); h[0] = h[0].mean(); mb.grid(np.stack([x, y, h - .06], -1), 0, flip=True)
        px, py = 2.6, .4; mb.lathe([(0, .10), (.52, .10)], 14, 2, (px, py, 0)); [mb.beam((px + sx*.62, py - .72, .12), (px + sx*.62, py + .72, .12), .14, .22, 1) for sx in (-1, 1)]; [mb.beam((px - .72, py + sy*.62, .15), (px + .72, py + sy*.62, .15), .14, .22, 1) for sy in (-1, 1)]
        if i % 2: [mb.beam((px + sx*.75, py, 0), (px + sx*.75, py, 1.15), .08, .08, 1) for sx in (-1, 1)]; mb.tube([(px - .95, py, 1.1), (px + .95, py, 1.1)], .07, 8, 1); mb.tube([(px + .95, py, 1.1), (px + 1.05, py, .85), (px + 1.3, py, .85)], .02, 5, 1); mb.tube([(px, py, 1.05), (px, py, .1)], .012, 4, 1)
        mb.ob(f"au_heap{i}", hid, M)
    ox, oy, R = G.OPAL; x, y = [], []
    for _ in range(4000):
        a, d = g.uniform(0, 6.283), (R + 3)*g.random()**.55; p = (ox + d*math.cos(a), oy + d*math.sin(a))
        if math.hypot(p[0]-ox-2, p[1]-oy+4) > 11 and math.hypot(p[0]-ox+6, p[1]-oy-20) > 10 and edge(np.array([p[0]]), np.array([p[1]]))[0] > 4 and G.seg_dist(np.array([p[0]]), np.array([p[1]]), G.OTRACK)[0][0] > 5 and all((p[0]-u)**2 + (p[1]-v)**2 > 27 for u, v in zip(x, y)): x.append(p[0]); y.append(p[1])
    x, y = np.array(x), np.array(y); scat("au_opal_heaps", C, hid, x, y, Z(x, y) - .03, g, (.7, 1.5), 6); print("OPAL heaps", len(x))
def rocks(G, C, Z, g, red, rk, cd):
    """slabs that fell off the rock, stony rises, float on the plain: joined clusters of split blocks"""
    n = mat("au_blocks"); p = n.obj(); r = n.rnd(); a, b = n.noise(p, .6, 6, .65), n.noise(p, 4, 5, .7); c = n.mix(a, (.26, .080, .036), (.47, .185, .090)); c = n.mix(n.mul(n.ss(b, .56, .68), .5), c, (.12, .045, .028)); n.out(n.bsdf(n.hsv(c, .5, n.remap(r, 0, 1, .75, 1), n.remap(r, 0, 1, .75, 1.15)), .92, normal=n.bump(n.add(a, b), .06), spec=.2)); hid = coll("au_src_blocks"); hid.use_fake_user = True
    import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0); bm.verts.ensure_lookup_table(); V0 = np.array([v.co[:] for v in bm.verts]); F0 = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free()
    for i in range(6):
        V, F, k = [], [], 0
        for j in range(26): s = .25 + 1.3*g.random()**3; W = np.sign(V0)*np.abs(V0)**.42; W = W*[s*g.uniform(.9, 1.7), s*g.uniform(.7, 1.1), s*g.uniform(.35, .8)]; W = W*(1 + .16*wd.fbm(V0[:, 0]*1.4 + j, V0[:, 1]*1.4 + V0[:, 2], 4, j))[:, None]; a = g.uniform(0, 6.28); t = g.normal(0, .25); R = np.array(Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(t, 3, "X")); q = g.uniform(0, 6.28); d = 3.8*g.random()**.7; V.append(W @ R.T + [d*math.cos(q), d*math.sin(q), s*.12]); F.append(F0 + k); k += len(V0)
        mesh(f"au_blocks{i}", np.concatenate(V), np.concatenate(F), hid, [bpy.data.materials["au_blocks"]])
    x, y = grid(g, 6.0, lambda x, y: (np.where((y > 200) & (y < 450) & (np.abs(x) < 180), True, False)) & (lambda h, hn: (h < .3) & (hn > 1.5))(rk(x, y), np.max([rk(x+6*math.cos(q), y+6*math.sin(q)) for q in np.linspace(0, 6.28, 9)[:-1]], 0)) & (g.random(len(x)) < .55), box=(-130, 150, 240, 420)); x2, y2 = grid(g, 13, lambda x, y: red(x, y) & (rk(x, y) < .3) & (edge(x, y) > 6) & (cd(x, y) > 11) & (wd.fbm(x/34, y/34, 3, 98) > .06) & (np.hypot(x-G.STN[0], y-G.STN[1]) > 38), box=(-290, 290, 64, 700)); X, Y = np.r_[x, x2], np.r_[y, y2]; scat("au_blockfields", C, hid, X, Y, Z(X, Y)-.08, g, (.5, 1.25), 6); print("BLOCKS", len(x), len(x2))
def land_clip():
    """geometry nodes: what lies outside the wedge is pulled onto its edge (measured with the object's own moving location), so rolling waves end where the water is cut and the number of triangles stays the same in every frame (a changing number makes the card rebuild all its ray trees)"""
    if bpy.data.node_groups.get("au_land_clip"): return bpy.data.node_groups["au_land_clip"]
    t = bpy.data.node_groups.new("au_land_clip", "GeometryNodeTree"); t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); N = t.nodes.new; L = t.links.new
    i, o, se, oi, po, ad, sp = N("NodeGroupInput"), N("NodeGroupOutput"), N("GeometryNodeSelfObject"), N("GeometryNodeObjectInfo"), N("GeometryNodeInputPosition"), N("FunctionNodeTransformPoint"), N("ShaderNodeSeparateXYZ"); oi.transform_space = "ORIGINAL"; L(se.outputs[0], oi.inputs["Object"]); L(oi.outputs["Transform"], ad.inputs["Transform"]); L(po.outputs[0], ad.inputs["Vector"]); L(ad.outputs[0], sp.inputs[0])
    def m(op, a, b=0., c=0.):
        q = N("ShaderNodeMath"); q.operation = op
        for k, v in enumerate((a, b, c)): (L(v, q.inputs[k]) if hasattr(v, "node") else setattr(q.inputs[k], "default_value", v))
        return q.outputs[0]
    h = math.radians(22.5); X, Y, Z_ = sp.outputs; ax = m("ABSOLUTE", X); side = m("SUBTRACT", m("MULTIPLY", Y, math.sin(h)), m("MULTIPLY", ax, math.cos(h))); push = m("MAXIMUM", m("SUBTRACT", .3, side), 0.)          # metres outside the cut face
    ax2 = m("MAXIMUM", m("SUBTRACT", ax, m("MULTIPLY", push, math.cos(h))), 0.); y2 = m("ADD", Y, m("MULTIPLY", push, math.sin(h))); r = m("SQRT", m("ADD", m("MULTIPLY", ax2, ax2), m("MULTIPLY", y2, y2))); k = m("MINIMUM", m("DIVIDE", 1199., m("MAXIMUM", r, 1.)), 1.); out = m("MAXIMUM", m("GREATER_THAN", push, 0.), m("LESS_THAN", k, 1.))
    c = N("ShaderNodeCombineXYZ"); L(m("MULTIPLY", m("MULTIPLY", ax2, k), m("SIGN", X)), c.inputs[0]); L(m("MULTIPLY", y2, k), c.inputs[1]); L(m("MULTIPLY", Z_, m("SUBTRACT", 1., out)), c.inputs[2])
    iv, bk, st = N("FunctionNodeInvertMatrix"), N("FunctionNodeTransformPoint"), N("GeometryNodeSetPosition"); L(oi.outputs["Transform"], iv.inputs[0]); L(iv.outputs[0], bk.inputs["Transform"]); L(c.outputs[0], bk.inputs["Vector"]); L(i.outputs[0], st.inputs["Geometry"]); L(out, st.inputs["Selection"]); L(bk.outputs[0], st.inputs["Position"]); L(st.outputs[0], o.inputs[0]); return t
def clip_land(o): md = o.modifiers.new("clip", "NODES"); md.node_group = land_clip()
def idle_clips():
    """most wakes never reach the edge: without the modifier their mesh is the same in every frame and is not read again"""
    from mathutils import Euler; keep, gone = [], []
    def curves(o): ad = o.animation_data; return [] if not ad or not ad.action else list(ad.action.layers[0].strips[0].channelbags[0].fcurves if hasattr(ad.action, "layers") else ad.action.fcurves)
    def at(o, f):
        l, r, s = list(o.location), list(o.rotation_euler), list(o.scale)
        for c in curves(o): d = dict(location=l, rotation_euler=r, scale=s).get(c.data_path); d is not None and d.__setitem__(c.array_index, c.evaluate(f))
        return np.array(Matrix.LocRotScale(Matrix.Translation(l).to_translation(), Euler(r), s))
    for o in [o for o in bpy.data.objects if o.modifiers.get("clip") and o.modifiers["clip"].node_group and o.modifiers["clip"].node_group.name == "au_land_clip"]:
        V = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", V); V = np.c_[V.reshape(-1, 3), np.ones(len(V)//3)]; hit = False
        for f in range(1, 1801, 15):
            M_ = at(o, f)
            if o.parent: M_ = at(o.parent, f) @ np.array(o.matrix_parent_inverse) @ M_
            P = V @ M_.T; hit = hit or bool((P[:, 1]*math.sin(math.radians(22.5)) - np.abs(P[:, 0])*math.cos(math.radians(22.5)) < 1.).any() or (np.hypot(P[:, 0], P[:, 1]) > 1198).any())
        if hit: keep.append(o.name)
        else: o.modifiers.remove(o.modifiers["clip"]); gone.append(o.name)
    print("CLIPS kept", len(keep), keep, "not needed", len(gone))
def surf(G, C, BC, nb):
    """breakers that roll in on the beach: crest strips that rise, curl over, break white and run out"""
    n = mat("au_breaker"); f = n.attr("foam"); t = n.attr("lift"); p = n.obj(); uu, vv, _ = n.sep(n.uv()); a, b = n.noise(p, .9, 6, .72), n.noise(p, 5, 4, .7); st = n.noise(n.comb(n.mul(uu, .55), n.mul(vv, .16), 3), 1, 6, .72); wob_ = n.v("ADD", n.comb(uu, vv, 0), n.scale(n.noise(p, .7, 4, color=True), 1.5)); la = n.ss(n.vor(wob_, .62, "DISTANCE_TO_EDGE"), .13, .02); la2 = n.ss(n.vor(wob_, 1.7, "DISTANCE_TO_EDGE"), .10, .02)
    lace = n.mul(n.m("MAXIMUM", la, n.mul(la2, .8)), n.mul(n.attr("trail"), n.ss(st, .40, .60))); m = n.m("MAXIMUM", n.ss(n.add(f, n.mul(n.sub(n.add(n.mul(a, .55), n.mul(st, .45)), .5), 1.5)), .46, .60), lace); ri = n.add(n.mul(n.noise(p, .55, 5, .62), .8), n.add(n.mul(n.noise(n.scale(p, (1, 1, .4)), 1.7, 5, .68), .35), n.mul(b, .05)))
    w = n.bsdf(n.mix(n.mul(n.ss(t, .35, 1.), n.remap(st, .35, .65, .45, 1.)), (.006, .055, .068), (.050, .270, .245)), .07, normal=n.bump(ri, .30, 1.), spec=.5); n.out(n.mixs(n.m("MAXIMUM", m, n.ss(t, .16, .55)), n.shader("BsdfTransparent"), n.mixs(m, w, n.bsdf((.84, .87, .88), .7, normal=n.bump(n.add(b, a), .16)))))          # the low skirt fades into the sea, or waves poke through it as flat patches
    k = 7; M = len(BC); u = np.linspace(0, 1, M); gw = np.random.default_rng(406)          # waves come in sets: no two crests alike, some cover only a part of the beach
    for i in range(k):
        prof = np.array([(-9, 0, 0), (-6, .18, 0), (-3.4, .75, 0), (-1.6, 1.45, .05), (-.4, 1.85, .3), (.5, 1.78, .8), (.98, 1.35, 1), (1.12, .8, 1), (1.5, .36, 1), (2.4, .22, .9), (4.4, .10, .62), (7.0, .03, .35), (9.5, 0, 0)]); tq = np.linspace(0, len(prof)-1, 41); prof = np.stack([np.interp(tq, np.arange(len(prof)), prof[:, k_]) for k_ in range(3)], 1); h = .55 + .45*np.sin(u*np.pi)**.5; h *= .8 + .5*wd.fbm(u*6 + i*3.1, 0*u, 3, 60+i); c_, w_, ti, hs, dj = gw.uniform(.15, .85), gw.uniform(.28, .85), gw.uniform(-13, 13), gw.uniform(.55, 1.2), gw.uniform(-.36, .36); h = h*hs*np.clip((w_ - np.abs(u - c_))/.16, 0, 1)**.7; br = np.clip(.5 + 1.1*wd.fbm(u*5 + i*7.7, 0*u, 3, 80+i), 0, 1); wob = 7.5*wd.fbm(u*3 + i, 0*u, 3, 90+i) + ti*(u - .5); P_ = BC[:, None] - nb[:, None]*(prof[None, :, 0] + wob[:, None])[..., None]; UA = np.repeat(np.arange(M)[:, None]*1., len(prof), 1); VA = np.repeat(prof[None, :, 0], M, 0); lf_ = np.clip(prof[None, :, 1]/1.85, 0, 1); rg = .34*wd.fbm(UA/3.1 + i*5, VA/1.9, 4, 700+i)*lf_ + .16*wd.fbm(UA/1.2, VA/.9 + i, 3, 720+i)*np.minimum(1, lf_*2); P_ = P_ - nb[:, None]*(1.5*wd.fbm(UA/4.2, VA/3.4 + i*3, 4, 740+i)*np.clip((VA+1.5)/4, 0, 1))[..., None]; tr_ = np.clip((-VA - .2)/1.5, 0, 1)*np.clip((9 + VA)/4, 0, 1)*(.35 + .75*br[:, None])*np.clip(h/.35, 0, 1)[:, None]; V = np.concatenate([P_, (np.maximum(prof[None, :, 1] + rg, 0)*h[:, None] - .02)[..., None]], -1); fo = prof[None, :, 2]*(.35 + .75*br[:, None])*np.clip(h/.35, 0, 1)[:, None]; li = np.repeat((prof[:, 1]/1.85)[None], M, 0); q = wt._grid(M, len(prof)); o = mesh(f"au_breaker{i}", V.reshape(-1, 3), q[:, ::-1], C, [bpy.data.materials["au_breaker"]], np.stack([UA, VA], -1).reshape(-1, 2), dict(foam=fo.ravel(), lift=li.ravel(), trail=tr_.ravel()))
        if o.data.polygons[4].normal.z < 0: o.data.flip_normals()
        clip_land(o); nm = nb[M//2]; T = 450; d0, d1 = 92, 3.0                                 # one run takes 15 s
        for j in range(5):
            for tt, s in ((0, 0.0), (.18, .55), (.55, 1.0), (.82, .75), (1, .08)): fr = 1 + (j-1)*T + (i + dj)*T/k + tt*T; q = d0 + (d1-d0)*tt; o.location = (nm[0]*q, nm[1]*q, 0); o.scale = (1, 1, max(s, .02)); [o.keyframe_insert(c, frame=fr + (0 if tt < 1 else -.02)) for c in ("location", "scale")]
        for fc in (o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves if hasattr(o.animation_data.action, "layers") else o.animation_data.action.fcurves):
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
