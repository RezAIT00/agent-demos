"""Tree skeletons + leaves by space colonisation. System Python (numpy, scipy). Writes shared/gen/cache/<name>.npz
arrays: bark_v, bark_f(quads), bark_uv, leaf_v, leaf_f(tris), leaf_t (per-leaf random, repeated per vertex), leaf_d (0 inside crown .. 1 outside)"""
import sys, os, numpy as np
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache"); os.makedirs(OUT, exist_ok=True)

def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def crown_points(rng, blobs, n):
    vol = np.array([b[3] * b[4] * b[5] for b in blobs]); pick = rng.choice(len(blobs), n, p=vol / vol.sum())
    d = norm(rng.normal(size=(n, 3))); r = rng.random(n) ** (1 / 2.2)      # a bit denser towards the shell
    b = np.array(blobs)[pick]
    return b[:, :3] + d * r[:, None] * b[:, 3:6]

def colonise(rng, pts, stems, step, di, dk, iters=400, grav=0.0):
    P, par = [], []
    for s in stems:                                                       # each stem: polyline of points
        base = len(P)
        for i, q in enumerate(s):
            P.append(np.array(q, float)); par.append(-1 if i == 0 else base + i - 1)
    P = np.array(P); par = list(par); alive = np.ones(len(pts), bool)
    for it in range(iters):
        t = cKDTree(P); A = pts[alive]
        if len(A) < 5: break
        d, i = t.query(A, distance_upper_bound=di)
        ok = np.isfinite(d)
        if not ok.any():
            d, i = t.query(A); ok = d < d.min() * 1.3
        v = norm(A[ok] - P[i[ok]]); acc = np.zeros_like(P); np.add.at(acc, i[ok], v)
        idx = np.unique(i[ok]); dirs = norm(acc[idx] + rng.normal(size=(len(idx), 3)) * 0.18 + np.array([0, 0, grav]))
        new = P[idx] + dirs * step
        dd, _ = t.query(new); keep = dd > step * 0.35
        if not keep.any(): break
        new, idx = new[keep], idx[keep]
        P = np.vstack([P, new]); par += list(idx)
        d2, _ = cKDTree(new).query(pts); alive &= d2 > dk
    return P, np.array(par)

def radii(P, par, r_tip, e, trunk_r):
    """r = r_tip * tips^p with p chosen so the thickest root gets trunk_r"""
    n = len(P); tips, cnt = np.zeros(n), np.zeros(n, int)
    for i in range(n - 1, -1, -1):                                   # children always come after parents
        if tips[i] == 0: tips[i] = 1
        cnt[i] += 1
        if par[i] >= 0: tips[par[i]] += tips[i]; cnt[par[i]] += cnt[i]
    p = np.log(trunk_r / r_tip) / np.log(max(tips[par < 0].max(), 2))
    r = r_tip * tips ** p
    for i in np.where(par < 0)[0]:                                   # slight taper up the bare trunk
        pass
    return r, cnt

def chains(P, par, r):
    n = len(P); kids = [[] for _ in range(n)]
    for i, p in enumerate(par):
        if p >= 0: kids[p].append(i)
    out, stack = [], [(-1, i) for i in np.where(par < 0)[0]]
    while stack:
        p, i = stack.pop(); c = [p] if p >= 0 else []
        while True:
            c.append(i)
            if not kids[i]: break
            k = sorted(kids[i], key=lambda j: -r[j]); stack += [(i, j) for j in k[1:]]; i = k[0]
        out.append(c)
    return out

def tubes(P, par, r, rmin, sides, thin=1, flare=0.0, vscale=1.0):
    V, F, UV, off = [], [], [], 0
    for c in chains(P, par, r):
        rr = r[c].copy()
        if par[c[0]] >= 0 or c[0] != 0:
            if len(c) > 1 and par[c[1]] == c[0] and rr[0] > rr[1] * 1.6: rr[0] = rr[1] * 1.25
        k = np.where(rr >= rmin)[0]
        if len(k) < 2: continue
        c, rr = np.array(c)[:k[-1] + 1], rr[:k[-1] + 1]
        if thin > 1 and len(c) > 3:
            s = np.unique(np.r_[np.arange(0, len(c), thin), len(c) - 1]); c, rr = c[s], rr[s]
        q = P[c].copy()
        if len(q) > 4: q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25
        ns = int(np.clip(np.round(sides * (rr[0] / r.max()) ** 0.45), 3, sides))
        t = norm(np.gradient(q, axis=0)); a = np.cross(t, [0.13, 0.97, 0.2]); a = norm(a); b = np.cross(t, a)
        th = np.linspace(0, 2 * np.pi, ns + 1)
        rad = np.repeat(rr[:, None], ns + 1, 1)
        if flare and par[c[0]] < 0:
            h = q[:, 2] - q[0, 2]; rad = rad * (1 + flare * np.exp(-h / (r.max() * 2.2)))[:, None] * (1 + 0.5 * flare * np.exp(-h / (r.max() * 1.6))[:, None] * np.sin(th * 5 + c[0]))
        ring = q[:, None] + rad[..., None] * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        circ = max(1, round(2 * np.pi * rr[0] / vscale))
        uv = np.stack([np.repeat(th[None] / (2 * np.pi) * circ, len(c), 0), np.repeat(L[:, None] / vscale, ns + 1, 1)], -1)
        m = ns + 1; i = (np.arange(len(c) - 1)[:, None] * m + np.arange(ns)[None]).ravel()
        F.append(np.stack([i, i + 1, i + m + 1, i + m], 1) + off); V.append(ring.reshape(-1, 3)); UV.append(uv.reshape(-1, 2)); off += len(c) * m
    return np.vstack(V), np.vstack(F), np.vstack(UV)

def leaves(rng, P, par, cnt, n, size, aspect, blobs, droop=0.35, maxcnt=6, spread=0.35, petal=False):
    tip = np.where((cnt <= maxcnt) & (par >= 0))[0]; w = 1.0 / cnt[tip] ** .5
    i = rng.choice(tip, n, p=w / w.sum()); d = norm(P[i] - P[par[i]])
    c = np.average([b[:3] for b in blobs], axis=0, weights=[b[3] * b[4] * b[5] for b in blobs])
    pos = P[i] - d * rng.random((n, 1)) * 0.3 + rng.normal(size=(n, 3)) * spread * np.array([1, 1, .8]) * .5
    outw = norm(pos - c)
    ax = norm(d * .5 + rng.normal(size=(n, 3)) * .75 + outw * .5 - np.array([0, 0, droop]))
    nz = norm(np.array([0, 0, 1.]) + outw * .55 + rng.normal(size=(n, 3)) * .45)
    if petal: nz = norm(rng.normal(size=(n, 3)) + outw * .8); ax = norm(rng.normal(size=(n, 3)))
    sd = norm(np.cross(ax, nz)); up = np.cross(sd, ax)
    L = size * (0.65 + .7 * rng.random(n))[:, None]; W = L * aspect * .5
    fold = .28 * W; ben = L * .12
    v = np.stack([pos, pos + ax * L * .42 + sd * W + up * fold, pos + ax * L - up * ben, pos + ax * L * .42 - sd * W + up * fold], 1)
    f = np.array([[0, 1, 2], [0, 2, 3]])[None] + np.arange(n)[:, None, None] * 4
    ext = np.max([np.linalg.norm((pos - np.array(b[:3])) / np.array(b[3:6]), axis=1) for b in blobs], axis=0) * 0
    ins = np.min([np.linalg.norm((pos - np.array(b[:3])) / np.array(b[3:6]), axis=1) for b in blobs], axis=0)
    return v.reshape(-1, 3), f.reshape(-1, 3), np.repeat(rng.random(n), 4), np.repeat(np.clip(ins, 0, 1.2), 4)

def trunk(rng, h, lean=.06, step=.3, x=0, y=0, bend=.05):
    n = int(h / step); a = rng.random() * 6.28; z = np.arange(n + 1) * step
    w = np.cumsum(rng.normal(size=(n + 1, 2)) * bend * step, 0)
    return np.stack([x + np.cos(a) * lean * z + w[:, 0], y + np.sin(a) * lean * z + w[:, 1], z], 1)

def lumpy(rng, cx, cz, rx, rz, k, sub=.55):
    """crown = one core ellipsoid + k satellite lobes, so silhouettes have real bites in them"""
    b = [(cx[0], cx[1], cz, rx * .78, rx * .78, rz * .8)]
    for i in range(k):
        a = i * 2.4 + rng.random(); e = rng.uniform(-.45, .85); s = rng.uniform(.75, 1.15) * sub
        b.append((cx[0] + np.cos(a) * rx * .62 * np.cos(e), cx[1] + np.sin(a) * rx * .62 * np.cos(e), cz + np.sin(e) * rz * .62, rx * s, rx * s, rz * s * .85))
    return b

SPEC = dict(
    # name: height, trunk, crown radius, crown half height, lobes, trunk radius, attractors, leaf size, aspect, n0, n1, stems
    oak=dict(seed=1, h=13.5, th=2.7, rx=6.8, rz=5.7, k=9, tr=0.31, na=2600, leaf=0.2, asp=.55, n0=46000, n1=13000, n2=5200),
    maple=dict(seed=5, h=11, th=1.9, rx=4.7, rz=4.9, k=7, tr=0.2, na=2000, leaf=0.17, asp=.7, n0=36000, n1=10000, n2=4200),
    camphor=dict(seed=9, h=16.5, th=3.0, rx=7.4, rz=7.1, k=11, tr=0.38, na=3200, leaf=0.21, asp=.5, n0=56000, n1=15000, n2=6000),
    slim=dict(seed=13, h=12.5, th=1.9, rx=3.2, rz=5.7, k=7, tr=0.15, na=1500, leaf=0.16, asp=.6, n0=26000, n1=7500, n2=3000),
    young=dict(seed=21, h=6.2, th=1.5, rx=2.2, rz=2.5, k=5, tr=0.075, na=800, leaf=0.14, asp=.55, n0=12000, n1=4000, n2=1700),
    cherryA=dict(seed=31, h=7.6, th=1.6, rx=5.0, rz=2.9, k=9, tr=0.21, na=2200, leaf=0.095, asp=.95, n0=46000, n1=14000, n2=6500, petal=True, stems=3),
    cherryB=dict(seed=37, h=9.0, th=1.9, rx=5.6, rz=3.4, k=10, tr=0.24, na=2400, leaf=0.095, asp=.95, n0=52000, n1=15000, n2=7000, petal=True, stems=4),
    cherryC=dict(seed=41, h=5.6, th=1.3, rx=3.2, rz=2.1, k=7, tr=0.12, na=1200, leaf=0.09, asp=.95, n0=24000, n1=8000, n2=3600, petal=True, stems=3),
    shrubA=dict(seed=51, h=1.9, th=.15, rx=1.25, rz=.95, k=6, tr=0.03, na=700, leaf=0.07, asp=.5, n0=7000, n1=2400, n2=1000, stems=7, step=.1),
    shrubB=dict(seed=53, h=1.2, th=.1, rx=1.0, rz=.62, k=5, tr=0.022, na=520, leaf=0.06, asp=.62, n0=5600, n1=2000, n2=850, stems=8, step=.09),
    shrubC=dict(seed=57, h=2.9, th=.25, rx=1.6, rz=1.45, k=7, tr=0.04, na=900, leaf=0.1, asp=.42, n0=8000, n1=2800, n2=1200, stems=6, step=.13),
    shrubD=dict(seed=59, h=.75, th=.05, rx=.6, rz=.4, k=4, tr=0.012, na=300, leaf=0.045, asp=.55, n0=3000, n1=1200, n2=550, stems=9, step=.06),
)

def make(name):
    s = SPEC[name]; rng = np.random.default_rng(s["seed"]); step = s.get("step", .3); sc = s["rx"]
    cz = s["h"] - s["rz"]; blobs = lumpy(rng, (0, 0), cz, s["rx"], s["rz"], s["k"])
    pts = crown_points(rng, blobs, s["na"]); pts = pts[pts[:, 2] > s["th"] * .55]
    if s.get("stems"):
        k = s["stems"]; stems = [trunk(rng, s["th"], .05, step)]
        base = stems[0][-1] if s.get("petal") else None
        if base is not None:                                     # forked low trunk
            P0 = stems[0]
        else:
            stems = []
            for i in range(k):
                a = 6.28 * i / k + rng.random(); L = max(2, int(s["h"] * .3 / step))
                stems.append(np.stack([.12 * sc * np.cos(a) + np.cos(a) * np.arange(L + 1) * step * .45, .12 * sc * np.sin(a) + np.sin(a) * np.arange(L + 1) * step * .45, np.arange(L + 1) * step * .9], 1))
    else:
        stems = [trunk(rng, s["th"] + .35 * s["rz"], .035, step)]
    P, par = colonise(rng, pts, stems, step, di=max(sc * .42, step * 5), dk=max(sc * .085, step * 1.3), grav=.04)
    r, cnt = radii(P, par, .011 if sc > 2 else .0035, 0, s["tr"])
    tree = s["th"] > 1
    out = {}
    lods = [(.0115, 14, 1, s["n0"], 1.), (.022, 8, 2, s["n1"], .92), (.045, 5, 3, s["n2"], .86)] if tree else [(.0036, 6, 1, s["n0"], 1.), (.007, 4, 2, s["n1"], .92), (.011, 3, 3, s["n2"], .86)]
    for lod, (rmin, sides, thin, n, k) in enumerate(lods):
        k *= (s["n0"] / n) ** .5
        bv, bf, bu = tubes(P, par, r, rmin, sides, thin, .22 if tree else 0, 1.0)
        lv, lf, lt, ld = leaves(rng, P, par, cnt, n, s["leaf"] * k, s["asp"], blobs, maxcnt=9 if tree else 5, spread=.06 * sc + .15 if tree else .1 * sc, petal=s.get("petal", False))
        lv[:, 2] = np.maximum(lv[:, 2], .02)
        for a, b in dict(bark_v=bv, bark_f=bf, bark_uv=bu, leaf_v=lv, leaf_f=lf, leaf_t=lt, leaf_d=ld).items(): out[f"{a}{lod}"] = b.astype(np.int32 if a.endswith("_f") else np.float32)
        print(name, "lod", lod, "nodes", len(P), "bark tris", len(bf) * 2, "leaf tris", len(lf), flush=True)
    np.savez_compressed(f"{OUT}/{name}.npz", **out)

if __name__ == "__main__":
    import multiprocessing as mp
    names = sys.argv[1:] or list(SPEC)
    with mp.Pool(6) as p: p.map(make, names)
