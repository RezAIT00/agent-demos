"""05's mesh builder: rounded boards, posts, prisms, turned shapes, all bent by a stack of transforms, so that a whole house can lean and bulge.
Only numpy; bpy is needed in to_object() alone. Materials are named by tuples: ("plaster", "#EBD8B4"). mats05.py turns them into real ones: one material
per kind, the colour is stored per point. Things that repeat (windows, doors, bulbs, benches) are noted with inst() and placed as instances by inst05.py."""
import math
from contextlib import contextmanager

import numpy as np

A = lambda v: np.asarray(v, float)
WOODEN = ("wood", "timber", "paint", "floorwax", "sillwood")                             # their materials read rest_position


class Wobble:
    """Smooth, repeatable noise, about -1..1."""

    def __init__(self, seed, n=7, dims=3):
        r = np.random.default_rng(seed)
        k = r.normal(size=(n, dims))
        self.k = k / np.linalg.norm(k, axis=1, keepdims=True) * r.uniform(0.6, 1.5, (n, 1))
        self.p = r.uniform(0, 2 * math.pi, n)
        self.a = 1.6 / n

    def __call__(self, *x):
        x = np.stack(np.broadcast_arrays(*[A(q) for q in x]), -1)
        return np.sin(x @ self.k.T * 2.2 + self.p).sum(-1) * self.a


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-A(a), -A(b), k)


def smooth(e0, e1, x):
    t = np.clip((A(x) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def rot(x=0.0, y=0.0, z=0.0):
    """Degrees, applied x, then y, then z."""
    a, b, c = (math.radians(v) for v in (x, y, z))
    X = A([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = A([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = A([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


class B:
    def __init__(self):
        self.V, self.F, self.M, self.S, self.L, self.U, self.C, self.G, self.T = [], [], [], [], [], [], [], [], []
        self.chance = np.random.default_rng(99)                  # only for the grain of boards, never for shapes
        self.n, self.mats, self.tf, self.marks = 0, [], [], {}
        self.placed = []                                         # (part key, origin, 3x3 rotation, scale, attributes)

    # ---- transforms
    @contextmanager
    def bend(self, fn):
        """Everything inside is passed through fn(points Nx3) -> points. The innermost comes first."""
        self.tf.append(fn)
        try:
            yield self
        finally:
            self.tf.pop()

    def at(self, pos=(0, 0, 0), R=None, scale=1.0):
        pos, R = A(pos), None if R is None else A(R)
        return self.bend(lambda P: (P * scale if R is None else (P * scale) @ R.T) + pos)

    def frame(self, o, u, v, n):
        """Local x, y, z are laid along the vectors u, v, n from the point o."""
        M = np.stack([A(u), A(v), A(n)])
        return self.bend(lambda P: P @ M + A(o))

    def world(self, P):
        P = np.atleast_2d(A(P))
        for fn in reversed(self.tf):
            P = fn(P)
        return P

    def mark(self, name, p):
        self.marks[name] = self.world(p)[0]

    def inst(self, part, p=(0, 0, 0), R=None, scale=1.0, **at):
        """Place a part of parts05.py here. The bends are applied to its place and direction, the part itself stays rigid, like a real window in a
        crooked wall. at: tint, tint2, glow (hex or linear rgb), lit_at, rnd: what its materials read from the instance."""
        R = np.eye(3) if R is None else A(R)
        p, e = A(p), 0.05
        q = self.world([p, p + R[:, 0] * e, p + R[:, 1] * e, p + R[:, 2] * e])
        M = (q[1:] - q[0]) / e
        k = np.linalg.norm(M, axis=1)
        x, z = M[0] / k[0], M[2] - M[0] * (M[2] @ M[0]) / (M[0] @ M[0])      # keep the direction to the right and the facing, square the rest
        z /= np.linalg.norm(z)
        y = np.cross(z, x)
        s = np.broadcast_to(A(scale), (3,)) * (k if k.max() / k.min() > 1.25 or abs(k.mean() - 1) > 0.25 else 1.0)
        self.placed.append((part, q[0], np.stack([x, y, z], 1), s, at))

    # ---- the one way in
    def put(self, v, f, mat, smooth_=False, lit=0.0, uv=None, up=None, rest=None, tip=0.0):
        """f: array (n, 4), or a list of index tuples. up: which way an open sheet looks; closed shapes find it themselves. lit: lit_at of these points.
        rest: coordinates of the wood grain (z along the board), otherwise the place in the object. tip: 0 at the twig, 1 at the point of a needle."""
        v = self.world(v)
        quads = isinstance(f, np.ndarray)
        # which way do the faces look?
        if quads:
            nr = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])
            c = v[f].mean(1)
        else:
            nr, c = [], []
            for q in f:
                p = v[list(q)]
                nr.append(np.cross(p, np.roll(p, -1, 0)).sum(0))
                c.append(p.mean(0))
            nr, c = A(nr), A(c)
        ref = (c - v.mean(0)) if up is None else np.broadcast_to(self.world([(0, 0, 0), up])[1] - self.world([(0, 0, 0)])[0], c.shape)
        if (nr * ref).sum() < 0:
            f = f[:, ::-1] if quads else [tuple(reversed(q)) for q in f]
        slot = (mat[0], mat[1] if isinstance(mat[1], str) and (mat[1].startswith("@") or mat[0] == "floor") else None)
        if slot not in self.mats:
            self.mats.append(slot)
        m = self.mats.index(slot)
        self.C.append((mat, len(v)))
        self.V.append(v)
        self.F.append((f + self.n) if quads else [tuple(i + self.n for i in q) for q in f])
        self.M += [m] * len(f)
        self.S += [smooth_] * len(f)
        self.L.append(np.broadcast_to(A(lit), (len(v),)))
        self.U.append(np.zeros((len(v), 2)) if uv is None else A(uv))
        self.G.append(v if rest is None else A(rest) + self.chance.uniform(-40, 40, 3))
        self.T.append(np.broadcast_to(A(tip), (len(v),)))
        self.n += len(v)

    # ---- shapes
    @staticmethod
    def rings(R, N, closed=True, caps=True):
        """Faces between R rings of N points."""
        i, j = np.meshgrid(np.arange(R - 1), np.arange(N if closed else N - 1), indexing="ij")
        i, j = i.ravel(), j.ravel()
        k = (j + 1) % N
        q = np.stack([i * N + j, i * N + k, (i + 1) * N + k, (i + 1) * N + j], 1)
        if not caps:
            return q
        return [tuple(x) for x in q.tolist()] + [tuple(range(N - 1, -1, -1)), tuple(range((R - 1) * N, R * N))]

    def loft(self, P, mat, caps=True, smooth_=False, closed=True, **k):
        P = A(P)
        self.put(P.reshape(-1, 3), self.rings(P.shape[0], P.shape[1], closed, caps), mat, smooth_, **k)

    def sheet(self, P, mat, up=(0, 0, 1), smooth_=True, **k):
        P = A(P)
        self.put(P.reshape(-1, 3), self.rings(P.shape[0], P.shape[1], False, False), mat, smooth_, up=up, **k)

    def tiles(self, P, uv, mat, up=(0, 0, 1), **k):
        """A sheet whose faces do not share points, so that uv may jump from face to face. P: (n, m, 3); uv: function(corners (k, 4, 3) in local space, normals (k, 3)) -> (k, 4, 2)."""
        P = A(P)
        f = self.rings(P.shape[0], P.shape[1], False, False)
        q = P.reshape(-1, 3)[f]
        nr = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])
        nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
        self.put(q.reshape(-1, 3), np.arange(len(f) * 4).reshape(-1, 4), mat, uv=uv(q, nr).reshape(-1, 2), up=up, **k)

    def bar(self, pts, side, nrm, w, t, mat, bevel=0.02, grain=2, **k):
        """A board along pts. side, nrm: directions of its width and thickness (one for all, or one per point). w, t: numbers or one per point.
        grain: the way the wood runs, 2 along the board, 0 across its width, 1 through its thickness."""
        P = A(pts)
        n = len(P)
        s, m = np.broadcast_to(A(side), (n, 3)), np.broadcast_to(A(nrm), (n, 3))
        w, t = np.broadcast_to(A(w), (n,)) / 2, np.broadcast_to(A(t), (n,)) / 2
        b = min(bevel, w.min() * 0.6, t.min() * 0.6)
        d0, d1 = P[1] - P[0], P[-1] - P[-2]
        d0, d1 = d0 / np.linalg.norm(d0), d1 / np.linalg.norm(d1)
        row = [(P[0], s[0], m[0], w[0] - b, t[0] - b), (P[0] + d0 * b, s[0], m[0], w[0], t[0])]
        row += [(P[i], s[i], m[i], w[i], t[i]) for i in range(1, n - 1)]
        row += [(P[-1] - d1 * b, s[-1], m[-1], w[-1], t[-1]), (P[-1], s[-1], m[-1], w[-1] - b, t[-1] - b)]
        out, rest, far, last = [], [], 0.0, row[0][0]
        for p, a, c, hw, ht in row:
            q = ((-hw + b, -ht), (hw - b, -ht), (hw, -ht + b), (hw, ht - b), (hw - b, ht), (-hw + b, ht), (-hw, ht - b), (-hw, -ht + b))
            out.append([p + a * x + c * y for x, y in q])
            far, last = far + float(np.linalg.norm(p - last)), p
            rest.append([(x, y, far) for x, y in q])
        rest = A(rest).reshape(-1, 3)
        self.loft(out, mat, rest=rest if grain == 2 else rest[:, (2, 1, 0) if grain == 0 else (0, 2, 1)], **k)

    def block(self, c, size, mat, bevel=0.02, seg=1, taper=1.0, R=None, **k):
        """A box with rounded edges round the point c. taper: size of the top against the bottom."""
        c, (x, y, z) = A(c), size
        R = np.eye(3) if R is None else A(R)
        t = np.linspace(-0.5, 0.5, seg + 1)
        kf = 1 + (taper - 1) * (t + 0.5)
        self.bar([c + R @ A((0, 0, z * q)) for q in t], R[:, 0], R[:, 1], x * kf, y * kf, mat, bevel, grain=2 if z >= max(x, y) else 0 if x >= y else 1, **k)

    def lathe(self, prof, mat, c=(0, 0, 0), seg=16, wob=None, smooth_=True, caps=True, squash=1.0, **k):
        """prof: (radius, height) from bottom to top. wob(angle, height) -> factor on the radius."""
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        P = []
        for r, z in prof:
            q = r * (1 if wob is None else wob(a, z))
            P.append(np.stack([q * np.cos(a), q * np.sin(a) * squash, np.full(seg, z)], 1) + A(c))
        self.loft(P, mat, caps, smooth_, **k)

    def ball(self, c, r, mat, seg=12, n=8, **k):
        r = np.broadcast_to(A(r), (3,))
        t = np.linspace(0, math.pi, n + 1)
        prof = [(max(1e-3, math.sin(q)), -math.cos(q)) for q in t]
        c = A(c)
        with self.bend(lambda P: P * r + c):
            self.lathe(prof, mat, seg=seg, caps=False, **k)

    def tube(self, pts, r, mat, seg=8, smooth_=True, caps=True, closed=False, **k):
        P = A(pts)
        n = len(P)
        r = np.broadcast_to(A(r), (n,))
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
        T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        up = A((0, 0, 1.0)) if abs(T[0][2]) < 0.9 else A((0, 1.0, 0))
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        out = []
        for i in range(n):
            s = np.cross(T[i], up)
            s /= max(np.linalg.norm(s), 1e-9)
            up = np.cross(s, T[i])
            out.append(P[i] + r[i] * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * up))
        if closed:
            out.append(out[0])
            caps = False
        self.loft(out, mat, caps, smooth_, **k)

    def prism(self, outline, depth, mat, bevel=0.0, **k):
        """A flat shape in local x, y, `depth` thick along z (from 0), front edge bevelled."""
        o = A(outline)
        c = o.mean(0)
        rows = [np.c_[o, np.zeros(len(o))]]
        if bevel:
            d = o - c
            r = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
            rows += [np.c_[o, np.full(len(o), depth - bevel)], np.c_[o - d / r * bevel, np.full(len(o), depth)]]
        else:
            rows += [np.c_[o, np.full(len(o), depth)]]
        self.loft(rows, mat, **k)

    def border(self, outline, width, depth, mat, back=0.0, bevel=0.012, grow=1.0, **k):
        """A frame round a closed outline in local x, y: `width` outwards (grow) from the outline, from z = back to z = depth."""
        o = A(outline)
        t = np.roll(o, -1, 0) - np.roll(o, 1, 0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        nr = np.stack([t[:, 1], -t[:, 0]], 1)
        if ((o - o.mean(0)) * nr).sum() < 0:
            nr = -nr
        p, nx = np.roll(o, -1, 0) - o, np.roll(o, 1, 0) - o                       # corners reach further out than the straight parts
        cosv = (p * nx).sum(1) / np.maximum(np.linalg.norm(p, axis=1) * np.linalg.norm(nx, axis=1), 1e-9)
        nr = nr / np.clip(np.sqrt(np.clip((1 - cosv) / 2, 0, 1)), 0.6, 1)[:, None]
        z = lambda q, h: np.c_[q, np.full(len(o), h)]
        W = o + nr * width * grow
        rows = [z(W, back), z(W, depth - bevel), z(W - nr * bevel, depth), z(o + nr * bevel, depth), z(o, depth - bevel), z(o, back)]
        P = A(rows)
        self.put(P.reshape(-1, 3), self.rings(6, len(o), True, False), mat, up=None, **k)

    def fan(self, outline, z, mat, uv=None, up=(0, 0, 1), **k):
        """One flat face, local x, y. Window panes."""
        o = A(outline)
        self.put(np.c_[o, np.full(len(o), z)], [tuple(range(len(o)))], mat, uv=uv, up=up, **k)

    # ---- into Blender
    def arrays(self):
        V = np.concatenate(self.V)
        loops, sizes = [], []
        for f in self.F:
            if isinstance(f, np.ndarray):
                loops.append(f.ravel())
                sizes.append(np.full(len(f), 4))
            else:
                loops.append(np.concatenate([np.array(q) for q in f]))
                sizes.append(np.array([len(q) for q in f]))
        return V, np.concatenate(loops), np.concatenate(sizes)

    @property
    def tris(self):
        return int(sum((len(f) * 2 if isinstance(f, np.ndarray) else sum(len(q) - 2 for q in f)) for f in self.F))

    def to_object(self, name, col=None, parent=None, origin=(0, 0, 0), yaw=0.0):
        """origin, yaw: where the object stands; the points were built in its local space. Instances noted with inst() are not in it, see inst05.Instances."""
        import bpy
        import mats05
        V, loops, sizes = self.arrays()
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(V))
        me.vertices.foreach_set("co", V.astype("f").ravel())
        me.loops.add(len(loops))
        me.loops.foreach_set("vertex_index", loops.astype("i"))
        me.polygons.add(len(sizes))
        me.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype("i"))
        me.polygons.foreach_set("material_index", np.array(self.M, "i"))
        me.polygons.foreach_set("use_smooth", np.array(self.S, bool))
        for m in self.mats:
            me.materials.append(mats05.get((m[0], m[1])))
        at = me.attributes.new("tint", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", np.concatenate([np.tile((*mats05.colour_of(m), 1.0), (n, 1)) for m, n in self.C]).astype("f").ravel())
        if any(m[0] in WOODEN for m in self.mats):
            at = me.attributes.new("rest_position", "FLOAT_VECTOR", "POINT")
            at.data.foreach_set("vector", np.concatenate(self.G).astype("f").ravel())
        T = np.concatenate(self.T)
        if T.any():
            me.attributes.new("tip", "FLOAT", "POINT").data.foreach_set("value", T.astype("f"))
        L = np.concatenate(self.L)
        if L.any():
            at = me.attributes.new("lit_at", "FLOAT", "POINT")
            at.data.foreach_set("value", L.astype("f"))
        U = np.concatenate(self.U)
        if U.any():
            uv = me.uv_layers.new(name="UVMap")
            uv.data.foreach_set("uv", U[loops].astype("f").ravel())
        me.update(calc_edges=True)
        if me.validate():
            print(f"[film] WARNING {name}: the mesh had broken faces, Blender removed them")
        ob = bpy.data.objects.new(name, me)
        ob.location, ob.rotation_euler[2] = origin, math.radians(yaw)
        if col is not None:
            col.objects.link(ob)
        ob.parent = parent
        return ob
