"""Sculpting in numpy for Marmalade: signed distance shapes, ray casting, a surface mesher, relaxation on a surface, and smooth fields on a mesh.

Everything is vectorised over arrays of points (N, 3) in metres. A "shape" is a function p -> signed distance (negative inside)."""
import math

import numpy as np

from core import meshkit

A = lambda *v: np.array(v[0] if len(v) == 1 else v, float)


# ------------------------------------------------------------------ small helpers
def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def step(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(p, c, s):
    """Gaussian blob of size s (number or per axis) round c."""
    return np.exp(-(((p - A(c)) / np.asarray(s, float)) ** 2).sum(-1))


def softabs(x, e):
    return np.sqrt(x * x + e * e) - e


# ------------------------------------------------------------------ shapes
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def ellipsoid(p, c, r, R=None, power=2.0):
    """Distance to an ellipsoid (first order). power > 2 makes it squarer, R (3x3, columns = its axes) turns it."""
    q = p - A(c)
    if R is not None:
        q = q @ R
    r = np.asarray(r, float)
    a = np.abs(q / r) + 1e-9
    if power == 2.0:
        k0 = np.sqrt((a * a).sum(-1))
        k1 = np.sqrt(((a / r) ** 2).sum(-1))
        return k0 * (k0 - 1) / k1
    k0 = (a ** power).sum(-1) ** (1 / power)
    g = a ** (power - 1) / r * (k0 ** (1 - power))[:, None]
    return (k0 - 1) / np.maximum(np.linalg.norm(g, axis=-1), 1e-9)


def limb(p, pts, radii, flat=None):
    """A tube through pts with a radius at each. Smooth at the joints because the radius is interpolated along the closest segment."""
    pts, radii = np.asarray(pts, float), np.asarray(radii, float)
    best = np.full(len(p), 1e9)
    for a, b, ra, rb in zip(pts, pts[1:], radii, radii[1:]):
        ab = b - a
        t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - a - t[:, None] * ab, axis=-1) - (ra + (rb - ra) * t))
    return best


def grad(f, p, e=2e-4):
    g = np.empty_like(p)
    for i in range(3):
        d = np.zeros(3)
        d[i] = e
        g[:, i] = f(p + d) - f(p - d)
    return g / (2 * e)


def normals_of(f, p):
    return unit(grad(f, p))


def project(f, p, n=3, limit=0.02):
    """Move points onto the surface of f along its gradient."""
    for _ in range(n):
        d = f(p)
        g = grad(f, p)
        s = d / np.maximum((g * g).sum(-1), 0.05)
        p = p - np.clip(s, -limit, limit)[:, None] * g
    return p


def cast(f, o, d, t0, t1, steps=48, enter=False):
    """Distance along rays o + t d where f changes sign: the first way out (enter=False, starting inside) or the first way in (enter=True)."""
    o = np.broadcast_to(np.asarray(o, float), d.shape)
    ts = np.linspace(t0, t1, steps)
    lo, hi = np.full(len(d), t0), np.full(len(d), t1)
    found = np.zeros(len(d), bool)
    prev = f(o + d * t0)
    for a, b in zip(ts, ts[1:]):
        cur = f(o + d * b)
        hit = ~found & ((prev > 0) & (cur <= 0) if enter else (prev < 0) & (cur >= 0))
        lo[hit], hi[hit] = a, b
        found |= hit
        prev = cur
        if found.all():
            break
    for _ in range(18):
        m = 0.5 * (lo + hi)
        v = f(o + d * m[:, None])
        inside = v > 0 if enter else v < 0
        lo, hi = np.where(inside, m, lo), np.where(inside, hi, m)
    t = 0.5 * (lo + hi)
    t[~found] = np.nan
    return t


# ------------------------------------------------------------------ meshing
def surface_nets(f, lo, hi, cell):
    """Quads on the surface of f inside a box."""
    lo, hi = A(lo), A(hi)
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    ax = [lo[i] + cell * np.arange(n[i]) for i in range(3)]
    S = np.empty(n)
    YZ = np.stack(np.meshgrid(ax[1], ax[2], indexing="ij"), -1).reshape(-1, 2)
    block = max(1, 200000 // len(YZ))
    for i in range(0, n[0], block):
        xs = ax[0][i:i + block]
        P = np.empty((len(xs) * len(YZ), 3))
        P[:, 0] = np.repeat(xs, len(YZ))
        P[:, 1:] = np.tile(YZ, (len(xs), 1))
        S[i:i + block] = f(P).reshape(len(xs), n[1], n[2])
    s = S < 0
    cor = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    cut = lambda X, c: X[c[0]:n[0] - 1 + c[0], c[1]:n[1] - 1 + c[1], c[2]:n[2] - 1 + c[2]]
    cnt = sum(cut(s, c).astype(np.int8) for c in cor)
    act = (cnt > 0) & (cnt < 8)
    where = np.argwhere(act)
    idx = np.full(act.shape, -1, int)
    idx[act] = np.arange(len(where))
    V, W = np.zeros((len(where), 3)), np.zeros(len(where))
    for a in cor:
        for i in range(3):
            if a[i]:
                continue
            b = tuple(1 if j == i else a[j] for j in range(3))
            va, vb = cut(S, a)[act], cut(S, b)[act]
            x = (va < 0) != (vb < 0)
            t = np.where(x, va / np.where(x, va - vb, 1), 0)
            q = np.tile(A(a), (len(where), 1))
            q[:, i] += t
            V[x] += q[x]
            W[x] += 1
    V = lo + cell * (where + V / np.maximum(W, 1)[:, None])
    F = []
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        sl = [slice(None)] * 3
        sl[i] = slice(0, n[i] - 1)
        a = s[tuple(sl)]
        sl[i] = slice(1, n[i])
        b = s[tuple(sl)]
        e = np.argwhere(a != b)
        e = e[(e[:, j] > 0) & (e[:, k] > 0) & (e[:, j] < n[j] - 1) & (e[:, k] < n[k] - 1)]
        out = a[tuple(e.T)]
        q = []
        for dj, dk in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            c = e.copy()
            c[:, j] += dj
            c[:, k] += dk
            q.append(idx[tuple(c.T)])
        q = np.stack(q, 1)
        q[~out] = q[~out][:, ::-1]
        F.append(q)
    F = np.concatenate(F)
    return V, F[(F >= 0).all(1)]


class Net:
    """Neighbourhood of a mesh: averages, smoothing, relaxing on a surface, fields that fade out smoothly."""

    def __init__(self, n, faces):
        e = set()
        for f in faces:
            for a, b in zip(f, tuple(f[1:]) + (f[0],)):
                e.add((min(a, b), max(a, b)))
        e = np.array(sorted(e), int).reshape(-1, 2)
        self.n, self.edges = n, e
        self.i, self.j = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]])
        self.deg = np.maximum(np.bincount(self.i, minlength=n), 1)

    def mean(self, X):
        if X.ndim == 1:
            return np.bincount(self.i, X[self.j], self.n) / self.deg
        return np.stack([np.bincount(self.i, X[self.j, a], self.n) for a in range(X.shape[1])], 1) / self.deg[:, None]

    def smooth(self, X, it=10, lam=0.5, free=None):
        X = X.astype(float).copy()
        for _ in range(it):
            d = lam * (self.mean(X) - X)
            X += d if free is None else d * (free if X.ndim == 1 else free[:, None])
        return X

    def relax(self, P, f, free, it=20, lam=0.6):
        """Even out the spacing of points that stay on the surface of f."""
        for i in range(it):
            Q = P + lam * (self.mean(P) - P) * free[:, None]
            m = free > 0
            Q[m] = project(f, Q[m], 1)
            P = Q
        m = free > 0
        P[m] = project(f, P[m], 2)
        return P

    def spread(self, X, pinned, it=400, tol=1e-4):
        """Harmonic field: keeps the pinned values and blends smoothly in between (conjugate gradients on the mesh)."""
        one = X.ndim == 1
        X = (X[:, None] if one else X).astype(float)
        free = (~pinned)[:, None]
        deg = self.deg[:, None]
        L = lambda Y: deg * (Y - self.mean(Y))
        P = np.where(free, 0.0, X)
        r = -L(P) * free
        x, p, rr = np.zeros_like(X), r.copy(), (r * r).sum(0)
        stop = np.maximum(rr * tol * tol, 1e-30)
        for _ in range(it):
            Ap = L(p) * free
            a = rr / np.maximum((p * Ap).sum(0), 1e-30)
            x += a * p
            r -= a * Ap
            new = (r * r).sum(0)
            if (new <= stop).all():
                break
            p = r + p * (new / np.maximum(rr, 1e-30))
            rr = new
        out = P + x
        return out[:, 0] if one else out


def rows(poly, s):
    """Points at fractions s along each polyline. poly: (J, N, 3) -> (len(s), N, 3)."""
    d = np.linalg.norm(np.diff(poly, axis=0), axis=-1)
    c = np.vstack([np.zeros(poly.shape[1]), np.cumsum(d, 0)])
    c /= np.maximum(c[-1], 1e-9)
    out = np.empty((len(s), poly.shape[1], poly.shape[2]))
    for n in range(poly.shape[1]):
        for a in range(poly.shape[2]):
            out[:, n, a] = np.interp(s, c[:, n], poly[:, n, a])
    return out


# ------------------------------------------------------------------ output
class Kit(meshkit.Kit):
    """meshkit's kit plus a colour per vertex (attribute "tint", linear) and named vertex masks (attributes, 0-1)."""

    def __init__(self, prefix):
        super().__init__(prefix)
        self.tints, self.masks = [], {}

    def add(self, name, verts, faces, mat, weights=None, morphs=None, tint=None, masks=None):
        n0 = self.n
        super().add(name, verts, faces, mat, weights, morphs)
        n = self.n - n0
        t = np.ones((n, 4))
        if tint is not None:
            t[:, :3] = np.broadcast_to(np.asarray(tint, float)[..., :3], (n, 3))
        self.tints.append(t)
        for k, v in (masks or {}).items():
            self.masks.setdefault(k, []).append((n0, np.broadcast_to(np.asarray(v, float), (n,))))
        return self

    @staticmethod
    def tube_geometry(*a, **kw):
        """core/meshkit.py winds some tubes inside out: fur then grows inwards and bumps turn into dents."""
        v, f, src = meshkit.Kit.tube_geometry(*a, **kw)
        t = np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)])
        x = v - v.mean(0)
        if (x[t[:, 0]] * np.cross(x[t[:, 1]], x[t[:, 2]])).sum() < 0:
            f = [tuple(reversed(q)) for q in f]
        return v, f, src

    def mask(self, name, start, values):
        """A mask for points that are already in the kit, from number `start` on."""
        self.masks.setdefault(name, []).append((start, np.asarray(values, float)))

    def paint(self, ob):
        a = ob.data.attributes.new("tint", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.concatenate(self.tints).astype("f").ravel())
        for k, parts in self.masks.items():
            v = np.zeros(self.n, "f")
            for s, x in parts:
                v[s:s + len(x)] = x
            ob.data.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v)
        return ob

    def skinned(self, name, collection, rig, keys=()):
        return self.paint(super().skinned(name, collection, rig, keys))


def lin(hex_color):
    return A(meshkit.srgb(hex_color)[:3])


def turn(a, b):
    """3x3 matrix whose columns are an orthonormal frame: Y along a, Z as close to b as possible."""
    y = unit(A(a))
    x = unit(np.cross(y, A(b)))
    return np.stack([x, y, np.cross(x, y)], 1)


def rot(axis, deg):
    from mathutils import Matrix
    return np.array(Matrix.Rotation(math.radians(deg), 3, axis))
