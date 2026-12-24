"""A small mesh builder in numpy: ellipsoids, tubes, patches and boxes with materials, bone weights and shape keys, joined into one object.
standins.py is built with it; anybody may use it for proxies."""
import math

import bpy
import numpy as np


def srgb(hex_color, alpha=1.0):
    """'#RRGGBB' to linear RGBA, the form material colours need."""
    h = hex_color.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (alpha,)


def simple_material(name, color="#888888", rough=0.65, emit=0.0, attr=None, metal=0.0, coat=0.0, alpha=1.0, noise=0.0, sheen=0.0):
    """A plain Principled material. emit: emission strength. attr: name of a control property that multiplies the emission; it is read
    from the instancing empty or from the object itself. For a control that lives on another object use drive_material()."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    rgba = srgb(color) if isinstance(color, str) else tuple(color)
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    p.inputs["Base Color"].default_value = rgba
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    if sheen:
        p.inputs["Sheen Weight"].default_value = sheen
        p.inputs["Sheen Tint"].default_value = rgba
    if noise:                                  # a slight mottling, so nothing is one flat colour
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 4.0
        mix = nt.nodes.new("ShaderNodeHueSaturation")
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1 - noise, 1 + noise
        nt.links.new(n.outputs[0], mr.inputs["Value"])
        nt.links.new(mr.outputs[0], mix.inputs["Value"])
        mix.inputs["Color"].default_value = rgba
        nt.links.new(mix.outputs[0], p.inputs["Base Color"])
    if emit:
        p.inputs["Emission Color"].default_value = rgba
        p.inputs["Emission Strength"].default_value = emit
        if attr:
            a = nt.nodes.new("ShaderNodeAttribute")
            a.attribute_type, a.attribute_name = "INSTANCER", attr
            mul = nt.nodes.new("ShaderNodeMath")
            mul.operation = "MULTIPLY"
            mul.inputs[1].default_value = emit
            nt.links.new(a.outputs["Fac"], mul.inputs[0])
            nt.links.new(mul.outputs[0], p.inputs["Emission Strength"])
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    m.diffuse_color = rgba[:3] + (alpha,)
    m.roughness = rough
    return m


def drive_value(owner, path, control, prop, index=-1, scale=1.0, offset=0.0):
    """owner.path follows control[prop] * scale + offset. A 'simple expression' driver: works in background files without scripts enabled."""
    fc = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    d = fc.driver
    v = d.variables.new()
    v.name, v.type = "v", "SINGLE_PROP"
    v.targets[0].id = control
    v.targets[0].data_path = f'["{prop}"]'
    if scale == 1.0 and offset == 0.0:
        d.type = "AVERAGE"
    else:
        d.type = "SCRIPTED"
        d.expression = f"v*{scale:.6g}+{offset:.6g}"
    return fc


# ---------------------------------------------------------------- weights
def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


class Chain:
    """Points and weights along a chain of bones. bones: [(name, head, tail), ...]"""

    def __init__(self, bones, per_bone=5, blend=0.35):
        self.names = [b[0] for b in bones]
        self.P = [np.array(bones[0][1], float)] + [np.array(b[2], float) for b in bones]
        self.S = np.concatenate([[0], np.cumsum([np.linalg.norm(b - a) for a, b in zip(self.P, self.P[1:])])])
        self.blend = blend
        n = per_bone * len(bones) + 1
        self.s = np.linspace(0, self.S[-1], n)
        P = np.array(self.P)
        self.pts = np.stack([np.interp(self.s, self.S, P[:, i]) for i in range(3)], 1)
        for _ in range(2):                      # round the corners a little
            self.pts[1:-1] = 0.25 * self.pts[:-2] + 0.5 * self.pts[1:-1] + 0.25 * self.pts[2:]
        self.t = self.s / self.S[-1]

    def weight(self, s):
        w = {}
        for i, n in enumerate(self.names):
            a, b = self.S[i], self.S[i + 1]
            la = self.blend * min(b - a, (self.S[i] - self.S[i - 1]) if i else b - a)
            lb = self.blend * min(b - a, (self.S[i + 2] - self.S[i + 1]) if i + 2 < len(self.S) else b - a)
            up = 1.0 if i == 0 else float(smooth(a - la, a + la, s))
            dn = 0.0 if i == len(self.names) - 1 else float(smooth(b - lb, b + lb, s))
            v = up * (1 - dn)
            if v > 1e-4:
                w[n] = v
        k = sum(w.values()) or 1
        return {n: v / k for n, v in w.items()}

    @property
    def weights(self):
        return [self.weight(s) for s in self.s]


# ---------------------------------------------------------------- the kit
class Kit:
    def __init__(self, prefix):
        self.prefix = prefix
        self.V, self.F, self.FM, self.W = [], [], [], []
        self.mats, self.morphs, self.parts = [], [], {}
        self.n = 0

    def mat(self, name, color="#888888", **kw):
        m = simple_material(f"{self.prefix}_{name}", color, **kw)
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def add(self, name, verts, faces, mat, weights=None, morphs=None):
        """weights: a bone name, a dict, or one dict per vertex. mat: an index, or f(centres, normals) -> indices.
        morphs: {shape key: new vertex positions}."""
        verts = np.asarray(verts, float)
        if callable(mat):
            c = np.array([verts[list(f)].mean(0) for f in faces])
            nrm = np.array([np.cross(verts[f[1]] - verts[f[0]], verts[f[2]] - verts[f[0]]) for f in faces])
            nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
            mi = list(np.asarray(mat(c, nrm)).astype(int))
        else:
            mi = [mat] * len(faces)
        if weights is None or isinstance(weights, dict):
            W = [weights or {}] * len(verts)
        elif isinstance(weights, str):
            W = [{weights: 1.0}] * len(verts)
        else:
            W = list(weights)
        assert len(W) == len(verts), (name, len(W), len(verts))
        self.V.append(verts)
        self.F += [tuple(i + self.n for i in f) for f in faces]
        self.FM += mi
        self.W += W
        for k, nv in (morphs or {}).items():
            self.morphs.append((k, self.n, np.asarray(nv, float) - verts))
        self.parts[name] = (self.n, self.n + len(verts))
        self.n += len(verts)
        return self

    # ---- shapes
    @staticmethod
    def sphere(seg=20, rings=12):
        th = np.linspace(0, math.pi, rings + 1)[1:-1]
        ph = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        v = [(0, 0, 1)] + [(math.sin(t) * math.cos(p), math.sin(t) * math.sin(p), math.cos(t)) for t in th for p in ph] + [(0, 0, -1)]
        f = [(0, 1 + i, 1 + (i + 1) % seg) for i in range(seg)]
        for r in range(len(th) - 1):
            a, b = 1 + r * seg, 1 + (r + 1) * seg
            f += [(a + i, b + i, b + (i + 1) % seg, a + (i + 1) % seg) for i in range(seg)]
        a, last = 1 + (len(th) - 1) * seg, len(v) - 1
        f += [(a + i, last, a + (i + 1) % seg) for i in range(seg)]
        return np.array(v, float), f

    def ellipsoid(self, name, centre, radii, mat, weights=None, rot=None, seg=20, rings=12, shape=None, morphs=None):
        v, f = self.sphere(seg, rings)
        if shape:
            v = shape(v)
        v = v * np.asarray(radii, float)
        if rot is not None:
            v = v @ np.asarray(rot, float).T
        v = v + np.asarray(centre, float)
        if callable(morphs):
            morphs = morphs(v)
        return self.add(name, v, f, mat, weights, morphs)

    @staticmethod
    def tube_geometry(pts, radii, seg=14, squash=1.0, caps=3, up=None, round=1.0):
        """Rings along pts. radii: per point. round: how far the end caps bulge (1 = half a ball). squash: thickness factor of the second axis, a number or one per point.
        Returns vertices, faces, and for every vertex the index of the point it belongs to."""
        pts, radii = np.asarray(pts, float), np.asarray(radii, float)
        n = len(pts)
        sq = np.broadcast_to(np.asarray(squash, float), (n,))
        T = np.gradient(pts, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        up = np.array(up if up is not None else (0, -1, 0) if abs(T[0][1]) < 0.9 else (0, 0, 1), float)
        rings, src = [], []
        ang = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        frames = []
        for t in T:
            b = np.cross(t, up)
            b /= max(np.linalg.norm(b), 1e-9)
            up = np.cross(b, t)
            frames.append((b, up / max(np.linalg.norm(up), 1e-9)))

        def ring(i, k, along):
            b, u = frames[i]
            return pts[i] + T[i] * along + radii[i] * k * (np.cos(ang)[:, None] * b + np.sin(ang)[:, None] * u * sq[i])
        for c in range(caps, 0, -1):
            a = 0.5 * math.pi * c / (caps + 0.35)
            rings.append(ring(0, math.cos(a), -math.sin(a) * radii[0] * min(1, sq[0]) * round))
            src.append(0)
        for i in range(n):
            rings.append(ring(i, 1.0, 0.0))
            src.append(i)
        for c in range(1, caps + 1):
            a = 0.5 * math.pi * c / (caps + 0.35)
            rings.append(ring(n - 1, math.cos(a), math.sin(a) * radii[-1] * min(1, sq[-1]) * round))
            src.append(n - 1)
        v = np.concatenate(rings)
        f = []
        for r in range(len(rings) - 1):
            a, b = r * seg, (r + 1) * seg
            f += [(b + i, b + (i + 1) % seg, a + (i + 1) % seg, a + i) for i in range(seg)]      # the rings run clockwise round the tangent; this way round the faces look outwards
        f.append(tuple(range(seg)))
        f.append(tuple(reversed(range((len(rings) - 1) * seg, len(rings) * seg))))
        return v, f, np.repeat(src, seg)

    def tube(self, name, pts, radii, mat, weights=None, seg=14, squash=1.0, caps=3, up=None, morphs=None, ring_mats=None, round=1.0):
        """weights: bone name, or one dict per point. ring_mats: one material index per point (stripes)."""
        if isinstance(pts, Chain):
            weights = weights or pts.weights
            pts = pts.pts
        radii = np.broadcast_to(np.asarray(radii, float), (len(pts),))
        v, f, src = self.tube_geometry(pts, radii, seg, squash, caps, up, round)
        w = [weights[i] for i in src] if isinstance(weights, (list, tuple)) else weights
        if ring_mats is not None:
            rm = [ring_mats[src[min(q)]] for q in f]
            mat = lambda c, n: rm
        if callable(morphs):
            morphs = morphs(v)
        return self.add(name, v, f, mat, w, morphs)

    def patch(self, name, fn, nu, nv, mat, weights=None, morph_fns=None, flip=False):
        """A grid of (nu+1) x (nv+1) points from fn(u, v) with u, v in 0..1. morph_fns: {key: another fn}."""
        uv = [(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
        v = np.array([fn(a, b) for a, b in uv], float)
        s = nu + 1
        f = [(j * s + i, j * s + i + 1, (j + 1) * s + i + 1, (j + 1) * s + i) for j in range(nv) for i in range(nu)]
        if flip:
            f = [tuple(reversed(q)) for q in f]
        return self.add(name, v, f, mat, weights, {k: np.array([g(a, b) for a, b in uv], float) for k, g in (morph_fns or {}).items()})

    def torus(self, name, centre, major, minor, mat, weights=None, seg=28, sub=10, rot=None, scale=(1, 1, 1)):
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        b = np.linspace(0, 2 * math.pi, sub, endpoint=False)
        v = np.array([((major + minor * math.cos(q)) * math.cos(p), (major + minor * math.cos(q)) * math.sin(p), minor * math.sin(q)) for p in a for q in b]) * np.array(scale)
        if rot is not None:
            v = v @ np.asarray(rot, float).T
        f = [(i * sub + j, ((i + 1) % seg) * sub + j, ((i + 1) % seg) * sub + (j + 1) % sub, i * sub + (j + 1) % sub) for i in range(seg) for j in range(sub)]
        return self.add(name, v + np.asarray(centre, float), f, mat, weights)

    def box(self, name, centre, size, mat, weights=None, bevel=0.0, yaw=0.0, taper=1.0):
        """An axis-aligned box, optionally turned about Z. taper: size of the top relative to the bottom."""
        x, y, z = (0.5 * s for s in size)
        b = min(bevel, x * 0.9, y * 0.9, z * 0.9)
        if b > 0:
            prof = [(1 - b / x, 1 - b / y, -1), (1, 1, -1 + b / z), (1, 1, 1 - b / z), (1 - b / x, 1 - b / y, 1)]
        else:
            prof = [(1, 1, -1), (1, 1, 1)]
        v, f = [], []
        for kx, ky, kz in prof:
            t = 1 + (taper - 1) * (kz + 1) / 2
            v += [(sx * kx * x * t, sy * ky * y * t, kz * z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for r in range(len(prof) - 1):
            f += [(r * 4 + i, r * 4 + (i + 1) % 4, r * 4 + 4 + (i + 1) % 4, r * 4 + 4 + i) for i in range(4)]
        f += [(3, 2, 1, 0), tuple(range(len(v) - 4, len(v)))]
        v = np.array(v)
        c, s = math.cos(yaw), math.sin(yaw)
        v = v @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
        return self.add(name, v + np.asarray(centre, float), f, mat, weights)

    def cone(self, name, base, r0, r1, height, mat, weights=None, seg=16, rings=1, wobble=0.0, seed=0, close=True):
        rng = np.random.default_rng(seed)
        ph = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        w = 1 + wobble * rng.uniform(-1, 1, seg)
        v = []
        for r in range(rings + 1):
            t = r / rings
            rad = r0 + (r1 - r0) * t
            v += [(rad * math.cos(p) * w[i], rad * math.sin(p) * w[i], height * t) for i, p in enumerate(ph)]
        f = [(r * seg + i, r * seg + (i + 1) % seg, (r + 1) * seg + (i + 1) % seg, (r + 1) * seg + i) for r in range(rings) for i in range(seg)]
        if close:
            f += [tuple(reversed(range(seg))), tuple(range(rings * seg, (rings + 1) * seg))]
        return self.add(name, np.array(v) + np.asarray(base, float), f, mat, weights)

    # ---- output
    def mesh(self, name=None, smooth=True):
        me = bpy.data.meshes.new(name or self.prefix)
        V = np.concatenate(self.V) if self.V else np.zeros((0, 3))
        me.from_pydata(V.tolist(), [], self.F)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", self.FM)
        me.polygons.foreach_set("use_smooth", [bool(smooth)] * len(self.F))
        me.update()
        return me

    def object(self, name, collection, smooth=True, parent=None):
        ob = bpy.data.objects.new(name, self.mesh(name, smooth))
        collection.objects.link(ob)
        if parent:
            ob.parent = parent
        return ob

    def skinned(self, name, collection, rig, keys=()):
        """One mesh bound to the rig, with shape keys in the order of `keys` (missing ones are added empty)."""
        ob = self.object(name, collection, True, rig)
        groups = {}
        for i, w in enumerate(self.W):
            for b, x in w.items():
                groups.setdefault(b, {}).setdefault(round(x, 4), []).append(i)
        for b in rig.data.bones:
            if b.use_deform:
                ob.vertex_groups.new(name=b.name)
        for b, sets in groups.items():
            g = ob.vertex_groups[b]
            for x, idx in sets.items():
                g.add(idx, x, "REPLACE")
        mod = ob.modifiers.new("Armature", "ARMATURE")
        mod.object = rig
        names = list(keys) + sorted({k for k, _, _ in self.morphs} - set(keys))
        if names:
            V = np.concatenate(self.V)
            ob.shape_key_add(name="Basis", from_mix=False)
            for k in names:
                D = V.copy()
                for kk, start, d in self.morphs:
                    if kk == k:
                        D[start:start + len(d)] += d
                sk = ob.shape_key_add(name=k, from_mix=False)
                sk.data.foreach_set("co", D.astype("f").ravel())
                sk.value = 0.0
        return ob


def rot_between(a, b):
    """3x3 numpy matrix turning direction a into direction b."""
    from mathutils import Vector
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def rot_xyz(x=0, y=0, z=0):
    from mathutils import Euler
    return np.array(Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix())
