"""Modelling with signed distances, in plain numpy (no bpy). The clay under every supporting character.

    s = Sdf(bone_index)                                      bone name -> column in the weight matrix
    s.ell("belly", (0, 0, .5), (.2, .18, .2), "spine_01", k=.08, tag="torso")
    s.tube("arm.L", pts, radii, BoneLine([...]), k=.03, tag="arm")
    V, F = polygonise(s, lo, hi, cell)                       even quads on the surface
    W = s.weights(V)                                         bone weights follow from the same shapes, so they are always smooth
    P = s.trace(origin, directions, far)                     the outermost surface point along rays: clothes and faces are laid on with this
"""
import math

import numpy as np


def A(*v):
    return np.array(v if len(v) > 1 else v[0], float)


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def rot(x=0.0, y=0.0, z=0.0):
    """3x3 rotation, degrees, applied X then Y then Z."""
    a, b, c = (math.radians(v) for v in (x, y, z))
    X = A([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = A([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = A([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def curve(points, n=24):
    """A smooth curve through a few points (Catmull-Rom), n samples evenly spaced along its length."""
    P = np.asarray(points, float)
    if len(P) == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 16, endpoint=False)[:, None]
        a, b, c, d = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.vstack(out + [P[-1:]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, out[:, i]) for i in range(3)], 1)


# ------------------------------------------------------------------------------------------------ weights along bones
class BoneLine:
    """Weights along a chain of bones. bones: [(name, head, tail), ...]"""

    def __init__(self, bones, blend=0.42):
        self.names = [b[0] for b in bones]
        self.P = np.array([np.array(bones[0][1], float)] + [np.array(b[2], float) for b in bones])
        self.S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.P, axis=0), axis=1))])
        self.blend = blend

    def points(self, n, smooth=2):
        s = np.linspace(0, self.S[-1], n)
        p = np.stack([np.interp(s, self.S, self.P[:, i]) for i in range(3)], 1)
        for _ in range(smooth):
            p[1:-1] = 0.25 * p[:-2] + 0.5 * p[1:-1] + 0.25 * p[2:]
        return p

    def s_of(self, X):
        """Distance along the chain of the nearest point."""
        best, s = np.full(len(X), 1e9), np.zeros(len(X))
        for i in range(len(self.names)):
            a, b = self.P[i], self.P[i + 1]
            ab = b - a
            t = np.clip((X - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
            d = np.linalg.norm(X - a - t[:, None] * ab, axis=1)
            m = d < best
            best[m], s[m] = d[m], (self.S[i] + t * (self.S[i + 1] - self.S[i]))[m]
        return s

    def at(self, s):
        """(n, bones) weights for distances s along the chain."""
        s = np.asarray(s, float)
        S, n = self.S, len(self.names)
        W = np.zeros((len(s), n))
        up = np.ones(len(s))
        for i in range(n):
            if i + 1 < n:
                r = self.blend * min(S[i + 1] - S[i], S[i + 2] - S[i + 1])
                nx = smoothstep(S[i + 1] - r, S[i + 1] + r, s)
            else:
                nx = np.zeros(len(s))
            W[:, i] = up * (1 - nx)
            up = up * nx
        return W


# ------------------------------------------------------------------------------------------------ the shapes
class Part:
    def __init__(self, name, fn, bone, k, tag, cut=False, reach=None):
        self.name, self.fn, self.bone, self.k, self.tag, self.cut = name, fn, bone, k, tag or name, cut
        self.reach = reach if reach is not None else k                        # over which distance its bones fade into the neighbours'


class Sdf:
    def __init__(self, bone_index):
        self.ix, self.parts = bone_index, []

    # ---- adding
    def ell(self, name, c, r, bone, k=0.0, tag=None, turn=None, cut=False, reach=None):
        c, r = A(c), A(r)
        R = None if turn is None else np.asarray(turn, float)

        def fn(X):
            p = X - c
            if R is not None:
                p = p @ R                                                     # into the ellipsoid's own axes
            k0 = np.linalg.norm(p / r, axis=1)
            k1 = np.linalg.norm(p / (r * r), axis=1)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        self.parts.append(Part(name, fn, bone, k, tag, cut, reach))
        return self

    def tube(self, name, pts, radii, bone, k=0.0, tag=None, squash=None, cut=False, reach=None):
        """Round cones along points. squash: (axis vector, factor): thinner along that axis by the factor."""
        pts = np.asarray(pts, float)
        rad = np.broadcast_to(np.asarray(radii, float), (len(pts),)).astype(float)
        S = None
        if squash is not None:
            ax = unit(A(squash[0]))
            S = np.eye(3) + (1 / squash[1] - 1) * np.outer(ax, ax)
            o = pts.mean(0)
            qts = (pts - o) @ S + o
        else:
            qts, o = pts, None

        def fn(X):
            Y = X if S is None else (X - o) @ S + o
            best = np.full(len(X), 1e9)
            for i in range(len(qts) - 1):
                a, ab = qts[i], qts[i + 1] - qts[i]
                t = np.clip((Y - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
                d = np.linalg.norm(Y - a - t[:, None] * ab, axis=1) - (rad[i] + (rad[i + 1] - rad[i]) * t)
                best = np.minimum(best, d)
            return best if S is None else best * min(1.0, squash[1] * 1.15)
        self.parts.append(Part(name, fn, bone, k, tag, cut, reach))
        return self

    def floor(self, z=0.0, k=0.01):
        """Nothing below z: flat soles."""
        self.parts.append(Part("floor", lambda X: X[:, 2] - z, None, k, "floor", True))
        return self

    # ---- asking
    def pick(self, tags):
        """A view of the same clay with only some tags in it."""
        s = Sdf(self.ix)
        s.parts = [p for p in self.parts if p.tag in tags]
        return s

    def plus(self, other):
        s = Sdf(self.ix)
        s.parts = self.parts + other.parts
        return s

    def __call__(self, X, chunk=200000):
        X = np.asarray(X, float)
        if len(X) > chunk:
            return np.concatenate([self(X[i:i + chunk]) for i in range(0, len(X), chunk)])
        d = None
        for p in self.parts:
            e = p.fn(X)
            if d is None:
                d = e
            elif p.cut:
                d = -smin(-d, e, p.k)
            else:
                d = smin(d, e, p.k)
        return d

    def normal(self, X, eps=None):
        X = np.asarray(X, float)
        e = eps or 1e-3 * max(np.ptp(X, axis=0).max(), 1e-3)
        g = np.zeros_like(X)
        for s in ((1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1)):
            g += np.outer(self(X + A(s) * e), s)
        return unit(g)

    def trace(self, o, D, far, steps=70):
        """Distance from o along the unit directions D to the outermost surface; rays that miss return 0."""
        D = np.asarray(D, float)
        o = np.broadcast_to(np.asarray(o, float), D.shape)
        t = np.full(len(D), float(far))
        for _ in range(steps):
            t = np.maximum(t - 0.85 * self(o + D * t[:, None]), 0.0)
        return t

    def weights(self, X, tags=None):
        """Bone weights: every shape pulls with the bones it belongs to, the nearer the stronger."""
        X = np.asarray(X, float)
        W = np.zeros((len(X), len(self.ix)))
        parts = [p for p in self.parts if p.bone is not None and not p.cut and (tags is None or p.tag in tags)]
        E = np.stack([p.fn(X) for p in parts], 1)
        near = E.min(1, keepdims=True)
        K = A([max(p.reach, 1e-4) for p in parts]) * 0.30
        S = np.exp(-(E - near) / K)
        S /= S.sum(1, keepdims=True)
        for i, p in enumerate(parts):
            if isinstance(p.bone, str):
                W[:, self.ix[p.bone]] += S[:, i]
            elif isinstance(p.bone, dict):
                for b, w in p.bone.items():
                    W[:, self.ix[b]] += S[:, i] * w
            else:
                w = p.bone.at(p.bone.s_of(X))
                for j, b in enumerate(p.bone.names):
                    W[:, self.ix[b]] += S[:, i] * w[:, j]
        return W

    def share(self, X, tag, soft):
        """How much a point belongs to the shapes with this tag, 0 to 1."""
        a = np.min([p.fn(X) for p in self.parts if p.tag == tag], 0)
        rest = [p.fn(X) for p in self.parts if p.tag != tag and not p.cut]
        if not rest:
            return np.ones(len(X))
        b = np.min(rest, 0)
        return 1 / (1 + np.exp(np.clip((a - b) / max(soft, 1e-6), -40, 40)))

    def tag_of(self, X):
        """Name of the nearest tag for each point."""
        ps = [p for p in self.parts if not p.cut]
        E = np.stack([p.fn(X) for p in ps], 1).argmin(1)
        t = np.array([p.tag for p in ps], dtype=object)
        return t[E]


# ------------------------------------------------------------------------------------------------ clay to polygons
def polygonise(sdf, lo, hi, cell, relax=6):
    """Surface nets: one vertex per crossed cell, then relaxed along the surface. Returns vertices and an (n, 4) array of quads, facing outwards."""
    lo, hi = A(lo), A(hi)
    c = 4
    n = (np.ceil((hi - lo) / (cell * c)).astype(int) + 1) * c + 1
    ax = [lo[i] + cell * np.arange(n[i]) for i in range(3)]
    # rough look first, details only near the surface
    m = (n - 1) // c
    cx = [lo[i] + cell * c * (np.arange(m[i]) + 0.5) for i in range(3)]
    G = np.stack(np.meshgrid(*cx, indexing="ij"), -1).reshape(-1, 3)
    D = sdf(G).reshape(m)
    near = np.abs(D) < cell * c * 1.9
    F = np.empty(n, "f")
    sign = np.where(D < 0, -1.0, 1.0)
    F[:-1, :-1, :-1] = np.repeat(np.repeat(np.repeat(sign, c, 0), c, 1), c, 2)
    F[-1], F[:, -1], F[:, :, -1] = 1, 1, 1
    M = np.zeros(n, bool)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                big = np.repeat(np.repeat(np.repeat(near, c, 0), c, 1), c, 2)
                M[dx:dx + big.shape[0], dy:dy + big.shape[1], dz:dz + big.shape[2]] |= big[:n[0] - dx, :n[1] - dy, :n[2] - dz]
    i, j, k = np.nonzero(M)
    F[i, j, k] = sdf(np.stack([ax[0][i], ax[1][j], ax[2][k]], 1))
    I = F < 0
    cnt = sum(I[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d].astype(np.int8) for a in (0, 1) for b in (0, 1) for d in (0, 1))
    act = (cnt > 0) & (cnt < 8)
    ci = np.stack(np.nonzero(act), 1)
    ident = np.full(act.shape, -1, int)
    ident[tuple(ci.T)] = np.arange(len(ci))
    off = np.array([(a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1)])
    val = np.stack([F[tuple((ci + o).T)] for o in off], 1).astype(float)
    acc, num = np.zeros((len(ci), 3)), np.zeros(len(ci))
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(off[a] - off[b]).sum() != 1:
                continue
            x = (val[:, a] < 0) != (val[:, b] < 0)
            t = np.where(x, val[:, a] / np.where(x, val[:, a] - val[:, b], 1), 0)
            acc += x[:, None] * (off[a] + t[:, None] * (off[b] - off[a]))
            num += x
    V = lo + cell * (ci + acc / num[:, None])
    quads = []
    for d in range(3):
        u, w = (d + 1) % 3, (d + 2) % 3
        sl0, sl1 = [slice(1, -1)] * 3, [slice(1, -1)] * 3
        sl0[d], sl1[d] = slice(0, -1), slice(1, None)
        a, b = I[tuple(sl0)], I[tuple(sl1)]
        for flip, mask in ((False, a & ~b), (True, ~a & b)):
            p = np.stack(np.nonzero(mask), 1)
            p[:, u] += 1
            p[:, w] += 1
            q = []
            for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                r = p.copy()
                r[:, u] += du
                r[:, w] += dw
                q.append(ident[tuple(r.T)])
            q = np.stack(q if not flip else q[::-1], 1)
            quads.append(q)
    Q = np.concatenate(quads)
    Q = Q[(Q >= 0).all(1)]
    nb = Neighbours(len(V), Q)
    for step in range(relax + 2):
        N = sdf.normal(V, cell * 0.25)
        if step >= 1:
            d = nb.mean(V) - V
            V = V + 0.6 * (d - (d * N).sum(1, keepdims=True) * N)
        V = V - np.clip(sdf(V), -cell, cell)[:, None] * N
    return V, Q


class Neighbours:
    def __init__(self, n, quads):
        e = np.concatenate([np.stack([quads[:, i], quads[:, (i + 1) % quads.shape[1]]], 1) for i in range(quads.shape[1])])
        e = np.unique(np.sort(e, 1), axis=0)
        self.a, self.b = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]])
        self.n = n
        self.c = np.maximum(np.bincount(self.a, minlength=n), 1)[:, None]

    def mean(self, X):
        X = np.asarray(X, float)
        out = np.stack([np.bincount(self.a, weights=X[self.b, i], minlength=self.n) for i in range(X.shape[1])], 1)
        return out / self.c


def smooth_field(W, quads, times=6, amount=0.5):
    nb = Neighbours(len(W), quads)
    for _ in range(times):
        W = W + amount * (nb.mean(W) - W)
    return W


# ------------------------------------------------------------------------------------------------ surfaces made of rings
def grid_faces(rows, cols, closed=False):
    """Quads of a rows x cols grid of points stored row by row. closed: the last column joins the first."""
    r, c = np.meshgrid(np.arange(rows - 1), np.arange(cols if closed else cols - 1), indexing="ij")
    r, c = r.ravel(), c.ravel()
    d = (c + 1) % cols
    return np.stack([r * cols + c, r * cols + d, (r + 1) * cols + d, (r + 1) * cols + c], 1)


def pieces(n, Q):
    """Number of the piece (its smallest vertex) for each of n vertices; faces that touch belong together."""
    E = np.concatenate([np.stack([Q[:, i], Q[:, (i + 1) % Q.shape[1]]], 1) for i in range(Q.shape[1])])
    lab = np.arange(n)
    while True:
        new = lab.copy()
        np.minimum.at(new, E[:, 0], lab[E[:, 1]])
        np.minimum.at(new, E[:, 1], lab[E[:, 0]])
        new = new[new]
        if (new == lab).all():
            return lab
        lab = new


def frames(pts, up):
    """Tangent, side and up vectors along a curve, without twisting. up: a start vector, or one per point."""
    T = unit(np.gradient(np.asarray(pts, float), axis=0))
    up = np.asarray(up, float)
    if up.ndim == 2:
        B = unit(np.cross(T, up))
        return T, B, np.cross(B, T)
    B, U = [], []
    for t in T:
        b = np.cross(t, up)
        b = b / max(np.linalg.norm(b), 1e-9)
        up = np.cross(b, t)
        B.append(b)
        U.append(up)
    return T, A(B), A(U)


def loft(pts, wide, thick, seg=16, up=(0, -1, 0), cap=3, power=2.0, bulge=1.0):
    """A solid along a curve with an elliptic cross-section: `wide` across (T x up), `thick` along up; numbers or one per point.
    power 2 = ellipse, 4 = rounded rectangle. Returns vertices, quads and for every vertex the position along the curve, 0-1."""
    pts = np.asarray(pts, float)
    n = len(pts)
    w, h = np.broadcast_to(np.asarray(wide, float), (n,)), np.broadcast_to(np.asarray(thick, float), (n,))
    T, B, U = frames(pts, up)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    cs, sn = np.cos(a), np.sin(a)
    e = 2.0 / power
    cs, sn = np.sign(cs) * np.abs(cs) ** e, np.sign(sn) * np.abs(sn) ** e
    rows, t = [], []

    def ring(i, k, along):
        return pts[i] + T[i] * along + k * (w[i] * cs[:, None] * B[i] + h[i] * sn[:, None] * U[i])
    u = np.linspace(0, 1, n)
    for j in range(cap, 0, -1):
        q = 0.5 * math.pi * j / cap
        rows.append(ring(0, max(math.cos(q), 1e-3), -math.sin(q) * min(w[0], h[0]) * bulge))
        t.append(0.0)
    for i in range(n):
        rows.append(ring(i, 1.0, 0.0))
        t.append(u[i])
    for j in range(1, cap + 1):
        q = 0.5 * math.pi * j / cap
        rows.append(ring(n - 1, max(math.cos(q), 1e-3), math.sin(q) * min(w[-1], h[-1]) * bulge))
        t.append(1.0)
    return np.concatenate(rows), grid_faces(len(rows), seg, True)[:, ::-1], np.repeat(t, seg)                # turned: they look outwards


def band(pts, out, side, wide, thick, seg=10, closed=True, power=3.0):
    """A strap or rolled hem along a curve: `wide` along side, `thick` along out (both half sizes). Returns vertices, quads, index of the curve point."""
    pts, out, side = (np.asarray(v, float) for v in (pts, out, side))
    n = len(pts)
    w, h = np.broadcast_to(np.asarray(wide, float), (n,)), np.broadcast_to(np.asarray(thick, float), (n,))
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    e = 2.0 / power
    cs, sn = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e
    V = pts[:, None] + (w[:, None] * cs)[..., None] * side[:, None] + (h[:, None] * sn)[..., None] * out[:, None]
    F = grid_faces(n + (1 if closed else 0), seg, True)
    if closed:
        F = F % (n * seg)
    else:
        F = np.vstack([F])
    return V.reshape(-1, 3), F, np.repeat(np.arange(n), seg)


def ball(seg=20, rings=12):
    """Unit sphere with its poles on the Z axis: vertices, quads (triangles at the poles repeat a corner)."""
    th = np.linspace(0, math.pi, rings + 1)
    ph = np.linspace(0, 2 * math.pi, seg, endpoint=False)
    th[0], th[-1] = 0.02, math.pi - 0.02
    V = np.stack([np.outer(np.sin(th), np.cos(ph)), np.outer(np.sin(th), np.sin(ph)), np.outer(np.cos(th), np.ones(seg))], -1).reshape(-1, 3)
    return V, grid_faces(rings + 1, seg, True)
