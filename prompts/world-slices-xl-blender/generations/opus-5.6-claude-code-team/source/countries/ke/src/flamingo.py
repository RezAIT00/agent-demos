"""lesser flamingo, own model: walks, feeds, rests on one leg, flies. publishes FLAMINGO_GROUP_A..F (45 birds joined) and pose_flamingo_fly (8 wing beats) into assets/flamingo.blend"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; from scipy_free import cr
def tube(X, r, n, mi, out): X = np.asarray(X, float); m = MB(); m.tube(X, r, n, mi); out.append((np.concatenate(m.v), m.f, m.mi))
def bird(pose, det=1):
    """pose: neck curve and leg stance. +Y forward. returns parts"""
    o = []; s = 10 if det else 6; hb = .92                                       # body height
    by = np.array([-.30, -.22, -.10, .04, .15, .22]); bz = hb + np.array([-.02, .02, .05, .05, .02, .00]); br = np.array([.012, .055, .098, .100, .062, .032]); t = np.linspace(0, 5, 9 if det else 6); Y = np.interp(t, range(6), by); Zb = np.interp(t, range(6), bz); Rr = np.interp(t, range(6), br); a = np.linspace(0, 2*np.pi, s, endpoint=False); V = np.stack([Rr[:, None]*np.cos(a)*.86, np.repeat(Y[:, None], s, 1), Zb[:, None] + Rr[:, None]*np.sin(a)], -1); m = MB(); m.grid(V, 0, close=True, flip=True); o.append((np.concatenate(m.v), m.f, m.mi))
    necks = dict(up=[(0, .20, .93), (0, .29, .99), (0, .27, 1.12), (0, .22, 1.24), (0, .24, 1.36), (0, .30, 1.40)], feed=[(0, .20, .92), (0, .31, .90), (0, .37, .74), (0, .36, .52), (0, .38, .30), (0, .40, .14)], low=[(0, .20, .93), (0, .31, .97), (0, .33, 1.10), (0, .30, 1.20), (0, .36, 1.26), (0, .42, 1.23)], rest=[(0, .20, .94), (0, .28, .98), (0, .24, 1.08), (0, .14, 1.10), (0, .04, 1.06), (0, -.03, 1.03)])
    n = cr(necks[pose], 9 if det else 6); tube(n, np.linspace(.030, .017, len(n)), 6 if det else 4, 0, o); d = n[-1]-n[-2]; d /= np.linalg.norm(d); h = n[-1]; tube([h - d*.02, h + d*.02, h + d*.055], [.022, .030, .018], 6 if det else 4, 0, o); q = d*.6 + np.array([0, .2, -.6]); q /= np.linalg.norm(q)
    if pose == "feed": q = np.array([0, -.75, -.35])
    tube([h + d*.05, h + d*.085 + q*.02, h + d*.09 + q*.075], [.016, .015, .003], 5 if det else 4, 1, o)
    for sgn, (fy, kz) in zip((-1, 1), dict(up=((.0, .47), (.05, .47)), feed=((-.12, .46), (.14, .48)), low=((-.16, .46), (.18, .50)), rest=((.0, .47), None))[pose] if pose != "rest" else ((.0, .47), (None, None))):
        if fy is None: tube([(sgn*.035, .0, hb-.06), (sgn*.03, .10, .70), (sgn*.03, -.06, .80)], [.011, .009, .007], 4, 2, o); continue
        tube([(sgn*.035, .0, hb-.05), (sgn*.035, fy*.5 - .035, kz), (sgn*.035, fy, .0)], [.012, .010, .008], 4, 2, o); f = np.array([(sgn*.035, fy-.01, .005), (sgn*.035-.04, fy+.085, .004), (sgn*.035, fy+.10, .004), (sgn*.035+.04, fy+.085, .004)]); o.append((f, [(0, 3, 2, 1)], [2]))
    return o
def flying(ph):
    o = []; m = MB(); a = np.linspace(0, 2*np.pi, 7, endpoint=False); Y = np.array([-.30, -.15, .02, .16, .22]); R_ = np.array([.01, .07, .085, .05, .025]); m.grid(np.stack([R_[:, None]*np.cos(a), np.repeat(Y[:, None], 7, 1), R_[:, None]*np.sin(a)], -1), 0, close=True, flip=True); o.append((np.concatenate(m.v), m.f, m.mi)); tube([(0, .2, 0), (0, .45, -.03), (0, .72, .0)], [.026, .018, .016], 5, 0, o); tube([(0, .72, 0), (0, .78, -.01)], [.026, .018], 5, 0, o); tube([(0, .78, -.01), (0, .84, -.05)], [.015, .003], 4, 1, o); [tube([(s*.03, -.25, -.01), (s*.03, -.62, -.03), (s*.03, -.95, -.03)], [.010, .008, .006], 4, 2, o) for s in (-1, 1)]
    u = math.sin(ph); w = math.cos(ph)
    for s in (-1, 1):
        sp = np.array([0, .16, .34, .52, .68]); up = np.array([0, .12, .24, .40, .62])*u*.95 + np.array([0, .03, .05, .0, -.10])*(1 + .6*max(w, 0)); ch = np.array([.24, .24, .22, .17, .04]); le = np.array([.12, .15, .13, .06, -.06]); V = []
        for k, (x, z, c, l) in enumerate(zip(sp, up, ch, le)): V += [(s*(x+.05), l, z + .02), (s*(x+.05), l - c*.42, z + .025), (s*(x+.05), l - c, z)]
        f, mi = [], []
        for k in range(4):
            for j in range(2): q = (k*3+j, k*3+j+1, (k+1)*3+j+1, (k+1)*3+j); f.append(q if s > 0 else q[::-1]); mi.append(4 if j or k == 3 else 3)
        o.append((np.array(V), f, mi))
    return o
def join(name, birds, c, M):
    V, F, mi, tint, k = [], [], [], [], 0
    for parts, T, t in birds:
        for v, f, m in parts: v = np.asarray(v) @ T[0].T + T[1]; V.append(v); F += [tuple(i + k for i in p) for p in f]; mi += list(m); tint.append(np.full(len(v), t)); k += len(v)
    return mesh(name, np.concatenate(V), F, c, M, None, dict(tint=np.concatenate(tint)), mi, True)
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); g = np.random.default_rng(5); n = mat("ke_fl_body"); t = n.attr("tint"); z = n.sep(n.obj())[2]; n.out(n.bsdf(n.mix(n.ss(t, .1, .9), (.86, .66, .62), (.82, .36, .33)), .7, spec=.3)); simple("ke_fl_bill", (.10, .015, .02), .4); simple("ke_fl_leg", (.58, .20, .20), .6); simple("ke_fl_red", (.70, .11, .11), .7); simple("ke_fl_black", (.015, .012, .013), .6); M = [bpy.data.materials["ke_fl_"+k] for k in ("body", "bill", "leg", "red", "black")]; r = bpy.context.scene.collection; T = lambda x, y, a, s: (np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])*s, np.array([x, y, 0]))
    P1 = {k: bird(k, 0) for k in ("up", "feed", "low", "rest")}
    for v in "ABCDEF":
        B, pts = [], []; hd = g.uniform(0, 6.28)
        while len(pts) < 45:
            p = g.normal(0, 1, 2)*[3.6, 2.4]
            if all(np.hypot(*(p-q)) > .55 for q in pts): pts.append(p)
        for p in pts: k = g.choice(["up", "feed", "low", "rest"], p=[.22, .50, .14, .14]); B.append((P1[k], T(*p, hd + g.normal(0, .9), g.uniform(.88, 1.12)), g.random()))
        c = coll(f"FLAMINGO_GROUP_{v}", r); o = join(f"FLAMINGO_GROUP_{v}", B, c, M); print("FLAMINGO", v, tris(o.data))
    c = coll("pose_flamingo_fly", r); [join(f"flam_fly_{i:02d}", [(flying(2*np.pi*i/10), T(0, 0, 0, 1), .8)], c, M) for i in range(10)]; c = coll("pose_flamingo_stand", r); [join(f"flam_st_{i}", [(bird(k, 1), T(0, 0, 0, 1), .5)], c, M) for i, k in enumerate(("up", "feed", "low", "rest"))]; print("fly", tris(bpy.data.objects["flam_fly_00"].data), "stand", tris(bpy.data.objects["flam_st_0"].data)); ws.save("countries/ke/assets/flamingo.blend")
