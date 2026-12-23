"""Procedural trees for World Slices XL (agent 5). System python: writes npz meshes, Blender imports them.
Space colonisation skeleton -> pipe-model radii -> tubes + real leaf geometry. Vertex attrs: tint (per leaf 0-1), UV on bark."""
import numpy as np, os, sys
from scipy.spatial import cKDTree
OUT = r"{{FOLDER}}\countries\ke\assets\trees_npz"
os.makedirs(OUT, exist_ok=True)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def polyline(pts, step):
    pts = np.asarray(pts, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    n = max(2, int(d[-1] / step) + 1)
    s = np.linspace(0, d[-1], n)
    return np.stack([np.interp(s, d, pts[:, k]) for k in range(3)], 1)


def bez(a, b, c, d, n=14):
    t = np.linspace(0, 1, n)[:, None]
    return (1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t*t*c + t**3*d


def grow(P, par, attr, step, infl, kill, rng, trop=(0, 0, 0), jit=0.25, iters=140, momentum=0.35):
    P, par, attr = list(map(np.asarray, P)), list(par), np.asarray(attr)
    D = [np.array([0, 0, 1.0])] * len(P)
    for i, p in enumerate(par):
        if p >= 0: D[i] = unit(P[i] - P[p])
    kids = np.zeros(len(P), int)
    trop = np.asarray(trop, float)
    for it in range(iters):
        if len(attr) == 0: break
        A = np.array(P); t = cKDTree(A)
        d, i = t.query(attr)
        keep = d > kill
        attr, d, i = attr[keep], d[keep], i[keep]
        m = d < infl * (1 if it > 12 else 3)
        if not m.any(): break
        acc = np.zeros((len(A), 3)); np.add.at(acc, i[m], unit(attr[m] - A[i[m]]))
        act = np.unique(i[m])
        new = 0
        kc = np.zeros(len(A), int); np.add.at(kc, np.array([q for q in par if q >= 0], int), 1)
        for a in act:
            if kc[a] >= 3: continue
            v = unit(acc[a]) + momentum * D[a] + trop + rng.normal(0, jit, 3)
            v = unit(v)
            P.append(A[a] + v * step); par.append(int(a)); D.append(v); new += 1
        if not new: break
    return np.array(P), np.array(par)


def radii(P, par, tip, n=2.3, rmax=None):
    order = np.argsort(-np.arange(len(P)))       # children always come after parents
    acc = np.zeros(len(P))
    for i in range(len(P) - 1, -1, -1):
        if acc[i] == 0: acc[i] = tip ** n
        if par[i] >= 0: acc[par[i]] += acc[i]
    r = acc ** (1 / n)
    if rmax: 
        r = tip + (r - tip) * (rmax - tip) / (r.max() - tip)
    return r


def chains(P, par, r):
    kids = [[] for _ in P]
    for i, p in enumerate(par):
        if p >= 0: kids[p].append(i)
    out, stack = [], [(-1, i) for i, p in enumerate(par) if p < 0]
    while stack:
        p, i = stack.pop()
        c = [p, i] if p >= 0 else [i]
        while kids[i]:
            k = sorted(kids[i], key=lambda q: -r[q])
            for q in k[1:]: stack.append((i, q))
            i = k[0]; c.append(i)
        out.append(c)
    return out


def smooth_line(X, it=3):
    X = X.copy()
    for _ in range(it):
        X[1:-1] = 0.25 * X[:-2] + 0.5 * X[1:-1] + 0.25 * X[2:]
    return X


class Mesh:
    def __init__(s): s.v, s.f, s.uv, s.tint, s.mat, s.n = [], [], [], [], [], 0
    def add(s, v, f, uv, tint, mat):
        s.v.append(v); s.f.append(f + s.n); s.uv.append(uv); s.tint.append(np.broadcast_to(tint, len(v)).copy()); s.mat.append(np.full(len(f), mat)); s.n += len(v)
    def save(s, name, **kw):
        v, f = np.concatenate(s.v), np.concatenate(s.f)
        np.savez(os.path.join(OUT, name + ".npz"), v=v.astype(np.float32), f=f.astype(np.int32), uv=np.concatenate(s.uv).astype(np.float32),
                 tint=np.concatenate(s.tint).astype(np.float32), mat=np.concatenate(s.mat).astype(np.int32), **kw)
        print(name, "verts", len(v), "tris", len(f), "size", np.round(v.min(0), 1), np.round(v.max(0), 1), flush=True)


def tube(m, X, R, sides, mat, rng, lump=0.0, sub=1):
    if len(X) < 2: return
    T = unit(np.gradient(X, axis=0))
    u = np.cross(T[0], [0.3, 0.9, 0.2]); u = unit(u)
    U = [u]
    for k in range(1, len(X)):
        u = U[-1] - T[k] * np.dot(U[-1], T[k]); U.append(unit(u))
    U = np.array(U); W = np.cross(T, U)
    a = np.linspace(0, 2*np.pi, sides + 1)
    ring = np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None]
    rad = np.repeat(R[:, None], sides + 1, 1)
    if lump:
        ph = rng.uniform(0, 6.28, 4)
        L = np.cumsum(np.r_[0, np.linalg.norm(np.diff(X, axis=0), axis=1)])[:, None]
        rad = rad * (1 + lump * (np.sin(3*a[None] + L*1.1 + ph[0]) * .5 + np.sin(5*a[None] - L*2.3 + ph[1]) * .3 + np.sin(2*a[None] + L*3.1 + ph[2]) * .4))
    v = X[:, None] + ring * rad[..., None]
    L = np.cumsum(np.r_[0, np.linalg.norm(np.diff(X, axis=0), axis=1)])
    circ = max(1, round(2*np.pi*R[0] / 0.6)) if R[0] > .06 else 1
    uv = np.stack([np.repeat((a / (2*np.pi) * circ)[None], len(X), 0), np.repeat(L[:, None] / 0.6, sides + 1, 1)], -1)
    n = sides + 1
    i = (np.arange(len(X) - 1)[:, None] * n + np.arange(sides)[None]).ravel()
    q = np.concatenate([np.stack([i, i+1, i+n+1], 1), np.stack([i, i+n+1, i+n], 1)])
    m.add(v.reshape(-1, 3), q, uv.reshape(-1, 2), rng.random(), mat)


def wood(m, P, par, r, rng, rmin=0.0, detail=1.0, lump=.06):
    for c in chains(P, par, r):
        rr = r[c].copy()
        if len(c) > 1 and par[c[1]] == c[0] and c[0] >= 0 and rr[0] > rr[1] * 1.3: rr[0] = rr[1] * 1.15
        keep = rr >= rmin
        if keep.sum() < 2: continue
        X = smooth_line(P[c], 2)[:keep.sum()]; rr = smooth_line(rr[:, None], 2)[:, 0][:keep.sum()]
        big = rr.max()
        s = 14 if big > .15 else 9 if big > .06 else 6 if big > .025 else 4 if big > .012 else 3
        s = max(3, int(s * detail))
        tube(m, X, rr, s, 0, rng, lump if big > .06 else 0)


def place(m, base, tri, pos, X, Y, Z, sc, tint, mat=1):
    """instance leaf template base (k,3) triangles tri (t,3) at pos with axes X Y Z"""
    n, k = len(pos), len(base)
    v = (pos[:, None] + (base[None, :, 0:1] * X[:, None] + base[None, :, 1:2] * Y[:, None] + base[None, :, 2:3] * Z[:, None]) * sc[:, None, None])
    f = (tri[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 3)
    uv = np.tile(base[:, :2], (n, 1))
    m.add(v.reshape(-1, 3), f, uv, np.repeat(tint, k), mat)


def twig_points(P, par, r, rmax, per_m, rng):
    i = np.where((par >= 0) & (r < rmax))[0]
    a, b = P[par[i]], P[i]
    L = np.linalg.norm(b - a, axis=1)
    n = rng.poisson(L * per_m)
    idx = np.repeat(np.arange(len(i)), n)
    t = rng.random(len(idx))[:, None]
    return a[idx] * (1 - t) + b[idx] * t, unit(b - a)[idx]


def frond(pairs=5, L=.085, w=.0065, pin=.036, tri_only=True):
    """bipinnate acacia frond along +X: each pinna one slim triangle"""
    v, f = [], []
    for k in range(pairs):
        x = L * (k + .6) / pairs; l = pin * (1 - .45 * abs(k / (pairs-1) - .4))
        for s in (-1, 1):
            b = len(v)
            v += [(x - w/2, 0, 0), (x + w/2, 0, 0), (x + l*.35, s*l, -.12*l)]; f.append((b, b+1, b+2) if s > 0 else (b+1, b, b+2))
    return np.array(v, float), np.array(f)


def acacia(name, seed, H, Rc, thick, fork, trunk_r, layers=1, spray=15000, lean=0.0):
    rng = np.random.default_rng(seed)
    top = H - thick
    # crown attractors: flat lens(es), denser at the edge of umbrella, slightly domed, broken into pads
    att = []
    for L in range(layers):
        zc = top - L * 1.35 * (H / 7); rc = Rc * (1 - .28 * L); off = rng.normal(0, .09 * Rc * L, 2)
        n = int(2600 * (rc / 6) ** 2 / (1 + .6 * L))
        a, q = rng.uniform(0, 2*np.pi, n), np.sqrt(rng.random(n))
        lobes = 1 + .13*np.sin(3*a + rng.uniform(0, 6)) + .08*np.sin(5*a + rng.uniform(0, 6)) + .05*np.sin(9*a + rng.uniform(0, 6))
        x, y = q*rc*lobes*np.cos(a) + off[0], q*rc*lobes*np.sin(a) + off[1]
        z = zc + thick * (.45*(1 - q**2) + .55*rng.random(n)) + .22*np.sin(x*1.3 + seed) * np.cos(y*1.1) - .035 * Rc * q**4
        att.append(np.stack([x + lean, y, z], 1))
    att = np.concatenate(att)
    # clearings: drop attractors near some random holes
    for _ in range(int(5 * (Rc/6)**2)):
        a, q = rng.uniform(0, 6.28), Rc * np.sqrt(rng.random())
        att = att[np.hypot(att[:, 0] - lean - q*np.cos(a), att[:, 1] - q*np.sin(a)) > rng.uniform(.35, .9)]
    P, par = [np.zeros(3)], [-1]
    def limb(start, pts, step=.28):
        last = start
        for p in polyline(pts, step)[1:]:
            P.append(p); par.append(last); last = len(P) - 1
        return last
    bend = rng.normal(0, .22, 2)
    f0 = np.array([bend[0] + lean*.25, bend[1], fork])
    t = limb(0, bez(np.zeros(3), np.array([-bend[0]*.6, 0, fork*.35]), np.array([bend[0]*1.2, bend[1], fork*.7]), f0))
    nl = rng.integers(5, 8); a0 = rng.uniform(0, 6.28)
    for k in range(nl):
        a = a0 + k * 2*np.pi / nl + rng.normal(0, .25); q = Rc * rng.uniform(.34, .72)
        e = np.array([lean + q*np.cos(a), q*np.sin(a), top - rng.uniform(.25, .7)])
        d = np.array([np.cos(a), np.sin(a), 0])
        pts = bez(P[t], P[t] + np.array([0, 0, .33*(top-fork)]) + d*.22*q, e - d*.38*q - np.array([0, 0, .22*(top-fork)]), e, 18)
        pts[1:-1] += np.cumsum(rng.normal(0, .07, (16, 3)), 0) * np.hanning(16)[:, None]
        limb(t - rng.integers(0, 3), pts)
        if rng.random() < .8:                    # secondary limb off the first
            n0 = len(P) - rng.integers(5, 9); a2 = a + rng.choice([-1, 1]) * rng.uniform(.35, .7); q2 = Rc*rng.uniform(.5, .8)
            e2 = np.array([lean + q2*np.cos(a2), q2*np.sin(a2), top - rng.uniform(0, .4)])
            limb(n0, bez(P[n0], P[n0]*.6 + e2*.4 + [0, 0, .25], P[n0]*.3 + e2*.7 + [0, 0, .1], e2, 12))
    P, par = grow(P, par, att, .19, 1.6, .24, rng, trop=(0, 0, .05), jit=.22)
    r = radii(P, par, .0045, 1.95, trunk_r)
    z = P[:, 2]; r = r * (1 + .55 * np.exp(-z / .22) * (np.arange(len(P)) < 40))
    for lod in (0, 1):
        m = Mesh(); rg = np.random.default_rng(seed + 5)
        wood(m, P, par, r, rg, 0 if lod == 0 else .011, 1 if lod == 0 else .6, .09)
        pts, d = twig_points(P, par, r, .014, 60, rg)
        want = spray if lod == 0 else spray // 5
        s = rg.choice(len(pts), want, replace=len(pts) < want); pts, d = pts[s], d[s]
        up = unit(np.array([0, 0, 1.0]) + rg.normal(0, .38, (want, 3)))
        a = rg.uniform(0, 6.28, want); X = unit(unit(np.stack([np.cos(a), np.sin(a), rg.normal(.15, .25, want)], 1)) + .5*d)
        Y = unit(np.cross(up, X)); Z = np.cross(X, Y)
        b, f = frond(7 if lod == 0 else 5, *((.27, .024, .105) if lod == 0 else (.42, .062, .17)))
        place(m, b, f, pts, X, Y, Z, rg.uniform(.7, 1.35, want), np.clip(rg.normal(.5, .22, want), 0, 1))
        m.save(f"{name}_lod{lod}")


def gum_leafcluster(rng, n, L=.17, w=.021):
    v, f = [], []
    for k in range(n):
        a = rng.uniform(0, 6.28); p = np.array([rng.normal(0, .2), rng.normal(0, .2), rng.uniform(-.32, .1)])
        d = unit(np.array([np.cos(a)*.55, np.sin(a)*.55, -1 + rng.normal(0, .3)])); s = unit(np.cross(d, rng.normal(size=3)))
        c = np.cross(d, s); l = L * rng.uniform(.7, 1.3); cur = .16 * l
        b = len(v)
        v += [p, p + d*l*.4 + s*w*.62 + c*cur*.5, p + d*l*.45 - s*w*.62 + c*cur*.5, p + d*l + c*cur*0 + s*cur]
        f += [(b, b+1, b+2), (b+1, b+3, b+2)]
    return np.array(v), np.array(f)


def eucalypt(name, seed, H, Rc, fork, trunk_r, clusters=5200, lean=.6, clumps=26):
    rng = np.random.default_rng(seed)
    P, par = [np.zeros(3)], [-1]
    def limb(start, pts, step=.35):
        last = start
        for p in polyline(pts, step)[1:]:
            P.append(p); par.append(last); last = len(P) - 1
        return last
    f0 = np.array([lean * rng.uniform(-1, 1), lean * rng.uniform(-1, 1), fork])
    t = limb(0, bez(np.zeros(3), np.array([0, 0, fork*.3]), f0*np.array([.2, .4, .7]), f0))
    # foliage clumps: open crown, pads at the limb ends
    C = []
    tries = 0
    while len(C) < clumps and tries < 5000:
        tries += 1
        q = rng.normal(size=3); q = unit(q) * rng.random() ** .4
        c = np.array([q[0]*Rc, q[1]*Rc, fork + (H - fork) * (.62 + .36*q[2])])
        if np.hypot(c[0], c[1]) < .25*Rc and c[2] < fork + .5*(H-fork): continue
        if all(np.linalg.norm((c - o) * [1, 1, 1.3]) > Rc * .36 for o, _ in C): C.append((c, rng.uniform(.75, 1.25)))
    att = np.concatenate([c + (lambda g: unit(g) * (np.random.default_rng(seed+i).random((130, 1)) ** .5))(np.random.default_rng(seed+77+i).normal(size=(130, 3))) * [2.0*s, 2.0*s, 1.35*s] * (H/18)
                          for i, (c, s) in enumerate(C)])
    nl = rng.integers(3, 5); a0 = rng.uniform(0, 6.28)
    for k in range(nl):
        a = a0 + k*2*np.pi/nl + rng.normal(0, .3); q = Rc*rng.uniform(.3, .55); hz = fork + (H-fork)*rng.uniform(.4, .72)
        e = np.array([f0[0] + q*np.cos(a), f0[1] + q*np.sin(a), hz])
        pts = bez(P[t], P[t] + [q*.35*np.cos(a), q*.35*np.sin(a), (hz-fork)*.25], e - [q*.1*np.cos(a), q*.1*np.sin(a), (hz-fork)*.4], e, 20)
        pts[1:-1] += np.cumsum(rng.normal(0, .05, (18, 3)), 0) * np.hanning(18)[:, None]
        limb(max(1, t - rng.integers(0, 7)), pts)
    P, par = grow(P, par, att, .3, 6, .42, rng, trop=(0, 0, .12), jit=.2, momentum=.55)
    r = radii(P, par, .006, 2.2, trunk_r)
    r = r * (1 + .4*np.exp(-P[:, 2]/.35)*(np.arange(len(P)) < 40))
    for lod in (0, 1):
        m = Mesh(); rg = np.random.default_rng(seed + 9)
        wood(m, P, par, r, rg, 0 if lod == 0 else .016, 1 if lod == 0 else .6, .05)
        pts, d = twig_points(P, par, r, .016, 40, rg)
        tC = cKDTree(np.array([c for c, _ in C])); dd, _ = tC.query(pts); pts = pts[dd < 2.9*H/18]
        want = clusters if lod == 0 else clusters // 3
        for v in range(4):
            b, f = gum_leafcluster(rg, 13 if lod == 0 else 7, *((.2, .026) if lod == 0 else (.34, .062)))
            n = want // 4; s = rg.choice(len(pts), n); a = rg.uniform(0, 6.28, n)
            X = np.stack([np.cos(a), np.sin(a), rg.normal(0, .2, n)], 1); X = unit(X); Y = unit(np.cross([0, 0, 1.0], X)); Z = np.cross(X, Y)
            place(m, b, f, pts[s] + rg.normal(0, .16, (n, 3)), X, Y, Z, rg.uniform(.75, 1.3, n), np.clip(rg.normal(.5, .25, n), 0, 1))
        m.save(f"{name}_lod{lod}")


if __name__ == "__main__":
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
    which = sys.argv[1:] or ["acacia", "gum"]
    if "acacia" in which:
        acacia("acacia_a", 11, 7.2, 6.6, .95, 1.9, .21, 1, 17000)
        acacia("acacia_b", 23, 9.0, 7.6, 1.1, 3.0, .25, 2, 21000)
        acacia("acacia_c", 37, 5.2, 4.3, .8, 1.1, .14, 1, 9000, lean=.7)
        acacia("acacia_d", 58, 11.5, 8.0, 1.3, 4.2, .31, 3, 26000, lean=.5)
        acacia("acacia_e", 71, 2.6, 2.0, .9, .4, .06, 2, 4200)
    if "gum" in which:
        eucalypt("gum_a", 5, 19, 5.6, 6.5, .38, 7600, 1.2, 34)
        eucalypt("gum_b", 16, 13, 5.2, 3.0, .28, 6200, 1.6, 28)
        eucalypt("gum_c", 28, 24, 6.4, 10, .46, 9000, .8, 40)
        eucalypt("gum_d", 40, 8, 3.4, 1.6, .14, 3200, 1.0, 18)
