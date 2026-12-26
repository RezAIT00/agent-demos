"""KALEIDO helpers: mesh builders, keyframes, simple materials."""
import bpy, math, random
import numpy as np
from math import sin, cos, tan, pi, radians, sqrt
from kl_houses import NT

def col_new(name, parent=None):
    c = bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(c); return c
def obj(name, data, col, loc=(0, 0, 0), rot=(0, 0, 0), scale=1., color=None, parent=None):
    o = bpy.data.objects.new(name, data); col.objects.link(o); o.location = loc; o.rotation_euler = rot
    o.scale = (scale,)*3 if np.isscalar(scale) else scale
    if color is not None: o.color = color
    if parent: o.parent = parent
    return o
def mesh(name, V, F, mats=(), smooth=False, mi=None, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F])
    for m in mats: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set("material_index", np.asarray(mi, np.int32))
    if smooth: me.shade_smooth()
    if uv is not None: me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32).ravel())
    me.update(); me.validate(); return me
class B:
    """collects geometry with material indices"""
    def __init__(s): s.V, s.F, s.M, s.n = [], [], [], 0
    def add(s, V, F, m=0, M=None):
        V = np.asarray(V, float)
        if M is not None: V = V@np.asarray(M)[:3, :3].T+np.asarray(M)[:3, 3]
        s.V.append(V); s.F += [tuple(i+s.n for i in f) for f in F]; s.M += [m]*len(F); s.n += len(V); return s
    def box(s, x0, x1, y0, y1, z0, z1, m=0, M=None):
        V = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        return s.add(V, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], m, M)
    def lathe(s, prof, n=32, m=0, M=None, a0=0., a1=2*pi):
        """prof: [(r, z)] spun about Z"""
        P = np.array(prof, float); full = abs(a1-a0-2*pi) < 1e-6; k = n if full else n+1; A = a0+(a1-a0)*np.arange(k)/n
        V = np.stack([np.outer(P[:, 0], np.cos(A)), np.outer(P[:, 0], np.sin(A)), np.repeat(P[:, 1:2], k, 1)], -1).reshape(-1, 3)
        F = [(i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j) for i in range(len(P)-1) for j in range(n)]
        return s.add(V, F, m, M)
    def tube(s, pts, r, n=8, m=0, closed=False, M=None):
        P = np.array(pts, float); N = len(P); R = np.broadcast_to(np.asarray(r, float), (N,)); T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0)-np.roll(P, 1, 0)
        T /= np.linalg.norm(T, axis=1)[:, None]+1e-12; u = np.cross(T[0], (0, 0, 1.)); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], (0, 1., 0)); u /= np.linalg.norm(u); V = []
        for i in range(N):
            u = u-T[i]*(u@T[i]); u /= np.linalg.norm(u)+1e-12; w = np.cross(T[i], u); a = np.arange(n)*2*pi/n; V.append(P[i]+R[i]*(np.outer(np.cos(a), u)+np.outer(np.sin(a), w)))
        F = [(i*n+j, i*n+(j+1) % n, ((i+1) % N)*n+(j+1) % n, ((i+1) % N)*n+j) for i in range(N if closed else N-1) for j in range(n)]
        if not closed: F += [tuple(range(n))[::-1], tuple((N-1)*n+j for j in range(n))]
        return s.add(np.concatenate(V), F, m, M)
    def mesh(s, name, mats=(), smooth=False): return mesh(name, np.concatenate(s.V), s.F, mats, smooth, s.M)

def Mrot(ax, a, loc=(0, 0, 0), sc=1.):
    c, s = cos(a), sin(a); R = {"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax]
    M = np.eye(4); M[:3, :3] = np.array(R)*sc; M[:3, 3] = loc; return M

def anim(idb, path, frames, vals, idx=None, interp=1):
    """write an fcurve in one go. interp: 0 constant, 1 linear, 2 bezier"""
    vals = np.asarray(vals, float); frames = np.asarray(frames, float)
    if vals.ndim == 2:
        for i in range(vals.shape[1]): anim(idb, path, frames, vals[:, i], i, interp)
        return
    ad = idb.animation_data or idb.animation_data_create()
    if ad.action is None: ad.action = bpy.data.actions.new("KL_"+idb.name)
    fc = ad.action.fcurve_ensure_for_datablock(idb, path, index=idx or 0)
    n0 = len(fc.keyframe_points)
    if n0: fc.keyframe_points.clear()
    fc.keyframe_points.add(len(frames)); co = np.stack([frames, vals], 1).astype(np.float32); fc.keyframe_points.foreach_set("co", co.ravel())
    fc.keyframe_points.foreach_set("interpolation", np.full(len(frames), interp, np.int32)); fc.update(); return fc

# ---------------------------------------------------------------- easing
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ss(x, a=0., b=1.): t = clamp((x-a)/(b-a)); return t*t*(3-2*t)
def lerp(a, b, t): return a+(b-a)*t
def back(t, o=1.7):
    """ease out with overshoot"""
    t = clamp(t)-1; return t*t*((o+1)*t+o)+1

# ---------------------------------------------------------------- materials
def mat(name, base=(.5, .5, .5), rough=.5, metal=0., emit=None, es=0., spec=.5, coat=0., trans=0., ior=1.5, sub=0.):
    m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); b = t.n("ShaderNodeBsdfPrincipled"); t.t.links.new(b.outputs[0], o.inputs[0]); I = b.inputs
    I["Base Color"].default_value = (*base, 1); I["Roughness"].default_value = rough; I["Metallic"].default_value = metal; I["Specular IOR Level"].default_value = spec; I["Coat Weight"].default_value = coat; I["Transmission Weight"].default_value = trans; I["IOR"].default_value = ior
    if emit: I["Emission Color"].default_value = (*emit, 1); I["Emission Strength"].default_value = es
    m.cycles.emission_sampling = "NONE"; return m
def emission(name, col, s):
    m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); e = t.n("ShaderNodeEmission", i={0: (*col, 1), 1: s}); t.t.links.new(e.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def node_of(m, typ): return next(n for n in m.node_tree.nodes if n.bl_idname == typ)
