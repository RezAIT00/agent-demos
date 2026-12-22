"""Builds the trade-wind cumulus patches (soft, eroded density) that cloudmarch.py renders -> lead/cache/clouds/patches3.npz
Blender's python (it has numba in lead/pylib): python lead/make_clouds.py"""
import os, sys, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cloudmarch as M
import numpy as np, numba as nb
VOX = 15.0


@nb.njit(parallel=True, fastmath=True, cache=True)
def dens(B, n, nz, vox, n1, n2, n3, sx, sy):
    o = np.zeros((n, n, nz), np.uint8)
    for i in nb.prange(n):
        for j in range(n):
            x, y = (i + .5) * vox, (j + .5) * vox
            wx = x + 260 * (M.wrap(n1, x / 1500 + sx, y / 1500 + sy, .13) - .42); wy = y + 260 * (M.wrap(n1, x / 1500 + sx, y / 1500 + sy, .63) - .42)
            top, u = 0.0, 0.0
            for b in range(B.shape[0]):
                q = ((wx - B[b, 0]) ** 2 + (wy - B[b, 1]) ** 2) / B[b, 2] ** 2
                if q < 1:
                    top = max(top, B[b, 3] * (1 - q) ** .55); u = max(u, 1 - np.sqrt(q))
            if top <= 0: continue
            lo = 45 + 40 * M.wrap(n2, x / 640 + sx, y / 640 + sy, .4)
            for k in range(nz):
                z = (k + .5) * vox
                e = min(min((z - lo) / 45.0, (top + lo - z) / (0.40 * top + 50.0)), u * 4.0)
                if e <= -.5: continue
                e = min(e, 1.15)
                a, c, d = x + sx * 3000, y + sy * 3000, z
                f = (0.52 * (M.wrap(n1, a / 1000, c / 1000, d / 1000) - .42) + 0.40 * (M.wrap(n2, a / 430, c / 430, d / 430) - .42)
                     + 0.27 * (M.wrap(n3, a / 190, c / 190, d / 190) - .42) + 0.17 * (M.wrap(n3, a / 95 + .3, c / 95, d / 95) - .42))
                v = (e - .55 + 2.1 * f) / .62
                v = min(max(v, 0.0), 1.0)
                o[i, j, k] = int(255 * v * v * (3 - 2 * v) * min(1.0, (nz - 1 - k) / 4.0))
    return o


if __name__ == "__main__":
    N = []
    for c, sd in ((5, 1), (6, 2), (7, 3)):
        r = np.random.default_rng(sd); N.append(M._worleyp(r.random((c, c, c, 3)).astype(np.float32), c, 128))
    out = {}; r = np.random.default_rng(77)
    kinds = [("humilis", 4500), ("group", 4500), ("tower", 3600), ("street", 5400), ("wisps", 3600)]
    for i, (k, size) in enumerate(kinds):
        n = int(size / VOX); B = []
        def blob(x, y, a, h): B.append((min(max(x, a * 1.05), size - a * 1.05), min(max(y, a * 1.05), size - a * 1.05), a, h))
        if k in ("humilis", "wisps"):
            for _ in range(5 if k == "humilis" else 3):
                cx, cy = r.uniform(.2, .8, 2) * size
                for _ in range(r.integers(3, 8)):
                    a = r.uniform(130, 330) * (1 if k == "humilis" else .75); blob(cx + r.normal() * 420, cy + r.normal() * 420, a, a * r.uniform(.5, 1.0))
        elif k == "group":
            for cx, cy, m, big in ((.36, .42, 9, 620), (.66, .62, 7, 480), (.72, .25, 4, 260)):
                for q in range(m):
                    a = big * r.uniform(.35, 1.0) * (1 if q else 1.1); blob(cx * size + r.normal() * big * .9, cy * size + r.normal() * big * .9, a, a * r.uniform(.7, 1.25))
        elif k == "tower":
            for q in range(10):
                a = 640 * (1 if q == 0 else r.uniform(.25, .7)); d = 0 if q == 0 else 620; blob(size / 2 + r.normal() * d, size / 2 + r.normal() * d, a, 1050 if q == 0 else a * r.uniform(.7, 1.4))
        else:
            for q in range(17):
                x = r.uniform(.06, .94) * size; a = r.uniform(150, 430); blob(x, size / 2 + 260 * math.sin(x / 700) + r.normal() * 230, a, a * r.uniform(.6, 1.15))
        t = time.time(); d = dens(np.array(B), n, 88, VOX, *N, r.random(), r.random())
        o = np.argwhere(d > 2); a, b = np.maximum(o.min(0) - 2, 0), o.max(0) + 3; d = d[a[0]:b[0], a[1]:b[1], a[2]:b[2]]
        out[f"d{i}"] = d; print(k, d.shape, round(float((d > 2).mean()), 3), round(time.time() - t, 1), "s", flush=True)
    np.savez_compressed(os.path.join(HERE, "cache", "clouds", "patches3.npz"), n=len(kinds), vox=np.full(len(kinds), VOX), **out)
