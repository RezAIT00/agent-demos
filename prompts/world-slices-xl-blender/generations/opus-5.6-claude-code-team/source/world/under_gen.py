"""Undersides (system Python, numba): torn rock masses, ledges, hanging roots, for one wedge in its local frame, two variants.
-> cache/under_a.npz, under_b.npz"""
import os, sys, types, time, math
import numpy as np
from numba import njit, prange
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(os.path.dirname(H), "lib")]
for m in ("bpy", "mathutils"): sys.modules[m] = types.ModuleType(m)                     # the wedge maths is plain numpy
sys.modules["mathutils"].Matrix = sys.modules["mathutils"].Vector = object
import wedge as wd
from clouds_gen import fbm3, CACHE
from core_gen import edge
from clouds_gen import h3
HALF = math.radians(22.5)


@njit(cache=True)
def shard(x, y, z, s):
    """Fractured rock: every Voronoi cell is a tilted, shifted plane. Returns its height at the point and the distance to the crack."""
    ix, iy, iz = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); m = m2 = 9.; h = 0.
    for k in range(-1, 2):
        for j in range(-1, 2):
            for i in range(-1, 2):
                a, b, c = ix + i, iy + j, iz + k
                dx, dy, dz = a + h3(a, b, c, s) - x, b + h3(a, b, c, s + 1) - y, c + h3(a, b, c, s + 2) - z; d = dx * dx + dy * dy + dz * dz
                if d < m: m2 = m; m = d; h = -(dx * (h3(a, b, c, s + 3) - .5) + dy * (h3(a, b, c, s + 4) - .5) + dz * (h3(a, b, c, s + 5) - .5)) * 1.6 + (h3(a, b, c, s + 6) - .5) * .8
                elif d < m2: m2 = d
    return h, np.sqrt(m2) - np.sqrt(m)


@njit(parallel=True, cache=True)
def carve(d, blunt, seed):
    """Unit directions -> a hanging torn block: a broken polyhedron, fractured at three scales, with bedding ledges. Top at about z = +0.5, tip near z = -1."""
    n = len(d); o = np.empty_like(d); q = seed * 7.31; K = 15; N = np.empty((K, 4))
    for k in range(K):                                                                  # random fracture planes
        a, c = 6.2832 * h3(k, int(seed), 1, 91), 2 * h3(k, int(seed), 2, 92) - 1; r = np.sqrt(max(0., 1 - c * c)); N[k] = (r * np.cos(a), r * np.sin(a), c, .62 + .5 * h3(k, int(seed), 3, 93))
    for i in prange(n):
        x, y, z = d[i]; r = 1.25
        for k in range(K):
            c = x * N[k, 0] + y * N[k, 1] + z * N[k, 2]
            if c > .02: r = min(r, N[k, 3] / c)
        px, py, pz = x * r * .8, y * r * .8, z * r
        taper = max(0., -pz); s = 1 - blunt * taper; px *= s; py *= s
        wx, wy, wz = px + q + .10 * fbm3(px * 3 + q, py * 3, pz * 3, 3, 5), py - q + .10 * fbm3(px * 3 + q, py * 3, pz * 3, 3, 6), pz * .8 + q
        h1, e1 = shard(wx * 2.6, wy * 2.6, wz * 2.6, 13); h2, e2 = shard(wx * 6.5, wy * 6.5, wz * 9., 29); h4, e4 = shard(wx * 17, wy * 17, wz * 24, 47)
        t = (pz + .12 * px + .05 * fbm3(px * 2 + q, py * 2, 0., 3, 8)) * 8.5; led = t - np.floor(t)            # bedding: each bed overhangs the next
        g = .26 * h1 + .11 * h2 + .042 * h4 + .055 * (led - .5) - .05 * np.exp(-e1 * 16) - .022 * np.exp(-e2 * 13) + .02 * fbm3(wx * 22, wy * 22, wz * 22, 4, 23)
        o[i, 0], o[i, 1], o[i, 2] = px + x * g, py + y * g, pz + z * g * .8
    return o


@njit(parallel=True, cache=True)
def crust(R, Z, seed):
    """Height of the torn crust over a cut face near the tip: metres above the clean cut, negative where the cut shows."""
    o = np.empty_like(R)
    for i in prange(R.shape[0]):
        for j in range(R.shape[1]):
            r, z = R[i, j], Z[i, j]; wx, wz = r + 5 * fbm3(r / 22, z / 22, seed, 3, 5), z + 5 * fbm3(r / 22, z / 22, seed, 3, 6)
            h1, e1 = shard(wx / 19, wz / 14, seed, 13); h2, e2 = shard(wx / 7., wz / 4.6, seed, 29); h3_, e3 = shard(wx / 2.6, wz / 1.8, seed, 47); t = (wz + .2 * wx) / 9.; led = t - np.floor(t)
            lift = 4.2 - 9.5 * max(0., (r - 74 - 26 * fbm3(r / 60, z / 48, seed + 3, 4, 8)) / 82) ** 1.1 - 6 * max(0., (z + 22) / 13)
            o[i, j] = min(10., lift + 5.2 * h1 + 2. * h2 + .75 * h3_ + 1.1 * (led - .5) - 1.1 * np.exp(-e1 * 14) - .45 * np.exp(-e2 * 12) + 2.2 * fbm3(r / 30, z / 30, seed, 4, 9))
    return o


def sphere(N):
    u = np.tan((np.linspace(0, 1, N + 1) - .5) * np.pi / 2); U, V = np.meshgrid(u, u, indexing="ij"); O = np.ones_like(U)
    v = np.concatenate([np.stack(f, -1).reshape(-1, 3) for f in [(O, U, V), (-O, V, U), (V, O, U), (U, -O, V), (U, V, O), (V, U, -O)]]); v /= np.linalg.norm(v, axis=1)[:, None]
    k = np.arange((N + 1) * N).reshape(N, N + 1)[:, :-1].ravel(); q = np.stack([k, k + N + 1, k + N + 2, k + 1], 1); f = np.concatenate([q + i * (N + 1) ** 2 for i in range(6)])
    w, i, j = np.unique(np.round(v * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return v[i], j.ravel()[f]


def under_z(r, u, seed):
    x, y = r * np.sin(u * HALF), r * np.cos(u * HALF)
    win = np.clip((1 - np.abs(u)) * 4, 0, 1) * np.clip((1200 - r) / 90, 0, 1)
    return -(wd.depth(r) + win * (70 * wd.fbm(x / 160, y / 160, 7, seed + 21, ridged=True) + 45 * (1 - np.abs(u))))


def tube(p, r, k=5):
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; a = np.cross(t, (.3, 1, .2)); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9; b = np.cross(t, a)
    an = np.arange(k) * 2 * np.pi / k
    v = (p[:, None] + r[:, None, None] * (np.cos(an)[None, :, None] * a[:, None] + np.sin(an)[None, :, None] * b[:, None])).reshape(-1, 3)
    i = np.arange((len(p) - 1) * k).reshape(-1, k); j = np.roll(i, -1, 1)
    return v, np.stack([i.ravel(), j.ravel(), (j + k).ravel(), (i + k).ravel()], 1)


def build(tag, seed):
    g = np.random.default_rng(seed); V, F, n0 = [], [], 0; S = {k: sphere(k) for k in (10, 15, 26, 40)}; P = []
    def spot(near=None, spread=0.):                                                         # masses come in clusters, never evenly spaced
        for _ in range(40):
            if near is None: r, u = math.sqrt(g.uniform(120 ** 2, 1185 ** 2)), g.uniform(-.92, .92)
            else: a, q = g.uniform(0, 6.28), spread * g.uniform(.45, 1.15); x, y = near[0] + math.cos(a) * q, near[1] + math.sin(a) * q; r = math.hypot(x, y); u = math.atan2(x, y) / HALF
            if 80 < r < 1192 and abs(u) < .95: return r, u
        return None
    big = [(*spot(), g.uniform(70, 135), .45) for _ in range(44)]; big += [(g.uniform(1090, 1165), u + g.uniform(-.06, .06), g.uniform(50, 95), .4) for u in (-.72, -.38, .02, .3, .66)]
    for r, u, b, k in big:
        P.append((r, u, b, k)); c = (r * math.sin(u * HALF), r * math.cos(u * HALF))
        for _ in range(g.integers(1, 5)):
            q = spot(c, b * .8)
            if q:
                m = b * g.uniform(.25, .55); P.append((*q, m, g.uniform(.35, .65))); c2 = (q[0] * math.sin(q[1] * HALF), q[0] * math.cos(q[1] * HALF))
                for _ in range(g.integers(0, 4)):
                    q = spot(c2, m * .8)
                    if q: P.append((*q, m * g.uniform(.22, .5), g.uniform(.45, .75)))
    for i, (r, u, base, blunt) in enumerate(P):
        lim = min(r * HALF * (1 - abs(u)) * 1.5 + 5, (1222 - r) * 1.5 + 12); base = min(base * (1.12 - .35 * r / 1200), max(7, lim))      # never pokes through a cut face
        d, f = S[40 if base > 45 else 26 if base > 24 else 15 if base > 12 else 10]
        v = carve(d, blunt, float(i % 97 + seed)); a = g.uniform(0, 6.28); c, s = math.cos(a), math.sin(a)
        sx, sy, sz = base * g.uniform(.95, 1.5), base * g.uniform(.75, 1.1), base * g.uniform(.45, 1.1)
        v = np.column_stack([(v[:, 0] * c - v[:, 1] * s) * sx, (v[:, 0] * s + v[:, 1] * c) * sy, v[:, 2] * sz])
        v += [r * math.sin(u * HALF), r * math.cos(u * HALF), float(under_z(np.array([r]), np.array([u]), 0)[0]) + base * .10]
        V.append(v); F.append(f + n0); n0 += len(v)
    rock = np.vstack(V), np.vstack(F); q = np.hypot(rock[0][:, 0], rock[0][:, 1]); rock[0][:, :2] *= np.where(q > 1200, (1200 + 5 * np.tanh((q - 1200) / 12)) / q, 1.)[:, None]      # never far out over the rim: the falls come down there
    V, F, n0 = [], [], 0
    for i in range(420):                                                                   # roots: out of the soil at the rim and from the thin underside
        rim = i < 260; u = g.uniform(-.97, .97); r = 1196.5 if rim else g.uniform(930, 1185)
        z = g.uniform(-7, -1.2) if rim else float(under_z(np.array([r]), np.array([u]), 0)[0]) + 2
        L = g.lognormal(1.9, .5) if rim else g.lognormal(2.3, .5); L = min(L, 32)
        for b in range(g.integers(2, 6)):
            n = 16; t = np.linspace(0, 1, n); p = np.zeros((n, 3)); l = L * g.uniform(.35, 1.)
            w = np.cumsum(g.normal(size=(n, 3)) * .10 * l ** .7, 0) * t[:, None] * .5
            out = (1.2 + 1.2 * g.random()) * np.sin(np.minimum(t * 5, 1.57)) if rim else 0 * t
            p[:, 0] = r * math.sin(u * HALF) + math.sin(u * HALF) * out + w[:, 0] + g.normal() * .5; p[:, 1] = r * math.cos(u * HALF) + math.cos(u * HALF) * out + w[:, 1]; p[:, 2] = z - l * t ** 1.15 + w[:, 2] * .3
            v, f = tube(p, (.035 + .012 * l ** .8) * g.uniform(.5, 1.3) * (1 - t) ** .7 + .008); V.append(v); F.append(f + n0); n0 += len(v)
    np.savez(os.path.join(CACHE, f"under_{tag}.npz"), v=rock[0].astype(np.float32), f=rock[1].astype(np.int32), rv=np.vstack(V).astype(np.float32), rf=np.vstack(F).astype(np.int32))
    print("under", tag, len(rock[1]), "rock quads", len(np.vstack(F)), "root quads")


def tip(tag, seed):
    """Torn rock over the inner tip of a wedge (the 48 m wide face towards the core), so no flat wall ever faces the light."""
    g = np.random.default_rng(seed); d, f = sphere(17); V, F, n0 = [], [], 0; z = -16.; i = 0
    while z > -432:
        h = g.uniform(12, 24)
        for x in (-21.5, -8, 7, 21.5):
            b = g.uniform(11, 17); v = carve(d, g.uniform(.05, .3), float(400 + (i * 7 + seed) % 301)); a = g.uniform(0, 6.283); c, s = math.cos(a), math.sin(a); v = np.column_stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]])
            v = np.column_stack([v[:, 0] * b * 1.05, v[:, 2] * b * g.uniform(.45, .95), v[:, 1] * h * .95]); xx = x + g.normal() * 2.2; v += [xx, math.sqrt(max(0., 61.5 ** 2 - xx * xx)) + 3., min(-9 - h * .95, z + g.normal() * 5)]; V.append(v); F.append(f[:, ::-1] + n0); n0 += len(v); i += 1
        z -= h * .92
    for side in (-1, 1):                                                                   # and a burnt, broken crust from both corners along the cut faces, thinning out in tatters
        R_, Z_ = np.meshgrid(np.arange(56., 176, .9), np.arange(-9., -434, -1.15), indexing="ij"); hh = crust(R_, Z_, float(seed * 13 + side * 5)); nr, nz = R_.shape; keep = hh > -1.2
        n, u = np.array([side * math.cos(HALF), -math.sin(HALF)]), np.array([side * math.sin(HALF), math.cos(HALF)]); v = np.column_stack([(u[0] * R_ + n[0] * hh).ravel(), (u[1] * R_ + n[1] * hh).ravel(), Z_.ravel()])
        k = np.arange(nr * nz).reshape(nr, nz); q = np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1)[keep[:-1, :-1] | keep[1:, :-1] | keep[1:, 1:] | keep[:-1, 1:]]; q = q[:, ::-1] if side < 0 else q
        w, j = np.unique(q, return_inverse=True); V.append(v[w]); F.append(j.reshape(-1, 4) + n0); n0 += len(w)
    np.savez(os.path.join(CACHE, f"under_tip_{tag}.npz"), v=np.vstack(V).astype(np.float32), f=np.vstack(F).astype(np.int32)); print("tip", tag, len(np.vstack(F)), "quads, closest to the axis", np.hypot(*np.vstack(V)[:, :2].T).min().round(1), "m, highest", np.vstack(V)[:, 2].max().round(1))


if __name__ == "__main__":
    t = time.time()
    if "tip" not in sys.argv: build("a", 11); build("b", 58)
    tip("a", 5); tip("b", 9); print(round(time.time() - t, 1), "s")
