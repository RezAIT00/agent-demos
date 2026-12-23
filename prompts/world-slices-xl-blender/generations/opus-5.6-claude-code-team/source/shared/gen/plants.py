"""Small plants made of real blades: crop, reed, rice, grass patches. Used by jp and eg."""
from a2lib import *
from veg_mats import leaf
def blades(rng, base, h, w, lean, segs=2, aim=None):
    """base (n,3), h (n,), w (n,), lean (n,) outward bend. returns verts, tris, per-vertex random"""
    n = len(base); a = rng.random(n) * 6.283 if aim is None else aim; o = np.stack([np.cos(a), np.sin(a), a * 0], 1); s = np.stack([-np.sin(a), np.cos(a), a * 0], 1); L = []
    for k in range(segs + 1):
        t = k / segs; c = base + np.array([0, 0, 1.]) * (h * (t - .22 * lean * t * t))[:, None] + o * (h * lean * t ** 1.8)[:, None]; ww = w * (1 - t) ** .6 * .5 if k < segs else w * 0
        L += [c - s * ww[:, None], c + s * ww[:, None]] if k < segs else [c]
    V = np.stack(L, 1); m = V.shape[1]; T = [[2 * k, 2 * k + 1, 2 * k + 3] for k in range(segs - 1)] + [[2 * k, 2 * k + 3, 2 * k + 2] for k in range(segs - 1)] + [[2 * segs - 2, 2 * segs - 1, 2 * segs]]
    return V.reshape(-1, 3), (np.arange(n)[:, None, None] * m + np.array(T)).reshape(-1, 3), np.repeat(rng.random(n), m), np.tile(np.r_[np.repeat(np.arange(segs) / segs, 2), 1.], n)
def patch(name, coll, m, rng, pts, h, w, lean, per=1, spread=.03, segs=2, hv=.25):
    n = len(pts) * per; b = np.repeat(np.asarray(pts, float), per, 0); b = np.c_[b + rng.normal(0, spread, (n, 2)), np.full(n, -.03)]; v, t, r, d = blades(rng, b, h * rng.uniform(1 - hv, 1 + hv, n), np.full(n, w), lean * rng.uniform(.3, 1.3, n), segs)
    return mesh(name, v, t, None, None, {"leaf_t": r, "leaf_d": d}, None, [m], coll=coll)
def rows(rng, L, pitch, step, jit=.02):
    x, y = np.meshgrid(np.arange(-L / 2 + pitch / 2, L / 2, pitch), np.arange(-L / 2 + step / 2, L / 2, step)); return np.stack([x.ravel(), y.ravel()], 1) + rng.normal(0, jit, (x.size, 2))
def source(name): c = bpy.data.collections.new(name); return c
