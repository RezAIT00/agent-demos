"""YARD library: loft-based mesh buffer, node helper, wood / metal / plastic materials, Poly Haven import with re-weathering."""
import bpy, bmesh, sys, os, math, random, glob
import numpy as np
from mathutils import Matrix, Vector, Euler
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for p in (os.path.join(ROOT, "core"), os.path.dirname(os.path.abspath(__file__))):
    if p not in sys.path: sys.path.insert(0, p)
import layout as L, ground
PH = os.path.join(ROOT, "assets", "ph")
gz = lambda x, y: float(ground.z(float(x), float(y)))
def gza(x, y): return np.asarray(ground.z(np.asarray(x, float), np.asarray(y, float)), float) + np.zeros(np.shape(x))
R = np.random.default_rng

# ---------------------------------------------------------------- nodes
class G:
    def __init__(s, name):
        s.m = bpy.data.materials.new("YARD_" + name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n = s.t.nodes; s.l = s.t.links
        s.p = next(n for n in s.n if n.type == "BSDF_PRINCIPLED"); s.out = next(n for n in s.n if n.type == "OUTPUT_MATERIAL")
    def new(s, ty, ins={}, **pr):
        n = s.n.new(ty)
        for k, v in pr.items(): setattr(n, k, v)
        for k, v in ins.items(): s.set(n.inputs[k], v)
        return n
    def set(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == "RGBA": sock.default_value = (*v, 1)
        else: sock.default_value = v
    def math(s, op, a, b=0.0, c=None, clamp=False):
        n = s.new("ShaderNodeMath", {0: a, 1: b}, operation=op, use_clamp=clamp)
        if c is not None: s.set(n.inputs[2], c)
        return n.outputs[0]
    def mul(s, a, b): return s.math("MULTIPLY", a, b)
    def add(s, a, b): return s.math("ADD", a, b)
    def sub(s, a, b): return s.math("SUBTRACT", a, b)
    def step(s, x, lo, hi, a=0.0, b=1.0):
        return s.new("ShaderNodeMapRange", {0: x, 1: lo, 2: hi, 3: a, 4: b}, interpolation_type="SMOOTHSTEP", clamp=True).outputs[0]
    def mix(s, a, b, f, mode="MIX"):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type=mode, clamp_factor=True); s.set(n.inputs[0], f); s.set(n.inputs[6], a); s.set(n.inputs[7], b); return n.outputs[2]
    def attr(s, name, o="Color"): return s.new("ShaderNodeAttribute", attribute_name=name).outputs[o]
    def uv(s, name="UVMap"): return s.new("ShaderNodeUVMap", uv_map=name).outputs[0]
    def sep(s, v): return s.new("ShaderNodeSeparateXYZ", {0: v}).outputs
    def comb(s, x=0.0, y=0.0, z=0.0): return s.new("ShaderNodeCombineXYZ", {0: x, 1: y, 2: z}).outputs[0]
    def geo(s, o="Position"): return s.new("ShaderNodeNewGeometry").outputs[o]
    def obj(s): return s.new("ShaderNodeTexCoord").outputs["Object"]
    def scl(s, v, k): return s.new("ShaderNodeVectorMath", {0: v, 1: k if isinstance(k, (tuple, list)) else (k, k, k)}, operation="MULTIPLY").outputs[0]
    def vadd(s, a, b): return s.new("ShaderNodeVectorMath", {0: a, 1: b}, operation="ADD").outputs[0]
    def noise(s, v, scale, detail=4.0, rough=.55, o=0, dist=0.0): return s.new("ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": dist}).outputs[o]
    def voro(s, v, scale, o="Distance", feature="F1"): return s.new("ShaderNodeTexVoronoi", {"Vector": v, "Scale": scale}, feature=feature).outputs[o]
    def hsv(s, c, h=.5, sa=1.0, v=1.0): return s.new("ShaderNodeHueSaturation", {"Hue": h, "Saturation": sa, "Value": v, "Color": c}).outputs[0]
    def img(s, path, vec=None, data=False, box=None):
        n = s.new("ShaderNodeTexImage"); n.image = image(path, data)
        if box is not None: n.projection = "BOX"; n.projection_blend = box
        if vec is not None: s.set(n.inputs[0], vec)
        return n.outputs[0]
    def bump(s, h, dist, strength=1.0, normal=None):
        n = s.new("ShaderNodeBump", {"Height": h, "Distance": dist, "Strength": strength})
        if normal is not None: s.set(n.inputs["Normal"], normal)
        return n.outputs[0]
    def nmap(s, c, k=1.0, uv="UVMap"): return s.new("ShaderNodeNormalMap", {"Color": c, "Strength": k}, uv_map=uv).outputs[0]
    def done(s, col=None, rough=None, nor=None, **kw):
        if col is not None: s.set(s.p.inputs["Base Color"], col)
        if rough is not None: s.set(s.p.inputs["Roughness"], rough)
        if nor is not None: s.set(s.p.inputs["Normal"], nor)
        for k, v in kw.items(): s.set(s.p.inputs[k.replace("_", " ")], v)
        return s.m

def image(path, data=False):
    path = path if os.path.isabs(path) else os.path.join(PH, path)
    for i in bpy.data.images:
        if i.get("src") == path and (i.colorspace_settings.name == "Non-Color") == data: return i
    i = bpy.data.images.load(path); i["src"] = path; i.name = "YARD_" + os.path.basename(path)
    if data: i.colorspace_settings.name = "Non-Color"
    return i
def tex(id, m, res="2k"):
    g = [f for f in glob.glob(os.path.join(PH, id, f"{id}_*_{res}.*")) if f"_{m.lower()}_" in os.path.basename(f).lower()]
    if not g: raise FileNotFoundError(f"{id} {m} {res}")
    return g[0]

# plank strips measured by planks.py: id -> (grain axis, seams, real size m, brightness gain to a common weathered tone)
SCAN = {"weathered_planks": ("y", [.06, .167, .278, .393, .503, .616, .729, .841, .95], 2.0), "weathered_brown_planks": ("x", [.04, .115, .192, .27, .347, .424, .5, .576, .653, .73, .808, .885, .963], 1.8),
        "old_planks_02": ("y", [.021, .163, .313, .456, .597, .729, .879], 2.0), "brown_planks_03": ("y", [0, .122, .242, .35, .458, .561, .662, .775, .883], 1.0), "wood_planks_grey": ("y", [0, .2, .4, .6, .8, 1.0], 1.5),
        "blue_painted_planks": ("x", [.112, .281, .449, .614, .777, .942], 1.0), "green_rough_planks": ("x", [.157, .333, .541, .746, .95], 1.5)}

_wood = {}
def wood(scan, kind="fence"):
    """kind: fence (nails, algae, tone attributes), paint (shed boards), plain"""
    if (scan, kind) in _wood: return _wood[scan, kind]
    g = G(f"{kind}_{scan}"); uv = g.uv(); c = g.img(tex(scan, "diffuse"), uv); rg = g.sep(g.img(tex(scan, "rough"), uv, True))[0]; nm = g.nmap(g.img(tex(scan, "nor_gl"), uv, True), 1.0)
    t = g.new("ShaderNodeSeparateColor", {0: g.attr("tone")}).outputs; seed = g.attr("tone", "Alpha"); bc = g.sep(g.uv("bc")); x, h = bc[0], bc[1]; pos = g.geo()
    px = image(tex(scan, "diffuse")).pixels; a = np.empty(len(px), np.float32); px.foreach_get(a); mean = (a.reshape(-1, 4)[::97, :3] ** 2.2).mean(0)
    if kind == "paint":
        c = g.mix(c, g.mul(1.0, t[0]), 1.0, "MULTIPLY")
        chalk = g.mul(g.step(g.noise(pos, 2.2, 5), .35, .75), t[1]); c = g.mix(c, (.50, .55, .55), g.mul(chalk, .55))       # sun-chalked paint
        grime = g.mul(g.step(h, .75, 0.05), g.step(g.noise(pos, 5, 6, .65), .3, .7)); c = g.mix(c, (.045, .045, .025), g.mul(grime, .75))
        drip = g.step(g.noise(g.scl(pos, (14, 14, .9)), 1.0, 4), .52, .75); c = g.mix(c, (.07, .065, .05), g.mul(drip, .45))
        rough = g.add(g.mul(rg, .5), .42)
    else:
        tgt = np.array((.225, .208, .186)); gain = (tgt / mean) ** .8; c = g.mix(c, tuple(gain), 1.0, "MULTIPLY"); c = g.mix(c, g.comb(t[0], t[0], t[0]), 1.0, "MULTIPLY")
        lum = g.new("ShaderNodeRGBToBW", {0: c}).outputs[0]; big = g.noise(g.vadd(pos, g.comb(seed, g.mul(seed, 7.0), 0.0)), .9, 3)
        c = g.mix(c, g.mix(g.comb(lum, lum, lum), (1.10, 1.06, 1.0), 1.0, "MULTIPLY"), g.mul(t[1], g.step(big, .25, .7, .5, 1.0)))         # silvered
        new = g.mix(g.comb(lum, lum, lum), (2.75, 1.85, 1.02), 1.0, "MULTIPLY"); c = g.mix(c, new, t[2])                                      # newer softwood
        ax_, _, sz_ = SCAN[scan]; gu = g.sep(uv); al, ac = (gu[1], gu[0]) if ax_ == "y" else (gu[0], gu[1]); fine = g.noise(g.comb(g.mul(ac, 34 * sz_), g.mul(al, 1.7 * sz_), g.mul(seed, 40.0)), 1.0, 5, .6); c = g.mix(c, g.comb(*[g.step(fine, .3, .72, .72, 1.18)] * 3), 1.0, "MULTIPLY")   # grain-long weather streaks
        if kind == "fence":
            nl = g.sep(g.attr("nail", "Vector")); ax = g.math("ABSOLUTE", g.add(x, g.mul(g.sub(g.noise(g.scl(pos, (3, 3, 9)), 1.0, 2), .5), .016))); st = 0.0
            for k in range(3):
                d = nl[k]; w = g.math("EXPONENT", g.mul(g.math("POWER", g.math("DIVIDE", g.sub(ax, .043), .0065), 2.0), -1.0)); on = g.step(d, -.002, .004)
                str_ = g.mul(g.mul(w, on), g.math("EXPONENT", g.mul(g.math("MAXIMUM", d, 0.0), -6.5))); st = g.add(st, str_)
            rn = g.step(g.noise(g.comb(g.mul(seed, 31.0), g.mul(g.math("SIGN", x), 3.3), 0.0), 1.0, 1), .38, .62)
            st = g.mul(st, g.mul(rn, g.sub(1.0, g.mul(t[2], .8)))); c = g.mix(c, (.035, .018, .010), g.math("MULTIPLY", st, .85, clamp=True))
        n1 = g.noise(pos, 3.0, 6, .62); alg = g.mul(g.step(g.add(h, g.mul(n1, .9)), 1.12, .42), g.step(g.noise(pos, 23, 4), .28, .60))
        alg = g.math("MINIMUM", g.mul(alg, g.sub(1.0, g.mul(t[2], .7))), .8); c = g.mix(c, (.052, .070, .022), g.mul(alg, .8))
        soil = g.mul(g.step(h, .22, .0), g.step(g.noise(pos, 13, 5), .2, .6)); c = g.mix(c, (.040, .030, .020), g.mul(soil, .8))
        top = g.mul(g.step(h, 1.70, 1.84), g.step(g.noise(pos, 26, 5), .42, .6)); c = g.mix(c, (.16, .17, .12), g.mul(top, .55))                # lichen on the top ends
        rough = g.add(g.mul(rg, .35), .60)
    _wood[scan, kind] = g.done(c, rough, nm, Specular_IOR_Level=.25); return g.m

# ---------------------------------------------------------------- mesh buffer
class Buf:
    def __init__(s): s.v, s.f, s.uv, s.bc, s.tn, s.nl, s.mi, s.sm, s.n = [], [], [], [], [], [], [], [], 0
    def loft(s, P, UV=None, BC=None, tone=(1, 0, 0, .5), nail=None, mat=0, caps=True, closed=True, smooth=True, usize=1.0, vsize=1.0):
        """P: (m rings, n points, 3). UV (m,n or n+1,2). closed = ring wraps."""
        P = np.asarray(P, float); m, n = P.shape[:2]; c = n if closed else n - 1; ids = np.arange(m * n).reshape(m, n) + s.n
        if UV is None:
            seg = np.linalg.norm(np.diff(np.concatenate([P, P[:, :1]], 1), axis=1), axis=2).mean(0); u = np.r_[0, np.cumsum(seg)] / usize
            lv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))] / vsize; UV = np.stack(np.broadcast_arrays(u[None, :], lv[:, None]), 2)
        if UV.shape[1] == n: UV = np.concatenate([UV, UV[:, :1]], 1)
        a = np.arange(c); b = (a + 1) % n
        for i in range(m - 1):
            s.f += np.stack([ids[i, a], ids[i, b], ids[i + 1, b], ids[i + 1, a]], 1).tolist()
            s.uv += np.stack([UV[i, a], UV[i, a + 1], UV[i + 1, a + 1], UV[i + 1, a]], 1).reshape(-1, 2).tolist()
        k = (m - 1) * c; s.sm += [smooth] * k
        for e in ([0, m - 1] if caps is True else ([] if not caps else caps)):
            r = ids[e].tolist(); s.f.append(r if e else r[::-1]); q = UV[e, :n].copy(); 
            q = q + (P[e] - P[e].mean(0))[:, :2] * .15; s.uv += (q if e else q[::-1]).tolist(); s.sm.append(False); k += 1
        s.v.append(P.reshape(-1, 3)); s.n += m * n; s.mi += [mat] * k
        s.bc.append((BC if BC is not None else np.zeros((m, n, 2))).reshape(-1, 2)); s.tn.append(np.tile(tone, (m * n, 1)) if np.ndim(tone) == 1 else np.asarray(tone).reshape(-1, 4))
        s.nl.append(nail.reshape(-1, 3) if nail is not None else np.full((m * n, 3), -9.0))
    def obj(s, name, mats, col, loc=None, recalc=True):
        me = bpy.data.meshes.new("YARD_" + name); v = np.concatenate(s.v); o0 = np.zeros(3) if loc is None else np.array(loc, float); me.from_pydata((v - o0).tolist(), [], s.f)
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", s.mi); me.polygons.foreach_set("use_smooth", s.sm)
        me.uv_layers.new(name="UVMap").uv.foreach_set("vector", np.asarray(s.uv, np.float32).ravel())
        li = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", li); me.uv_layers.new(name="bc").uv.foreach_set("vector", np.concatenate(s.bc)[li].astype(np.float32).ravel())
        me.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.concatenate(s.tn).astype(np.float32).ravel())
        if max(x.max() for x in s.nl) > -9: me.attributes.new("nail", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.concatenate(s.nl).astype(np.float32).ravel())
        me.uv_layers.active_index = 0; me.uv_layers["UVMap"].active_render = True
        if recalc:
            b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
        me.validate(); ob = bpy.data.objects.new("YARD_" + name, me); ob.location = o0; col.objects.link(ob); return ob

def wob(r, z, amp, k=3):
    """smooth random 1D function"""
    return amp * sum(r.normal() * np.sin(z * (1.3 + 2.1 * i) + r.uniform(0, 6.3)) / (i + 1) for i in range(k))

def board(b, o, M, Ln, W, T, scan, r, mat=0, tone=None, nails=None, cup=.0, twist=.0, bow=.0, crack=0.0, nz=12, edge=.0012, rag=.003, end_rag=.004, vscale=1.0, dogear=0.0, hground=True, side=0.0):
    """one real board. local x = width, y = thickness (front face y=0, body at +y), z = length. o origin (bottom centre), M 3x3 columns = world axes."""
    M = np.asarray(M, float); o = np.asarray(o, float); ax, seams, size = SCAN[scan]; i = r.integers(len(seams) - 1); a, e = seams[i], seams[i + 1]; pad = (e - a) * .04; a += pad; e -= pad
    want = W / size * 1.12                      # true scale across the grain: a narrow board takes a narrow slice of the scanned plank, else the grain averages out and only cross bands stay
    if want < e - a: q = R([abs(int(k * 1e4)) for k in o] + [int(Ln * 1e4)]).random(); a += q * (e - a - want); e = a + want
    if r.random() < .5: a, e = e, a
    v0 = r.random(); vs = Ln / size / vscale * (1 if r.random() < .5 else -1); z = np.linspace(0, Ln, nz); tone = tone if tone is not None else (1, .3, 0, r.random())
    xl = -W / 2 + wob(r, z, rag / 2) ; xr = W / 2 + wob(r, z, rag / 2); parts = [(xl, xr)]
    if crack > 0:
        xc = r.uniform(-.25, .25) * W + wob(r, z * 3, .004); zc = Ln - crack; w = np.clip((z - zc) / crack, 0, 1) * r.uniform(.002, .007) + .0002; parts = [(xl, xc - w / 2), (xc + w / 2, xr)]
        if crack > .12: z = np.unique(np.r_[z, zc]); nz2 = len(z); parts = [(np.interp(z, np.linspace(0, Ln, nz), p), np.interp(z, np.linspace(0, Ln, nz), q)) for p, q in parts]
    nzz = len(z); bv = min(.004, T * .25)
    for p, q in parts:
        w = q - p; fr = np.array([0, .33, .67, 1.0]); X, Y, U = [], [], []
        for f in fr: X.append(p + bv + (w - 2 * bv) * f); Y.append(np.zeros(nzz)); U.append(X[-1])
        X += [q, q]; Y += [np.full(nzz, bv), np.full(nzz, T - bv)]; U += [q, q]
        for f in fr[::-1]: X.append(p + bv + (w - 2 * bv) * f); Y.append(np.full(nzz, T)); U.append(X[-1])
        X += [p, p]; Y += [np.full(nzz, T - bv), np.full(nzz, bv)]; U += [p, p]
        X, Y, U = (np.stack(k, 1) for k in (X, Y, U)); n = X.shape[1]; Z = np.repeat(z[:, None], n, 1)
        for row, sg in ((0, 1), (-1, 1)): Z[row] += r.normal(0, end_rag * .5, n) * .5 + wob(r, X[row] * 40, end_rag * .4) + r.normal(0, .03) * X[row]
        if dogear: Z[-1] -= np.clip(np.abs(X[-1]) - (W / 2 - dogear), 0, 1) * .9
        tw = twist * (Z / Ln - .5); Yc = Y + cup * ((X / (W / 2)) ** 2) + bow * np.sin(np.pi * Z / Ln); Xs = side * np.sin(np.pi * Z / Ln); X2 = X * np.cos(tw) - Yc * np.sin(tw) + Xs; Y2 = X * np.sin(tw) + Yc * np.cos(tw)
        P = o + X2[..., None] * M[:, 0] + Y2[..., None] * M[:, 1] + Z[..., None] * M[:, 2]
        uu = a + (U / W + .5) * (e - a); vv = v0 + Z / Ln * vs; UV = np.stack([uu, vv] if ax == "y" else [vv, 1 - uu], 2)
        H = P[..., 2] - gza(P[..., 0], P[..., 1]) if hground else Z; nl = None
        if nails is not None: nl = np.stack([nh - Z for nh in nails], 2) if len(nails) == 3 else np.stack([nails[0] - Z, nails[1] - Z, np.full(Z.shape, -9.0)], 2)
        b.loft(P, UV, np.stack([X, H], 2), tone, nl, mat)

def frames(path, up=(0, 0, 1)):
    P = np.asarray(path, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; A = np.empty_like(P); u = np.array(up, float)
    if abs(T[0] @ u) > .95: u = np.array((1.0, 0, 0))
    a = u - T[0] * (u @ T[0]); a /= np.linalg.norm(a)
    for i in range(len(P)): a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a) + 1e-12; A[i] = a
    return P, T, A, np.cross(T, A)
def tube(b, path, rad, n=10, mat=0, sq=None, caps=True, tone=(1, 0, 0, .5), usize=1.0, vsize=1.0):
    P, T, A, B = frames(path); th = np.linspace(0, 2 * np.pi, n, endpoint=False); rad = np.broadcast_to(np.asarray(rad, float), len(P)); f = np.ones(len(P)) if sq is None else np.asarray(sq)
    X = P[:, None] + (rad / np.sqrt(f))[:, None, None] * np.cos(th)[None, :, None] * B[:, None] + (rad * f)[:, None, None] * np.sin(th)[None, :, None] * A[:, None]
    b.loft(X, None, None, tone, None, mat, caps, usize=usize, vsize=vsize)
def lathe(b, prof, o=(0, 0, 0), M=np.eye(3), n=32, mat=0, caps=False, wobble=None, tone=(1, 0, 0, .5), usize=1.0, vsize=1.0):
    """prof [(r,z)...]; wobble(theta, z, r)->dr"""
    pr = np.array(prof, float); th = np.linspace(0, 2 * np.pi, n, endpoint=False); r, z = pr[:, :1], pr[:, 1:]; rr = r + (wobble(th[None], z, r) if wobble else 0)
    X = np.stack(np.broadcast_arrays(rr * np.cos(th), rr * np.sin(th), z), 2) @ np.asarray(M, float).T + np.asarray(o, float); b.loft(X, None, None, tone, None, mat, caps, usize=usize, vsize=vsize)
def box(b, c, size, M=np.eye(3), mat=0, bev=.004, tone=(1, 0, 0, .5), r=None, seg=3, usize=1.0, vsize=1.0):
    """bevelled box, c = centre, long axis = local z"""
    sx, sy, sz = (np.asarray(size, float) / 2); bev = min(bev, sx * .45, sy * .45, sz * .45); q = lambda e: np.array([(-sx + e, -sy), (sx - e, -sy), (sx, -sy + e), (sx, sy - e), (sx - e, sy), (-sx + e, sy), (-sx, sy - e), (-sx, -sy + e)])
    zs = np.r_[-sz, -sz + bev, np.linspace(-sz + bev, sz - bev, seg + 1)[1:-1], sz - bev, sz]; X = np.stack([np.c_[q(bev) * ((1 - bev / np.array((sx, sy))) if i in (0, len(zs) - 1) else 1), np.full(8, zz)] for i, zz in enumerate(zs)])
    if r is not None: X = X + r.normal(0, .0012, X.shape)
    b.loft(X @ np.asarray(M, float).T + np.asarray(c, float), None, None, tone, None, mat, smooth=False, usize=usize, vsize=vsize)
def rot(rx=0, ry=0, rz=0): return np.array(Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix())
def smooth_path(pts, n=200):
    from_ = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(from_, axis=0), axis=1))]; T = np.gradient(from_, t, axis=0); u = np.linspace(0, t[-1], n); i = np.clip(np.searchsorted(t, u, side="right") - 1, 0, len(t) - 2); h = (t[i + 1] - t[i])[:, None]; s = ((u - t[i])[:, None]) / h
    return (2 * s**3 - 3 * s**2 + 1) * from_[i] + (s**3 - 2 * s**2 + s) * h * T[i] + (-2 * s**3 + 3 * s**2) * from_[i + 1] + (s**3 - s**2) * h * T[i + 1]

# ---------------------------------------------------------------- Poly Haven models
def ph_model(id, res, col, names=None, join=True):
    """append the model's meshes, join, return object with transforms applied (origin = asset origin)"""
    p = os.path.join(PH, id, f"{id}_{res}.blend"); before = set(bpy.data.objects)
    with bpy.data.libraries.load(p, link=False) as (s, d): d.objects = s.objects
    obs = [o for o in d.objects if o and o.type == "MESH" and (names is None or any(k in o.name for k in names))]
    bpy.context.view_layer.update(); out = []
    for o in obs: col.objects.link(o)
    bpy.context.view_layer.update()
    for o in obs:
        W = o.matrix_world.copy(); o.parent = None; o.matrix_world = W
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.data = o.data.copy(); o.data.transform(W); o.matrix_world = Matrix(); o["orig"] = o.name; o.data.name = o.name = f"YARD_{id}_{len(out)}"; out.append(o)
    for o in list(d.objects):
        if o and o not in out: bpy.data.objects.remove(o)
    if join and len(out) > 1:
        bm = bmesh.new(); mats = []; tgt = out[0]
        with bpy.context.temp_override(active_object=tgt, object=tgt, selected_objects=out, selected_editable_objects=out): bpy.ops.object.join()
        out = [tgt]
    for im in bpy.data.images:
        if im.filepath and "src" not in im:   # 8-bit copies in assets/YARD instead of the 16-bit originals
            f = bpy.path.abspath(im.filepath, library=im.library); q = os.path.join(ROOT, "assets", "YARD", os.path.splitext(os.path.basename(f))[0] + ".jpg"); 
            if f.lower().endswith(".exr") and not os.path.exists(q): to8(im, f, q)
            im["src"] = q if os.path.exists(q) else f
            if os.path.exists(q): cs = im.colorspace_settings.name; im.filepath = q; im.colorspace_settings.name = cs
            im.name = "YARD_" + im.name
    return out[0] if join else out

def to8(im, f, q):
    im.filepath = f; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); k = 2 if w > 1024 else 1
    if k == 2: a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    n = bpy.data.images.new("tmp8", w // k, h // k); n.colorspace_settings.name = "Non-Color"; n.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); n.filepath_raw = q; n.file_format = "JPEG"; n.save(quality=95); bpy.data.images.remove(n)

def weather(ob, tag, sat=1.0, val=1.0, hue=.5, fade=(.55, .55, .52), fade_k=.35, dirt=(.06, .05, .035), dirt_k=.5, low=.25, low_k=.7, rough_add=.12, scale=6.0, tint=None):
    """re-dirty a stock model: sun fade on upward faces, blotchy grime, soil near its foot (object z), rougher"""
    for sl in ob.material_slots:
        m = sl.material.copy(); m.name = f"YARD_{tag}_{sl.material.name}"[:60]; sl.material = m; g = G.__new__(G); g.m = m; g.t = m.node_tree; g.n = g.t.nodes; g.l = g.t.links; g.p = next((n for n in g.n if n.type == "BSDF_PRINCIPLED"), None)
        if g.p is None: continue
        s = g.p.inputs["Base Color"]; c = s.links[0].from_socket if s.links else tuple(s.default_value)[:3]; pos = g.obj(); nz = g.sep(g.geo("Normal"))[2]
        c = g.hsv(c, hue, sat, val)
        if tint: c = g.mix(c, tint, 1.0, "MULTIPLY")
        c = g.mix(c, fade, g.mul(g.step(nz, .1, .95), g.mul(g.step(g.noise(pos, scale * .5, 4), .25, .75, .4, 1), fade_k)))
        c = g.mix(c, dirt, g.mul(g.step(g.noise(pos, scale, 8, .68), .46, .74), dirt_k)); c = g.mix(c, dirt, g.mul(g.step(g.sep(pos)[2], low, 0.0), g.mul(g.step(g.noise(pos, scale * 2.3, 6), .28, .6), low_k)))
        g.set(s, c); q = g.p.inputs["Roughness"]; ro = q.links[0].from_socket if q.links else q.default_value; g.set(q, g.math("ADD", ro, rough_add, clamp=True))
    return ob
def place(ob, x, y, z=None, yaw=0, tilt=(0, 0), s=1.0, sink=.0, name=None):
    ob.matrix_world = Matrix.Translation((x, y, (gz(x, y) if z is None else z) - sink)) @ Euler((math.radians(tilt[0]), math.radians(tilt[1]), math.radians(yaw))).to_matrix().to_4x4() @ Matrix.Scale(s, 4)
    if name: ob.name = "YARD_" + name
    return ob
def dup(ob, name, col): o = ob.copy(); o.name = "YARD_" + name; col.objects.link(o); return o
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); c = bpy.data.collections.new("YARD"); bpy.context.scene.collection.children.link(c); return c
def save(path, col):
    path = os.path.join(ROOT, path); tmp = path[:-6] + f".tmp{os.getpid()}.blend"; os.makedirs(os.path.dirname(path), exist_ok=True)
    for c in list(bpy.data.collections):
        if c != col and c.name not in [x.name for x in col.children_recursive]: bpy.data.collections.remove(c)
    for ob in list(bpy.data.objects):
        if ob.name not in col.all_objects: bpy.data.objects.remove(ob)
    bpy.ops.outliner.orphans_purge(do_recursive=True); miss = []
    for i in bpy.data.images:
        if i.source == "FILE" and i.filepath:
            f = i.get("src") or bpy.path.abspath(i.filepath)
            if not os.path.exists(f): miss.append(f)
            i.filepath = f
    bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); 
    for i in bpy.data.images:
        if i.source == "FILE" and i.filepath: i.filepath = bpy.path.relpath(i.get("src") or i.filepath, start=os.path.dirname(path))
    bpy.ops.wm.save_mainfile(compress=True); 
    for x in (tmp + "1",):
        if os.path.exists(x): os.remove(x)
    os.replace(tmp, path); tri = sum(len(o.data.loops) - 2 * len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
    print(f"SAVED {path} {os.path.getsize(path)/1e6:.1f} MB, {len(col.all_objects)} objects, {tri/1e3:.0f}k tris (instances counted), images {len(bpy.data.images)}, missing {miss}")
