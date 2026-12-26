r"""PORTAL: the water that joins every world of Raindrop Worlds. Owner: window.

HOW TO USE
    import sys; sys.path.append(r"{{FOLDER}}\shared"); import portal

OLD WORLD (the one with the exit drop). X = crossing frame = first frame of the next world (421, 691, ...):
    drop = portal.add_exit(X, center, radius, cam)        # center = world position, radius in your units
    # your camera for f in X-45 .. X-1:  position = center - view_dir * portal.distance(f, X, radius)
    # or let the library key it:         portal.key_approach(cam, X, center, radius, view_dir, up)
    Lens effect, spin upright, wobble, reflections and the easing to the exact plate are automatic.
    Before X-45 the drop is a normal lens drop that already holds the next world (first plate).
    Lens must be 24 mm / sensor 36 / fit AUTO in X-45 .. X+15. clip_start <= radius*0.02.

NEW WORLD (the one we dive into):
    portal.add_burst(cam, X, scale=0.2)   # the skin breaks open around the lens, frames X-9 .. X+10, parented to YOUR camera.
                                          # It is in your plates, so the join stays seamless. scale = distance of the skin
                                          # from the lens in your units (keep it nearer than anything else you have).

OTHER SHAPES (kaleido's open end, the cornea):
    portal.plate_material(X)              # material: emits the plate in window coordinates, on any mesh
    portal.plate_group(X)                 # node group: input Vector (plate uv 0..1), output Color (already exposure-corrected)

PLATES   plates\<new world>\p_####.exr (scene-linear, best) or .png. While they are missing, coloured test plates are used.
    portal.refresh(world=None)            # run.py calls this after loading a .blend: picks real or test plates, sets the exposure gain

TEST PLATES   blender -b --python shared/portal.py -- testplates
"""
import bpy, math, os, sys, random
from mathutils import Vector, Matrix, noise as mnoise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else r"{{FOLDER}}"
CROSS = {136: "insideout", 421: "seawall", 691: "dewstring", 961: "frozenrain", 1261: "kaleido", 1471: "eye", 1801: "window"}
OLD = {136: "window", 421: "insideout", 691: "seawall", 961: "dewstring", 1261: "frozenrain", 1471: "kaleido", 1801: "eye"}
HX, HY = .6, .75     # half width / half height of the picture in tan units (24 mm, 36 mm sensor on the tall side)

# ---------------------------------------------------------------- small node language
class E:
    """expression on node sockets: E + E, E * 2, ... works in shader and geometry trees"""
    def __init__(s, nt, sock): s.nt, s.s = nt, sock
    def _m(s, op, *a, clamp=False):
        n = s.nt.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((s,)+a): put(s.nt, v, n.inputs[i])
        return E(s.nt, n.outputs[0])
    def __add__(s, o): return s._m("ADD", o)
    __radd__ = __add__
    def __sub__(s, o): return s._m("SUBTRACT", o)
    def __rsub__(s, o): return (s*-1)+o
    def __mul__(s, o): return s._m("MULTIPLY", o)
    __rmul__ = __mul__
    def __truediv__(s, o): return s._m("DIVIDE", o)
    def __pow__(s, o): return s._m("POWER", o)
    def __neg__(s): return s*-1
    def sin(s): return s._m("SINE")
    def cos(s): return s._m("COSINE")
    def tan(s): return s._m("TANGENT")
    def asin(s): return s._m("ARCSINE")
    def sqrt(s): return s._m("SQRT")
    def abs(s): return s._m("ABSOLUTE")
    def exp(s): return s._m("EXPONENT")
    def max(s, o): return s._m("MAXIMUM", o)
    def min(s, o): return s._m("MINIMUM", o)
    def clamp(s): return s._m("ADD", 0, clamp=True)
    def gt(s, o): return s._m("GREATER_THAN", o)
    def step(s, a, b, x=0., y=1., kind="SMOOTHSTEP"):
        n = s.nt.nodes.new("ShaderNodeMapRange"); n.interpolation_type = kind; put(s.nt, s, n.inputs[0])
        for i, v in enumerate((a, b, x, y)): put(s.nt, v, n.inputs[i+1])
        return E(s.nt, n.outputs[0])
def put(nt, v, sock):
    if isinstance(v, E): nt.links.new(v.s, sock)
    elif isinstance(v, bpy.types.NodeSocket): nt.links.new(v, sock)
    else: sock.default_value = v
def node(nt, kind, inputs=None, **props):
    n = nt.nodes.new(kind)
    for k, v in props.items(): setattr(n, k, v)
    for k, v in (inputs or {}).items(): put(nt, v, n.inputs[k])
    return n
def out(n, k=0): return E(n.id_data, n.outputs[k])
def xyz(nt, v):
    n = node(nt, "ShaderNodeSeparateXYZ", {0: v}); return [out(n, i) for i in range(3)]
def vec(nt, x, y, z=0.): return out(node(nt, "ShaderNodeCombineXYZ", {0: x, 1: y, 2: z}))
def vm(nt, op, *a, o=0):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = op
    for i, v in enumerate(a):
        if op == "SCALE" and i == 1: put(nt, v, n.inputs["Scale"])
        else: put(nt, v, n.inputs[i])
    return E(nt, n.outputs[o])
def keyed(nt, name, keys, interp="BEZIER"):
    """a Value node with keyframes [(frame, value), ...]"""
    n = nt.nodes.new("ShaderNodeValue"); n.name = n.label = name
    for f, v in keys: n.outputs[0].default_value = v; n.outputs[0].keyframe_insert("default_value", frame=f)
    set_interp(nt, interp, 'nodes["%s"]' % name); return E(nt, n.outputs[0])
def fcurves(idb):
    a = idb.animation_data and idb.animation_data.action
    if not a: return []
    if hasattr(a, "layers") and len(a.layers): return [c for l in a.layers for st in l.strips for b in st.channelbags for c in b.fcurves]
    return list(getattr(a, "fcurves", []))
def set_interp(idb, interp, path=""):
    for c in fcurves(idb):
        if path in c.data_path:
            for k in c.keyframe_points:
                k.interpolation = interp
                if interp == "BEZIER": k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
            c.update()

# ---------------------------------------------------------------- timing of the contract
def _ease(x): x = min(1, max(0, x)); return x*x*(3-2*x)
_COV = [(-60, .06), (-45, .12), (-32, .24), (-20, .45), (-12, .80), (-8, 1.12), (-4, 1.75), (-1, 2.6)]
def coverage(f, X):
    """diameter of the drop / frame width (contract: .12 at X-45, .45 at X-20, everything from X-4)"""
    t = f-X; P = _COV
    if t <= P[0][0]: return P[0][1]*math.exp((t-P[0][0])*.045)
    if t >= P[-1][0]: return P[-1][1]
    i = max(k for k in range(len(P)) if P[k][0] <= t); L = [(a, math.log(b)) for a, b in P]
    def slope(k):
        if k == 0: return (L[1][1]-L[0][1])/(L[1][0]-L[0][0])
        if k == len(L)-1: return (L[-1][1]-L[-2][1])/(L[-1][0]-L[-2][0])
        return (L[k+1][1]-L[k-1][1])/(L[k+1][0]-L[k-1][0])
    a, b = L[i], L[i+1]; h = b[0]-a[0]; u = (t-a[0])/h; m0, m1 = slope(i)*h, slope(i+1)*h
    return math.exp((2*u**3-3*u*u+1)*a[1]+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b[1]+(u**3-u*u)*m1)
def distance(f, X, radius):
    """camera to drop centre so that the drop has its contract size at frame f (works for f < X-45 too)"""
    t = coverage(f, X)*HX; return radius*math.sqrt(1+1/(t*t))
def key_approach(cam, X, center, radius, view_dir, up=(0, 0, 1), start=None):
    c = Vector(center); d = Vector(view_dir).normalized(); z = -d; x = Vector(up).cross(z).normalized(); y = z.cross(x)
    R = Matrix((x, y, z)).transposed(); cam.rotation_mode = "QUATERNION"; q = R.to_quaternion()
    for f in range(start or X-45, X+1):
        cam.location = c-d*distance(f, X, radius); cam.rotation_quaternion = q
        cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
    for o in fcurves(cam):
        for k in o.keyframe_points: k.interpolation = "LINEAR"

# ---------------------------------------------------------------- plates
def _usable(d, X, ext):
    a = X-45; return all(os.path.exists(os.path.join(d, "p_%04d.%s" % (f, ext))) for f in range(a, X))
def plate_path(X):
    w = CROSS[X]; base = os.path.join(ROOT, "plates")
    for d, kind in ((os.path.join(base, w), "real"), (os.path.join(base, "_test", w), "test")):
        for e in ("exr", "png"):
            if _usable(d, X, e): return os.path.join(d, "p_%04d.%s" % (X-45, e)), kind
    return os.path.join(base, "_test", w, "p_%04d.exr" % (X-45)), "MISSING"
def _gain(X, kind, old=None):
    """[(frame, strength)]: cancels the exposure difference between the two worlds (look.py may key exposures)"""
    if kind != "real": return [(X, 1.)]
    try:
        import look; fs = (X-45, X-30, X-15, X-1); return [(f, look.plate_gain(CROSS[X], CROSS[X], f)*2.**(look.exposure(CROSS[X], f)-look.exposure(old or OLD[X], f))) for f in fs]
    except Exception as e: print("PORTAL gain", e); return [(X, 1.)]
def plate_group(X):
    name = "PORTAL_plate_%d" % X; g = bpy.data.node_groups.get(name)
    if g: return g
    g = bpy.data.node_groups.new(name, "ShaderNodeTree"); g["portal_X"] = X
    g.interface.new_socket("Vector", in_out="INPUT", socket_type="NodeSocketVector"); g.interface.new_socket("Color", in_out="OUTPUT", socket_type="NodeSocketColor")
    i = node(g, "NodeGroupInput"); t = node(g, "ShaderNodeTexImage", interpolation="Closest", extension="MIRROR"); t.name = "plate"
    im = bpy.data.images.new("PORTAL_img_%d" % X, 4, 4); im.source = "SEQUENCE"; im["portal_X"] = X; t.image = im
    u = t.image_user; u.frame_start = X-45; u.frame_duration = 45; u.use_auto_refresh = True; u.use_cyclic = False
    for f, v in ((X-46, X-45), (X-45, X-46)): u.frame_offset = v; u.keyframe_insert("frame_offset", frame=f)     # hold the first plate before X-45
    set_interp(g, "CONSTANT")
    g.links.new(i.outputs[0], t.inputs[0])
    k = node(g, "ShaderNodeValue"); k.name = "gain"; k.outputs[0].default_value = 1
    o = node(g, "NodeGroupOutput"); put(g, vm(g, "SCALE", t.outputs[0], out(k)), o.inputs[0])
    _point(g); return g
def _point(g):
    X = g["portal_X"]; p, kind = plate_path(X); im = g.nodes["plate"].image; im.source = "SEQUENCE"; im.filepath = p
    try: im.colorspace_settings.name = "Linear Rec.709" if p.endswith("exr") else "AgX Base sRGB"
    except TypeError as e: print("PORTAL colourspace", e)
    k = _gain(X, kind); so = g.nodes["gain"].outputs[0]
    for c in [c for c in fcurves(g) if '"gain"' in c.data_path]: so.keyframe_delete("default_value", index=-1) if False else [c.keyframe_points.remove(q) for q in reversed(c.keyframe_points)]
    so.default_value = k[-1][1]
    if len({round(v, 5) for _, v in k}) > 1:
        for f, v in k: so.default_value = v; so.keyframe_insert("default_value", frame=f)
    print("PORTAL plates for %d: %s (%s) gain %s" % (X, p, kind, ["%.3f" % v for _, v in k]), flush=True)
def refresh(world=None):
    """re-point every plate in the open .blend at the best files on disk (call after loading)"""
    n = 0
    for g in bpy.data.node_groups:
        if "portal_X" in g: _point(g); n += 1
    return n
def _plate(nt, X, uv):
    n = nt.nodes.new("ShaderNodeGroup"); n.node_tree = plate_group(X); put(nt, uv, n.inputs[0]); return out(n)
def plate_material(X, strength=1.):
    m = bpy.data.materials.new("PORTAL_flat_%d" % X); nt = m.node_tree if m.node_tree else None
    if nt is None: m.use_nodes = True; nt = m.node_tree
    nt.nodes.clear(); tc = node(nt, "ShaderNodeTexCoord")
    e = node(nt, "ShaderNodeEmission", {0: _plate(nt, X, tc.outputs["Window"]), 1: strength}); o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o.inputs[0])
    m.cycles.emission_sampling = "NONE"; return m

# ---------------------------------------------------------------- the exit drop
def lens_uv(nt, spin, flat=None, zoom=1.):
    """uv of the world seen through a ball of water: uses the real surface normal, so every wobble bends the picture"""
    geo = node(nt, "ShaderNodeNewGeometry"); tr = lambda v, k: out(node(nt, "ShaderNodeVectorTransform", {0: v}, vector_type=k, convert_from="WORLD", convert_to="CAMERA"))
    N, I = tr(geo.outputs["Normal"], "NORMAL"), tr(geo.outputs["Incoming"], "VECTOR")
    N, I = vm(nt, "NORMALIZE", N), vm(nt, "NORMALIZE", I)
    d = vm(nt, "DOT_PRODUCT", N, I, o=1); p = vm(nt, "SUBTRACT", N, vm(nt, "SCALE", I, d)); x, y, _ = xyz(nt, p)
    t = (x*x+y*y).sqrt().min(.9995)                                       # 0 centre .. 1 silhouette
    dev = (t.asin()-(t/1.33).asin())*2*(.505*zoom)                         # ball lens deviation, squeezed so the whole plate fits
    k = dev.tan()/t.max(1e-4); c, s = spin.cos(), spin.sin()
    fx, fy = (x*c-y*s)*k, (x*s+y*c)*k
    uv = vec(nt, fx/(2*HX)+.5, fy/(2*HY)+.5)
    if flat is not None:
        w = node(nt, "ShaderNodeTexCoord").outputs["Window"]
        uv = out(node(nt, "ShaderNodeMix", {0: flat, 4: uv, 5: w}, data_type="VECTOR", clamp_factor=True), 1)
    return uv, t, (x, y), d

def drop_material(X, light=(-.5, .7), rim_color=(1, 1, 1)):
    m = bpy.data.materials.new("PORTAL_drop_%d" % X)
    if m.node_tree is None: m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); L = Vector(light).normalized()
    spin = keyed(nt, "spin", [(X-40, math.pi), (X-24, math.pi*.62), (X-13, -.10), (X-8, .025), (X-4, 0)])
    flat = keyed(nt, "flat", [(X-34, 0), (X-20, .12), (X-10, .72), (X-4, 1)])
    surf = keyed(nt, "surf", [(X-9, 1), (X-2, 0)])
    uv, t, (x, y), d = lens_uv(nt, spin, flat); col = _plate(nt, X, uv)
    edge = 1-t.step(.66, .985)*surf*.93                                    # dark edge of real drops
    side = ((x*-L.x+y*-L.y)/t.max(1e-4)).max(0)**3                          # caustic crescent, opposite the light
    cres = t.step(.70, .90)*(1-t.step(.92, .985))*side*surf
    e1 = node(nt, "ShaderNodeEmission", {0: col, 1: edge+cres*2.2}); e2 = node(nt, "ShaderNodeEmission", {0: (*rim_color, 1), 1: cres*.5})
    a = node(nt, "ShaderNodeAddShader"); nt.links.new(e1.outputs[0], a.inputs[0]); nt.links.new(e2.outputs[0], a.inputs[1])
    rf = node(nt, "ShaderNodeBsdfRefraction", {"Color": (1, 1, 1, 1), "Roughness": 0, "IOR": 1.33})
    m1 = node(nt, "ShaderNodeMixShader", {0: t.step(.88, .97)*surf*.75}); nt.links.new(a.outputs[0], m1.inputs[1]); nt.links.new(rf.outputs[0], m1.inputs[2])
    gl = node(nt, "ShaderNodeBsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0}); fr = node(nt, "ShaderNodeFresnel", {"IOR": 1.33})
    front = 1-out(node(nt, "ShaderNodeNewGeometry"), "Backfacing")
    m2 = node(nt, "ShaderNodeMixShader", {0: out(fr)*surf*front}); nt.links.new(m1.outputs[0], m2.inputs[1]); nt.links.new(gl.outputs[0], m2.inputs[2])
    o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(m2.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m

def _ico(name, sub):
    import bmesh
    me = bpy.data.meshes.new(name); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); b.to_mesh(me); b.free()
    me.shade_smooth(); return me
def geo_tree(name):
    g = bpy.data.node_groups.new(name, "GeometryNodeTree"); g.is_modifier = True
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    return g, node(g, "NodeGroupInput"), node(g, "NodeGroupOutput")
def frame_value(g): return out(node(g, "GeometryNodeInputSceneTime"), "Frame")
def wobble_tree(name, amp_keys, speed=1.):
    """a ball of water that rings in its real modes (l = 2, 3, 4), amplitude keyed"""
    g, gi, go = geo_tree(name); f = frame_value(g)*speed; amp = keyed(g, "amp", amp_keys)
    p = out(node(g, "GeometryNodeInputPosition")); n = vm(g, "NORMALIZE", p); x, y, z = xyz(g, n)
    m2 = (z*z*1.5-.5)*(f*.42).sin(); m2b = (x*x-y*y)*(f*.37+1.3).sin()*.8; m3 = (z*(z*z*5-3)*.5)*(f*.73+.4).sin()*.45; m3b = x*y*z*3*(f*.81).sin()*.6
    m4 = (x*x*x*x+y*y*y*y+z*z*z*z-.6)*(f*1.13+2).sin()*.9
    s = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], s.inputs[0]); put(g, vm(g, "SCALE", p, 1+amp*(m2+m2b+m3+m3b+m4)), s.inputs["Position"])
    g.links.new(s.outputs[0], go.inputs[0]); return g

def add_exit(X, center, radius, cam=None, light=(-.5, .7), wobble=.035, collection=None):
    """the exit drop of the old world. cam only gets checked. light = screen direction the main light comes from"""
    me = _ico("PORTAL_drop_%d" % X, 7); o = bpy.data.objects.new("PORTAL_drop_%d" % X, me); o.location = center; o.scale = (radius,)*3
    (collection or bpy.context.scene.collection).objects.link(o); me.materials.append(drop_material(X, light)); o["portal_X"] = X
    md = o.modifiers.new("wobble", "NODES"); w = wobble
    md.node_group = wobble_tree("PORTAL_wobble_%d" % X, [(X-60, w), (X-26, w*.8), (X-16, w*2.), (X-7, w*1.1), (X-3, 0)])
    o.visible_shadow = False
    for f, h in ((X-1, False), (X, True)):
        o.hide_render = o.hide_viewport = h; o.keyframe_insert("hide_render", frame=f); o.keyframe_insert("hide_viewport", frame=f)
    if cam and cam.type == "CAMERA" and cam.data.clip_start > radius*.05: print("PORTAL WARNING: clip_start %.4f is too big for a drop of radius %.4f" % (cam.data.clip_start, radius))
    return o

# ---------------------------------------------------------------- the burst: the skin breaks open around the lens (NEW world)
def water_material(name="PORTAL_water", tint=(1, 1, 1)):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    if m.node_tree is None: m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); g = node(nt, "ShaderNodeBsdfGlass", {"Color": (*tint, 1), "Roughness": 0, "IOR": 1.33}); lp = node(nt, "ShaderNodeLightPath")
    tr = node(nt, "ShaderNodeBsdfTransparent"); mx = node(nt, "ShaderNodeMixShader", {0: lp.outputs["Is Shadow Ray"]}); nt.links.new(g.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0]); return m

def add_burst(cam, X, scale=.2, drops=170, seed=1, collection=None):
    col = collection or bpy.context.scene.collection; rnd = random.Random(seed+X); M, N = 90, 384
    # closed sheet: front rows then back rows, attribute s = 0 at the rim .. 1 far outside; side = +1 / -1
    vs, fs, S, A, D = [], [], [], [], []
    for side in (1, -1):
        for i in range(M):
            s = (i/(M-1))**1.8
            for j in range(N): vs.append((0, 0, 0)); S.append(s); A.append(j/N*2*math.pi); D.append(side)
    idx = lambda b, i, j: b*M*N+i*N+j % N
    for i in range(M-1):
        for j in range(N):
            fs.append((idx(0, i, j), idx(0, i+1, j), idx(0, i+1, j+1), idx(0, i, j+1))); fs.append((idx(1, i, j), idx(1, i, j+1), idx(1, i+1, j+1), idx(1, i+1, j)))
    for j in range(N):
        fs.append((idx(0, 0, j), idx(0, 0, j+1), idx(1, 0, j+1), idx(1, 0, j))); fs.append((idx(0, M-1, j), idx(1, M-1, j), idx(1, M-1, j+1), idx(0, M-1, j+1)))
    me = bpy.data.meshes.new("PORTAL_skin_%d" % X); me.from_pydata(vs, [], fs); me.shade_smooth()
    for n, v in (("s", S), ("a", A), ("side", D)): me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", v)
    o = bpy.data.objects.new("PORTAL_skin_%d" % X, me); col.objects.link(o); me.materials.append(water_material())
    g, gi, go = geo_tree("PORTAL_skin_%d" % X); at = lambda n: out(node(g, "GeometryNodeInputNamedAttribute", {"Name": n}, data_type="FLOAT"))
    s, a, side = at("s"), at("a"), at("side"); f = frame_value(g)
    r0 = keyed(g, "hole", [(X-4, .0), (X-3, .035), (X-1, .20), (X+1, .52), (X+4, 1.05), (X+7, 1.7)], "LINEAR")
    nz = lambda k, w, sc: out(node(g, "ShaderNodeTexNoise", {"Vector": vec(g, a.cos()*sc, a.sin()*sc, f*w+k), "Detail": 0., "Scale": 1.}), 0)-.5
    rh = r0*(1+nz(0, .05, 1.0)*.75+nz(9, .08, 2.6)*.22); bead = (r0*.16).min(.07)*(1+nz(4, .04, 3.4)*1.5).max(.3)
    amp = keyed(g, "ripple", [(X-9, 0), (X-4, 1.), (X+3, .7), (X+8, .2)])
    r = rh+s*(2.6-rh); q = r-rh                                              # q = distance from the rim
    u = (q/bead.max(1e-4)).min(1); rim = bead*(1-(1-u)*(1-u)).max(0).sqrt()*(1-(q/bead.max(1e-4)).step(1, 3.2)*.93)
    wave = ((r*26-f*1.5).sin()*.010+(r*11-f*.8+a*3).sin()*.012)*amp*(1-(r*.4).min(1)*.5)
    th = rim+wave*side.max(0)*(q/bead.max(1e-4)).step(.5, 3)
    z = th*side-1
    st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, vec(g, r*a.cos(), r*a.sin(), z), st.inputs["Position"]); g.links.new(st.outputs[0], go.inputs[0])
    o.modifiers.new("skin", "NODES").node_group = g; o.parent = cam; o.scale = (scale,)*3; obs = [o]
    # flying beads: one mesh of many little spheres, moved by frame
    b = _ico("tmp", 3); bv = [v.co.copy() for v in b.vertices]; bf = [tuple(p.vertices) for p in b.polygons]; bpy.data.meshes.remove(b)
    vs, fs, C, V, W, T0 = [], [], [], [], [], []
    for k in range(drops):
        an = rnd.uniform(0, 2*math.pi); r1 = rnd.choice([.006, .009, .014, .022, .034])*rnd.uniform(.7, 1.2); sp = rnd.uniform(.12, .30); up = rnd.uniform(-.05, .11); t0 = rnd.uniform(-3, 2.5); rs = .04+.17*max(0, t0+3)
        e = Vector((rnd.uniform(.8, 1.2), rnd.uniform(.8, 1.2), 1)); n0 = len(vs)
        for v in bv: vs.append((v.x*r1*e.x, v.y*r1*e.y, v.z*r1)); C.append((math.cos(an)*rs, math.sin(an)*rs, -1)); V.append((math.cos(an)*sp, math.sin(an)*sp, up)); T0.append(t0)
        fs += [tuple(i+n0 for i in p) for p in bf]
    me2 = bpy.data.meshes.new("PORTAL_beads_%d" % X); me2.from_pydata(vs, [], fs); me2.shade_smooth(); me2.materials.append(water_material())
    for n, v in (("c", C), ("v", V)): me2.attributes.new(n, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [x for t in v for x in t])
    me2.attributes.new("t0", "FLOAT", "POINT").data.foreach_set("value", T0)
    o2 = bpy.data.objects.new("PORTAL_beads_%d" % X, me2); col.objects.link(o2); g, gi, go = geo_tree("PORTAL_beads_%d" % X)
    atv = lambda n: out(node(g, "GeometryNodeInputNamedAttribute", {"Name": n}, data_type="FLOAT_VECTOR")); t0 = out(node(g, "GeometryNodeInputNamedAttribute", {"Name": "t0"}, data_type="FLOAT"))
    age = (frame_value(g)-X-t0); grow = age.step(0, 2.); p = out(node(g, "GeometryNodeInputPosition"))
    pos = vm(g, "ADD", vm(g, "SCALE", p, grow), vm(g, "ADD", atv("c"), vm(g, "SCALE", atv("v"), age.max(0))))
    st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, pos, st.inputs["Position"]); g.links.new(st.outputs[0], go.inputs[0])
    o2.modifiers.new("fly", "NODES").node_group = g; o2.parent = cam; o2.scale = (scale,)*3; obs.append(o2)
    for ob in obs:
        ob.visible_shadow = False
        for f0, h in ((X-10, True), (X-9, False), (X+10, False), (X+11, True)):
            ob.hide_render = ob.hide_viewport = h; ob.keyframe_insert("hide_render", frame=f0); ob.keyframe_insert("hide_viewport", frame=f0)
    if cam.data.clip_start > scale*.4: print("PORTAL WARNING: clip_start %.4f, the burst sits at %.3f" % (cam.data.clip_start, scale))
    return obs

# ---------------------------------------------------------------- test plates
def test_plates():
    import numpy as np
    pal = {"insideout": ((1., .5, .12), (.05, .08, .2)), "seawall": ((.1, .8, .8), (1, .95, .85)), "dewstring": ((1., .4, .5), (.6, .3, .8)), "frozenrain": ((.9, .1, .6), (.02, .03, .08)), "kaleido": ((1, .7, .2), (.3, .05, .5)), "eye": ((.9, .5, .1), (.1, .4, .1)), "window": ((.1, .5, .55), (.02, .05, .07))}
    W, H = 432, 540; yy, xx = np.mgrid[0:H, 0:W]; x = ((xx+.5)/W-.5)*1.2; y = ((yy+.5)/H-.5)*1.5
    for X, w in CROSS.items():
        d = os.path.join(ROOT, "plates", "_test", w); os.makedirs(d, exist_ok=True); a, b = (np.array(c) for c in pal[w])
        for f in range(X-45, X):
            r = np.hypot(x, y)+1e-4; z = 1/r+(f-X)*.12; ph = np.arctan2(y, x)
            k = ((np.floor(z*1.5)+np.floor(ph/np.pi*8)) % 2)[..., None]; img = (a*k+b*(1-k))*(.25+.9*np.minimum(r*1.5, 1.2))[..., None]
            up = (np.abs(x) < (.5-y)*.35) & (y > .2) & (y < .5); img[up] = (2, 2, 2)                    # white arrow = up
            px = np.ones((H, W, 4), np.float32); px[..., :3] = img; im = bpy.data.images.new("t", W, H, float_buffer=True); im.pixels.foreach_set(px.ravel()); im.file_format = "OPEN_EXR"; im.filepath_raw = os.path.join(d, "p_%04d.exr" % f); im.save(); bpy.data.images.remove(im)
        print("TEST PLATES", w, flush=True)

if __name__ == "__main__" and "testplates" in sys.argv:
    if sys.platform == "win32":
        import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
    test_plates()
