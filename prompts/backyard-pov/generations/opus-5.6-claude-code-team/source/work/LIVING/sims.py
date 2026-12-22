"""All soft shapes, simulated outside Blender: python work/LIVING/sims.py NAME...   writes sim/NAME.pkl (faces, uv, mats, seams, states)."""
import sys, os, pickle, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import *
from xcloth import *
A, S, B = plan.ARM, plan.SEAT, plan.BACK; T0 = time.time()
def smooth(V, F, n=1, k=.35, keep=None):
    F = np.asarray(F); e = uniq(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])); deg = np.bincount(e.ravel(), minlength=len(V))[:, None]
    for _ in range(n): a = np.zeros_like(V); np.add.at(a, e[:, 0], V[e[:, 1]]); np.add.at(a, e[:, 1], V[e[:, 0]]); q = V + (a / deg - V) * k; V = q if keep is None else np.where(keep[:, None], V, q)
    return V
def put(name, m, seams, states, view=None, **kw):
    pickle.dump(dict(f=m.f, uv=m.uv, m=m.m, seams=seams, states=states, **kw), open(os.path.join(SIM, name + ".pkl"), "wb")); print(f"[{time.time() - T0:5.1f}s] {name}: {len(next(iter(states.values())))} verts", flush=True)
    if view: preview([(v, m.f) for v in list(states.values())[-1:]], os.path.join(HERE, "thumbs", "s_" + name + ".jpg"), *view, 40, (700, 520), sub=1)
def fix(m, V=None): V = np.concatenate(m.v) if V is None else V; F = np.array(m.f); G = orient(V, F); flip = G is not F and not np.array_equal(G, F); m.f = [list(map(int, f)) for f in G]; m.uv = [u[::-1] for u in m.uv] if flip else m.uv; return V, np.array(m.f)
def seat_np(L, F, load=1.):
    u = S["crown_unloaded"] - .020 * (np.abs(L) / .268) ** 4 - .022 * ss(.20, .345, F); d = .060 * np.exp(-((F + .10) / .15) ** 2 - (L / .19) ** 2) + .030 * np.exp(-((F - .15) / .16) ** 2) * np.exp(-((np.abs(L) - .09) / .085) ** 2); return u - load * d

def arm_mesh(A, side, res, z0=.128, back=-.47):
    m = M(); mid = (A["inner"] + A["outer"]) / 2; hw = (A["outer"] - A["inner"]) / 2; r = A["edge_r"]; ns = int(round((A["z_front"] - z0) / res)); nt = int(round(2 * hw / res)) + 2
    def prof(zt):
        zs = np.linspace(z0, zt - r - A["crown"], ns - 4); a = np.linspace(0, math.pi / 4, 6)[1:]; L = np.concatenate([np.stack([np.full(len(zs), -hw) + .004 * (1 - ss(z0, zt - .12, zs)), zs], 1), np.stack([-hw + r - r * np.cos(a), zt - r - A["crown"] + r * np.sin(a)], 1)])
        a = np.linspace(math.pi / 4, math.pi / 2, 5)[1:]; e = np.stack([-hw + r - r * np.cos(a), zt - r - A["crown"] + r * np.sin(a)], 1); x = np.linspace(-hw + r, hw - r, max(2, nt - 8 + 1))[1:-1]
        top = np.concatenate([L[-1:], e, np.stack([x, np.full(len(x), zt - A["crown"])], 1), (e * [-1, 1])[::-1], L[-1:] * [-1, 1]]); top[:, 1] += A["crown"] * np.clip(1 - (top[:, 0] / hw) ** 2, 0, 1) * ss(0, .02, hw - np.abs(top[:, 0])); return L, top
    ys = np.linspace(back, A["front"], int(round((A["front"] - back) / res)) + 1); rows = []
    for y in ys: zt = A["z_back"] + (A["z_front"] - A["z_back"]) * np.clip((y - A["back"]) / (A["front"] - A["back"]), 0, 1); L, T = prof(zt); p = np.concatenate([L, T[1:-1], (L * [-1, 1])[::-1]]); rows.append(m.add(np.stack([side * (mid - p[:, 0]), np.full(len(p), y), p[:, 1]], 1)))
    I = np.array(rows); V = np.concatenate(m.v); p = V[I[-1]]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); m.grid(I, np.stack(np.broadcast_arrays(s[None], ys[:, None]), -1) + side * 2.7, 0)
    nL, nT = len(L), len(T); seam = I[-1]; l, t, rr = V[seam[:nL]], V[seam[nL - 1:nL + nT - 1]], V[seam[nL + nT - 2:]][::-1]; G = coons(l, rr, np.linspace(l[0], rr[0], nT), t); J = np.zeros((nL, nT), int); J[:, 0] = seam[:nL]; J[:, -1] = seam[nL + nT - 2:][::-1]; J[-1, :] = seam[nL - 1:nL + nT - 1]
    J[:-1, 1:-1] = m.add(G[:-1, 1:-1]).reshape(nL - 1, nT - 2); m.grid(J, G[..., [0, 2]] + 5.1, 1, True); return m, I, J, seam, mid, hw
def arm(A, side, res, loose=.014, seed=0, z0=.128, back=-.47, press=0., steps=240, height=None):
    m, I, J, seam, mid, hw = arm_mesh(A, side, res, z0, back); V = np.concatenate(m.v); F = np.array(m.f); a, b, c, d = (V[F[:, i]] for i in range(4)); n = np.cross(c - a, d - b); q = (a + b + c + d) / 4; bad = ((q - [side * mid, 0, .4]) * n * [1, .15, .3]).sum(1) < 0     # outward per face
    m.f = [f[::-1] if x else f for f, x in zip(m.f, bad)]; m.uv = [u[::-1] if x else u for u, x in zip(m.uv, bad)]; F = np.array(m.f); r = np.random.default_rng(seed); G = .006 + .030 * ss(A['z_front'] - .02, A['z_front'] - .30, V[:, 2]); pin = np.zeros(len(V), bool); pin[np.r_[I[0], I[:, 0], I[:, -1], J[0]]] = True; G[seam] = .06
    lo = loose * (.4 + 1.2 * ss(.3, .7, .5 + .5 * noise(V, 6, seed + 3))); st = V.copy(); C = Cloth(V + r.normal(0, .0005, V.shape) * ~pin[:, None], F, loose=lo, goal=G, pressure=1.7, bend=.15, shear=.12, thick=4, stiff=.3, pin=pin)
    if press:                                                             # years of elbows and hands: push, let go, keep what stays
        def h(x, y, t): k = math.sin(min(1, max(0, (t - 100) / 60)) * math.pi); return A["z_front"] + .004 - press * k * np.exp(-((y - (A["front"] - .13)) / .10) ** 2 - ((np.abs(x) - mid) / .07) ** 2)
        C.col.append(ceiling(h, .8))
    C.step(steps); P = smooth(C.x, F, 4, .4, pin)
    sw = np.zeros(len(P), bool); sw[I[1:-1].ravel()] = True; top = sw & (np.abs(np.abs(P[:, 0]) - mid) < hw * .72) & (P[:, 2] > A["z_back"] - .05); want = (height or (lambda x, y: A["z_back"] + (A["z_front"] - A["z_back"]) * np.clip((y - A["back"]) / (A["front"] - A["back"]), 0, 1) - A["crown"] * (np.abs(np.abs(x) - mid) / hw) ** 2))(P[top, 0], P[top, 1]); d = P[top, 2] - want; bb = np.arange(back - .02, A['front'] + .06, .012); wv = np.array([np.exp(-((P[top, 1] - q) / .017) ** 2) for q in bb]); mv = (wv @ d) / (wv.sum(1) + 1e-6); P[:, 2] -= np.interp(P[:, 1], bb, mv) * ss(A["z_front"] - .27, A["z_front"] - .05, P[:, 2]); d2 = P[top, 2] - want; print("arm height error %.1f mm mean before, now rms %.1f mm, range %.1f..%.1f" % (d.mean() * 1e3, d2.std() * 1e3, d2.min() * 1e3, d2.max() * 1e3)); return m, seam, P
def ellipsoid(c, R, fr=.5):
    R = np.array(R)
    def f(x, old, t): q = (x - np.array(c(t))) / R; l = np.linalg.norm(q, axis=1); m = (l < 1) & (l > 1e-6); return push(x, old, m, (q[m] / l[m][:, None] - q[m]) * R, fr) if m.any() else x
    return f

def chair_arm_L(): _arm(-1)
def chair_arm_R(): _arm(1)
def _arm(s): m, seam, P = arm(dict(A, front=.316), s, .0092, .016, 5 + s, press=.020); put("chair_arm_" + "LMR"[s + 1], m, [(seam, False)], {"rest": P}, ((s * 1.0, .95, 1.05), (s * .35, 0, .45)))
def chair_seat():
    hw = S["half_w"]; D = S["front"] - S["back"] + .012; m, (lt, lb), inf = cushion(2 * hw, D, .134, r=.035, res=.0092, crown=.022, bulge=.003); V, F = fix(m); V[:, 1] += S["front"] - D / 2; V[:, 2] += S["bottom"] + .002; r = np.random.default_rng(1); G = np.full(len(V), .004); G[lt] = .03; G[lb] = .1; lo = .014 + .030 * ss(.35, .7, .5 + .5 * noise(V, 5, 4))
    C = Cloth(V + r.normal(0, .0005, V.shape), F, loose=lo, goal=G, pressure=2.6, bend=.15, shear=.12, thick=4, stiff=.3); C.col += [floor_under(lambda x, y: 0 * x + S["bottom"] - .001), halfspace((-.2735, 0, 0), (1, 0, 0)), halfspace((.2735, 0, 0), (-1, 0, 0)), halfspace((0, S["back"] - .02, 0), (0, 1, 0))]
    T1 = [120, 280]; C.col.append(ceiling(lambda x, y, t: seat_np(x, y, 1.) - .035 * ss(.335, .40, y) * 0 + .004 * ss(.23, .27, np.abs(x)) + (.10 * (1 - ss(T1[0], T1[1], t)) if t < 9999 else 1.), .85)); C.step(360); dent = smooth(C.x, F, 2, .35); C.col.pop(); C.goal[:] = np.maximum(C.goal, .010); C.step(130); rest = smooth(C.x, F, 2, .35)
    top = inf["top"][4:-4, 4:-4].ravel(); fit = lambda P: np.stack([np.ones(len(P)), P[:, 0] ** 2, P[:, 1], P[:, 1] ** 2, P[:, 0] ** 4, P[:, 1] ** 3], 1); want = seat_np(rest[top, 0], rest[top, 1], .0); d = rest[top, 2] - want; pf = np.linalg.lstsq(fit(rest[top]), d, rcond=None)[0]; rest[:, 2] -= (fit(rest) @ pf) * ss(S["bottom"] + .03, .42, rest[:, 2]); print("rest err before %.1f mm, now rms %.1f" % (d.mean() * 1e3, (rest[top, 2] - want).std() * 1e3)); q = dent[top]; e = q[:, 2] - seat_np(q[:, 0], q[:, 1]); print("dent err mean %.1f min %.1f max %.1f mm" % (e.mean() * 1e3, e.min() * 1e3, e.max() * 1e3))
    put("chair_seat", m, [(lt, True), (lb, True)], {"rest": rest, "dent": dent}, ((.45, 1.15, 1.05), (0, .05, .38)))
def recl(v, z0, base, zz=(.13, .42, .97), ff=(0, 0, .175)): y = v[:, 1]; z = z0 + y; F = base - np.interp(z, zz, ff) + v[:, 2]; return np.stack([v[:, 0], F, z], 1)
def back_block(name, w, h, z0, base, thick, res, seed, zz=(.13, .42, .97), ff=(0, 0, .175)):
    m, (lt, lb), inf = cushion(w, h, thick, r=.055, res=res, crown=.012); V, F = fix(m); V[:, 1] += h / 2; V = recl(V, z0, base, zz, ff); V, F = fix(m, V); r = np.random.default_rng(seed); G = np.full(len(V), .012); G[np.r_[lt, lb]] = .08; pin = V[:, 2] < z0 + .015
    C = Cloth(V + r.normal(0, .0005, V.shape), F, loose=.012, goal=G, pressure=2., bend=.15, shear=.12, thick=3, stiff=.3, pin=pin); C.step(170); put(name, m, [(lt, True), (lb, True)], {"rest": smooth(C.x, F, 2, .35, pin)}, ((1.1, 1.3, 1.2), (0, -.3, .6)))
def chair_back(): back_block("chair_back", .80, .835, .13, -.485, .105, .012, 2)
def lean_cushion(name, w, h, th, z0, base, res, seat_h, seed, body, zz=(.13, .42, .97), ff=(0, 0, .175), xoff=0., loose=.03, slump=0.):
    """loose back cushion leaning on the back block, squashed by a back, then left alone"""
    m, (lt, lb), inf = cushion(w, h, th, r=.05, res=res, crown=.034, bulge=.006); V, F = fix(m); V[:, 1] += h / 2; V[:, 0] += xoff; k = V[:, 1] / h; V = recl(V, z0, base, zz, ff); V[:, 1] += slump * k ** 2; V, F = fix(m, V); r = np.random.default_rng(seed); G = np.full(len(V), .003); G[lb] = .02; G[lt] = .008; lo = loose * (.35 + 1.2 * ss(.3, .7, .5 + .5 * noise(V, 5, seed)))
    C = Cloth(V + r.normal(0, .0005, V.shape), F, loose=lo, goal=G, pressure=2.4, bend=.12, shear=.10, thick=4, stiff=.25); fr = lambda z: base - np.interp(z, zz, ff) - .002
    def blk(x, old, t): y = fr(x[:, 2]); q = x[:, 1] < y; return push(x, old, q, np.stack([0 * y[q], (y - x[:, 1])[q], 0 * y[q]], 1), .5) if q.any() else x
    C.col += [floor_under(seat_h, .6), blk]; bz, bR, depth = body; f0 = base + th; C.col.append(ellipsoid(lambda t: (xoff + .015, f0 + bR[1] + .06 - depth * math.sin(min(1, max(0, (t - 80) / 180)) * math.pi) - np.interp(bz, zz, ff), bz), bR, .8)); C.step(330); P = smooth(C.x, F, 2, .35); put(name, m, [(lt, True), (lb, True)], {"rest": P}, ((xoff + .8, 1.5, 1.15), (xoff, -.2, .65)))
def chair_backcushion(): lean_cushion("chair_backcushion", .535, .53, .125, .452, -.380, .0105, lambda x, y: seat_np(x, y, .3) * 1. + .001, 12, (.70, (.22, .16, .30), .115))

# ---- sofa, local frame: x along its length (+x = toward the window), y forward, floor z = 0 ----
SA = dict(inner=.852, outer=1.0, front=.425, back=-.44, z_front=.622, z_back=.612, edge_r=.052, crown=.012); SZ = (.10, .43, .88); SF = (0., 0., .07)
def sofa_arm_L(): m, s, P = arm(SA, -1, .0135, .022, 21, z0=.085, press=.035); put("sofa_arm_L", m, [(s, False)], {"rest": P}, ((.6, 1.6, 1.2), (-.9, 0, .4)))
def sofa_arm_R(): m, s, P = arm(SA, 1, .0135, .022, 22, z0=.085, press=.020); put("sofa_arm_R", m, [(s, False)], {"rest": P}, ((-.6, 1.6, 1.2), (.9, 0, .4)))
def sofa_seat(k):
    x0 = -.426 if k == 0 else .426; w, d, h = .846, .665, .150; m, (lt, lb), inf = cushion(w, d, h, r=.045, res=.0135, crown=.030, bulge=.004); V, F = fix(m); V[:, 0] += x0; V[:, 1] += .425 - d / 2 + .012; V[:, 2] += .285; r = np.random.default_rng(31 + k); G = np.full(len(V), .003); G[lt] = .015; G[lb] = .08; lo = .030 * (.4 + 1.2 * ss(.3, .7, .5 + .5 * noise(V, 4.5, 33 + k)))
    C = Cloth(V + r.normal(0, .0006, V.shape), F, loose=lo, goal=G, pressure=2.6, bend=.12, shear=.10, thick=4, stiff=.25); C.col += [floor_under(lambda x, y: 0 * x + .284), halfspace((x0 - w / 2 - .003, 0, 0), (1, 0, 0)), halfspace((x0 + w / 2 + .003, 0, 0), (-1, 0, 0))]; bx = x0 + (-.10 if k == 0 else .06); dp = .075 if k == 0 else .045
    for sx in (-.10, .10): C.col.append(ellipsoid(lambda t, sx=sx: (bx + sx, .05, .455 + .16 + .06 - dp * 1.6 * math.sin(min(1, max(0, (t - 90) / 170)) * math.pi)), (.15, .26, .16), .85))
    C.step(330); P = smooth(C.x, F, 2, .35); P[:, 2] -= (.012 if k == 0 else .006) * np.exp(-((P[:, 0] - bx) / .22) ** 2 - ((P[:, 1] - .05) / .2) ** 2) * ss(.36, .42, P[:, 2]); put(f"sofa_seat{k}", m, [(lt, True), (lb, True)], {"rest": P}, ((x0 + .5, 1.5, 1.2), (x0, .1, .36)))
def sofa_seat0(): sofa_seat(0)
def sofa_seat1(): sofa_seat(1)
def sofa_back(): back_block("sofa_back", 1.80, .74, .10, -.408, .093, .018, 41, SZ, SF)
def sofa_bc0(): lean_cushion("sofa_bc0", .84, .455, .165, .440, -.315, .0135, lambda x, y: 0 * x + .438, 51, (.68, (.26, .18, .26), .17), SZ, SF, -.424, .04, .035)
def sofa_bc1(): lean_cushion("sofa_bc1", .84, .455, .165, .443, -.315, .0135, lambda x, y: 0 * x + .441, 52, (.66, (.24, .18, .22), .12), SZ, SF, .428, .04, .0)

# ---- things lying on the sofa ----
SOFA_PARTS = ("sofa_arm_L", "sofa_arm_R", "sofa_seat0", "sofa_seat1", "sofa_back", "sofa_bc0", "sofa_bc1")
def load(n): return pickle.load(open(os.path.join(SIM, n + ".pkl"), "rb"))
def solid(names, n=1):
    P, N, K = [], [], []
    for a in names:
        d = load(a); V, F = d["states"]["rest"], np.array(d["f"])
        for _ in range(n): V, F = subdiv(V, F)
        q = vnormals(V, F); P.append(V); N.append(q / (np.linalg.norm(q, axis=1)[:, None] + 1e-12)); K.append((V, F))
    return np.concatenate(P), np.concatenate(N), K
def rot(a, b, c): ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c); return np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]]) @ np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]) @ np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
def pillow(name, w, h, puff, pos, R, seed, others=(), res=.012, loose=.03, dent=None):
    """knife-edge scatter cushion: two sheets sewn at the rim, blown up, then dropped onto the sofa"""
    nx, ny = int(w / res), int(h / res); m = M(); X, Y = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(-1, 1, ny + 1)); k = 1 - .10 * (X ** 2 * Y ** 2); pin_ = .055 * (1 - Y ** 2) * np.abs(X) ** 3; pin2 = .055 * (1 - X ** 2) * np.abs(Y) ** 3
    x, y = X * (w / 2 - pin_ * .5), Y * (h / 2 - pin2 * .5); z = puff * ((1 - X ** 4) * (1 - Y ** 4)) ** .6; a = m.add(np.stack([x, y, z], -1)).reshape(ny + 1, nx + 1); b = np.zeros_like(a); b[[0, -1]] = a[[0, -1]]; b[:, [0, -1]] = a[:, [0, -1]]; b[1:-1, 1:-1] = m.add(np.stack([x, y, -z], -1)[1:-1, 1:-1]).reshape(ny - 1, nx - 1)
    UV = np.stack([X * w / 2, Y * h / 2], -1); m.grid(a, UV, 0, True); m.grid(b, UV + 4., 1); V, F = fix(m); lp = np.concatenate([a[0, :-1], a[:-1, -1], a[-1, :0:-1], a[:0:-1, 0]]); r = np.random.default_rng(seed); G = np.full(len(V), .004); C = Cloth(V + r.normal(0, .0005, V.shape), F, loose=loose * (.4 + 1.2 * ss(.3, .7, .5 + .5 * noise(V, 6, seed))), goal=G, pressure=1.6, bend=.12, shear=.10, thick=4, stiff=.25, gravity=0); C.step(150)
    if dent: C.col.append(ellipsoid(lambda t: (dent[0], dent[1], puff + dent[2] + .05 - (dent[2] * .75 + .05) * math.sin(min(1, max(0, (t - 150) / 120)) * math.pi)), (dent[2] * 1.1, dent[2] * 1.1, dent[2]), .8)); C.step(140); C.col = []
    x = C.x @ R.T + pos; P, N, K = solid(SOFA_PARTS); O = [solid((o,)) for o in others]
    D = Cloth(x, F, loose=0., goal=np.full(len(V), .02), pressure=.8, bend=.12, shear=.12, thick=4, stiff=.25, gravity=4.); D.ramp = 1; D.col.append(cloud(P, N, .003, .06, .7)); D.col += [cloud(o[0], o[1], .003, .05, .7) for o in O]; D.step(150); q = smooth(D.x, F, 2, .35)
    put(name, m, [(lp, True)], {"rest": q}); preview(K + [k for o in O for k in o[2]] + [(q, F, (120, 160, 210))], os.path.join(HERE, "thumbs", "s_" + name + ".jpg"), (.6, 2.3, 1.45), (0, 0, .5), 50, (700, 520))
def pillow0(): pillow("pillow0", .46, .46, .075, np.array([-.62, .085, .675]), rot(math.radians(-66), math.radians(9), math.radians(6)) @ rot(math.pi, 0, 0), 61, dent=(.02, .03, .09))
def pillow1(): pillow("pillow1", .50, .33, .062, np.array([.10, .06, .60]), rot(math.radians(-60), math.radians(-14), math.radians(-13)) @ rot(math.pi, 0, 0), 62)
def blanket():
    """plaid throw, slept under and pushed aside: bunched on the window-end seat, a tongue over the front edge down to the rug, one corner on the arm"""
    w, h, res = 1.25, 1.65, .0165; nx, ny = int(w / res), int(h / res); r = np.random.default_rng(77); P, N, K = solid(SOFA_PARTS); O = solid(("pillow1",)); u = np.linspace(0, 1, nx + 1); v = np.linspace(0, 1, ny + 1); U, Vv = np.meshgrid(u, v)
    # start state: a long gathered sausage laid diagonally over the seat, front end hanging over the edge
    cx = np.interp(v, [0, .30, .55, .8, 1], [.70, .60, .52, .62, .80]); cy = np.interp(v, [0, .28, .55, .8, 1], [.62, .47, .16, -.02, -.10]); cz = np.interp(v, [0, .28, .55, .8, 1], [.24, .60, .66, .74, .90]); W = np.interp(v, [0, .25, .6, 1], [.55, .42, .40, .46])
    f = 2 * np.pi * (3.2 * U + .6 * np.sin(2.6 * Vv + 1)); amp = np.sqrt(np.maximum((w / 6.4 / 2) ** 2 - (W[:, None] / 6.4 / 2) ** 2, 0)) * .9; X = cx[:, None] + (U - .5) * W[:, None] + .03 * np.sin(5 * Vv + 7 * U); Y = cy[:, None] + .10 * (U - .5) * np.sin(3 * Vv); Z = cz[:, None] + amp * (1 + np.sin(f)) + .03 * noise(np.stack([U.ravel() * 3, Vv.ravel() * 4, 0 * U.ravel()], 1), 1., 5).reshape(U.shape)
    m = M(); I = m.add(np.stack([X, Y, Z], -1)).reshape(ny + 1, nx + 1); m.grid(I, np.stack([U * w, Vv * h], -1), 0); V = np.concatenate(m.v); F = np.array(m.f); C = Cloth(V, F, loose=0., goal=0., bend=.08, shear=.10, thick=3, stiff=.12, gravity=9.8, drag=1.6); C.ramp = 1; du, dv = w / nx, h / ny
    for q, (i, j, L, k, un) in enumerate(C.sets):                     # true cloth size, not the crumpled start size
        ui, vi, uj, vj = (i % (nx + 1)) * du, (i // (nx + 1)) * dv, (j % (nx + 1)) * du, (j // (nx + 1)) * dv; C.sets[q] = (i, j, np.stack([np.hypot(ui - uj, vi - vj), 0 * i], 1), k, un)
    C.x0 = np.stack([U.ravel() * w, Vv.ravel() * h, 0 * U.ravel()], 1); C.goal = np.zeros(len(V)); C.t = 60; C.col += [cloud(P, N, .005, .07, .75), cloud(O[0], O[1], .005, .06, .75), floor_under(lambda x, y: 0 * x + .012, .8, .003)]
    t = time.time()
    for k in range(9): C.step(50, selfr=.0135, self_every=3); print("blanket", k, "%.1fs speed %.3f" % (time.time() - t, np.abs(C.v).mean()), flush=True)
    q = smooth(C.x, F, 1, .3); Q = q.reshape(ny + 1, nx + 1, 3); fr = []; K_ = 8; CN = cloud(np.concatenate([P, O[0]]), np.concatenate([N, O[1]]), .004, .05, 0.)
    for row, inner in ((0, 3), (ny, ny - 3)):
        for a in np.arange(.006, w - .004, .0125):
            i = a / du; i0 = int(i); k = i - i0; b0 = Q[row, i0] * (1 - k) + Q[row, i0 + 1] * k; d0 = b0 - (Q[inner, i0] * (1 - k) + Q[inner, i0 + 1] * k); d0 /= np.linalg.norm(d0) + 1e-9
            for j in range(9):
                p_ = b0 + r.normal(0, .0012, 3); d_ = d0 + r.normal(0, .16, 3); L_ = .062 * r.uniform(.75, 1.1) / K_; pl = [p_]
                for c_ in range(K_ - 1): d_ = d_ + np.array([0, 0, -.42]) + r.normal(0, .10, 3); d_ /= np.linalg.norm(d_); pl.append(pl[-1] + d_ * L_)
                fr.append(pl)
    fr = np.array(fr); sh_ = fr.shape; z_ = fr.reshape(-1, 3)
    for c_ in range(4): z_ = CN(z_, z_, 0); z_[:, 2] = np.maximum(z_[:, 2], .0145)
    fr[:, 1:] = z_.reshape(sh_)[:, 1:]; put("blanket", m, [], {"rest": q}, nx=nx, ny=ny, fringe=fr); preview(K + O[2] + [(load("pillow0")["states"]["rest"], load("pillow0")["f"])] + [(q, F, (120, 160, 210))], os.path.join(HERE, "thumbs", "s_blanket.jpg"), (.4, 2.2, 1.45), (.2, 0, .45), 50, (900, 660))
def curtain(name, x0, x1, flat, nr, seed, len_, RZ=2.200, RY=-.246, dx=.0135):
    """world coordinates. flat = cloth width hung between x0..x1 on nr rings"""
    q = np.random.default_rng(seed); nx, nz = int(flat / dx), int(len_ / (dx * 1.05)); s = np.linspace(0, 1, nx + 1); ring = np.linspace(0, 1, nr); g = ring + np.r_[0, q.normal(0, .22 / nr, nr - 2), 0]; xr = x0 + (x1 - x0) * np.sort(g); X = np.interp(s, ring, xr); ph_ = s * (nr - 1) * 2 * np.pi; gap = np.interp(s, ring[:-1] + .5 / (nr - 1), np.diff(xr)); seg = flat / (nr - 1); amp = np.sqrt(np.maximum(seg ** 2 - gap ** 2, .0004)) * .40
    cell = np.minimum(np.floor(s * (nr - 1)).astype(int), nr - 2); sgn = np.where(cell % 2 < 1, 1., -.45) * (1 + .35 * q.normal(0, 1, nr - 1))[cell]; Y = amp * .5 * (np.cos(ph_) - 1) * sgn; z = np.linspace(0, 1, nz + 1); top = RZ - .034; P = np.zeros((nz + 1, nx + 1, 3)); Zg = z[:, None]
    drift = .035 * np.stack([noise(np.stack([s * 3.2, 0 * s + a * 1.6, 0 * s], 1), 1., seed + 3) for a in z]) * Zg; merge = 1 - .35 * ss(.25, 1, Zg) * (.5 + .5 * np.stack([noise(np.stack([s * 2.2, 0 * s + a * .8, 0 * s], 1), 1., seed + 9) for a in z]))
    P[..., 0] = X[None] + drift; P[..., 1] = RY + Y[None] * (.6 + .4 * ss(0, .06, Zg)) * merge + .35 * drift; P[..., 2] = top - Zg * len_; m = M(); I = m.add(P).reshape(nz + 1, nx + 1); SS, ZZ = np.meshgrid(s * flat, z * len_); m.grid(I, np.stack([SS, ZZ], -1), 0); pin = np.zeros(m.n, bool)
    for a in ring: i = int(round(a * nx)); pin[I[0, max(0, i - 1):min(nx, i + 1) + 1]] = True
    V = np.concatenate(m.v); F = np.array(m.f); C = Cloth(V, F, loose=0., goal=0., bend=.05, shear=.12, thick=3, stiff=.05, gravity=2.5, drag=1.2, pin=pin); C.ramp = 1; C.t = 60; j_, i_ = np.arange(len(V)) // (nx + 1), np.arange(len(V)) % (nx + 1)
    for k, (i, j, L, kk, un) in enumerate(C.sets): C.sets[k] = (i, j, np.stack([np.hypot((i_[i] - i_[j]) * flat / nx, (j_[i] - j_[j]) * len_ / nz), 0 * i], 1), kk, un)
    topv = I[0][i_]; reach = j_ * len_ / nz
    def hang(x, old, t): d = x - x[topv]; l = np.linalg.norm(d, axis=1); k = l > reach * 1.002 + 1e-6; y = x.copy(); y[k] = x[topv][k] + d[k] * (reach[k] * 1.002 / l[k])[:, None]; return y
    C.col += [hang, halfspace((0, -.180, 0), (0, -1, 0), .2), floor_under(lambda x, y: 0 * x + .003, .5)]
    def stool(x, old, t): lim = -.180 - .031 * ss(1.0, .68, x[:, 2]); k = x[:, 1] > lim; return push(x, old, k, np.stack([0 * x[k, 0], (lim - x[:, 1])[k], 0 * x[k, 0]], 1), .2) if k.any() else x
    C.col.append(stool); t = time.time()
    for k in range(6): C.step(50, selfr=.0105, self_every=5); print(name, k, "%.1fs speed %.4f" % (time.time() - t, np.abs(C.v).mean()), flush=True)
    v = smooth(C.x, F, 2, .3, pin); put(name, m, [], {"rest": v}, xr=xr, top=top, len=len_, flat=flat, S=SS.ravel(), Z=ZZ.ravel(), RY=RY, RZ=RZ); preview([(v, F)], os.path.join(HERE, "thumbs", "s_" + name + ".jpg"), ((x0 + x1) / 2 + .8, -3.2, 1.6), ((x0 + x1) / 2, -.25, 1.1), 42, (520, 700), sun=(.5, -.6, .4))
def curtain_L(): curtain("curtain_L", -3.43, -3.05, .98, 9, 4, 2.150)
def curtain_R(): curtain("curtain_R", -1.720, -1.410, .66, 8, 33, 2.144)
if __name__ == "__main__":
    for n in sys.argv[1:]: globals()[n]()
