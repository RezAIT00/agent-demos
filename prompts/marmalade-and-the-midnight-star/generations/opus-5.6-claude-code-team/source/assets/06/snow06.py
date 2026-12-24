"""06: snow with a body. Soft balls that melt into each other (a distance field on a grid, meshed by OpenVDB): lumps with thickness, round edges and a shaded side, instead of sheets.

    V, F = lumps(balls, voxel)        balls (n, 6): x, y, z, radius across, height above the centre, depth below it. Runs inside Blender (needs openvdb); numpy does the rest.
"""
import numpy as np

BG = 0.09


def _tile(n, cells, seed):
    """Smooth noise -1..1 on n^3 voxels that repeats, with features of n / cells voxels."""
    r = np.fft.rfftn(np.random.default_rng(seed).normal(size=(n, n, n)))
    k = [np.fft.fftfreq(n) * n] * 2 + [np.fft.rfftfreq(n) * n]
    k2 = k[0][:, None, None] ** 2 + k[1][None, :, None] ** 2 + k[2][None, None, :] ** 2
    a = np.fft.irfftn(r * np.exp(-k2 / (2 * (0.5 * cells) ** 2)) * (k2 > 0), s=(n, n, n))
    return (a / (2.2 * a.std())).astype(np.float32)


def lumps(balls, vox=0.03, melt=0.018, rough=((0.24, 0.016), (0.085, 0.008)), flat=None, seed=1):
    """melt: how far neighbours flow together (metres). rough: ((size, height), ...) of the unevenness. flat: (n,) heights above which each ball is trodden flat, or None."""
    import openvdb as vdb
    B = np.asarray(balls, float)
    top = np.full(len(B), 1e9) if flat is None else np.asarray(flat, float)
    pad = BG + 2 * vox
    lo = np.floor((B[:, :3].min(0) - B[:, 3:].max() - pad) / vox) * vox
    n = np.ceil((B[:, :3].max(0) + B[:, 3:].max() + pad - lo) / vox).astype(int) + 1
    N = 64
    ruff = sum(h * _tile(N, max(2, round(N * vox / s)), seed + i) for i, (s, h) in enumerate(rough) if s > 2.5 * vox)
    ax = [lo[i] + np.arange(n[i]) * vox for i in range(3)]
    g = vdb.FloatGrid(BG)
    k0 = np.clip(((B[:, 2] - B[:, 5] - pad - lo[2]) / vox).astype(int), 0, n[2])
    k1 = np.clip(((B[:, 2] + B[:, 4] + pad - lo[2]) / vox).astype(int) + 1, 0, n[2])
    ix = [(np.clip(((B[:, i] - B[:, 3] - pad - lo[i]) / vox).astype(int), 0, n[i]), np.clip(((B[:, i] + B[:, 3] + pad - lo[i]) / vox).astype(int) + 1, 0, n[i])) for i in (0, 1)]
    step = 48
    for z0 in range(0, n[2], step):
        z1 = min(z0 + step, n[2])
        who = np.flatnonzero((k0 < z1) & (k1 > z0))
        if not len(who):
            continue
        i0, i1, j0, j1 = ix[0][0][who].min(), ix[0][1][who].max(), ix[1][0][who].min(), ix[1][1][who].max()
        S = np.zeros((i1 - i0, j1 - j0, z1 - z0), np.float32)
        for b in who:
            a0, a1, b0, b1, c0, c1 = ix[0][0][b], ix[0][1][b], ix[1][0][b], ix[1][1][b], max(k0[b], z0), min(k1[b], z1)
            X, Y, Z = np.ix_(ax[0][a0:a1] - B[b, 0], ax[1][b0:b1] - B[b, 1], ax[2][c0:c1] - B[b, 2])
            r, h = B[b, 3], np.where(Z > 0, B[b, 4], B[b, 5])
            H = X * X + Y * Y
            q = np.sqrt(H / r ** 2 + (Z / h) ** 2)
            d = q * (q - 1.0) / np.maximum(np.sqrt(H / r ** 4 + (Z / h ** 2) ** 2), 1e-3)
            if top[b] < 1e8:
                d = np.maximum(d, Z + B[b, 2] - top[b])
            S[a0 - i0:a1 - i0, b0 - j0:b1 - j0, c0 - z0:c1 - z0] += np.exp(np.minimum(-d / melt, 30.0)).astype(np.float32)
        F = np.full(S.shape, BG, np.float32)
        on = S > np.exp(-BG / melt)
        F[on] = -melt * np.log(S[on])
        if not np.isscalar(ruff):
            i, j, k = np.nonzero(on)
            F[on] += ruff[(i + i0) % N, (j + j0) % N, (k + z0) % N]
        g.copyFromArray(np.minimum(F, BG), ijk=(int(i0), int(j0), int(z0)), tolerance=0.0)
    T = vdb.createLinearTransform(voxelSize=vox)
    T.postTranslate(tuple(float(v) for v in lo))
    g.transform = T
    g.gridClass = vdb.GridClass.LEVEL_SET
    P, tri, quad = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    F = np.concatenate([np.asarray(quad, np.int64).reshape(-1, 4), np.asarray(tri, np.int64).reshape(-1, 3)[:, [0, 1, 2, 2]]])
    P = np.asarray(P, float)
    if len(F):                                                              # outward faces: the lowest point must look down
        f = F[np.argmin(P[F].mean(1)[:, 2])]
        if np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])[2] > 0:
            F = np.where(F[:, 2:3] == F[:, 3:4], F[:, [2, 1, 0, 0]], F[:, ::-1])
    return P, F


def normals(P, F):
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    N = np.zeros_like(P)
    for i in range(3):
        for a in range(3):
            N[:, a] += np.bincount(F[:, i], n[:, a], len(P))
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def lamplight(X, N, lamps, size, rgb, reach=1.1):
    """(n, 3): the light that small lamps throw on points X with normals N (None: from all sides). Baked, so it costs nothing and cannot flicker."""
    out = np.zeros((len(X), 3), np.float32)
    cell = np.floor(X / reach).astype(np.int64)
    key = lambda c: (c[..., 0] + 512) * 1048576 + (c[..., 1] + 512) * 1024 + c[..., 2] + 512
    k = key(cell)
    order = np.argsort(k)
    ks = k[order]
    off = np.array([(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)])
    for p, s, col in zip(lamps, size, rgb):
        near = key(np.floor(p / reach).astype(np.int64) + off)
        a, b = np.searchsorted(ks, near), np.searchsorted(ks, near, "right")
        i = np.concatenate([order[u:v] for u, v in zip(a, b)])
        if not len(i):
            continue
        D = p - X[i]
        d2 = (D * D).sum(1)
        ok = d2 < reach * reach
        i, D, d2 = i[ok], D[ok], d2[ok]
        e = s * s / (d2 + 0.6 * s * s) * (1 - d2 / reach ** 2) ** 2
        if N is not None:
            e = e * np.clip(0.25 + 0.75 * (N[i] * D).sum(1) / np.sqrt(d2 + 1e-9), 0, 1)
        out[i] += (e[:, None] * col).astype(np.float32)
    return out


def hollows(P, F, rounds=7, depth=0.0045):
    """(n,) 0..1: how deep a point lies in a crease between lumps (1) or not at all (0). The mesh is smoothed a few times; where the smooth surface lies above the real one there is a hollow."""
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])
    E = E[E[:, 0] != E[:, 1]]
    a, b = np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]]
    k = np.maximum(np.bincount(a, minlength=len(P)), 1).astype(float)
    Q = np.asarray(P, float).copy()
    for _ in range(rounds):
        Q = 0.35 * Q + 0.65 * np.stack([np.bincount(a, Q[b, i], len(P)) for i in range(3)], 1) / k[:, None]
    return np.clip(((Q - P) * normals(P, F)).sum(1) / depth, 0, 1).astype("f4")


def crumbs(P, F, much, n, seed=5, size=(0.004, 0.016), free=None):
    """(V, F, at): small lumps that lie on a snow surface, many low mounds and a few large ones. much: weight per face (0 = none); at: number of the surface point each vertex belongs to, for its light.
    free(points) -> bool: where one may lie."""
    rng = np.random.default_rng(seed)
    A_, B_, C_, D_ = (P[F[:, i]] for i in range(4))
    N = np.cross(C_ - A_, D_ - B_)
    area = 0.5 * np.linalg.norm(N, axis=1)
    N = N / np.maximum(2 * area, 1e-12)[:, None]
    w = area * much * np.clip((N[:, 2] - 0.15) / 0.4, 0, 1)
    if w.sum() <= 0:
        return np.zeros((0, 3)), np.zeros((0, 4), int), np.zeros(0, int)
    f = rng.choice(len(F), n, p=w / w.sum())
    u, v = rng.random((2, n, 1))
    X = (A_[f] * (1 - u) + B_[f] * u) * (1 - v) + (D_[f] * (1 - u) + C_[f] * u) * v
    r = size[0] + (size[1] - size[0]) * rng.random(n) ** 3.2
    if free is not None:
        ok = free(X)
        f, X, r = f[ok], X[ok], r[ok]
    n = len(X)
    t = np.linspace(0, 2 * np.pi, 6, endpoint=False)                                      # six sides, two rings and a top: 13 points
    base = np.concatenate([np.column_stack([np.cos(t), np.sin(t), 0 * t - 0.35]), np.column_stack([0.78 * np.cos(t + 0.5), 0.78 * np.sin(t + 0.5), 0 * t + 0.42]), [(0, 0, 0.85)]])
    a = rng.uniform(0, 2 * np.pi, n)
    c, s = np.cos(a)[:, None], np.sin(a)[:, None]
    J = base[None] * (1 + rng.uniform(-0.26, 0.26, (n, 13, 1)))
    J = J * np.stack([rng.uniform(0.8, 1.25, n), rng.uniform(0.8, 1.2, n), rng.uniform(0.6, 1.0, n)], 1)[:, None]
    V = X[:, None] + r[:, None, None] * np.stack([J[..., 0] * c - J[..., 1] * s, J[..., 0] * s + J[..., 1] * c, J[..., 2]], -1)
    i = np.arange(6)
    G = np.concatenate([np.stack([i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6], 1), np.stack([i + 6, (i + 1) % 6 + 6, 0 * i + 12, 0 * i + 12], 1)])
    return V.reshape(-1, 3), (G[None] + 13 * np.arange(n)[:, None, None]).reshape(-1, 4), np.repeat(F[f, 0], 13)
