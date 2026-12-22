"""Own cloth solver (XPBD, small steps) in plain numpy, so no Blender slot is needed for simulation. Quads in, relaxed positions out.
Foam = soft goals to the start shape, stuffing = pressure, loose cover = rest lengths > 1. Colliders are callables or point clouds with normals."""
import numpy as np, time, os, sys, cv2
from scipy.spatial import cKDTree
def colour(E, n):
    """greedy edge colouring -> list of index arrays without shared vertices"""
    used = [0] * n; c = np.zeros(len(E), int)
    for k, (a, b) in enumerate(E.tolist()):
        m = used[a] | used[b]; i = 0
        while m >> i & 1: i += 1
        c[k] = i; used[a] |= 1 << i; used[b] |= 1 << i
    return [np.where(c == i)[0] for i in range(c.max() + 1)]
def uniq(E): E = np.sort(np.asarray(E), 1); return np.unique(E, axis=0)
def topo(F, V):
    F = np.asarray(F); e = uniq(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])); d = np.concatenate([F[:, [0, 2]], F[:, [1, 3]]]); n = len(V); nb = [[] for _ in range(n)]
    for a, b in e.tolist(): nb[a].append(b); nb[b].append(a)
    B = []
    for v in range(n):
        q = nb[v]; D = V[q] - V[v]; D /= np.linalg.norm(D, axis=1)[:, None] + 1e-12
        for i in range(len(q)):
            for j in range(i + 1, len(q)):
                if D[i] @ D[j] < -.62: B.append((q[i], q[j], v))
    nx = {}
    for a, b, v in B: nx.setdefault((a, v), b); nx.setdefault((b, v), a)
    ext = []; cur = [(a, b, v, v) for a, b, v in B]                    # walk outwards along the threads: spans 4, 6, 8 ... give cloth its thickness
    for k in range(4):
        new = []
        for a, b, pa, pb in cur:
            a2, b2 = nx.get((pa, a)), nx.get((pb, b))
            if a2 is not None and b2 is not None and a2 != b2: new.append((a2, b2, a, b))
        ext.append(uniq([x[:2] for x in new])) if new else None; cur = new
    return e, d, uniq([x[:2] for x in B]), ext
def vnormals(V, F): a, b, c, d = (V[F[:, i]] for i in range(4)); n = np.cross(c - a, d - b) * .5; N = np.zeros_like(V); [np.add.at(N, F[:, i], n * .25) for i in range(4)]; return N     # area weighted
def orient(V, F):
    """outward for closed-ish shapes"""
    F = np.asarray(F); a, b, c, d = (V[F[:, i]] for i in range(4)); n = np.cross(c - a, d - b); m = (a + b + c + d) / 4; return F if np.sum(n * (m - V.mean(0))) > 0 else F[:, ::-1]
class Cloth:
    def __init__(s, V, F, loose=.02, stretch=1., shear=.25, bend=.04, goal=0., pin=None, gravity=9.8, pressure=0., mass=.25, drag=.6, dt=1 / 240, thick=0, stiff=.1, inv=None):
        s.x = np.array(V, float); s.x0 = s.x.copy(); s.v = np.zeros_like(s.x); s.F = np.asarray(F); n = len(s.x); s.goal = np.broadcast_to(goal, n).astype(float); s.pin = np.zeros(n, bool) if pin is None else pin; s.w = np.where(s.pin, 0., 1.) if inv is None else inv
        s.g, s.p, s.m, s.drag, s.dt = gravity, pressure, mass, drag, dt; e, d, b, ext = topo(s.F, s.x); s.sets = []; lo = np.broadcast_to(loose, n)
        for E, k, extra in ((e, stretch, 1), (d, shear, 1), (b, bend, 0), *[(x, stiff, 1) for x in ext[:thick]]):
            L0 = np.linalg.norm(s.x[E[:, 0]] - s.x[E[:, 1]], axis=1); L = np.stack([L0, L0 * (lo[E[:, 0]] + lo[E[:, 1]]) / 2], 1)
            for c in colour(E, n): s.sets.append((E[c, 0], E[c, 1], L[c], k, k == stiff and extra and thick))
        s.col = []; s.t = 0; s.ramp = 120; s.area = np.linalg.norm(vnormals(s.x0, s.F), axis=1)
    def step(s, n=1, selfr=0., self_every=4, wind=None):
        for _ in range(n):
            N = vnormals(s.x, s.F); a = np.zeros_like(s.x); a[:, 2] -= s.g
            if s.p: a += N / s.area[:, None].clip(1e-9) * (s.p / s.m)
            if wind is not None: a += wind(s.x, s.t)
            s.v = (s.v + a * s.dt) * (1 - s.drag * s.dt * 10); s.v *= np.minimum(1, 3. / (np.linalg.norm(s.v, axis=1)[:, None] + 1e-9)); old = s.x.copy(); s.x = np.where(s.pin[:, None], s.x, s.x + s.v * s.dt)
            s.x += (s.x0 - s.x) * np.maximum(s.goal, .3 * (1 - s.t / 60))[:, None]
            rp = min(1., s.t / s.ramp)
            for i, j, L, k, uni in s.sets:
                L = L[:, 0] + rp * L[:, 1]; d = s.x[j] - s.x[i]; l = np.sqrt((d * d).sum(1)); w = s.w[i] + s.w[j]; c = np.where((w > 0) & ((l < L) if uni else True), k * (l - L) / (np.maximum(l, 1e-9) * np.maximum(w, 1e-9)), 0.)[:, None] * d; s.x[i] += c * s.w[i][:, None]; s.x[j] -= c * s.w[j][:, None]
            if selfr and s.t % self_every == 0:
                P = cKDTree(s.x).query_pairs(selfr, output_type="ndarray")
                if len(P):
                    P = P[np.linalg.norm(s.x0[P[:, 0]] - s.x0[P[:, 1]], axis=1) > selfr * 1.6]; d = s.x[P[:, 1]] - s.x[P[:, 0]]; l = np.linalg.norm(d, axis=1)[:, None] + 1e-9; q = .45 * (selfr - l) / l * d; c = np.zeros_like(s.x); m = np.zeros(len(s.x)); np.add.at(c, P[:, 0], -q); np.add.at(c, P[:, 1], q); np.add.at(m, P[:, 0], 1); np.add.at(m, P[:, 1], 1); s.x += c / np.maximum(1, m)[:, None] * (~s.pin)[:, None]
            for c in s.col: s.x = c(s.x, old, s.t)
            s.x = np.where(s.pin[:, None], old, s.x); s.v = (s.x - old) / s.dt; s.t += 1
        return s
def push(x, old, mask, target_delta, fr):
    """move masked points by target_delta, kill part of their sliding"""
    y = x.copy(); y[mask] += target_delta; mv = y - old; t = mv[mask]; y[mask] = y[mask] - fr * (t - target_delta * 0 - (t * target_delta).sum(1)[:, None] * target_delta / ((target_delta ** 2).sum(1)[:, None] + 1e-12)); return y
def floor_under(h, fr=.4, th=.002):
    """stay above height h(x, y)"""
    def f(x, old, t): z = h(x[:, 0], x[:, 1]) + th; m = x[:, 2] < z; return push(x, old, m, np.stack([0 * z[m], 0 * z[m], (z - x[:, 2])[m]], 1), fr) if m.any() else x
    return f
def ceiling(h, fr=.4):
    """stay below height h(x, y, t)"""
    def f(x, old, t): z = h(x[:, 0], x[:, 1], t); m = x[:, 2] > z; return push(x, old, m, np.stack([0 * z[m], 0 * z[m], (z - x[:, 2])[m]], 1), fr) if m.any() else x
    return f
def halfspace(p, n, fr=.3):
    p, n = np.array(p, float), np.array(n, float) / np.linalg.norm(n)
    def f(x, old, t): d = (x - p) @ n; m = d < 0; return push(x, old, m, -d[m][:, None] * n, fr) if m.any() else x
    return f
def cloud(P, N, th=.004, reach=.05, fr=.5):
    """collider = dense surface points with outward normals"""
    T = cKDTree(P)
    def f(x, old, t): d, i = T.query(x, distance_upper_bound=reach, workers=2); ok = np.isfinite(d); i = np.where(ok, i, 0); s = ((x - P[i]) * N[i]).sum(1); m = ok & (s < th); return push(x, old, m, (th - s[m])[:, None] * N[i][m], fr) if m.any() else x
    return f
def subdiv(V, F, tri=False):
    """one Catmull-Clark-like smooth split, for previews and dense colliders"""
    F = np.asarray(F); e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); k = len(F); n = len(V); fp = V[F].mean(1); ep = V[u].mean(1); i = np.arange(k); E = [inv[a * k:(a + 1) * k] + n for a in range(4)]; c = i + n + len(u)
    return np.concatenate([V, ep, fp]), np.concatenate([np.stack([F[:, a], E[a], c, E[a - 1]], 1) for a in range(4)])
def preview(parts, path, eye, at, hfov=45, size=(900, 700), sun=(-.55, .75, .45), sub=0):
    """clay picture. parts: list of (V, F[, colour])"""
    W, H = size; eye, at = np.array(eye, float), np.array(at, float); f = at - eye; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); k = W / 2 / np.tan(np.radians(hfov / 2)); im = np.full((H, W, 3), 60, np.uint8); L = np.array(sun) / np.linalg.norm(sun); A = []
    for p in parts:
        V, F = p[0], np.asarray(p[1]); c = np.array(p[2] if len(p) > 2 else (200, 205, 210.))
        for _ in range(sub): V, F = subdiv(V, F)
        if F.shape[1] == 3: F = np.concatenate([F, F[:, 2:]], 1)
        N = vnormals(V, F); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; q = V - eye; z = q @ f; X = np.stack([W / 2 + k * (q @ r) / z.clip(.01), H / 2 - k * (q @ u) / z.clip(.01)], 1); n = N[F].mean(1); ce = V[F].mean(1); vd = eye - ce; vd /= np.linalg.norm(vd, axis=1)[:, None]; s = np.sign((n * vd).sum(1))[:, None]; n = n * s; sh = .18 + .75 * (n @ L).clip(0) + .16 * (n[:, 2] * .5 + .5); ok = (z[F] > .03).all(1); A.append((z[F].mean(1)[ok], X[F][ok], (c[None] * sh[:, None]).clip(0, 255)[ok]))
    z = np.concatenate([a[0] for a in A]); P = np.concatenate([a[1] for a in A]); c = np.concatenate([a[2] for a in A])
    for i in np.argsort(-z): cv2.fillConvexPoly(im, np.int32(P[i] * 8), c[i].tolist(), cv2.LINE_AA if len(z) < 40000 else 8, 3)
    cv2.imwrite(path, im); return im
