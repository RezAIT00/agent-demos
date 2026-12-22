"""Pure numpy mesh helpers, shared by the simulation scripts (plain python) and the Blender builders."""
import math, os, sys
import numpy as np
try: import bpy, bmesh
except ImportError: bpy = None
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import plan
HERE = os.path.dirname(os.path.abspath(__file__)); SIM = os.path.join(HERE, "sim"); os.makedirs(SIM, exist_ok=True)
def noise(p, scale, seed=0, octaves=3):
    """cheap smooth value noise, p (n,3) -> -1..1"""
    p = np.asarray(p, float) * scale; out = np.zeros(len(p)); amp = 1.; tot = 0.
    for o in range(octaves):
        q = p * 2 ** o + seed * 17.13 + o * 5.7; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); v = np.zeros(len(p))
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    h = (i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 2147483647 + seed * 1274126177
                    h = (h ^ (h >> 13)) * 1274126177; h = (h ^ (h >> 16)) & 0xFFFFFF
                    v += (h / 0xFFFFFF * 2 - 1) * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
        out += v * amp; tot += amp; amp *= .5
    return out / tot
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class M:
    """growing mesh: verts, quads/tris, per-corner uv (metres), per-face material index"""
    def __init__(s): s.v = []; s.f = []; s.uv = []; s.m = []; s.n = 0; s.groups = {}
    def add(s, v): v = np.asarray(v, float).reshape(-1, 3); i = np.arange(s.n, s.n + len(v)); s.v.append(v); s.n += len(v); return i
    def grid(s, I, UV, mat=0, flip=False):
        """I (a,b) vertex indices, UV (a,b,2)"""
        a, b = I.shape
        for i in range(a - 1):
            for j in range(b - 1):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; q = q[::-1] if flip else q
                s.f.append([int(I[k]) for k in q]); s.uv.append([UV[k] for k in q]); s.m.append(mat)
    def obj(s, name, mats=(), coll=None, smooth=True):
        me = bpy.data.meshes.new(name); V = np.concatenate(s.v); me.from_pydata(V.tolist(), [], s.f)
        uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", np.array([c for f in s.uv for c in f], dtype=np.float32).ravel()); me.polygons.foreach_set("material_index", s.m)
        for m in mats: me.materials.append(m)
        if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        b = bmesh.new(); b.from_mesh(me); b.faces.ensure_lookup_table(); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); b.to_mesh(me); b.free()   # outward everywhere, pressure and fuzz depend on it
        s.f = [list(p.vertices) for p in me.polygons]; L = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", L); L = L.reshape(-1, 2); s.uv = [[tuple(L[i]) for i in p.loop_indices] for p in me.polygons]
        me.update(); o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
        for g, w in s.groups.items():
            vg = o.vertex_groups.new(name=g)
            for i, x in w.items(): vg.add([int(i)], float(x), "REPLACE")
        return o
def coons(l, r, b, t):
    """l, r: (a,3) left/right sides; b, t: (n,3) first/last row. returns (a,n,3)"""
    a, n = len(l), len(b); u = np.linspace(0, 1, n)[None, :, None]; v = np.linspace(0, 1, a)[:, None, None]
    return (1 - u) * l[:, None] + u * r[:, None] + (1 - v) * b[None] + v * t[None] - ((1 - u) * (1 - v) * b[0] + u * (1 - v) * b[-1] + (1 - u) * v * t[0] + u * v * t[-1])

def rrect(w, d, r, nx, ny, sup=0.0):
    """rounded rectangle outline as 4 matched sides on an (nx+1)x(ny+1) grid; returns P (ny+1, nx+1, 2). sides bulge by `sup` metres"""
    xs = np.linspace(-1, 1, nx + 1); ys = np.linspace(-1, 1, ny + 1); X, Y = np.meshgrid(xs, ys)
    hw, hd = w / 2, d / 2; P = np.stack([X * hw, Y * hd], -1)
    for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):   # push corners onto the radius, fading inward
        cx, cy = sx * (hw - r), sy * (hd - r); dx, dy = (P[..., 0] - cx) * sx, (P[..., 1] - cy) * sy; k = (dx > 0) & (dy > 0)
        m = np.maximum(dx, dy); L = np.hypot(dx, dy); f = np.where(k & (L > 1e-9), m / np.maximum(L, 1e-9), 1.)
        P[..., 0] = np.where(k, cx + sx * dx * f, P[..., 0]); P[..., 1] = np.where(k, cy + sy * dy * f, P[..., 1])
    P[..., 0] += sup * X * (1 - Y ** 2); P[..., 1] += sup * Y * (1 - X ** 2); return P

def cushion(w, d, h, r=.045, res=.0095, bulge=.0, crown=.018, box_rows=None):
    """boxed, piped cushion lying flat, centred, bottom at z=0. returns M, seams (top loop, bottom loop index arrays), info"""
    nx, ny = int(round(w / res)), int(round(d / res)); nz = box_rows or max(4, int(round(h / res))); m = M(); P = rrect(w, d, r, nx, ny, bulge)
    X, Y = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(-1, 1, ny + 1)); c = crown * (1 - X ** 4) * (1 - Y ** 4)
    top = m.add(np.concatenate([P, (h + c)[..., None]], -1)).reshape(ny + 1, nx + 1); bot = m.add(np.concatenate([P, (-c * .5)[..., None]], -1)).reshape(ny + 1, nx + 1)
    m.grid(top, P, 0, True); m.grid(bot, P + 3.3, 0)
    loop = lambda A: np.concatenate([A[0, :-1], A[:-1, -1], A[-1, :0:-1], A[:0:-1, 0]])
    lt, lb = loop(top), loop(bot); V = np.concatenate(m.v); n = len(lt); rows = [lb]
    nrm = V[lt] - V[lt].mean(0); out = np.roll(V[lt], -1, 0) - np.roll(V[lt], 1, 0); out = np.stack([out[:, 1], -out[:, 0], 0 * out[:, 0]], 1); out /= np.linalg.norm(out, axis=1)[:, None] + 1e-9
    for k in range(1, nz): t = k / nz; rows.append(m.add(V[lb] * (1 - t) + V[lt] * t + out * .006 * 4 * t * (1 - t)))
    rows.append(lt); R = np.array(rows); R = np.concatenate([R, R[:, :1]], 1); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([V[lt], V[lt][:1]]), axis=0), axis=1))])
    UV = np.stack(np.broadcast_arrays(s[None], (np.linspace(0, h, nz + 1) + 6.1)[:, None]), -1); m.grid(R, UV, 1, True)
    return m, (lt, lb), dict(nx=nx, ny=ny, top=top, bot=bot)

def tube(m, path, rad, k=7, mat=2, closed=True, twist=0., uvs=1., wob=0.0, normals_=None):
    """piping: round tube along path (n,3)"""
    p = np.asarray(path, float); n = len(p); t = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12
    ref = normals_ if normals_ is not None else np.tile([0, 0, 1.], (n, 1)); a = np.cross(t, ref); bad = np.linalg.norm(a, axis=1) < 1e-3; a[bad] = np.cross(t[bad], [1., 0, 0]); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, t)
    th = np.linspace(0, 2 * np.pi, k + 1)[:-1]; rr = rad * (1 + wob * noise(p, 90, 3)) if wob else np.full(n, rad); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    P = p[:, None] + (a[:, None] * np.cos(th)[None, :, None] + b[:, None] * np.sin(th)[None, :, None]) * np.reshape(rr, (-1, 1, 1)); I = m.add(P).reshape(n, k); I = np.concatenate([I, I[:, :1]], 1)
    S = s if not closed else np.append(s, s[-1] + np.linalg.norm(p[0] - p[-1]))
    if closed: I = np.concatenate([I, I[:1]], 0)
    U = np.stack(np.broadcast_arrays(S[:, None] * uvs, np.linspace(0, 2 * np.pi * float(np.mean(rr)), k + 1)[None]), -1)
    U = np.stack([U[..., 0] * .707 - U[..., 1] * .707, U[..., 0] * .707 + U[..., 1] * .707], -1) + 9.; m.grid(I, U, mat)   # cut on the bias
    return I

