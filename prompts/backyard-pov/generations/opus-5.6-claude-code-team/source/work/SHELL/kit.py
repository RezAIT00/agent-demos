"""Mesh and node helpers for SHELL (own work, nothing downloaded)."""
import bpy, bmesh, numpy as np, math, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TEX = os.path.join(ROOT, "assets", "SHELL")
rng = np.random.default_rng(77)

class MB:
    """collects geometry: verts, polygons, per-loop uv, per-vertex colour, per-face material + smooth"""
    def __init__(s, name): s.name = name; s.v = []; s.f = []; s.uv = []; s.c = []; s.m = []; s.s = []; s.mats = []
    def mi(s, mat):
        if mat not in s.mats: s.mats.append(mat)
        return s.mats.index(mat)
    def add(s, verts, faces, uvl, mat, col=None, smooth=True):
        o = len(s.v); s.v += [tuple(map(float, p)) for p in verts]; k = s.mi(mat); s.c += [(0, 0, 0, 0)] * len(verts) if col is None else [tuple(map(float, q)) for q in col]
        for f, u in zip(faces, uvl): s.f.append(tuple(i + o for i in f)); s.uv += [tuple(map(float, q)) for q in u]; s.m.append(k); s.s.append(smooth)
    def obj(s, col, angle=32, attr="col"):
        me = bpy.data.meshes.new("SHELL_" + s.name); me.from_pydata(s.v, [], s.f); u = me.uv_layers.new(name="UVMap"); u.data.foreach_set("uv", np.array(s.uv, np.float32).ravel())
        a = me.attributes.new(attr, "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.array(s.c, np.float32).ravel())
        me.polygons.foreach_set("material_index", np.array(s.m, np.int32)); me.polygons.foreach_set("use_smooth", np.array(s.s, bool))
        for m in s.mats: me.materials.append(bpy.data.materials[m])
        me.update(); me.validate(); me.set_sharp_from_angle(angle=math.radians(angle)); o = bpy.data.objects.new("SHELL_" + s.name, me); col.objects.link(o); return o

def boxuv(co, no):
    ax = int(np.argmax(np.abs(no))); p = [i for i in (0, 1, 2) if i != ax]; return p

def solid(mb, poly, lo, hi, axis, mat, r=.002, seg=2, M=None, dirt=0., longu=None):
    """extrude a 2D polygon along axis (0,1,2) from lo to hi, round all edges by r. poly is in the two other axes, in order (next, nextnext) cyclic: axis z -> (x,y), axis y -> (z,x), axis x -> (y,z)"""
    bm = bmesh.new(); a1, a2 = (axis + 1) % 3, (axis + 2) % 3; vs = []
    for z in (lo, hi):
        ring = []
        for p in poly: c = [0, 0, 0]; c[axis] = z; c[a1] = p[0]; c[a2] = p[1]; ring.append(bm.verts.new(c))
        vs.append(ring)
    n = len(poly); bm.faces.new(vs[0][::-1]); bm.faces.new(vs[1])
    for i in range(n): bm.faces.new((vs[0][i], vs[0][(i + 1) % n], vs[1][(i + 1) % n], vs[1][i]))
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if r > 0: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > .3], offset=r, segments=seg, profile=.5, affect="EDGES", clamp_overlap=True)
    ext = np.ptp(np.array([v.co for v in bm.verts]), 0); lu = int(np.argmax(ext)) if longu is None else longu; off = rng.uniform(0, 4, 2)
    if M is not None: base = [v.co.copy() for v in bm.verts]
    bm.verts.index_update(); verts = [v.co.copy() for v in bm.verts]; faces = []; uv = []
    for f in bm.faces:
        ax = int(np.argmax(np.abs(np.array(f.normal)))); pq = [i for i in (0, 1, 2) if i != ax]
        if lu in pq: pq = [lu] + [i for i in pq if i != lu]
        faces.append([v.index for v in f.verts]); uv.append([(v.co[pq[0]] + off[0], v.co[pq[1]] + off[1]) for v in f.verts])
    bm.free()
    if M is not None: verts = [M @ v for v in verts]
    mb.add(verts, faces, uv, mat, [(dirt, rng.random(), 0, 1)] * len(verts))

def box(mb, x0, x1, y0, y1, z0, z1, mat, r=.002, seg=2, M=None, dirt=0.): solid(mb, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, 2, mat, r, seg, M, dirt)

def flat(mb, x0, x1, y0, y1, z0, z1, mat): box(mb, x0, x1, y0, y1, z0, z1, mat, r=0)

def rrect(w, h, r, n=4, cx=0, cy=0):
    o = []
    for (sx, sy, a) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1): t = math.radians(a + 90 * k / n); o.append((cx + sx * (w / 2 - r) + r * math.cos(t), cy + sy * (h / 2 - r) + r * math.sin(t)))
    return o

def sweep(mb, prof, p0, p1, A, B, mat, m0=0., m1=0., closed=False, step=.09, wob=.00035, gap=0., groove=None, seed=None):
    """straight moulding from p0 to p1. prof = [(a,b)], a along A, b along B. m0/m1 = mitre slope: end moves by a*m. groove = dirt per profile point"""
    r = np.random.default_rng(seed if seed is not None else int(rng.integers(1e9))); p0, p1, A, B = (np.array(q, float) for q in (p0, p1, A, B)); L = np.linalg.norm(p1 - p0); D = (p1 - p0) / L; P = np.array(prof, float)
    n = max(2, int(L / step) + 1); t = np.linspace(0, 1, n); k = len(P); wa = np.cumsum(r.normal(0, 1, n)); wa -= np.linspace(wa[0], wa[-1], n); wa = wa / (abs(wa).max() + 1e-9) * wob; wb = r.normal(0, wob * .35, n); wb[0] = wb[-1] = 0
    cl = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); uo = r.uniform(0, 4); vo = r.uniform(0, 1); V = []; C = []; U = []
    g = groove if groove is not None else [0] * k
    for i in range(n):
        for j in range(k):
            s0 = P[j, 0] * m0 + gap; s1 = L + P[j, 0] * m1 - gap; s = s0 + (s1 - s0) * t[i]; V.append(p0 + D * s + A * P[j, 0] + B * (P[j, 1] + (wa[i] + wb[i]) * (1 if P[j, 1] > 0 else 0))); e = math.exp(-min(s - s0, s1 - s) / .02)
            C.append((min(1, g[j] + .45 * e), r.random(), 0, 1)); U.append((s + uo, cl[j] + vo))
    F = []; UL = []; w = k if closed else k - 1; flip = np.dot(np.cross(A, B), D) > 0
    for i in range(n - 1):
        for j in range(w):
            jj = (j + 1) % k; q = [i * k + j, i * k + jj, (i + 1) * k + jj, (i + 1) * k + j]
            if not flip: q = q[::-1]
            F.append(q); u = [list(U[x]) for x in q]
            if jj == 0:
                for h, x in enumerate(q):
                    if x % k == 0: u[h][1] = cl[-1] + vo + .01
            UL.append(u)
    # end caps
    for i, rev in ((0, flip), (n - 1, not flip)):
        q = [i * k + j for j in range(k)]; q = q if not rev else q[::-1]
        if m0 == 0 and i == 0 or m1 == 0 and i == n - 1: F.append(q); UL.append([(U[x][0] + V[x] @ B, U[x][1]) for x in q])
    mb.add(V, F, UL, mat, C)

def lathe(mb, prof, c, mat, n=48, axis=2, sgn=1, dirt=0.):
    a1, a2 = (axis + 1) % 3, (axis + 2) % 3; V = []; F = []; U = []; k = len(prof)
    for i in range(n):
        t = 2 * math.pi * i / n
        for (r, h) in prof: p = list(c); p[a1] += r * math.cos(t); p[a2] += r * math.sin(t); p[axis] += h * sgn; V.append(p)
    for i in range(n):
        for j in range(k - 1):
            q = [i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1]; q = q if sgn > 0 else q[::-1]
            F.append(q); U.append([(i / n, prof[j][1]), ((i + 1) / n, prof[j][1]), ((i + 1) / n, prof[j + 1][1]), (i / n, prof[j + 1][1])])
    mb.add(V, F, U, mat, [(dirt, 0, 0, 1)] * len(V))

def pane(mb, x0, x1, z0, z1, y, mat, bulge=.0007, tilt=.0009, n=9, plane="xz"):
    r = rng; tx, tz = r.normal(0, tilt, 2); b = bulge * r.choice([-1, 1]) * r.uniform(.6, 1.3); u0 = r.uniform(0, .25); fl = r.random() < .5; V = []; U = []
    for j in range(n):
        for i in range(n):
            s, t = i / (n - 1), j / (n - 1); V.append((x0 + (x1 - x0) * s, y + b * (1 - (2 * s - 1) ** 2) * (1 - (2 * t - 1) ** 2) + (s - .5) * (x1 - x0) * tx + (t - .5) * (z1 - z0) * tz, z0 + (z1 - z0) * t)); U.append((u0 + .75 * ((1 - s) if fl else s), t))
    F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]; mb.add(V, F, [[U[q] for q in f] for f in F], mat)

# ------------------------------------------------------------------ nodes
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new("SHELL_" + name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n("ShaderNodeOutputMaterial"); s.b = s.n("ShaderNodeBsdfPrincipled"); s.k(s.b.outputs[0], s.out.inputs[0])
    def n(s, t, **kw):
        x = s.t.nodes.new(t)
        for a, v in kw.items(): setattr(x, a, v)
        return x
    def k(s, a, b): s.t.links.new(a, b)
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.k(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and len(sock.default_value) == 4: sock.default_value = (*v, 1)
        else: sock.default_value = v
    def math(s, op, *a, clamp=False):
        x = s.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate(a): s.put(x.inputs[i], v)
        return x.outputs[0]
    def mul(s, a, b): return s.math("MULTIPLY", a, b)
    def add(s, a, b): return s.math("ADD", a, b)
    def ss(s, v, a, b, lo=0., hi=1.):
        x = s.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); s.put(x.inputs[0], v)
        for i, q in enumerate((a, b, lo, hi)): s.put(x.inputs[i + 1], q)
        return x.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        x = s.n("ShaderNodeMix", data_type="RGBA", blend_type=mode, clamp_factor=True); s.put(x.inputs[0], f); s.put(x.inputs[6], a); s.put(x.inputs[7], b); return x.outputs[2]
    def uv(s): return s.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]
    def pos(s): return s.n("ShaderNodeTexCoord").outputs["Object"]
    def map(s, v, scale=(1, 1, 1), loc=(0, 0, 0), rot=0.):
        x = s.n("ShaderNodeMapping"); s.k(v, x.inputs[0]); x.inputs["Scale"].default_value = scale; x.inputs["Location"].default_value = loc; x.inputs["Rotation"].default_value = (0, 0, rot); return x.outputs[0]
    def img(s, f, v, color=False, ext="REPEAT"):
        x = s.n("ShaderNodeTexImage", extension=ext); i = bpy.data.images.load(f if os.path.isabs(f) else os.path.join(TEX, f), check_existing=True); i.colorspace_settings.name = "sRGB" if color else "Non-Color"; x.image = i; s.k(v, x.inputs[0]); return x.outputs[0]
    def sep(s, c): x = s.n("ShaderNodeSeparateColor"); s.k(c, x.inputs[0]); return x.outputs[0], x.outputs[1], x.outputs[2]
    def noise(s, v, scale, detail=2., rough=.5, dim="3D"): x = s.n("ShaderNodeTexNoise", noise_dimensions=dim); s.k(v, x.inputs["Vector"]); x.inputs["Scale"].default_value = scale; x.inputs["Detail"].default_value = detail; x.inputs["Roughness"].default_value = rough; return x.outputs[0]
    def attr(s, name): return s.n("ShaderNodeAttribute", attribute_name=name)
    def bump(s, h, dist, prev=None, strength=1.):
        x = s.n("ShaderNodeBump"); s.put(x.inputs["Height"], h); x.inputs["Distance"].default_value = dist; s.put(x.inputs["Strength"], strength)
        if prev is not None: s.k(prev, x.inputs["Normal"])
        return x.outputs[0]
    def set(s, **kw):
        for a, v in kw.items(): s.put(s.b.inputs[a.replace("_", " ")], v)
        return s.m
    def dust(s, col, rough, amount=.7, dustcol=(.36, .32, .27)):
        """settled dust on faces that look up"""
        g = s.n("ShaderNodeNewGeometry"); x = s.n("ShaderNodeSeparateXYZ"); s.k(g.outputs["True Normal"], x.inputs[0]); up = s.ss(x.outputs[2], .55, .97); p = s.pos()
        q = s.sep(s.img("grit.png", s.map(p, (1 / .62, 1 / .62, 1), (.21, .47, 0), .5)))                                             # grains and lint at real size, not clouds
        body = s.mul(s.ss(q[2], .12, .85, .30, 1.), s.ss(s.noise(p, 7, 2, .5), .30, .62, .30, 1.)); f = s.mul(up, s.math("MINIMUM", s.add(s.mul(body, amount * .50), s.add(s.mul(q[0], amount), s.mul(q[1], amount * .7))), .85))
        return s.mix(f, col, dustcol), s.add(rough, s.mul(f, .5)), f
