"""Module kit: quick parts for buildings, vehicles, fields and other things that fill the land. Everything ends in a2lib.Build, so a whole block is one mesh.
boxes() makes thousands of boxes in one call; b.box() is for single ones."""
from a2lib import *
_v, _q, _u = [], [], []
for _ax, _sg in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
    _a, _b = [(1, 2), (2, 0), (0, 1)][_ax]
    if _sg < 0: _a, _b = _b, _a
    for _i, _j in ((-1, -1), (1, -1), (1, 1), (-1, 1)): _p = np.zeros(3); _p[_ax] = _sg * .5; _p[_a] = _i * .5; _p[_b] = _j * .5; _v.append(_p); _u.append((_a, _b) if _a != 2 else (_b, _a))
    _q.append(np.arange(4) + len(_v) - 4)
BV, BQ, BU = np.array(_v), np.array(_q), np.array(_u)
def boxes(b, c, d, mat=0, M=None, rnd=None, rz=None):
    """n boxes: centres c (n,3), sizes d (n,3) or (3,), mat / rnd / rz scalar or per box"""
    c = np.atleast_2d(np.asarray(c, float)); n = len(c)
    if not n or not c.size: return b
    d = np.broadcast_to(np.asarray(d, float), (n, 3)); v = BV[None] * d[:, None]; uv = np.stack([np.take_along_axis(v, np.broadcast_to(BU[None, :, i:i + 1], (n, 24, 1)), 2)[..., 0] for i in (0, 1)], -1)
    if rz is not None: a = np.broadcast_to(np.asarray(rz, float), (n,)); k, s = np.cos(a)[:, None], np.sin(a)[:, None]; v = np.stack([v[..., 0] * k - v[..., 1] * s, v[..., 0] * s + v[..., 1] * k, v[..., 2]], -1)
    r = np.random.random(n) if rnd is None else np.broadcast_to(np.asarray(rnd, float), (n,)); m = np.repeat(np.broadcast_to(np.asarray(mat, int), (n,)), 6)
    return b.add((v + c[:, None]).reshape(-1, 3), quads=(BQ[None] + 24 * np.arange(n)[:, None, None]).reshape(-1, 4), mat=m, uv=uv.reshape(-1, 2), M=M, rnd=np.repeat(r, 24))
def grid3(*a): return np.stack([q.ravel() for q in np.meshgrid(*[np.atleast_1d(np.asarray(v, float)) for v in a], indexing="ij")], -1)
def T(x=0, y=0, z=0, a=0., s=1.): return rotz(a, (x, y, z), s)
def lathe(b, pr, n=16, mat=0, M=None, smooth=True, c=(0, 0, 0), a0=0.):
    th = np.linspace(0, 2 * np.pi, n + 1) + a0; pr = np.array(pr, float); b.grid(np.stack([c[0] + pr[:, None, 0] * np.cos(th), c[1] + pr[:, None, 0] * np.sin(th), c[2] + np.repeat(pr[:, None, 1], n + 1, 1)], -1), mat, np.stack(np.broadcast_arrays(pr[:, None, 1] * 0 + th[None] * pr[:, 0].max(), pr[:, None, 1]), -1), M=M, smooth=smooth, flip=True)
def windows(b, M, w, z0, floors, fh, n, ww, wh, F, Gm, rng, sill=True, y=0.):
    """rows of windows on the wall whose outside faces -y at y: frame + pane + sill, a value per pane decides if it is lit"""
    X = (np.arange(n) - (n - 1) / 2) * w / n; P = grid3(X, y - .02, z0 + fh * np.arange(floors) + fh * .55); boxes(b, P, (ww + .14, .10, wh + .14), F, M); boxes(b, P - [0, .05, 0], (ww, .04, wh), Gm, M, rng.random(len(P)))
    if sill: boxes(b, P - [0, .10, wh / 2 + .10], (ww + .24, .22, .07), F, M)
    return P
def roof(b, w, d, ze, rise, over, mat, M, ridge=None, ribs=.9, sag=.12, thick=.22, gable=None):
    """gable roof, ridge along x: curved slopes, ribs, ridge beam, gable walls"""
    L = w / 2 + over; t = np.linspace(0, 1, 7); run = d / 2 + over; zs = ze + rise * (1 - t) - (rise * over / (d / 2)) * t * 0 - sag * rise * np.sin(t * np.pi); X = np.linspace(-L, L, max(2, int(2 * L / 3) + 2))
    for s in (-1, 1):
        Y = s * run * t; P = np.stack([np.stack([np.full(7, x), Y, zs], 1) for x in X]); uv = np.stack(np.meshgrid(X, t * math.hypot(run, rise), indexing="ij"), -1); b.grid(P, mat, uv, M=M, smooth=True, flip=s > 0); b.grid(P - [0, 0, thick], mat, uv, M=M, smooth=True, flip=s < 0); b.grid(np.stack([P[:, -1], P[:, -1] - [0, 0, thick]], 1), mat, M=M, flip=s > 0, smooth=False)
        for e in (0, -1): b.grid(np.stack([P[e], P[e] - [0, 0, thick]], 1), mat, M=M, smooth=False, flip=(e == 0) == (s > 0))
        if ribs:
            for x in np.arange(-L + .05, L, ribs): b.tube(np.c_[np.full(7, x), Y, zs + .03], .055, 4, mat, M=M)
    boxes(b, [(0, 0, ze + rise + .10)], (2 * L + .1, .42, .34), mat if ridge is None else ridge, M)
    if gable is not None:
        for sx in (-1, 1): v = np.array([(sx * w / 2, -d / 2, ze), (sx * w / 2, d / 2, ze), (sx * w / 2, 0, ze + rise * .97)]); b.add(v, tris=[[0, 1, 2] if sx > 0 else [1, 0, 2]], mat=gable, uv=v[:, 1:], M=M)
def hip(b, w, d, ze, rise, over, mat, M, top=.0, lift=.35, n=9, thick=.18):
    """hipped roof with upturned corners; top = fraction of the depth left flat (0 = ridge or point)"""
    W, D = w / 2 + over, d / 2 + over; tx, ty = max(W - D * (1 - top), .02), D * top + .02; t = np.linspace(0, 1, n)
    for k in range(4):
        A, Bq, a, bb = (W, D, tx, ty) if k % 2 == 0 else (D, W, ty, tx); s = np.linspace(-1, 1, 2 * n - 1); P = np.stack([np.stack([s * (A + (a - A) * q), np.full(len(s), -(Bq + (bb - Bq) * q)), np.full(len(s), ze + rise * (.45 * q + .55 * q ** 1.9)) + lift * np.abs(s) ** 4 * (1 - q) ** 2], 1) for q in t]); Mk = (np.eye(4) if M is None else M) @ rotz(k * math.pi / 2); uv = np.stack([P[..., 0], np.repeat(t[:, None] * math.hypot(Bq - bb, rise), len(s), 1)], -1); b.grid(P, mat, uv, M=Mk, smooth=True, flip=True); b.grid(np.stack([P[0], P[0] - [0, 0, thick]], 0), mat, M=Mk, smooth=False); u = P[0] * [1, 1, 1] - [0, 0, thick]; b.grid(np.stack([u, np.c_[P[0][:, 0] * .8, P[0][:, 1] * .8, P[0][:, 2] - thick + .1]], 0), mat, M=Mk, smooth=False); b.tube(P[:, 0] + [0, 0, .06], .09, 5, mat, M=Mk)
def ribbon(b, P, hw, z, mat=0, n=5, crown=.04, uvk=1.):
    """road strip along P (n,2) with heights z"""
    d = np.gradient(P, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); nn = np.stack([-d[:, 1], d[:, 0]], 1); w = np.linspace(-1, 1, n); a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    Q = np.concatenate([P[:, None] + nn[:, None] * (w * hw)[None, :, None], (z[:, None] - crown * w[None] ** 2)[..., None]], -1); b.grid(Q, mat, np.stack(np.broadcast_arrays(w[None] * uvk, a[:, None]), -1), flip=True); return nn
def lattice(b, h, w0, w1, mat, M, n=8, r=.09):
    """square lattice mast"""
    f = lambda t: w0 + (w1 - w0) * t; c = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)]) / 2.
    for k in range(4): b.cyl((*(c[k] * w0), 0), (*(c[k] * w1), h), r, r * .7, 5, mat, M=M)
    for i in range(n):
        t0, t1 = 1 - (1 - i / n) ** 1.25, 1 - (1 - (i + 1) / n) ** 1.25
        for k in range(4): p, q = c[k], c[(k + 1) % 4]; b.cyl((*(p * f(t0)), h * t0), (*(q * f(t1)), h * t1), r * .5, r * .5, 4, mat, M=M, caps=False); b.cyl((*(q * f(t0)), h * t0), (*(p * f(t1)), h * t1), r * .5, r * .5, 4, mat, M=M, caps=False); b.cyl((*(p * f(t1)), h * t1), (*(q * f(t1)), h * t1), r * .5, r * .5, 4, mat, M=M, caps=False)
def cable(b, p, q, sag, r, mat, n=12): t = np.linspace(0, 1, n)[:, None]; p, q = np.array(p, float), np.array(q, float); b.tube(p + (q - p) * t - np.c_[0 * t, 0 * t, 4 * sag * t * (1 - t)], r, 4, mat)
