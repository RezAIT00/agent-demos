"""REFUGE seat 5: the opening drop, crown, thrown droplets, film and beads. Computed in code, no simulation.
build_drop(scene) needs HOSE_main in the scene (real one, or it loads seat02/out/cavity.blend, or a stand-in tube).
Film time runs almost 3 x slower than real life, so 'gravity' here is G (about 1.2 m/s2) and the drop and all droplets obey it.
"""
import sys, os, math, random
sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, refuge_common as rc
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

MM = 0.001
K = 1.22                          # overall size of the drop
R = 5.0 * K * MM                  # radius of the free drop
RC = 3.3 * K * MM                     # wetted radius on the bolt tip
F_REL, F_HIT = 22, 32
LC = 7.6 * MM                     # capillary length, scaled so the bolt can just carry the drop
SEG, N_TOP, N_THR, N_BODY = 40, 16, 8, 34
T_FALL = (F_HIT - F_REL) / 24.0
CAVITY = r"{{FOLDER}}/seat02/out/cavity.blend"


# ------------------------------------------------------------------ profiles: list of (r, z) from the bolt down to the bottom pole
def young_laplace(b, lc, rc_):
    """pendant drop from the bottom apex (curvature radius b). Returns the part below the contact radius for the slender branch
    (first time the radius reaches rc_) and for the bulging branch (when it comes back to rc_ above the bulge)"""
    ds = 0.03 * MM; x, z, phi = 1e-7, 0.0, 0.0; pts = [(0.0, 0.0)]; out = []; over = False
    for _ in range(3000):
        k = 2 / b - z / (lc * lc) - (math.sin(phi) / x if x > 1e-6 else 1 / b)
        phi += k * ds; x += math.cos(phi) * ds; z += math.sin(phi) * ds; pts.append((x, z))
        if not over and x >= rc_: over = True; out.append(list(pts))
        elif over and x <= rc_: out.append(list(pts)); break
        if phi < 0 or x < 0 or (not over and phi > math.pi / 2): break
    return out


def volume(p):
    return sum(math.pi * (a[0] ** 2 + a[0] * b[0] + b[0] ** 2) / 3 * abs(b[1] - a[1]) for a, b in zip(p, p[1:]))


def pendant_family(lc, rc_):
    """equilibrium drops ordered by volume up to the largest one the bolt can carry"""
    fam = []
    for i in range(70):
        for p in young_laplace((3.0 + 0.10 * i) * K * MM, lc, rc_): fam.append((volume(p), p[-1][1], p))
    fam.sort(key=lambda t: t[0]); out = []
    for v, h, p in fam:                               # stable branch only: height grows with volume
        if not out or (v > out[-1][0] * 1.004 and h > out[-1][1]): out.append((v, h, p))
    return out


def resample(pts, n):
    """n points evenly spaced by arc length"""
    L = [0.0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.dist(a, b))
    out = []; j = 0
    for i in range(n):
        t = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < t: j += 1
        u = (t - L[j]) / max(L[j + 1] - L[j], 1e-12)
        out.append((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u))
    return out


def sm(a, b, x):
    x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)


ZT = rc.BOLT_TIP.z + 0.6 * MM      # the water starts slightly inside the bolt
NROW = N_TOP + N_THR + N_BODY


FAM = pendant_family(LC, RC)
VMAX = FAM[-1][0]


def static_profile(vol):
    """quasi-static hanging drop holding vol (0..1) of the largest stable volume, rows ordered top to bottom"""
    v = vol * VMAX; k = next((i for i, f in enumerate(FAM) if f[0] >= v), len(FAM) - 1); k = max(k, 1)
    a, b = FAM[k - 1], FAM[k]; u = min(1, max(0, (v - a[0]) / (b[0] - a[0])))
    pa, pb = resample(a[2], NROW), resample(b[2], NROW); pts = [(x[0] * (1 - u) + y[0] * u, x[1] * (1 - u) + y[1] * u) for x, y in zip(pa, pb)]
    h = pts[-1][1]; return [(r, ZT - (h - z)) for r, z in reversed(pts)]


def neck_profile(q):
    """necking, q 0..1 (1 = pinch-off). Long thin cone below the bolt, almost spherical drop under it"""
    a = R * (0.93 + 0.07 * q)
    zb = ZT - (8.6 + 8.4 * q ** 1.7) * K * MM                       # centre of the body
    rn = RC * 0.80 * (1 - q) ** 0.72 + 0.01 * MM                # neck radius
    zn = zb + a * (0.90 + 0.13 * q)                             # the pinch sits right on top of the drop
    pts = []
    n = 60
    for i in range(n):                                          # bolt -> neck
        u = i / (n - 1); z = ZT + (zn - ZT) * u
        r = rn + (RC - rn) * (1 - u) ** (1.25 + 1.5 * q)
        pts.append((r, z))
    # body: sphere with a small cone toward the neck
    a0 = math.asin(min(0.98, rn / a))
    for i in range(1, 90):
        th = a0 + (math.pi - a0) * i / 89
        r = a * math.sin(th); z = zb + a * math.cos(th)
        cone = math.exp(-((th - a0) / 0.42) ** 2)
        z += (zn - (zb + a * math.cos(a0))) * cone
        pts.append((max(r, 0), z))
    pts = resample(pts, 200)
    for _ in range(int(150 * (1 - q) ** 1.1) + 5):              # surface tension rounds the junction, less and less toward the pinch
        pts = [pts[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
    return resample(pts, NROW), zb, zn


Q0 = 0.12


def hang_at(fr):
    """profile while attached, frame <= F_REL"""
    vol = 0.62 + 0.38 * sm(-4, 13, fr)
    s = static_profile(vol)
    q = max(0.0, min(1.0, (fr - 10.0) / (F_REL - 10.0))) ** 1.35
    k = sm(9.5, 17.5, fr)
    if k <= 0: return s
    n, _, _ = neck_profile(Q0 + (1 - Q0) * q)
    p = [(a[0] * (1 - k) + b[0] * k, a[1] * (1 - k) + b[1] * k) for a, b in zip(s, n)]
    for _ in range(int(9 * (1 - q))):
        p = [p[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(p, p[1:], p[2:])] + [p[-1]]
    return p


def split(p):
    """rows of the pinch profile -> top bead rows, thread rows, body rows, re-spaced so each part owns fixed rows"""
    i0 = min(range(6, NROW - 12), key=lambda i: p[i][0])
    return resample(p[:i0 + 1], N_TOP), p[i0], resample(p[i0:], N_BODY)


_, ZB0, ZN0 = neck_profile(1.0)
ZC_HIT = rc.IMPACT.z + R * 1.02
V0 = 0.045                                                  # speed the drop already has when it lets go
G = 2 * ((ZB0 - ZC_HIT) - V0 * T_FALL) / T_FALL ** 2        # slow-motion gravity that lands it on frame 32


def wobble(t):
    return 1 + 0.15 * math.exp(-t * 3.2) * math.cos(2 * math.pi * 4.6 * t)


def rows_at(fr):
    """all rows (r, z) at a frame; same row ownership on every frame"""
    if fr <= F_REL:
        # hand the rows over gradually to the split layout so the pinch frame has no jump
        p = hang_at(fr); k = sm(12, F_REL, fr)
        if k <= 0: return p
        top, nk, body = split(p); s = top + [nk] * N_THR + body
        pr = [(a[0] * (1 - k) + b[0] * k, a[1] * (1 - k) + b[1] * k) for a, b in zip(p, s)]
        return pr if fr < F_REL else s
    t = (fr - F_REL) / 24.0
    top, nk, body = split(hang_at(F_REL))
    # bead left on the bolt: springs up and rings down to a small cap
    H0 = ZT - nk[1]; Hr = K * (2.3 + 0.9 * math.exp(-t * 4) * math.cos(2 * math.pi * 3.6 * t)) * MM
    k = 1 - math.exp(-t * 34); tp = []
    for i in range(N_TOP):
        u = i / (N_TOP - 1); th = u * math.pi / 2
        cap = (RC * math.cos(th) ** 0.8 if u < 1 else 0.0, ZT - Hr * math.sin(th))
        tp.append((top[i][0] * (1 - k) + cap[0] * k, top[i][1] * (1 - k) + cap[1] * k))
    zc = ZB0 - V0 * t - 0.5 * G * t * t
    w = wobble(t); kb = 1 - math.exp(-t * 26); bd = []
    for i in range(N_BODY):
        th = math.pi * i / (N_BODY - 1)
        sph = (R * math.sin(th) / math.sqrt(w), R * math.cos(th) * w)
        old = (body[i][0], body[i][1] - ZB0)
        bd.append((max(0, old[0] * (1 - kb) + sph[0] * kb), zc + old[1] * (1 - kb) + sph[1] * kb))
    a, b = tp[-1], bd[0]
    thr = [(0.0, a[1] + (b[1] - a[1]) * (i + 1) / (N_THR + 1)) for i in range(N_THR)]
    return tp + thr + bd


# ------------------------------------------------------------------ hose surface
class Tube:
    """the hose as water sees it: real mesh radius outside, but normals from the centre line and no diving into the crack"""
    def __init__(s, bvh):
        import json
        from mathutils.kdtree import KDTree
        s.bvh = bvh; f = r"{{FOLDER}}/seat02/centerlines.json"
        s.c = [Vector(p) for p in json.load(open(f))["main"]] if os.path.exists(f) else [Vector(rc.HOSE_MAIN[i]).lerp(Vector(rc.HOSE_MAIN[i + 1]), k / 40) for i in range(8) for k in range(40)]
        s.kd = KDTree(len(s.c)); [s.kd.insert(p, i) for i, p in enumerate(s.c)]; s.kd.balance()
    def frame(s, p):
        i = s.kd.find(p)[1]; a, b = s.c[max(i - 1, 0)], s.c[min(i + 1, len(s.c) - 1)]; t = (b - a).normalized()
        c = s.c[i] + t * (p - s.c[i]).dot(t); return c, t, (p - c).normalized()
    def find_nearest(s, p):
        c, t, n = s.frame(p); h = s.bvh.ray_cast(c + n * 0.055, -n, 0.05)
        r = (h[0] - c).length if h[0] else rc.HOSE_MAIN_R
        r = max(rc.HOSE_MAIN_R - 0.0004, min(r, rc.HOSE_MAIN_R + 0.002)); return c + n * r, n, 0, 0.0
    def real(s, p):
        """true rubber surface under p (goes down into the crack)"""
        c, t, n = s.frame(p); h = s.bvh.ray_cast(c + n * 0.055, -n, 0.05); r = (h[0] - c).length if h[0] else rc.HOSE_MAIN_R; return c + n * min(r, rc.HOSE_MAIN_R + 0.002), r
    def cracked(s, p): return s.real(p)[1] < rc.HOSE_MAIN_R - 0.0012
    def ray_cast(s, o, d, dist=1.0):
        for k in range(121):
            p = o + d * (dist * k / 120); c, t, n = s.frame(p)
            if (p - c).length <= rc.HOSE_MAIN_R: return c + n * rc.HOSE_MAIN_R, n, 0, dist * k / 120
        return None, None, None, None


def hose_surface(scene):
    ob = bpy.data.objects.get("HOSE_main"); tmp = None
    if ob is None and os.path.exists(CAVITY):
        with bpy.data.libraries.load(CAVITY) as (src, dst):
            dst.objects = [n for n in src.objects if n == "HOSE_main"]
        ob = dst.objects[0] if dst.objects else None; tmp = ob
        if ob: scene.collection.objects.link(ob)
    if ob is None:
        ob = tmp = rc.tube("HOSE_tmp", rc.HOSE_MAIN, rc.HOSE_MAIN_R)
    pull = None
    if ob.type == "MESH" and ob.data.shape_keys and "pull" in ob.data.shape_keys.key_blocks:
        kb = ob.data.shape_keys.key_blocks; M = ob.matrix_world.copy()
        me = ob.data; V = [M @ d.co for d in kb[0].data]; P = [M.to_3x3() @ (d.co - e.co) for d, e in zip(kb["pull"].data, kb[0].data)]
        F = [tuple(p.vertices) for p in me.polygons]
        from mathutils.kdtree import KDTree
        kd = KDTree(len(V)); [kd.insert(v, i) for i, v in enumerate(V)]; kd.balance()
        pull = lambda p: P[kd.find(p)[1]].copy()
    else:
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh(); M = ob.matrix_world
        V = [M @ v.co for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; ev.to_mesh_clear()
    bvh = BVHTree.FromPolygons(V, F); bvh = Tube(bvh)
    print("S5 drop: hose surface from", ob.name, len(V), "verts, pull key:", bool(pull))
    if tmp: bpy.data.objects.remove(tmp)
    return bvh, pull


# ------------------------------------------------------------------ mesh with one shape key per frame
def keyed_mesh(name, col, frames, func, faces, mat, smooth=True):
    base = func(frames[0]); me = bpy.data.meshes.new("S5_" + name); me.from_pydata([tuple(v) for v in base], [], faces); me.update()
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); col.objects.link(o); me.materials.append(mat)
    o.shape_key_add(name="base")
    for i, fr in enumerate(frames):
        k = o.shape_key_add(name="f%03d" % fr); co = [c for v in func(fr) for c in v]; k.data.foreach_set("co", co)
        for f2, val in ((frames[i - 1] if i else None, 0.0), (fr, 1.0), (frames[i + 1] if i < len(frames) - 1 else None, 0.0)):
            if f2 is not None: k.value = val; k.keyframe_insert("value", frame=f2)
    for fc in rc._fcurves(me.shape_keys):
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    if frames[0] > 1:                                # the splash does not exist before the impact, the film not after it dried
        o.hide_render = True; o.keyframe_insert("hide_render", frame=1); o.hide_render = False; o.keyframe_insert("hide_render", frame=frames[0])
        o.hide_render = True; o.keyframe_insert("hide_render", frame=frames[-1] + 1)
    return o


def lathe_faces(nrow, seg):
    return [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(nrow - 1) for j in range(seg)]


def water_material():
    m = bpy.data.materials.get("S5_water") or bpy.data.materials.new("S5_water")
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); gl = nt.nodes.new("ShaderNodeBsdfGlass"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader"); lp = nt.nodes.new("ShaderNodeLightPath")
    gl.inputs["IOR"].default_value = 1.333; gl.inputs["Roughness"].default_value = 0.0; gl.inputs["Color"].default_value = (0.97, 0.99, 1.0, 1); tr.inputs[0].default_value = (0.86, 0.90, 0.93, 1)
    nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs[0]); nt.links.new(gl.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    try: m.use_raytrace_refraction = True
    except Exception: pass
    return m


def build_drop(scene):
    old = bpy.data.collections.get("DROP")
    if old:
        for o in list(old.all_objects): bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    if not bpy.data.objects.get("CTRL"): rc.ensure_ctrl(scene)
    C = rc.collection("DROP", scene.collection); W = water_material(); rnd = random.Random(11)
    bvh, pull = hose_surface(scene)
    X, Y = rc.BOLT_TIP.x, rc.BOLT_TIP.y
    hit = bvh.ray_cast(rc.IMPACT + Vector((0, 0, 0.06)), Vector((0, 0, -1)), 0.2)
    P0 = hit[0] or rc.IMPACT.copy(); N = (hit[1] or Vector((0.8, 0, 0.6))).normalized()
    if N.z < 0: N = -N
    DOWN = (Vector((0, 0, -1)) - N * Vector((0, 0, -1)).dot(N)).normalized(); SIDE = N.cross(DOWN).normalized()
    print("S5 drop: surface hit", tuple(round(c, 4) for c in P0), "normal", tuple(round(c, 3) for c in N))

    # ------------ DROP_main: hanging, pinching, falling, squashed into the film; the bead on the bolt is the same mesh
    def drop_verts(fr):
        rows = rows_at(min(fr, F_HIT) if fr <= F_HIT else F_HIT + (fr - F_HIT) * 0.6); vs = []
        nb = N_TOP + N_THR
        for i, (r, z) in enumerate(rows):
            for j in range(SEG):
                a = 2 * math.pi * j / SEG; p = Vector((X + r * math.cos(a), Y + r * math.sin(a), z))
                if fr > F_HIT and i >= nb:      # flatten onto the surface, then sink below it
                    k = fr - F_HIT; th = math.pi * (i - nb) / (N_BODY - 1)
                    flat = P0 + (DOWN * (math.cos(a) * 1.15 + 0.15) + SIDE * math.sin(a)) * (R * 1.9 * math.sin(th)) + N * ((1.1 if k == 1 else -0.5) * MM * (0.25 + 0.75 * math.cos(th)) - (0 if k == 1 else (0.9 + 4.0 * (k - 2)) * MM))
                    # deep inside the hose it shrinks to a point and that point goes back to the bolt, so nothing is left when the hose is pulled
                    q5 = P0 - N * 0.012; p = flat.lerp(q5, sm(3, 5, k)) if k < 6 else Vector((X, Y, rows[N_TOP - 1][1]))
                elif fr > F_HIT and i >= N_TOP: p = Vector((X, Y, rows[N_TOP - 1][1]))
                vs.append(p)
        return vs
    keyed_mesh("DROP_main", C, list(range(1, 40)), drop_verts, lathe_faces(NROW, SEG), W)

    # ------------ film: a thin puddle that hugs the hose, runs downhill and thins to nothing
    FR, FS = 14, 48
    def film_verts(fr):
        t = fr - F_HIT
        rad = 0.2 + 13.5 * (1 - math.exp(-t * 0.62)) - 3.5 * sm(8, 34, t); run = 1 + 1.0 * sm(2, 26, t); shift = 9.0 * sm(1, 30, t)
        thick = 1.25 * sm(0, 1.2, t) * math.exp(-t * 0.055) * (1 - sm(18, 40, t)) - 1.1 * sm(25, 41, t) - 0.12 * (1 - sm(0, 1, t)); vs = []
        for i in range(FR):
            u = i / (FR - 1)
            for j in range(FS):
                a = 2 * math.pi * j / FS
                edge = 1 + sm(0.5, 6, t) * (0.42 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, 3.3))) + 0.22 * noise.noise(Vector((math.cos(a) * 4.1, math.sin(a) * 4.1, 8.3))))
                q = rad * edge * u * MM; dx = math.cos(a) * q; dy = math.sin(a) * q
                p = P0 + DOWN * (dx * (run if dx > 0 else 1) + shift * MM) + SIDE * dy * (1 - 0.25 * sm(4, 26, t))
                n = bvh.find_nearest(p); s, nn = (n[0], n[1]) if n[0] else (p, N)
                if nn.dot(p - s + N * 0.01) < 0: nn = -nn
                s = s.lerp(bvh.real(p)[0], sm(9, 36, t))          # what is left drains into the crack
                rim = (1 - u ** 4) ** 0.5; ring = 0.6 * math.exp(-((u - 0.84) / 0.10) ** 2) * math.exp(-t * 0.10)
                vs.append(s + nn * ((thick * (0.62 * rim + ring) - 0.10) * MM))
        return vs
    keyed_mesh("SPLASH_film", C, list(range(F_HIT, 74)), film_verts, lathe_faces(FR, FS), W)

    # ------------ crown: a smooth thin sheet with a thick round rim that catches the light, and soft lobes, not spikes
    CS, SH, RM = 132, 8, 9
    NF = 11
    fing = [(2 * math.pi * (k + rnd.uniform(-0.26, 0.26)) / NF, rnd.uniform(0.55, 1.30)) for k in range(NF)]
    def bump(a):
        return sum(g * math.exp(-(((a - c + math.pi) % (2 * math.pi) - math.pi) / 0.125) ** 2) for c, g in fing)
    bumps = [bump(2 * math.pi * j / CS) for j in range(CS)]
    T_END = 14
    def crown_geo(t, j):
        """base point, height, outward lean and outward direction at segment j; t in frames after impact"""
        a = 2 * math.pi * j / CS; out = DOWN * math.cos(a) + SIDE * math.sin(a)
        rb = (3.8 + 8.6 * (1 - math.exp(-t * 0.70))) * MM
        H = 11.5 * MM * sm(0, 2.8, t) * (1 - sm(4.2, 12.5, t)) * (1 + 0.20 * math.cos(a) + 0.08 * math.sin(2 * a + 1)) + bumps[j] * 3.4 * MM * sm(0.9, 3.8, t) * (1 - sm(4.6, 11.5, t))
        lean = 0.26 + 0.075 * t
        base = P0 + out * rb + DOWN * 0.4 * MM * t; n = bvh.find_nearest(base); base = n[0].lerp(bvh.real(base)[0], sm(6, 13, t)) - N * (0.3 + 1.6 * sm(7, 13, t)) * MM
        return base, H, lean, out
    def crown_verts(fr):
        t = fr - F_HIT; geo = [crown_geo(t, j) for j in range(CS)]; rings = []
        def mid(g, u):
            base, H, lean, out = g; return base + N * H * u + out * (H * lean * u * u) + Vector((0, 0, -1)) * (0.04 * MM * t * t * u)
        def ring(f): rings.append([f(j) for j in range(CS)])
        def sheet(u, side):
            def f(j):
                H, out = geo[j][1], geo[j][3]; live = min(1, H / (2.5 * MM)); th = (0.17 + 0.75 * (1 - u) ** 3) * MM * live
                return mid(geo[j], u) + out * th * side
            return f
        def rimpt(ph):
            def f(j):
                base, H, lean, out = geo[j]; live = min(1, H / (3.0 * MM)); rho = (0.50 + 0.38 * min(1.2, bumps[j])) * MM * live
                up = (N + out * 2 * lean).normalized(); sd = (out - up * out.dot(up)).normalized()
                return mid(geo[j], 1.0) + sd * (rho * math.cos(ph)) + up * (rho * math.sin(ph))
            return f
        for i in range(SH): ring(sheet(0.90 * i / (SH - 1), 1))
        for i in range(RM): ring(rimpt(math.radians(-55 + 290 * i / (RM - 1))))
        for i in range(SH): ring(sheet(0.90 * (1 - i / (SH - 1)), -1))
        return [v for q in rings for v in q]
    keyed_mesh("SPLASH_crown", C, list(range(F_HIT, F_HIT + T_END)), crown_verts, lathe_faces(2 * SH + RM, CS), W)

    # ------------ thrown droplets: true ballistic arcs from the finger tips, land as beads or leave the frame
    def ball(name, sub):
        import bmesh
        me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); bm.to_mesh(me); bm.free()
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.materials.append(W); return me
    big, small = ball("S5_ball", 3), ball("S5_ball_small", 2)
    GV = Vector((0, 0, -G))

    def key(o, fr, loc, scl, quat=None):
        o.location = loc; o.scale = scl if hasattr(scl, "__len__") else (scl,) * 3
        o.keyframe_insert("location", frame=fr); o.keyframe_insert("scale", frame=fr)
        if quat is not None: o.rotation_quaternion = quat; o.keyframe_insert("rotation_quaternion", frame=fr)

    def follow(o, p):
        """beads ride on the hose when one point pulls it"""
        if not pull: return
        d = pull(p)
        if d.length > 1e-5:
            for ax in range(3): rc.drive(o, "delta_location", "hose_pull", "v*%.6f" % d[ax], ax)

    def bead_pose(p, n, r, flat):
        q = n.to_track_quat("Z", "Y"); return p + n * (r * flat * 0.10), (r * 1.18, r * 1.18, r * flat), q

    def dry(o, fr0, pose, r):
        loc, scl, q = pose; end = 150 + min(110, r / MM * 60)
        key(o, max(fr0, 100), loc, scl, q); key(o, end, loc - (q @ Vector((0, 0, 1))) * scl[2] * 1.05, tuple(c * 0.25 for c in scl), q)

    def throw(name, me, r, t0, p, v):
        v = v * 0.80; v.y *= 0.40                         # stay near the focal plane: far out of focus they turn into specks
        o = bpy.data.objects.new(name, me); C.objects.link(o); o.rotation_mode = "QUATERNION"
        f0 = math.ceil(t0); key(o, f0 - 1, p - v * 0.004, 0.0, (1, 0, 0, 0)); fr = f0; landed = False
        while fr < 74:
            t = (fr - t0) / 24.0; q = p + v * t + GV * (0.5 * t * t); wob = 1 + 0.12 * math.exp(-t * 6) * math.cos(t * 55 + r * 9e3)
            prev = p + v * max(0, t - 1 / 24) + GV * (0.5 * max(0, t - 1 / 24) ** 2); d = q - prev
            if fr > f0 + 2 and d.length > 0:
                h = bvh.ray_cast(prev, d.normalized(), d.length + r * 0.6)
                if h[0] and bvh.cracked(h[0]):                    # falls into the crack
                    key(o, fr, h[0], r); key(o, fr + 1, h[0] - h[1] * 0.006, r * 0.6); key(o, fr + 2, h[0] - h[1] * 0.009, 0.0); break
                if h[0]:
                    n = h[1] if h[1].dot(d) < 0 else -h[1]; ps = bead_pose(h[0], n, r, 0.62)
                    key(o, fr, *ps); s2 = Vector((0, 0, -1)); s2 = (s2 - n * s2.dot(n)) * (r * 1.4 if r > 0.8 * MM else 0)
                    e = bvh.find_nearest(h[0] + s2); e = bvh.find_nearest(h[0]) if bvh.cracked(e[0]) else e; ps = bead_pose(e[0], n, r, 0.55); key(o, fr + 16, *ps); follow(o, e[0]); dry(o, fr + 16, ps, r); landed = True; break
            key(o, fr, q, (r / math.sqrt(wob), r / math.sqrt(wob), r * wob))
            if q.z < 0.66: key(o, fr + 1, q + d, 0.0); break
            fr += 1
        for fc in rc._fcurves(o):
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
        return landed
    nl = 0
    for k, (c, g) in enumerate(fing):
        for m in range(2):
            t0 = 2.6 + rnd.uniform(0, 1.6) + m * 1.2; j = int(c / (2 * math.pi) * CS) % CS; base, H, lean, out = crown_geo(t0, j)
            p = base + N * H + out * H * lean + Vector((0, 0, -1)) * (0.04 * MM * t0 * t0)
            v = N * rnd.uniform(0.10, 0.25) * g + out * rnd.uniform(0.06, 0.20) + Vector((0, 0, rnd.uniform(0.10, 0.26)))
            nl += throw("SPLASH_%02d%s" % (k, "abc"[m]), big, rnd.uniform(0.80, 1.70) * MM * (0.78 if m else 1), F_HIT + t0, p, v)
    for k in range(12):
        a = rnd.uniform(0, 6.283); out = DOWN * math.cos(a) + SIDE * math.sin(a); t0 = rnd.uniform(0.25, 2.2)
        v = N * rnd.uniform(0.15, 0.48) + out * rnd.uniform(0.10, 0.42) + Vector((0, 0, rnd.uniform(0.0, 0.25)))
        nl += throw("SPLASH_mist_%02d" % k, small, rnd.uniform(0.38, 0.62) * MM, F_HIT + t0, P0 + out * 6 * MM + N * 2 * MM, v)

    # ------------ beads on the hose where the film tears and fine spray lands
    nb = 0
    for k in range(60):
        a = rnd.uniform(0, 6.283); q = rnd.uniform(9, 46) * MM * (0.55 + 0.45 * rnd.random())
        p = P0 + DOWN * (q * math.cos(a) * 1.35 + 9 * MM) + SIDE * q * math.sin(a) + N * 4 * MM
        n = bvh.find_nearest(p)
        if not n[0] or (n[0] - p).length > 22 * MM or bvh.cracked(n[0]): continue
        nn = n[1] if n[1].dot(p - n[0]) > 0 else -n[1]
        r = (0.28 + 1.05 * rnd.random() ** 2.4) * MM * (1.0 if q < 30 * MM else 0.7); f0 = F_HIT + 2 + q / MM * 0.14 + rnd.uniform(0, 4)
        o = bpy.data.objects.new("BEADS_%02d" % nb, big if r > 0.6 * MM else small); C.objects.link(o); o.rotation_mode = "QUATERNION"
        ps = bead_pose(n[0], nn, r, rnd.uniform(0.5, 0.68)); f1 = int(f0)
        key(o, f1, n[0] - nn * r * 0.6, 0.0, ps[2]); key(o, f1 + 2, ps[0], tuple(c * 0.8 for c in ps[1]), ps[2]); key(o, f1 + 9, *ps); dry(o, f1 + 9, ps, r); follow(o, n[0]); nb += 1
        for fc in rc._fcurves(o):
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    print("S5 drop:", len(C.objects), "objects,", rc.tris(C), "tris,", nl, "droplets landed,", nb, "beads")
    return C


if __name__ == "__main__":
    s = rc.reset(); build_drop(s)
    out = r"{{FOLDER}}/seat05/out/drop"
    bpy.ops.wm.save_as_mainfile(filepath=out + "_tmp.blend", compress=True); os.replace(out + "_tmp.blend", out + ".blend"); print("S5 saved drop.blend")
