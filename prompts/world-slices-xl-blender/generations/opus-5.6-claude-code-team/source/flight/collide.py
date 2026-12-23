"""Do two countries ever run into each other? Solid = land with everything on it down to the slab's underside. mats(f) -> 8 matrices. worst(mats, frames) -> depth in metres that points of one country sit inside another."""
import os, sys, numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import soft
T = np.tan(np.pi / 8); G = 12.; NX, NY = 90, 102
def depth(r): return np.interp(r, [60, 300, 600, 900, 1100, 1200], [440, 425, 350, 240, 165, 120])
_S = None
def solids():
    global _S
    if _S is None:
        P, N, C, E, K = soft.world(1); _S = []; rng = np.random.default_rng(0)
        for k in range(8):
            p = P[K == k]; ins = np.abs(p[:, 0]) < p[:, 1] * T + 3; p = p[ins & (p[:, 1] < 1210) & (p[:, 1] > 40)]; H = np.full((NX, NY), -999.); ix, iy = ((p[:, 0] + 540) / G).astype(int).clip(0, NX - 1), (p[:, 1] / G).astype(int).clip(0, NY - 1); np.maximum.at(H, (ix, iy), p[:, 2])
            up = p[p[:, 2] > -30]; hi = up[up[:, 2] > 25]; s = np.vstack([up[rng.integers(0, len(up), 14000)], hi[rng.integers(0, len(hi), 9000)] if len(hi) else up[:1], p[rng.integers(0, len(p), 6000)]]); r = np.sqrt(rng.uniform(60 ** 2, 1200 ** 2, 7000)); a = rng.uniform(-1, 1, 7000) * np.pi / 8; q = np.stack([r * np.sin(a), r * np.cos(a), -depth(r) * rng.uniform(.0, 1, 7000)], 1); e = np.sign(a) * np.pi / 8; q[:4000] = np.stack([r * np.sin(e), r * np.cos(e), -depth(r) * rng.uniform(0, 1, 7000)], 1)[:4000]
            _S.append((np.vstack([s, q]).astype(float), H))
    return _S
def inside(p, H):
    """depth of points p (wedge space) inside the solid with top map H: distance to the nearest way out, 0 if outside"""
    r = np.hypot(p[:, 0], p[:, 1]); side = (p[:, 1] * T - np.abs(p[:, 0])) * np.cos(np.pi / 8); ix, iy = ((p[:, 0] + 540) / G).astype(int), (p[:, 1] / G).astype(int); ok = (side > 0) & (r > 60) & (r < 1200) & (ix >= 0) & (ix < NX) & (iy >= 0) & (iy < NY); top = np.full(len(p), -999.); top[ok] = H[ix[ok], iy[ok]]
    return np.where(ok, np.minimum.reduce([side, r - 60, 1200 - r, np.maximum(top - p[:, 2], 0), np.maximum(p[:, 2] + depth(r), 0)]), 0.).clip(0)
def worst(mats, frames):
    S = solids(); out = []
    for f in frames:
        M = mats(f); I = [np.linalg.inv(m) for m in M]; w = [(0., "")]
        for i in range(8):
            q = S[i][0] @ M[i][:3, :3].T + M[i][:3, 3]
            for j in range(8):
                if i == j: continue
                d = inside(q @ I[j][:3, :3].T + I[j][:3, 3], S[j][1]); a = d.argmax()
                if d[a] > w[0][0]: w = [(float(d[a]), f"{soft.CODES[i]} in {soft.CODES[j]} at {S[i][0][a].round().astype(int).tolist()}")]
        out.append((f, round(w[0][0], 1), w[0][1]))
    return out
