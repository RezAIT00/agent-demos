"""Pure numpy terrain helpers (works in system Python and in Blender)."""
import math, os, numpy as np
R, R_IN, HALF = 1200., 60., math.radians(22.5)
def _h(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF).astype(np.float32) / 65535.
def noise(x, y, seed=0):
    x, y = np.asarray(x, np.float64), np.asarray(y, np.float64); x, y = np.broadcast_arrays(x, y)
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); fx, fy = (x - ix).astype(np.float32), (y - iy).astype(np.float32)
    ux, uy = fx**3 * (fx * (fx * 6 - 15) + 10), fy**3 * (fy * (fy * 6 - 15) + 10)
    def g(i, j):
        a = _h(ix + i, iy + j, seed) * 2 * np.pi; return np.cos(a) * (fx - i) + np.sin(a) * (fy - j)
    a, b, c, d = g(0, 0), g(1, 0), g(0, 1), g(1, 1)
    return 1.5 * ((a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy)
def fbm(x, y, o=5, seed=0, gain=.5, lac=2.03, ridged=False):
    s, amp, tot = 0., 1., 0.
    for i in range(o):
        n = noise(x, y, seed + i * 17); s = s + amp * ((1 - 2 * np.abs(n)) if ridged else n); tot += amp; amp *= gain
        x, y = np.asarray(x) * lac + 13.7, np.asarray(y) * lac - 7.3
    return s / tot
def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def edge(x, y):
    """metres to the nearest radial cut (positive inside)"""
    return np.minimum(y * math.sin(HALF) + x * math.cos(HALF), y * math.sin(HALF) - x * math.cos(HALF))
def spline(P, n=400):
    """centripetal-ish Catmull-Rom through P (k,d) -> (n,d) evenly spaced by arc length"""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    o = np.vstack(out + [P[-1:]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]; u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, o[:, k]) for k in range(o.shape[1])], 1)
def polydist(x, y, L):
    """distance, signed side and arc position of points to polyline L (n,2+). chunk friendly"""
    x, y = np.asarray(x, float), np.asarray(y, float); shp = x.shape; p = np.stack([x.ravel(), y.ravel()], 1)
    best = np.full(len(p), 1e18); side = np.zeros(len(p)); arc = np.zeros(len(p)); s0 = 0.
    for a, b in zip(L[:-1, :2], L[1:, :2]):
        d = b - a; l2 = d @ d; l = math.sqrt(l2); q = p - a; t = np.clip((q @ d) / l2, 0, 1); e = q - t[:, None] * d; dd = (e * e).sum(1); m = dd < best
        best[m] = dd[m]; side[m] = (d[0] * q[m, 1] - d[1] * q[m, 0]) / l; arc[m] = s0 + t[m] * l; s0 += l
    return np.sqrt(best).reshape(shp), side.reshape(shp), arc.reshape(shp)
def poisson(rng, n, box, dmin, ok=None, tries=8):
    """grid-hash dart throwing. dmin scalar or f(x, y)"""
    x0, y0, x1, y1 = box; dm = dmin if np.isscalar(dmin) else None; cell = (dm or 3.) / 1.4142; H = {}; out = []
    c = np.stack([rng.uniform(x0, x1, n * tries), rng.uniform(y0, y1, n * tries)], 1)
    if ok is not None: c = c[ok(c[:, 0], c[:, 1])]
    ds = np.full(len(c), dm) if dm else dmin(c[:, 0], c[:, 1])
    for (x, y), d in zip(c, ds):
        i, j = int(x // cell), int(y // cell); k = int(d // cell) + 1; hit = False
        for a in range(i - k, i + k + 1):
            for b in range(j - k, j + k + 1):
                for (u, v) in H.get((a, b), ()):
                    if (u - x) ** 2 + (v - y) ** 2 < d * d: hit = True; break
                if hit: break
            if hit: break
        if not hit:
            H.setdefault((i, j), []).append((x, y)); out.append((x, y))
            if len(out) >= n: break
    return np.array(out).reshape(-1, 2)
def cached(tag, src, fn, folder):
    """np cache keyed by the source text of `src` file"""
    import hashlib
    k = hashlib.md5(open(src, "rb").read() + tag.encode()).hexdigest()[:12]; f = f"{folder}/cache_{tag}_{k}.npz"
    if os.path.exists(f): return dict(np.load(f))
    d = fn()
    for o in os.listdir(folder):
        if o.startswith(f"cache_{tag}_"): os.remove(f"{folder}/{o}")
    np.savez(f, **d); return d
def near(x, y, L, r):
    """True for points that may lie within r of polyline L (coarse, never misses one): saves polydist most of its work"""
    x, y = np.asarray(x, float), np.asarray(y, float); L = np.asarray(L, float)[:, :2]; a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; s = np.linspace(0, a[-1], int(a[-1] / (r * .5)) + 2); P = np.stack([np.interp(s, a, L[:, k]) for k in (0, 1)], 1); lo = P.min(0) - 3 * r; n = np.ceil((P.max(0) + 3 * r - lo) / r).astype(int) + 1; G = np.zeros(n, bool); c = ((P - lo) / r).astype(int)
    for i in (-2, -1, 0, 1, 2):
        for j in (-2, -1, 0, 1, 2): G[c[:, 0] + i, c[:, 1] + j] = True
    i, j = np.floor((x - lo[0]) / r), np.floor((y - lo[1]) / r); ok = (i >= 0) & (j >= 0) & (i < n[0]) & (j < n[1]); return ok & G[np.clip(i, 0, n[0] - 1).astype(int), np.clip(j, 0, n[1] - 1).astype(int)]
def polynear(x, y, L, r):
    """(distance, arc) like polydist, but only within r; 1e3 elsewhere"""
    x, y = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float)); d, s = np.full(x.shape, 1e3), np.zeros(x.shape); m = near(x, y, L, r)
    if m.any(): d[m], _, s[m] = polydist(x[m], y[m], np.asarray(L))
    return d, s
def rect_d(x, y, cx, cy, hx, hy, a=0.):
    """distance to a turned rectangle, negative inside"""
    c, s = math.cos(a), math.sin(a); u, v = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c; return np.maximum(np.abs(u) - hx, np.abs(v) - hy)
def resample(P, step=2.5):
    c = spline(P, 60 * len(P)); a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; s = np.linspace(0, a[-1], max(3, int(a[-1] / step) + 1)); return np.stack([np.interp(s, a, c[:, k]) for k in range(c.shape[1])], 1)
