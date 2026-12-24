import sys, os; sys.path[:0] = ['core', 'work/COURT']
from common import *; import numpy as np, geo; from geo import *; import mats
reset(); C = coll("COURT"); CN = coll("COURT_NEAR"); cos, sin, pi = np.cos, np.sin, np.pi
def sub(n): return coll("COURT_" + n, C)
G, W, GATE, TORO, SIDE, PROPS, LIT = [sub(n) for n in ("GROUND", "WATERS", "GATE", "TORO", "SIDE", "PROPS", "MARKERS")]
def marker(n, loc, power): o = bpy.data.objects.new("LANTERN_" + n, None); o.empty_display_size = .1; LIT.objects.link(o); o.location = loc; o["lantern"] = 1; o["power"] = power
# ================= materials
M_flag = mats.wet("flagstone", "concrete_floor_02", .75, sat=.32, tint=(.80, .84, .88), dark=.085, under=True, bump=.007, film=.75, var=.75, moss=0., bump2=.006, rmin=.16, rmax=.46)
M_bed = mats.wet("joints", "rock_ground", 1.1, sat=.4, tint=(.7, .69, .64), dark=.085, under=True, bump=.02, film=.3, moss=0.)
M_peb = mats.wet("pebbles", "concrete_floor_02", 5., tint=(.85, .85, .85), dark=.15, under=True, sat=.4, bump=.001, film=.6, var=.8)
M_stone = mats.wet("oldstone", "concrete_floor_02", 1.0, sat=.45, tint=(.82, .84, .82), dark=.34, bump=.010, film=.6, moss=.72, bump2=.012)
M_step = mats.wet("steps", "concrete_floor_02", .8, tint=(.82, .84, .86), dark=.34, bump=.008, film=.8, moss=.25, bump2=.01)
M_wood = mats.wet("timber", "rough_wood", .62, tint=(.80, .66, .54), dark=.50, box=False, bump=.010, film=.8, sat=.9, gate=True, var=.45, rmin=.25, rmax=.6)
M_wood2 = mats.wet("timber_out", "rough_wood", .62, tint=(.80, .66, .54), dark=.45, box=False, bump=.010, film=.6, sat=.9, var=.45, rmin=.25, rmax=.6)
M_plank = mats.wet("planks", "dark_wooden_planks", .5, tint=(.8, .7, .6), dark=.5, box=False, gate=True, bump=.006, film=.4)
M_tile = mats.wet("rooftile", "worn_mossy_plasterwall", .55, tint=(.50, .56, .62), dark=.42, bump=.004, film=.9, var=.6, rmin=.14, rmax=.42, moss=.35)
M_plas = mats.wet("plaster", "worn_mossy_plasterwall", .4, tint=(.9, .86, .78), dark=.5, bump=.004, film=.25)
M_bronze = mats.wet("bronze", "concrete_floor_02", 1.6, tint=(.40, .42, .30), dark=.6, bump=.003, film=.6, metal=.75, rmin=.2, rmax=.45)
M_lacq = mats.wet("blacklacquer", "concrete_floor_02", 2., tint=(.10, .09, .08), dark=.5, bump=.0012, film=.9, rmin=.12, rmax=.3)
M_paper = mats.paper("paper"); M_shoji = mats.paper("shoji", power=2.2); M_flame = mats.flame("flame")
M_ind = mats.cloth("indigo", (.016, .020, .032)); M_mad = mats.cloth("madder", (.085, .014, .010)); M_wht = mats.cloth("hemp", (.20, .185, .155))
# ================= ground
def layout(seed=5, half=22.2, cell=.30):
    r = np.random.default_rng(seed); n = int(2 * half / cell); occ = np.zeros((n, n), bool); L = np.linspace(-half, half, n + 1); jx = L + r.uniform(-.05, .05, n + 1); jy = L + r.uniform(-.05, .05, n + 1); out = []
    S = [(4, 3), (3, 2), (3, 3), (5, 3), (2, 2), (4, 2), (3, 4), (2, 3), (5, 2), (4, 4)]; pr = np.array([5, 4, 3, 3, 1.2, 3, 2, 1.5, 1.5, 1.]); pr /= pr.sum()
    for j in range(n):
        for i in range(n):
            if occ[i, j]: continue
            for a in list(r.choice(len(S), 5, p=pr)) + [-1, -2, -3]:
                w, d = S[a] if a >= 0 else {-1: (2, 1), -2: (1, 2), -3: (1, 1)}[a]
                if i + w <= n and j + d <= n and not occ[i:i + w, j:j + d].any(): break
            occ[i:i + w, j:j + d] = True; out.append((jx[i], jy[j], jx[i + w], jy[j + d]))
    return out
def slab(M, x0, y0, x1, y1, res, r, tilt=.010, top=-.030, low=.10, up=None):
    g = r.uniform(.006, .017, 4); x0 += g[0]; y0 += g[1]; x1 -= g[2]; y1 -= g[3]; w, d = x1 - x0, y1 - y0
    ed = A(0, .004, .010, .020, .036) if res < .02 else A(0, .006, .018, .036) if res < .04 else A(0, .014); ed = ed[ed < min(w, d) * .2]
    def ax(L):
        k = max(2, int(L / res)); return np.unique(np.round(np.concatenate([ed, np.linspace(.055, L - .055, k), L - ed]), 5))
    X, Y = np.meshgrid(ax(w), ax(d), indexing='ij'); s = r.random() * 90; n, m = X.shape
    e = np.minimum(np.minimum(X, w - X), np.minimum(Y, d - Y)); px, py = x0 + X, y0 + Y; p = np.stack([px, py, X * 0 + s], -1)
    # chipped, rounded corners: pull outline in
    cr = np.minimum(np.hypot(X, Y), np.minimum(np.hypot(w - X, Y), np.minimum(np.hypot(X, d - Y), np.hypot(w - X, d - Y))))
    chip = np.clip(fbm(p, 5., 3) - .12, 0, 1) * .10; pull = (chip + .018 * np.exp(-cr / .045) * (1 + 2 * r.random())) * np.exp(-e / .03)
    px = px + pull * np.sign(w / 2 - X); py = py + pull * np.sign(d / 2 - Y)
    z = -.016 * np.exp(-e / .009) - .006 * np.exp(-e / .04) - chip * np.exp(-e / .05) * .28 + fbm(p, 2.2, 3) * .0065 + fbm(p, 11., 4) * .0026
    z = z - .006 * np.exp(-((X / w - .5) ** 2 + (Y / d - .5) ** 2) * 7); t = r.normal(0, tilt, 2)
    lift = 0. if up is None else up[2] * np.clip((X / w if up[0] else 1 - X / w), 0, 1) ** 1.25 * np.clip((Y / d if up[1] else 1 - Y / d), 0, 1) ** 1.25
    z = z + top + r.normal(0, .0055) + t[0] * (X - w / 2) + t[1] * (Y - d / 2); z = np.minimum(z, -.006) if up is None and top < 0 else z + lift
    rn = r.random(); M.add(np.stack([px, py, z], -1), grid_q(n, m, flip=True), uv=np.stack([px, py], -1), rnd=rn)
    idx = np.arange(n * m).reshape(n, m); ring = np.concatenate([idx[:, 0], idx[-1, 1:], idx[-2::-1, -1], idx[0, -2:0:-1]]); tv = np.stack([px, py, z], -1).reshape(-1, 3)[ring]
    lo = tv.copy(); lo[:, 2] -= low; k = len(ring); q = np.stack([np.arange(k), np.arange(k) + k, (np.arange(k) + 1) % k + k, (np.arange(k) + 1) % k], -1); M.add(np.concatenate([tv, lo]), q, uv=np.concatenate([tv, lo])[:, :2], rnd=rn)
near, far = Mesh(), Mesh(); LAY = layout(); LENS = A((-3.0, -3.0), (-.1, -.5)); RISE = {}
# a few high corners: (x, y, height above water in m). The first ones are staged for S10 and S01 / S09
for x_, y_, h_ in ((-2.25, -2.62, .013), (-3.05, -1.75, .010), (-4.3, .9, .014), (3.4, -1.6, .012), (1.3, 3.1, .013), (-1.6, 4.6, .015), (4.4, 2.2, .012), (-3.4, 6.7, .016), (2.9, 7.4, .015), (.4, 9.8, .016), (-5.3, 10.6, .014), (2.2, -5.9, .010), (-1.9, -6.2, .009)):
    k_ = min(((np.hypot(q[i_ * 2] - x_, q[1 + j_ * 2] - y_), n_, i_, j_) for n_, q in enumerate(LAY) if (q[2] - q[0]) * (q[3] - q[1]) > .35 for i_ in (0, 1) for j_ in (0, 1))); RISE[k_[1]] = (k_[2], k_[3], h_ + .055); print("RISE", [round(v, 2) for v in (LAY[k_[1]][k_[2] * 2], LAY[k_[1]][1 + k_[3] * 2])], h_)
r = np.random.default_rng(11); anc = json.load(open(P('core', 'anchors.json'))); feet = np.array([q[k][:2] for q in anc.values() for k in ('footL', 'footR')] + [(-2.8, -2.94), (.2, -.5)])
for ib, b in enumerate(LAY):
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; R = max(abs(cx), abs(cy + 1.1))
    if (cy > 15.6 and abs(cx) < 10.6) or (cy > 14.1 and abs(cx) < 4.6): continue
    fine = np.min(np.hypot(*(LENS - np.clip(LENS, (b[0], b[1]), (b[2], b[3]))).T)) < .9; res = .014 if fine else .05 if R < 6.4 else .30 if R < 11 else .9; res = min(res, .012 if fine else .035) if ib in RISE else res; calm = np.min(np.hypot(*(feet - np.clip(feet, (b[0], b[1]), (b[2], b[3]))).T)) < .30
    slab(near if R < 6.4 else far, *b, res, r, tilt=.003 if calm else .007, top=-.043 if calm else -.034, up=RISE.get(ib))
near.obj("flags_near", M_flag, G, angle=0); far.obj("flags_far", M_flag, G, angle=0)
bd = Mesh()
for lim, nn in ((6.2, 150), (22.3, 60)):
    x = np.linspace(-lim, lim, nn); X, Y = np.meshgrid(x, x, indexing='ij'); p = np.stack([X, Y, X * 0], -1); z = -.066 + fbm(p, 6., 4) * .016 + np.clip(fbm(p + 9, 2.2, 3), 0, 1) * .03 if lim < 9 else -.098 + fbm(p, 3., 2) * .01; bd.add(np.stack([X, Y, z], -1), grid_q(nn, nn, flip=True), rnd=.5)
bd.obj("joints", M_bed, G, angle=0)
# pebbles in the joints near the fighters
pb = Mesh(); L = layout(); sph = np.stack([(np.sin(t) * cos(a), np.sin(t) * sin(a), np.cos(t)) for t in np.linspace(0, pi, 7) for a in np.linspace(0, 2 * pi, 9)]); L = [b for b in L if max(abs(b[0]), abs(b[1])) < 6]
for k in range(600):
    b = L[r.integers(len(L))]; f = r.random(); q = r.normal(0, .010); c = (b[0] + (b[2] - b[0]) * f, b[1] + q) if r.random() < .5 else (b[0] + q, b[1] + (b[3] - b[1]) * f)
    s = r.lognormal(-5.15, .45); v = sph * (s * r.uniform(.6, 1.25, 3)); v = v * (1 + .22 * fbm(sph + k, 1.6, 2))[:, None]; pb.add(v + (*c, -.045 + r.random() * .008 + s * .4), grid_q(7, 9, flip=True), rnd=r.random())
pb.obj("pebbles", M_peb, G, angle=0)
# ================= fallen leaves and cedar twigs, floating or stuck on the stones
lv = Mesh(); r6 = np.random.default_rng(44)
def leaf(c, s, kind):
    n = 41 if kind == 0 else 21; a = np.linspace(0, 2 * pi, n)[:-1]
    if kind == 0: R = .32 + .68 * np.abs(cos(a * 2.5)) ** 1.5 * (.62 + .38 * cos(a)); R = np.where(np.abs(a - pi) < .3, .16, R); R = R * (1 + .06 * sin(a * 31))
    else: R = 1 / np.sqrt((cos(a) / 1.) ** 2 + (sin(a) / .42) ** 2)
    ro, bend = r6.random() * 6.28, r6.uniform(-.25, .35); rows = []
    for k in (0.02, .35, .7, 1.): x, y = R * k * cos(a), R * k * sin(a); rows.append(np.stack([x * cos(ro) - y * sin(ro), x * sin(ro) + y * cos(ro), bend * k * k * (.5 + .5 * sin(a * 2 + ro)) * .5 + .03 * np.abs(sin(a * 5)) * k], -1) * s + c)
    V = np.array(rows); V = np.concatenate([V, V[:, :1]], 1); lv.add(V, grid_q(4, n), rnd=r6.random())
cl = r6.uniform(-9, 9, (22, 2))
for k in range(300):
    c = cl[r6.integers(22)] + r6.normal(0, 1.1, 2) if r6.random() < .7 else r6.uniform(-14, 13, 2)
    if min(np.hypot(*(feet - c).T)) < .35: continue
    leaf(A(*c, .0015 if r6.random() < .75 else -.012), r6.uniform(.018, .042), 0 if r6.random() < .6 else 1)
M_leaf, t_, o_ = mats.new("leaf"); rr_ = t_.attr("rnd"); nn_ = t_.noise(t_.n("ShaderNodeTexCoord").outputs["Object"], 90., 4.); cc_ = t_.mix(t_.ramp(rr_, .2, .8), (.075, .022, .007), (.10, .052, .012)); cc_ = t_.mix(t_.ramp(nn_, .35, .7), cc_, (.018, .010, .005)); t_.set(o_, "Surface", t_.n("ShaderNodeBsdfPrincipled", None, Base_Color=cc_, Roughness=.35, Coat_Weight=.9, Coat_Roughness=.06, Coat_IOR=1.33, Normal=t_.n("ShaderNodeBump", None, Distance=.0008, Height=nn_)))
lv.obj("leaves", M_leaf, G, angle=0)
# ================= water
grp = mats.ripple_group(); M_w = mats.water("water", grp); M_wn = mats.water("water_near", grp, disp=True)
def plane(name, lim, n, mat, col, z=0., cy=0.):
    m = Mesh(); x = np.linspace(-lim, lim, n); X, Y = np.meshgrid(x, x, indexing='ij'); Y = Y + cy; m.add(np.stack([X, Y, X * 0 + z], -1), grid_q(n, n, flip=True), uv=np.stack([X, Y], -1), rnd=.5); o = m.obj(name, mat, col, angle=0); o["water"] = 1; return o
plane("WATER", 22.3, 24, M_w, W); plane("WATER_NEAR", .05, 2, M_wn, CN, z=-3.)   # only carries the displacing near material, see near.py
# ================= tiled roofs
class Side:
    """one roof slope. c centre, ex along the eave, B half depth, a half width, L run, tmax(x)"""
    def __init__(s, c, ex, B, a, L, zE, rise, tmax, lift=0., curve=.4, hip=None):
        s.c, s.ex, s.B, s.a, s.L, s.zE, s.rise, s.tm, s.lift, s.cv, s.hip = A(*c), A(*ex), B, a, L, zE, rise, tmax, lift, curve, hip; s.ey = A(-s.ex[1], s.ex[0])
    def P(s, x, t, d=0.):
        x, t = np.broadcast_arrays(np.asarray(x, float), np.asarray(t, float)); f = (1 - s.cv) * t + s.cv * t * np.abs(t); xy = s.c + x[..., None] * s.ex + (-s.B + s.L * t)[..., None] * s.ey; z = s.zE + s.rise * f
        if s.lift: h = np.clip(1 - ((s.hip(t) if s.hip else s.a) - np.abs(x)) / 3.6, 0, 1) ** 2.1; z = z + s.lift * h * np.clip(1 - t, 0, 1.2) ** 1.4
        return np.concatenate([xy, (z + d)[..., None]], -1)
def roof(MT, MW, s, sp=.27, rows=.30, rafters=True, inner=.62, soffit=.5):
    X = np.arange(-s.a + .10, s.a - .05, sp); xx = np.append(X, X[-1] + sp) - sp / 2; Ln = np.hypot(s.L, s.rise); th = np.linspace(0, pi, 7)
    for x in X:
        tm = float(s.tm(abs(x)));
        if tm < .03: continue
        n = max(1, int(round(Ln * tm / rows))); t = np.linspace(-.012, tm, n + 1); j = rng.normal(0, .004, n)
        T = np.stack([t[:-1], np.minimum(t[1:] + .012, tm + .01)], 1); c = s.P(x + 0 * T, T); dd = unit(c[:, 1] - c[:, 0]); nm = unit(np.cross(np.append(s.ex, 0), dd)); rr = A(.080, .069)[None, :, None] * (1 + rng.normal(0, .03, (n, 1, 1)))
        ex3 = np.append(s.ex, 0); v = c[:, :, None] + ex3 * (cos(th)[None, None] * rr + j[:, None, None])[..., None] + nm[:, None, None] * (sin(th)[None, None] * rr + .012)[..., None]
        for k in range(n): MT.add(v[k], grid_q(2, 7, flip=False), uv=v[k][..., :2])
        # eave disc
        o = c[0, 0] + nm[0] * .035; a = np.linspace(0, 2 * pi, 13)[:-1]; ring = lambda R, q: o + ex3 * (cos(a) * R)[:, None] + nm[0] * (sin(a) * R)[:, None] - dd[0] * q; V = np.concatenate([ring(.088, -.05), ring(.088, .03), ring(.070, .032), ring(.062, .018), ring(.03, .018), ring(.012, .03)]); V = V.reshape(6, 12, 3); V = np.concatenate([V, V[:, :1]], 1); MT.add(V, grid_q(6, 13, flip=True))
        # pan
        xa, xb = x + .06, x + sp - .06; tm2 = min(tm, float(s.tm(abs(x + sp / 2)))) if x + sp / 2 < s.a else 0
        if tm2 > .03:
            q = np.linspace(xa, xb, 4); sag = A(.0, -.03, -.03, 0); m2 = max(1, int(round(Ln * tm2 / rows))); t = np.linspace(-.006, tm2, m2 + 1)
            for k in range(m2):
                v = np.stack([s.P(q, t[k] * np.ones(4), .030) + sag[:, None] * A(0, 0, 1), s.P(q, t[k + 1] * np.ones(4), .004) + sag[:, None] * A(0, 0, 1)]); MT.add(v, grid_q(2, 4, flip=False), uv=v[..., :2])
            f = s.P(q, -.006 * np.ones(4), .030) + sag[:, None] * A(0, 0, 1); lo = f - A(0, 0, .075) + sag[:, None] * A(0, 0, .8); MT.add(np.stack([lo, f]), grid_q(2, 4))
    # deck + soffit boards
    nx = int(s.a * 2 / .3); x = np.linspace(-1, 1, nx); t = np.linspace(-.004, 1, 14); TT, XX = np.meshgrid(t, x, indexing='ij'); w = np.minimum(s.a, (s.hip(TT) if s.hip else s.a + 0 * TT)); xw = XX * w
    for d, fl in ((-.02, True), (-.15, False)): v = s.P(xw, TT, d); MW.add(v, grid_q(14, nx, flip=fl), uv=np.stack([xw, TT * Ln], -1), rnd=.4)
    v = np.stack([s.P(xw[0], TT[0], -.02), s.P(xw[0], TT[0], -.15)]); MW.add(v, grid_q(2, nx), rnd=.3)
    if rafters:
        for x in np.arange(-s.a + .18, s.a - .1, .27):
            tm = min(float(s.tm(abs(x))), inner)
            for t0, t1, d, wd, hh in ((.03, soffit, -.20, .085, .10), (.20, inner, -.33, .10, .12)):
                if tm > t0 + .04: t = np.linspace(t0, min(t1, tm), 5); sweep(MW, s.P(x + 0 * t, t, d), rect(wd, hh, .01))
        xs = np.linspace(-1, 1, 41)
        for t0, d, wd, hh in ((.015, -.21, .10, .13), (.19, -.27, .12, .12)): lim = float(s.hip(A(t0))) if s.hip else s.a; sweep(MW, s.P(xs * lim, t0 + 0 * xs, d), rect(wd, hh))
def ridge(MT, path, w=.26, h=.34, cap=.10, uplift=None):
    p = np.asarray(path, float)
    for k in range(4): sweep(MT, p + A(0, 0, .02 + (k + .5) * h / 4), rect(w * (1.12 - .10 * (k % 2)) * (1 - .06 * k), h / 4 * .93, .012), wob=.01)
    th = np.linspace(0, 2 * pi, 11)[:-1]; n = len(p)
    for i in range(0, n - 1): sweep(MT, [p[i] + A(0, 0, h + .04), p[i + 1] + A(0, 0, h + .04)], np.stack([cos(th), sin(th)], -1) * cap * (1.08 if i % 2 else 1.))
def onigawara(MT, c, d, s=1.):
    """ridge-end tile: broad shield with curled shoulders and a horn, facing d (xy)"""
    d = unit(A(*d, 0)); r3 = A(-d[1], d[0], 0); c = A(*c); a = np.linspace(-1.15 * pi / 2 - .3, 1.15 * pi / 2 + .3, 25); R = .30 * (1 + .20 * np.abs(sin(a * 1.6)) ** 3); o = np.stack([sin(a) * R * 1.15, cos(a) * R * 1.35 + .05], -1); o[0] = (-.42, -.22); o[-1] = (.42, -.22); rows = []
    for q, k in ((-.10, 1.), (.02, 1.), (.07, .88), (.06, .70), (.13, .45), (.17, .12)): rows.append(c + s * ((o[:, :1] * k) * r3 + (o[:, 1:] * k + .02) * A(0, 0, 1) + q * d))
    V = np.array(rows); MT.add(V, grid_q(len(rows), 25, flip=False)); u = np.linspace(0, 1, 9)[:, None]
    sweep(MT, c + s * (A(0, 0, .40) + u * (A(0, 0, .42)) + d * .28 * u ** 2), np.stack([cos(np.linspace(0, 2 * pi, 9)[:-1]), sin(np.linspace(0, 2 * pi, 9)[:-1])], -1) * .075 * s, up=(d[0], d[1], 0.), scale=1 - .75 * u[:, 0])
def shibi(MT, c, sx, s=1.):
    """tall curled fish-tail ornament at the end of the main ridge"""
    u = np.linspace(0, 1, 16); path = np.stack([c[0] + sx * s * (-.05 + .30 * sin(u * 1.9) - .75 * u ** 2.2), c[1] + 0 * u, c[2] + s * 1.35 * u ** .9], -1); sweep(MT, path, rect(.34 * s, .62 * s, .10 * s), up=(sx, 0, .01), scale=np.stack([1 - .78 * u ** 1.5, 1 - .72 * u ** 1.3], -1))
    for k in range(5): q = .15 + k * .17; i = int(q * 15); sweep(MT, [path[i], path[i] + A(sx * s * (.42 - .05 * k), 0, s * (.14 + .06 * k))], rect(.10 * s, .16 * s, .02), scale=[1, .25])
def irimoya(MT, MW, c, a, b, zE, rise, cg, tg, lift, orn=1., raf=True, sp=.27, rows=.30):
    hipx = lambda t: a - (a - cg) * np.minimum(t / tg, 1.); hipy = lambda t: b - b * t * tg   # side param t 0..1 covers front t 0..tg
    tmf = lambda x: 1. if x <= cg else (a - x) / (a - cg) * tg; run_s = a - cg; cv = .4
    zt = rise * ((1 - cv) * tg + cv * tg * tg)
    for sg in (1, -1): roof(MT, MW, Side(c, (sg, 0), b, a, b, zE, rise, tmf, lift, cv, hipx), sp=sp, rows=rows, rafters=raf, inner=min(.62, 2.7 / b), soffit=min(.5, 2. / b))
    for sg in (1, -1): roof(MT, MW, Side(c, (0, sg), a, b, run_s, zE, zt, lambda y: min(1., (b - y) / (b * tg)), lift, cv * tg * .9, hipy), sp=sp, rows=rows, rafters=raf, inner=min(.62, 2.7 / run_s), soffit=.5)
    F = Side(c, (1, 0), b, a, b, zE, rise, tmf, lift, cv, hipx); K = Side(c, (-1, 0), b, a, b, zE, rise, tmf, lift, cv, hipx)
    for S in (F, K):
        for sg in (1, -1):
            t = np.linspace(-.01, tg, 14); p = S.P(sg * hipx(t), t, .02); ridge(MT, p, .22, .20, .085); d = p[0] - p[1]; onigawara(MT, p[0] + A(0, 0, .16), d[:2], .62 * orn); onigawara(MT, S.P(A(sg * hipx(A(tg * .28))[0]), A(tg * .28))[0] + A(0, 0, .30), d[:2], .62 * orn)
            t = np.linspace(tg * .95, 1, 14); p = S.P(sg * (cg - .02) + 0 * t, t, .03); ridge(MT, p, .22, .16, .085); onigawara(MT, p[0] + A(0, 0, .12), S.ey * -1, .6 * orn)   # descending ridges
            t = np.linspace(tg * .92, 1, 12); sweep(MW, S.P(sg * (cg + .10) + 0 * t, t, -.24), rect(.09, .34, .015))   # bargeboards
    zr = zE + rise; ridge(MT, np.stack([np.linspace(-cg - .15, cg + .15, 34) + c[0], np.full(34, c[1]), zr + .02 + .14 * (np.abs(np.linspace(-1, 1, 34)) ** 4)], -1), .34, .55 * orn, .12)
    for sg in (1, -1):
        shibi(MT, (c[0] + sg * (cg + .05), c[1], zr + .45 * orn), sg, .95 * orn); onigawara(MT, (c[0] + sg * (cg + .2), c[1], zr + .1), (sg, 0), 1.0 * orn)
        t = np.linspace(tg, 1, 10); y = -b + b * t; zz = zE + rise * ((1 - cv) * t + cv * t * t) - .1; yy = np.concatenate([y, -y[::-1][1:]]); zz = np.concatenate([zz, zz[::-1][1:]]); x = c[0] + sg * (cg - .55); V = np.stack([np.stack([0 * yy + x, yy + c[1], 0 * yy + zE + zt - .05], -1), np.stack([0 * yy + x, yy + c[1], zz], -1)]); MW.add(V, grid_q(2, len(yy), flip=sg > 0), uv=np.stack([np.stack([yy, 0 * yy], -1), np.stack([yy, zz], -1)])); beam(MW, (x + sg * .08, c[1], zE + zt), (x + sg * .08, c[1], zr - .2), .22, .16); beam(MW, (x + sg * .08, c[1] - 1.4, zE + zt + .5), (x + sg * .08, c[1] + 1.4, zE + zt + .5), .16, .22)
def bracket(M, steps=3, a=.17):
    """tokyo: -Y is outward"""
    def blk(x, y, z, s=.24, h=.17): sweep(M, [(x, y, z), (x, y, z + h * .4), (x, y, z + h)], rect(s, s, .012), up=(0, 1, 0), scale=[.72, 1, 1])
    def arm(p, q, z):
        p, q = A(*p, z), A(*q, z); u = np.linspace(0, 1, 9); sc = 1 - .42 * np.clip(np.abs(u - .5) * 2 - .72, 0, 1) / .28; sweep(M, p + (q - p) * u[:, None] + np.outer((1 - sc) * a * .5, A(0, 0, 1)), rect(a, a * 1.25, .012), scale=np.stack([np.ones(9), sc], -1))
    blk(0, 0, 0, .46, .30); z = .30
    for k in range(steps):
        o = -.40 * (k + 1); arm((0, .35), (0, o - .12), z); arm((-.62 + .05 * k, o + .40), (.62 - .05 * k, o + .40), z)
        for x in (-.5, 0, .5): blk(x, o + .40, z + .20)
        blk(0, o, z + .20); z += .36
    arm((-.62, -.4 * steps), (.62, -.4 * steps), z); [blk(x, -.4 * steps, z + .2) for x in (-.5, 0, .5)]
    sweep(M, [(0, .5, z + .30), (0, -.4 * steps, z + .02), (0, -.4 * steps - .55, z - .20)], rect(a * .9, a * 1.3)); return z + .37
# ================= GATE
gw, gt, gs = Mesh(), Mesh(), Mesh(); PX = [-8.6, -5.6, -2.2, 2.2, 5.6, 8.6]; PY = [17., 20., 23.]; Z0 = .78; ZC = Z0 + 4.25; GC = (0, 20.)
def column(M, x, y, z0, z1, R):
    u = np.linspace(0, 1, 15); n = 28; th = np.linspace(0, 2 * pi, n + 1)[:-1]; pr = np.stack([cos(th), sin(th)], -1) * R; pr *= (1 + .018 * vnoise(np.stack([cos(th) * 3 + x, sin(th) * 3 + y, th * 0], -1)))[:, None]; sweep(M, np.stack([x + 0 * u, y + 0 * u, z0 + (z1 - z0) * u], -1), pr, up=(0, 1, 0), scale=1 - .07 * u ** 2 - .05 * np.exp(-u * 18), wob=.012)
for y in PY:
    for x in PX:
        column(gw, x, y, Z0 + .16, ZC, .275); lathe(gs, [(.30, Z0 - .02), (.47, Z0), (.47, Z0 + .06), (.42, Z0 + .13), (.33, Z0 + .175), (.02, Z0 + .18)], (x, y, 0), 28, amp=.012)
bk = Mesh(); bh = bracket(bk); bk2 = Mesh(); bh2 = bracket(bk2, 3, .15)
def rot(a): return A((cos(a), -sin(a), 0), (sin(a), cos(a), 0), (0, 0, 1))
def storey(xs, ys, z, bm, zbase, tie):
    x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
    for h, hh, w in ((z - .42, .34, .24), (z + .02, .16, .46)) + (((z - 1.05, .26, .18),) if tie else ()):   # tie beams and capping plate
        e = .45 if hh > .2 else .5
        for y in (y0, y1): beam(gw, (x0 - e, y, h), (x1 + e, y, h), w, hh)
        for x in (x0, x1): beam(gw, (x, y0 - e, h), (x, y1 + e, h), w, hh)
    mid = lambda q: sorted(list(q) + [(a + b) / 2 for a, b in zip(q[:-1], q[1:])])
    for x in mid(xs): gw.merge(bm, None, (x, y0, zbase)); gw.merge(bm, rot(pi), (x, y1, zbase))
    for y in mid(ys): gw.merge(bm, rot(-pi / 2), (x0, y, zbase)); gw.merge(bm, rot(pi / 2), (x1, y, zbase))
    for sx, sy, a in ((x0, y0, -pi / 4), (x1, y0, pi / 4), (x1, y1, 3 * pi / 4), (x0, y1, -3 * pi / 4)): gw.merge(bm, rot(a) * A((1, 1.35, 1)), (sx, sy, zbase))
    o = 1.2; zz = zbase + (bh if bm is bk else bh2) + .06
    for y in (y0 - o, y1 + o): beam(gw, (x0 - o - .9, y, zz), (x1 + o + .9, y, zz), .16, .20)
    for x in (x0 - o, x1 + o): beam(gw, (x, y0 - o - .9, zz), (x, y1 + o + .9, zz), .16, .20)
    for y, s in ((y0, 1), (y1, -1)): gw.add([(x0, y + .05 * s, zbase), (x1, y + .05 * s, zbase), (x1, y + .05 * s, zz + .3), (x0, y + .05 * s, zz + .3)], [(0, 1, 2, 3)], uv=[(0, 0), (0, 16), (1.6, 16), (1.6, 0)])
    return zz
zz1 = storey(PX, PY, ZC, bk, ZC + .10, True)
for x in PX: beam(gw, (x, 17, ZC - .42), (x, 23, ZC - .42), .22, .32); beam(gw, (x, 17, ZC - 1.05), (x, 23, ZC - 1.05), .16, .24)
for y in (18.5, 20, 21.5): beam(gw, (-8.6, y, ZC + .55), (8.6, y, ZC + .55), .2, .26)
gp = Mesh(); gp.add([(-8.7, 16.9, ZC + .72), (8.7, 16.9, ZC + .72), (8.7, 23.1, ZC + .72), (-8.7, 23.1, ZC + .72)], [(3, 2, 1, 0)], uv=[(0, 0), (0, 17), (6, 17), (6, 0)])
# middle row walls, heavy doors folded open
for a, b in ((-8.6, -5.6), (5.6, 8.6), (-5.6, -2.2), (2.2, 5.6)):
    for k in range(int((b - a) / .30)): x = a + .15 + k * .30 + (((b - a) % .30) / 2); beam(gp, (x, 20, Z0 + .1), (x, 20, ZC - .5), .285, .07, .008, wob=.004)
    for z in (Z0 + .25, Z0 + 1.7, Z0 + 3.1): beam(gw, (a, 19.94, z), (b, 19.94, z), .10, .20)
for sx in (-1, 1):
    x = sx * 2.02
    for k in range(6): beam(gp, (x, 20.1 + .15 + k * .3, Z0 + .12), (x, 20.1 + .15 + k * .3, ZC - .65), .08, .285, .01, wob=.004)
    for z in (1.4, 2.6, 3.8): beam(gw, (x - sx * .06, 20.1, z), (x - sx * .06, 21.95, z), .06, .2)
cg1 = 7.6 + .55; roof_a, roof_b = 11.3, 5.75
s1 = lambda c_, ex, B, a, ctop, L: Side(c_, ex, B, a, L, 5.95 + .15, 1.75, lambda x: min(1., (a - x) / max(a - ctop, 1e-6)), .62, .35, lambda t: a - (a - ctop) * t)
L1 = 3.15
for ex, B, a in (((1, 0), roof_b, roof_a), ((-1, 0), roof_b, roof_a), ((0, 1), roof_a, roof_b), ((0, -1), roof_a, roof_b)):
    S = s1(GC, ex, B, a, a - L1, L1); roof(gt, gw, S, inner=.8, soffit=.5)
    if ex[0]:
        for sg in (1, -1): t = np.linspace(-.01, 1, 12); p = S.P(sg * S.hip(t), t, .02); ridge(gt, p, .24, .22, .09); d = p[0] - p[1]; onigawara(gt, p[0] + A(0, 0, .2), d[:2], .75); onigawara(gt, p[3] + A(0, 0, .32), d[:2], .7)
zB = 5.95 + .15 + 1.75
# balcony
bx, by = 8.35, 2.75
beam(gw, (-bx, GC[1], zB - .02), (bx, GC[1], zB - .02), 2 * by, .14, seg=2, wob=0)
for zz, w, h in ((zB + .22, .10, .12), (zB + .52, .08, .07), (zB + .86, .13, .10)):
    e = .35 if zz > zB + .8 else 0
    for sy in (-1, 1): beam(gw, (-bx - e, GC[1] + sy * by, zz), (bx + e, GC[1] + sy * by, zz), w, h)
    for sx in (-1, 1): beam(gw, (sx * bx, GC[1] - by - e, zz), (sx * bx, GC[1] + by + e, zz), w, h)
for x in np.linspace(-bx, bx, 14):
    for sy in (-1, 1): beam(gw, (x, GC[1] + sy * by, zB), (x, GC[1] + sy * by, zB + .88), .12, .12)
UX = [-7.2, -4.7, -1.9, 1.9, 4.7, 7.2]; UY = [18.1, 20., 21.9]; ZU = zB + 2.0
for x in UX:
    for y in UY: column(gw, x, y, zB, ZU, .19)
for y in (18.12, 21.88):
    for a, b in zip(UX[:-1], UX[1:]):
        for k in range(int((b - a) / .30)): x = a + .15 + k * .30 + (((b - a) % .30) / 2); beam(gp, (x, y, zB), (x, y, ZU - .3), .285, .06, .008, seg=2)
        for z in (zB + .3, zB + 1.1): beam(gw, (a, y - .06 * np.sign(20 - y), z), (b, y - .06 * np.sign(20 - y), z), .08, .15)
for x in (-7.2, 7.2): gp.add([(x, 18.1, zB), (x, 21.9, zB), (x, 21.9, ZU), (x, 18.1, ZU)], [(0, 1, 2, 3)], uv=[(0, 0), (0, 4), (2, 4), (2, 0)])
storey(UX, UY, ZU, bk2, ZU + .10, False)
irimoya(gt, gw, GC, 10.4, 5.0, ZU + 1.75, 4.3, 6.4, .46, .85)
# platform, steps, ramps
def block_run(M, y, z0, z1, x0, x1, d, r=np.random.default_rng(2)):
    x = x0
    while x < x1 - .1: w = min(r.uniform(.9, 1.7), x1 - x); w = x1 - x if x1 - x - w < .5 else w; dz = r.normal(0, .004); beam(M, (x + .006, y + r.normal(0, .006), (z0 + z1) / 2 + dz), (x + w - .006, y + r.normal(0, .006), (z0 + z1) / 2 + dz), d, z1 - z0, .022, seg=max(3, int(w / .12)), wob=.016); x += w
for k in range(4): block_run(gs, 14.62 + .36 * k - .7, .195 * k - .05, .195 * (k + 1), -4.6, 4.6, .46)
r9 = np.random.default_rng(31)
for sx in (-1, 1):   # stepped cheek walls: big worn blocks with a coping stone each
    for ya, yb, zt_ in ((13.42, 14.10, .34), (14.10, 14.86, .62), (14.86, 15.62, .90)):
        zb = -.1
        while zb < zt_ - .02:
            zc_ = min(zt_, zb + r9.uniform(.26, .34)); zc_ = zt_ if zt_ - zc_ < .12 else zc_; cut = r9.random() < .5; ys = [ya, ya + (yb - ya) * r9.uniform(.4, .6), yb] if cut else [ya, yb]
            for a_, b_ in zip(ys[:-1], ys[1:]): beam(gs, (sx * 4.88 + r9.normal(0, .007), a_ + .006, (zb + zc_) / 2), (sx * 4.88 + r9.normal(0, .007), b_ - .006, (zb + zc_) / 2), .50 + r9.normal(0, .008), zc_ - zb - .010, .028, seg=9, wob=.022)
            zb = zc_
for zz, z1, d in ((-.1, .30, .5), (.30, .60, .46), (.60, Z0, .62)):
    block_run(gs, 15.6, zz, z1, -10.4, -4.9, d); block_run(gs, 15.6, zz, z1, 4.9, 10.4, d)
    if z1 == Z0: block_run(gs, 15.6, zz, z1, -4.9, 4.9, d)
fl = Mesh(); r2 = np.random.default_rng(8)
for y in np.arange(15.85, 24.6, .8):
    x = -10.5 + r2.random() * .4
    while x < 10.5: w = r2.uniform(.8, 1.5); slab(fl, x, y, min(x + w, 10.6), y + .8, .22, r2, tilt=.002, top=Z0 - .004); x += w
for sx in (-1, 1): beam(gs, (sx * 10.3, 15.8, .35), (sx * 10.3, 24.6, .35), .5, .85, seg=30, wob=.03)
gw.obj("gate_timber", M_wood, GATE); gt.obj("gate_tiles", M_tile, GATE); gs.obj("gate_stone", M_step, GATE); gp.obj("gate_planks", M_plank, GATE); fl.obj("gate_floor", M_step, GATE, angle=0)
# ================= paper lanterns
sk2 = Mesh(); SW = []; BN = []
def chochin(name, loc, R, H, power, seed, ribs=16, cord=.60):
    mp, mk = Mesh(), Mesh(); k = ribs * 6 + 1; u = np.linspace(0, 1, k); r3 = np.random.default_rng(seed); prof = R * (.60 + .40 * np.clip(1 - np.abs(2 * u - 1) ** 2.6, 0, 1) ** .55); ph = (u * ribs) % 1; sc = 1 - .045 * (sin(pi * ph)) ** .8; hj = np.interp(np.arange(ribs + 1), np.arange(ribs + 1), 1 + r3.normal(0, .012, ribs + 1)); prof = prof * sc * np.interp(u * ribs, np.arange(ribs + 1), hj)
    x = lathe(mp, np.stack([prof, u * H - H / 2], -1), (0, 0, 0), 56, amp=.012 * R, ns=2.2 / R, seed=seed, h=u, rnd=r3.random())
    n = 57
    for i in range(1, ribs): v = np.stack([x[i * 6][:-1]] ); sweep(mk, np.vstack([x[i * 6], x[i * 6][1:2]]), rect(.004 * R + .002, .006 * R + .002, .0008), caps=False)
    for s in (1, -1): z = s * H / 2; lathe(mk, [(R * .50, z - s * .02), (R * .64, z - s * .03), (R * .66, z + s * .06 * R), (R * .63, z + s * .15 * R), (R * .52, z + s * .16 * R), (R * .50, z)][::s], (0, 0, 0), 40)
    sweep(mk, [(-R * .5, 0, H / 2 + .1 * R), (-R * .3, 0, H / 2 + .5 * R), (0, 0, H / 2 + .62 * R), (R * .3, 0, H / 2 + .5 * R), (R * .5, 0, H / 2 + .1 * R)], rect(.05 * R, .05 * R, .005), up=(0, 1, 0)); beam(mk, (0, 0, H / 2 + .6 * R), (0, 0, H / 2 + .6 * R + cord), .02, .02, .004)
    nn = 14; [beam(mk, (cos(a) * .06 * R, sin(a) * .06 * R, -H / 2 - .1 * R), (cos(a) * .11 * R + r3.normal(0, .01), sin(a) * .11 * R, -H / 2 - .75 * R - r3.random() * .1 * R), .02 * R + .004, .02 * R + .004, .002) for a in np.linspace(0, 2 * pi, nn)]
    a = mp.obj(name + "_paper", M_paper, GATE, angle=0); b = mk.obj(name + "_frame", M_lacq, GATE); a.visible_shadow = False; t = (r3.normal(0, .02), r3.normal(0, .02), r3.random() * 6)
    top = H / 2 + .6 * R + .1
    for o in (a, b): o.data.transform(Matrix.Translation((0, 0, -top))); o.location = (loc[0], loc[1], loc[2] + top); o.rotation_euler = t; SW.append((o, seed, .012 if R > .5 else .035))
    marker(name, (loc[0], loc[1], loc[2] - .05 * H), power); return a
def takahari(i, x, y, z, side):
    """tall pole lantern: soaked timber pole, bracket arm, paper lantern under a little plank roof"""
    m = Mesh(); column(m, x, y, -.1, z + .75, .05); a = -side
    beam(m, (x - a * .08, y, z + .58), (x + a * .52, y, z + .60), .045, .05, .006); beam(m, (x, y, z + .22), (x + a * .34, y, z + .57), .03, .035, .005); rr = np.linspace(-.30, .30, 2)
    for s_ in (1, -1): sweep(m, [(x + a * .02, y + s_ * .13, z + .70), (x + a * .62, y + s_ * .13, z + .70)], rect(.30, .02, .004), up=(0, s_ * .55, 1))
    lathe(sk2, [(.24, -.1), (.24, .18), (.17, .25), (.03, .26)], (x, y, 0), 24, poly=4, amp=.018, seed=i * 5.)
    m.obj(f"pole{i}", M_wood2, PROPS); chochin(f"pole{i}", (x + a * .34, y, z), .235 + .02 * (i % 3), .66, .30, 80 + i, 13, cord=.12)
chochin("big", (0, 17.0, 3.15), .78, 1.75, 1.5, 1, 20)
r4 = np.random.default_rng(12); i = 0
for a, b in ((-8.6, -5.6), (-5.6, -2.2), (2.2, 5.6), (5.6, 8.6)):
    for f in (.3, .7): i += 1; chochin(f"s{i}", (a + (b - a) * f + r4.normal(0, .06), 16.62 + r4.normal(0, .04), 3.42 + r4.normal(0, .05)), .24 + r4.normal(0, .012), .60, .22, 20 + i, 12)
# ================= stone lanterns
def toro(seed):
    m = Mesh(); s = seed * 11.; P_ = lambda pts, n: resample(pts, n)
    lathe(m, P_([(.46, -.12, 1), (.46, .10, 1), (.43, .13, 1), (.36, .15, 1), (.36, .24, .9), (.33, .27, .5), (.26, .33, .1), (.19, .37, 0)], 46), n=90, poly=6, amp=.016, ns=5, seed=s)
    lathe(m, P_([(.19, .36), (.158, .42), (.150, .60), (.150, .70), (.182, .725), (.188, .765), (.182, .80), (.150, .825), (.148, 1.0), (.155, 1.12), (.18, 1.16)], 60), n=72, amp=.012, ns=6, seed=s + 3)
    lathe(m, P_([(.17, 1.15, 0), (.25, 1.18, .4), (.33, 1.24, .9), (.345, 1.27, 1), (.345, 1.34, 1), (.32, 1.355, 1), (.23, 1.365, 1), (.05, 1.37, 1)], 46), n=90, poly=6, amp=.012, ns=6, seed=s + 5)
    # fire box with four openings
    nz, nt = 25, 97; z = np.linspace(1.355, 1.70, nz); th = np.linspace(0, 2 * pi, nt); q = pi / 3; ph = th % q - q / 2; hexf = cos(q / 2) / cos(ph); Rz = .235 - .012 * np.cos((z - 1.355) / .345 * 2 * pi); fc = (np.floor(th[:-1] / q + 1e-6)).astype(int) % 6; X = lambda k: np.stack([Rz[:, None] * hexf * k * cos(th), Rz[:, None] * hexf * k * sin(th), z[:, None] * np.ones(nt)], -1); O = X(1.); O = O + .008 * np.stack([fbm(O + s + 7 * k, 6, 4) for k in range(3)], -1); I = X(.74)
    zc = (z[:-1] + z[1:]) / 2; fw = np.abs(((th[:-1] + th[1:]) / 2) % q - q / 2); op = (np.abs(zc - 1.53) < .095)[:, None] & (fw < .30)[None] & np.isin(fc, (0, 1, 3, 4))[None]
    qq = grid_q(nz, nt).reshape(nz - 1, nt - 1, 4); m.add(np.concatenate([O.reshape(-1, 3), I.reshape(-1, 3)]), np.concatenate([qq[~op], qq[~op][:, ::-1] + nz * nt]), rnd=.5); nb = []; N = nz * nt
    for a, b in np.argwhere(op):
        c = qq[a, b]
        for (da, db), (u, v) in (((-1, 0), (c[0], c[1])), ((1, 0), (c[2], c[3])), ((0, 1), (c[1], c[2])), ((0, -1), (c[3], c[0]))):
            aa, bb = a + da, (b + db) % (nt - 1)
            if not (0 <= aa < nz - 1 and op[aa, bb]): nb.append((u, v, v + N, u + N))
    m.add(np.concatenate([O.reshape(-1, 3), I.reshape(-1, 3)]), nb, rnd=.5)
    # roof with curled corners
    pr = P_([(.03, 1.72, 1), (.34, 1.695, 1), (.445, 1.70, 1), (.452, 1.735, 1), (.44, 1.755, 1), (.33, 1.80, .95), (.22, 1.875, .85), (.14, 1.95, .5), (.10, 1.98, 0)], 60); k0 = m.n; X = lathe(m, pr, n=120, poly=6, amp=.014, ns=5, seed=s + 9); cn = np.abs(((np.linspace(0, 2 * pi, 121)) % q) / q - .5) * 2; rr = np.hypot(X[..., 0], X[..., 1]); up = np.clip((rr - .28) / .2, 0, 1) ** 2 * cn[None] ** 7; X[..., 2] += up * .10; X[..., :2] *= (1 + .03 * up)[..., None]; m.v[-1] = X.reshape(-1, 3)
    lathe(m, P_([(.10, 1.97), (.115, 1.99), (.125, 2.03), (.09, 2.05), (.075, 2.065), (.105, 2.11), (.112, 2.16), (.09, 2.21), (.045, 2.255), (.005, 2.285)], 40), n=60, amp=.010, ns=7, seed=s + 12)
    mb = Mesh()   # wooden grille
    for f in (0, 1, 3, 4):
        a = (f + .5) * q; n = A(cos(a), sin(a), 0); l = A(-sin(a), cos(a), 0); c = n * .176 + A(0, 0, 1.53)
        beam(mb, c - A(0, 0, .11), c + A(0, 0, .11), .010, .010, .002); [beam(mb, c - l * .08 + A(0, 0, z), c + l * .08 + A(0, 0, z), .010, .010, .002) for z in (-.045, .045)]
    fl = Mesh(); u = np.linspace(0, 1, 14); lathe(fl, np.stack([.016 * sin(pi * u ** .62) ** .9 * (1 - u * .35) + .0004, 1.45 + .085 * u], -1), n=16, h=u); ca = Mesh(); lathe(ca, [(.0, 1.365), (.05, 1.367), (.055, 1.40), (.045, 1.40), (.02, 1.395), (.018, 1.447), (.0, 1.449)], n=24)
    return m.obj(f"toro{seed}_stone", M_stone, TORO, angle=50), mb.obj(f"toro{seed}_grille", M_lacq, TORO), fl.obj(f"toro{seed}_flame", M_flame, TORO, angle=0), ca.obj(f"toro{seed}_dish", M_bronze, TORO)
base = [toro(k) for k in (1, 2, 3)]; r5 = np.random.default_rng(21); used = set()
spots = [(sx * (5.7 + r5.normal(0, .08)), y + r5.normal(0, .12)) for y in (2.6, 6.4, 10.2, -4.4, -8.6, -12.8) for sx in (-1, 1)]
for i, (x, y) in enumerate(spots):
    k = i % 3; rz = r5.integers(0, 6) * pi / 3 + pi / 6 + r5.normal(0, .05); lit = i not in (6, 9); sc = 1 + r5.normal(0, .025); tl = r5.normal(0, .014, 2)
    for o in base[k]:
        if not lit and "flame" in o.name: continue
        c = o if k not in used else o.copy()
        if c is not o: TORO.objects.link(c)
        c.location = (x, y, -.02); c.rotation_euler = (tl[0], tl[1], rz); c.scale = (sc,) * 3
    used.add(k)
    if lit: marker(f"toro{i}", (x, y, 1.52 * sc), .26 if y > 0 else .16)
# ================= perimeter wall, camera-side gate, side hall
sw, sp_, st, sk = Mesh(), Mesh(), Mesh(), Mesh()
def wall(p, q):
    p, q = A(*p), A(*q); L = np.linalg.norm(q - p); d = (q - p) / L; c = (p + q) / 2; n = max(2, int(L / .5)); u = np.linspace(0, 1, n)[:, None]; pa = np.hstack([p + (q - p) * u, 0 * u])
    sweep(sk, pa + A(0, 0, .15), rect(.72, .55, .04), wob=.05); sweep(sp_, pa + A(0, 0, 1.0), rect(.42, 1.35, .02), wob=.015)
    for z in (.62, 1.05, 1.50): [sweep(sp_, pa + A(0, 0, z) + s * .215 * A(-d[1], d[0], 0), rect(.02, .035, .004), wob=.01) for s in (1, -1)]
    for s in (1, -1): roof(st, sw, Side(c, d * s, .62, L / 2, .62, 1.70, .36, lambda x: 1., 0, .1), sp=.30 if abs(d[1]) > .5 and c[1] > -5 else .55, rows=.62, rafters=False)
    m = max(2, int(L / .42)); u = np.linspace(0, 1, m)[:, None]; ridge(st, np.hstack([p + (q - p) * u, 0 * u + 2.04]), .20, .12, .08)
for x in (-22, 22): wall((x, -22), (x, 22))
wall((-22, 22), (-11.2, 22)); wall((11.2, 22), (22, 22)); wall((-22, -22.4), (-15.5, -22.4)); wall((1.5, -22), (9.2, -22)); wall((13.2, -22), (22, -22))
for x in (9.4, 13.0): column(sw, x, -22, 0, 3.5, .17); lathe(sk, [(.2, -.1), (.30, 0), (.30, .1), (.2, .16), (.02, .16)], (x, -22, 0), 24)
beam(sw, (8.7, -22, 3.1), (13.7, -22, 3.1), .20, .28); beam(sw, (8.9, -22, 3.55), (13.5, -22, 3.55), .30, .2)
for k in range(12): beam(sp_ if 0 else gp if 0 else sw, (9.6 + k * .29 + .1, -22.05, .15), (9.6 + k * .29 + .1, -22.05, 2.9), .28, .06, .008, seg=3)
for s in ((1, 0), (-1, 0)): roof(st, sw, Side((11.2, -22), s, 1.25, 2.9, 1.25, 3.62, .85, lambda x: 1., 0, .3), rafters=True, inner=.9, soffit=.6)
ridge(st, np.stack([np.linspace(8.3, 14.1, 14), np.full(14, -22.), np.full(14, 4.47)], -1), .24, .3, .09); [onigawara(st, (11.2 + s * 2.95, -22, 4.5), (s, 0), .7) for s in (1, -1)]
HC = (-7., -20.6); hx = [-13.4, -11.1, -8.8, -6.5, -4.2, -1.9, -.6]; HX = [-13.4, -10.84, -8.28, -5.72, -3.16, -.6]; yf = -18.6; yi = -19.9; zf = .85; sh = Mesh()
for y in (yf, yi):
    for x in HX: beam(sw, (x, y, .1), (x, y, zf + 2.7), .17, .17, .02); lathe(sk, [(.16, -.1), (.2, .04), (.17, .12), (.02, .12)], (x, y, 0), 16)
for y, z, h in ((yf, zf + 2.55, .24), (yi, zf + 2.55, .2), (yi, zf + 1.95, .10), (yf, zf - .12, .2), (yi, zf + .02, .1)): beam(sw, (-13.8, y, z), (-.2, y, z), .15, h)
for k in range(5): beam(sw, (-13.7, yf - .13 - k * .26, zf), (-.3, yf - .13 - k * .26, zf), .25, .05, .006)
for a, b in zip(HX[:-1], HX[1:]):
    for j in range(2):   # shoji leaves
        x0, x1 = a + .09 + j * (b - a - .18) / 2, a + .09 + (j + 1) * (b - a - .18) / 2; sh.add([(x0, yi, zf + .5), (x1, yi, zf + .5), (x1, yi, zf + 1.9), (x0, yi, zf + 1.9)], [(3, 2, 1, 0)], h=A(.25, .25, .8, .8), rnd=.35 + .6 * r5.random()); beam(sw, ((x0 + x1) / 2, yi, zf + .05), ((x0 + x1) / 2, yi, zf + .5), x1 - x0 - .02, .03, .004, seg=2)
        for i in range(5): x = x0 + (x1 - x0) * i / 4; beam(sw, (x, yi + .02, zf + .05), (x, yi + .02, zf + 1.9), .045 if i in (0, 4) else .014, .03, .003, seg=2)
        for z in np.linspace(.5, 1.9, 7): beam(sw, (x0, yi + .02, zf + z), (x1, yi + .02, zf + z), .014, .03, .003, seg=2)
sw.add([(-13.4, -23, 0), (-.6, -23, 0), (-.6, -23, 3.6), (-13.4, -23, 3.6)], [(0, 1, 2, 3)], uv=[(0, 0), (0, 9), (3, 9), (3, 0)])
for x in (-13.4, -.6): sp_.add([(x, -23, 0), (x, yi, 0), (x, yi, 3.6), (x, -23, 3.6)], [(0, 1, 2, 3)])
irimoya(st, sw, HC, 8.0, 3.5, zf + 2.72, 2.7, 5.2, .5, .45, .75, raf=False, sp=.46, rows=.6)
for x in (-9.56, -4.44): beam(sk, (x, -17.7, .12), (x + 1.4, -17.7, .12), .6, .4, .05, seg=8, wob=.03)
sw.obj("side_timber", M_wood2, SIDE); st.obj("side_tiles", M_tile, SIDE); sk.obj("side_stone", M_stone, SIDE); sp_.obj("side_plaster", M_plas, SIDE); o = sh.obj("side_shoji", M_shoji, SIDE); o.visible_shadow = False
for i, x in enumerate((-12.1, -7., -1.9)): chochin(f"hall{i}", (x, yf + .1, zf + 1.95), .19, .46, .16, 60 + i, 10)
marker("hall_in", (-7., -20.8, 1.9), .5)
# ================= bell pavilion on the right (S09 opening angle)
bw, bt, bs, bb = Mesh(), Mesh(), Mesh(), Mesh(); BC = (16.2, 4.2); zb_ = .62
for zz, hw in ((.12, 2.35), (.42, 2.15)):
    for sx in (-1, 1): block_run(bs, BC[1] + sx * hw, zz - .2, zz + .2, BC[0] - hw - .2, BC[0] + hw + .2, .5); 
    for sx in (-1, 1): [beam(bs, (BC[0] + sx * hw, BC[1] - hw + k_ * (2 * hw / 3) + .02, zz), (BC[0] + sx * hw, BC[1] - hw + (k_ + 1) * (2 * hw / 3) - .02, zz), .5, .4, .02, wob=.015) for k_ in range(3)]
beam(bs, (BC[0] - 2.1, BC[1], .38), (BC[0] + 2.1, BC[1], .38), 4.2, .44, seg=2, wob=0)
for sx in (-1, 1):
    for sy in (-1, 1):
        u_ = np.linspace(0, 1, 8); th_ = np.linspace(0, 2 * pi, 19)[:-1]; pa_ = np.stack([BC[0] + sx * (1.62 - .22 * u_), BC[1] + sy * (1.62 - .22 * u_), zb_ + 3.1 * u_], -1); sweep(bw, pa_, np.stack([cos(th_), sin(th_)], -1) * .15, up=(0, 1, 0), wob=.01); lathe(bs, [(.2, zb_ - .02), (.28, zb_), (.27, zb_ + .09), (.16, zb_ + .12)], (BC[0] + sx * 1.62, BC[1] + sy * 1.62, 0), 18)
    for z_, h_ in ((zb_ + .9, .2), (zb_ + 2.55, .24), (zb_ + 3.05, .26)): q_ = 1.62 - .22 * (z_ - zb_) / 3.1; beam(bw, (BC[0] - q_ - .35, BC[1] + sx * q_, z_), (BC[0] + q_ + .35, BC[1] + sx * q_, z_), .13, h_); beam(bw, (BC[0] + sx * q_, BC[1] - q_ - .35, z_), (BC[0] + sx * q_, BC[1] + q_ + .35, z_), .13, h_)
beam(bw, (BC[0] - 1.6, BC[1], zb_ + 3.15), (BC[0] + 1.6, BC[1], zb_ + 3.15), .26, .30)
irimoya(bt, bw, BC, 3.0, 2.7, zb_ + 3.25, 2.1, 1.5, .5, .40, .62)
lathe(bb, resample([(.0, 1.42), (.44, 1.40), (.47, 1.38), (.475, 1.46), (.445, 1.52), (.435, 1.80), (.445, 1.84), (.43, 1.90), (.415, 2.25), (.42, 2.29), (.40, 2.34), (.36, 2.52), (.25, 2.63), (.08, 2.67), (.0, 2.67)], 60), (BC[0], BC[1], zb_), 56, amp=.003); sweep(bb, [(BC[0] - .13, BC[1], zb_ + 2.62), (BC[0] - .10, BC[1], zb_ + 2.80), (BC[0], BC[1], zb_ + 2.88), (BC[0] + .10, BC[1], zb_ + 2.80), (BC[0] + .13, BC[1], zb_ + 2.62)], rect(.07, .07, .02), up=(0, 1, 0))
beam(bw, (BC[0] - 1.75, BC[1] - .1, zb_ + 1.86), (BC[0] - .60, BC[1], zb_ + 1.84), .15, .15, .05)
for x_ in (-1.4, -.85): beam(bw, (BC[0] + x_, BC[1] - .05, zb_ + 1.92), (BC[0] + x_, BC[1] - .05, zb_ + 3.0), .015, .015, .003, seg=2)
bw.obj("bell_timber", M_wood2, SIDE); bt.obj("bell_tiles", M_tile, SIDE); bs.obj("bell_stone", M_stone, SIDE); bb.obj("bell", M_bronze, SIDE)
for i_, (x_, y_) in enumerate(((-1.35, -1.2), (-1.35, 1.2))): chochin(f"bell{i_}", (BC[0] + x_, BC[1] + y_, zb_ + 2.0), .19, .46, .24, 120 + i_, 10, cord=.25)
# ================= banners, burner
def banner(i, x, y, mat, H=5.2, w=.62, L=3.7):
    m, c = Mesh(), Mesh(); r = np.random.default_rng(90 + i); column(m, x, y, -.1, H, .042); beam(m, (x - .04, y, H - .25), (x + w + .10, y, H - .22), .032, .032, .006); lathe(m, [(.05, H), (.07, H + .04), (.03, H + .12), (.0, H + .14)], (x, y, 0), 14); lathe(sk2, [(.30, -.1), (.30, .16), (.22, .24), (.05, .25)], (x, y, 0), 24, poly=4, amp=.02, seed=i * 3.)
    u, v = np.meshgrid(np.linspace(0, 1, 44), np.linspace(0, 1, 120), indexing='ij'); g = v ** .8; q = u * w * (1 - .30 * g * (1 + .3 * sin(i * 2.))); f = .055 * g * sin(u * (9 + 2 * r.random()) + 1.4 * sin(v * 2.2 + i) + i) + .022 * g * sin(u * 23 + v * 3 + i * 2) + .02 * fbm(np.stack([u * 3, v * 5, 0 * u + i], -1), 1.5, 3)
    X = x + .05 + q + .02 * g * sin(v * 5 + i); Z = H - .26 - v * L - .06 * g * u * (1 - u) * 4 + .02 * fbm(np.stack([u * 9, v * 0, 0 * u + i], -1), 1., 3) * (v > .98); c.add(np.stack([X, y + f, Z], -1), grid_q(44, 120), uv=np.stack([u * w, v * L], -1)); m.obj(f"banner{i}_pole", M_wood2, PROPS); oc = c.obj(f"banner{i}_cloth", mat, PROPS, angle=0); base_ = np.stack([X, y + f, Z], -1).reshape(-1, 3); oc.shape_key_add(name="Basis"); gg = (g * (.25 + .75 * u)).ravel()
    for q_, (ky, kx) in enumerate(((.075, .012), (.050, -.02))): sk_ = oc.shape_key_add(name=f"sway{q_}"); d_ = base_.copy(); d_[:, 1] += gg * ky * (1 - q_ * 1.6 * (v.ravel() < .55)); d_[:, 0] += gg * kx; sk_.data.foreach_set("co", d_.astype(np.float32).ravel()); sk_.slider_min = -1.; BN.append((sk_, i, q_))
for i, (x, y, mt) in enumerate([(-7.6, 4.6, M_ind), (7.0, 4.9, M_mad), (-7.7, 8.6, M_mad), (7.1, 8.8, M_wht), (-7.4, 12.6, M_wht), (7.0, 12.4, M_ind), (-8.2, -6.6, M_mad), (7.6, -6.8, M_ind), (-3.2, -16.6, M_wht)]): banner(i, x, y, mt)
for i, (x, y, z) in enumerate([(-9.3, 5.6, 3.35), (-8.9, 9.9, 3.5), (-11.6, 2.6, 3.2), (9.2, 3.0, 3.25), (8.9, 6.9, 3.4), (11.4, 5.0, 3.1), (9.0, 10.8, 3.5), (10.4, -1.3, 3.3), (11.8, .4, 3.0)]): takahari(i, x, y, z, np.sign(x))
sk2.obj("banner_bases", M_stone, PROPS)
kb, ks = Mesh(), Mesh(); bx_, by_ = -9.6, 7.6
lathe(ks, resample([(1.05, -.1, 1), (1.05, .20, 1), (.98, .24, 1), (.80, .26, 1), (.80, .46, 1), (.74, .50, 1), (.02, .50, 1)], 40), (bx_, by_, 0), 96, poly=8, amp=.02, seed=4)
lathe(kb, resample([(.25, .80), (.48, .84), (.62, .95), (.68, 1.10), (.66, 1.26), (.60, 1.36), (.60, 1.40), (.66, 1.43), (.67, 1.40), (.70, 1.40), (.70, 1.47), (.64, 1.50), (.56, 1.47), (.54, 1.30), (.3, 1.22), (.0, 1.21)], 70), (bx_, by_, 0), 72, amp=.004)
for a in (0.3, 2.4, 4.5): sweep(kb, [(bx_ + cos(a) * R, by_ + sin(a) * R, z) for R, z in ((.46, .92), (.62, .84), (.62, .70), (.54, .58), (.60, .49))], np.stack([cos(np.linspace(0, 2 * pi, 13)[:-1]), sin(np.linspace(0, 2 * pi, 13)[:-1])], -1) * .10, up=(-sin(a), cos(a), .01), scale=[1.3, 1.2, .85, .7, 1.1])
for a in (0., pi): sweep(kb, [(bx_ + cos(a) * R, by_, z) for R, z in ((.66, 1.2), (.86, 1.24), (.92, 1.42), (.86, 1.62), (.80, 1.72))], rect(.16, .07, .02), up=(0, 1, 0), scale=[1, 1, 1, 1.1, 1.3])
kb.obj("burner", M_bronze, PROPS); ks.obj("burner_base", M_stone, PROPS)
# ================= water strings off the eaves
import drips; drips.build(PROPS, GC, mats)
def sway(o, i, amp):
    for ax in (0, 1):
        d = o.driver_add("rotation_euler", ax).driver; d.type = 'SCRIPTED'; v = d.variables.new(); v.name = "t"; v.targets[0].id = bpy.data.objects["COURT_DRIPS"]; v.targets[0].data_path = '["sec"]'
        d.expression = f"{o.rotation_euler[ax]:.4f}+{amp:.4f}*sin(t*{2.1 + .13 * (i % 7) + .4 * ax:.3f}+{i * 1.7 + ax:.2f})"
bpy.data.objects["COURT_DRIPS"]["sec"] = 0.
for o_, i_, a_ in SW: sway(o_, i_, a_)
for k_, i_, q_ in BN:
    d = k_.driver_add("value").driver; d.type = 'SCRIPTED'; v_ = d.variables.new(); v_.name = "t"; v_.targets[0].id = bpy.data.objects["COURT_DRIPS"]; v_.targets[0].data_path = '["sec"]'; d.expression = f"0.8*sin(t*{(1.5 + .11 * (i_ % 5)) * (1 + .83 * q_):.3f}+{i_ * 2.1 + q_:.2f})"
rl = bpy.data.lights.new("COURT_ROOFLIGHT", 'AREA'); rl.shape = 'RECTANGLE'; rl.size = 20; rl.size_y = 5; rl.energy = 2600; rl.color = (.62, .78, 1.); ro_ = bpy.data.objects.new("COURT_ROOFLIGHT", rl); GATE.objects.link(ro_); ro_.location = (-5, 23.5, 27); ro_.rotation_euler = (Vector((0, 18, 12)) - ro_.location).to_track_quat('-Z', 'Y').to_euler(); ro_.visible_camera = ro_.visible_glossy = True; ro_.visible_camera = False
lk = bpy.data.collections.new("COURT_ROOFLIT"); [lk.objects.link(bpy.data.objects[n_]) for n_ in ("COURT_gate_tiles", "COURT_gate_timber")]; ro_.light_linking.receiver_collection = lk
CN.hide_render = True; CN.hide_viewport = True
bpy.ops.file.make_paths_relative() if False else None
tr = sorted(((sum(len(p.vertices) - 2 for p in o.data.polygons) if len(o.data.polygons) < 3000 else len(o.data.loops) - 2 * len(o.data.polygons), o.name) for o in {o.data: o for o in C.all_objects if o.type == 'MESH'}.values()), reverse=True); print("TRIS total", sum(t for t, _ in tr), tr[:14])
for c_ in (GATE, SIDE, TORO, PROPS, W):
    for o_ in c_.objects: o_["nolod"] = 1
publish("COURT"); print("faces", sum(len(o.data.polygons) for o in C.all_objects if o.type == 'MESH'))
