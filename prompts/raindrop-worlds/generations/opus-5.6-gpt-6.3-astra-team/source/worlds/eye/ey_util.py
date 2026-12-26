"""EYE world helpers: numpy meshes, dense keyframes, and a tiny expression language for shader nodes."""
import numpy as np, math
try: import bpy
except ImportError: bpy = None

P = "EY_"


# ---------------------------------------------------------------- numbers
def sstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sstep5(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


def pchip(xs, ys, x):
    """monotone cubic (no overshoot). ys may be (n, k)"""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); x = np.atleast_1d(np.asarray(x, float))
    if ys.ndim == 2:
        return np.stack([pchip(xs, ys[:, i], x) for i in range(ys.shape[1])], 1)
    h = np.diff(xs); d = np.diff(ys) / h; m = np.zeros(len(xs))
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            w1 = 2 * h[i] + h[i - 1]; w2 = h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0] = d[0]; m[-1] = d[-1]
    return _herm(xs, ys, m, h, x)


def spline(xs, ys, x, m0=None, m1=None):
    """C2 cubic spline (natural, or clamped where m0/m1 are given). ys may be (n, k)"""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); x = np.atleast_1d(np.asarray(x, float))
    if ys.ndim == 2:
        return np.stack([spline(xs, ys[:, i], x, None if m0 is None else m0[i], None if m1 is None else m1[i]) for i in range(ys.shape[1])], 1)
    n = len(xs); h = np.diff(xs); A = np.zeros((n, n)); b = np.zeros(n)
    for i in range(1, n - 1):
        A[i, i - 1] = 1 / h[i - 1]; A[i, i] = 2 * (1 / h[i - 1] + 1 / h[i]); A[i, i + 1] = 1 / h[i]
        b[i] = 3 * ((ys[i] - ys[i - 1]) / h[i - 1] ** 2 + (ys[i + 1] - ys[i]) / h[i] ** 2)
    if m0 is None: A[0, 0] = 2; A[0, 1] = 1; b[0] = 3 * (ys[1] - ys[0]) / h[0]
    else: A[0, 0] = 1; b[0] = m0
    if m1 is None: A[-1, -1] = 2; A[-1, -2] = 1; b[-1] = 3 * (ys[-1] - ys[-2]) / h[-1]
    else: A[-1, -1] = 1; b[-1] = m1
    return _herm(xs, ys, np.linalg.solve(A, b), h, x)


def _herm(xs, ys, m, h, x):
    i = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
    t = np.clip((x - xs[i]) / h[i], 0, 1); t2 = t * t; t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]


def noise1(n, seed, octaves=4, periodic=True, base=8):
    """smooth 1-D noise of n samples, about -1..1"""
    r = np.random.default_rng(seed); out = np.zeros(n); amp = 1; tot = 0
    for o in range(octaves):
        k = base * 2 ** o; v = r.uniform(-1, 1, k + (0 if periodic else 1)); x = np.arange(n) / n * k; i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f)
        a = v[i % len(v)]; b = v[(i + 1) % len(v)]; out += amp * (a + (b - a) * f); tot += amp; amp *= .5
    return out / tot


def noise2(shape, cells, seed, octaves=4, wrap=(False, False), gain=.5):
    """smooth 2-D value noise, about -1..1. cells = (rows, cols) of the first octave"""
    r = np.random.default_rng(seed); H, W = shape; out = np.zeros(shape, np.float32); amp = 1; tot = 0
    for o in range(octaves):
        cy, cx = max(1, int(cells[0] * 2 ** o)), max(1, int(cells[1] * 2 ** o))
        v = r.uniform(-1, 1, (cy + 1, cx + 1)).astype(np.float32)
        if wrap[0]: v[-1] = v[0]
        if wrap[1]: v[:, -1] = v[:, 0]
        y = np.arange(H) / H * cy; x = np.arange(W) / W * cx; iy = y.astype(int); ix = x.astype(int)
        fy = (y - iy).astype(np.float32); fx = (x - ix).astype(np.float32); fy = (fy * fy * fy * (fy * (fy * 6 - 15) + 10))[:, None]; fx = (fx * fx * fx * (fx * (fx * 6 - 15) + 10))[None]
        a = v[iy][:, ix]; b = v[iy][:, ix + 1]; c = v[iy + 1][:, ix]; d = v[iy + 1][:, ix + 1]
        out += amp * ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy); tot += amp; amp *= gain
    return out / tot


def blur(a, s, wrap=(False, False)):
    """gaussian blur through separable convolution (small sigmas)"""
    if s <= 0: return a
    n = max(1, int(3 * s + .5)); k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); k = (k / k.sum()).astype(np.float32); a = a.astype(np.float32)
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (n, n); q = np.pad(a, p, mode="wrap" if wrap[ax] else "edge"); o = np.zeros_like(a)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim; sl[ax] = slice(i, i + a.shape[ax]); o += w * q[tuple(sl)]
        a = o
    return a


# ---------------------------------------------------------------- scene data
def coll(name, parent=None):
    c = bpy.data.collections.get(P + name) or bpy.data.collections.new(P + name)
    par = parent or bpy.context.scene.collection
    if c.name not in par.children: par.children.link(c)
    return c


def mesh_np(name, verts, faces=None, tris=None, smooth=True, mat=None, col=None, attrs=None, uv=None, matidx=None, link=True):
    """verts (n,3); faces (m,4) quads and/or tris (k,3). attrs: {name: array per vertex (n) / (n,3) / (n,4)}; uv: per vertex (n,2)"""
    me = bpy.data.meshes.new(P + name); verts = np.asarray(verts, np.float32); me.vertices.add(len(verts)); me.vertices.foreach_set("co", verts.ravel())
    parts = [np.asarray(q, np.int32) for q in (faces, tris) if q is not None and len(q)]
    if parts:
        loops = np.concatenate([q.ravel() for q in parts]); size = np.concatenate([np.full(len(q), q.shape[1], np.int32) for q in parts])
        start = np.concatenate([[0], np.cumsum(size)[:-1]]).astype(np.int32)
        me.loops.add(len(loops)); me.loops.foreach_set("vertex_index", loops); me.polygons.add(len(size)); me.polygons.foreach_set("loop_start", start)
        if smooth is not None: me.polygons.foreach_set("use_smooth", np.full(len(size), bool(smooth)))
        if matidx is not None: me.polygons.foreach_set("material_index", np.asarray(matidx, np.int32))
        if uv is not None:
            l = me.uv_layers.new(name="UVMap"); l.uv.foreach_set("vector", np.asarray(uv, np.float32)[loops].ravel())
    for k, a in (attrs or {}).items():
        a = np.asarray(a, np.float32)
        if a.ndim == 1: me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", a)
        elif a.shape[1] == 3: me.attributes.new(k, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", a.ravel())
        else: me.attributes.new(k, "FLOAT_COLOR", "POINT").data.foreach_set("color", a.ravel())
    me.update(); me.validate(clean_customdata=False)
    for m in (mat if isinstance(mat, (list, tuple)) else [mat] if mat else []): me.materials.append(m)
    ob = bpy.data.objects.new(P + name, me)
    if link: (col or bpy.context.scene.collection).objects.link(ob)
    return ob


def grid_faces(nu, nv, wrap_u=False):
    """vertex index = iu*nv + iv"""
    iu = np.arange(nu if wrap_u else nu - 1); iv = np.arange(nv - 1); a = (iu[:, None] * nv + iv[None]).ravel(); b = (((iu + 1) % nu)[:, None] * nv + iv[None]).ravel()
    return np.stack([a, b, b + 1, a + 1], 1)


def shape_keys(ob, keys):
    """keys: list of (name, verts). First = basis (already in the mesh)"""
    if not ob.data.shape_keys: ob.shape_key_add(name="Basis", from_mix=False)
    for n, v in keys:
        k = ob.shape_key_add(name=n, from_mix=False); k.data.foreach_set("co", np.asarray(v, np.float32).ravel()); k.value = 0; k.slider_min = -1; k.slider_max = 2
    return ob.data.shape_keys


def kf(idb, path, frames, values, index=-1, interp="LINEAR"):
    """dense keyframes on any ID datablock (object, node tree, shape keys, light, camera)"""
    if not idb.animation_data: idb.animation_data_create()
    ad = idb.animation_data
    if not ad.action: ad.action = bpy.data.actions.new(P + idb.name + "_act")
    fc = ad.action.fcurve_ensure_for_datablock(idb, path, index=max(index, 0)) if index >= 0 else ad.action.fcurve_ensure_for_datablock(idb, path)
    fr = np.asarray(frames, np.float32); va = np.asarray(values, np.float32); n = len(fr)
    # drop runs of equal values
    if n > 2:
        keep = np.ones(n, bool); keep[1:-1] = ~((np.abs(va[1:-1] - va[:-2]) < 1e-7) & (np.abs(va[1:-1] - va[2:]) < 1e-7)); fr, va = fr[keep], va[keep]; n = len(fr)
    fc.keyframe_points.clear(); fc.keyframe_points.add(n); co = np.empty(2 * n, np.float32); co[0::2] = fr; co[1::2] = va; fc.keyframe_points.foreach_set("co", co)
    it = {"CONSTANT": 0, "LINEAR": 1, "BEZIER": 2}[interp]; fc.keyframe_points.foreach_set("interpolation", np.full(n, it, np.int32)); fc.update(); return fc


def kfv(idb, path, frames, arr):
    for i in range(arr.shape[1]): kf(idb, path, frames, arr[:, i], i)


def visible(ob, frames_on, lo=1400, hi=1801):
    """render visibility: frames_on = list of (first, last)"""
    fr = np.arange(lo, hi + 1); on = np.zeros(len(fr), bool)
    for a, b in frames_on: on |= (fr >= a) & (fr <= b)
    kf(ob, "hide_render", fr, (~on).astype(float), interp="CONSTANT")


# ---------------------------------------------------------------- shader expressions
class E:
    """a socket (or number) with operators; vectors use .v ops through functions below"""
    __slots__ = ("t", "s")

    def __init__(self, t, s): self.t, self.s = t, s

    def __add__(a, b): return a.t.m("ADD", a, b)
    __radd__ = __add__
    def __sub__(a, b): return a.t.m("SUBTRACT", a, b)
    def __rsub__(a, b): return a.t.m("SUBTRACT", b, a)
    def __mul__(a, b): return a.t.m("MULTIPLY", a, b)
    __rmul__ = __mul__
    def __truediv__(a, b): return a.t.m("DIVIDE", a, b)
    def __rtruediv__(a, b): return a.t.m("DIVIDE", b, a)
    def __pow__(a, b): return a.t.m("POWER", a, b)
    def __neg__(a): return a.t.m("MULTIPLY", a, -1.0)


class T:
    """node tree wrapper: t = T(material)"""

    def __init__(self, owner, clear=True):
        self.owner = owner
        if isinstance(owner, bpy.types.NodeTree): self.nt = owner
        else:
            if hasattr(owner, "use_nodes") and not owner.node_tree: owner.use_nodes = True
            self.nt = owner.node_tree
        if clear: self.nt.nodes.clear()

    def set(self, sock, v):
        if v is None: return
        if isinstance(v, E): self.nt.links.new(v.s, sock)
        elif isinstance(v, bpy.types.NodeSocket): self.nt.links.new(v, sock)
        else:
            if sock.type == "RGBA" and isinstance(v, (tuple, list)) and len(v) == 3: v = (*v, 1)
            if sock.type in ("RGBA",) and isinstance(v, (int, float)): v = (v, v, v, 1)
            if sock.type == "VECTOR" and isinstance(v, (int, float)): v = (v, v, v)
            sock.default_value = v

    def node(self, kind, inputs=None, out=0, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items(): setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.set(n.inputs[k], v)
        return n if out is None else E(self, n.outputs[out])

    def m(self, op, a, b=None, c=None, clamp=False):
        n = self.nt.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp; self.set(n.inputs[0], a)
        if b is not None: self.set(n.inputs[1], b)
        if c is not None: self.set(n.inputs[2], c)
        return E(self, n.outputs[0])

    def value(self, v, name=None):
        n = self.nt.nodes.new("ShaderNodeValue"); n.outputs[0].default_value = v
        if name: n.name = n.label = name
        return E(self, n.outputs[0])

    def keyed(self, name, frames, values):
        n = self.nt.nodes.new("ShaderNodeValue"); n.name = n.label = name; n.outputs[0].default_value = float(values[0])
        kf(self.nt, 'nodes["%s"].outputs[0].default_value' % n.name, frames, values); return E(self, n.outputs[0])

    # maths
    def sin(self, a): return self.m("SINE", a)
    def cos(self, a): return self.m("COSINE", a)
    def exp(self, a): return self.m("EXPONENT", a)
    def abs(self, a): return self.m("ABSOLUTE", a)
    def min(self, a, b): return self.m("MINIMUM", a, b)
    def max(self, a, b): return self.m("MAXIMUM", a, b)
    def sat(self, a): return self.m("ADD", a, 0.0, clamp=True)
    def frac(self, a): return self.m("FRACT", a)
    def floor(self, a): return self.m("FLOOR", a)
    def sqrt(self, a): return self.m("SQRT", a)
    def atan2(self, a, b): return self.m("ARCTAN2", a, b)

    def ss(self, a, b, x, lo=0., hi=1.):
        n = self.nt.nodes.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"
        for k, v in zip(range(5), (x, a, b, lo, hi)): self.set(n.inputs[k], v)
        return E(self, n.outputs[0])

    def lin(self, a, b, x, lo=0., hi=1., clamp=True):
        n = self.nt.nodes.new("ShaderNodeMapRange"); n.clamp = clamp
        for k, v in zip(range(5), (x, a, b, lo, hi)): self.set(n.inputs[k], v)
        return E(self, n.outputs[0])

    def mixf(self, f, a, b): return self.m("ADD", self.m("MULTIPLY", a, self.m("SUBTRACT", 1.0, f)), self.m("MULTIPLY", b, f))

    # vectors / colours
    def v(self, op, a, b=None, c=None, scale=None):
        n = self.nt.nodes.new("ShaderNodeVectorMath"); n.operation = op; self.set(n.inputs[0], a)
        if b is not None: self.set(n.inputs[1], b)
        if c is not None: self.set(n.inputs[2], c)
        if scale is not None: self.set(n.inputs["Scale"], scale)
        return E(self, n.outputs[1 if op in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else 0])

    def dot(self, a, b): return self.v("DOT_PRODUCT", a, b)
    def scale(self, a, s): return self.v("SCALE", a, scale=s)
    def vadd(self, a, b): return self.v("ADD", a, b)
    def vsub(self, a, b): return self.v("SUBTRACT", a, b)
    def vmul(self, a, b): return self.v("MULTIPLY", a, b)
    def frac3(self, a): return self.v("FRACTION", a)
    def norm(self, a): return self.v("NORMALIZE", a)
    def length(self, a): return self.v("LENGTH", a)
    def xyz(self, a):
        n = self.nt.nodes.new("ShaderNodeSeparateXYZ"); self.set(n.inputs[0], a); return [E(self, o) for o in n.outputs]
    def vec(self, x, y, z=0.):
        n = self.nt.nodes.new("ShaderNodeCombineXYZ")
        for i, q in enumerate((x, y, z)): self.set(n.inputs[i], q)
        return E(self, n.outputs[0])

    def mix(self, f, a, b, blend="MIX"):
        """colour mix"""
        n = self.nt.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = blend; n.clamp_factor = True
        self.set(n.inputs[0], f); self.set(n.inputs[6], a); self.set(n.inputs[7], b); return E(self, n.outputs[2])

    def ramp(self, f, stops, interp="LINEAR"):
        n = self.nt.nodes.new("ShaderNodeValToRGB"); cr = n.color_ramp; cr.interpolation = interp; self.set(n.inputs[0], f)
        while len(cr.elements) < len(stops): cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops): e.position = p
        for e, (p, c) in zip(cr.elements, stops): e.color = (*c, 1) if len(c) == 3 else c
        return E(self, n.outputs[0])

    def attr(self, name, out="Fac", kind="GEOMETRY"):
        n = self.nt.nodes.new("ShaderNodeAttribute"); n.attribute_name = name; n.attribute_type = kind; return E(self, n.outputs[out])

    def noise(self, vec, scale, detail=3., rough=.5, dist=0., out=0, dims="3D", w=None):
        n = self.nt.nodes.new("ShaderNodeTexNoise"); n.noise_dimensions = dims
        if vec is not None: self.set(n.inputs["Vector"], vec)
        if w is not None: self.set(n.inputs["W"], w)
        self.set(n.inputs["Scale"], scale); self.set(n.inputs["Detail"], detail); self.set(n.inputs["Roughness"], rough); self.set(n.inputs["Distortion"], dist); return E(self, n.outputs[out])

    def image(self, img, vec=None, interp="Cubic", ext="EXTEND", out=0):
        n = self.nt.nodes.new("ShaderNodeTexImage"); n.image = img; n.interpolation = interp; n.extension = ext
        if vec is not None: self.set(n.inputs[0], vec)
        return E(self, n.outputs[out])

    def bump(self, h, strength=1., dist=1., normal=None):
        n = self.nt.nodes.new("ShaderNodeBump"); self.set(n.inputs["Height"], h); self.set(n.inputs["Strength"], strength); self.set(n.inputs["Distance"], dist)
        if normal is not None: self.set(n.inputs["Normal"], normal)
        return E(self, n.outputs[0])

    # shaders
    def principled(self, **k):
        n = self.nt.nodes.new("ShaderNodeBsdfPrincipled")
        for a, b in k.items(): self.set(n.inputs[a.replace("_", " ")], b)
        return E(self, n.outputs[0])

    def emission(self, col, strength=1.):
        return self.node("ShaderNodeEmission", {"Color": col, "Strength": strength})

    def mixs(self, f, a, b):
        n = self.nt.nodes.new("ShaderNodeMixShader"); self.set(n.inputs[0], f); self.set(n.inputs[1], a); self.set(n.inputs[2], b); return E(self, n.outputs[0])

    def adds(self, a, b):
        n = self.nt.nodes.new("ShaderNodeAddShader"); self.set(n.inputs[0], a); self.set(n.inputs[1], b); return E(self, n.outputs[0])

    def out(self, surf, disp=None):
        n = self.nt.nodes.new("ShaderNodeOutputMaterial"); self.set(n.inputs[0], surf)
        if disp is not None: self.set(n.inputs[2], disp)
        return n


def material(name):
    m = bpy.data.materials.get(P + name)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials.new(P + name); m.use_nodes = True; return m


def image_np(name, arr, colorspace="Non-Color", bit16=False):
    """float array (H, W, 3|1) row 0 = bottom -> packed image"""
    H, W = arr.shape[:2]; a = np.ones((H, W, 4), np.float32)
    if arr.ndim == 2: a[..., :3] = arr[..., None]
    else: a[..., :arr.shape[2]] = arr
    im = bpy.data.images.new(P + name, W, H, alpha=False, float_buffer=bit16); im.colorspace_settings.name = colorspace
    im.pixels.foreach_set(a.ravel()); im.file_format = "OPEN_EXR" if bit16 else "PNG"; im.update(); im.pack(); return im
