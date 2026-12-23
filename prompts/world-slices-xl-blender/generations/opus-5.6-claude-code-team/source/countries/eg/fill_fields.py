"""Irrigated land on both banks: main canal with sluices, field parcels that follow the river, ox wheels, sweeps, workers, oasis."""
from fillkit import *
S_ = L.RIVER; A_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S_, axis=0), axis=1))]; D_ = np.gradient(S_, axis=0); D_ /= np.linalg.norm(D_, axis=1, keepdims=True); N_ = np.stack([-D_[:, 1], D_[:, 0]], 1); W_ = np.convolve(np.pad(L.RIV_W * (1 + .14 * np.sin(A_ / 47.) + .10 * np.sin(A_ / 19. + 1)), 30, mode="edge"), np.ones(61) / 61, "valid")
def at(s, o, side=-1):
    """point at river length s, o metres from the waterline; side -1 = south bank"""
    s, o = np.broadcast_arrays(np.asarray(s, float), np.asarray(o, float)); f = lambda q: np.interp(s, A_, q); return np.stack([f(S_[:, k]) + side * f(N_[:, k]) * (f(W_) + o) for k in (0, 1)], -1)
def _saq():
    """ox wheels on the canal bank: x, y of the turning circle, direction towards the water"""
    P = resample(L.CANAL[edge(*L.CANAL.T) > .3], 1.); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); R = []
    for i, sd in ((28, -1), (66, 1), (198, -1)): n = np.array([-t[i, 1], t[i, 0]]) * sd; c = P[i] + n * (L.CANAL_W + 3.95); R.append((c[0], c[1], math.atan2(-n[1], -n[0])))
    return R
SAQ = _saq(); SQZ, SQR, SQW = 2.40, 4.1, .85 / 4.1 / 30                                                   # level, radius of the track, radians per frame
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1.]])
def spin(o, axis, k, ph=0.):
    d = o.driver_add("rotation_euler", axis).driver; d.type = "SCRIPTED"; d.expression = f"frame*{k:.7f}+{ph:.4f}"
def dcam(x, y): from flora import dcam as d; return d(np.ravel(x), np.ravel(y)).reshape(np.shape(x))
def canal(C, mt, rng):
    b = Build(); P = L.CANAL[edge(*L.CANAL.T) > .3]; P = resample(P, 2.); ribbon(b, P, L.CANAL_W + .5, np.full(len(P), 1.95), WTR, 5, 0.); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([-t[:, 1], t[:, 0]], 1)
    for sd in (-1, 1):                                                                                       # rough stone lining, broken away in places
        k = fbm(np.arange(len(P)) / 7. + sd * 40, np.zeros(len(P)), 3, 5) > -.12; e = np.flatnonzero(np.diff(np.r_[0, k.astype(int), 0]))
        for i, j in zip(e[::2], e[1::2]):
            if j - i > 3: Q = P[i:j] + n[i:j] * sd * (L.CANAL_W + .25); b.grid(np.stack([np.c_[Q + n[i:j] * sd * o, np.full(j - i, z)] for o, z in ((0, 1.2), (.25, 2.45), (.75, 2.5), (.8, 2.1))], 1), LBL, np.stack(np.broadcast_arrays(np.arange(j - i)[:, None] * 2., np.array([0, 1.2, 1.7, 2.1])[None]), -1), smooth=False, flip=sd > 0)
    m = len(P); X = []
    for i in range(14, m - 10, 38):                                                                           # foot bridges, sluices, pumps
        c, a = P[i], math.atan2(t[i, 1], t[i, 0]); M = T(*c, 0, a)
        if edge(*c[:, None])[0] < 9: continue
        if (i // 38) % 3 == 1: boxes(b, grid3([0], [-2.9, 0, 2.9], [2.3]), (.7, .55, 2.9), LBL, M); boxes(b, [(0, 0, 3.95)], (.9, 6.6, .35), CNC, M); boxes(b, [(0, y, 2.6) for y in (-1.45, 1.45)], (.12, 2.3, 1.7), MET, M); [b.cyl((0, y, 4.), (0, y, 5.2), .04, .04, 5, MET, M=M) for y in (-1.45, 1.45)]; [b.cyl((0, y, 5.2), (.05, y, 5.2), .35, .35, 12, MET, M=M) for y in (-1.45, 1.45)]
        else: y = np.linspace(-4.2, 4.2, 11); b.grid(np.stack([np.stack([0 * y + x, y, 2.75 + .55 * (1 - (y / 4.2) ** 2) + z], 1) for x, z in ((-.9, 0), (.9, 0), (.9, -.25), (-.9, -.25), (-.9, 0))], 1), SWO, M=M, smooth=False); [b.tube(np.c_[0 * y + x, y, 3.65 + .55 * (1 - (y / 4.2) ** 2)], .035, 4, SWO, M=M) for x in (-.85, .85)]; [b.cyl((x, q, 2.6), (x, q, 3.7), .04, .04, 4, SWO, M=M) for x in (-.85, .85) for q in (-4, -2, 0, 2, 4)]
        X.append((*c, a))
    b.out("eg_canal", mt, C["MAIN"]); return X
def saqia(C, mt, b, rng, i, x, y, a):
    """ox-driven water wheel: stone platform on the canal bank, turning beam with cog wheel, pot wheel in the water, trough, thatch"""
    M = T(x, y, SQZ, a); th = np.arange(26) * 2 * np.pi / 26; c, s = np.cos(th), np.sin(th); lathe(b, [(5.0, -1.9), (4.65, .5), (4.3, .55), (0, .55)], 30, LBL, M)
    boxes(b, [(0, sg * 5.1, .85) for sg in (-1, 1)], (.55, .55, 5.1), MUB, M); boxes(b, [(0, 0, 3.4)], (.26, 11., .26), SWO, M); b.cyl((2.0, 0, .42), (5.7, 0, .42), .10, .10, 7, SWO, M=M)
    q = np.linspace(0, 1, 9); [b.tube(np.c_[4.35 - .5 * q, 1.2 + 5.6 * q, 1.55 - 1.0 * q + h], r, 5, SWO, M=M) for h, r in ((0, .16),)]; Q = np.c_[4.35 - .5 * q, 1.2 + 5.6 * q, 1.68 - 1.0 * q]; b.grid(np.stack([Q + [-.2, 0, .1], Q + [-.14, 0, 0], Q + [.14, 0, 0], Q + [.2, 0, .1]], 1), WTR, M=M, flip=True); boxes(b, [(4.15, 3.2, .4), (3.95, 5.4, 0)], [(.12, .12, 1.6), (.12, .12, 1.6)], SWO, M)
    g = hz(*(M @ (-7.4, 1.2, 0, 1))[:2]); awn(b, T(*(M @ (-7.4, 1.2, 0, 1))[:2], g, a + .2), 4., 3.2, 2.7, THA, .05, 3); boxes(b, [(-5.3, 0, -.2 - .32 * k) for k in range(4)], [(.8 + .7 * k, 1.6, .34) for k in range(4)], LBL, M)
    # turning: beam, shaft, cog wheel
    t = Build(); lathe(t, [(1.7, 1.42), (1.95, 1.37), (1.95, 1.57), (1.7, 1.62), (1.7, 1.42)], 26, SWO); boxes(t, np.c_[1.85 * c, 1.85 * s, 0 * c + 1.28], (.09, .09, .34), SWO, rz=th); boxes(t, [(0, 0, 1.5)] * 2, [(3.6, .16, .14), (.16, 3.6, .14)], SWO); t.cyl((0, 0, .5), (0, 0, 3.4), .15, .13, 8, SWO); t.cyl((0, 0, 1.75), (SQR + .1, -.5, 1.55), .07, .05, 6, SWO); t.cyl((SQR - .38, -.55, 1.5), (SQR - .38, .75, 1.35), .035, .03, 5, SWO); t.cyl((SQR + .38, -.55, 1.5), (SQR + .38, .75, 1.35), .035, .03, 5, SWO); boxes(t, [(SQR, .72, 1.45)], (.9, .10, .14), SWO)
    o = t.out(f"eg_saqia_beam{i}", mt, C["MAIN"]); o.location = (x, y, SQZ); spin(o, 2, SQW, i * 1.3)
    # turning: pot wheel with its small cog on one axle
    w = Build(); A = np.array([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1.]])                      # lathe axis z -> x
    for o_ in (-.3, .3): lathe(w, [(1.38, o_ - .05), (1.55, o_ - .05), (1.55, o_ + .05), (1.38, o_ + .05), (1.38, o_ - .05)], 26, SWO, A)
    for k in range(18): u = k * 2 * np.pi / 18; lathe(w, [(.05, -.22), (.17, -.12), (.18, .08), (.11, .2), (.14, .26), (.09, .2)], 8, MUC, rotx(u) @ T(0, 0, 1.52) @ rotx(math.pi / 2))
    [w.cyl((0, -1.45 * math.cos(q), -1.45 * math.sin(q)), (0, 1.45 * math.cos(q), 1.45 * math.sin(q)), .05, .05, 5, SWO) for q in (0, .785, 1.571, 2.356)]; lathe(w, [(.78, -3.02), (.92, -3.02), (.92, -2.9), (.78, -2.9), (.78, -3.02)], 20, SWO, A); boxes(w, np.c_[0 * c[::2] - 2.96 + .0, 0 * c[::2], 0 * c[::2]], (.1, 1.7, .1), SWO); o = w.out(f"eg_saqia_wheel{i}", mt, C["MAIN"]); o.location = tuple((M @ (5.15, 0, .42, 1))[:3]); o.rotation_euler = (0, 0, a); spin(o, 0, SQW * 2.1, i)
def shaduf(b, rng, x, y, a):
    z = hz(x, y); M = T(x, y, z, a); [b.cyl((sg * .7, 0, -.4), (sg * .7, 0, 2.3), .16, .12, 7, MUB, M=M) for sg in (-1, 1)]; b.cyl((-.8, 0, 2.25), (.8, 0, 2.25), .07, .07, 6, SWO, M=M); q = rng.uniform(-.35, .3); e = lambda r: (0, r * math.cos(q), 2.35 + r * math.sin(q)); b.cyl(e(-2.1), e(4.2), .09, .045, 6, SWO, M=M); lump(b, rng, (M @ (*e(-2.2), 1))[:3], .42, MUC, .9, .15); p = e(4.2); b.cyl(p, (0, p[1], p[2] - 2.4), .012, .012, 3, SWO, M=M); lathe(b, [(.05, 0), (.24, .05), (.30, .45), (.26, .45)], 9, SWO, M, c=(0, p[1], p[2] - 2.85))
def insph(x, y): sx, sy, sa = L.SPHINX; u = (x - sx) * math.sin(sa) + (y - sy) * math.cos(sa); v = (x - sx) * math.cos(sa) - (y - sy) * math.sin(sa); return (u > -50) & (u < 74) & (np.abs(v) < 29)
def strips():
    """sources for the near fields: pieces of a crop row 0.9 m long, three of each kind -> (collection, {kind: indices})"""
    from plants import patch, source, leaf; import smallkit as K; r = np.random.default_rng(911); G = source("eg_src_strip"); nm = []; k = 0
    gr, wh, go = leaf("eg_crop_green", (.035, .062, .014), (.095, .150, .030), (.18, .27, .04), tr=.3), leaf("eg_crop_wheat", (.060, .085, .022), (.17, .20, .060), (.28, .32, .08), tr=.3), leaf("eg_crop_gold", (.20, .15, .055), (.36, .27, .11), (.42, .32, .12), tr=.3); re = leaf("eg_reed", (.050, .065, .022), (.15, .16, .055), (.24, .25, .07), tr=.3)
    strip = lambda n, w: np.c_[r.uniform(-.5, .5, n), r.normal(0, w, n)]; M = K.mats("eg"); mt = list(M.values()); m = {q: i for i, q in enumerate(M)}; IX = {}
    def done(kind, make):
        nonlocal k
        for j in range(3): make(f"eg_strip_{k:02d}_{kind}", j); IX.setdefault(kind, []).append(k); k += 1
    def built(f): return lambda n, j: (lambda b: (f(b, np.random.default_rng(k + 40)), b.out(n, mt, G)))(K.Build())
    done("clover", lambda n, j: patch(n, G, gr, r, strip(230, .17), [.30, .36, .26][j], .034, .95, 2, .03, 2, .35)); done("wheat", lambda n, j: patch(n, G, wh, r, strip(150, .11), [.70, .78, .62][j], .013, .34, 2, .02, 3, .22))
    def cabbage(b, r):
        for x in (-.24, .22): q = K.Build(); K.leaves(q, m, r, 11, .27, .115, (.55, 1.35), spread=.02); K.leaves(q, m, r, 8, .17, .085, (.1, .6), spread=.015); K.ell(q, (0, 0, .09), (.075, .075, .07), m["leaf"], (10, 7), None, .7, .2); b.merge(q, K.T(x + r.normal(0, .03), r.normal(0, .03), 0, r.random() * 6))
    done("cabbage", built(cabbage)); done("cane", lambda n, j: patch(n, G, re, r, strip(46, .18), 2.5, .045, .42, 2, .06, 4, .2)); done("stubble", lambda n, j: patch(n, G, go, r, strip(170, .10), .17, .011, .25, 1, .02, 1, .35))
    clod = lambda n_, w, h: built(lambda b, r: [K.ell(b, (r.uniform(-.5, .5), r.normal(0, w), h * r.random()), np.array([1., r.uniform(.6, 1.), r.uniform(.5, .8)]) * r.uniform(.025, .085), m["mud"], (8, 6), None, r.random(), .3) for _ in range(n_)])
    done("earth", clod(34, .17, .07)); done("clods", clod(15, .16, .03)); done("bank", lambda n, j: patch(n, G, [gr, re, wh][j], r, r.normal(0, .17, (90, 2)), [.24, .38, .30][j], .012, .75, 2, .04, 3, .4)); return G, IX
def parcels(C, mt, rng):
    """six kinds of crop in long rows, a ditch and a trodden bank round every field"""
    B = {"MAIN": Build(), "FAR": Build()}; n = 0; mid = []; KIND = [("clover", 1.0, .62, .38, CRG), ("wheat", .95, .60, .85, CRW), ("cabbage", .85, .30, .42, CRB), ("cane", 1.7, .62, 2.7, PAP), ("earth", .8, .42, .20, MUC), ("rice", .55, .13, .34, CRG), ("stubble", .7, .12, .20, STR)]
    SRC, IX = strips(); ST = {}; rn = np.random.default_rng(912)
    def near(nm, side, a, e, o0, dep, sp):
        """real plants in rows for the fields beside the flight path, weeds and clods on the banks round them"""
        def add(nm, u, o, turn=0., s=(.85, 1.15), dz=.07):
            p, q = at(u, o, side), at(u + .4, o, side); k = (dcam(p[:, 0], p[:, 1]) < 70) & (L.wide(p[:, 0], p[:, 1], "z") > .9) & (edge(p[:, 0], p[:, 1]) > 1.2) & ~insph(p[:, 0], p[:, 1]) & np.all([np.hypot(p[:, 0] - x_, p[:, 1] - y_) > 9.5 for x_, y_, _ in SAQ], 0)
            if k.any(): ST.setdefault(nm, []).append(np.c_[p, L.wide(p[:, 0], p[:, 1]) + dz, np.arctan2(q[:, 1] - p[:, 1], q[:, 0] - p[:, 0]) + turn, rn.uniform(*s, len(p))][k])
        for o in np.arange(o0 + .6, o0 + dep - .3, sp):
            u = np.arange(a + .6, e - .4, .86); u = u[rn.random(len(u)) > .035] + rn.normal(0, .05); grow = .92 + .16 * np.sin(o * .7 + a); add(nm, u, np.full(len(u), o) + rn.normal(0, .03, len(u)), s=(.84 * grow, 1.14 * grow))
        for o in (o0 - .75, o0 + dep + .35): u = np.arange(a, e, .55); add("bank", u, np.full(len(u), o) + rn.normal(0, .16, len(u)), s=(.5, 1.25), dz=.10); add("clods", u[::2], np.full(len(u[::2]), o), dz=.05)
        for u0 in (a, e): o = np.arange(o0, o0 + dep, .55); add("bank", np.full(len(o), u0) + rn.normal(0, .16, len(o)), o, math.pi / 2, (.5, 1.25), .10); add("clods", np.full(len(o), u0), o, math.pi / 2, (.9, 1.3), .05)
    for side, rows_ in ((-1, np.arange(23, 146, 13.5)), (1, (8.5, 20.))):
        for r_, o0 in enumerate(rows_):
            s = 6. + rng.uniform(0, 8); dep = 11.6 if side < 0 else 10.2
            while s < A_[-1] - 8:
                l = rng.uniform(17, 31); k = int(rng.choice(7, p=[.27, .20, .14, .09, .12, .10, .08])); nm, sp, cw, ch, cm = KIND[k]; s0, s = s, s + l + 1.5; U = np.linspace(s0, s0 + l, int(l / 1.5) + 1); g = lambda o, h: (lambda q: np.concatenate([q, (L.wide(q[..., 0], q[..., 1]) + h)[..., None]], -1))(at(U, o, side))
                c = at(s0 + l / 2, o0 + dep / 2, side); 
                if L.wide(*c, "z") < 1.5 or edge(*c[:, None])[0] < 4 or L.wide(*c, "f") > 14 or L.wide(*c) > 5.4: continue
                dc = float(dcam(c[:1], c[1:])[0]); 
                if (nm == "cane" and dc < 45) or (nm == "rice" and dc < 75): k = 0; nm, sp, cw, ch, cm = KIND[int(rn.integers(0, 3))]
                good = lambda q: (L.wide(q[..., 0], q[..., 1], "z") > .9) & (edge(q[..., 0], q[..., 1]) > 1.2) & (L.wide(q[..., 0], q[..., 1], "d") > 6.5) & ~insph(q[..., 0], q[..., 1]) & np.all([np.hypot(q[..., 0] - x_, q[..., 1] - y_) > 9.5 for x_, y_, _ in SAQ], 0)
                b = B["FAR" if dc < 75 else "MAIN"]; bm = B["MAIN"]; O = np.linspace(o0, o0 + dep, 6); G = np.stack([g(o, .09) for o in O], 1); ok = good(G).all(1); e = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0])); mid.append((*c, nm, dc)); n += 1
                for i, j in zip(e[::2], e[1::2]):
                    if j - i < 4: continue
                    if dc < 75: near(nm, side, U[i], U[j - 1], o0, dep, sp)
                    bm.grid(G[i:j] + ([0, 0, .06] if nm == "rice" else [0, 0, 0]), WTR if nm == "rice" else MUC, G[i:j, :, :2] / 3, flip=side < 0, rnd=rng.random()); u = np.c_[g(o0 - .75, .12)][i:j]; bm.tube(u, .22, 4, MUA)
                    for o in np.arange(o0 + .6, o0 + dep - .3, sp):
                        w = cw * rng.uniform(.85, 1.1, j - i); h = ch * rng.uniform(.82, 1.12, j - i); h[[0, -1]] *= .5; P = np.stack([np.concatenate([(q := at(U[i:j], o + v * w, side)), (L.wide(q[..., 0], q[..., 1]) + .08 + hh * h)[..., None]], -1) for v, hh in ((-.5, 0), (-.40, .8), (0, 1.), (.40, .8), (.5, 0))], 1); b.grid(P, cm, np.stack(np.broadcast_arrays(U[i:j, None], np.arange(5)[None] * .3), -1), flip=side < 0, rnd=rng.random())
                    if nm == "stubble": q = at(rng.uniform(U[i], U[j - 1], 9), rng.uniform(o0 + 1, o0 + dep - 1, 9), side); [lathe(bm, [(.55, 0), (.38, .7), (.30, .8), (.55, 1.35), (0, 1.3)], 8, STR, T(*p, hz(*p), 0, rng.uniform(.8, 1.2))) for p in q]
    for nm_, L_ in ST.items(): q = np.vstack(L_); ix = np.array(IX[nm_]); scatter(f"eg_strip_{nm_}", SRC, q[:, :3], np.c_[rng.normal(0, .02, (len(q), 2)), q[:, 3] + math.pi * rng.integers(0, 2, len(q))], np.c_[np.ones((len(q), 2)), np.ones(len(q))] * q[:, 4:5], ix[rng.integers(0, len(ix), len(q))], C["NEAR"], sway=.02 if nm_ != "earth" else 0.); print("[eg] field strips", nm_, len(q))
    B["MAIN"].out("eg_parcels", mt, C["MAIN"]); B["FAR"].out("eg_parcels_far", mt, C["FAR"]); print("[eg] parcels", n); return mid
def ditch(b, s, side=-1):
    o = np.linspace(20, 116, 40); P = at(np.full(40, s), o, side); ok = (L.wide(*P.T, "z") > -.5) & (edge(*P.T) > 2) & (L.wide(*P.T) < 5); 
    if ok.sum() > 6: P = P[ok]; ribbon(b, P, .55, L.wide(*P.T) + .13, WTR, 3, 0.); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); [b.tube(np.c_[P + np.stack([-t[:, 1], t[:, 0]], 1) * sg * .75, L.wide(*P.T) + .12], .22, 4, MUA) for sg in (-1, 1)]
def oasis(C, mt, rng):
    b = Build(); cx, cy, rx, ry = L.OASIS; a = np.linspace(0, 2 * np.pi, 61); r = np.zeros(61); q = np.linspace(.3, 1.7, 120)
    for i, t in enumerate(a): d = L.oasis_d(cx + rx * q * math.cos(t), cy + ry * q * math.sin(t)); r[i] = q[np.argmax(d > .35)]
    V = np.stack([np.c_[cx + rx * r * k * np.cos(a), cy + ry * r * k * np.sin(a), np.full(61, L.OASIS_Z + .03)] for k in (.02, .5, 1.)]); b.grid(V, WTR, V[..., :2], flip=True, smooth=False); F = []
    for t in np.arange(0, 6.28, .62):                                                                          # palm-leaf huts, camp fires, drying dates, a well
        d = rng.uniform(1.55, 1.95); x, y = cx + rx * d * math.cos(t), cy + ry * d * math.sin(t)
        if L.wide(x, y, "z") < 5: continue
        M = T(x, y, hz(x, y), t + math.pi / 2); boxes(b, [(0, 0, 1.1)], (4.6, 3.4, 2.3), MUA if rng.random() < .5 else THA, M); roof(b, 4.6, 3.4, 2.2, .9, .45, THA, M, None, .5, .03, .14, THA); boxes(b, [(.6, -1.74, .95)], (.9, .06, 1.9), DARK, M); awn(b, M @ T(0, -3.6), 3.6, 2.6, 2.2, int(rng.choice([THA, CRE, CAN, CBL])), .15, 3); boxes(b, [(rng.uniform(-3, 3), -5.6, .5)], (2.4, 1.1, .06), RUG, M); F.append((x, y))
    lathe(b, [(1.1, -.3), (1.1, .9), (.8, .9), (.8, -.2)], 16, LBL, T(cx - rx * 1.6, cy + 4, hz(cx - rx * 1.6, cy + 4))); b.out("eg_oasis", mt, C["MAIN"]); pp.crowd([(x + rng.normal(0, 2.5), y + rng.normal(0, 2.5), hz(x, y) + .02) for x, y in F for _ in range(3)], list(rng.uniform(0, 360, 3 * len(F))), kind="eg", seed=141, action={"stand": 2, "talk": 2, "squat": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_oasis"); return F
def build(C):
    mt = fillmats(); rng = np.random.default_rng(71); X = canal(C, mt, rng); mid = parcels(C, mt, rng); b = Build(); [ditch(b, s) for s in np.arange(40, A_[-1] - 20, 47.)]; n = 0
    for i, (x, y, a) in enumerate(SAQ): saqia(C, mt, b, rng, i, x, y, a); n += 1
    for s in np.arange(60, A_[-1] - 40, 58.): p = at(s, 5.2); e = at(s, 0.); edge(*p[:, None])[0] > 6 and dcam(p[:1], p[1:])[0] > 9 and shaduf(b, rng, *p, math.atan2(e[1] - p[1], e[0] - p[0]) - math.pi / 2)
    b.out("eg_waterworks", mt, C["MAIN"]); oasis(C, mt, rng); w = [m for m in mid if m[2] in ("clover", "cabbage", "wheat", "stubble", "earth") and m[3] > 26]; w = [w[i] for i in rng.permutation(len(w))[:15]]; w = [m for m in w if float(edge(m[0], m[1])) > 14]; pp.groups("field", [(x, y, hz(x, y) + .1) for x, y, _, _ in w], list(rng.uniform(0, 360, len(w))), kind="eg", lod=2, coll=C["MAIN"], seed=73); print("[eg] saqias", n, "field gangs", len(w))
    an = linkcol("shared/animals.blend", ["HERD_CATTLE_A", "HERD_CATTLE_B"]); cl = [m for m in mid if m[2] in ("clover", "stubble") and m[3] > 60 and float(edge(m[0], m[1])) > 22 and (m[0], m[1]) not in [(q[0], q[1]) for q in w]][::max(1, len(mid) // 24)][:5]; [inst(C, f"eg_cattle_{i}", an["HERD_CATTLE_" + "AB"[i % 2]], (m[0], m[1]), rng.random() * 6, .92) for i, m in enumerate(cl)]; bd = linkcol("shared/birds.blend", ["FLOCK_EGRETS"]); [place(C, f"eg_egrets_{i}", bd["FLOCK_EGRETS"], max(-(q_ := max(y * .4142 - 70., 0.)), min(q_, x)), y, z) for i, (x, y, z) in enumerate(((-60, 480, 2), (150, 470, 4), (-20, 640, 3), (230, 590, 3), (-150, 420, 5)))]
