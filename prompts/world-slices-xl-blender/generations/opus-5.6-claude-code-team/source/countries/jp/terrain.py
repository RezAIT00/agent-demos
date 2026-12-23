"""Japan terrain, paddies' ground and water, terrain material."""
from common import *
import facebuild

def m_terrain():
    g = mat("jp_ground"); p = g.pos(); snow, wood, field, road, bed = (g.attr(k) for k in ("snow", "wood", "field", "road", "bed")); z = p.z; up = g.nrm().z
    n1 = g.noise(p, .035, 5, .6); n2 = g.noise(p, .31, 6, .62); n3 = g.noise(p, 2.3, 5, .6)
    G1 = g.tex("leafy_grass", p, 3.1, rot=.4); G2 = g.tex("sparse_grass", p, 4.7, rot=1.1); W = g.tex("forest_ground_04", p, 3.4, rot=.8); M = g.tex("brown_mud_02", p, 2.6); L = g.tex("dark_rock_02", p, 9., box=True); A = g.tex("aerial_rocks_02", p, 34., box=True); S = g.tex("snow_field_aerial", p, 40.)
    f = n2.ss(.42, .60); gr = g.mix(G1["col"], G2["col"], f); gr = g.mix(gr, (.58, .76, .36), 1., "MULTIPLY"); gr = g.mix(gr, (.105, .120, .040), (n1 * .7 + n3 * .3).ss(.46, .64) * .4)
    col, nor = gr, g.mix(G1["nor"], G2["nor"], f)
    wd = g.mix(W["col"], (.34, .40, .22), 1., "MULTIPLY"); wd = g.mix(wd, (.030, .042, .014), n2.ss(.40, .62) * .7); k = (wood + (n2 - .5) * .5).ss(.35, .65); col = g.mix(col, wd, k); nor = g.mix(nor, W["nor"], k)
    # Fuji above the trees: dark scoria, red-brown upper slopes, lighter lava ribs
    alp = (z + (n1 - .5) * 70 + (n2 - .5) * 18).ss(78, 118); cr = ((((p.x - 0.) ** 2. + (p.y - 1030.) ** 2.) ** .5).ln(33., 26.) * z.ln(296., 268.)).min(1.); bd = g.noise(p * (.05, .05, 1.), .55, 5, .6); sc = g.mix(A["col"], L["col"], .45); sc = g.mix(sc, g.ramp(n1 * .6 + n2 * .4, [(.36, (.17, .145, .135)), (.5, (.26, .205, .18)), (.62, (.20, .19, .19))]), 1., "MULTIPLY"); sc = g.hsv(sc, .5, 1.05, 1.9); sc = g.mix(sc, g.ramp(bd * .8 + n2 * .2, [(.34, (.055, .040, .036)), (.46, (.22, .075, .045)), (.54, (.085, .070, .066)), (.66, (.27, .13, .085))]), cr * .85)
    col = g.mix(col, sc, alp); nor = g.mix(nor, g.mix(A["nor"], L["nor"], .5), alp)
    # snow: altitude, hollows keep it, ribs and lee sides lose it, long wind streaks downslope
    sm = (snow + (n2 - .5) * .42 + (n3 - .5) * .34 + (g.noise(p * (1., 1., .4), 1.7, 5, .6) - .5) * .30).ss(.40, .64); sn = g.mix(S["col"], (.86, .88, .92), .72); dust = (snow + (n3 - .5) * .9 + (n2 - .5) * .5).ss(.10, .62) * .42 * up.ss(.35, .8); col = g.mix(col, sn, sm.max(dust))          # a dusting between the snow and the bare scoria, so no hard edge is left; nor = g.mix(nor, S["nor"], sm)
    bank = g.mix((.20, .185, .125), (.33, .30, .22), n3); mud = g.mix(g.mix(M["col"], (1.25, 1.12, .88), 1., "MULTIPLY"), bank, .55); kb = (bed + (n3 - .5) * .35).ss(.4, .6); col = g.mix(col, mud, kb); nor = g.mix(nor, M["nor"], kb)
    kr = (road + (n3 - .5) * .5 + (n2 - .5) * .3).ss(.42, .6); col = g.mix(col, g.mix(M["col"], (.95, .90, .82), 1., "MULTIPLY"), kr); nor = g.mix(nor, M["nor"], kr)
    PV = g.tex("asphalt_02", p, 3.6); sl = g.voro(p * (.42, .42, 0.), 1., "DISTANCE_TO_EDGE"); pc = g.mix(g.hsv(PV["col"], .5, .5, 1.5), (.30, .285, .26), n2.ss(.40, .60) * .55); pc = g.mix(pc, (.10, .10, .095), n1.ss(.56, .66) * .5); pc = g.mix(pc, (.09, .10, .06), sl.ss(.03, .0) * .5); kp = (field + (n3 - .5) * .25).ss(.42, .58); col = g.mix(col, pc, kp); nor = g.mix(nor, PV["nor"], kp)
    col = g.hsv(col, .5, 1., g.map(n1, .3, .7, .82, 1.16))
    rough = g.mixf(g.mixf(.92, .55, sm), .45, kb)
    h = n3 * .5 + g.noise(p, 11., 4, .6) * .16; b = g.bump(h, .10, .7, g.nmap(nor, 1.3))
    return g.out(g.bsdf(col, rough, b, Specular_IOR_Level=g.mixf(.25, .4, sm)))

def m_paddy_water(deep=False):
    """shallow flooded paddy: near mirror, IOR 1.33, silty bottom visible looking down, wind patches"""
    g = mat("jp_lakewater" if deep else "jp_paddy_water"); p = g.pos(); t = g.n("ShaderNodeValue"); t.outputs[0].default_value = 0; drive(t.outputs[0], "default_value", "frame*0.02094395"); T = S(g, t.outputs[0])
    a = g.noise(p + g.xyz(T.sin() * 3., T * .25, 0), 1.1, 3, .5); b = g.noise(p * (1., 1.6, 1.) + g.xyz(T * -.2, 0, T * .3), 4.3, 3, .5); gust = g.noise(p + g.xyz(T * .9, 0, 0), .028, 3, .5).ss(.50, .66)
    nor = g.bump(a * .7 + b * .3, .012, g.map(gust, 0, 1, .10, .75))
    gl = g.shader("BsdfAnisotropic", Color=(1, 1, 1, 1), Roughness=.012, Normal=nor); tr = g.shader("BsdfTransparent", Color=(.34, .50, .42, 1) if deep else (.80, .76, .62, 1))
    fr = g.n("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.333; g.put(fr.inputs["Normal"], nor); F = S(g, fr.outputs[0])
    if deep: sc = (.016, .046, .040)
    else:                                                            # brown mud, greener where algae and seedlings stand, tractor swirls; no two fields the same
        f1, f2, f3 = g.noise(p, .021, 2, .4), g.noise(p + (300., 0., 0.), .16, 5, .62), g.noise(p * (1., .22, 1.), 1.9, 4, .6); sc = g.mix((.185, .120, .062), (.300, .235, .135), (f1 * .6 + f2 * .4).ss(.38, .62)); sc = g.mix(sc, (.100, .150, .040), (g.noise(p + (0., 700., 0.), .024, 2, .4) * .62 + f2 * .38).ss(.47, .62) * .75); sc = g.mix(sc, (.075, .052, .030), f3.ss(.50, .66) * .45)
    silt = g.bsdf(sc, .5, nor); body = g.mixs(tr, silt, .80 if deep else .42); return g.out(g.mixs(body, gl, F))

def snow_mask(x, y, z):
    fz, rw, a = K['fz'], K['rw'], K['a']; zz = K['z']
    def blur(q, n, m):                                                    # running mean on the terrain grid
        for ax, k in ((0, n), (1, m)): p = np.pad(q, [(k + 1, k) if i == ax else (0, 0) for i in (0, 1)], mode="edge").cumsum(ax, dtype=np.float64); q = (np.take(p, range(2 * k + 1, p.shape[ax]), ax) - np.take(p, range(0, p.shape[ax] - 2 * k - 1), ax)) / (2 * k + 1)
        return q
    hol = blur(zz, 5, 9) - zz; big = blur(zz, 14, 26) - blur(zz, 3, 5)      # + = hollow (gully), - = rib
    gz = np.hypot(*np.gradient(zz)); lee = 10 * np.cos(a - 2.6)
    up_ = ss(196, 252, z)                                                 # 0 at the tree line, 1 at the crater: up there the snow lies over the ribs too, further down only the bottoms of the gullies keep it
    rib, gul = np.clip(np.minimum(hol * 26, 0), -26, 0) + np.clip(np.minimum(big * 9, 0), -34, 0), 34 * np.clip(hol * .76, 0, 1) ** 1.9 + 44 * np.clip(big * .21, 0, 1) ** 1.7
    line = z + 30 * fbm(x / 95, y / 95, 4, 91) + 19 * fbm(x / 24, y / 24, 4, 93) + 9 * fbm(x / 7., y / 7., 4, 94) + rib * (1 - .86 * up_) + gul + lee + 34 * up_      # the snow line climbs on the ribs and runs down the gullies
    full = ss(148, 226, line); thin = ss(-.02, .42, fbm(x / 13, y / 8.5, 5, 95) + np.clip(hol * .22, -.2, .34) + np.clip(big * .05, -.12, .2)) * ss(98, 142, line) * .74      # last thin patches lower down, in the hollows
    m = np.maximum(full, thin); q0 = rw / 26.; wall = ss(.42, .62, q0) * ss(1.16, .98, q0) * np.clip(.92 + 1.1 * fbm(x / 5., z / 2.2, 4, 97), 0, 1); m = m * (1 - wall)      # bare crater walls
    return blur(m, 1, 1) * (fz > 20)

def soft_mist(nm, k):
    """more puffs, each one thinner: water.fall gives every puff .26 x density, this scales that number"""
    n = 0
    for m in bpy.data.materials:
        if m.name.startswith(nm + "_mist"):
            for q in m.node_tree.nodes:
                if q.type == "MATH" and q.operation == "MULTIPLY":
                    for i in q.inputs[:2]:
                        if not i.is_linked and abs(i.default_value - .26 * .80) < 1e-4: i.default_value *= k; n += 1
    print("[jp] mist thinned", nm, n)
def build(C):
    global K
    r = axis(60, 1200, 1.75); u = axis(-1, 1, 1 / 340); cache = {}
    def grids():
        rr, uu = np.meshgrid(r, u, indexing="ij"); x, y = rr * np.sin(uu * HALF), rr * np.cos(uu * HALF); z = L.height(x, y); D = L.paddy_field(x, y)[1]; fz, rw, a = L.fuji(x, y)
        return {k: v.astype(np.float32) for k, v in dict(z=z, D=D, fz=fz, rw=rw, a=a).items()}
    K = cached("terrain175", L.__file__, grids, L.H + "/assets")
    def base(x, y):
        z, D = K['z'], K['D']; cache["D"] = D; ld = np.minimum(L.lake_d(x, y), polydist(x, y, L.OUTLET)[0] - L.OUT_W + 30 * (x < 215)); z = z - .25 * ss(1.5, 0., L.wide(x, y, "r")); return z - .7 * ss(-2.6, -.6, D) - .7 * ss(6.5, 3.5, ld) * ss(-3, 2, edge(x, y) - 7)
    def a_wood(x, y, z):
        rw = K['rw']; d = np.hypot(x - L.PAGODA[0] - 6, y - L.PAGODA[1] - 14); w = ss(390, 340, rw) * ss(130, 100, z); w = np.maximum(w, ss(80, 60, d)); w = np.maximum(w, ss(330, 290, y)); w = np.maximum(w, ss(95, 60, np.hypot((x - 168) / 1.7, (y - 772) / .8)))
        return w * (cache["D"] < -2) * ss(0., 5., L.wide(x, y, "z")) * (1 - .8 * L.wide(x, y, "t")) * (1 - .85 * L.strip(x, y))
    def a_road(x, y, z):
        d = polydist(x, y, L.LANE)[0]; t = polydist(x, y, L.TRACK)[0]; return np.maximum(ss(9, 5, d), ss(8, 5, t) * (z < 8)) + .9 * ss(1.6, .2, L.wide(x, y, "z")) * (y < 1190)
    def a_pave(x, y, z):                                                # paved ground: town blocks, school and castle yards, station square
        q = ss(-16, -8, x) * ss(198, 190, x) * ss(458, 468, y) * ss(600, 590, y) * ss(5, 9, polydist(x, y, L.TRACK)[0])
        for n, cx, cy, hx, hy, a, zp, bl in L.PADS:
            if n in ("school", "yard", "castle", "temple", "fifth", "range", "ropelow", "ropetop"): q = np.maximum(q, ss(1.2, -.4, L.rect_d(x, y, cx, cy, hx, hy, a)))
        return q
    tm = m_terrain(); mats = {"terrain": tm}
    parts = facebuild.make("jp", C, base, r, u, dict(snow=snow_mask, wood=a_wood, road=a_road, field=a_pave, bed=lambda x, y, z: np.maximum(ss(1., -1., L.lake_d(x, y)), ss(L.OUT_W + .5, L.OUT_W - 1, polydist(x, y, L.OUTLET)[0]) * (x > 215))), tm, ("rock_face_03", "dark_rock_02", .30, .13), hole=L.spring_hole, wet=.8, finds=__import__("finds").F, deep=__import__("deepmap").DEEP)
    # crisp paddy ground
    st = .5; X, Y = np.meshgrid(np.arange(-300, -30, st), np.arange(440, 760, st)); _, D = L.paddy_field(X, Y); keep = D > -3.4
    Z = np.zeros_like(X); Z[keep] = cached('paddy5', L.__file__, lambda: dict(z=L.height(X[keep], Y[keep], True)), L.H + '/assets')['z']; idx = np.full(X.shape, -1); idx[keep] = np.arange(keep.sum()); q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4); q = q[(q >= 0).all(1)]
    co = np.stack([X[keep], Y[keep], Z[keep]], 1); one = np.zeros(len(co))
    mesh("jp_paddy_ground", co, None, q, co[:, :2], dict(snow=one, wood=one, field=one, road=one, bed=ss(.3, .9, D[keep])), None, [mats["terrain"]], coll=C["MAIN"])
    # crisp lake shore and stream banks
    st = .4; X, Y = np.meshgrid(np.arange(130, 285, st), np.arange(600, 705, st)); ld = np.minimum(L.lake_d(X, Y), polydist(X, Y, L.OUTLET)[0] - L.OUT_W + 30 * (X < 215)); keep = (ld < 8.5) & (ld > -9) & (edge(X, Y) > 1.2); Z = np.zeros_like(X); x_, y_ = X[keep], Y[keep]
    zz = cached("shore4", L.__file__, lambda: dict(z=L.height(x_, y_) + .10 * fbm(x_ / 1.3, y_ / 1.3, 4, 83) + .22 * fbm(x_ / 4., y_ / 4., 3, 85)), L.H + "/assets")["z"]; idx = np.full(X.shape, -1); idx[keep] = np.arange(keep.sum()); q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4); q = q[(q >= 0).all(1)]
    co = np.stack([x_, y_, zz], 1); one = np.zeros(len(co)); mesh("jp_shore_ground", co, None, q, co[:, :2], dict(snow=one, wood=one, field=one, road=one, bed=ss(1.6, .2, ld[keep])), None, [mats["terrain"]], coll=C["MAIN"])
    V, Q = [], []
    for c in L.CELLS: Q.append(np.arange(4) + len(V) * 4); V.append(np.c_[c["q"], np.full(4, c["z"])])
    mesh("jp_paddy_water", np.vstack(V), None, np.array(Q), None, None, None, [m_paddy_water()], coll=C["MAIN"], smooth=False)
    a = np.linspace(0, 2 * np.pi, 97)[:-1]; cx, cy, rx, ry = L.LAKE; v = np.c_[cx + np.cos(a) * rx * 1.3, cy + np.sin(a) * ry * 1.3, np.full(96, L.LAKE_Z)]
    mesh("jp_lake_water", np.r_[[[cx, cy, L.LAKE_Z]], v], np.stack([np.zeros(96, int), 1 + np.arange(96), 1 + (np.arange(96) + 1) % 96], 1), None, None, None, None, [m_paddy_water(True)], coll=C["MAIN"], smooth=False)
    # stream and the fall over the exit rim
    sys.path.insert(0, ROOT + "/shared"); import water
    n = np.arange(0, 40); c_ = L.OUTLET; d = np.gradient(c_, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); nn = np.stack([-d[:, 1], d[:, 0]], 1); W = np.linspace(-1, 1, 13) * (L.OUT_W + 1.2); P = c_[:, None] + nn[:, None] * W[None, :, None]; e = edge(P[..., 0], P[..., 1]); lip = np.clip(1.2 - e, 0, 3); Z = np.full(e.shape, L.LAKE_Z + .012) - .10 * lip ** 1.6 - (np.interp(np.arange(40), [0, 7], [.05, 0.])[:, None] + .010 * np.sin(np.arange(40) * 1.3)[:, None] * (np.arange(40) < 9)[:, None]); ex = np.maximum(-.5 - e, 0); P = P - np.array([math.cos(HALF), -math.sin(HALF)]) * ex[..., None]
    foam = ss(5, 0, e) * .75 + ss(.75, 1., np.abs(np.linspace(-1, 1, 13)))[None] * .3; b = Build(); b.grid(np.concatenate([P, Z[..., None]], -1), 0, P, flip=False); b.out("jp_stream", [water.river("jp_stream_water", speed=2.2, foam=1.)], C["MAIN"], attrs=dict(foam=foam.ravel(), depth=np.full(foam.size, 1.2)))
    k = int(np.argmin(np.abs(edge(c_[:, 0], c_[:, 1])))); a = math.radians(90 + 22.5); q = (c_[k, 0] + .3, c_[k, 1] - .1, L.LAKE_Z - .25); from stagekit import stage_fall
    tg = np.array([math.cos(math.radians(112.5)), -math.sin(math.radians(112.5))])                                     # rocks on the lip split the stream into five strands that tear into mist at different depths
    for i, (o_, w_, h_, tm_, cl_, mi_, v_) in enumerate(((-1.2, 6.2, 240., 100., 3500, 96, 2.6), (3.1, 3.0, 190., 70., 1500, 48, 2.0), (-4.6, 1.3, 110., 34., 600, 14, 1.3))):
        nm = f"jp_fall{i}"; q_ = (q[0] + tg[0] * o_, q[1] + tg[1] * o_, q[2]); water.fall(nm, C["MAIN"], q_, heading=112.5, width=w_, height=h_, to_mist=tm_, v0=v_, layers=3, clumps=cl_, mist=mi_, density=.80, seed=i, spread=.34, strands=.95); soft_mist(nm, .36); stage_fall(nm, C["MAIN"], q_, 112.5, .5)
    return parts
