"""Agent 3 helpers: fast numpy mesh building, node shorthand, instancing, wind. Free to import, don't edit."""
import os, sys, math
import numpy as np
import bpy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ------------------------------------------------------------------ mesh accumulator
class Acc:
    """Collects vertices/faces/attributes from many parts and builds one mesh with foreach_set."""
    def __init__(self, attrs=()):
        self.v, self.f, self.n = [], [], 0
        self.names = list(attrs)
        self.a = {k: [] for k in self.names}

    def add(self, v, f, mat=0, smooth=True, **at):
        v = np.asarray(v, np.float32).reshape(-1, 3)
        f = np.asarray(f, np.int64)
        self.v.append(v)
        self.f.append((f + self.n, mat, smooth))
        for k in self.names:
            x = at.get(k, 0.0)
            self.a[k].append(np.broadcast_to(np.asarray(x, np.float32), (len(v),)).copy() if np.ndim(x) < 2 else np.asarray(x, np.float32).ravel())
        self.n += len(v)
        return self

    def tris(self):
        return sum(len(f) * (f.shape[1] - 2) for f, _, _ in self.f)

    def build(self, name, mats, coll=None, vec=None):
        me = bpy.data.meshes.new(name)
        co = np.concatenate(self.v)
        me.vertices.add(len(co))
        me.vertices.foreach_set("co", co.ravel())
        loops = np.concatenate([f.ravel() for f, _, _ in self.f]).astype(np.int32)
        sizes = np.concatenate([np.full(len(f), f.shape[1]) for f, _, _ in self.f])
        start = np.concatenate([[0], np.cumsum(sizes)[:-1]]).astype(np.int32)
        me.loops.add(len(loops))
        me.loops.foreach_set("vertex_index", loops)
        me.polygons.add(len(sizes))
        me.polygons.foreach_set("loop_start", start)
        me.polygons.foreach_set("material_index", np.concatenate([np.full(len(f), m) for f, m, _ in self.f]).astype(np.int32))
        me.polygons.foreach_set("use_smooth", np.concatenate([np.full(len(f), s) for f, _, s in self.f]).astype(bool))
        for k in self.names:
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(self.a[k]))
        for m in mats:
            me.materials.append(m)
        me.update(calc_edges=True)
        ob = bpy.data.objects.new(name, me)
        if coll is not None:
            coll.objects.link(ob)
        return ob


def tube(path, rad, sides=8, cap=True):
    """Tube along path (n,3) with radii (n,). Returns verts, quads, u (0-1 round), v (metres along)."""
    p = np.asarray(path, float)
    rad = np.broadcast_to(np.asarray(rad, float), (len(p),))
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    n = np.zeros_like(p)
    ref = np.array([1.0, 0, 0]) if abs(t[0][0]) < 0.8 else np.array([0, 1.0, 0])
    n0 = np.cross(t[0], ref); n0 /= np.linalg.norm(n0)
    for i in range(len(p)):
        n0 = n0 - t[i] * np.dot(n0, t[i]); n0 /= np.linalg.norm(n0) + 1e-9
        n[i] = n0
    b = np.cross(t, n)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    v = p[:, None] + rad[:, None, None] * (np.cos(a)[None, :, None] * n[:, None] + np.sin(a)[None, :, None] * b[:, None])
    i = np.arange((len(p) - 1) * sides).reshape(len(p) - 1, sides)
    j = np.roll(i, -1, 1)
    q = np.stack([i, j, j + sides, i + sides], -1).reshape(-1, 4)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    return v.reshape(-1, 3), q, np.tile(a / (2 * np.pi), len(p)), np.repeat(L, sides)


def sphere(nu=8, nv=6):
    th = np.linspace(0, np.pi, nv + 1)
    ph = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    v = np.stack([np.sin(th)[:, None] * np.cos(ph), np.sin(th)[:, None] * np.sin(ph), np.cos(th)[:, None] * np.ones(nu)], -1).reshape(-1, 3)
    i = np.arange(nv * nu).reshape(nv, nu)
    j = np.roll(i, -1, 1)
    return v, np.stack([i, i + nu, j + nu, j], -1).reshape(-1, 4)


def box(c, s, yaw=0.0):
    """Box centre c, full size s, yaw radians. 8 verts, 6 quads."""
    x, y, z = np.asarray(s, float) / 2
    v = np.array([[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]])
    ca, sa = math.cos(yaw), math.sin(yaw)
    v = np.stack([v[:, 0] * ca - v[:, 1] * sa, v[:, 0] * sa + v[:, 1] * ca, v[:, 2]], 1) + np.asarray(c, float)
    return v, np.array([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])


def nrm(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def leaves(pos, d, n, L, W, fold=0.25, droop=0.0):
    """Rhomb leaves, 4 verts and 2 tris each, folded along the midrib. pos base, d direction, n leaf normal."""
    d, n = nrm(d), nrm(n - d * np.sum(n * d, -1, keepdims=True))
    s = np.cross(d, n)
    L, W = np.asarray(L)[:, None], np.asarray(W)[:, None]
    mid = pos + d * L * 0.45
    tip = pos + d * L - np.array([0, 0, 1.0]) * L * droop
    a = mid + s * W * 0.5 + n * W * fold
    b = mid - s * W * 0.5 + n * W * fold
    v = np.stack([pos, a, tip, b], 1).reshape(-1, 3)
    i = np.arange(len(pos))[:, None] * 4
    return v, np.concatenate([i + [0, 1, 2], i + [0, 2, 3]])


def leaves6(pos, d, n, L, W, fold=0.22, droop=0.0):
    """like leaves(), but egg-shaped with a point: 6 verts, 4 tris each. For plants near the camera."""
    d, n = nrm(d), nrm(n - d * np.sum(n * d, -1, keepdims=True)); s = np.cross(d, n); L, W = np.asarray(L)[:, None], np.asarray(W)[:, None]; dn = np.array([0, 0, 1.0]) * L * droop
    P = [pos] + [pos + d * L * f - dn * f * f + (s * sg * .5 + n * fold) * W * w for f, w, sg in ((.30, .92, 1), (.68, .74, 1))] + [pos + d * L - dn] + [pos + d * L * f - dn * f * f + (-s * .5 + n * fold) * W * w for f, w in ((.68, .74), (.30, .92))]
    i = np.arange(len(pos))[:, None] * 6; return np.stack(P, 1).reshape(-1, 3), np.concatenate([i + q for q in ([0, 1, 5], [1, 2, 4], [1, 4, 5], [2, 3, 4])])


# ------------------------------------------------------------------ materials
class N:
    """Tiny node-tree helper: n = N(mat); c = n('TexNoise', Scale=4); n.link(c, 'Fac', ...)"""
    def __init__(self, tree):
        self.t = tree
        self.x = 0

    def __call__(self, kind, _set=None, **inp):
        nd = self.t.nodes.new(kind if kind.startswith(("Geometry", "Function", "Node")) else "ShaderNode" + kind)
        self.x += 40
        nd.location = (self.x, 0)
        for k, v in (_set or {}).items():
            setattr(nd, k, v)
        for k, v in inp.items():
            self.put(nd, k, v)
        return nd

    def put(self, nd, k, v):
        key = int(k[1:]) if k[0] == "i" and k[1:].isdigit() else k.replace("_", " ")
        s = nd.inputs[key]
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, s)
        elif isinstance(v, bpy.types.Node):
            self.t.links.new(next(o for o in v.outputs if o.enabled), s)
        else:
            if hasattr(s.default_value, "__len__") and not hasattr(v, "__len__"):
                v = [v] * len(s.default_value)
            if hasattr(s.default_value, "__len__") and len(s.default_value) == 4 and len(v) == 3:
                v = (*v, 1)
            s.default_value = v

    # maths shorthand
    def m(self, op, a, b=None, c=None, clamp=False):
        nd = self("Math", {"operation": op, "use_clamp": clamp}, i0=a)
        if b is not None:
            self.put(nd, "i1", b)
        if c is not None:
            self.put(nd, "i2", c)
        return nd.outputs[0]

    def mix(self, f, a, b, blend="MIX"):
        nd = self("Mix", {"data_type": "RGBA", "blend_type": blend, "clamp_factor": True})
        for s, v in ((nd.inputs[0], f), (nd.inputs[6], a), (nd.inputs[7], b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, s)
            elif isinstance(v, bpy.types.Node):
                self.t.links.new(next(o for o in v.outputs if o.enabled), s)
            else:
                s.default_value = v if not hasattr(v, "__len__") and s.type == "VALUE" else ((v, v, v, 1) if not hasattr(v, "__len__") else (*v, 1) if len(v) == 3 else v)
        return nd.outputs[2]

    def mixf(self, f, a, b):
        nd = self("Mix", {"data_type": "FLOAT", "clamp_factor": True})
        for s, v in ((nd.inputs[0], f), (nd.inputs[2], a), (nd.inputs[3], b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, s)
            else:
                s.default_value = v
        return nd.outputs[0]

    def ramp(self, f, stops, interp="LINEAR"):
        nd = self("ValToRGB", i0=f)
        cr = nd.color_ramp
        cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p
            e.color = (*c, 1) if hasattr(c, "__len__") else (c, c, c, 1)
        return nd.outputs[0]

    def rng(self, v, a, b, c=0.0, d=1.0, kind="LINEAR"):
        return self("MapRange", {"interpolation_type": kind, "clamp": True}, i0=v, i1=a, i2=b, i3=c, i4=d).outputs[0]

    def attr(self, name, kind="GEOMETRY"):
        return self("Attribute", {"attribute_name": name, "attribute_type": kind})

    def noise(self, vec, scale, detail=4, rough=0.55, dist=0.0, kind="FBM"):
        nd = self("TexNoise", {"noise_type": kind}, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
        if vec is not None:
            self.put(nd, "Vector", vec)
        return nd


def material(name, fake=False):
    m = bpy.data.materials.get(name)
    if m:
        bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, N(m.node_tree)


def out(n, surf, disp=None):
    o = n("OutputMaterial")
    n.put(o, "Surface", surf)
    if disp is not None:
        n.put(o, "Displacement", disp)
    return o


def leaf_material(name, stops, dead=(0.20, 0.12, 0.055), rough=0.42, trans=0.34, transcol=None, spec=0.45, back=1.25):
    """Leaf shader. Colour from attribute 'rnd' (0-1 per leaf) through stops, 'age' 0-1 blends to dead,
    plus a per-instance hue and value shift. Translucent so low sun glows through."""
    m, n = material(name)
    rnd = n.attr("rnd").outputs[2]
    age = n.attr("age").outputs[2]
    info = n("ObjectInfo")
    f = n.m("ADD", n.m("MULTIPLY", rnd, 0.72), n.m("MULTIPLY", info.outputs["Random"], 0.28))
    c = n.ramp(f, stops)
    c = n("HueSaturation", Hue=n.rng(info.outputs["Random"], 0, 1, 0.482, 0.514), Value=n.rng(rnd, 0, 1, 0.78, 1.18), Color=c).outputs[0]
    c = n.mix(age, c, dead)
    g = n("NewGeometry")
    c = n.mix(g.outputs["Backfacing"], c, n("HueSaturation", Value=back, Saturation=0.8, Color=c).outputs[0])
    p = n("BsdfPrincipled", Base_Color=c, Roughness=rough)
    p.inputs["Specular IOR Level"].default_value = spec
    t = n("BsdfTranslucent", Color=n("HueSaturation", Hue=0.492, Saturation=1.12, Value=1.9, Color=c).outputs[0])
    out(n, n("MixShader", i0=trans, i1=p, i2=t))
    return m


def bark_material(name, c1, c2, scale=6.0, ring=0.0, rough=0.9, bump=0.5):
    m, n = material(name)
    tc = n("TexCoord").outputs["Object"]
    a = n.noise(tc, scale, 6, 0.62)
    b = n.noise(tc, scale * 0.17, 3, 0.5)
    c = n.mix(n.rng(a, 0.3, 0.7), c1, c2)
    c = n.mix(n.rng(b, 0.45, 0.62), c, tuple(x * 0.55 for x in c1))
    h = a.outputs[0]
    if ring:
        v = n.attr("vlen").outputs[2]
        w = n.m("ADD", n.m("MULTIPLY", v, ring), n.m("MULTIPLY", b.outputs[0], 2.0))
        r = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", w), 0.5))
        dark = n.rng(r, 0.38, 0.5)
        c = n.mix(n.m("MULTIPLY", dark, 0.6), c, tuple(x * 0.35 for x in c1))
        h = n.m("ADD", n.m("MULTIPLY", h, 0.5), n.m("MULTIPLY", dark, -0.8))
    bp = n("Bump", Strength=bump, Distance=0.03, Height=h)
    out(n, n("BsdfPrincipled", Base_Color=c, Roughness=rough, Normal=bp.outputs[0]))
    return m


# ------------------------------------------------------------------ wind
def wind_group():
    """Geometry-node modifier 'WS_Wind': moves points by attribute 'sway' (metres of travel) with phase 'ph'.
    All frequencies are whole cycles per 60 s, so frame 1800 leads into frame 1."""
    g = bpy.data.node_groups.get("WS_Wind")
    if g:
        return g
    g = bpy.data.node_groups.new("WS_Wind", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    s = g.interface.new_socket("Strength", in_out="INPUT", socket_type="NodeSocketFloat"); s.default_value = 1.0
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = N(g)
    gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    fr = n("GeometryNodeInputSceneTime").outputs["Frame"]
    def at(name):
        return n("GeometryNodeInputNamedAttribute", {"data_type": "FLOAT"}, Name=name).outputs[0]
    sw, ph = at("sway"), at("ph")
    def wave(cyc, pm, amp):
        a = n.m("ADD", n.m("MULTIPLY", fr, 2 * math.pi * cyc / 1800.0), n.m("MULTIPLY", ph, pm))
        return n.m("MULTIPLY", n.m("SINE", a), amp)
    x = n.m("ADD", n.m("ADD", wave(17, 0.6, 0.75), wave(41, 1.0, 0.38)), n.m("ADD", wave(97, 3.1, 0.16), 0.30))
    y = n.m("ADD", wave(23, 1.3, 0.40), wave(83, 2.3, 0.18))
    z = n.m("ADD", wave(47, 1.0, 0.30), wave(121, 4.7, 0.10))
    k = n.m("MULTIPLY", sw, gi.outputs["Strength"])
    v = n("CombineXYZ", X=n.m("MULTIPLY", x, k), Y=n.m("MULTIPLY", y, k), Z=n.m("MULTIPLY", z, k))
    sp = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Offset=v.outputs[0])
    g.links.new(sp.outputs[0], go.inputs[0])
    return g


def add_wind(ob, strength=1.0):
    m = ob.modifiers.new("wind", "NODES")
    m.node_group = wind_group()
    for it in m.node_group.interface.items_tree:
        if getattr(it, "in_out", "") == "INPUT" and it.name == "Strength":
            getattr(m.properties.inputs, it.identifier).value = strength
    return m


# ------------------------------------------------------------------ instancing
def slice_pos(n):
    """Position in the slice (never in the world, so that patterns stay put when a slice drifts or folds). Plain meshes: object space. Scattered copies: object space x scale + where the copy stands."""
    ob = n("TexCoord").outputs["Object"]
    a, b = n("Attribute"), n("Attribute")
    a.attribute_type = b.attribute_type = "INSTANCER"; a.attribute_name, b.attribute_name = "i_scl", "i_pos"
    s = n("VectorMath", {"operation": "MAXIMUM"}, i0=a.outputs["Vector"], i1=n("CombineXYZ", X=(q := n.m("LESS_THAN", n("SeparateXYZ", Vector=a.outputs["Vector"]).outputs[0], 1e-6)), Y=q, Z=q).outputs[0]).outputs[0]
    return n("VectorMath", {"operation": "ADD"}, i0=n("VectorMath", {"operation": "MULTIPLY"}, i0=ob, i1=s).outputs[0], i1=b.outputs["Vector"]).outputs[0]


def scatter(name, coll, source, pos, yaw, scale, idx=None, tilt=None):
    """One object that instances the children of collection `source` on points. pos (n,3), yaw (n,), scale (n,) or (n,3),
    idx = child number (alphabetical), tilt (n,2) = x/y rotation in radians. Cheap: no per-object overhead."""
    pos = np.asarray(pos, np.float32).reshape(-1, 3)
    k = len(pos)
    me = bpy.data.meshes.new(name)
    me.vertices.add(k)
    me.vertices.foreach_set("co", pos.ravel())
    rot = np.zeros((k, 3), np.float32)
    rot[:, 2] = yaw
    if tilt is not None:
        rot[:, :2] = tilt
    sc = np.asarray(scale, np.float32)
    sc = np.repeat(sc[:, None], 3, 1) if sc.ndim == 1 else sc
    me.attributes.new("i_rot", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", rot.ravel())
    me.attributes.new("i_scl", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", sc.ravel())
    me.attributes.new("i_pos", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", pos.ravel())          # read by slice_pos()
    me.attributes.new("i_idx", "INT", "POINT").data.foreach_set("value", np.zeros(k, np.int32) if idx is None else np.asarray(idx, np.int32))
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    g = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = N(g)
    gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    ci = n("GeometryNodeCollectionInfo", {"transform_space": "ORIGINAL"}, Collection=source, Separate_Children=True, Reset_Children=True)
    def at(nm, t):
        nd = n("GeometryNodeInputNamedAttribute", {"data_type": t}, Name=nm)
        return next(o for o in nd.outputs if o.enabled and o.name == "Attribute")
    e2r = n("FunctionNodeEulerToRotation", Euler=at("i_rot", "FLOAT_VECTOR"))
    ip = n("GeometryNodeInstanceOnPoints", Points=gi.outputs[0], Instance=ci.outputs[0], Pick_Instance=True,
           Instance_Index=at("i_idx", "INT"), Rotation=e2r.outputs[0], Scale=at("i_scl", "FLOAT_VECTOR"))
    g.links.new(ip.outputs[0], go.inputs[0])
    ob.modifiers.new("scatter", "NODES").node_group = g
    return ob


def link_lib(path, names):
    """Link collections from a .blend by relative path. Returns {name: collection}."""
    p = os.path.join(ROOT, path)
    with bpy.data.libraries.load(p, link=True, relative=bool(bpy.data.filepath)) as (src, dst):
        want = [c for c in src.collections if (names is None or c in names)]
        dst.collections = want
    return {c.name: c for c in dst.collections}


def append_src(path, names, sub=None):
    """Append collections from a .blend (own sources whose materials get edited). Returns {name: collection}; not linked to the scene."""
    with bpy.data.libraries.load(os.path.join(ROOT, path), link=False) as (src, dst):
        dst.collections = [c for c in src.collections if names is None or c in names]
    return {c.name: c for c in dst.collections}


def collect(name, objs):
    """Hidden source collection holding `objs` (sorted by name, as Pick Instance counts them)."""
    c = bpy.data.collections.new(name); c.use_fake_user = True
    for o in objs:
        for k in list(o.users_collection): k.objects.unlink(o)
        c.objects.link(o)
    return c


def traffic(name, coll, source, line, s0, laps, off, idx, scale=None, dz=0.0):
    """Things that drive along a polyline (n,3): one object, instances of `source` children (front = +Y).
    laps = whole laps per 1800 frames (sign = direction), off = metres to the right of the line."""
    line = np.asarray(line, float)
    cu = bpy.data.curves.new(name + "_line", "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); sp.points.add(len(line) - 1); sp.points.foreach_set("co", np.c_[line, np.ones(len(line))].astype(np.float32).ravel())
    co = bpy.data.objects.new(name + "_line", cu); coll.objects.link(co); co.hide_render = True
    L = float(np.linalg.norm(np.diff(line, axis=0), axis=1).sum())
    k = len(s0)
    me = bpy.data.meshes.new(name); me.vertices.add(k); pos = np.repeat(line[:1], k, 0).astype(np.float32); me.vertices.foreach_set("co", pos.ravel())
    for nm, v in (("s0", s0), ("laps", laps), ("off", off), ("scl", np.ones(k) if scale is None else scale)):
        me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v, np.float32))
    me.attributes.new("i_pos", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", pos.ravel())          # read by slice_pos()
    me.attributes.new("i_idx", "INT", "POINT").data.foreach_set("value", np.asarray(idx, np.int32))
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    g = bpy.data.node_groups.new(name + "_gn", "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = N(g); gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    def at(nm, t="FLOAT"):
        nd = n("GeometryNodeInputNamedAttribute", {"data_type": t}, Name=nm)
        return next(o for o in nd.outputs if o.enabled and o.name == "Attribute")
    fr = n("GeometryNodeInputSceneTime").outputs["Frame"]
    s = n.m("MULTIPLY", n.m("FRACT", n.m("ADD", n.m("ADD", n.m("DIVIDE", at("s0"), L), n.m("MULTIPLY", at("laps"), n.m("DIVIDE", fr, 1800.0))), 1000.0)), L)
    oi = n("GeometryNodeObjectInfo", {"transform_space": "ORIGINAL"}, Object=co)
    sc = n("GeometryNodeSampleCurve", {"mode": "LENGTH", "use_all_curves": True}, Curves=oi.outputs["Geometry"])
    n.t.links.new(s, next(i for i in sc.inputs if i.enabled and i.name == "Length"))
    P = next(o for o in sc.outputs if o.enabled and o.name == "Position"); Tn = next(o for o in sc.outputs if o.enabled and o.name == "Tangent")
    sg = n.m("SIGN", at("laps"))
    d = n("VectorMath", {"operation": "SCALE"}, i0=Tn); n.put(d, "Scale", sg)
    q = n("SeparateXYZ", Vector=Tn)
    rt = n("VectorMath", {"operation": "SCALE"}, i0=n("CombineXYZ", X=q.outputs[1], Y=n.m("MULTIPLY", q.outputs[0], -1.0), Z=0.0).outputs[0]); n.put(rt, "Scale", at("off"))
    p = n("VectorMath", {"operation": "ADD"}, i0=P, i1=rt.outputs[0]).outputs[0]
    p = n("VectorMath", {"operation": "ADD"}, i0=p, i1=(0, 0, dz)).outputs[0]
    a1 = n("FunctionNodeAlignRotationToVector", {"axis": "Y", "pivot_axis": "AUTO"}, Vector=d.outputs[0])
    a2 = n("FunctionNodeAlignRotationToVector", {"axis": "Z", "pivot_axis": "Y"}, Rotation=a1.outputs[0], Vector=(0, 0, 1))
    mv = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Position=p)
    ci = n("GeometryNodeCollectionInfo", {"transform_space": "ORIGINAL"}, Collection=source, Separate_Children=True, Reset_Children=True)
    sv = n("CombineXYZ", X=at("scl"), Y=at("scl"), Z=at("scl"))
    ip = n("GeometryNodeInstanceOnPoints", Points=mv.outputs[0], Instance=ci.outputs[0], Pick_Instance=True, Instance_Index=at("i_idx", "INT"), Rotation=a2.outputs[0], Scale=sv.outputs[0])
    g.links.new(ip.outputs[0], go.inputs[0])
    ob.modifiers.new("traffic", "NODES").node_group = g
    return ob


def scan_rocks(assets, dst, mat, ntri=9000, prefix="rock"):
    """Poly Haven rock scans, centred, scaled to 1 m, own material (their UVs are not used). assets = folders in shared/ph."""
    for asset in assets:
        with bpy.data.libraries.load(os.path.join(ROOT, "shared/ph", asset, asset + ".blend")) as (a, b):
            b.objects = a.objects
        for i, o in enumerate([o for o in b.objects if o and o.type == "MESH"]):
            me = o.data
            if len(me.polygons) * 2 > ntri:
                tmp = bpy.data.objects.new("tmp", me); bpy.context.scene.collection.objects.link(tmp)
                d = tmp.modifiers.new("d", "DECIMATE"); d.ratio = ntri / (len(me.polygons) * 2)
                dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); bpy.data.objects.remove(tmp)
                me = me2
            v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
            lo, hi = v.min(0), v.max(0); v = (v - (lo + hi) / 2) / max(hi - lo); v[:, 2] -= v[:, 2].min()
            me.vertices.foreach_set("co", v.ravel()); me.materials.clear(); me.materials.append(mat); me.update()
            q = bpy.data.objects.new(f"{prefix}_{asset}_{i}", me); me.name = q.name
            dst.objects.link(q)
        for o in [o for o in b.objects if o]:
            d = o.data; bpy.data.objects.remove(o)
            if d and hasattr(d, "polygons") and d.users == 0: bpy.data.meshes.remove(d)
    return len(dst.objects)


# ------------------------------------------------------------------ night: one value per country, custom property "night" (0-1) on the empty <cc>_NIGHT
def night_rig(cc, coll):
    import bpy
    o = bpy.data.objects.new(f"{cc}_NIGHT", None); o.empty_display_size = 5; o["night"] = 0.0
    o.id_properties_ui("night").update(min=0.0, max=1.0, soft_min=0.0, soft_max=1.0, description="0 = golden hour, 1 = night inside the fold"); coll.objects.link(o); return o


def night_value(n, cc):
    """0-1 value socket for a shader or node group, driven by <cc>_NIGHT["night"] (plain average driver, no Python, works when linked)"""
    import bpy
    v = n("Value"); v.label = "night"; d = v.outputs[0].driver_add("default_value").driver; d.type = "AVERAGE"; a = d.variables.new(); a.name = "night"; a.type = "SINGLE_PROP"
    a.targets[0].id = bpy.data.objects[f"{cc}_NIGHT"]; a.targets[0].data_path = '["night"]'; return v.outputs[0]


def day_value(n, cc, left=.08):
    """1 by day, `left` at night: multiply every faked daylight glow with it. Gone at night = .5 already: from there on the sun is off and the exposure is that of the night"""
    return n.m("SUBTRACT", 1.0, n.m("MULTIPLY", n.m("MINIMUM", n.m("MULTIPLY", night_value(n, cc), 2.0), 1.0), 1.0 - left))


def night_lamp(name, cc, coll, loc, target, watt, col=(1, .9, .75), angle=60, size=.4):
    """spot lamp that is off by day"""
    import bpy
    from mathutils import Vector
    l = bpy.data.lights.new(name, "SPOT"); l.color = col; l.spot_size = math.radians(angle); l.spot_blend = .6; l.shadow_soft_size = size; l.energy = 0
    o = bpy.data.objects.new(name, l); coll.objects.link(o); o.location = loc; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    d = l.driver_add("energy").driver; d.type = "SCRIPTED"; a = d.variables.new(); a.name = "n"; a.type = "SINGLE_PROP"; a.targets[0].id = bpy.data.objects[f"{cc}_NIGHT"]; a.targets[0].data_path = '["night"]'; d.expression = f"n * {watt}"; return o


def glow_material(name, cc, col, night=20.0, day=0.0, ghost=False):
    """lamp glass, bulb or lantern. ghost = invisible while it is off (for quads laid over linked cars)"""
    m, n = material(name); k = night_value(n, cc)
    c = n.ramp(n.attr("rnd").outputs[2], [(i / len(col), v) for i, v in enumerate(col)], "CONSTANT") if isinstance(col, list) else (*col, 1)
    s = n.m("ADD", n.m("MULTIPLY", k, night), day)
    if ghost: out(n, n("MixShader", i0=n.rng(k, 0.0, .05), i1=n("BsdfTransparent"), i2=n("Emission", Color=c, Strength=s)))
    else: out(n, n("BsdfPrincipled", Base_Color=(.5, .5, .48, 1), Roughness=.3, Emission_Color=c, Emission_Strength=s))
    m.cycles.emission_sampling = "NONE"; return m


def car_lights(name, cc, dst, half=2.15, w=.62, z=.66):
    """headlights, tail lights and the pool of light on the road, as one object to run along with traffic()"""
    a = Acc(["rnd"])
    for x in (-w, w):
        for y, r, s in ((half, .1, .13), (-half, .6, .10)): a.add([(x - s, y, z - s * .7), (x + s, y, z - s * .7), (x + s, y, z + s * .7), (x - s, y, z + s * .7)], [[0, 1, 2, 3]], 0, smooth=False, rnd=r)
    u, v = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(0, 1, 9), indexing="ij"); q = np.arange(63).reshape(7, 9); f = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4)
    a.add(np.stack([u * (.9 + 1.9 * v), half + .6 + v * 10, 0 * u + .05], -1).reshape(-1, 3), f, 1, rnd=((1 - u**2) * np.sin(np.pi * np.clip(v, 0, 1)**.55)).ravel())
    m, n = material(name + "_pool"); s = n.m("MULTIPLY", n.m("MULTIPLY", n.attr("rnd").outputs[2], night_value(n, cc)), .35)
    out(n, n("AddShader", i0=n("BsdfTransparent"), i1=n("Emission", Color=(1, .86, .62, 1), Strength=s))); m.cycles.emission_sampling = "NONE"
    o = a.build(name, [glow_material(name + "_m", cc, [(1, .88, .66), (1, .035, .01)], 38.0, 0.0, True), m], dst); o.visible_shadow = False; return o


def dots(name, cc, coll, pts, r=.08, col=(1, .66, .32), night=60.0, day=0.0):
    """many small bulbs in one mesh"""
    a = Acc(["rnd"]); v, f = sphere(6, 4); g = np.random.default_rng(len(pts))
    for p in pts: a.add(v * r + np.asarray(p, float), f, 0, rnd=g.random())
    return a.build(name, [glow_material(name + "_m", cc, col, night, day)], coll)


def lamp_field(P, h=6.0, power=1.0):
    """light on the ground under lamps at P (n,2 or n,3) hanging h metres up: function (x, y) -> 0..~1"""
    from collections import defaultdict
    P = np.array([p[:2] for p in P], float)
    def f(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); o = np.zeros(x.shape)
        for px, py in P:
            k = (np.abs(x - px) < h * 6) & (np.abs(y - py) < h * 6)
            if k.any(): o[k] += (1 + ((x[k] - px)**2 + (y[k] - py)**2) / h**2)**-1.6
        return o * power
    return f


def night_glow(n, cc, p, col, amount, tint=(1, .70, .38)):
    """adds lamp light to a Principled surface: albedo * tint * amount * night"""
    n.put(p, "Emission Color", n.mix(1.0, col, tint, "MULTIPLY")); n.put(p, "Emission Strength", n.m("MULTIPLY", night_value(n, cc), amount))
