"""Broken-off islets (system Python, numba): turf or rock top, torn tapering body, crumbs drifting round it. Unit size: radius about 1, top at z = 0.  -> cache/islets.npz"""
import os, sys, time, math, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
from under_gen import carve, sphere
from clouds_gen import fbm3, CACHE
from numba import njit, prange


@njit(parallel=True, cache=True)
def shape(v, seed, crag, deep):
    """Flatten the upper half to rolling ground with a few crags, stretch the lower half into roots of rock."""
    o = np.empty_like(v); q = seed * 3.7
    for i in prange(len(v)):
        x, y, z = v[i]; r = np.sqrt(x * x + y * y)
        t = .055 * fbm3(x * 1.7 + q, y * 1.7, .5, 3, 5) + .022 * fbm3(x * 6 + q, y * 6, .5, 4, 9) + crag * max(0., fbm3(x * 2.1 - q, y * 2.1, 2.5, 4, 61) * 2.2 - .15) - .10 * max(0., r - .55) ** 1.5
        zz = z - .12
        if zz > t: zz = t + (zz - t) * .05
        if zz < 0: s = 1 + deep * (.55 + .9 * max(0., fbm3(x * 2.3 + q, y * 2.3, .1, 3, 71) + .35)) * min(1., -zz * 2.2); zz *= s
        o[i, 0], o[i, 1], o[i, 2] = x, y, zz
    return o


if __name__ == "__main__":
    T = time.time(); out = {}; d, f = sphere(62); d2, f2 = sphere(7); g = np.random.default_rng(4)
    for k, (crag, deep, blunt) in enumerate(((.05, .9, .62), (.30, .6, .50), (.10, 1.3, .72), (.45, .8, .55), (.02, .7, .45), (.16, 1.0, .66), (.08, .5, .40))):
        v = shape(carve(d, blunt, float(301 + 7 * k)), float(k + 1), crag, deep); r = np.percentile(np.hypot(v[:, 0], v[:, 1]), 96); v /= r; out[f"v{k}"] = v.astype(np.float32); V, Fc, n = [], [], 0
        for j in range(26):                                                            # crumbs hang close below and beside the body, like a frozen break-up
            s = float(np.clip(g.lognormal(-3.1, .55), .018, .16)); a = g.uniform(0, 6.283); rr = g.uniform(.75, 1.75); c = np.array([math.cos(a) * rr, math.sin(a) * rr, -g.uniform(.05, 1.5) * (1.1 - .3 * rr)]); w = carve(d2, g.uniform(.1, .5), float(j + 40 * k)); w = w @ np.linalg.qr(g.normal(size=(3, 3)))[0].T
            V.append(w * s * g.uniform(.7, 1.3, 3) + c); Fc.append(f2 + n); n += len(w)
        out[f"c{k}"] = np.vstack(V).astype(np.float32); out[f"cf{k}"] = np.vstack(Fc).astype(np.int32); print("islet", k, "z", v[:, 2].min().round(2), v[:, 2].max().round(2), flush=True)
    out["f"] = f.astype(np.int32); np.savez(os.path.join(CACHE, "islets.npz"), **out); print(len(f), "quads each", round(time.time() - T, 1), "s")
