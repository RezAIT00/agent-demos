"""KITCHEN mesh + material kit. Meshes are accumulated as plain lists (world metres), written once per object. UVMap = metres (V along the grain), UVMap 'knob' = offset from the nearest handle in metres (9,9 = none), face attribute 'tint' = random 0..1 per part."""
import bpy, bmesh, math, random, os
from math import pi, sin, cos, radians as rad
from mathutils import Vector, Matrix, noise
from mathutils.geometry import tessellate_polygon
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
R = random.Random(7)
T = lambda x=0, y=0, z=0: Matrix.Translation((x, y, z))
def RX(d): return Matrix.Rotation(rad(d), 4, "X")
def RY(d): return Matrix.Rotation(rad(d), 4, "Y")
def RZ(d): return Matrix.Rotation(rad(d), 4, "Z")
def S(x, y=None, z=None): return Matrix.Diagonal((x, y if y is not None else x, z if z is not None else x, 1))
COL = {"c": None}

class MB:
    def __init__(s, name): s.name, s.v, s.f, s.uv, s.k, s.t, s.mi, s.sm, s.mats = name, [], [], [], [], [], [], [], []
    def m(s, mat):
        if mat not in s.mats: s.mats.append(mat)
        return s.mats.index(mat)
    def add(s, v, f, uv, mat, M=None, smooth=True, knob=None, tint=None):
        """v local points, f faces, uv = list per face of list per corner. knob = local point: 'knob' uv is (dx,dz) from it"""
        o = len(s.v); t = R.random() if tint is None else tint; mi = s.m(mat)
        s.v += [tuple(M @ Vector(p)) if M else tuple(p) for p in v]
        for i, fc in enumerate(f):
            s.f.append([o + a for a in fc]); s.uv += uv[i] if uv else [(0, 0)] * len(fc); s.t.append(t); s.mi.append(mi); s.sm.append(smooth)
            s.k += [(v[a][0] - knob[0], v[a][2] - knob[2]) for a in fc] if knob else [(9, 9)] * len(fc)
    def box(s, lo, hi, mat, M=None, b=.0015, seg=2, grain="z", knob=None, tint=None, jit=0):
        """bevelled box from corner lo to hi"""
        lo, hi = Vector(lo), Vector(hi); d = hi - lo; c = (lo + hi) / 2; b = min(b, min(d) * .49)
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*d, 1)))
        if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.5, affect="EDGES", clamp_overlap=True)
        bm.normal_update(); g = "xyz".index(grain); ou, ov = R.random() * 3, R.random() * 3; uv, f = [], []
        for fc in bm.faces:
            n = fc.normal; a = max(range(3), key=lambda i: abs(n[i])); ax = [i for i in range(3) if i != a]
            v_ = g if g in ax else ax[1]; u_ = [i for i in ax if i != v_][0]
            f.append([w.index for w in fc.verts]); uv.append([(w.co[u_] + ou, w.co[v_] + ov) for w in fc.verts])
        s.add([w.co.copy() for w in bm.verts], f, uv, mat, M, True, knob, tint); bm.free()
    def lathe(s, prof, mat, M=None, seg=32, tint=None, cap=True, sx=1, sy=1, smooth=True):
        """prof = [(r,z)...] bottom to top (outside); go back down inside for a wall thickness"""
        v, f, uv, L = [], [], [], [0]
        for i in range(1, len(prof)): L.append(L[-1] + math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]))
        for r, z in prof: v += [(r * cos(2 * pi * j / seg) * sx, r * sin(2 * pi * j / seg) * sy, z) for j in range(seg)]
        ru = max(p[0] for p in prof) * 2 * pi
        for i in range(len(prof) - 1):
            for j in range(seg):
                k = (j + 1) % seg; f.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j)); a, b = ru * j / seg, ru * (j + 1) / seg
                uv.append([(a, L[i]), (b, L[i]), (b, L[i + 1]), (a, L[i + 1])])
        if cap:
            for i, rev in ((0, True), (len(prof) - 1, False)):
                if prof[i][0] > 1e-5:
                    q = [i * seg + j for j in range(seg)]; q = q[::-1] if rev else q; f.append(q); uv.append([(v[a][0], v[a][1]) for a in q])
        s.add(v, f, uv, mat, M, smooth, None, tint)
    def tube(s, pts, r, mat, M=None, seg=10, closed=False, cap=True, tint=None, flat=1.0):
        """pts polyline; r number or list per point"""
        P = [Vector(p) for p in pts]; n = len(P); rr = r if isinstance(r, (list, tuple)) else [r] * n; v, f, uv = [], [], []
        tn = []
        for i in range(n):
            a = P[(i - 1) % n] if closed or i else P[0]; b = P[(i + 1) % n] if closed or i < n - 1 else P[-1]; tn.append((b - a).normalized())
        up = Vector((0, 0, 1)) if abs(tn[0].z) < .9 else Vector((1, 0, 0)); u = (up - tn[0] * up.dot(tn[0])).normalized(); L = 0
        ls = [0]
        for i in range(n):
            u = (u - tn[i] * u.dot(tn[i])).normalized(); w = tn[i].cross(u)
            v += [P[i] + (u * cos(2 * pi * j / seg) * flat + w * sin(2 * pi * j / seg)) * rr[i] for j in range(seg)]
            if i: L += (P[i] - P[i - 1]).length; ls.append(L)
        for i in range(n if closed else n - 1):
            q = (i + 1) % n; l2 = ls[q] if q else L + (P[0] - P[-1]).length
            for j in range(seg):
                k = (j + 1) % seg; f.append((i * seg + j, i * seg + k, q * seg + k, q * seg + j)); c = 2 * pi * max(rr)
                uv.append([(c * j / seg, ls[i]), (c * (j + 1) / seg, ls[i]), (c * (j + 1) / seg, l2), (c * j / seg, l2)])
        if cap and not closed:
            f.append(list(range(seg))[::-1]); f.append([(n - 1) * seg + j for j in range(seg)]); uv += [[(0, 0)] * seg] * 2
        s.add(v, f, uv, mat, M, True, None, tint)
    def loft(s, rings, mat, M=None, closed=True, cap0=False, cap1=False, tint=None, smooth=True, scale=1):
        n = len(rings[0]); v = [p for r in rings for p in r]; f, uv = [], []; ac = [0]
        for j in range(n): ac.append(ac[-1] + (Vector(rings[0][(j + 1) % n]) - Vector(rings[0][j])).length)
        al = [0]
        for i in range(1, len(rings)): al.append(al[-1] + (Vector(rings[i][0]) - Vector(rings[i - 1][0])).length)
        for i in range(len(rings) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n; f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j)); uv.append([(ac[j] * scale, al[i] * scale), (ac[j + 1] * scale, al[i] * scale), (ac[j + 1] * scale, al[i + 1] * scale), (ac[j] * scale, al[i + 1] * scale)])
        for c, i, rev in ((cap0, 0, True), (cap1, len(rings) - 1, False)):
            if c: q = [i * n + j for j in range(n)]; q = q[::-1] if rev else q; f.append(q); uv.append([(v[a][0], v[a][1]) for a in q])
        s.add(v, f, uv, mat, M, smooth, None, tint)
    def poly(s, loops, z, mat, M=None, flip=False):
        """flat face with holes: loops[0] outer, others holes, 2D points"""
        P = [[Vector((x, y, 0)) for x, y in l] for l in loops]; fl = [p for l in P for p in l]; tr = tessellate_polygon(P)
        v = [(p.x, p.y, z) for p in fl]; f = []
        for a, b, c in tr:
            nz = (fl[b] - fl[a]).cross(fl[c] - fl[a]).z; f.append((a, b, c) if (nz > 0) != flip else (a, c, b))
        s.add(v, f, [[(v[i][0], v[i][1]) for i in q] for q in f], mat, M, True)
    def grid(s, nx, ny, fn, mat, M=None, uvs=1, tint=None, double=0):
        """fn(u,v)->point, u,v in 0..1"""
        v = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]; w = nx + 1
        f = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(ny) for i in range(nx)]
        U = lambda a: ((a % w) / nx, (a // w) / ny); s.add(v, f, [[(U(a)[0] * (uvs if not isinstance(uvs, tuple) else uvs[0]), U(a)[1] * (uvs if not isinstance(uvs, tuple) else uvs[1])) for a in q] for q in f], mat, M, True, None, tint)
    def quad(s, w, h, mat, M=None, th=0, tint=None, bend=0, nx=6, ny=6, curl=0):
        """paper: local XZ plane facing -Y, uv 0..1, bottom-left origin at (0,0,0)"""
        s.grid(nx, ny, lambda u, v: (u * w, -bend * sin(pi * u) - curl * max(0, (.25 - v)) ** 2 * 16 * (.6 + .4 * u), v * h), mat, M, 1, tint)
    def obj(s, wn=True, angle=35):
        me = bpy.data.meshes.new("KITCHEN_" + s.name); me.from_pydata(s.v, [], s.f)
        for m in s.mats: me.materials.append(m)
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", [c for p in s.uv for c in p])
        if any(k[0] < 8 for k in s.k): me.uv_layers.new(name="knob").data.foreach_set("uv", [c for p in s.k for c in p])
        me.uv_layers.active_index = 0; me.uv_layers["UVMap"].active_render = True
        me.polygons.foreach_set("material_index", s.mi); me.polygons.foreach_set("use_smooth", s.sm)
        a = me.attributes.new("tint", "FLOAT", "FACE"); a.data.foreach_set("value", s.t); me.validate(); me.set_sharp_from_angle(angle=rad(angle)); me.update()
        o = bpy.data.objects.new("KITCHEN_" + s.name, me); COL["c"].objects.link(o)
        if wn: md = o.modifiers.new("wn", "WEIGHTED_NORMAL"); md.keep_sharp = True; md.weight = 80
        return o

def rrect(w, d, r, n=6, cx=0, cy=0, z=None):
    """rounded rectangle loop, ccw"""
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4); out = []
    for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(n + 1):
            a = pi / 2 * (q + i / n); out.append((cx + sx * (w / 2 - r) + r * cos(a), cy + sy * (d / 2 - r) + r * sin(a)))
    return [(x, y, z) for x, y in out] if z is not None else out
def smooth(pts, n=6, closed=False):
    """catmull-rom"""
    P = [Vector(p) for p in pts]; N = len(P); out = []
    for i in range(N if closed else N - 1):
        a, b, c, d = (P[(i - 1) % N] if closed or i else P[0] * 2 - P[1]), P[i], P[(i + 1) % N], (P[(i + 2) % N] if closed or i < N - 2 else P[-1] * 2 - P[-2])
        for k in range(n):
            t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return out

# ---------- materials ----------
class NT:
    """tiny node helper"""
    def __init__(s, name):
        s.mat = bpy.data.materials.new("KITCHEN_" + name); s.mat.use_nodes = True; s.nt = s.mat.node_tree; s.nt.nodes.clear()
        s.out = s.n("ShaderNodeOutputMaterial"); s.b = s.n("ShaderNodeBsdfPrincipled"); s.l(s.b.outputs[0], s.out.inputs[0])
    def n(s, t, **k):
        x = s.nt.nodes.new(t)
        for a, v in k.items(): setattr(x, a, v)
        return x
    def l(s, a, b): s.nt.links.new(a, b)
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == "RGBA": sock.default_value = (*v, 1)
        else: sock.default_value = v
    def p(s, **k):
        nm = dict(col="Base Color", rough="Roughness", metal="Metallic", ior="IOR", spec="Specular IOR Level", trans="Transmission Weight", coat="Coat Weight", coatr="Coat Roughness", sheen="Sheen Weight", sss="Subsurface Weight", nor="Normal", alpha="Alpha", aniso="Anisotropic", srad="Subsurface Radius", sscale="Subsurface Scale", sheenr="Sheen Roughness")
        for a, v in k.items(): s.set(s.b.inputs[nm[a]], v)
        return s
    def math(s, op, a, b=0, c=None, clamp=False):
        x = s.n("ShaderNodeMath", operation=op, use_clamp=clamp); s.set(x.inputs[0], a); s.set(x.inputs[1], b)
        if c is not None: s.set(x.inputs[2], c)
        return x.outputs[0]
    def ramp(s, f, a, b, lo=0., hi=1.):
        """smooth map f: a..b -> lo..hi"""
        x = s.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); s.set(x.inputs[0], f)
        for i, v in enumerate((a, b, lo, hi)): x.inputs[i + 1].default_value = v
        return x.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        x = s.n("ShaderNodeMix", data_type="RGBA", blend_type=mode, clamp_factor=True); s.set(x.inputs[0], f); s.set(x.inputs[6], a); s.set(x.inputs[7], b); return x.outputs[2]
    def obj(s): return s.n("ShaderNodeTexCoord").outputs["Object"]
    def uv(s, name="UVMap", sc=1.0, rot=0, loc=(0, 0, 0)):
        u = s.n("ShaderNodeUVMap", uv_map=name).outputs[0]
        if sc == 1.0 and not rot and loc == (0, 0, 0): return u
        m = s.n("ShaderNodeMapping"); s.l(u, m.inputs[0]); m.inputs["Scale"].default_value = (sc, sc, sc) if not isinstance(sc, tuple) else sc; m.inputs["Rotation"].default_value = (0, 0, rad(rot)); m.inputs["Location"].default_value = loc; return m.outputs[0]
    def map(s, v, sc, loc=(0, 0, 0)):
        m = s.n("ShaderNodeMapping"); s.l(v, m.inputs[0]); m.inputs["Scale"].default_value = sc if isinstance(sc, tuple) else (sc,) * 3; m.inputs["Location"].default_value = loc; return m.outputs[0]
    def noise(s, sc, co=None, det=3, rough=.55, dist=0, off=0):
        x = s.n("ShaderNodeTexNoise"); s.set(x.inputs["Vector"], s.map(co if co is not None else s.obj(), 1, (off, off * .7, off * .3)) if off else (co if co is not None else s.obj()))
        x.inputs["Scale"].default_value = sc; x.inputs["Detail"].default_value = det; x.inputs["Roughness"].default_value = rough; x.inputs["Distortion"].default_value = dist; return x.outputs[0]
    def vor(s, sc, co=None, feat="F1", out="Distance"):
        x = s.n("ShaderNodeTexVoronoi", feature=feat); s.set(x.inputs["Vector"], co if co is not None else s.obj()); x.inputs["Scale"].default_value = sc; return x.outputs[out]
    def img(s, path, co=None, cs=True, ext="REPEAT", out=0, box=False):
        x = s.n("ShaderNodeTexImage", extension=ext); x.image = image(path, cs)
        if co is not None: s.l(co, x.inputs[0])
        return x.outputs[out]
    def bump(s, h, st=.2, dist=.001, nor=None):
        x = s.n("ShaderNodeBump"); s.set(x.inputs["Height"], h); x.inputs["Strength"].default_value = st; x.inputs["Distance"].default_value = dist
        if nor is not None: s.l(nor, x.inputs["Normal"])
        return x.outputs[0]
    def nmap(s, path, co, st=1.):
        x = s.n("ShaderNodeNormalMap"); x.inputs[0].default_value = st; s.l(s.img(path, co, False), x.inputs[1]); return x.outputs[0]
    def attr(s, a): return s.n("ShaderNodeAttribute", attribute_name=a).outputs["Fac"]
    def xyz(s, v):
        x = s.n("ShaderNodeSeparateXYZ"); s.l(v, x.inputs[0]); return x.outputs
    def knob(s, r=.075, warp=.03, nsc=26):
        """1 near a handle -> 0 at ~r"""
        d = s.n("ShaderNodeVectorMath", operation="LENGTH"); s.l(s.uv("knob"), d.inputs[0])
        return s.ramp(s.math("ADD", d.outputs["Value"], s.math("MULTIPLY", s.math("SUBTRACT", s.noise(nsc), .5), warp * 2)), r, r * .15)
    def hsv(s, c, h=.5, sat=1., v=1.):
        x = s.n("ShaderNodeHueSaturation"); s.set(x.inputs["Color"], c); s.set(x.inputs["Hue"], h); s.set(x.inputs["Saturation"], sat); s.set(x.inputs["Value"], v); return x.outputs[0]
_img = {}
def image(path, cs=True):
    k = (path, cs)
    if k not in _img:
        p = os.path.join(ROOT, path) if not os.path.isabs(path) else path
        if not os.path.exists(p): raise FileNotFoundError(p)
        im = bpy.data.images.load(p, check_existing=False); im.name = "KITCHEN_" + os.path.basename(path); im.colorspace_settings.name = "sRGB" if cs else "Non-Color"
        _img[k] = im
    return _img[k]
