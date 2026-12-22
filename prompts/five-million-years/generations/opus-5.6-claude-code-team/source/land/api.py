"""Land's maps, numpy only.  Everybody reads the island through this file.

    import sys; sys.path.insert(0, "<project>/land"); import api as land
    z  = land.ground(x, y, t)              # m, what the terrain MESH does (trees, surf, rocks: use this one)
    h  = land.sample("height", x, y, t)    # m, the plain 4 m map, bilinear in space, smooth in time
    f  = land.sample("forest", x, y, t)    # 0..1
    H  = land.grid("height", t)            # whole map (2048, 2048) float32, rows = y (south -> north), cols = x (west -> east)
    X, Y = land.axes(n)                    # cell-centre coordinates of a grid with n cells a side

t is film time in seconds. x, y in metres (scalars or arrays of any shape), square -4096..4096, sea level z = 0.
Layers: height(m)  lava  age  soil  forest  grass  flow  sand  reef   (all but height: 0..1)
  lava   glow of molten rock                 age  0 fresh black .. 1 weathered red
  soil   how much can grow                   forest / grass  cover, 0 none .. 1 closed
  flow   log10(drained area in m2)/7.5       sand  pale coral sand (beach, islets, lagoon floor)
  reef   living coral cover (reef flat, crest, patch reefs)
  sub(t) = metres the island has sunk so far; rock that stood at height z now stands at z - sub(t).
"""
import json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, "maps")
EXT = 4096.0
_meta = None
_mm = {}
_cache = {}
SHORE = False          # shot.py switches the beach of shore.py on once everything is built: places of plants and mesh come from the plain maps


def meta():
    global _meta
    if _meta is None:
        _meta = json.load(open(os.path.join(MAPS, "meta.json")))
    return _meta


def layers():
    return list(meta()["layers"])


def axes(n=2048):
    c = 2 * EXT / n
    a = -EXT + (np.arange(n, dtype=np.float32) + 0.5) * c
    return a, a.copy()


def _file(name):
    if name not in _mm:
        f = os.path.join(MAPS, meta()["layers"][name]["file"])
        if f.endswith(".bin"):                       # packed without loss, see landpack.py
            if HERE not in sys.path: sys.path.append(HERE)
            import landpack
            _mm[name] = landpack.Reader(f)
        else: _mm[name] = np.load(f, mmap_mode="r")
    return _mm[name]


def _key(name, k):
    m = meta()["layers"][name]
    a = _file(name)[k]
    if m["enc"] == "sqrt16":          # height: signed square-root code, 2 mm steps near the sea, 7 cm at 900 m
        u = np.asarray(a, np.float32) * (1.0 / 32767.0)
        return m["scale"] * u * np.abs(u)
    return np.asarray(a, np.float32) * (m["scale"] / 255.0)


def _clock():
    """Map time as a function of film time: the eruption dies down gently (the simulated growth stops dead at 6.0 s), and the
    clock catches up during the carving.  Outside 5.2 .. 9.8 s the two are the same."""
    m = np.linspace(5.2, 9.8, 2301)
    def rate(hold): return np.interp(m, [5.2, 6.0, 6.35, 7.0, 8.8, 9.8], [1.0, .3, 1.0, hold, hold, 1.0])
    lo, hi = 1.0, 2.5
    for _ in range(50):                                # choose the catching-up speed so that both clocks agree again at 9.8 s
        c = (lo + hi) / 2; v = rate(c); T = np.concatenate([[0], np.cumsum((1 / v[1:] + 1 / v[:-1]) / 2)]) * (m[1] - m[0])
        lo, hi = (c, hi) if T[-1] > 4.6 else (lo, c)
    return 5.2 + T, m


_clk = None


def warp(t):
    """film time -> time in the stored maps (all functions here do this themselves)"""
    global _clk
    if _clk is None: _clk = _clock()
    t = float(t)
    return float(np.interp(t, *_clk)) if 5.2 < t < 9.8 else t


def _weights(name, t):
    """[(key, weight)]: quadratic B-spline in time through three keys, so nothing changes speed with a jerk at a key."""
    T = np.asarray(meta()["layers"][name]["times"]); n = len(T)
    t = float(np.clip(warp(t), T[0], T[-1]))
    m = (T[1:] + T[:-1]) / 2
    k = int(np.searchsorted(m, t, "right"))
    a = T[0] if k == 0 else m[k - 1]
    b = T[-1] if k == n - 1 else m[k]
    u = (t - a) / max(b - a, 1e-9)
    w = {}
    for q, c in ((k if k == 0 else (k - 1, k), (1 - u) ** 2), (k, 2 * u * (1 - u)), (k if k == n - 1 else (k, k + 1), u * u)):
        for r in (q if isinstance(q, tuple) else (q, q)):
            w[r] = w.get(r, 0.0) + c / 2
    return [(q, c) for q, c in w.items() if c > 1e-4]


def grid(name, t):
    """Whole layer at film time t, float32. Do not write into the result (it is cached)."""
    if SHORE and name in ("height", "height2", "sand") and 14.4 < float(t) < 20.6:          # the beach of the sinking island, see shore.py
        key = (name + "+", round(float(t), 5))
        if key not in _cache:
            if HERE not in sys.path: sys.path.append(HERE)
            import shore
            _cache[key] = shore.lay(sys.modules[__name__], name, float(t), raw(name, t))
        return _cache[key]
    return raw(name, t)


def raw(name, t):
    """The maps as they were simulated, before anything is laid over them."""
    key = (name, round(float(t), 5))
    if key in _cache:
        return _cache[key]
    W = _weights(name, t); s = sum(c for _, c in W); g = None
    for q, c in W:
        a = _key(name, q)
        if len(W) > 1: a = a * np.float32(c / s)
        g = a if g is None else np.add(g, a, out=g)
    while len(_cache) > 14:
        _cache.pop(next(iter(_cache)))
    _cache[key] = g
    return g


def bilinear(g, x, y, ext=EXT):
    n = g.shape[0]
    c = n / (2 * ext)
    u = np.clip((np.asarray(x, np.float32) + ext) * c - 0.5, 0, n - 1.001)
    v = np.clip((np.asarray(y, np.float32) + ext) * c - 0.5, 0, n - 1.001)
    i, j = u.astype(np.int32), v.astype(np.int32)
    fu, fv = u - i, v - j
    r = g.ravel()
    o = j * n + i
    return (r[o] * (1 - fu) + r[o + 1] * fu) * (1 - fv) + (r[o + n] * (1 - fu) + r[o + n + 1] * fu) * fv


def sample(name, x, y, t):
    return bilinear(grid(name, t), x, y)


def sub(t):
    m = meta()["sub"]
    return float(np.interp(warp(t), m["t"], m["z"]))


def ground(x, y, t):
    """Height of the terrain mesh itself: the 4 m map, the 2 m simulation of the island where there is one, and fine rock relief."""
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32)
    h = sample("height", x, y, t)
    m = meta()["layers"]; tm = warp(t)
    if "height2" in m and m["height2"]["times"][0] < tm < m["height2"]["times"][-1]:
        T = m["height2"]["times"]; e = 2176.0
        w = np.clip((e - 6 - np.maximum(np.abs(x), np.abs(y))) / 60.0, 0, 1) * min((tm - T[0]) / .4, 1.0, (T[-1] - tm) / .4)
        h2 = bilinear(grid("height2", t), x, y, e)
        h = h + (h2 - h) * w
    return h + relief(x, y, h, t)


_rel = None


def relief(x, y, h, t):
    """Knobbly rock between the 2 m cells: a fixed pattern in x, y, weak under soil and forest, none under water."""
    global _rel
    if _rel is None:
        f = os.path.join(HERE, "relief.npy")
        _rel = np.load(f).astype(np.float32) / 100.0 if os.path.exists(f) else np.zeros((4, 4), np.float32)
    n = _rel.shape[0]
    if n < 8:
        return 0.0
    u, v = (np.asarray(x, np.float32) + EXT) * .5 - .5, (np.asarray(y, np.float32) + EXT) * .5 - .5
    i, j = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32); fu, fv = (u - i).astype(np.float32), (v - j).astype(np.float32)
    i0, j0, i1, j1 = i % n, (j % n) * n, (i + 1) % n, ((j + 1) % n) * n
    q = _rel.ravel()
    r = (q[j0 + i0] * (1 - fu) + q[j0 + i1] * fu) * (1 - fv) + (q[j1 + i0] * (1 - fu) + q[j1 + i1] * fu) * fv
    k = np.clip((h - 1.0) / 8.0, 0, 1) * (1 - .75 * sample("forest", x, y, t)) * (.7 + .3 * min(max((t - 6.0) / 3.0, 0), 1))
    return np.asarray(r * k, np.float32)
