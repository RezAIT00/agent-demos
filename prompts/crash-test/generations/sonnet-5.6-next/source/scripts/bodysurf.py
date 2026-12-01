"""Loft-and-trim engine for car bodywork: smooth analytic surfaces, exact panel cuts, analytic normals."""
import math
import numpy as np
import bpy
from mathutils import Vector

import lib as L

PI = math.pi


def spline(keys):
    """Monotone-ish cubic (Catmull-Rom/Hermite) through (x, v) keys; clamps outside."""
    k = sorted(keys)
    xs = np.array([a for a, _ in k], float)
    vs = np.array([b for _, b in k], float)
    m = np.zeros_like(vs)
    d = np.diff(vs) / np.diff(xs)
    m[1:-1] = np.where(d[:-1] * d[1:] > 0, 2 * d[:-1] * d[1:] / (d[:-1] + d[1:] + 1e-12), 0.0)
    m[0], m[-1] = d[0], d[-1]

    def f(x):
        x = np.clip(np.asarray(x, float), xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x, "right") - 1, 0, len(xs) - 2)
        h = xs[i + 1] - xs[i]
        t = (x - xs[i]) / h
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * vs[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * vs[i + 1] + (t3 - t2) * h * m[i + 1]

    return f


# ---------------------------------------------------------------- 2D signed distance helpers
def poly_sdf(pts, q):
    """Signed distance of points q (N,2) to polygon pts; positive inside."""
    P = np.asarray(pts, float)
    q = np.asarray(q, float)
    d2 = np.full(len(q), 1e18)
    inside = np.zeros(len(q), bool)
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        e = b - a
        w = q - a
        t = np.clip((w @ e) / (e @ e + 1e-12), 0, 1)
        r = w - t[:, None] * e
        d2 = np.minimum(d2, (r * r).sum(1))
        if abs(b[1] - a[1]) > 1e-12:
            cond = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
            xi = a[0] + (q[:, 1] - a[1]) / (b[1] - a[1]) * e[0]
            inside ^= cond & (q[:, 0] < xi)
    d = np.sqrt(d2)
    return np.where(inside, d, -d)


def line_x(keys):
    """x as a function of z for a (possibly slanted) shut line given as [(z, x), ...]."""
    zs = np.array([k[0] for k in keys], float)
    xs = np.array([k[1] for k in keys], float)
    return lambda z: np.interp(z, zs, xs)


# ---------------------------------------------------------------- tabulated surface
class Surface:
    def __init__(self, table, flip_probe=None):
        """table: (nu, nv, 3). flip_probe: (iu, iv, direction) that the normal should agree with."""
        self.T = np.asarray(table, float)
        du = np.gradient(self.T, axis=0)
        dv = np.gradient(self.T, axis=1)
        N = np.cross(du, dv)
        ln = np.linalg.norm(N, axis=2)
        bad = ln < 1e-10
        N = N / np.where(bad, 1, ln)[..., None]
        for i in range(N.shape[0]):
            if bad[i].mean() > 0.5:
                j = i + 1 if i + 1 < N.shape[0] else i - 1
                N[i] = N[j]
        self.N = N
        self.sign = 1.0
        if flip_probe is not None:
            iu, iv, d = flip_probe
            iu = int(iu * (N.shape[0] - 1))
            iv = int(iv * (N.shape[1] - 1))
            if np.dot(N[iu, iv], d) < 0:
                self.N = -N
                self.sign = -1.0

    def _bil(self, A, u, v):
        nu, nv = A.shape[0], A.shape[1]
        x = np.clip(u, 0, 1) * (nu - 1)
        y = np.clip(v, 0, 1) * (nv - 1)
        i = np.minimum(x.astype(int), nu - 2)
        j = np.minimum(y.astype(int), nv - 2)
        fx = (x - i)[:, None]
        fy = (y - j)[:, None]
        return (A[i, j] * (1 - fx) * (1 - fy) + A[i + 1, j] * fx * (1 - fy) + A[i, j + 1] * (1 - fx) * fy + A[i + 1, j + 1] * fx * fy)

    def P(self, uv):
        return self._bil(self.T, uv[:, 0], uv[:, 1])

    def Nm(self, uv):
        n = self._bil(self.N, uv[:, 0], uv[:, 1])
        return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def grid(us, vs):
    nu, nv = len(us), len(vs)
    U, V = np.meshgrid(us, vs, indexing="ij")
    uv = np.stack([U.ravel(), V.ravel()], 1)
    idx = np.arange(nu * nv).reshape(nu, nv)
    a = idx[:-1, :-1].ravel()
    b = idx[1:, :-1].ravel()
    c = idx[1:, 1:].ravel()
    d = idx[:-1, 1:].ravel()
    tris = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    return uv, tris


def clip(surf, uv, tris, fn):
    """Keep the region where fn(positions) > 0, splitting triangles on the boundary."""
    if len(tris) == 0:
        return uv, tris
    f = np.asarray(fn(surf.P(uv)), float)
    f = np.where(np.abs(f) < 1e-9, 1e-9, f)
    ins = f > 0
    cnt = ins[tris].sum(1)
    keep = tris[cnt == 3]
    partial = tris[(cnt > 0) & (cnt < 3)]
    if len(partial):
        # unique crossing edges, solved by bisection on the real surface
        E = np.concatenate([partial[:, [0, 1]], partial[:, [1, 2]], partial[:, [2, 0]]])
        E = E[ins[E[:, 0]] != ins[E[:, 1]]]
        E = np.where(ins[E[:, 0]][:, None], E, E[:, ::-1])
        E = np.unique(E, axis=0)
        A, B = uv[E[:, 0]], uv[E[:, 1]]
        lo = np.zeros(len(E))
        hi = np.ones(len(E))
        for _ in range(11):
            mid = (lo + hi) / 2
            fm = fn(surf.P(A + (B - A) * mid[:, None]))
            lo = np.where(fm > 0, mid, lo)
            hi = np.where(fm > 0, hi, mid)
        newuv = A + (B - A) * lo[:, None]
        base = len(uv)
        lut = {(int(a), int(b)): base + k for k, (a, b) in enumerate(E)}
        uv = np.concatenate([uv, newuv])
        extra = []
        insl = ins
        for t in partial.tolist():
            poly = []
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]
                if insl[a]:
                    poly.append(a)
                if insl[a] != insl[b]:
                    poly.append(lut[(a, b) if insl[a] else (b, a)])
            for k in range(1, len(poly) - 1):
                extra.append((poly[0], poly[k], poly[k + 1]))
        if extra:
            keep = np.concatenate([keep, np.array(extra)])
    used = np.unique(keep)
    remap = -np.ones(len(uv), int)
    remap[used] = np.arange(len(used))
    return uv[used], remap[keep]


class Patch:
    """A trimmed region of a surface (positions, normals, triangles)."""

    def __init__(self, P, N, tris):
        self.P, self.N, self.tris = P, N, tris

    @staticmethod
    def cut(surf, us, vs, constraints=()):
        uv, tris = grid(us, vs)
        for fn in constraints:
            uv, tris = clip(surf, uv, tris, fn)
            if len(tris) == 0:
                break
        P = surf.P(uv)
        N = surf.Nm(uv)
        return Patch(P, N, tris).welded()

    def welded(self, tol=1.5e-4):
        if len(self.P) == 0:
            return self
        key = np.round(self.P / tol).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.ravel()
        tris = inv[self.tris]
        ok = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])
        tris = tris[ok]
        P, N = self.P[first], self.N[first]
        used = np.unique(tris)
        remap = -np.ones(len(P), int)
        remap[used] = np.arange(len(used))
        # consistent winding against the analytic normals
        tris = remap[tris]
        P, N = P[used], N[used]
        fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
        flip = (fn * (N[tris[:, 0]] + N[tris[:, 1]] + N[tris[:, 2]])).sum(1) < 0
        tris = np.where(flip[:, None], tris[:, [0, 2, 1]], tris)
        return Patch(P, N, tris)

    def mirrored(self):
        s = np.array([1, -1, 1.0])
        return Patch(self.P * s, self.N * s, self.tris[:, [0, 2, 1]])

    def merged(self, other):
        return Patch(np.concatenate([self.P, other.P]), np.concatenate([self.N, other.N]),
                     np.concatenate([self.tris, other.tris + len(self.P)])).welded()

    def both(self):
        return self.merged(self.mirrored())

    def offset(self, d):
        return Patch(self.P + self.N * d, self.N, self.tris)

    def boundary_edges(self):
        t = self.tris
        E = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        fwd = set(map(tuple, E.tolist()))
        return [(a, b) for a, b in E.tolist() if (b, a) not in fwd]

    def loops(self):
        """Ordered boundary polylines as arrays of positions."""
        nxt = {}
        for a, b in self.boundary_edges():
            nxt.setdefault(a, []).append(b)
        loops = []
        while nxt:
            start = next(iter(nxt))
            cur = start
            seq = [cur]
            while cur in nxt:
                b = nxt[cur].pop()
                if not nxt[cur]:
                    del nxt[cur]
                cur = b
                if cur == start:
                    break
                seq.append(cur)
            if len(seq) > 3:
                loops.append(self.P[seq])
        return loops

    def to_object(self, name, mat, inner=None, thick=0.004, flange=0.014, edge_mat=None):
        P, N, T = self.P, self.N, self.tris
        n = len(P)
        if n == 0 or len(T) == 0:
            raise ValueError("empty panel " + name)
        verts = [P]
        normals = [N]
        faces = [T]
        mats = [np.zeros(len(T), int)]
        smooth = [np.ones(len(T), bool)]
        base = n
        if thick > 0:
            verts.append(P - N * thick)
            normals.append(-N)
            faces.append(T[:, [0, 2, 1]] + base)
            mats.append(np.full(len(T), 1))
            smooth.append(np.ones(len(T), bool))
            base += n
        rim_quads = []
        if flange > 0:
            be = self.boundary_edges()
            if be:
                be = np.array(be)
                ids = np.unique(be)
                lut = -np.ones(n, int)
                lut[ids] = np.arange(len(ids))
                top = P[ids]
                bot = P[ids] - N[ids] * flange
                m = len(ids)
                verts += [top, bot]
                a, b = lut[be[:, 0]], lut[be[:, 1]]
                quads = np.stack([base + b, base + a, base + m + a, base + m + b], 1)
                rim_quads = quads.tolist()
                # rim normals point away from the panel in the surface plane
                edge = P[be[:, 1]] - P[be[:, 0]]
                out = np.cross(edge, N[be[:, 0]])
                out /= np.linalg.norm(out, axis=1)[:, None] + 1e-12
                acc = np.zeros((m, 3))
                np.add.at(acc, a, out)
                np.add.at(acc, b, out)
                acc /= np.linalg.norm(acc, axis=1)[:, None] + 1e-12
                tn = acc * 0.82 + N[ids] * 0.57
                tn /= np.linalg.norm(tn, axis=1)[:, None]
                normals += [tn, acc]
        V = np.concatenate(verts)
        Nn = np.concatenate(normals)
        F = [tuple(f) for arr in faces for f in arr.tolist()] + [tuple(q) for q in rim_quads]
        mi = np.concatenate(mats + [np.full(len(rim_quads), 2 if edge_mat is not None else 0, int)])
        sm = np.concatenate(smooth + [np.ones(len(rim_quads), bool)])
        me = bpy.data.meshes.new(name)
        me.from_pydata(V.tolist(), [], F)
        me.materials.append(mat)
        me.materials.append(inner if inner is not None else mat)
        me.materials.append(edge_mat if edge_mat is not None else mat)
        me.polygons.foreach_set("material_index", mi.astype(np.int32))
        me.polygons.foreach_set("use_smooth", sm)
        me.update()
        try:
            me.normals_split_custom_set_from_vertices([tuple(v) for v in Nn.tolist()])
        except Exception as e:
            print("custom normals failed", name, e)
        o = bpy.data.objects.new(name, me)
        L.link(o)
        return o


def sweep_loop(name, pts, r, mat, seg=6, closed=True, lift=0.0, every=1):
    P = np.asarray(pts)[::every]
    if len(P) < 4:
        return None
    # even spacing keeps the tube clean over irregular trim vertices
    Q = np.vstack([P, P[:1]]) if closed else P
    ln = L.path_len(Q)
    Q = L.resample(Q, max(8, int(ln / 0.018)))
    if closed:
        Q = Q[:-1]
        for _ in range(3):
            Q = 0.5 * Q + 0.25 * (np.roll(Q, 1, 0) + np.roll(Q, -1, 0))
        return L.sweep(name, Q, r, seg, mat, closed=True, caps=False)
    return L.sweep(name, Q, r, seg, mat)


# ---------------------------------------------------------------- the three body surface families
class SideLoft:
    """Lower body, left half. u runs along the plan outline from nose centre to tail centre; v from sill to top edge."""

    def __init__(self, p):
        self.p = p
        nu, nv = 2200, 261
        hs = np.linspace(0, 1, nv)
        cols = []
        for h in hs:
            cols.append(self._outline(h, nu))
        T = np.stack(cols, 1)
        self.s = Surface(T, flip_probe=(0.5, 0.5, (0, 1, 0)))

    # front/rear extremities at height fraction h
    def x_front_h(self, h):
        p = self.p
        z = p["zb"](p["x_front_ref"]) + h * (p["zt"](p["x_front_ref"]) - p["zb"](p["x_front_ref"]))
        return p["nose"](z)

    def x_rear_h(self, h):
        p = self.p
        z = p["zb"](p["x_rear_ref"]) + h * (p["zt"](p["x_rear_ref"]) - p["zb"](p["x_rear_ref"]))
        return p["tail"](z)

    def _outline(self, h, nu):
        p = self.p
        xf, xr = float(self.x_front_h(h)), float(self.x_rear_h(h))
        cf, cr, nf, nr = p["x_corner_f"], p["x_corner_r"], p["n_f"], p["n_r"]
        th = np.linspace(0, PI / 2, 700)
        xa = cf + (xf - cf) * np.cos(th) ** (2 / nf)
        ya = np.sin(th) ** (2 / nf)
        xm = np.linspace(cf, cr, 900)[1:-1]
        ym = np.ones_like(xm)
        th2 = th[::-1]
        xb = cr + (xr - cr) * np.cos(th2) ** (2 / nr)
        yb = np.sin(th2) ** (2 / nr)
        x = np.concatenate([xa, xm, xb])
        yn = np.concatenate([ya, ym, yb])
        z = p["zb"](x) + h * (p["zt"](x) - p["zb"](x))
        y = self.width(x, z, h) * yn
        pts = np.stack([x, y, z], 1)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts[:, :2], axis=0), axis=1))])
        s = np.linspace(0, d[-1], nu)
        return np.stack([np.interp(s, d, pts[:, k]) for k in range(3)], 1)

    def width(self, x, z, h):
        p = self.p
        w = p["W"](x) * p["P"](h)
        w = w + p["features"](x, z, h)
        return w

    # analytic helpers for fitting trim
    def h_of(self, x, z):
        p = self.p
        return np.clip((z - p["zb"](x)) / (p["zt"](x) - p["zb"](x)), 0, 1)

    def y_at(self, x, z):
        p = self.p
        x = np.atleast_1d(np.asarray(x, float))
        z = np.atleast_1d(np.asarray(z, float)) * np.ones_like(x)
        h = self.h_of(x, z)
        xf = self.x_front_h(h)
        xr = self.x_rear_h(h)
        cf, cr = p["x_corner_f"], p["x_corner_r"]
        uf = np.clip((x - cf) / np.maximum(xf - cf, 1e-6), 0, 1)
        ur = np.clip((cr - x) / np.maximum(cr - xr, 1e-6), 0, 1)
        yn = np.where(x > cf, np.clip(1 - uf ** p["n_f"], 0, 1) ** (1 / p["n_f"]), 1.0)
        yn = np.where(x < cr, np.clip(1 - ur ** p["n_r"], 0, 1) ** (1 / p["n_r"]), yn)
        return self.width(x, z, h) * yn

    def _end_at(self, y, z, front):
        p = self.p
        y = np.atleast_1d(np.asarray(y, float))
        z = np.atleast_1d(np.asarray(z, float)) * np.ones_like(y)
        ref = p["x_front_ref"] if front else p["x_rear_ref"]
        h = self.h_of(ref, z)
        xe = self.x_front_h(h) if front else self.x_rear_h(h)
        c = p["x_corner_f"] if front else p["x_corner_r"]
        n = p["n_f"] if front else p["n_r"]
        x = (c + xe) / 2
        for _ in range(6):
            wid = np.maximum(self.width(x, z, h), 1e-3)
            q = np.clip(np.abs(y) / wid, 0, 0.9999)
            u = (1 - q ** n) ** (1 / n)
            x = c + (xe - c) * u
        return x

    def front_x(self, y, z):
        return self._end_at(y, z, True)

    def rear_x(self, y, z):
        return self._end_at(y, z, False)

    def top_edge(self):
        return self.s.T[:, -1, :]


class DeckLoft:
    """Bonnet / boot lid spanning from the side loft's top edge to the centreline."""

    def __init__(self, side, x_limit, front, crown, extra=None, nr=121):
        E = side.top_edge()
        if front:
            sel = E[E[:, 0] >= x_limit - 0.03]
            idx = len(sel)
            sel = E[: idx]
        else:
            first = int(np.argmax(E[:, 0] <= x_limit + 0.03))
            sel = E[first:][::-1]
        self.E = sel
        r = np.linspace(0, 1, nr)
        T = np.zeros((len(sel), nr, 3))
        for j, rr in enumerate(r):
            y = sel[:, 1] * (1 - rr)
            z = sel[:, 2] + crown(sel[:, 0]) * (1 - (1 - rr) ** 2.2)
            if extra is not None:
                z = z + extra(sel[:, 0], y, sel[:, 1])
            T[:, j, 0] = sel[:, 0]
            T[:, j, 1] = y
            T[:, j, 2] = z
        self.s = Surface(T, flip_probe=(0.5, 0.6, (0, 0, 1)))


class GreenLoft:
    """Cabin: belt line -> roof edge -> roof centre, left half. u along x (rear to front), v belt to centre."""

    def __init__(self, x0, x1, belt_y, belt_z, roof_y, roof_z, crown_z, corner=0.075, nu=900, nv=241):
        self.x0, self.x1 = x0, x1
        self.by, self.bz, self.ry, self.rz, self.cz = belt_y, belt_z, roof_y, roof_z, crown_z
        xs = np.linspace(x0, x1, nu)
        by, bz = belt_y(xs), belt_z(xs)
        ry, rz = roof_y(xs), roof_z(xs)
        cz = crown_z(xs)
        B = np.stack([by, bz], 1)
        R = np.stack([ry, rz], 1)
        C = np.stack([np.zeros_like(xs), cz], 1)

        def toward(a, b, d):
            v = b - a
            ln = np.linalg.norm(v, axis=1)
            f = np.minimum(d / np.maximum(ln, 1e-6), 0.45)
            return a + v * f[:, None]

        R1 = toward(R, B, corner)
        R2 = toward(R, C, corner * 1.35)
        side_ctrl = (B + R1) / 2 + np.stack([np.full_like(xs, 0.022), np.zeros_like(xs)], 1)
        top_ctrl = (R2 + C) / 2 + np.stack([np.zeros_like(xs), 0.018 + np.zeros_like(xs)], 1)

        def qb(a, c, b, t):
            return (1 - t)[None, :, None] * 0 if False else None

        def quad(a, c, b, n):
            t = np.linspace(0, 1, n)[None, :, None]
            return (1 - t) ** 2 * a[:, None, :] + 2 * (1 - t) * t * c[:, None, :] + t ** 2 * b[:, None, :]

        n1 = int(nv * 0.45)
        n2 = int(nv * 0.17)
        n3 = nv - n1 - n2
        s1 = quad(B, side_ctrl, R1, n1 + 1)[:, :-1]
        s2 = quad(R1, R, R2, n2 + 1)[:, :-1]
        s3 = quad(R2, top_ctrl, C, n3)
        yz = np.concatenate([s1, s2, s3], 1)
        T = np.zeros((nu, yz.shape[1], 3))
        T[:, :, 0] = xs[:, None]
        T[:, :, 1:] = yz
        self.s = Surface(T, flip_probe=(0.5, 0.2, (0, 1, 0)))
        self.v_side = n1 / (yz.shape[1] - 1)
        self.v_roof = (n1 + n2) / (yz.shape[1] - 1)

    def u(self, x):
        return (x - self.x0) / (self.x1 - self.x0)

    def side_point(self, x, z):
        """Point on the side glass surface at (x, z)."""
        iu = int(np.clip(self.u(x), 0, 1) * (self.s.T.shape[0] - 1))
        col = self.s.T[iu, : int(self.v_side * (self.s.T.shape[1] - 1)) + 1]
        o = np.argsort(col[:, 2])
        y = np.interp(z, col[o, 2], col[o, 1])
        return np.array([x, y, z])
