"""Skirt panels (kusazuri) on a POSED fighter. Owner CUIRASS.   import skirt; skirt.settle(c, back=14)
Call once, after the panels hang and every part is in the collection (POSE: end of build). 1) side and rear panels trail back with
the lunge, 2) every panel is laid over the thigh apron: its lames give way sideways like on real lacing (small smooth offset field
along the panel's own normal; thickness and materials untouched). Rest coordinates stay, so textures do not move."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
def _w(o, dg):
    e = o.evaluated_get(dg); m = e.data; n = len(m.vertices); a = np.empty(n * 3, 'f'); m.vertices.foreach_get('co', a); M = np.array(o.matrix_world); return a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], m
def _bvh(obs, dg):
    V, T, k = [], [], 0
    for o in obs:
        a, m = _w(o, dg); m.calc_loop_triangles(); t = np.empty(len(m.loop_triangles) * 3, 'i'); m.loop_triangles.foreach_get('vertices', t); V.append(a); T.append(t.reshape(-1, 3) + k); k += len(a)
    return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist()) if V else None
def blur(F, k=(.25, .5, .25)):
    P = np.pad(F, 1, 'edge'); P = P[:-2] * k[0] + P[1:-1] * k[1] + P[2:] * k[2]; return P[:, :-2] * k[0] + P[:, 1:-1] * k[1] + P[:, 2:] * k[2]
def settle(c, back=14., gap=.007, give=.034, over=("haidate",), seed=0, report=True):
    vl = bpy.context.view_layer; vl.update(); dg = bpy.context.evaluated_depsgraph_get(); obs = [o for o in c.all_objects if o.type == 'MESH']
    P = sorted([o for o in obs if "kusazuri" in o.name], key=lambda o: o.name)
    if not P: return
    for o in P: o['noswing'] = True                                               # samurai.hang() must not undo the laid panels
    piv = [np.array(o.matrix_world @ Vector(o.matrix_basis.inverted() @ Vector(list(o["pivot"])))) for o in P]; ctr = np.mean(piv, 0); W = [_w(o, dg)[0] for o in P]
    fwd = piv[0] - ctr; fwd[2] = 0; fwd /= np.linalg.norm(fwd); R = np.random.RandomState(seed + 5)
    if back:
        for i, o in enumerate(P):
            n = piv[i] - ctr; n[2] = 0; n /= np.linalg.norm(n); f = float(n @ fwd)
            if f > .45: continue
            hd = W[i].mean(0) - piv[i]; hd /= np.linalg.norm(hd); ax = np.cross(hd, -fwd); a = math.radians(back * (.75 + .5 * R.rand()) * (1. if f < -.3 else .8)); M = Matrix.Translation(Vector(piv[i])) @ Matrix.Rotation(a, 4, Vector(ax / np.linalg.norm(ax))) @ Matrix.Translation(-Vector(piv[i]))
            o.matrix_basis = o.matrix_basis @ (o.matrix_world.inverted() @ M @ o.matrix_world)
        vl.update(); dg = bpy.context.evaluated_depsgraph_get(); W = [_w(o, dg)[0] for o in P]
    tree = _bvh([o for o in obs if any(k in o.name for k in over)], dg)
    if not tree: return
    for i, o in enumerate(P):
        a = W[i]; p0 = piv[i]; hd = a.mean(0) - p0; hd /= np.linalg.norm(hd); q = a - a.mean(0); vt = np.linalg.svd(q[::max(1, len(q) // 4000)], full_matrices=False)[2]; n = vt[2]; r = p0 - ctr; r[2] = 0
        if n @ r < 0: n = -n
        hd = hd - n * (hd @ n); hd /= np.linalg.norm(hd); s_ = np.cross(hd, n); s = (a - p0) @ s_; t = (a - p0) @ hd; z = (a - p0) @ n; nu, nv = 17, 21; s0, s1, t0, t1 = s.min(), s.max(), t.min(), t.max()
        iu = np.clip(((s - s0) / (s1 - s0) * (nu - 1)).round().astype(int), 0, nu - 1); iv = np.clip(((t - t0) / (t1 - t0) * (nv - 1)).round().astype(int), 0, nv - 1)
        low = np.full((nu, nv), 9.); np.minimum.at(low, (iu, iv), z); m = low > 8
        for _ in range(20):
            if not m.any(): break
            F = np.pad(low, 1, constant_values=9.); nb = np.min([F[:-2, 1:-1], F[2:, 1:-1], F[1:-1, :-2], F[1:-1, 2:]], 0); low = np.where(m, nb, low); m = low > 8
        def press(hd, n, su=1, signed=False):
            need = np.full((nu, nv), np.nan) if signed else np.zeros((nu, nv))
            for u in range(0, nu, su):
                for v in range(0, nv, su):
                    b = p0 + s_ * (s0 + (s1 - s0) * u / (nu - 1)) + hd * (t0 + (t1 - t0) * v / (nv - 1)); h = tree.ray_cast(Vector(b + n * .30), Vector(-n), .60)
                    if h[0] is not None: need[u, v] = (np.array(h[0]) - b) @ n + gap - low[u, v] if signed else max(0., (np.array(h[0]) - b) @ n + gap - low[u, v])
            return need
        nh = piv[i] - ctr; nh[2] = 0; nh /= np.linalg.norm(nh); laid = 0
        if nh @ fwd > .45:                                                       # front panels: lower them until they really rest on the thigh; the lames give up to `give`
            turn = lambda f: (hd * math.cos(f) + n * math.sin(f), n * math.cos(f) - hd * math.sin(f)); best = None
            for deg in range(48, -91, -3):
                h2, n2 = turn(math.radians(deg))
                if press(h2, n2, 2).max() > give or (deg < 48 and h2 @ nh < -.05): break           # touches, or hangs straight down
                best = deg
            if best is not None and best != 0:
                laid = best; f = math.radians(best); M = np.array(Matrix.Rotation(f, 3, Vector(np.cross(hd, n)))); a = (a - p0) @ M.T + p0; hd, n = turn(f)
        need = press(hd, n); sagD = 0.
        if nh @ fwd > .45:                                                       # every row hinges on its lacing: the panel follows the thigh downwards instead of floating as one board
            sg = press(hd, n, signed=True); ok = np.isfinite(sg).sum(0) >= 3; tq = np.linspace(t0, t1, nv)
            if ok.sum() > 4 and need.max() > .001 or laid:
                cv = np.array([np.nanmax(sg[:, v]) if ok[v] else np.nan for v in range(nv)]); g_ = np.nonzero(ok)[0]
                if len(g_) > 2:
                    cv = np.interp(np.arange(nv), g_, cv[g_]); sl = (cv[g_[-1]] - cv[max(g_[-1] - 4, 0)]) / max(1, min(4, g_[-1])); k_ = np.arange(nv) > g_[-1]; cv[k_] = cv[g_[-1]] + sl * (np.arange(nv)[k_] - g_[-1])
                    cv = np.maximum(cv, -.55 * np.maximum(0, tq - .06)); row = np.maximum(cv, 0.) * 0 + cv; row[tq < .05] = np.maximum(row[tq < .05], 0.)       # the top stays on its cords
                    for _ in range(30): q_ = np.pad(row, 1, 'edge'); q_[-1] = 2 * row[-1] - row[-2]; row = np.maximum(cv, .25 * q_[:-2] + .5 * q_[1:-1] + .25 * q_[2:]); row[0] = max(0., min(row[0], .004))
                    sagD = np.minimum(row, 0.)[None]; need = np.maximum(0., np.nan_to_num(sg, nan=-1.) - sagD); need = np.minimum(need, .08)
        if need.max() < .001 and not laid and np.min(sagD) > -.001: continue
        tv = np.linspace(t0, t1, nv); need = np.minimum(need, np.maximum(0, tv - .015)[None] * 1.1)                                  # the top stays on its cords
        q_ = np.pad(need, 1, 'edge'); need = np.maximum(need, np.max([q_[1 + a_:q_.shape[0] - 1 + a_, 1 + b_:q_.shape[1] - 1 + b_] for a_ in (-1, 0, 1) for b_ in (-1, 0, 1)], 0) * (need > -1))   # rolled edges of the apron fall between two samples
        D = need.copy()
        for _ in range(9):                                                                                                       # smooth, but never below what is needed
            D = np.maximum(blur(blur(D)), need)
        for _ in range(2): D = np.maximum(blur(D), need - .003)
        D = D + sagD
        x = (s - s0) / (s1 - s0) * (nu - 1); y = (t - t0) / (t1 - t0) * (nv - 1); i0 = np.minimum(x.astype(int), nu - 2); j0 = np.minimum(y.astype(int), nv - 2); fx, fy = x - i0, y - j0
        d = (D[i0, j0] * (1 - fx) + D[i0 + 1, j0] * fx) * (1 - fy) + (D[i0, j0 + 1] * (1 - fx) + D[i0 + 1, j0 + 1] * fx) * fy
        b = a + n * d[:, None] + hd * (-.35 * d * np.clip(np.abs(d) / .10, 0, 1) * np.sign(d))[:, None]; ix = np.arange(0, len(b), max(1, len(b) // 16000)); up_ = Vector(-n)
        for _ in range(5):                                                                                                       # measure again on the bent panel itself and lift what still cuts
            G = np.zeros((nu, nv)); ps = np.zeros(len(ix))
            for j, q in enumerate(b[ix]):
                h = tree.ray_cast(Vector(q + n * .10), up_, .16)
                if h[0] is not None: ps[j] = max(0., (np.array(h[0]) - q) @ n + gap * .7)
            np.maximum.at(G, (iu[ix], iv[ix]), ps)
            if G.max() < .0015: break
            q_ = np.pad(G, 1, 'edge'); G = np.max([q_[1 + a_:q_.shape[0] - 1 + a_, 1 + b_:q_.shape[1] - 1 + b_] for a_ in (-1, 0, 1) for b_ in (-1, 0, 1)], 0); G0 = G.copy()
            for _k in range(5): G = np.maximum(blur(G), G0)
            G = blur(G); b = b + n * ((G[i0, j0] * (1 - fx) + G[i0 + 1, j0] * fx) * (1 - fy) + (G[i0, j0 + 1] * (1 - fx) + G[i0 + 1, j0 + 1] * fx) * fy)[:, None]
        Mi = np.array(o.matrix_world.inverted()); loc = b @ Mi[:3, :3].T + Mi[:3, 3]
        me = o.data.copy(); me.name = o.name.split('.')[0] + '_laid'; me.vertices.foreach_set('co', loc.astype('f').ravel()); me.update(); o.data = me
        if report: print("SKIRT", o.name, "turned %d deg, lames give %.0f to %.0f mm" % (laid, D.min() * 1000, D.max() * 1000))
    vl.update()
