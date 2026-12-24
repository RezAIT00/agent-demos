"""RAIN: falling drops, ripples, splashes, impacts, drips.  Owner: RAIN.
In a shot:   S.rain(density=1, size=1, layers=('near','mid','far'), splash=(x0,x1,y0,y1), impacts=[colls], ...)   see rain() below
In COURT:    from rain import ripple_group;  g = ripple_group()   -> outputs Normal (world), Height (m); inputs Strength, Density
Everything is a pure function of real time; real time comes from CAM (S.time), or time={frame: seconds, ...} for speed ramps."""
import bpy, os, sys, math, zlib
import numpy as np
from mathutils import Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T0 = 50.0                      # real seconds at frame 0 (hits have history)
C = .23                        # ring speed m/s
# cell size m, period s, amplitude (slope), wavelength m
LAYERS = [(.46, .74, .34, .0100), (.37, .60, .30, .0085), (.29, .47, .27, .0075), (.205, .33, .22, .0062), (.155, .25, .18, .0055), (.115, .185, .15, .0048)]

# ------------------------------------------------------------------ tiny expression builder, same maths in shader and geometry nodes
class X:
    def __init__(s, nt, o): s.nt = nt; s.o = o
    def _m(s, op, *a):
        n = s.nt.nodes.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate(a):
            if isinstance(v, X): s.nt.links.new(v.o, n.inputs[i])
            else: n.inputs[i].default_value = v
        return X(s.nt, n.outputs[0])
    def __add__(s, b): return s._m('ADD', s, b)
    __radd__ = __add__
    def __sub__(s, b): return s._m('SUBTRACT', s, b)
    def __rsub__(s, b): return s._m('SUBTRACT', b, s)
    def __mul__(s, b): return s._m('MULTIPLY', s, b)
    __rmul__ = __mul__
    def __truediv__(s, b): return s._m('DIVIDE', s, b)
    def __rtruediv__(s, b): return s._m('DIVIDE', b, s)
    def __neg__(s): return s * -1
    def f(s, op, *a): return s._m(op, s, *a)
    def lt(s, b): return s._m('LESS_THAN', s, b)
    def gt(s, b): return s._m('GREATER_THAN', s, b)
def vec(nt, x, y, z):
    n = nt.nodes.new("ShaderNodeCombineXYZ")
    for i, v in enumerate((x, y, z)):
        if isinstance(v, X): nt.links.new(v.o, n.inputs[i])
        else: n.inputs[i].default_value = v
    return n.outputs[0]
def sep(nt, sock):
    n = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(sock, n.inputs[0]); return [X(nt, o) for o in n.outputs]
def white(nt, x, y, z, w=0.0):
    n = nt.nodes.new("ShaderNodeTexWhiteNoise"); n.noise_dimensions = '4D'; nt.links.new(vec(nt, x, y, z), n.inputs["Vector"])
    if isinstance(w, X): nt.links.new(w.o, n.inputs["W"])
    else: n.inputs["W"].default_value = w
    return n.outputs["Value"], n.outputs["Color"]
ROT = [.31, 1.13, -.47, .83, -1.21, .12]
JIT = .74
def cell(nt, iu, iv, li, t):
    """Hit of one cell: age (s), centre offset in the cell (0..1), random size, random value for density masking."""
    L, Pd, amp, lam = LAYERS[li]
    ph = X(nt, white(nt, iu + .37, iv + .71, li + .13)[0]); tau = t / Pd + ph; n = tau.f('FLOOR'); a = (tau - n) * Pd
    c = sep(nt, white(nt, iu + .19, iv + .53, li + .29, n + .5)[1]); mask = X(nt, white(nt, iu + .83, iv + .11, li + .57, n + .5)[0])
    return a, .5 + (c[0] - .5) * JIT, .5 + (c[1] - .5) * JIT, c[2], mask

def _fcurves(idb):
    act = idb.animation_data and idb.animation_data.action
    return [] if not act else [fc for l in act.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
def _key_time(idb, path, keys):
    idb.animation_data_clear() if not isinstance(idb, bpy.types.Object) else None
    head, _, prop = path.rpartition(".")
    for f, v in sorted(keys.items()):
        if path.startswith("["): idb[path[2:-2]] = v
        else: setattr(idb.path_resolve(head), prop, v)
        idb.keyframe_insert(path, frame=f)
    for fc in _fcurves(idb):
        if fc.data_path == path:
            fc.extrapolation = 'LINEAR'
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
def time_keys(S, time=None, t0=None):
    """{frame: real seconds}. Always starts from a per-shot offset so no two shots share the same hits."""
    off = T0 + (zlib.crc32(S.id.encode()) % 997) * .0731 if t0 is None else t0
    if time: return {f: off + v for f, v in time.items()}
    return {f: off + S.time(f)[0] for f in range(0, S.n + 2)}
def _dt(S): return S.time(S.n / 2)[1]

# ------------------------------------------------------------------ ripples (shader node group)
def ripple_group(rings=6):
    g = bpy.data.node_groups.get("RAIN_Ripples") or bpy.data.node_groups.new("RAIN_Ripples", 'ShaderNodeTree')
    if not g.interface.items_tree:
        i = g.interface.new_socket("Strength", in_out='INPUT', socket_type='NodeSocketFloat'); i.default_value = 1; i.min_value = 0; i.max_value = 5
        i = g.interface.new_socket("Density", in_out='INPUT', socket_type='NodeSocketFloat'); i.default_value = 1; i.min_value = 0; i.max_value = 1
        g.interface.new_socket("Normal", in_out='OUTPUT', socket_type='NodeSocketVector'); g.interface.new_socket("Height", in_out='OUTPUT', socket_type='NodeSocketFloat')
    if g.animation_data: g.animation_data_clear()
    g.nodes.clear(); N, L = g.nodes.new, g.links.new
    gi = N("NodeGroupInput"); go = N("NodeGroupOutput"); tn = N("ShaderNodeValue"); tn.name = tn.label = "TIME"; tn.outputs[0].default_value = T0 + 3.1; t = X(g, tn.outputs[0])
    geo = N("ShaderNodeNewGeometry"); x, y, _ = sep(g, geo.outputs["Position"]); st, den = X(g, gi.outputs["Strength"]), X(g, gi.outputs["Density"])
    H = GX = GY = None
    for li in range(rings):
        Lc, Pd, amp, lam = LAYERS[li]; ca, sa = math.cos(ROT[li]), math.sin(ROT[li]); v = (y * ca - x * sa) / Lc; iv = v.f('FLOOR'); u = (x * ca + y * sa) / Lc + X(g, white(g, iv + .3, li + .6, .7)[0]); iu = u.f('FLOOR'); a, cx, cy, rnd, mask = cell(g, iu, iv, li, t)
        dx, dy = (u - iu - cx) * Lc, (v - iv - cy) * Lc; r = (dx * dx + dy * dy).f('SQRT') + 1e-5
        r0 = a * C + .003; q = r - r0; w = r0 * .30 + .0045; e = (q / w); env = (e * e * -1).f('EXPONENT'); k = 2 * math.pi / lam
        ph = q * k * (1 + q / (w * 5))                                  # shorter capillary waves run ahead
        life = a / Pd; amp_ = (a / .012).f('MINIMUM', 1.0) * (1 - life) * (life * -1.5).f('EXPONENT') * (rnd * 1.3 + .7) * mask.lt(den) * st * amp
        eu, ev = u - iu, v - iv; bd = eu.f('MINIMUM', 1 - eu).f('MINIMUM', ev).f('MINIMUM', 1 - ev); fade = (bd * 7).f('MINIMUM', 1)
        s = ph.f('SINE') * -1 - ph.f('COSINE') * e * (2 / k) / w; sl = s * env * amp_ * fade; h = ph.f('COSINE') * env * amp_ * fade / k
        gu, gv = sl * dx / r, sl * dy / r; gx, gy = gu * ca - gv * sa, gu * sa + gv * ca
        H = h if H is None else H + h; GX = gx if GX is None else GX + gx; GY = gy if GY is None else GY + gy
    nv = N("ShaderNodeVectorMath"); nv.operation = 'NORMALIZE'; L(vec(g, -GX, -GY, 1.0), nv.inputs[0]); L(nv.outputs[0], go.inputs["Normal"]); L(H.o, go.inputs["Height"])
    return g
def key_ripples(S, keys):
    for g in list(bpy.data.node_groups):
        if g.name.split(".")[0] == "RAIN_Ripples" and g.bl_idname == 'ShaderNodeTree':
            if g.name != "RAIN_Ripples":
                m = bpy.data.node_groups.get("RAIN_Ripples")
                if m: g.user_remap(m); continue
            ripple_group(); _key_time(g, 'nodes["TIME"].outputs[0].default_value', keys)

# ------------------------------------------------------------------ materials
def _mat(name):
    m = bpy.data.materials.get(name)
    if m: return m, None
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    m.node_tree.nodes.clear(); return m, m.node_tree
def water_glass(name="RAIN_Water", milky=0.0, ior=1.333):
    """Clear water. milky mixes in a little light scatter so tiny drops catch the back light without noise."""
    m, nt = _mat(name)
    if not nt: return m
    N, L = nt.nodes.new, nt.links.new; o = N("ShaderNodeOutputMaterial"); g = N("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = ior; g.inputs["Roughness"].default_value = 0; g.inputs["Color"].default_value = (.985, .995, 1, 1)
    # out of focus drops get a little roughness: smooth bokeh discs instead of sparkle noise
    fv = N("ShaderNodeValue"); fv.name = "FOCUS"; fv.outputs[0].default_value = 3; cd = N("ShaderNodeCameraData"); z = X(nt, cd.outputs["View Z Depth"]); q = ((z / X(nt, fv.outputs[0])).f('LOGARITHM', 2.718).f('ABSOLUTE') - .25).f('MAXIMUM', 0) * .35; q = q.f('MINIMUM', .28); L(q.o, g.inputs["Roughness"])
    cam = bpy.context.scene.camera
    if cam:
        dr = fv.outputs[0].driver_add("default_value").driver; dr.type = 'SUM'; vr = dr.variables.new(); vr.targets[0].id_type = 'CAMERA'; vr.targets[0].id = cam.data; vr.targets[0].data_path = "dof.focus_distance"
    if milky:
        t = N("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (.85, .92, 1, 1); mx = N("ShaderNodeMixShader"); mx.inputs[0].default_value = milky; L(g.outputs[0], mx.inputs[1]); L(t.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    else: L(g.outputs[0], o.inputs[0])
    return m
def drop_cheap(name="RAIN_Far", alpha=.55):
    """Far drops: see-through, light only from behind (translucent) plus a mirror glint. No refraction bounces."""
    m, nt = _mat(name)
    if not nt: return m
    N, L = nt.nodes.new, nt.links.new; o = N("ShaderNodeOutputMaterial"); t = N("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (.9, .95, 1, 1); g = N("ShaderNodeBsdfGlossy"); g.inputs["Roughness"].default_value = .12
    lw = N("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35; a = N("ShaderNodeMixShader"); L(lw.outputs["Fresnel"], a.inputs[0]); L(t.outputs[0], a.inputs[1]); L(g.outputs[0], a.inputs[2])
    tr = N("ShaderNodeBsdfTransparent"); b = N("ShaderNodeMixShader"); b.inputs[0].default_value = alpha; L(tr.outputs[0], b.inputs[1]); L(a.outputs[0], b.inputs[2]); L(b.outputs[0], o.inputs[0]); return m
def streak_mat(name="RAIN_Streak", alpha=.16):
    m, nt = _mat(name)
    if not nt: return m
    N, L = nt.nodes.new, nt.links.new; o = N("ShaderNodeOutputMaterial"); t = N("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (.95, .97, 1, 1); d = N("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (.5, .55, .6, 1)
    a = N("ShaderNodeMixShader"); a.inputs[0].default_value = .25; L(t.outputs[0], a.inputs[1]); L(d.outputs[0], a.inputs[2]); tr = N("ShaderNodeBsdfTransparent")
    co = N("ShaderNodeTexCoord"); z = sep(nt, co.outputs["Generated"])[2]; e = (z * (1 - z) * 4).f('POWER', .7); lw = N("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .5; f = 1 - X(nt, lw.outputs["Facing"])
    b = N("ShaderNodeMixShader"); oi = N("ShaderNodeObjectInfo"); rd = X(nt, oi.outputs["Random"]); L((e * f * alpha * (.35 + 1.5 * rd * rd)).o, b.inputs[0]); L(tr.outputs[0], b.inputs[1]); L(a.outputs[0], b.inputs[2]); L(b.outputs[0], o.inputs[0]); return m

# ------------------------------------------------------------------ prototypes
def _hidden(name):
    c = bpy.data.collections.get(name)
    if c: return c, False
    c = bpy.data.collections.new(name); return c, True      # not linked to the scene: only used through instancing
def drop_mesh(name, seed=0, seg=20, flat=.8, mat=None):
    """Falling drop: flattened bottom, rounder top (burger / bean), low modes of wobble. Radius 1."""
    r = np.random.RandomState(seed); v = []; f = []; rings = seg // 2; am = r.uniform(-1, 1, 6)
    for i in range(rings + 1):
        th = math.pi * i / rings
        for j in range(seg):
            ph = math.tau * j / seg; z = math.cos(th); s = math.sin(th)
            rad = 1 + .05 * am[0] * (1.5 * z * z - .5) + .07 * am[1] * s * s * math.cos(2 * (ph - am[2] * 3)) + .04 * am[3] * s * math.cos(ph + 3 * am[4]) * z
            zz = z * (flat if z > 0 else flat * (.78 + .06 * am[5])) * (1 - (.10 * (1 - s) ** 2 if z < 0 else 0)); v.append((rad * s * math.cos(ph), rad * s * math.sin(ph), rad * zz))
    for i in range(rings):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg; f.append((a, a + seg, b + seg, b))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.shade_smooth(); o = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    return o
def drop_protos(kind):
    c, new = _hidden("RAIN_drops_" + kind)
    if new:
        m = {"glass": lambda: water_glass("RAIN_Water"), "mid": lambda: water_glass("RAIN_WaterMid", .22), "far": lambda: drop_cheap(), "streak": lambda: streak_mat()}[kind]()
        if kind == "streak":
            v = [(math.cos(a) * s, math.sin(a) * s, z) for z, s in ((-.5, .3), (-.3, 1), (.3, 1), (.5, .3)) for a in (0, math.tau / 5, 2 * math.tau / 5, 3 * math.tau / 5, 4 * math.tau / 5)]
            f = [(i * 5 + j, i * 5 + (j + 1) % 5, i * 5 + 5 + (j + 1) % 5, i * 5 + 5 + j) for i in range(3) for j in range(5)]
            me = bpy.data.meshes.new("RAIN_streak"); me.from_pydata(v, [], f); me.materials.append(m); me.shade_smooth(); o = bpy.data.objects.new("RAIN_streak", me); o.cycles.use_motion_blur = False; c.objects.link(o)
        else:
            seg = {"glass": 48, "mid": 24, "far": 10}[kind]
            for i, fl in enumerate((.72, .80, .88, .93, .97, .84)): c.objects.link(drop_mesh(f"RAIN_drop_{kind}{i}", 11 + i, seg, fl, m))
    return c
def splash_protos():
    """Collection of N_LIFE stages x variants, metres, named so that index = variant * N + stage."""
    c, new = _hidden("RAIN_splash"); z = np.load(os.path.join(ROOT, "work", "RAIN", "protos.npz")); n = int(z["N"]); life = float(z["LIFE"]) * 1e-3; var = sum(1 for k in z.files if k.startswith("v")) // n
    if new:
        m = water_glass("RAIN_Splash", .035)
        for a in range(var):
            for s in range(n):
                v, f = z[f"v{a}_{s}"] * .001, z[f"f{a}_{s}"]; me = bpy.data.meshes.new(f"RAIN_sp{a}_{s:03d}"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel())
                me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3)); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(m); o = bpy.data.objects.new(me.name, me); c.objects.link(o)
    return c, n, life, var

# ------------------------------------------------------------------ geometry nodes carriers
def _carrier(name, pts, attrs=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(pts)); me.vertices.foreach_set("co", np.asarray(pts, 'f4').ravel())
    for k, a in (attrs or {}).items():
        a = np.asarray(a, 'f4'); t = 'FLOAT_VECTOR' if a.ndim == 2 else 'FLOAT'; me.attributes.new(k, t, 'POINT').data.foreach_set("vector" if a.ndim == 2 else "value", a.ravel())
    o = bpy.data.objects.new(name, me); c = bpy.data.collections.get("RAIN") or bpy.data.collections.new("RAIN")
    if c.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(c)
    c.objects.link(o); return o
class GN:
    def __init__(s, o, keys):
        s.o = o; g = s.g = bpy.data.node_groups.new("GN_" + o.name, 'GeometryNodeTree'); g.interface.new_socket("G", in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket("G", in_out='OUTPUT', socket_type='NodeSocketGeometry')
        s.gi = g.nodes.new("NodeGroupInput"); s.go = g.nodes.new("NodeGroupOutput"); tn = g.nodes.new("ShaderNodeValue"); tn.name = "TIME"; s.t = X(g, tn.outputs[0]); _key_time(g, 'nodes["TIME"].outputs[0].default_value', keys)
        m = o.modifiers.new("RAIN", 'NODES'); m.node_group = g
    def n(s, t): return s.g.nodes.new(t)
    def l(s, a, b): s.g.links.new(a.o if isinstance(a, X) else a, b)
    def attr(s, name, v=False):
        n = s.n("GeometryNodeInputNamedAttribute"); n.data_type = 'FLOAT_VECTOR' if v else 'FLOAT'; n.inputs["Name"].default_value = name
        o = next(o for o in n.outputs if o.enabled and o.name == "Attribute"); return sep(s.g, o) if v else X(s.g, o)
    def pos(s): return sep(s.g, s.n("GeometryNodeInputPosition").outputs[0])
    def instance(s, coll, pos, scale, index=None, rot=None, sel=None):
        """scale: X or 3 of them; index: X; rot: (x,y,z) euler; sel: X (0/1)"""
        sp = s.n("GeometryNodeSetPosition"); s.l(s.gi.outputs[0], sp.inputs["Geometry"]); s.g.links.new(vec(s.g, *pos), sp.inputs["Position"])
        si = s.n("GeometryNodeSetID"); s.l(sp.outputs[0], si.inputs["Geometry"]); s.l(s.n("GeometryNodeInputIndex").outputs[0], si.inputs["ID"]); geo = si.outputs[0]
        ci = s.n("GeometryNodeCollectionInfo"); ci.inputs[0].default_value = coll; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
        ip = s.n("GeometryNodeInstanceOnPoints"); s.l(geo, ip.inputs["Points"]); s.l(ci.outputs[0], ip.inputs["Instance"]); ip.inputs["Pick Instance"].default_value = True
        if index is not None: s.l(index, ip.inputs["Instance Index"])
        if sel is not None: s.l(sel, ip.inputs["Selection"])
        s.g.links.new(vec(s.g, *(scale if isinstance(scale, (tuple, list)) else (scale,) * 3)), ip.inputs["Scale"])
        if rot:
            er = s.n("FunctionNodeEulerToRotation"); s.g.links.new(vec(s.g, *rot), er.inputs[0]); s.l(er.outputs[0], ip.inputs["Rotation"])
        s.l(ip.outputs[0], s.go.inputs[0])
    def grow(s, rad, p, px=.55, most=5):
        """Never thinner than px pixels (radius, at 1080p): far fine drops stay visible instead of vanishing below a pixel."""
        c, ax = s.cam(); d = (p[0] - c[0]) * ax[2][0] + (p[1] - c[1]) * ax[2][1] + (p[2] - c[2]) * ax[2][2]; k = 36 / bpy.context.scene.camera.data.lens / 1920 * px
        return rad.f('MAXIMUM', (d * k).f('MINIMUM', rad * most))
    def cam(s):
        """camera position and axes (world)"""
        oi = s.n("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = bpy.context.scene.camera; p = sep(s.g, oi.outputs["Location"])
        ax = []
        for v in ((1, 0, 0), (0, 1, 0), (0, 0, -1)):
            r = s.n("FunctionNodeRotateVector"); r.inputs[0].default_value = v; s.l(oi.outputs["Rotation"], r.inputs[1]); ax.append(sep(s.g, r.outputs[0]))
        return p, ax

# name: (box x,y,z m, count at density 1, radius range mm, kind, forward shift as a fraction of the box)
FIELD = {"near": ((.9, .9, .9), 420, (.7, 2.0), "glass", .45), "mid": ((4.2, 4.2, 4.2), 7000, (.8, 2.1), "mid", .46), "far": ((17, 17, 11), 26000, (1.0, 2.3), "far", .47)}
def field(S, keys, layer, density=1, size=1, wind=(.9, .25), speed=8.0, clear=.12, avoid=(), box=None, count=None, streak=None, seed=0, zmin=0.0, kind=None, kill=None):
    b, n, rr, kd, fs = FIELD[layer]; b = box or b; n = int((count or n) * density); r = np.random.RandomState(zlib.crc32((S.id + layer).encode()) % 100000 + seed); kd = kind or ('far' if .5 * _dt(S) * speed > .008 else kd)          # visibly blurred drops: soft shader, no sparkle noise
    if streak and layer == "near": n = int(n * .10); rr = (.4, .9)
    # natural clumping: every accepted drop needs a low-frequency noise value above a random threshold
    k = 6; w = r.normal(0, 2.2, (k, 3)).round(); w[(w == 0).all(1)] = 1; ph = r.uniform(0, 6.28, k); p = r.rand(n * 4, 3); q = np.sin(p @ w.T * 2 * np.pi + ph).sum(1) / k ** .5
    p = p[r.rand(len(p)) < np.clip(.36 + .42 * q, .03, 1)][:n]; n = len(p); pw = r.rand(n); rad = (rr[0] + (rr[1] - rr[0]) * pw ** 2.2) * 1e-3 * size * np.where(r.rand(n) < .05, r.uniform(1.4, 2.1, n), r.uniform(.55, 1.15, n))
    vz = speed * (.72 + .33 * pw ** 2.2 / 1) ; o = _carrier(f"RAIN_{layer}", p * np.array(b), dict(rad=rad, vz=vz, rnd=r.rand(n), drift=r.normal(0, .10, (n, 3))))
    G = GN(o, keys); g = G.g; P = G.pos(); A = G.attr; vzz, ra, rn, dr = A("vz"), A("rad"), A("rnd"), A("drift", True); cp, ax = G.cam(); fw = ax[2]
    vel = (wind[0] + dr[0], wind[1] + dr[1], vzz * -1); out = []; edge = None
    for i in range(3):
        c0 = cp[i] + fw[i] * (b[i] * fs); lo = c0 - b[i] * .5; rel = (P[i] + vel[i] * G.t - lo) / b[i]; fr = rel.f('FRACT'); out.append(lo + fr * b[i])
        e = ((fr.f('MINIMUM', 1 - fr)) * 40).f('MINIMUM', 1); edge = e if edge is None else edge * e
    d = [out[i] - cp[i] for i in range(3)]; depth = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]; dist = (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]).f('SQRT')
    if not S.scene.camera: S.camera()
    lens = min([k.co[1] for fc in _fcurves(S.scene.camera.data) if fc.data_path == 'lens' for k in fc.keyframe_points] or [S.scene.camera.data.lens]); hx = 18 / min(lens, 400) * 1.25; hy = hx * .68
    u = (d[0] * ax[0][0] + d[1] * ax[0][1] + d[2] * ax[0][2]).f('ABSOLUTE'); v = (d[0] * ax[1][0] + d[1] * ax[1][1] + d[2] * ax[1][2]).f('ABSOLUTE'); m = .04 + (.25 if streak else 0)
    if isinstance(clear, dict):                                                # keyed lens clearance {frame: m}, e.g. to empty the near field during a rack
        cn = g.nodes.new("ShaderNodeValue"); cn.name = "CLEAR"; [(setattr(cn.outputs[0], "default_value", v_), cn.outputs[0].keyframe_insert("default_value", frame=f_)) for f_, v_ in sorted(clear.items())]; clear = X(g, cn.outputs[0])
        for fc in _fcurves(g):
            if '"CLEAR"' in fc.data_path:
                for k_ in fc.keyframe_points: k_.interpolation = 'LINEAR'
        edge = edge * ((depth - clear) * 12).f('MAXIMUM', 0).f('MINIMUM', 1)
    sel = depth.gt(clear) * dist.gt(clear) * u.lt(depth * hx + m) * v.lt(depth * hy + m) * out[2].gt(zmin) if not S.info.get("zoom") else depth.gt(clear) * out[2].gt(zmin)
    for (ax_, ay_, az_), R in avoid: sel = sel * ((out[0] - ax_) * (out[0] - ax_) + (out[1] - ay_) * (out[1] - ay_) + (out[2] - az_) * (out[2] - az_)).gt(R * R)
    if streak:
        tilt = (math.atan2(wind[1], speed), -math.atan2(wind[0], speed)); rs = G.grow(ra * .42, out, .42, 3) * (.65 + .75 * (rn * 13.7).f('FRACT')); G.instance(drop_protos("streak"), out, (rs * edge, rs * edge, vzz * streak * edge * (.45 + 1.1 * (rn * 5.3).f('FRACT'))), None, (tilt[0], tilt[1], 0.0), sel)
    else:
        w = (G.t * (2 * math.pi) * (.12 / (ra * 1000 + .3)).f('POWER', 1.0) * 190 + rn * 40).f('SINE') * .055       # surface-tension wobble: small drops ring faster
        ra2 = G.grow(ra, out, .6, 2.2) * (.75 + .5 * (rn * 13.7).f('FRACT')); sx = ra2 * edge * (1 - w); G.instance(drop_protos(kd), out, (sx, sx, ra2 * edge * (1 + w * 2)), (rn * 6).f('FLOOR'), (dr[0] * 1.6, dr[1] * 1.6, rn * 6.28), sel)
    return o

def splashes(S, keys, region, density=1, size=1, layers=range(6)):
    """Crown -> collapse -> rebound jet -> pinched droplet, on exactly the points where the ripple rings start."""
    c, N, life, var = splash_protos(); x0, x1, y0, y1 = region; pts = []
    for li in layers:
        L = LAYERS[li][0]; c_, s_ = math.cos(ROT[li]), math.sin(ROT[li]); co = np.array([(x, y) for x in (x0, x1) for y in (y0, y1)]); uu = (co[:, 0] * c_ + co[:, 1] * s_) / L; vv = (co[:, 1] * c_ - co[:, 0] * s_) / L
        gx, gy = np.meshgrid(np.arange(math.floor(uu.min()), math.ceil(uu.max()) + 1), np.arange(math.floor(vv.min()), math.ceil(vv.max())), indexing='ij'); q = np.stack([gx, gy, np.full(gx.shape, li)], -1).reshape(-1, 3)
        wx = ((q[:, 0]) * c_ - (q[:, 1] + .5) * s_) * L; wy = ((q[:, 0]) * s_ + (q[:, 1] + .5) * c_) * L; pts.append(q[(wx > x0 - L) & (wx < x1 + L) & (wy > y0 - L) & (wy < y1 + L)])
    out = []
    for li, p in zip(layers, pts):
        if not len(p): continue
        L, Pd, _, _ = LAYERS[li]; o = _carrier(f"RAIN_splash{li}", p); G = GN(o, keys); g = G.g; iu, iv, _ = G.pos(); a, cx, cy, rnd, mask = cell(g, iu.f('ROUND'), iv.f('ROUND'), li, G.t)
        sc = (rnd.f('POWER', 1.6) * 1.0 + .38) * size * (1.0 if li < 3 else .72); a = a / (rnd * .5 + .75); r2 = X(g, white(g, iu + .4, iv + .2, li + .9, rnd)[0])
        st = (a / life * N).f('FLOOR').f('MINIMUM', N - 1); idx = (r2 * var).f('FLOOR') * N + st
        ca, sa = math.cos(ROT[li]), math.sin(ROT[li]); U = (iu.f('ROUND') + cx - X(g, white(g, iv.f('ROUND') + .3, li + .6, .7)[0])) * L; V = (iv.f('ROUND') + cy) * L
        G.instance(c, (U * ca - V * sa, U * sa + V * ca, .0002), sc, idx, ((rnd * 57).f('SINE') * .13, (r2 * 41).f('SINE') * .13, r2 * 97), (a.lt(.027) + a.lt(life) * (r2 * 7.3).f('FRACT').lt(.55)).f('MINIMUM', 1) * mask.lt(density))   # only half of the hits throw a jet; out.append(o)
    return out

def _samples(objs, n, up=.25, seed=1, box=None):
    """Random points on up-facing evaluated surfaces: positions, normals"""
    dg = bpy.context.evaluated_depsgraph_get(); T = []; Nn = []; A = []
    for o in objs:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        if not me or not len(me.polygons): continue
        me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get("co", co); M = np.array(e.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        t = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get("vertices", t); tr = co[t.reshape(-1, 3)]; e.to_mesh_clear(); nn = np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0]); ar = np.linalg.norm(nn, axis=1) + 1e-12; nn /= ar[:, None]
        w = ar * np.clip(nn[:, 2] - up, 0, 1)
        if box is not None: ce = tr.mean(1); w *= ((ce > np.array(box[0])) & (ce < np.array(box[1]))).all(1)
        k = w > 0; T.append(tr[k]); Nn.append(nn[k]); A.append(w[k])
    if not A or not sum(map(len, A)): return np.zeros((0, 3)), np.zeros((0, 3))
    T = np.concatenate(T); Nn = np.concatenate(Nn); A = np.concatenate(A); r = np.random.RandomState(seed); i = r.choice(len(A), n, p=A / A.sum()); a, b = r.rand(2, n); s = a + b > 1; a[s] = 1 - a[s]; b[s] = 1 - b[s]
    P = T[i, 0] + (T[i, 1] - T[i, 0]) * a[:, None] + (T[i, 2] - T[i, 0]) * b[:, None]
    from mathutils.bvhtree import BVHTree                                                     # only what the sky can see (outer shells), so nothing sprays inside the armour
    bv = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist()); k = np.array([bv.ray_cast(Vector(p + np.array([.0, 0, .004])), Vector((0, 0, 1)))[0] is None for p in P]); return P[k], Nn[i][k]

def impacts(S, keys, objs, hits=1400, dots=11, size=1.8, spread=1, life=.075, up=.2, seed=3, box=None):
    """The halo: every hit throws a ring of fine dots off the surface. hits = running at once over the whole object list."""
    P, Nn = _samples(objs, int(hits * 1.6), up, seed, box); P, Nn = P[:hits], Nn[:hits]; n = len(P)
    if not n: S.warn("impacts: no up-facing surface found"); return None
    r = np.random.RandomState(seed); m = n * dots; i = np.repeat(np.arange(n), dots); az = r.uniform(0, 6.28, m); el = r.uniform(.12, 1.25, m) ** 1.0; sp = r.gamma(2.2, .34, m).clip(.12, 2.3) * spread * r.uniform(.6, 1.3, n)[i]
    N_ = Nn[i]; t1 = np.cross(N_, [0.31, .95, .02]); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(N_, t1); V = (np.cos(az)[:, None] * t1 + np.sin(az)[:, None] * t2) * np.cos(el)[:, None] + N_ * np.sin(el)[:, None]; V *= sp[:, None]
    rad = (.11 + .30 * r.rand(m) ** 3.0) * 1e-3 * size * np.clip(1.3 - .25 * sp, .5, 1.2)
    o = _carrier("RAIN_impacts", P[i] + N_ * .0008, dict(vel=V, rad=rad, ph=r.rand(n)[i], per=(life * r.uniform(1.1, 2.6, n))[i], lf=life * r.uniform(.45, 1, m), rnd=r.rand(m))); G = GN(o, keys); A = G.attr; p = G.pos(); v = A("vel", True); per = A("per")
    a = (G.t / per + A("ph")).f('FRACT') * per; k = (1 - (a * -14.0).f('EXPONENT')) / 14.0; q = a / A("lf")                       # air drag on fine drops
    pp = (p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k - a * a * 3.2)
    G.instance(drop_protos("far"), pp, G.grow(A("rad"), pp) * (q * 14).f('MINIMUM', 1) * (1 - q * q).f('MAXIMUM', 0), (A("rnd") * 6).f('FLOOR'), None, q.lt(1)); return o

def edge_points(objs, n=40, r=.05, zmin=.15, seed=4):
    """Lowest points of hanging edges (skirt plates, sode, elbows, blade): where water gathers and drips. World positions."""
    from mathutils.kdtree import KDTree
    dg = bpy.context.evaluated_depsgraph_get(); V = []; rs = np.random.RandomState(seed)
    for o in objs:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        if not me or not len(me.vertices): continue
        co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get("co", co); e.to_mesh_clear(); co = co.reshape(-1, 3); co = co[rs.permutation(len(co))[:6000]]; M = np.array(o.evaluated_get(dg).matrix_world); V.append(co @ M[:3, :3].T + M[:3, 3])
    if not V: return []
    V = np.concatenate(V); V = V[V[:, 2] > zmin]; V = V[rs.permutation(len(V))[:60000]]; kd = KDTree(len(V))
    for i, v in enumerate(V): kd.insert(v, i)
    kd.balance(); out = []
    for i in rs.permutation(len(V))[:n * 220]:
        q = V[i]; near = [V[j] for _, j, _ in kd.find_range(q, r)]
        if min(c[2] for c in near) >= q[2] - 1e-4 and all((q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 > (r * .7) ** 2 for c in out):
            out.append(tuple(map(float, q)))
            if len(out) >= n: break
    return out

def drips(S, keys, points, period=.9, size=1, seed=5, hang=.55):
    """points: [(x,y,z), ...] edges where water gathers: a drop swells, hangs, lets go and falls (real physics)."""
    r = np.random.RandomState(seed); n = len(points); o = _carrier("RAIN_drips", points, dict(ph=r.rand(n), per=period * r.uniform(.7, 1.8, n), rad=r.uniform(1.6, 2.4, n) * 1e-3 * size, rnd=r.rand(n))); G = GN(o, keys); A = G.attr; p = G.pos(); per = A("per")
    a = (G.t / per + A("ph")).f('FRACT'); g_ = (a / hang).f('MINIMUM', 1); f = ((a - hang) * per).f('MAXIMUM', 0); z = p[2] - A("rad") * g_ * .9 - f * f * 4.9
    G.instance(drop_protos("glass"), (p[0], p[1], z), (A("rad") * g_.f('POWER', .4), A("rad") * g_.f('POWER', .4), A("rad") * g_.f('POWER', .4) * (1.25 - (f * 30).f('MINIMUM', 1) * .2)), (A("rnd") * 6).f('FLOOR'), None, z.gt(0)); return o

def rain(S, density=1, size=1, layers=("near", "mid", "far"), wind=(.9, .25), speed=8.0, clear=.12, avoid=(), time=None, splash=(-7, 7, -4, 9), splash_density=1, splash_size=1,
         impact=None, hits=1400, impact_kw=None, drip=None, streak=None, near=None, mid=None, far=None, zmin=0.0):
    """Call after S.camera().  density / size: multipliers (size 1.5-2 in wide shots).  layers: subset of near (0-0.9 m, bokeh), mid (0-4 m), far (to 17 m).
    near/mid/far = dict of overrides for that layer (count, box, size, density, wind, ...).  clear: nothing closer to the lens than this (m), or {frame: m} keyed.
    avoid=[((x,y,z), radius)]: keep empty.  time={frame: real seconds}: speed ramp instead of S.slow.  streak=True/False forces streaks (default: when S.slow < 4).
    splash=(x0,x1,y0,y1) region of crowns on the water, None = off.  impact=[collections or objects]: rain bursting on them, hits = how many at once.
    drip=[(x,y,z),...] points where drops hang and fall, or drip=[collections]: finds hanging edges itself.   Returns dict of objects."""
    if not S.scene.camera: S.camera()
    keys = time_keys(S, time); out = {}; st = (_dt(S) > .012 and not time) if streak is None else streak; ln = (.5 * _dt(S) if _dt(S) > .012 else .5 / 24) if st else None
    for l in layers:
        kw = dict(density=density, size=size, wind=wind, speed=speed, clear=clear, avoid=avoid, streak=ln, zmin=zmin); kw.update({"near": near, "mid": mid, "far": far}[l] or {}); out[l] = field(S, keys, l, **kw)
    key_ripples(S, keys)
    if splash: out["splash"] = splashes(S, keys, splash, splash_density, splash_size)
    if impact:
        ob = S.objs(impact) if hasattr(S, "objs") else impact; out["impact"] = impacts(S, keys, ob, hits, **(impact_kw or {}))
    if drip:
        if not isinstance(drip[0], (tuple, list, Vector)) or len(drip[0]) != 3 or not isinstance(drip[0][0], (int, float)): drip = edge_points(S.objs(drip) if hasattr(S, "objs") else drip)
        if drip: out["drip"] = drips(S, keys, drip)
    return out
