"""07's workshop: shapes, materials and bookkeeping shared by all props. Import beside an asset module:  from p7 import Prop, A, ...

    P = Prop("PRP_mug", quality)            collection, root empty, quality
    k = P.kit()                             a meshkit.Kit with more shapes (lathe, rbox, slab, rod ...)
    red = k.mat("red", "#B8262E", rough=0.3)
    k.lathe("body", [(0, 0), (0.04, 0), (0.04, 0.1)], red)
    P.put(k, "body")                        one object, normals tidied, sharp edges by angle
    return P.col
"""
import math

import bmesh
import bpy
import numpy as np

from core import meshkit as mk

A = lambda *v: np.array(v[0] if len(v) == 1 else v, float)
LEVEL = {"proxy": 0, "mid": 1, "hero": 2}
RANGE = {"glow": (0, 10), "on": (0, 1), "flicker": (0, 1), "crack": (0, 1), "flame": (0, 1), "door": (0, 1), "dist": (-1e5, 1e5), "lean_x": (-1, 1), "lean_y": (-1, 1), "write": (0, 1)}

BRASS, GOLD, SNOW, IRON = "#C9943F", "#E2AE4A", "#DCE7F7", "#2B313C"
RED, GREEN, CREAM, WOOD = "#B3222B", "#24543E", "#F1DFBB", "#7C4A2A"


def rx(d):
    return mk.rot_xyz(d, 0, 0)


def ry(d):
    return mk.rot_xyz(0, d, 0)


def rz(d):
    return mk.rot_xyz(0, 0, d)


class Shapes(mk.Kit):
    """meshkit.Kit plus shapes that do not look like default primitives. rot = 3x3 matrix, applied before the move to `at`."""

    def _put(self, name, V, F, mat, rot=None, at=(0, 0, 0)):
        V = np.asarray(V, float)
        if rot is not None:
            V = V @ np.asarray(rot, float).T
        return self.add(name, V + A(at), F, mat)

    def lathe(self, name, prof, mat, seg=28, rot=None, at=(0, 0, 0), wobble=None):
        """prof: [(r, z), ...] turned about Z. Ends with r = 0 are closed to a point, other ends stay open. wobble(angle, z) -> factor for r."""
        ph = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        V, F, rings = [], [], []
        for r, z in prof:
            if r <= 1e-9:
                rings.append([len(V)])
                V.append((0, 0, z))
            else:
                rings.append(list(range(len(V), len(V) + seg)))
                k = [wobble(p, z) if wobble else 1.0 for p in ph]
                V += [(r * w * math.cos(p), r * w * math.sin(p), z) for p, w in zip(ph, k)]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                if len(a) == 1 and len(b) == 1:
                    break
                if len(a) == 1:
                    F.append((a[0], b[j], b[i]))
                elif len(b) == 1:
                    F.append((a[i], a[j], b[0]))
                else:
                    F.append((a[i], a[j], b[j], b[i]))
        return self._put(name, V, F, mat, rot, at)

    def rbox(self, name, at, size, r, mat, rot=None, n=2, shape=None):
        """A box with round edges of radius r. shape(V) may bend it before it is turned and moved."""
        h = A(size) / 2
        r = min(r, h.min() * 0.98)
        core = h - r
        s = [(-1, a) for a in np.linspace(-45, 0, n + 1)] + [(1, a) for a in np.linspace(0, 45, n + 1)]
        V, F, seen = [], [], {}

        def vid(p):
            k = tuple(np.round(p, 7))
            if k not in seen:
                seen[k] = len(V)
                V.append(p)
            return seen[k]
        for ax in range(3):
            for sg in (-1, 1):
                u, v = (ax + 1) % 3, (ax + 2) % 3
                g = []
                for su, au in s:
                    row = []
                    for sv, av in s:
                        d = np.zeros(3)
                        d[ax], d[u], d[v] = sg, math.tan(math.radians(au)), math.tan(math.radians(av))
                        d /= np.linalg.norm(d)
                        c = np.zeros(3)
                        c[ax], c[u], c[v] = sg * core[ax], su * core[u], sv * core[v]
                        row.append(vid(c + r * d))
                    g.append(row)
                for i in range(len(s) - 1):
                    for j in range(len(s) - 1):
                        q = (g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])
                        if len(set(q)) > 2:
                            q = tuple(dict.fromkeys(q))
                            F.append(q if sg > 0 else tuple(reversed(q)))
        V = np.array(V)
        if shape:
            V = shape(V)
        return self._put(name, V, F, mat, rot, at)

    def slab(self, name, outline, thick, mat, bevel=0.0, rot=None, at=(0, 0, 0), dome=0.0, edge_mat=None):
        """A flat piece cut from a sheet: outline [(x, z), ...] in the XZ plane, front face towards -Y, `thick` deep, edges bevelled. dome: the front bulges."""
        P = np.array(outline, float)
        n = len(P)
        area = 0.5 * sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
        if area < 0:
            P = P[::-1]
        a, b = P - np.roll(P, 1, 0), np.roll(P, -1, 0) - P
        na, nb = (np.stack([v[:, 1], -v[:, 0]], 1) / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9) for v in (a, b))
        m = na + nb
        m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
        out = m / np.maximum(0.45, (m * na).sum(1, keepdims=True))
        rings = []
        h = thick / 2
        if bevel > 0:
            rings = [(P - out * bevel, -h), (P - out * bevel * 0.3, -h + bevel * 0.3), (P, -h + bevel), (P, h - bevel), (P - out * bevel * 0.3, h - bevel * 0.3), (P - out * bevel, h)]
        else:
            rings = [(P, -h), (P, h)]
        V = [(x, y, z) for ring, y in rings for x, z in ring]
        F = []
        for r in range(len(rings) - 1):
            F += [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for i in range(n)]
        F = [tuple(reversed(f)) for f in F]
        c = rings[0][0].mean(0)
        V += [(c[0], -h - dome, c[1]), (c[0], h + dome, c[1])]
        i0, i1, last = len(V) - 2, len(V) - 1, (len(rings) - 1) * n
        F += [(i, (i + 1) % n, i0) for i in range(n)] + [(last + (i + 1) % n, last + i, i1) for i in range(n)]
        if edge_mat is not None:
            k = [edge_mat] * ((len(rings) - 1) * n) + [mat] * (2 * n)
            return self._put(name, V, F, lambda cc, nn: k, rot, at)
        return self._put(name, V, F, mat, rot, at)

    def rod(self, name, pts, r, mat, seg=10, caps=1, up=None, squash=1.0, smooth_n=0):
        """A tube through points; r a number or one per point. smooth_n > 0 rounds the path with a Catmull-Rom curve of that many steps per piece."""
        pts = [A(p) for p in pts]
        rr = np.broadcast_to(np.asarray(r, float), (len(pts),))
        if smooth_n:
            pts, rr = catmull(pts, smooth_n, rr)
        return self.tube(name, pts, rr, mat, seg=seg, caps=caps, up=up, squash=squash)

    def ring(self, name, at, major, minor, mat, rot=None, seg=28, sub=8, scale=(1, 1, 1)):
        return self.torus(name, at, major, minor, mat, seg=seg, sub=sub, rot=rot, scale=scale)

    def ball(self, name, at, r, mat, seg=14, rings=9, rot=None, shape=None):
        return self.ellipsoid(name, at, r if hasattr(r, "__len__") else (r, r, r), mat, seg=seg, rings=rings, rot=rot, shape=shape)

    def blob(self, name, at, r, mat, seed=0, bump=0.12, seg=16, rings=10, flat=0.35):
        """A soft lump of snow: an uneven ellipsoid whose lower part is flattened."""
        rng = np.random.default_rng(seed)
        w = [(rng.uniform(1.5, 3.4), rng.uniform(0, 6.3), rng.normal(size=3)) for _ in range(4)]

        def f(v):
            k = 1 + bump * sum(np.sin(a * (v @ (d / np.linalg.norm(d))) * 2 + p) for a, p, d in w) / 2
            v = v * k[:, None]
            v[:, 2] = np.where(v[:, 2] < 0, v[:, 2] * flat, v[:, 2])
            return v
        return self.ellipsoid(name, at, r if hasattr(r, "__len__") else (r, r, r * 0.7), mat, seg=seg, rings=rings, shape=f)


def catmull(P, n, r=None, closed=False):
    """Points on a smooth curve through P (list of vectors), n per piece; also interpolates radii."""
    P = np.array(P, float)
    m = len(P)
    r = np.ones(m) if r is None else np.asarray(r, float)
    out, rad = [], []
    for i in range(m if closed else m - 1):
        g = (lambda j: P[j % m]) if closed else (lambda j: P[min(max(j, 0), m - 1)])
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
            rad.append(r[i % m] * (1 - t) + r[(i + 1) % m] * t)
    if not closed:
        out.append(P[-1])
        rad.append(r[-1])
    return out, np.array(rad)


def star2d(n, R, r, turn=0.0, round_=0.0):
    """Outline of a star in (x, z), first point up. round_ > 0 softens the points."""
    P = [((R if i % 2 == 0 else r) * math.sin(math.pi * i / n + turn), (R if i % 2 == 0 else r) * math.cos(math.pi * i / n + turn)) for i in range(2 * n)]
    if not round_:
        return P
    P = np.array(P)
    m = len(P)
    out = []
    for i in range(m):
        a, b, c = P[i - 1], P[i], P[(i + 1) % m]
        p, q = b + (a - b) * round_, b + (c - b) * round_
        out += [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q) for t in np.linspace(0, 1, 5)]
    return out


class Prop:
    def __init__(self, aid, quality="mid", root_name=None):
        self.id, self.quality, self.level = aid, quality, LEVEL.get(quality, 1)
        self.col = bpy.data.collections.new(aid)
        bpy.context.scene.collection.children.link(self.col)
        self.root = bpy.data.objects.new(root_name or aid, None)
        self.root.empty_display_size = 0.05
        self.col.objects.link(self.root)
        self.ctrl = None

    def seg(self, n):
        """Segments for this quality: n at proxy, more above."""
        return int(round(n * (1.0, 1.6, 2.4)[self.level]))

    def kit(self):
        return Shapes(self.id)

    def control(self, **props):
        c = bpy.data.objects.new(f"CTRL_{self.id}", None)
        c.empty_display_size = 0.1
        self.col.objects.link(c)
        c.parent = self.root
        for k, v in props.items():
            c[k] = float(v)
            lo, hi = RANGE.get(k, (0, 1))
            c.id_properties_ui(k).update(min=float(lo), max=float(hi), soft_min=float(lo), soft_max=float(hi))
        self.ctrl = c
        return c

    def att(self, name, loc, rot=(0, 0, 0), parent=None):
        """An attachment point: an empty others fasten things to. Its full name is ATT_<prop>_<name>."""
        e = bpy.data.objects.new(f"ATT_{self.id}_{name}", None)
        e.empty_display_size = 0.03
        self.col.objects.link(e)
        e.parent, e.location = parent or self.root, loc
        e.rotation_euler = [math.radians(v) for v in rot]
        return e

    def pivot(self, name, loc=(0, 0, 0), parent=None):
        e = bpy.data.objects.new(f"{self.id}_{name}", None)
        e.empty_display_size = 0.05
        self.col.objects.link(e)
        e.parent, e.location = parent or self.root, loc
        return e

    def light(self, name, at, watt, color="#FFB060", size=0.03, parent=None, kind="POINT"):
        """A lamp that lights things but is not seen itself, neither directly nor in glass."""
        l = bpy.data.lights.new(f"{self.id}_{name}", kind)
        l.color, l.energy, l.shadow_soft_size = mk.srgb(color)[:3], watt, size
        o = bpy.data.objects.new(l.name, l)
        self.col.objects.link(o)
        o.parent, o.location = parent or self.root, at
        o.visible_camera = o.visible_transmission = o.visible_glossy = False
        return o

    def put(self, kit, name, parent=None, at=(0, 0, 0), smooth=True, angle=38, tidy=True):
        ob = kit.object(f"{self.id}_{name}", self.col, smooth, parent or self.root)
        ob.location = at
        me = ob.data
        if tidy:
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(me)
            bm.free()
        if smooth:
            me.set_sharp_from_angle(angle=math.radians(angle))
        return ob


# ------------------------------------------------------------------ materials beyond meshkit.simple_material
def principled(m):
    return next(n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")


def math_node(nt, op, a, b=None, c=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation, n.use_clamp = op, clamp
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def ctrl_value(nt, ctrl, prop, scale=1.0, offset=0.0):
    """A node output that follows a control property."""
    v = nt.nodes.new("ShaderNodeValue")
    v.name = v.label = prop
    mk.drive_value(v.outputs[0], "default_value", ctrl, prop, scale=scale, offset=offset)
    return v.outputs[0]


def ramp(nt, fac, stops):
    n = nt.nodes.new("ShaderNodeValToRGB")
    e = n.color_ramp.elements
    e[0].position, e[0].color = stops[0][0], mk.srgb(stops[0][1]) if isinstance(stops[0][1], str) else stops[0][1]
    e[1].position, e[1].color = stops[-1][0], mk.srgb(stops[-1][1]) if isinstance(stops[-1][1], str) else stops[-1][1]
    for p, c in stops[1:-1]:
        q = e.new(p)
        q.color = mk.srgb(c) if isinstance(c, str) else c
    nt.links.new(fac, n.inputs[0])
    return n.outputs[0]


def worn(m, amount=0.18, scale=6.0):
    """Uneven roughness and value, so that no surface is one flat number."""
    nt, p = m.node_tree, principled(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 4.0
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    r = p.inputs["Roughness"].default_value
    nt.links.new(math_node(nt, "ADD", math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", n.outputs[0], 0.5), 2 * amount), r, clamp=True), p.inputs["Roughness"])
    if not p.inputs["Base Color"].is_linked:
        h = nt.nodes.new("ShaderNodeHueSaturation")
        h.inputs["Color"].default_value = p.inputs["Base Color"].default_value
        nt.links.new(math_node(nt, "ADD", math_node(nt, "MULTIPLY", math_node(nt, "SUBTRACT", n.outputs[0], 0.5), 1.2 * amount), 1.0), h.inputs["Value"])
        nt.links.new(h.outputs[0], p.inputs["Base Color"])
    return m


def lets_light_in(nt, shader, tint=(1, 1, 1, 1)):
    """Real glass for the eye, open for light: camera, mirror and refraction rays get `shader`, shadow and diffuse rays pass (tinted). The film renders without
    caustics, so without this a flame could never light the world through its glass."""
    N, K = nt.nodes, nt.links
    lp, tr, mix = N.new("ShaderNodeLightPath"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader")
    tr.inputs["Color"].default_value = tint if hasattr(tint, "__len__") and not isinstance(tint, str) else mk.srgb(tint)
    K.new(math_node(nt, "MAXIMUM", lp.outputs["Is Shadow Ray"], lp.outputs["Is Diffuse Ray"]), mix.inputs[0])
    K.new(shader, mix.inputs[1])
    K.new(tr.outputs[0], mix.inputs[2])
    return mix.outputs[0]


def real_glass(name, tint="#F6FBFF", ior=1.45, rough=0.0, bump=0.0, scale=20.0, through=None, warm=None):
    """Glass that bends and mirrors (closed mesh). bump: unevenness of hand-made panes in metres. warm = (ctrl, prop, colour, strength): haze on the glass that glows with the flame."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.diffuse_color = mk.srgb(tint)[:3] + (0.25,)
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    nt.nodes.clear()
    g, out = N.new("ShaderNodeBsdfGlass"), N.new("ShaderNodeOutputMaterial")
    g.inputs["Color"].default_value, g.inputs["IOR"].default_value, g.inputs["Roughness"].default_value = mk.srgb(tint), ior, rough
    if bump:
        tc, n, b = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
        n.inputs["Scale"].default_value = scale
        K.new(tc.outputs["Object"], n.inputs["Vector"])
        b.inputs["Distance"].default_value = bump
        K.new(n.outputs[0], b.inputs["Height"])
        K.new(b.outputs[0], g.inputs["Normal"])
    last = g.outputs[0]
    if warm:
        ctrl, prop, col, st = warm
        em, add = N.new("ShaderNodeEmission"), N.new("ShaderNodeAddShader")
        em.inputs["Color"].default_value = mk.srgb(col)
        K.new(ctrl_value(nt, ctrl, prop, scale=st), em.inputs["Strength"])
        K.new(last, add.inputs[0])
        K.new(em.outputs[0], add.inputs[1])
        last = add.outputs[0]
        m.cycles.emission_sampling = "NONE"
    K.new(lets_light_in(nt, last, through or tint), out.inputs["Surface"])
    return m


def snowy(k, name="snow"):
    return k.mat(name, SNOW, rough=0.92, sheen=0.25, noise=0.05)
