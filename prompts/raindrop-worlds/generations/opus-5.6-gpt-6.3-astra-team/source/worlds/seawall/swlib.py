"""seawall helpers: math, node building, mesh creation. Owner: SEAWALL"""
import math, os, numpy as np
try:
    import bpy; from mathutils import Vector, Matrix, Quaternion
except ImportError: bpy = None   # plain python: only the maths
P = r"{{FOLDER}}"; HERE = os.path.dirname(os.path.abspath(__file__)); DL = os.path.join(P, "downloads", "seawall")
F0, F1, FP0 = 421, 690, 376
# --- the sea: one surface, flat for x<-R, a quarter pipe, then a wall at x=0 up to z=H, and a lip that rolls over backwards
R, H, RL = 180., 1700., 40.
A0 = -math.pi/2*R; SL = H-R; AL = SL+math.pi/2*RL
def sea(s, y, h=0.):
    """flat sea coordinates (s along the bend, y, height) -> world. numpy arrays ok"""
    s, y, h = np.broadcast_arrays(np.asarray(s, float), np.asarray(y, float), np.asarray(h, float))
    a = np.clip((s-A0)/R, 0, math.pi/2); b = np.clip((s-SL)/RL, 0, math.pi/2)
    x = -R+R*np.sin(a)+np.minimum(s-A0, 0)+RL*(1-np.cos(b))+np.maximum(s-AL, 0)
    z = R-R*np.cos(a)+np.clip(s, 0, SL)+RL*np.sin(b)
    t = a-b; return np.stack([x-np.sin(t)*h, y, z+np.cos(t)*h], -1)
def spline(ks, vs, xs):
    """natural cubic spline through keys, any vector dim"""
    ks = np.asarray(ks, float); vs = np.asarray(vs, float); vs = vs[:, None] if vs.ndim == 1 else vs; n = len(ks); h = np.diff(ks)
    A = np.zeros((n, n)); b = np.zeros_like(vs); A[0, 0] = A[-1, -1] = 1
    for i in range(1, n-1):
        A[i, i-1], A[i, i], A[i, i+1] = h[i-1], 2*(h[i-1]+h[i]), h[i]; b[i] = 6*((vs[i+1]-vs[i])/h[i]-(vs[i]-vs[i-1])/h[i-1])
    m = np.linalg.solve(A, b); xs = np.asarray(xs, float); i = np.clip(np.searchsorted(ks, xs)-1, 0, n-2); hh = h[i][:, None]; a = ((ks[i+1]-xs)[:, None])/hh; c = 1-a
    return a*vs[i]+c*vs[i+1]+((a**3-a)*m[i]+(c**3-c)*m[i+1])*hh**2/6
def pchip(ks, vs, xs):
    """monotone cubic, no overshoot"""
    ks = np.asarray(ks, float); vs = np.asarray(vs, float); one = vs.ndim == 1; vs = vs[:, None] if one else vs; h = np.diff(ks)[:, None]; d = np.diff(vs, axis=0)/h; m = np.zeros_like(vs)
    w1 = 2*h[1:]+h[:-1]; w2 = h[1:]+2*h[:-1]; ok = d[:-1]*d[1:] > 0
    with np.errstate(all="ignore"): m[1:-1] = np.where(ok, (w1+w2)/(w1/np.where(ok, d[:-1], 1)+w2/np.where(ok, d[1:], 1)), 0)
    xs = np.asarray(xs, float); i = np.clip(np.searchsorted(ks, xs)-1, 0, len(ks)-2); t = np.clip((xs-ks[i])/h[i, 0], 0, 1)[:, None]; H_ = h[i]
    r = (2*t**3-3*t**2+1)*vs[i]+(t**3-2*t**2+t)*H_*m[i]+(-2*t**3+3*t**2)*vs[i+1]+(t**3-t**2)*H_*m[i+1]; return r[:, 0] if one else r
def nrm(v): v = np.asarray(v, float); return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smooth(a, b, x): t = np.clip((np.asarray(x, float)-a)/(b-a), 0, 1); return t*t*(3-2*t)
def gauss(v, sig, ax=0):
    r = int(3*sig)+1; k = np.exp(-.5*(np.arange(-r, r+1)/sig)**2); k /= k.sum(); p = np.pad(v, [(r, r) if i == ax else (0, 0) for i in range(v.ndim)], mode="edge")
    return np.apply_along_axis(lambda a: np.convolve(a, k, "valid"), ax, p)
# --- scene helpers
def coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name); p = parent or bpy.context.scene.collection
    if c.name not in p.children: p.children.link(c)
    return c
def link(o, c): c.objects.link(o); return o
def mesh(name, v, f, mats=(), smooth_=True, mi=None, uv=None):
    """v Nx3, f: array Mx3/Mx4 or list of arrays"""
    me = bpy.data.meshes.new(name); fs = f if isinstance(f, (list, tuple)) and len(f) and isinstance(f[0], np.ndarray) and f[0].ndim == 2 else [np.asarray(f)]
    fs = [np.asarray(a, np.int32) for a in fs if len(a)]; v = np.asarray(v, np.float32); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel())
    if not fs:
        for m in mats: me.materials.append(m)
        me.update(); return me
    loops = np.concatenate([a.ravel() for a in fs]); tot = np.concatenate([np.full(len(a), a.shape[1], np.int32) for a in fs]); st = np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32)
    me.loops.add(len(loops)); me.loops.foreach_set("vertex_index", loops); me.polygons.add(len(tot)); me.polygons.foreach_set("loop_start", st)
    me.polygons.foreach_set("use_smooth", np.full(len(tot), smooth_))
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set("material_index", np.asarray(mi, np.int32))
    if uv is not None: u = me.uv_layers.new(name="UVMap"); u.uv.foreach_set("vector", np.asarray(uv, np.float32).ravel())
    me.update(calc_edges=True); return me
def obj(name, data, c, loc=None): o = bpy.data.objects.new(name, data); c.objects.link(o); o.location = loc or (0, 0, 0); return o
def attr(me, name, a, dom="POINT"):
    a = np.asarray(a, np.float32); v = a.ndim == 2; t = me.attributes.new(name, "FLOAT_VECTOR" if v else "FLOAT", dom); t.data.foreach_set("vector" if v else "value", a.ravel())
def grid_faces(nu, nv, wrap=False):
    i, j = np.meshgrid(np.arange(nu if wrap else nu-1), np.arange(nv-1), indexing="ij"); a = i*nv+j; b = ((i+1) % nu)*nv+j; return np.stack([a, b, b+1, a+1], -1).reshape(-1, 4)
def key(o, path, frames, vals, index=-1):
    """linear keys on every given frame"""
    ad = o.animation_data or o.animation_data_create(); act = ad.action or bpy.data.actions.new("SW_"+o.name[:40]); ad.action = act; vals = np.asarray(vals, float); vals = vals[:, None] if vals.ndim == 1 else vals
    for k in range(vals.shape[1]):
        fc = act.fcurve_ensure_for_datablock(o, path, index=k if index < 0 else index); fc.keyframe_points.clear(); fc.keyframe_points.add(len(frames))
        fc.keyframe_points.foreach_set("co", np.stack([np.asarray(frames, float), vals[:, k]], -1).ravel()); fc.keyframe_points.foreach_set("interpolation", np.ones(len(frames), np.int32)); fc.update()
# --- node helper: N(tree) then n("Type", in0, in1, name=value)
class N:
    def __init__(s, t): s.t = t; s.x = 0
    def __call__(s, ty, *a, out=0, **k):
        n = s.t.nodes.new(ty); s.x += 1; n.location = (s.x % 40*180, -(s.x//40)*300)
        for p in list(k):
            if hasattr(n, p) and p not in n.inputs: setattr(n, p, k.pop(p))
        ins = [i for i in n.inputs if i.enabled]
        for i, v in enumerate(a):
            if v is not None: s.put(ins[i], v)
        for p, v in k.items(): s.put(n.inputs[p.replace("_", " ")] if p.replace("_", " ") in n.inputs else n.inputs[p], v)
        n_out = [o for o in n.outputs if o.enabled]; s.last = n; return n_out[out] if n_out and out is not None else n
    def put(s, i, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], i)
        else:
            try: i.default_value = v
            except Exception: i.default_value = (*v, 1) if hasattr(v, "__len__") and len(v) == 3 else (v,)*len(i.default_value)
    def m(s, op, a, b=None, c=None, clamp=False): return s("ShaderNodeMath", a, b, c, operation=op, use_clamp=clamp)
    def v(s, op, a, b=None, c=None): return s("ShaderNodeVectorMath", a, b, c, operation=op)
    def sc(s, v, k): return s("ShaderNodeVectorMath", v, k, operation="SCALE")
    def ramp(s, f, *st, interp="LINEAR"):
        n = s("ShaderNodeValToRGB", f, out=None); e = n.color_ramp; e.interpolation = interp
        while len(e.elements) < len(st): e.elements.new(.5)
        for i, (p, c) in enumerate(st): e.elements[i].position = p; e.elements[i].color = (c, c, c, 1) if not hasattr(c, "__len__") else (*c, 1)[:4]
        return n.outputs[0]
    def mr(s, v, a, b, c=0., d=1., it="SMOOTHSTEP"): return s("ShaderNodeMapRange", v, a, b, c, d, interpolation_type=it)
    def mix(s, f, a, b, bt="MIX"):
        n = s.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = bt; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
def mat(name, disp="BUMP"):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); n = N(m.node_tree); m.displacement_method = disp; m.cycles.emission_sampling = "NONE"; return m, n
def mout(n, surf, disp=None):
    o = n("ShaderNodeOutputMaterial", out=None); n.put(o.inputs[0], surf)
    if disp is not None: n.put(o.inputs[2], disp)
def simple(name, col, rough=.6, **k):
    m, n = mat(name); mout(n, n("ShaderNodeBsdfPrincipled", Base_Color=(*col, 1), Roughness=rough, **k)); return m
def gn(name):
    t = bpy.data.node_groups.new(name, "GeometryNodeTree"); t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = N(t); gi = n("NodeGroupInput", out=None); return t, n, gi.outputs[0]
def gnout(n, g): o = n("NodeGroupOutput", out=None); n.t.links.new(g, o.inputs[0])
def nattr(n, name, vec=True): return n("GeometryNodeInputNamedAttribute", data_type="FLOAT_VECTOR" if vec else "FLOAT", Name=name)
def addgn(o, t, name="SW_gn"): m = o.modifiers.new(name, "NODES"); m.node_group = t; return m
def append(path, names=None, kind="objects"):
    with bpy.data.libraries.load(path) as (a, b): setattr(b, kind, [n for n in getattr(a, kind) if names is None or names(n)])
    return [o for o in getattr(b, kind) if o]
def vnoise(p, seed=0):
    """smooth 3D value noise -1..1, numpy"""
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p-i; f = f*f*f*(f*(f*6-15)+10); r = 0.
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[..., 0]+dx)*374761393+(i[..., 1]+dy)*668265263+(i[..., 2]+dz)*2147483647+seed*1274126177; h = (h ^ (h >> 13))*1274126177; h = (h ^ (h >> 16)) & 0xFFFFFF
                r = r+(h/0xFFFFFF*2-1)*(f[..., 0] if dx else 1-f[..., 0])*(f[..., 1] if dy else 1-f[..., 1])*(f[..., 2] if dz else 1-f[..., 2])
    return r
def fbm(p, o=4, seed=0, g=.5): return sum(vnoise(np.asarray(p)*2**k, seed+k)*g**k for k in range(o))
def ico(sub):
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); v = np.array([x.co for x in b.verts]); f = np.array([[l.index for l in q.verts] for q in b.faces]); b.free(); return v, f
