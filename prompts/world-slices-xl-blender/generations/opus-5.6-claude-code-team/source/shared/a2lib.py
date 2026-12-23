"""Agent 2 toolkit: numpy meshes, a small node language, PBR textures, GN scatter. Free to import (from shared import a2lib)."""
import os, sys, math
import numpy as np
import bpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [p for p in (os.path.join(ROOT, "lib"),) if p not in sys.path]

# ------------------------------------------------------------------ meshes
def mesh(name, co, tris=None, quads=None, uv=None, attrs=None, cattrs=None, mats=(), tmat=None, qmat=None, smooth=True, coll=None, obj=True):
    """co (n,3); tris (a,3); quads (b,4); uv per vertex (n,2) ; attrs: float per vertex; tmat/qmat: material index per face or int."""
    me = bpy.data.meshes.new(name)
    co = np.asarray(co, np.float32)
    parts = [np.asarray(f, np.int32) for f in (tris, quads) if f is not None and len(f)]
    vi = np.concatenate([p.ravel() for p in parts])
    n = np.concatenate([np.full(len(p), p.shape[1], np.int32) for p in parts])
    me.vertices.add(len(co)); me.vertices.foreach_set("co", co.ravel())
    me.loops.add(len(vi)); me.loops.foreach_set("vertex_index", vi)
    me.polygons.add(len(n)); me.polygons.foreach_set("loop_start", np.r_[0, np.cumsum(n)[:-1]].astype(np.int32))
    sm = smooth if isinstance(smooth, np.ndarray) else np.full(len(n), bool(smooth))
    me.polygons.foreach_set("use_smooth", sm)
    mi = []
    for f, m in ((tris, tmat), (quads, qmat)):
        if f is not None and len(f):
            mi.append(np.full(len(f), m or 0, np.int32) if m is None or np.isscalar(m) else np.asarray(m, np.int32))
    me.polygons.foreach_set("material_index", np.concatenate(mi))
    if uv is not None:
        uv = np.asarray(uv, np.float32)
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", (uv[vi] if len(uv) == len(co) else uv).ravel())
    for k, v in (attrs or {}).items():
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v, np.float32).ravel())
    for k, v in (cattrs or {}).items():
        v = np.asarray(v, np.float32); v = np.c_[v, np.ones(len(v))] if v.shape[1] == 3 else v
        me.attributes.new(k, "FLOAT_COLOR", "POINT").data.foreach_set("color", v.astype(np.float32).ravel())
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True); me.validate()
    if not obj: return me
    ob = bpy.data.objects.new(name, me)
    if coll is not None: coll.objects.link(ob)
    return ob

class Build:
    """Collects parts (verts, quads/tris, material, uv) into one mesh. All transforms numpy."""
    def __init__(s): s.V, s.T, s.Q, s.tm, s.qm, s.UV, s.sT, s.sQ, s.n, s.R = [], [], [], [], [], [], [], [], 0, []
    def add(s, v, tris=None, quads=None, mat=0, uv=None, smooth=False, M=None, rnd=None):
        v = np.asarray(v, float).reshape(-1, 3)
        if M is not None:
            M = np.asarray(M, float); v = v @ M[:3, :3].T + M[:3, 3]
        s.V.append(v); s.UV.append(np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2))
        s.R.append(np.full(len(v), np.random.random() if rnd is None else rnd) if rnd is None or np.isscalar(rnd) else np.asarray(rnd))
        for f, L, m, sm in ((tris, s.T, s.tm, s.sT), (quads, s.Q, s.qm, s.sQ)):
            if f is not None and len(f):
                f = np.asarray(f, int); L.append(f + s.n); m.append(np.full(len(f), mat) if np.isscalar(mat) else np.asarray(mat)); sm.append(np.full(len(f), bool(smooth)))
        s.n += len(v); return s
    def box(s, c, d, mat=0, rz=0, bev=0.0, M=None, rnd=None, uvs=1.0):
        """centre c, full size d, optional chamfer"""
        x, y, z = np.array(d) / 2
        if bev <= 0:
            v, q, uv = [], [], []
            for ax, sg in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
                h = np.array([x, y, z]); a, b = [(1, 2), (2, 0), (0, 1)][ax]
                if sg < 0: a, b = b, a
                for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3); p[ax] = sg * h[ax]; p[a] = i * h[a]; p[b] = j * h[b]; v.append(p)
                    uv.append([p[a] if a != 2 else p[b], p[b] if a != 2 else p[a]])
                q.append(np.arange(4) + len(v) - 4)
            v, q, uv = np.array(v), np.array(q), np.array(uv) / uvs
        else:
            v, q = _bevbox(x, y, z, min(bev, x * .9, y * .9, z * .9)); uv = v[:, [0, 2]] / uvs
        if rz: 
            k, l = math.cos(rz), math.sin(rz); v = v @ np.array([[k, l, 0], [-l, k, 0], [0, 0, 1]])
        v = v + np.array(c, float)
        return s.add(v, quads=q, mat=mat, uv=uv, M=M, rnd=rnd)
    def cyl(s, a, b, r0, r1=None, n=12, mat=0, caps=True, M=None, smooth=True, rnd=None):
        a, b = np.array(a, float), np.array(b, float); r1 = r0 if r1 is None else r1
        t = (b - a) / max(np.linalg.norm(b - a), 1e-9); u = np.cross(t, [.1, .97, .21] if abs(t[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(t, u)
        th = np.linspace(0, 2 * np.pi, n + 1); d = np.cos(th)[:, None] * u + np.sin(th)[:, None] * w
        v = np.r_[a + d * r0, b + d * r1]; i = np.arange(n); L = np.linalg.norm(b - a)
        uv = np.r_[np.c_[th * r0, th * 0], np.c_[th * r0, th * 0 + L]]
        s.add(v, quads=np.stack([i, i + 1, i + n + 2, i + n + 1], 1), mat=mat, uv=uv, smooth=smooth, M=M, rnd=rnd)
        if caps:
            for c, dd, r, fl in ((a, d, r0, 1), (b, d, r1, 0)):
                if r > 1e-4:
                    vv = np.r_[[c], c + dd[:-1] * r]; k = np.arange(n); f = np.stack([k * 0, 1 + k, 1 + (k + 1) % n], 1)
                    s.add(vv, tris=f[:, ::-1] if fl else f, mat=mat, uv=vv[:, :2], M=M, rnd=rnd)
        return s
    def grid(s, P, mat=0, uv=None, smooth=True, flip=False, close_u=False, M=None, rnd=None):
        """P (nu, nv, 3) lofted surface"""
        P = np.asarray(P, float); nu, nv = P.shape[:2]
        i = np.arange(nu * nv).reshape(nu, nv); a, b = i[:-1, :-1].ravel(), i[1:, :-1].ravel()
        q = np.stack([a, b, b + 1, a + 1], 1)
        if close_u:
            a, b = i[-1, :-1], i[0, :-1]; q = np.r_[q, np.stack([a, b, b + 1, a + 1], 1)]
        if uv is None:
            uv = np.stack(np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij"), -1)
        return s.add(P, quads=q[:, ::-1] if flip else q, mat=mat, uv=uv, smooth=smooth, M=M, rnd=rnd)
    def tube(s, pts, r, n=6, mat=0, M=None, rnd=None):
        pts = np.asarray(pts, float); r = np.broadcast_to(np.asarray(r, float), (len(pts),)); t = np.gradient(pts, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        ref = np.array([0, 0, 1.]) if np.abs(t[:, 2]).mean() < .8 else np.array([1., 0, 0])
        u = np.cross(t, ref); u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9); w = np.cross(t, u); th = np.linspace(0, 2 * np.pi, n + 1)
        P = pts[:, None] + r[:, None, None] * (np.cos(th)[None, :, None] * u[:, None] + np.sin(th)[None, :, None] * w[:, None])
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        uv = np.stack([np.repeat((th * r.max())[None], len(pts), 0), np.repeat(L[:, None], n + 1, 1)], -1)
        return s.grid(P, mat, uv, M=M, rnd=rnd)
    def merge(s, o, M=None, matmap=None):
        """add another Build (instanced copy)"""
        v = np.vstack(o.V); f = (lambda L: np.vstack(L) if L else None)
        rm = (lambda m: m if matmap is None else np.array([matmap[int(i)] for i in m]))
        for F, m, sm in ((f(o.T), o.tm, o.sT), (f(o.Q), o.qm, o.sQ)): pass
        if M is not None:
            M = np.asarray(M, float); v = v @ M[:3, :3].T + M[:3, 3]
        s.V.append(v); s.UV.append(np.vstack(o.UV)); s.R.append(np.concatenate(o.R))
        for L, m, sm, SL, Sm, Ss in ((o.T, o.tm, o.sT, s.T, s.tm, s.sT), (o.Q, o.qm, o.sQ, s.Q, s.qm, s.sQ)):
            if L: SL.append(np.vstack(L) + s.n); Sm.append(rm(np.concatenate(m))); Ss.append(np.concatenate(sm))
        s.n += len(v); return s
    def out(s, name, mats, coll=None, obj=True, attrs=None):
        T = np.vstack(s.T) if s.T else None; Q = np.vstack(s.Q) if s.Q else None
        sm = np.concatenate(([np.concatenate(s.sT)] if s.T else []) + ([np.concatenate(s.sQ)] if s.Q else []))
        at = {"rnd": np.concatenate(s.R)}; at.update(attrs or {})
        return mesh(name, np.vstack(s.V), T, Q, np.vstack(s.UV), at, None, mats,
                    np.concatenate(s.tm) if s.T else None, np.concatenate(s.qm) if s.Q else None, sm, coll, obj)

def _bevbox(x, y, z, b):
    v, idx = [], {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                for ax in range(3):
                    p = [sx * (x - b), sy * (y - b), sz * (z - b)]; p[ax] = [sx * x, sy * y, sz * z][ax]
                    idx[sx, sy, sz, ax] = len(v); v.append(p)
    q = []
    g = lambda *k: idx[k]
    for ax in range(3):
        o = [i for i in range(3) if i != ax]
        for s in (-1, 1):
            f = []
            for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                k = [0, 0, 0]; k[ax] = s; k[o[0]] = a; k[o[1]] = c; f.append(g(*k, ax))
            q.append(f)
        for a in (-1, 1):
            for c in (-1, 1):
                k = [0, 0, 0]; k[o[0]] = a; k[o[1]] = c; e = []
                for s in (-1, 1):
                    k[ax] = s; e.append((g(*k, o[0]), g(*k, o[1])))
                q.append([e[0][0], e[0][1], e[1][1], e[1][0]])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): q.append([g(sx, sy, sz, 0), g(sx, sy, sz, 1), g(sx, sy, sz, 2), g(sx, sy, sz, 2)])
    v = np.array(v, float); out = []
    for f in q:                                                   # orient outward
        p = v[f]; n = np.cross(p[1] - p[0], p[2] - p[0]); out.append(f if n @ p.mean(0) > 0 else ([f[0], f[2], f[1], f[1]] if f[2] == f[3] else f[::-1]))
    return v, np.array([f if len(set(f)) == 4 else f for f in out])

def rotz(a, t=(0, 0, 0), s=1.0):
    c, k = math.cos(a), math.sin(a); return np.array([[c * s, -k * s, 0, t[0]], [k * s, c * s, 0, t[1]], [0, 0, s, t[2]], [0, 0, 0, 1.]])

# ------------------------------------------------------------------ node language
class S:
    """wrapped socket with arithmetic. Scalars use Math, vectors/colours use Vector Math."""
    def __init__(s, g, k, vec=False): s.g, s.k, s.vec = g, k, vec
    def _m(s, op, *o): return s.g.math(op, s, *o)
    def __add__(s, o): return s._m("ADD", o)
    __radd__ = __add__
    def __sub__(s, o): return s._m("SUBTRACT", o)
    def __rsub__(s, o): return s.g.math("SUBTRACT", o, s)
    def __mul__(s, o): return s._m("MULTIPLY", o)
    __rmul__ = __mul__
    def __truediv__(s, o): return s._m("DIVIDE", o)
    def __pow__(s, o): return s._m("POWER", o)
    def __neg__(s): return s._m("MULTIPLY", -1.0)
    def abs(s): return s._m("ABSOLUTE")
    def frac(s): return s._m("FRACT")
    def sin(s): return s._m("SINE")
    def cos(s): return s._m("COSINE")
    def max(s, o): return s._m("MAXIMUM", o)
    def min(s, o): return s._m("MINIMUM", o)
    def gt(s, o): return s._m("GREATER_THAN", o)
    def lt(s, o): return s._m("LESS_THAN", o)
    def ss(s, a, b): return s.g.map(s, a, b, 0, 1, "SMOOTHSTEP")
    def ln(s, a, b, c=0., d=1.): return s.g.map(s, a, b, c, d)
    @property
    def x(s): return s.g.sep(s)[0]
    @property
    def y(s): return s.g.sep(s)[1]
    @property
    def z(s): return s.g.sep(s)[2]

class G:
    def __init__(g, mat):
        g.m = mat
        mat.use_nodes = True
        g.t = mat.node_tree; g.t.nodes.clear(); g._c = {}
    def n(g, typ, **p):
        nd = g.t.nodes.new(typ)
        for k, v in p.items(): setattr(nd, k, v)
        return nd
    def put(g, sock, v):
        if v is None: return
        if isinstance(v, S): g.t.links.new(v.k, sock)
        else:
            if sock.type == "RGBA" and not np.isscalar(v) and len(v) == 3: v = (*v, 1)
            if sock.type in ("VECTOR",) and np.isscalar(v): v = (v, v, v)
            sock.default_value = v
    def math(g, op, *a):
        vec = any((isinstance(x, S) and x.vec) or (not isinstance(x, S) and not np.isscalar(x)) for x in a)
        if vec:
            if op == "MULTIPLY" and any((isinstance(x, S) and not x.vec) or np.isscalar(x) for x in a):
                op, a = "SCALE", sorted(a, key=lambda x: 0 if (isinstance(x, S) and x.vec) or (not isinstance(x, S) and not np.isscalar(x)) else 1)
            nd = g.n("ShaderNodeVectorMath", operation=op)
            if op == "SCALE": g.put(nd.inputs[0], a[0]); g.put(nd.inputs["Scale"], a[1])
            else:
                for i, x in enumerate(a): g.put(nd.inputs[i], x)
            return S(g, nd.outputs[0], True)
        nd = g.n("ShaderNodeMath", operation=op)
        for i, x in enumerate(a): g.put(nd.inputs[i], x)
        return S(g, nd.outputs[0])
    def map(g, x, a, b, c=0., d=1., kind="LINEAR"):
        nd = g.n("ShaderNodeMapRange", interpolation_type=kind, clamp=True)
        for i, v in enumerate((x, a, b, c, d)): g.put(nd.inputs[i], v)
        return S(g, nd.outputs[0])
    def sep(g, v):
        key = ("sep", v.k.as_pointer())
        if key not in g._c:
            nd = g.n("ShaderNodeSeparateXYZ"); g.put(nd.inputs[0], v); g._c[key] = [S(g, o) for o in nd.outputs]
        return g._c[key]
    def xyz(g, x=0., y=0., z=0.):
        nd = g.n("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)): g.put(nd.inputs[i], v)
        return S(g, nd.outputs[0], True)
    # Place and direction in the space of the SLICE, not of the world. The slices drift apart, fold and turn over: with world coordinates every texture would slide
    # over the ground and snow, moss and sand masks would jump. Meshes in place: object space = slice space. Scattered instances bring their place along (scatter(): a2p, a2s, rot)
    def _slice(g):
        if "slice" not in g._c:
            at = lambda n: g.attr(n, True, True); s1 = g.math("ADD", at("a2s"), (1., 1., 1.)); g._c["slice"] = at("a2p"), s1, at("rot")
        return g._c["slice"]
    def _turn(g, v, r, inv=False):
        nd = g.n("ShaderNodeVectorRotate", rotation_type="EULER_XYZ", invert=inv); g.put(nd.inputs["Vector"], v); g.put(nd.inputs["Rotation"], r); return S(g, nd.outputs[0], True)
    def _conv(g, v, a, b):
        nd = g.n("ShaderNodeVectorTransform", vector_type="VECTOR", convert_from=a, convert_to=b); g.put(nd.inputs[0], v); return S(g, nd.outputs[0], True)
    def pos(g):
        if "pos" not in g._c: p0, s1, r = g._slice(); g._c["pos"] = g.math("ADD", g._turn(g.math("MULTIPLY", g.obj(), s1), r), p0)
        return g._c["pos"]
    def nrm(g): return g._one("ShaderNodeNewGeometry", "Normal", True) if hasattr(G, "vt") else g.nrm_slice()          # us and in turn the raw normal themselves (g.vt)
    def nrm_slice(g):
        if "nrm" not in g._c: p0, s1, r = g._slice(); g._c["nrm"] = g.math("NORMALIZE", g._turn(g.math("MULTIPLY", g._conv(g._one("ShaderNodeNewGeometry", "Normal", True), "WORLD", "OBJECT"), s1), r))
        return g._c["nrm"]
    def to_world(g, v):
        """a direction in slice space (a normal, say) as the render wants it"""
        p0, s1, r = g._slice(); return g.math("NORMALIZE", g._conv(g.math("DIVIDE", g._turn(v, r, True), s1), "OBJECT", "WORLD"))
    def backface(g): return g._one("ShaderNodeNewGeometry", "Backfacing")
    def obj(g): return g._one("ShaderNodeTexCoord", "Object", True)
    def uv(g): return g._one("ShaderNodeTexCoord", "UV", True)
    def rand(g): return g._one("ShaderNodeObjectInfo", "Random")
    def oloc(g): return g._one("ShaderNodeObjectInfo", "Location", True)
    def island(g): return g._one("ShaderNodeNewGeometry", "Random Per Island")
    def pointy(g): return g._one("ShaderNodeNewGeometry", "Pointiness")
    def night(g, day=0., night=1.):
        """strength that runs from day to night with <cc>_NIGHT["night"] (driver added by stagekit.rig when the country is assembled)"""
        nd = g.t.nodes.get("NIGHT")
        if nd is None: nd = g.n("ShaderNodeValue"); nd.name = nd.label = "NIGHT"; nd.outputs[0].default_value = 0.
        return S(g, nd.outputs[0]) * (night - day) + day
    def _one(g, typ, out, vec=False):
        if (typ, out) not in g._c: g._c[typ, out] = S(g, g.n(typ).outputs[out], vec)
        return g._c[typ, out]
    def attr(g, name, vec=False, inst=False):
        nd = g.n("ShaderNodeAttribute", attribute_name=name, attribute_type="INSTANCER" if inst else "GEOMETRY")
        return S(g, nd.outputs["Color" if vec else "Fac"], vec)
    def noise(g, v=None, scale=1., detail=6., rough=.55, dist=0., lac=2.0, dim="3D", w=None, color=False):
        nd = g.n("ShaderNodeTexNoise", noise_dimensions=dim)
        for k, x in (("Vector", v), ("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", dist), ("Lacunarity", lac), ("W", w)):
            if x is not None and k in nd.inputs: g.put(nd.inputs[k], x)
        return S(g, nd.outputs["Color" if color else 0], color)
    def voro(g, v=None, scale=1., feature="F1", rnd=1., out="Distance", dim="3D", smooth=None):
        nd = g.n("ShaderNodeTexVoronoi", feature=feature, voronoi_dimensions=dim)
        if v is not None: g.put(nd.inputs["Vector"], v)
        g.put(nd.inputs["Scale"], scale); g.put(nd.inputs["Randomness"], rnd)
        return S(g, nd.outputs[out], out != "Distance")
    def wave(g, v=None, scale=1., dist=0., detail=2., dscale=1., kind="BANDS", direction="X", profile="SIN"):
        nd = g.n("ShaderNodeTexWave", wave_type=kind, bands_direction=direction, wave_profile=profile)
        for k, x in (("Vector", v), ("Scale", scale), ("Distortion", dist), ("Detail", detail), ("Detail Scale", dscale)): g.put(nd.inputs[k], x)
        return S(g, nd.outputs[1])
    def white(g, v): 
        nd = g.n("ShaderNodeTexWhiteNoise", noise_dimensions="3D"); g.put(nd.inputs[0], v); return S(g, nd.outputs["Value"])
    def ramp(g, x, stops, mode="LINEAR"):
        nd = g.n("ShaderNodeValToRGB"); e = nd.color_ramp.elements; nd.color_ramp.interpolation = mode
        while len(e) < len(stops): e.new(1.)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = (*((c,) * 3 if np.isscalar(c) else c[:3]), 1)
        g.put(nd.inputs[0], x); return S(g, nd.outputs[0], True)
    def mix(g, a, b, f, mode="MIX"):
        nd = g.n("ShaderNodeMix", data_type="RGBA", blend_type=mode, clamp_factor=True)
        g.put(nd.inputs[0], f); g.put(nd.inputs[6], a); g.put(nd.inputs[7], b); return S(g, nd.outputs[2], True)
    def mixf(g, a, b, f):
        nd = g.n("ShaderNodeMix", data_type="FLOAT", clamp_factor=True); g.put(nd.inputs[0], f); g.put(nd.inputs[2], a); g.put(nd.inputs[3], b); return S(g, nd.outputs[0])
    def hsv(g, c, h=.5, s=1., v=1.):
        nd = g.n("ShaderNodeHueSaturation")
        for k, x in (("Hue", h), ("Saturation", s), ("Value", v), ("Color", c)): g.put(nd.inputs[k], x)
        return S(g, nd.outputs[0], True)
    def rot2(g, v, a, scale=1., off=(0, 0, 0)):
        nd = g.n("ShaderNodeMapping"); g.put(nd.inputs[0], v); nd.inputs["Rotation"].default_value = (0, 0, a); nd.inputs["Scale"].default_value = (scale,) * 3 if np.isscalar(scale) else scale; nd.inputs["Location"].default_value = off
        return S(g, nd.outputs[0], True)
    def img(g, path, v, data=False, box=False, ext="REPEAT", interp="Linear", alpha=False):
        nd = g.n("ShaderNodeTexImage", extension=ext, interpolation=interp)
        p = path if os.path.isabs(path) else os.path.join(ROOT, path)
        im = bpy.data.images.load(p, check_existing=True)
        if data: im.colorspace_settings.name = "Non-Color"
        nd.image = im
        if box: nd.projection, nd.projection_blend = "BOX", .25
        g.put(nd.inputs[0], v); return S(g, nd.outputs["Alpha" if alpha else 0], not alpha)
    def tex(g, tid, v, size=2., box=False, tint=None, disp=False, rot=0., root="shared/tex"):
        """Poly Haven set. returns dict(col, rough, nor[, disp])"""
        vv = g.rot2(v, rot, 1. / size) if rot or not isinstance(v, S) else g.math("MULTIPLY", v, 1. / size)
        d = os.path.join(ROOT, root, tid); f = {s: next((os.path.join(d, x) for x in os.listdir(d) if x.startswith(f"{tid}_{s}.")), None) for s in ("diff", "rough", "nor", "disp")}
        o = dict(col=g.img(f["diff"], vv, box=box))
        o["rough"] = g.img(f["rough"], vv, True, box).x if f["rough"] else .8
        o["nor"] = g.img(f["nor"], vv, True, box) if f["nor"] else None
        if disp and f["disp"]: o["disp"] = g.img(f["disp"], vv, True, box).x
        if tint is not None: o["col"] = g.mix(o["col"], tint, 1., "MULTIPLY")
        return o
    def nmap(g, c, strength=1., uvmap=None):
        """detail normals without stored tangents: the Normal Map node makes Cycles keep 16 bytes per face corner (490 MB for Egypt).
        Walls: x of the picture runs level, y upwards. Flat ground: x of the picture = world X. That is how the textures are laid anyway"""
        if "tb" not in g._c:
            N = g.nrm_slice(); nx, ny, nz = g.sep(N); wall = g.math("NORMALIZE", g.math("CROSS_PRODUCT", (0., 0., 1.), N)); flat_ = g.math("NORMALIZE", g.math("SUBTRACT", (1., 0., 0.), g.math("MULTIPLY", N, nx)))
            k = g.math("GREATER_THAN", g.math("ABSOLUTE", nz), .80); T = g.math("ADD", g.math("MULTIPLY", flat_, k), g.math("MULTIPLY", wall, g.math("SUBTRACT", 1., k))); g._c["tb"] = N, T, g.math("CROSS_PRODUCT", N, T)
        N, T, B = g._c["tb"]; r, q, _ = g.sep(c); k = lambda v: g.math("MULTIPLY", g.math("SUBTRACT", g.math("MULTIPLY", v, 2.), 1.), strength)
        return g.to_world(g.math("ADD", N, g.math("ADD", g.math("MULTIPLY", T, k(r)), g.math("MULTIPLY", B, k(q)))))
    def bump(g, h, dist=.05, strength=1., normal=None):
        nd = g.n("ShaderNodeBump"); g.put(nd.inputs["Strength"], strength); g.put(nd.inputs["Distance"], dist); g.put(nd.inputs["Height"], h)
        if normal is not None: g.put(nd.inputs["Normal"], normal)
        return S(g, nd.outputs[0], True)
    def bsdf(g, col=(.5, .5, .5), rough=.7, normal=None, **k):
        nd = g.n("ShaderNodeBsdfPrincipled")
        g.put(nd.inputs["Base Color"], col); g.put(nd.inputs["Roughness"], rough); g.put(nd.inputs["Normal"], normal)
        for a, v in k.items(): g.put(nd.inputs[a.replace("_", " ")], v)
        return S(g, nd.outputs[0])
    def shader(g, typ, **k):
        nd = g.n("ShaderNode" + typ)
        for a, v in k.items(): g.put(nd.inputs[a.replace("_", " ")], v)
        return S(g, nd.outputs[0])
    def mixs(g, a, b, f):
        nd = g.n("ShaderNodeMixShader"); g.put(nd.inputs[0], f); g.t.links.new(a.k, nd.inputs[1]); g.t.links.new(b.k, nd.inputs[2]); return S(g, nd.outputs[0])
    def adds(g, a, b):
        nd = g.n("ShaderNodeAddShader"); g.t.links.new(a.k, nd.inputs[0]); g.t.links.new(b.k, nd.inputs[1]); return S(g, nd.outputs[0])
    def out(g, surf, vol=None, disp=None):
        nd = g.n("ShaderNodeOutputMaterial")
        if surf is not None: g.t.links.new(surf.k, nd.inputs[0])
        if vol is not None: g.t.links.new(vol.k, nd.inputs[1])
        if disp is not None: g.t.links.new(disp.k, nd.inputs[2])
        return g.m

def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return G(m)

def flat(name, col, rough=.6, **k):
    """plain painted / simple material with slight value breakup, never perfectly flat"""
    g = mat(name); n = g.noise(g.obj(), 1.7, 5, .6); r = g.attr("rnd")
    c = g.mix(col, tuple(x * .62 for x in col), n.ss(.42, .78) * .55); c = g.hsv(c, .5, 1., g.map(r, 0, 1, .86, 1.12))
    return g.out(g.bsdf(c, g.map(n, .3, .7, rough * .85, min(1, rough * 1.12)), **k))

def lighten(mats):
    """finished materials, whoever made them: Normal Map nodes become nmap() (no stored tangents), what hangs on the world is tied to the slice, nodes that lead nowhere go. Returns how many changed"""
    n_ = 0
    for m in mats:
        if m.library is not None or not m.node_tree: continue
        t = m.node_tree; ch = False; live = set(); todo = [n for n in t.nodes if n.type == "OUTPUT_MATERIAL"]
        while todo:
            n = todo.pop()
            if n.name in live: continue
            live.add(n.name); todo += [l.from_node for i in n.inputs for l in i.links]
        if live:
            for n in list(t.nodes):
                if n.name not in live and n.type not in ("FRAME", "VALUE"): t.nodes.remove(n); ch = True
        g = G.__new__(G); g.m, g.t, g._c = m, t, {}
        for n in [n for n in t.nodes if n.type == "NORMAL_MAP" and n.space == "TANGENT" and n.inputs["Color"].is_linked]:
            k = n.inputs["Strength"]; new = g.nmap(S(g, n.inputs["Color"].links[0].from_socket, True), S(g, k.links[0].from_socket) if k.is_linked else k.default_value)
            for l in list(n.outputs[0].links): t.links.new(new.k, l.to_socket)
            t.nodes.remove(n); ch = True
        keep = {x.k.node.name for x in g._c.values() if isinstance(x, S)}
        for n in [n for n in t.nodes if n.type == "NEW_GEOMETRY" and n.name not in keep]:
            for nm in ("Position", "Normal", "True Normal"):
                for l in list(n.outputs[nm].links):
                    q = l.to_node
                    if q.type == "VECT_TRANSFORM" and q.convert_from == "WORLD" and q.convert_to == "OBJECT" or nm != "Position" and "Normal" in l.to_socket.name: continue
                    t.links.new((g.pos() if nm == "Position" else g.nrm_slice()).k, l.to_socket); ch = True
        n_ += ch
    return n_

# ------------------------------------------------------------------ scatter (one GN object per scatter, instances only)
def _gn_scatter():
    name = "A2_SCATTER"
    ng = bpy.data.node_groups.get(name)
    if ng: return ng
    ng = bpy.data.node_groups.new(name, "GeometryNodeTree"); I = ng.interface
    I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    I.new_socket("Source", in_out="INPUT", socket_type="NodeSocketCollection")
    sw = I.new_socket("Sway", in_out="INPUT", socket_type="NodeSocketFloat"); sw.default_value = 0.0
    I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = ng.nodes, ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    def at(n, t):
        a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = t; a.inputs[0].default_value = n; return a.outputs[0]
    iop = N.new("GeometryNodeInstanceOnPoints"); iop.inputs["Pick Instance"].default_value = True
    m2p = N.new("GeometryNodeMeshToPoints")
    L.new(gi.outputs[0], m2p.inputs[0]); L.new(m2p.outputs[0], iop.inputs["Points"]); L.new(gi.outputs["Source"], ci.inputs[0]); L.new(ci.outputs[0], iop.inputs["Instance"])
    L.new(at("idx", "INT"), iop.inputs["Instance Index"]); L.new(at("scl", "FLOAT_VECTOR"), iop.inputs["Scale"])
    # sway: rot + small time varying tilt, periodic over 1800 frames
    t = N.new("GeometryNodeInputSceneTime"); ph = at("phase", "FLOAT")
    def M(op, a, b=None):
        m = N.new("ShaderNodeMath"); m.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, "links"): L.new(v, m.inputs[i])
            else: m.inputs[i].default_value = v
        return m.outputs[0]
    fr = M("MULTIPLY", t.outputs["Frame"], 2 * math.pi / 1800)
    def osc(k, q): return M("SINE", M("ADD", M("MULTIPLY", fr, k), M("MULTIPLY", ph, q)))
    a = M("MULTIPLY", M("ADD", osc(23, 6.283), M("MULTIPLY", osc(41, 17.0), .5)), gi.outputs["Sway"]); b = M("MULTIPLY", M("ADD", osc(19, 11.0), M("MULTIPLY", osc(53, 5.0), .4)), gi.outputs["Sway"])
    cx = N.new("ShaderNodeCombineXYZ"); L.new(a, cx.inputs[0]); L.new(b, cx.inputs[1])
    va = N.new("ShaderNodeVectorMath"); va.operation = "ADD"; L.new(at("rot", "FLOAT_VECTOR"), va.inputs[0]); L.new(cx.outputs[0], va.inputs[1])
    e2r = N.new("FunctionNodeEulerToRotation"); L.new(va.outputs[0], e2r.inputs[0]); L.new(e2r.outputs[0], iop.inputs["Rotation"])
    L.new(iop.outputs[0], go.inputs[0])
    return ng

def trimwedge(ob, m=.05):
    """cuts a finished still mesh (world coordinates) at the two cut faces, m metres inside"""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); h = math.radians(22.5)
    for s in (-1, 1): n = (-s * math.cos(h), math.sin(h), 0.); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(n[0] * m, n[1] * m, 0.), plane_no=n, clear_inner=True)
    bm.to_mesh(ob.data); bm.free(); return ob
def scatter(name, src, pos, rot=None, scl=1., idx=None, coll=None, sway=0., seed=0):
    """src: collection (children sorted by name = index). pos (n,3), rot euler (n,3) or z angle (n,), scl scalar/(n,)/(n,3), idx int (n,)."""
    pos = np.asarray(pos, np.float32).reshape(-1, 3); n = len(pos); rng = np.random.default_rng(seed)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", pos.ravel())
    r = np.zeros((n, 3), np.float32)
    if rot is None: r[:, 2] = rng.random(n) * 6.283
    else:
        rot = np.asarray(rot, np.float32); r = rot if rot.ndim == 2 else np.c_[r[:, :2], rot]
    s = np.broadcast_to(np.asarray(scl, np.float32), (n,)) if np.ndim(scl) < 2 else np.asarray(scl, np.float32)
    s = np.repeat(s[:, None], 3, 1) if s.ndim == 1 else s
    k = len(src.objects) + len(src.children)
    idx = rng.integers(0, max(k, 1), n) if idx is None else np.asarray(idx)
    for nm, t, f, v in (("rot", "FLOAT_VECTOR", "vector", r), ("scl", "FLOAT_VECTOR", "vector", s), ("a2p", "FLOAT_VECTOR", "vector", pos), ("a2s", "FLOAT_VECTOR", "vector", s - 1), ("idx", "INT", "value", idx.astype(np.int32)), ("phase", "FLOAT", "value", rng.random(n).astype(np.float32))):
        me.attributes.new(nm, t, "POINT").data.foreach_set(f, np.ascontiguousarray(v).ravel())
    me.update()
    ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob)
    md = ob.modifiers.new("scatter", "NODES"); md.node_group = _gn_scatter()
    for it in md.node_group.interface.items_tree:
        if it.name in ("Source", "Sway"): getattr(md.properties.inputs, it.identifier).value = src if it.name == "Source" else float(sway)
    return ob

def linkcol(path, names):
    """link collections from a shared .blend, relative path. returns {name: collection}"""
    p = path if os.path.isabs(path) else os.path.join(ROOT, path)
    with bpy.data.libraries.load(p, link=True, relative=False) as (a, b):
        miss = [n for n in names if n not in a.collections]
        if miss: raise RuntimeError(f"{path} lacks {miss}, has {list(a.collections)[:60]}")
        b.collections = list(names)
    return {n: c for n, c in zip(names, b.collections)}

def tinted(o, v=1.5, h=.49, s=1.05, tag="t"):
    """local copy of a linked tree or plant with lighter (v), shifted (h) leaves. Shares the mesh, so it costs nothing extra"""
    if isinstance(o, bpy.types.Collection):
        nm = f"{tag}_{o.name}_{v:.2f}_{h:.2f}"; c = bpy.data.collections.get(nm)
        if c is None:
            c = bpy.data.collections.new(nm); c.instance_offset = o.instance_offset
            for x in o.all_objects: c.objects.link(tinted(x, v, h, s, tag))
        return c
    q = o.copy(); q.name = f"{tag}_{o.name}"
    for sl in q.material_slots:
        m = sl.material; nm = f"{tag}_{m.name}_{v:.2f}_{h:.2f}"; k = bpy.data.materials.get(nm)
        if k is None:
            k = m.copy(); k.name = nm; t = k.node_tree
            for n in [n for n in t.nodes if n.type in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT", "BSDF_DIFFUSE")]:
                i = n.inputs["Base Color" if n.type == "BSDF_PRINCIPLED" else "Color"]; c = t.nodes.new("ShaderNodeHueSaturation"); c.inputs["Hue"].default_value, c.inputs["Saturation"].default_value, c.inputs["Value"].default_value = h, s, v
                if i.links: t.links.new(i.links[0].from_socket, c.inputs["Color"])
                else: c.inputs["Color"].default_value = i.default_value
                t.links.new(c.outputs[0], i)
        sl.link = "OBJECT"; sl.material = k
    return q
def group(name, members, link_to=None):
    """collection whose child objects are collection instances / objects, sorted by name -> index order"""
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    for i, m in enumerate(members):
        if isinstance(m, bpy.types.Collection):
            e = bpy.data.objects.new(f"{name}_{i:02d}", None); e.instance_type = "COLLECTION"; e.instance_collection = m; c.objects.link(e)
        else: c.objects.link(m)
    return c

def tris():
    """unique triangles in this file (local + linked meshes)"""
    return sum(len(m.loops) - 2 * len(m.polygons) for m in bpy.data.meshes if m.users)

def trim(o, m=.12):
    """cuts a finished world-space mesh off at the cut faces and the rim (faces that reach past the slicing planes go)"""
    import bmesh; from a2np import edge
    me = o.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); bad = (edge(co[:, 0], co[:, 1]) < m) | (np.hypot(co[:, 0], co[:, 1]) > 1200 - m)
    if bad.any(): bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(bad)], context="VERTS"); bm.to_mesh(me); bm.free(); me.update()
    print("trim", o.name, int(bad.sum())); return o
