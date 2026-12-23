"""polygon distance fields, polylines, camera paths (numpy)"""
import numpy as np, math

def _seg_all(x, y, P):
    d = np.full(x.shape, 1e18); s = np.zeros(x.shape); acc = 0.0
    for (ax, ay), (bx, by) in zip(P[:-1], P[1:]):
        vx, vy = bx-ax, by-ay; L2 = vx*vx+vy*vy; t = np.clip(((x-ax)*vx + (y-ay)*vy)/max(L2, 1e-9), 0, 1); q = (x-ax-t*vx)**2 + (y-ay-t*vy)**2
        m = q < d; d = np.where(m, q, d); L = math.sqrt(L2); s = np.where(m, acc + t*L, s); acc += L
    return d, s

def seg_dist(x, y, P, closed=False, group=10):
    """distance to polyline, and arc length of the nearest point. groups of segments whose bounding box is already further than the best hit are skipped, the result is exact"""
    P = np.asarray(P, float); Q = np.vstack([P, P[:1]]) if closed else P; x, y = np.asarray(x, float), np.asarray(y, float)
    if len(Q) <= 24 or x.size < 2000: d, s = _seg_all(x, y, Q); return np.sqrt(d), s
    sh = x.shape; x, y = x.ravel(), y.ravel(); d = np.full(x.size, 1e18); s = np.zeros(x.size); acc = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
    for vx, vy in Q[::max(1, len(Q)//14)]: d = np.minimum(d, (x-vx)**2 + (y-vy)**2 + 1e-6)
    for i in range(0, len(Q)-1, group):
        G = Q[i:i+group+1]; lo, hi = G.min(0), G.max(0); lb = np.maximum(np.maximum(lo[0]-x, x-hi[0]), 0)**2 + np.maximum(np.maximum(lo[1]-y, y-hi[1]), 0)**2; k = np.flatnonzero(lb <= d)
        if len(k): dd, ss = _seg_all(x[k], y[k], G); m = dd <= d[k]; j = k[m]; d[j] = dd[m]; s[j] = ss[m] + acc[i]
    return np.sqrt(d).reshape(sh), s.reshape(sh)

def inside(x, y, P):
    P = np.asarray(P, float); c = np.zeros(x.shape, bool); j = len(P)-1
    for i in range(len(P)):
        xi, yi, xj, yj = *P[i], *P[j]
        with np.errstate(divide="ignore", invalid="ignore"): c ^= ((yi > y) != (yj > y)) & (x < (xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)
        j = i
    return c

def sdf(x, y, P):
    d, _ = seg_dist(x, y, P, True); return np.where(inside(x, y, P), -d, d)      # negative inside

def catmull(P, n=16):
    P = np.asarray(P, float); Q = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(Q)-2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i-1], Q[i], Q[i+1], Q[i+2]
        out.append(.5*((2*b) + (-a+c)*t + (2*a-5*b+4*c-d)*t**2 + (-a+3*b-3*c+d)*t**3))
    return np.vstack([np.concatenate(out), P[-1:]])

def resample(P, step):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.linspace(0, d[-1], max(2, int(d[-1]/step)+1))
    return np.stack([np.interp(s, d, P[:, k]) for k in range(P.shape[1])], 1), s

def at_len(P, s):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return np.stack([np.interp(s, d, P[:, k]) for k in range(P.shape[1])], -1)

def bilinear(A, u, v):
    h, w = A.shape; u, v = np.clip(u, 0, w-1.001), np.clip(v, 0, h-1.001); i, j = u.astype(int), v.astype(int); f, g = u-i, v-j
    return (A[j, i]*(1-f) + A[j, i+1]*f)*(1-g) + (A[j+1, i]*(1-f) + A[j+1, i+1]*f)*g
