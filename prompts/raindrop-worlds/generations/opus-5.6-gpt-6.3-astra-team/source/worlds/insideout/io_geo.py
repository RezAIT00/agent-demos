"""small tools: mesh builder, node shorthand, keyframes, sphere coordinates"""
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion
pi = math.pi
R = 125.0                                                        # ground radius of the ball
def sph(phi, s, h=0.):
    """phi = longitude (rad), s = metres north of the canal, h = height above the ground. -> pos, up, east, north"""
    l = s/R; cl, sl, cp, sp = math.cos(l), math.sin(l), math.cos(phi), math.sin(phi)
    n = np.array((cl*cp, cl*sp, sl)); return (R-h)*n, -n, np.array((-sp, cp, 0.)), np.array((-sl*cp, -sl*sp, cl))
def unit(v): v = np.asarray(v, float); return v/np.linalg.norm(v)
def smooth(x): x = min(1., max(0., x)); return x*x*(3-2*x)
def sm5(x): x = min(1., max(0., x)); return x**3*(x*(x*6-15)+10)

class MB:
    NORM = {8}                                                   # materials whose box faces get 0..1 uvs (windows)
    """mesh builder: quads / tris / polys with material index and uv in metres"""
    def __init__(s): s.v = []; s.f = []; s.m = []; s.uv = []; s.sm = []; s.n = 0; s.late = []      # late = parts added after everything else, so the island colours of the rest never change
    def add(s, V, F, mat=0, uv=None, smooth=False):
        V = np.asarray(V, float).reshape(-1, 3); b = s.n; s.v.append(V); s.n += len(V)
        for i, f in enumerate(F):
            s.f.append([b+j for j in f]); s.m.append(mat if np.isscalar(mat) else mat[i]); s.sm.append(smooth)
            s.uv.append([uv[j] for j in f] if uv is not None else [(0, 0)]*len(f))
    def grid(s, P, mat=0, uv=None, smooth=True, closed_u=False, flip=False):
        """P[i][j] -> 3d"""
        P = np.asarray(P, float); a, b = P.shape[:2]; F = []; ids = np.arange(a*b).reshape(a, b)
        for i in range(a if closed_u else a-1):
            for j in range(b-1):
                q = (ids[i, j], ids[(i+1) % a, j], ids[(i+1) % a, j+1], ids[i, j+1]); F.append(q[::-1] if flip else q)
        s.add(P.reshape(-1, 3), F, mat, None if uv is None else [tuple(x) for x in np.asarray(uv).reshape(-1, 2)], smooth)
    def box(s, c, d, mat=0, M=None, top=1., uvs=1.):
        """centre c, size d, optional 3x3 M, top = taper of the upper end"""
        x, y, z = np.asarray(d, float)/2; V = np.array([(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x*top, -y*top, z), (x*top, -y*top, z), (x*top, y*top, z), (-x*top, y*top, z)])
        F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; dims = [(2*x, 2*y), (2*x, 2*y), (2*x, 2*z), (2*y, 2*z), (2*x, 2*z), (2*y, 2*z)]
        for f, (a, b) in zip(F, dims):
            Q = V[list(f)]
            if M is not None: Q = Q @ np.asarray(M).T
            s.add(Q+np.asarray(c, float), [(0, 1, 2, 3)], mat, [(0, 0), (1, 0), (1, 1), (0, 1)] if mat in s.NORM else [(0, 0), (a*uvs, 0), (a*uvs, b*uvs), (0, b*uvs)])
    def lathe(s, prof, n=16, mat=0, c=(0, 0, 0), M=None, smooth=True, close=False, a0=0., a1=2*pi):
        """prof = [(r, z)...] bottom to top"""
        full = abs(a1-a0-2*pi) < 1e-6; an = np.linspace(a0, a1, n, endpoint=not full); P = np.array([[(r*math.cos(t), r*math.sin(t), z) for r, z in prof] for t in an])
        if M is not None: P = P @ np.asarray(M).T
        L = np.concatenate([[0], np.cumsum([math.hypot(a[0]-b[0], a[1]-b[1]) for a, b in zip(prof, prof[1:])])]); rr = max(p[0] for p in prof)
        P = P+np.asarray(c, float); uv = np.array([[(t*rr, l) for l in L] for t in an]); a, b = P.shape[:2]; F = []; ids = np.arange(a*b).reshape(a, b); UV = []
        if full:   # duplicate the seam column for clean uvs
            P = np.concatenate([P, P[:1]]); uv = np.concatenate([uv, uv[:1]+[2*pi*rr, 0]]); a += 1; ids = np.arange(a*b).reshape(a, b)
        F = [(ids[i, j], ids[i+1, j], ids[i+1, j+1], ids[i, j+1]) for i in range(a-1) for j in range(b-1)]
        s.add(P.reshape(-1, 3), F, mat, [tuple(x) for x in uv.reshape(-1, 2)], smooth)
    def tube(s, path, r, n=6, mat=0, smooth=True):
        path = [np.asarray(p, float) for p in path]; P = []; ref = None; m = len(path); r = np.broadcast_to(r, (m,))
        for i, p in enumerate(path):
            t = unit(path[min(i+1, m-1)]-path[max(i-1, 0)])
            if ref is None: ref = np.array((0, 0, 1.)) if abs(t[2]) < .9 else np.array((1., 0, 0))
            u = unit(np.cross(t, ref)); w = np.cross(u, t); ref = w; P.append([p+r[i]*(math.cos(a)*u+math.sin(a)*w) for a in np.linspace(0, 2*pi, n+1)])
        s.grid(np.array(P), mat, None, smooth, flip=True)
    def mesh(s, name, mats):
        [fn() for fn in s.late]; s.late = []
        me = bpy.data.meshes.new(name); V = np.concatenate(s.v) if s.v else np.zeros((0, 3)); me.from_pydata(V.tolist(), [], s.f)
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", np.array(s.m, np.int32)); me.polygons.foreach_set("use_smooth", np.array(s.sm, bool))
        uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", np.array([c for f in s.uv for c in f], np.float32).ravel()); me.update(); return me
def obj(name, data, col, parent=None, loc=None, M=None):
    o = bpy.data.objects.new(name, data); col.objects.link(o)
    if parent is not None: o.parent = parent
    if M is not None: o.matrix_basis = M
    elif loc is not None: o.location = loc
    return o
def mat4(pos, x, y, z, s=1.):
    m = Matrix.Identity(4)
    for i in range(3): m[i][0], m[i][1], m[i][2], m[i][3] = x[i]*s, y[i]*s, z[i]*s, pos[i]
    return m

# ---------------------------------------------------------------- node shorthand (shader and geometry)
class NT:
    def __init__(s, nt): s.nt = nt
    def N(s, t, i=None, **k):
        n = s.nt.nodes.new(t)
        for a, v in k.items(): setattr(n, a, v)
        for a, v in (i or {}).items(): s.put(n.inputs[a], v)
        return n
    def put(s, sock, v):
        if hasattr(v, "node"): s.nt.links.new(v, sock)
        elif v is not None: sock.default_value = v
    def m(s, op, *a, clamp=False):
        n = s.N("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate(a): s.put(n.inputs[i], v)
        return n.outputs[0]
    def v(s, op, *a, scale=None):
        n = s.N("ShaderNodeVectorMath", operation=op)
        for i, x in enumerate(a): s.put(n.inputs[i], x)
        if scale is not None: s.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else n.outputs[0]
    def mix(s, f, a, b, blend="MIX"):
        n = s.N("ShaderNodeMix", data_type="RGBA", blend_type=blend); s.put(n.inputs[0], f); s.put(n.inputs[6], col4(a)); s.put(n.inputs[7], col4(b)); return n.outputs[2]
    def ramp(s, x, a, b, c=0., d=1., kind="SMOOTHSTEP"):
        n = s.N("ShaderNodeMapRange", interpolation_type=kind)
        for i, q in enumerate((x, a, b, c, d)): s.put(n.inputs[i], q)
        return n.outputs[0]
    def noise(s, vec, scale, detail=3., rough=.55, dim="3D", w=None, color=False):
        n = s.N("ShaderNodeTexNoise", noise_dimensions=dim); s.put(n.inputs["Vector"], vec); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
        if w is not None: s.put(n.inputs["W"], w)
        return n.outputs[1 if color else 0]
    def xyz(s, v): n = s.N("ShaderNodeSeparateXYZ", {0: v}); return n.outputs[0], n.outputs[1], n.outputs[2]
    def vec(s, x, y, z=0.): return s.N("ShaderNodeCombineXYZ", {0: x, 1: y, 2: z}).outputs[0]
    def key(s, name, keys, interp="LINEAR"):
        n = s.nt.nodes.new("ShaderNodeValue"); n.name = n.label = name; keyval(s.nt, 'nodes["%s"].outputs[0].default_value' % name, keys, interp); return n.outputs[0]
def col4(c): return c if hasattr(c, "node") or not hasattr(c, "__len__") or len(c) == 4 else (*c, 1)
_mats = {}
def material(name, fn=None, **kw):
    """fn(g, out_socket, bsdf)"""
    m = bpy.data.materials.new("IO_"+name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = NT(nt); o = g.N("ShaderNodeOutputMaterial"); b = g.N("ShaderNodeBsdfPrincipled"); nt.links.new(b.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"
    for k, v in kw.items(): g.put(b.inputs[k.replace("_", " ")], col4(v))
    if fn: fn(g, o.inputs[0], b)
    return m

# ---------------------------------------------------------------- keyframes
def bag(idb):
    from bpy_extras import anim_utils
    ad = idb.animation_data or idb.animation_data_create()
    if ad.action is None: a = bpy.data.actions.new("IO_act_"+idb.name); ad.action = a; ad.action_slot = a.slots.new(idb.id_type, idb.name[:40])
    return anim_utils.action_ensure_channelbag_for_slot(ad.action, ad.action_slot)
INTERP = {"CONSTANT": 0, "LINEAR": 1, "BEZIER": 2}
def curve(idb, path, idx, fr, v, interp="LINEAR", extrap=None):
    fc = bag(idb).fcurves.new(path, index=idx); n = len(fr); fc.keyframe_points.add(n); co = np.empty(2*n, np.float32); co[0::2] = fr; co[1::2] = v
    fc.keyframe_points.foreach_set("co", co); fc.keyframe_points.foreach_set("interpolation", np.full(n, INTERP[interp], np.int32))
    if extrap: fc.extrapolation = extrap
    fc.update(); return fc
def keyval(idb, path, keys, interp="LINEAR"): curve(idb, path, 0, [k[0] for k in keys], [k[1] for k in keys], interp)

def gn(name):
    g = bpy.data.node_groups.new("IO_"+name, "GeometryNodeTree"); g.is_modifier = True
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    t = NT(g); return g, t, t.N("NodeGroupInput").outputs[0], t.N("NodeGroupOutput").inputs[0]
def attr(t, name, typ="FLOAT"): return t.N("GeometryNodeInputNamedAttribute", {"Name": name}, data_type=typ).outputs[0]

# ---------------------------------------------------------------- C2 spline through keys
def spline(T, Y, X):
    T = np.asarray(T, float); Y = np.asarray(Y, float).reshape(len(T), -1); n = len(T); h = np.diff(T); A = np.zeros((n, n)); B = np.zeros((n, Y.shape[1])); d = np.diff(Y, axis=0)/h[:, None]
    A[0, 0], A[0, 1] = 2*h[0], h[0]; B[0] = 0; A[0, 0], A[0, 1] = 1, 0; A[-1, -1] = 1
    for i in range(1, n-1): A[i, i-1], A[i, i], A[i, i+1] = h[i-1], 2*(h[i-1]+h[i]), h[i]; B[i] = 6*(d[i]-d[i-1])
    M = np.linalg.solve(A, B); X = np.asarray(X, float); k = np.clip(np.searchsorted(T, X, side="right")-1, 0, n-2); H = h[k][:, None]; a = (T[k+1]-X)[:, None]/H; b = 1-a
    return a*Y[k]+b*Y[k+1]+((a**3-a)*M[k]+(b**3-b)*M[k+1])*H**2/6
def gauss(Y, sig):
    if sig <= 0: return Y
    n = int(4*sig)+1; w = np.exp(-.5*(np.arange(-n, n+1)/sig)**2); w /= w.sum(); P = np.concatenate([2*Y[:1]-Y[n:0:-1], Y, 2*Y[-1:]-Y[-2:-n-2:-1]]); return np.stack([np.convolve(P[:, i], w, "valid") for i in range(Y.shape[1])], 1)
