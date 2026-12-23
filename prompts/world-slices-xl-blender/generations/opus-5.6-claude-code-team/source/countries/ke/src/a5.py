"""Agent 5 helpers: compact shader-node builder, npz mesh import, procedural mesh builder, GN pose-library herds."""
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "lib"))
import bpy, numpy as np
import wscommon as ws, wedge as wd
from mathutils import Matrix, Vector
ROOT = ws.ROOT
P = lambda *a: os.path.join(ROOT, *a)


def slice_pos(t):
    """adds the nodes for NT.pos() to a node tree and returns the socket"""
    N, L = t.nodes.new, t.links.new
    def at(nm, ty): q = N("ShaderNodeAttribute"); q.attribute_name = nm; q.attribute_type = ty; return q
    def ma(op, a, b): q = N("ShaderNodeMath"); q.operation = op; [L(v, q.inputs[k]) if hasattr(v, "node") else setattr(q.inputs[k], "default_value", v) for k, v in enumerate((a, b))]; return q.outputs[0]
    def vm(op, a, b): q = N("ShaderNodeVectorMath"); q.operation = op; L(a, q.inputs[0]); L(b, q.inputs[1]); return q.outputs[0]
    sc, ip, pz, rn = at("i_scl", "INSTANCER").outputs["Vector"], at("i_pos", "INSTANCER").outputs["Vector"], at("place_z", "OBJECT").outputs["Fac"], N("ShaderNodeObjectInfo").outputs["Random"]
    sx = N("ShaderNodeSeparateXYZ"); L(sc, sx.inputs[0]); no = ma("LESS_THAN", sx.outputs[0], 1e-6); one, off = N("ShaderNodeCombineXYZ"), N("ShaderNodeCombineXYZ"); [L(no, one.inputs[k]) for k in range(3)]
    L(ma("MULTIPLY", rn, 97.), off.inputs[0]); L(ma("MULTIPLY", rn, 61.), off.inputs[1]); L(pz, off.inputs[2])
    return vm("ADD", vm("MULTIPLY", N("ShaderNodeTexCoord").outputs["Object"], vm("ADD", sc, one.outputs[0])), vm("ADD", ip, off.outputs[0]))
def fix_space(mats=None):
    """rewires Geometry > Position and normals used as masks to slice space in every own material (also those appended from older asset files)"""
    k = 0
    for m in (bpy.data.materials if mats is None else mats):
        if m.library or not m.node_tree: continue
        t = m.node_tree; sp = None; tr = {}
        for g in [q for q in t.nodes if q.type == "NEW_GEOMETRY"]:
            for l in [q for q in t.links if q.from_node == g and q.from_socket.name in ("Position", "Normal", "True Normal")]:
                nm, to = l.from_socket.name, l.to_socket
                if nm == "Position": sp = sp or slice_pos(t); t.links.new(sp, to); k += 1; continue
                if to.name == "Normal" or "Normal" in to.name and to.node.type.startswith("BSDF") or to.node.type == "VECT_TRANSFORM": continue
                if nm not in tr: v = t.nodes.new("ShaderNodeVectorTransform"); v.vector_type, v.convert_from, v.convert_to = "NORMAL", "WORLD", "OBJECT"; t.links.new(g.outputs[nm], v.inputs[0]); tr[nm] = v.outputs[0]
                t.links.new(tr[nm], to); k += 1
    print("FIX SPACE", k, "links rewired", flush=True); return k
def space_props(frame):
    """heights for pos(): an own mesh that stands in the country through collection instances learns the mean height of its copies (scattered copies bring i_pos along)"""
    uses = {m.name for m in bpy.data.materials if not m.library and m.node_tree and any(q.type == "ATTRIBUTE" and q.attribute_name == "place_z" for q in m.node_tree.nodes)}; f0 = bpy.context.scene.frame_current; bpy.context.scene.frame_set(frame); Z_ = {}; hid = [(c, c.hide_viewport) for c in bpy.data.collections]
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        o = i.object.original
        if not i.is_instance or o.type != "MESH" or o.library or not any(q.material and q.material.name in uses for q in o.material_slots): continue
        pa = i.parent.original if i.parent else None
        if pa and pa.type == "MESH" and "i_pos" in pa.data.attributes: Z_.setdefault(o.name, []).append(None)
        else: Z_.setdefault(o.name, []).append(float(i.matrix_world.translation.z))
    n = 0
    for nm, l in Z_.items():
        v = [q for q in l if q is not None]
        if v and len(v) == len(l): bpy.data.objects[nm]["place_z"] = float(np.mean(v)); n += 1
        elif v: print("  place_z: scattered and placed both, left at 0:", nm, len(v), len(l))
    bpy.context.scene.frame_set(f0); print("PLACE Z", n, "meshes,", len(uses), "materials", flush=True)
class NT:
    """n = NT(mat); n.noise(scale=3) ... sockets are passed around; numbers and tuples become defaults."""
    def __init__(s, idb, clear=True):
        idb.use_nodes = True
        s.id, s.t = idb, idb.node_tree
        if clear: s.t.nodes.clear()
        s.cache = {}
    def new(s, ty, **kw):
        n = s.t.nodes.new(ty)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def set(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)):
            v = tuple(v)
            try: sock.default_value = v if len(v) != 3 or len(sock.default_value) == 3 else (*v, 1)
            except TypeError: sock.default_value = v[0]
        else:
            try: sock.default_value = v
            except (TypeError, ValueError): sock.default_value = (v,) * len(sock.default_value)
    def m(s, op, a, b=None, c=None, clamp=False):
        n = s.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.set(n.inputs[i], v) if v is not None else None
        return n.outputs[0]
    def add(s, a, b): return s.m("ADD", a, b)
    def sub(s, a, b): return s.m("SUBTRACT", a, b)
    def mul(s, a, b): return s.m("MULTIPLY", a, b)
    def v(s, op, a, b=None, scale=None):
        n = s.new("ShaderNodeVectorMath", operation=op)
        s.set(n.inputs[0], a)
        if b is not None: s.set(n.inputs[1], b)
        if scale is not None: s.set(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("LENGTH", "DOT_PRODUCT", "DISTANCE") else n.outputs[0]
    def ss(s, x, a, b):   # smoothstep; a > b inverts
        n = s.new("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        s.set(n.inputs[0], x)
        if isinstance(a, (int, float)) and isinstance(b, (int, float)) and a > b:
            n.inputs[1].default_value, n.inputs[2].default_value, n.inputs[3].default_value, n.inputs[4].default_value = b, a, 1, 0
        else: s.set(n.inputs[1], a); s.set(n.inputs[2], b)
        return n.outputs[0]
    def remap(s, x, a, b, c, d, clamp=True):
        n = s.new("ShaderNodeMapRange", clamp=clamp)
        for i, v in enumerate((x, a, b, c, d)): s.set(n.inputs[i], v)
        return n.outputs[0]
    def geo(s): return s.cache.setdefault("geo", s.new("ShaderNodeNewGeometry")).outputs
    def pos(s):
        """place in the space of the SLICE, never of the world: slices drift, fold and turn over. Plain meshes: object space, shifted at random in x and y per object.
        Scattered copies: object space x scale + where the copy stands (i_scl, i_pos of a3lib.scatter). z stays the height above the slice's zero (place_z: see space_props)"""
        if "pos" not in s.cache: s.cache["pos"] = slice_pos(s.t)
        return s.cache["pos"]
    def nrm(s, true=False):
        """normal in slice space for masks (grass, rock, snow); the raw one is only for Normal inputs"""
        k = "nrmT" if true else "nrm"
        if k not in s.cache: t = s.new("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT"); s.set(t.inputs[0], s.geo()["True Normal" if true else "Normal"]); s.cache[k] = t.outputs[0]
        return s.cache[k]
    def obj(s): return s.cache.setdefault("tc", s.new("ShaderNodeTexCoord")).outputs["Object"]
    def uv(s, name=None):
        n = s.new("ShaderNodeUVMap")
        if name: n.uv_map = name
        return n.outputs[0]
    def attr(s, name, inst=False):
        n = s.new("ShaderNodeAttribute", attribute_name=name)
        if inst: n.attribute_type = "INSTANCER"
        return n.outputs["Fac"]
    def attrc(s, name, inst=False):
        n = s.new("ShaderNodeAttribute", attribute_name=name)
        if inst: n.attribute_type = "INSTANCER"
        return n.outputs["Color"]
    def rnd(s): return s.cache.setdefault("oi", s.new("ShaderNodeObjectInfo")).outputs["Random"]
    def sep(s, v):
        n = s.new("ShaderNodeSeparateXYZ"); s.set(n.inputs[0], v); return n.outputs[0], n.outputs[1], n.outputs[2]
    def comb(s, x=0, y=0, z=0):
        n = s.new("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)): s.set(n.inputs[i], v)
        return n.outputs[0]
    def scale(s, v, k): return s.v("MULTIPLY", v, k if isinstance(k, tuple) else (k, k, k))
    def noise(s, vec=None, scale=1.0, detail=5.0, rough=.55, dist=0.0, dim="3D", color=False, lac=2.0, w=None, ty=None):
        n = s.new("ShaderNodeTexNoise", noise_dimensions=dim)
        if ty: n.noise_type = ty
        if vec is not None: s.set(n.inputs["Vector"], vec)
        for k, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", dist), ("Lacunarity", lac)): s.set(n.inputs[k], v)
        if w is not None: s.set(n.inputs["W"], w)
        return n.outputs["Color" if color else 0]
    def vor(s, vec, scale=1.0, feature="F1", rand=1.0, out="Distance", metric=None, detail=0.0):
        n = s.new("ShaderNodeTexVoronoi", feature=feature)
        if metric: n.distance = metric
        s.set(n.inputs["Vector"], vec); s.set(n.inputs["Scale"], scale); s.set(n.inputs["Randomness"], rand); s.set(n.inputs["Detail"], detail)
        return n.outputs[out]
    def wave(s, vec, scale=1.0, dist=0.0, detail=2.0, ty="BANDS", dir="X"):
        n = s.new("ShaderNodeTexWave", wave_type=ty)
        if ty == "BANDS": n.bands_direction = dir
        s.set(n.inputs["Vector"], vec); s.set(n.inputs["Scale"], scale); s.set(n.inputs["Distortion"], dist); s.set(n.inputs["Detail"], detail)
        return n.outputs[1]
    def ramp(s, x, stops, interp="LINEAR"):
        n = s.new("ShaderNodeValToRGB"); r = n.color_ramp; r.interpolation = interp
        while len(r.elements) > 1: r.elements.remove(r.elements[-1])
        for i, (p, c) in enumerate(stops):
            e = r.elements[0] if i == 0 else r.elements.new(p)
            e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        s.set(n.inputs[0], x); return n.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type=mode); n.clamp_factor = True
        s.set(n.inputs[0], f); s.set(n.inputs[6], a); s.set(n.inputs[7], b); return n.outputs[2]
    def mixf(s, f, a, b):
        n = s.new("ShaderNodeMix", data_type="FLOAT"); s.set(n.inputs[0], f); s.set(n.inputs[2], a); s.set(n.inputs[3], b); return n.outputs[0]
    def hsv(s, c, h=.5, sat=1.0, val=1.0):
        n = s.new("ShaderNodeHueSaturation")
        for k, v in (("Hue", h), ("Saturation", sat), ("Value", val), ("Color", c)): s.set(n.inputs[k], v)
        return n.outputs[0]
    def bw(s, c): n = s.new("ShaderNodeRGBToBW"); s.set(n.inputs[0], c); return n.outputs[0]
    def img(s, path, vec=None, data=False, box=None, interp="Linear", ext="REPEAT"):
        im = bpy.data.images.load(path if os.path.isabs(path) else P(path), check_existing=True)
        if data: im.colorspace_settings.name = "Non-Color"
        n = s.new("ShaderNodeTexImage", image=im, interpolation=interp, extension=ext)
        if box: n.projection, n.projection_blend = "BOX", box
        if vec is not None: s.set(n.inputs[0], vec)
        return n.outputs[0], n.outputs[1]
    def bump(s, h, dist=.02, strength=1.0, normal=None):
        n = s.new("ShaderNodeBump"); s.set(n.inputs["Height"], h); s.set(n.inputs["Distance"], dist); s.set(n.inputs["Strength"], strength)
        if normal is not None: s.set(n.inputs["Normal"], normal)
        return n.outputs[0]
    def nmap(s, c, strength=1.0, uv=None):
        n = s.new("ShaderNodeNormalMap")
        if uv: n.uv_map = uv
        s.set(n.inputs["Color"], c); s.set(n.inputs["Strength"], strength); return n.outputs[0]
    def bsdf(s, color=(.5, .5, .5), rough=.6, metal=0.0, normal=None, spec=None, alpha=None, trans=None, ior=None, emit=None, estr=None, coat=None, sheen=None, sss=None, sssr=None):
        n = s.new("ShaderNodeBsdfPrincipled"); I = n.inputs
        for k, v in (("Base Color", color), ("Roughness", rough), ("Metallic", metal), ("Normal", normal), ("Specular IOR Level", spec), ("Alpha", alpha),
                     ("Transmission Weight", trans), ("IOR", ior), ("Emission Color", emit), ("Emission Strength", estr), ("Coat Weight", coat), ("Sheen Weight", sheen), ("Subsurface Weight", sss), ("Subsurface Scale", sssr)):
            if v is not None: s.set(I[k], v)
        return n.outputs[0]
    def shader(s, ty, **kw):
        n = s.new("ShaderNode" + ty)
        for k, v in kw.items(): s.set(n.inputs[k.replace("_", " ")], v)
        return n.outputs[0]
    def mixs(s, f, a, b):
        n = s.new("ShaderNodeMixShader"); s.set(n.inputs[0], f); s.set(n.inputs[1], a); s.set(n.inputs[2], b); return n.outputs[0]
    def adds(s, a, b):
        n = s.new("ShaderNodeAddShader"); s.set(n.inputs[0], a); s.set(n.inputs[1], b); return n.outputs[0]
    def out(s, surf, vol=None, disp=None):
        n = s.new("ShaderNodeOutputMaterial"); s.set(n.inputs[0], surf)
        if vol is not None: s.set(n.inputs[1], vol)
        if disp is not None: s.set(n.inputs[2], disp)
        return s.id


def mat(name):
    m = bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    return NT(bpy.data.materials.new(name))


def simple(name, color, rough=.6, metal=0.0, var=.12, scale=3.0, bump=0.0, **kw):
    """painted / plain surface with grime variation so nothing is one flat colour"""
    n = mat(name); a = n.noise(n.obj(), scale, 6, .6); b = n.noise(n.obj(), scale * 9, 4, .6)
    f = n.add(n.mul(n.sub(a, .5), 2 * var), n.mul(n.sub(b, .5), var)); c = n.hsv(color, .5, 1, n.add(1, f))
    nm = n.bump(b, bump) if bump else None
    return n.out(n.bsdf(c, n.m("ADD", rough, n.mul(n.sub(a, .5), .25), clamp=True), metal, nm, **kw))


def mesh(name, v, f, coll=None, mats=(), uv=None, attrs=None, mi=None, smooth=True, loose=False):
    """v (n,3); f (m,3) or (m,4) array or list of mixed polygons; uv per vertex; attrs name -> per-vertex float"""
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32)
    if isinstance(f, np.ndarray):
        k = f.shape[1]; idx = f.astype(np.int32).ravel(); st = np.arange(0, len(idx), k, dtype=np.int32)
    else:
        ln = np.array([len(p) for p in f]); idx = np.concatenate([np.asarray(p, np.int32) for p in f]); st = np.r_[0, np.cumsum(ln)[:-1]].astype(np.int32)
    me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel())
    me.loops.add(len(idx)); me.loops.foreach_set("vertex_index", idx)
    me.polygons.add(len(st)); me.polygons.foreach_set("loop_start", st)
    me.polygons.foreach_set("use_smooth", np.full(len(st), smooth) if np.isscalar(smooth) else np.asarray(smooth, bool))
    if mi is not None: me.polygons.foreach_set("material_index", np.asarray(mi, np.int32))
    if uv is not None: me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32)[idx].ravel())
    for n, a in (attrs or {}).items():
        a = np.asarray(a, np.float32)
        if a.ndim == 1: me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", a)
        else: me.attributes.new(n, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", a.ravel())
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True); me.validate()
    if coll is None: return me
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    return ob


def coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if parent is not None and name not in parent.children: parent.children.link(c)
    return c


def inst(name, collection, parent, loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    e = bpy.data.objects.new(name, None); e.instance_type = "COLLECTION"; e.instance_collection = collection
    e.location, e.rotation_euler = loc, rot; e.scale = (sc,) * 3 if np.isscalar(sc) else sc; e.empty_display_size = .1
    parent.objects.link(e); return e


def libcoll(path, name):
    """link a collection from a library .blend (relative path is set on save)"""
    for c in bpy.data.collections:
        if c.name == name and c.library: return c
    with bpy.data.libraries.load(P(path), link=True) as (a, b): b.collections = [name]
    return b.collections[0]


def append(path, collections=(), objects=()):
    with bpy.data.libraries.load(P(path), link=False) as (a, b):
        cn = [c for c in a.collections if c in collections or collections == "ALL"]; on = [o for o in a.objects if o in objects]; b.collections = list(cn); b.objects = list(on)
    return {n: c for n, c in zip(cn, b.collections) if c}, {n: o for n, o in zip(on, b.objects) if o}          # keyed by the name in the file, also when the name was taken


class MB:
    """mesh builder: accumulate boxes, tubes, lofts with material index, UV in metres"""
    def __init__(s): s.v, s.f, s.uv, s.mi, s.sm, s.n = [], [], [], [], [], 0
    def raw(s, v, f, mi=0, uv=None, smooth=False):
        v = np.asarray(v, float).reshape(-1, 3); s.v.append(v)
        s.uv.append(np.asarray(uv, float).reshape(-1, 2) if uv is not None else v[:, :2] * 1.0)
        for p in f: s.f.append(tuple(int(i) + s.n for i in p)); s.mi.append(mi); s.sm.append(smooth)
        s.n += len(v)
    def box(s, c, d, mi=0, rz=0.0, M=None):
        x, y, z = (np.asarray(d, float) / 2); 
        faces = [((-1,-1,-1),(-1,1,-1),(1,1,-1),(1,-1,-1)), ((-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)), ((-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)),
                 ((1,1,-1),(-1,1,-1),(-1,1,1),(1,1,1)), ((-1,1,-1),(-1,-1,-1),(-1,-1,1),(-1,1,1)), ((1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1))]
        V = np.array([q for f in faces for q in f], float) * [x, y, z]; ax = [(0, 1), (0, 1), (0, 2), (0, 2), (1, 2), (1, 2)]
        uv = np.concatenate([V[i*4:i*4+4][:, ax[i]] for i in range(6)])
        if M is not None: V = V @ np.array(M)[:3, :3].T + np.array(M)[:3, 3]
        if rz: k, q = math.cos(rz), math.sin(rz); V = V @ np.array([[k, q, 0], [-q, k, 0], [0, 0, 1]])
        s.raw(V + np.asarray(c, float), [tuple(range(i*4, i*4+4)) for i in range(6)], mi, uv)
    def beam(s, a, b, w, h=None, mi=0, up=(0, 0, 1)):
        """rectangular bar from a to b"""
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: return
        z = d / L; u = np.asarray(up, float); x = np.cross(u, z)
        if np.linalg.norm(x) < 1e-3: x = np.cross((0, 1, 0), z)
        x /= np.linalg.norm(x); y = np.cross(z, x); h = h or w
        V = np.array([p + x*sx*w/2 + y*sy*h/2 for p in (a, b) for sx, sy in ((-1,-1),(1,-1),(1,1),(-1,1))])
        F = [(0,3,2,1),(4,5,6,7)] + [(i, (i+1) % 4, (i+1) % 4 + 4, i+4) for i in range(4)]
        VV = np.concatenate([V[list(f)] for f in F]); uv = []
        for i, f in enumerate(F): uv += [(0,0),(w,0),(w,h),(0,h)] if i < 2 else [(0,0),(w,0),(w,L),(0,L)]
        s.raw(VV, [tuple(range(i*4, i*4+4)) for i in range(6)], mi, uv)
    def tube(s, X, r, sides=8, mi=0, cap=True, smooth=True):
        X = np.asarray(X, float); r = np.broadcast_to(np.asarray(r, float), len(X)); T = np.gradient(X, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        u = np.cross(T[0], (0, 0, 1)); u = np.cross(T[0], (0, 1, 0)) if np.linalg.norm(u) < 1e-3 else u; u /= np.linalg.norm(u); U = [u]
        for k in range(1, len(X)): u = U[-1] - T[k] * (U[-1] @ T[k]); U.append(u / np.linalg.norm(u))
        U = np.array(U); W = np.cross(T, U); a = np.linspace(0, 2*np.pi, sides, endpoint=False)
        V = X[:, None] + (np.cos(a)[None, :, None]*U[:, None] + np.sin(a)[None, :, None]*W[:, None]) * r[:, None, None]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
        uv = np.stack([np.repeat((a * max(r[0], .01))[None], len(X), 0), np.repeat(L[:, None], sides, 1)], -1)
        F = [(i*sides+j, i*sides+(j+1) % sides, (i+1)*sides+(j+1) % sides, (i+1)*sides+j) for i in range(len(X)-1) for j in range(sides)]
        if cap: F += [tuple(range(sides))[::-1], tuple(range((len(X)-1)*sides, len(X)*sides))]
        s.raw(V, F, mi, uv, smooth)
    def grid(s, V, mi=0, uv=None, flip=False, smooth=True, close=False):
        """V (a,b,3) surface patch"""
        V = np.asarray(V, float); a, b = V.shape[:2]; F = []
        for i in range(a-1):
            for j in range(b if close else b-1):
                q = (i*b+j, i*b+(j+1) % b, (i+1)*b+(j+1) % b, (i+1)*b+j); F.append(q[::-1] if flip else q)
        s.raw(V, F, mi, uv, smooth)
    def poly(s, pts, mi=0, uv=None): s.raw(pts, [tuple(range(len(pts)))], mi, uv)
    def lathe(s, prof, seg=24, mi=0, c=(0, 0, 0), smooth=True):
        a = np.linspace(0, 2*np.pi, seg + 1); p = np.asarray(prof, float)
        V = np.stack([p[:, None, 0]*np.cos(a)[None], p[:, None, 0]*np.sin(a)[None], np.repeat(p[:, 1:2], seg+1, 1)], -1) + np.asarray(c)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        s.grid(V, mi, np.stack([np.repeat((a * p[:, 0].max())[None], len(p), 0), np.repeat(L[:, None], seg+1, 1)], -1), smooth=smooth)
    def ob(s, name, coll, mats): 
        return mesh(name, np.concatenate(s.v), s.f, coll, mats, np.concatenate(s.uv), None, s.mi, s.sm)


def decimate(ob, ratio):
    m = ob.modifiers.new("d", "DECIMATE"); m.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); old = ob.data; ob.data = me; me.name = old.name
    return ob


def tris(me): return sum(len(p.vertices) - 2 for p in me.polygons)


def leafmat(name, cols, trans=.45, rough=.5, back=None):
    """real leaf geometry: per-leaf tint attribute, per-tree random, translucent"""
    n = mat(name); t = n.attr("tint"); r = n.rnd()
    c = n.ramp(n.m("ADD", n.mul(t, .8), n.mul(r, .2)), [(i / (len(cols) - 1), q) for i, q in enumerate(cols)])
    c = n.hsv(c, n.remap(r, 0, 1, .485, .515), n.remap(r, 0, 1, .85, 1.1), n.remap(n.m("FRACT", n.mul(r, 7.31)), 0, 1, .8, 1.15))
    p = n.bsdf(c, rough, spec=.35)
    tr = n.shader("BsdfTranslucent", Color=n.mix(.5, c, n.mix(1, c, (1.6, 1.5, .55), "MULTIPLY")))
    return n.out(n.mixs(trans, p, tr))


# ---------------------------------------------------------------- imports and pose libraries
def shrink(im, px=1024):
    if im.size[0] > px or im.size[1] > px:
        k = px / max(im.size); im.scale(max(1, int(im.size[0]*k)), max(1, int(im.size[1]*k)))
        im.pack()

def load_model(path):
    """import a GLB / FBX without running anything in it; returns the new objects"""
    old = set(bpy.data.objects); a0 = set(bpy.data.actions); sc = bpy.context.scene
    path = path if os.path.isabs(path) else P(path)
    if path.lower().endswith(".fbx"): bpy.ops.import_scene.fbx(filepath=path, use_anim=True)
    else: bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in old]
    return new, [a for a in bpy.data.actions if a not in a0]

def world_mesh(objs, name, M=None, keep=None):
    """join evaluated meshes of objs into one mesh datablock in world space (materials, UVs and colours kept)"""
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); tmp = []
    for o in objs:
        if o.type != "MESH" or (keep and not keep(o)): continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if not len(me.polygons): continue
        me.transform(o.evaluated_get(dg).matrix_world)
        if o.evaluated_get(dg).matrix_world.determinant() < 0: me.flip_normals()
        for i, u in enumerate(me.uv_layers): 
            if i == 0: u.name = "UVMap"
        t = bpy.data.objects.new("tmp", me); bpy.context.scene.collection.objects.link(t); tmp.append(t)
    if len(tmp) > 1:
        with bpy.context.temp_override(active_object=tmp[0], object=tmp[0], selected_objects=tmp, selected_editable_objects=tmp): bpy.ops.object.join()
    me = tmp[0].data; bpy.data.objects.remove(tmp[0]); me.name = name
    if M is not None: me.transform(M)
    return me

def bounds(me):
    v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); return v.min(0), v.max(0)

def purge(objs):
    for o in objs:
        try: bpy.data.objects.remove(o, do_unlink=True)
        except ReferenceError: pass


# ---------------------------------------------------------------- herds: trajectories computed in numpy, played back by geometry nodes
STEP = 3; NS = 1800 // STEP + 1            # one sample every 3 frames, the last one is frame 1801 = frame 1

def frames(): return 1 + STEP * np.arange(NS)

class GN:
    def __init__(s, name):
        s.t = bpy.data.node_groups.new(name, "GeometryNodeTree")
        s.t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); s.t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
        s.i, s.o = s.t.nodes.new("NodeGroupInput"), s.t.nodes.new("NodeGroupOutput")
    def sock(s, name, ty): s.t.interface.new_socket(name, in_out="INPUT", socket_type=ty); return s.i.outputs[name]
    def n(s, ty, props=None, **inp):
        n = s.t.nodes.new(ty)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in inp.items():
            k = k.replace("_", " "); so = next((q for q in n.inputs if q.name == k and q.enabled), None)
            if so is None: raise KeyError(f"{ty} has no input {k}: {[q.name for q in n.inputs if q.enabled]}")
            s.t.links.new(v, so) if isinstance(v, bpy.types.NodeSocket) else setattr(so, "default_value", v)
        return n
    def out(s, n, name=None): return next(q for q in n.outputs if q.enabled and (name is None or q.name == name))
    def m(s, op, a, b=0.0, c=0.0):
        n = s.t.nodes.new("ShaderNodeMath"); n.operation = op
        for so, v in zip(n.inputs, (a, b, c)): s.t.links.new(v, so) if isinstance(v, bpy.types.NodeSocket) else setattr(so, "default_value", v)
        return n.outputs[0]
    def attr(s, name, ty="FLOAT"): return s.out(s.n("GeometryNodeInputNamedAttribute", {"data_type": ty}, Name=name), "Attribute")

def gnset(md, **kw):
    """set geometry-node modifier inputs by name (Blender 5.2 API)"""
    for it in md.node_group.interface.items_tree:
        if getattr(it, "in_out", "") == "INPUT" and it.name in kw: getattr(md.properties.inputs, it.identifier).value = kw[it.name]

def herd_group():
    g = bpy.data.node_groups.get("A5_HERD")
    if g: return g
    G = GN("A5_HERD"); src = G.sock("Source", "NodeSocketCollection"); cnt = G.sock("Count", "NodeSocketInt"); geo = G.i.outputs["Geometry"]
    fr = G.out(G.n("GeometryNodeInputSceneTime"), "Frame")
    t = G.m("DIVIDE", G.m("FLOORED_MODULO", G.m("SUBTRACT", fr, 1.0), 1800.0), float(STEP)); k0 = G.m("FLOOR", t); fac = G.m("SUBTRACT", t, k0); k1 = G.m("MINIMUM", G.m("ADD", k0, 1.0), NS - 1.0)
    pts = G.out(G.n("GeometryNodePoints", Count=cnt)); idx = G.out(G.n("GeometryNodeInputIndex"))
    def samp(name, ty, k):
        i = G.m("ADD", G.m("MULTIPLY", idx, float(NS)), k)
        return G.out(G.n("GeometryNodeSampleIndex", {"data_type": ty, "domain": "POINT"}, Geometry=geo, Value=G.attr(name, ty), Index=i))
    def lerp(name, ty):
        n = G.n("ShaderNodeMix", {"data_type": "VECTOR" if ty == "FLOAT_VECTOR" else "FLOAT"}); a, b = samp(name, ty, k0), samp(name, ty, k1)
        ins = [q for q in n.inputs if q.enabled]; G.t.links.new(fac, ins[0]); G.t.links.new(a, ins[1]); G.t.links.new(b, ins[2]); return G.out(n)
    pos, rot = lerp("pos", "FLOAT_VECTOR"), lerp("rot", "FLOAT_VECTOR"); ph = lerp("phase", "FLOAT")
    g0, gn, sc = samp("g0", "FLOAT", k0), samp("gn", "FLOAT", k0), samp("scl", "FLOAT", k0)
    pose = G.m("ADD", g0, G.m("FLOORED_MODULO", G.m("ROUND", ph), gn))
    pts = G.out(G.n("GeometryNodeSetPosition", Geometry=pts, Position=pos))
    ci = G.n("GeometryNodeCollectionInfo", {"transform_space": "ORIGINAL"}, Collection=src, Separate_Children=True, Reset_Children=True)
    er = G.out(G.n("FunctionNodeEulerToRotation", Euler=rot))
    ins = G.n("GeometryNodeInstanceOnPoints", Points=pts, Instance=G.out(ci), Pick_Instance=True, Instance_Index=pose, Rotation=er)
    cx = G.n("ShaderNodeCombineXYZ", X=sc, Y=sc, Z=sc); G.t.links.new(G.out(cx), ins.inputs["Scale"])
    G.t.links.new(G.out(ins), G.o.inputs[0])
    return G.t

def herd(name, source, coll_, pos, yaw, phase, g0, gn, scale=1.0, pitch=None, roll=None):
    """pos (N,NS,3), yaw (N,NS) unwrapped radians (0 = facing +Y, clockwise negative), phase (N,NS) in frames of the pose cycle,
    g0/gn first pose index and pose count: scalars, (N,) or (N,NS). source = collection of pose objects, index = alphabetical order."""
    pos = np.asarray(pos, np.float32); N = pos.shape[0]; b = lambda a: np.broadcast_to(np.asarray(a, np.float32)[:, None] if np.ndim(a) == 1 else np.asarray(a, np.float32), (N, NS)).ravel()
    rot = np.stack([b(0 if pitch is None else pitch), b(0 if roll is None else roll), b(yaw)], 1)
    me = bpy.data.meshes.new(name); me.vertices.add(N*NS)
    for n, ty, f, v in (("pos", "FLOAT_VECTOR", "vector", pos.reshape(-1, 3)), ("rot", "FLOAT_VECTOR", "vector", rot), ("phase", "FLOAT", "value", b(phase)), ("g0", "FLOAT", "value", b(g0)), ("gn", "FLOAT", "value", b(gn)), ("scl", "FLOAT", "value", b(scale))):
        me.attributes.new(n, ty, "POINT").data.foreach_set(f, np.ascontiguousarray(v, np.float32).ravel())
    ob = bpy.data.objects.new(name, me); coll_.objects.link(ob)
    md = ob.modifiers.new("herd", "NODES"); md.node_group = herd_group()
    gnset(md, Source=source, Count=N)
    return ob

def heading(pos):
    """unwrapped yaw from a trajectory (N,NS,3); model faces +Y"""
    d = np.gradient(pos, axis=1); return np.unwrap(np.arctan2(-d[..., 0], d[..., 1]), axis=1)
