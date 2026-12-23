"""Core crust relief (system Python, numba): icosphere-like shell with broken plates. -> cache/core.npz (unit = metres, radius 45)."""
import os, numpy as np, time
from numba import njit, prange
from clouds_gen import h3, vn3, fbm3, CACHE
R = 45.


@njit(cache=True)
def edge(x, y, z, s):
    """Voronoi: distance to the nearest cell border, plus the cell's own random number."""
    ix, iy, iz = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); m = 9.; bx = by = bz = 0.; bid = 0.
    for k in range(-1, 2):
        for j in range(-1, 2):
            for i in range(-1, 2):
                a, b, c = ix + i, iy + j, iz + k
                dx, dy, dz = a + h3(a, b, c, s) - x, b + h3(a, b, c, s + 1) - y, c + h3(a, b, c, s + 2) - z
                d = dx * dx + dy * dy + dz * dz
                if d < m: m, bx, by, bz, bid = d, dx, dy, dz, h3(a, b, c, s + 5)
    e = 9.
    for k in range(-2, 3):
        for j in range(-2, 3):
            for i in range(-2, 3):
                a, b, c = ix + i, iy + j, iz + k
                dx, dy, dz = a + h3(a, b, c, s) - x, b + h3(a, b, c, s + 1) - y, c + h3(a, b, c, s + 2) - z
                ux, uy, uz = dx - bx, dy - by, dz - bz; l = np.sqrt(ux * ux + uy * uy + uz * uz)
                if l > 1e-5: e = min(e, ((dx + bx) * ux + (dy + by) * uy + (dz + bz) * uz) / (2 * l))
    return e, bid


@njit(parallel=True, cache=True)
def relief(v):
    n = len(v); o = np.empty_like(v); c1 = np.empty(n, np.float32); c2 = np.empty(n, np.float32); hot = np.empty(n, np.float32)
    for i in prange(n):
        x, y, z = v[i]
        wx = x + .16 * fbm3(x * 2.2, y * 2.2, z * 2.2, 4, 3); wy = y + .16 * fbm3(x * 2.2, y * 2.2, z * 2.2, 4, 4); wz = z + .16 * fbm3(x * 2.2, y * 2.2, z * 2.2, 4, 5)
        a, ida = edge(wx * 3.1, wy * 3.1, wz * 3.1, 11)
        jx, jy, jz = wx + .03 * fbm3(x * 11, y * 11, z * 11, 3, 6), wy + .03 * fbm3(x * 11, y * 11, z * 11, 3, 7), wz + .03 * fbm3(x * 11, y * 11, z * 11, 3, 8)
        b, idb = edge(jx * 9.5, jy * 9.5, jz * 9.5, 23)
        up = min(1., max(0., fbm3(x * 1.5, y * 1.5, z * 1.5, 3, 31) * 2.6 + .35))        # upwellings, where the crust is thin
        ra, rb = min(1., a / .10) ** .6, min(1., b / .12) ** .6
        h = -1.9 + 2.3 * ra * (.6 + .8 * ida) + 1.0 * rb * (.3 + idb) * ra * (1 - .7 * up) + 1.1 * fbm3(x * 14, y * 14, z * 14, 5, 41) * ra
        rope = 1 - abs(fbm3(wx * 30, wy * 12, wz * 30, 3, 51)) * 2                          # ropy pahoehoe folds
        h += .35 * rope * ra * (1 - up * .5)
        s = 1 + h / 45.
        o[i, 0], o[i, 1], o[i, 2] = x * s * 45, y * s * 45, z * s * 45
        c1[i], c2[i], hot[i] = a, b, up
    return o, c1, c2, hot


if __name__ == "__main__":
    t = time.time(); N = 440                                                                # cube sphere: even quads, no poles
    u = np.tan((np.linspace(0, 1, N + 1) - .5) * np.pi / 2); U, V = np.meshgrid(u, u, indexing="ij"); O = np.ones_like(U)
    F = [(O, U, V), (-O, V, U), (V, O, U), (U, -O, V), (U, V, O), (V, U, -O)]
    v = np.concatenate([np.stack(f, -1).reshape(-1, 3) for f in F]); v /= np.linalg.norm(v, axis=1)[:, None]
    k = np.arange((N + 1) * N).reshape(N, N + 1)[:, :-1].ravel(); q = np.stack([k, k + N + 1, k + N + 2, k + 1], 1)
    f = np.concatenate([q + i * (N + 1) ** 2 for i in range(6)])
    o, c1, c2, hot = relief(v)
    key = np.unique(np.round(v * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)      # weld the cube seams
    np.savez(os.path.join(CACHE, "core.npz"), v=o[key[1]].astype(np.float32), f=key[2].ravel()[f].astype(np.int32), c1=c1[key[1]], c2=c2[key[1]], hot=hot[key[1]])
    print("core", len(key[1]), "verts", round(time.time() - t, 1), "s")
