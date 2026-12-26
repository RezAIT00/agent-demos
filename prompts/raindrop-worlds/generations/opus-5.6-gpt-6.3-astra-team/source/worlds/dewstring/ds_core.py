"""DEWSTRING core: helpers, camera, sky, web, dew beads, spider, pond. Uses the node language of shared/portal.py."""
import bpy, os, sys, math, random
import numpy as np
from math import sin, cos, tan, radians, pi, sqrt
from mathutils import Vector, Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "shared")]
import portal, ds_path as P
from portal import E, put, node, out, xyz, vec, vm, keyed, frame_value, geo_tree, set_interp, fcurves
A = np.array; unit = P.unit
EM = r"{{EARLIER_FILM_1}}"; XM = r"{{EARLIER_FILM_2}}"

# ------------------------------------------------------------ small helpers
def coll(name, parent=None):
    c = bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(c); return c
def new_mat(name):
    m = bpy.data.materials.new(name)
    if m.node_tree is None: m.use_nodes = True
    m.node_tree.nodes.clear(); return m, m.node_tree
def finish(nt, shader):
    o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(shader.outputs[0] if hasattr(shader, "outputs") else shader, o.inputs[0]); return o
def fval(nt):
    n = nt.nodes.get("DS_frame")
    if not n:
        n = nt.nodes.new("ShaderNodeValue"); n.name = "DS_frame"; d = n.outputs[0].driver_add("default_value").driver; d.type = "SCRIPTED"; d.expression = "frame"
    return E(nt, n.outputs[0])
def mix(nt, f, a, b, blend="MIX"):
    n = node(nt, "ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_factor=True); put(nt, f, n.inputs[0]); put(nt, c4(a), n.inputs[6]); put(nt, c4(b), n.inputs[7]); return E(nt, n.outputs[2])
def c4(c): return (*c, 1) if isinstance(c, (tuple, list)) and len(c) == 3 else c
def mixs(nt, f, a, b):
    n = nt.nodes.new("ShaderNodeMixShader"); put(nt, f, n.inputs[0]); nt.links.new(a.outputs[0], n.inputs[1]); nt.links.new(b.outputs[0], n.inputs[2]); return n
def ramp(nt, f, stops, interp="LINEAR"):
    n = nt.nodes.new("ShaderNodeValToRGB"); r = n.color_ramp; r.interpolation = interp
    while len(r.elements) < len(stops): r.elements.new(.5)
    for e, (p, c) in zip(r.elements, sorted(stops)): e.position = p; e.color = c4(tuple(c))
    put(nt, f, n.inputs[0]); return E(nt, n.outputs[0])
def noise(nt, v, scale=1., detail=3., rough=.55, dist=0., k=0):
    n = node(nt, "ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": dist}); return E(nt, n.outputs[k])
def refract(nt, I, Nn, eta):
    n = nt.nodes.new("ShaderNodeVectorMath"); n.operation = "REFRACT"; put(nt, I, n.inputs[0]); put(nt, Nn, n.inputs[1]); put(nt, eta, n.inputs["Scale"]); return E(nt, n.outputs[0])
def dot(nt, a, b): return vm(nt, "DOT_PRODUCT", a, b, o=1)
def attr(g, name, typ="FLOAT"): return out(node(g, "GeometryNodeInputNamedAttribute", {"Name": name}, data_type=typ))
def mesh(name, V, F, mats=(), smooth=False, mi=None, col=None, link=True, **attrs):
    """fast mesh from arrays. F: (n,3|4) array or list of arrays"""
    V = np.asarray(V, np.float32); F = [np.asarray(f, np.int32) for f in (F if isinstance(F, list) else [F])]; me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set("co", V.ravel()); nl = sum(f.size for f in F); npoly = sum(len(f) for f in F)
    me.loops.add(nl); me.loops.foreach_set("vertex_index", np.concatenate([f.ravel() for f in F])); me.polygons.add(npoly)
    tot = np.concatenate([np.full(len(f), f.shape[1], np.int32) for f in F]); st = np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32)
    me.polygons.foreach_set("loop_start", st)
    if mi is not None: me.polygons.foreach_set("material_index", np.asarray(mi, np.int32))
    me.polygons.foreach_set("use_smooth", np.full(npoly, smooth) if isinstance(smooth, bool) else np.asarray(smooth))
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True)
    for k, a in attrs.items():
        a = np.asarray(a, np.float32); dom = "POINT" if len(a) == len(V) else "FACE"
        if a.ndim == 1: me.attributes.new(k, "FLOAT", dom).data.foreach_set("value", a)
        elif a.shape[1] == 3: me.attributes.new(k, "FLOAT_VECTOR", dom).data.foreach_set("vector", a.ravel())
        else: me.attributes.new(k, "FLOAT_COLOR", dom).data.foreach_set("color", a.ravel())
    if not link: return me
    o = bpy.data.objects.new(name, me); (col or bpy.context.scene.collection).objects.link(o); return o
def ico(sub):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); V = A([v.co[:] for v in b.verts]); F = A([[v.index for v in f.verts] for f in b.faces]); b.free(); return V, F
def uvs(nu, nv):
    """unit sphere, poles on x (revolution axis = x)"""
    t = np.linspace(0, pi, nv+1); p = np.linspace(0, 2*pi, nu, endpoint=False); X = np.stack([np.repeat(-np.cos(t), nu), np.outer(np.sin(t), np.cos(p)).ravel(), np.outer(np.sin(t), np.sin(p)).ravel()], 1)
    i, j = np.meshgrid(np.arange(nv), np.arange(nu), indexing="ij"); a = i*nu+j; b = i*nu+(j+1) % nu; F = np.stack([a, b, b+nu, a+nu], -1).reshape(-1, 4); return X, F
def tube(P_, r, sides=6, closed=False):
    """tube mesh along a polyline: V, F, u (index along)"""
    P_ = np.asarray(P_, float); n = len(P_); T = np.gradient(P_, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]+1e-9
    a = A([0, 0, 1.]) if abs(T[0][2]) < .9 else A([1., 0, 0]); X = np.zeros_like(P_)
    for i in range(n): x = a-T[i]*(a@T[i]); a = x/np.linalg.norm(x); X[i] = a
    Y = np.cross(T, X); an = np.linspace(0, 2*pi, sides, endpoint=False); r = np.broadcast_to(r, n)
    V = (P_[:, None]+r[:, None, None]*(X[:, None]*np.cos(an)[None, :, None]+Y[:, None]*np.sin(an)[None, :, None])).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n-1), np.arange(sides), indexing="ij"); q = i*sides+j; w = i*sides+(j+1) % sides; return V, np.stack([q, w, w+sides, q+sides], -1).reshape(-1, 4), np.repeat(np.arange(n), sides)
class Join:
    """collects meshes into one"""
    def __init__(s): s.V, s.F3, s.F4, s.m3, s.m4, s.at, s.n = [], [], [], [], [], {}, 0
    def add(s, V, F, m=0, **at):
        F = np.asarray(F); s.V.append(np.asarray(V, np.float32)); (s.F3 if F.shape[1] == 3 else s.F4).append(F+s.n); (s.m3 if F.shape[1] == 3 else s.m4).append(np.broadcast_to(np.asarray(m), len(F)))
        for k, a in at.items(): s.at.setdefault(k, []).append(np.broadcast_to(np.asarray(a, np.float32), (len(V),)+np.shape(a)[1:]) if np.ndim(a) else np.full(len(V), a, np.float32))
        s.n += len(V)
    def make(s, name, mats, smooth=False, **k):
        F = [np.concatenate(f) for f in (s.F3, s.F4) if f]; mi = np.concatenate([np.concatenate(m) for m in (s.m3, s.m4) if m])
        return mesh(name, np.concatenate(s.V), F, mats, smooth, mi, **{q: np.concatenate(a) for q, a in s.at.items()}, **k)

# ------------------------------------------------------------ camera
def camera():
    cd = bpy.data.cameras.new("DS_cam"); cd.sensor_width = 36; cd.sensor_fit = "AUTO"; cd.clip_start = .05; cd.clip_end = 60000; cd.dof.use_dof = False
    cam = bpy.data.objects.new("DS_cam", cd); bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam; cam.rotation_mode = "QUATERNION"
    p = P.path(); q0 = None
    for f, x, r, l in zip(p["f"], p["pos"], p["rot"], p["lens"]):
        q = Matrix(r.tolist()).to_quaternion()
        if q0 is not None and q.dot(q0) < 0: q.negate()
        q0 = q; f = int(f); cam.location = x; cam.rotation_quaternion = q; cd.lens = l
        cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f); cd.keyframe_insert("lens", frame=f)
    for idb in (cam, cd): set_interp(idb, "LINEAR")
    return cam, p

# ------------------------------------------------------------ directions of the outside light
def sun_dir():
    """toward the sun: it stands behind the hub when seen from the opening"""
    p = P.path(); k = int(np.where(p["f"] == 700)[0][0]); return unit(-p["pos"][k]+A([14, 0, 26]))
SUN = sun_dir()

def world():
    w = bpy.data.worlds.new("DS_world"); bpy.context.scene.world = w
    if w.node_tree is None: w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear(); d = vm(nt, "NORMALIZE", node(nt, "ShaderNodeNewGeometry").outputs["Incoming"]); d = vm(nt, "SCALE", d, -1.)
    x, y, z = xyz(nt, d); c = dot(nt, d, tuple(SUN)); g = c.max(-1).min(1)
    # pink sunrise: violet zenith -> rose -> peach at the horizon, gold round the sun
    sky = ramp(nt, z*.5+.5, [(0, (.07, .02, .045)), (.47, (.35, .10, .13)), (.50, (.95, .36, .25)), (.545, (.80, .20, .24)), (.63, (.46, .11, .27)), (.78, (.17, .07, .27)), (1, (.05, .04, .18))])
    band = noise(nt, vm(nt, "MULTIPLY", d, (2.2, 2.2, 13.)), 1.6, 6, .6); streak = band.step(.48, .72)*z.step(-.02, .10)*(1-z.step(.55, .9))
    sky = mix(nt, streak*.55, sky, (1.25, .50, .42))
    glow = (1-g).max(0); halo = (glow*-16).exp()*.75+(glow*-130).exp()*1.6; sky = mix(nt, 1., sky, mix(nt, 1., (1., .50, .26), vec(nt, halo, halo, halo), "MULTIPLY"), "ADD")
    disc = g.step(cos(radians(4.7)), cos(radians(2.5))); sx = unit(np.cross(SUN, A([0, 0, 1.]))); sy = np.cross(sx, SUN); a_, b_ = dot(nt, d, tuple(sx)), dot(nt, d, tuple(sy)); rr = (a_*a_+b_*b_).max(1e-6).sqrt(); ray = noise(nt, vec(nt, a_/rr*4.2, b_/rr*4.2, 0.), 1., 3, .6).step(.48, .74); sky = mix(nt, 1., sky, mix(nt, 1., (1., .50, .30), vec(nt, *(ray*(rr*-3.2).exp()*g.gt(0)*.55,)*3), "MULTIPLY"), "ADD"); LP = node(nt, "ShaderNodeLightPath"); lp_ = out(LP, "Is Camera Ray"); tr_ = out(LP, "Is Transmission Ray"); sky = mix(nt, tr_*g.step(.90, .985)*.72, sky, (.62, .21, .10)); sky = mix(nt, disc, sky, mix(nt, lp_, mix(nt, tr_, (40., 15., 3.2), (5., 1.9, .45)), (9., 4.1, 1.25)))
    b = node(nt, "ShaderNodeBackground", {0: sky, 1: 1.}); o = node(nt, "ShaderNodeOutputWorld"); nt.links.new(b.outputs[0], o.inputs[0]); w.cycles.sampling_method = "AUTOMATIC"; w.cycles_visibility.camera = True
    return w

# ------------------------------------------------------------ the web
def rho(dep):
    """radius of the funnel at depth dep in front of the hub; straight along the hero thread, flaring out at the mouth"""
    dep = np.asarray(dep, float); return dep*tan(P.ALPHA)+np.maximum(0, dep-820)**2*.0011
NRAD = 18
def wpoint(dep, phi): r = rho(dep); return np.stack([r*np.cos(phi), -np.asarray(dep, float)*np.ones_like(r), r*np.sin(phi)], -1)
RINGS = [P.S_BEAD[-1]*cos(P.ALPHA)-84*cos(P.ALPHA)*k*1. for k in ()]
def ring_depths():
    ca = cos(P.ALPHA); d = [22, 38, 56, 78, 104, 132, 163, 196]; d += [s*ca for s in P.S_BEAD[::-1]]; x = d[-1]
    while x < 1500: x += 82+max(0, x-700)*.05; d.append(x)
    return d
def shake(g, p, s, k=1.):
    """the pluck: a wave that starts at the hub on frame PLUCK and runs outward along the threads (displacement in E terms)"""
    f = frame_value(g); t = f-P.PLUCK; run = 34.                              # metres per frame
    age = (t-s/run); on = age.step(0, 2); env = on*(age.max(0)*-.055).exp()
    ph = s*.045-t*1.55; amp = env*7.*k; near = (s/40).min(1)
    for f0, s0, k0 in ((912, 202., 2.4), (918, 150., 2.8)):                      # the smaller blows before it
        g_ = (f-f0-(s-s0).abs()/30.); e_ = g_.step(0, 1.5)*(g_.max(0)*-.13).exp()*k0*near; amp2 = (g_*1.5).sin()*e_; amp3 = amp2 if f0 == 912 else amp3+amp2
    far = s.step(160, 190)                                                   # near the lens (it hangs at -B) the threads only swing away from it
    a = amp*near*(ph.sin()*(1-far*.5)+far*.4); b = amp*near*((ph*1.31+1).sin()*.45*(1-far*.7)+far*1.0); a = a+amp3*(1-far*.75)
    return vm(g, "ADD", vm(g, "SCALE", tuple(P.N), a), vm(g, "SCALE", tuple(P.B), b))
def web(mats, cam_path):
    c = coll("DS_web"); rnd = np.random.default_rng(5); J = Join(); deps = ring_depths(); ph = [P.PHI0+2*pi*k/NRAD for k in range(NRAD)]
    beads, pearls = [], []                                                   # x, y, z, r
    sight = [cam_path["pos"][int(f-646)] for f in (909, 916, 924, 931)]
    def blocks(p, r):                                                        # in front of the spider in the finale?
        for e in sight:
            for tgt in (A([0, 0, 25.]), A([45, 0, 25]), A([-45, 0, 25]), A([0, 0, -25])):
                d = tgt-e; k = np.clip((p-e)@d/(d@d), 0, 1)
                if .05 < k and np.linalg.norm(p-e-d*k) < r+16: return True
        return False
    for f in (691, 700, 709): e_ = cam_path["pos"][int(f-646)]; sight.append(e_)
    pts = cam_path["pos"][(cam_path["f"] < 962)]
    def clear(p, r): return np.min(np.linalg.norm(pts-p, axis=1)) > r+(9 if r < 12 else 14)
    def string(X, r, bead_r, hero=False, gap=1.):
        """one thread with dew"""
        n_ = max(len(X), 60); t_ = np.linspace(0, len(X)-1, n_); Xf = np.stack([np.interp(t_, np.arange(len(X)), X[:, k]) for k in range(3)], 1); dl = np.min(np.linalg.norm(pts[::2, None]-Xf[None], axis=2), axis=0); rr = np.interp(t_, np.arange(len(X)), np.broadcast_to(r, len(X)))*np.clip(dl/110., .10, 1.)      # always hair-thin on screen
        keep = dl > 13.; k0 = 0
        while k0 < n_:                                                       # nothing swings across the lens
            if not keep[k0]: k0 += 1; continue
            k1 = k0
            while k1+1 < n_ and keep[k1+1]: k1 += 1
            if k1-k0 > 1: V, F, u = tube(Xf[k0:k1+1], rr[k0:k1+1], 6); J.add(V, F, 0, sd=np.linalg.norm(V, axis=1))
            k0 = k1+1
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]); x = rnd.uniform(0, 1)*bead_r*3
        while x < L[-1] and not hero:
            r_ = bead_r*float(np.clip(rnd.lognormal(-.25, .5), .3, 1.7)); q = A([np.interp(x, L, X[:, k]) for k in range(3)])
            if r_ > 3.5 and clear(q, r_) and not blocks(q, r_) and all(np.linalg.norm(q-A(o_[:3])) > (r_+o_[3])*1.12 for o_ in beads): beads.append((*q, r_))
            x += r_*rnd.uniform(3.2, 9.0)*gap
        if hero is False:
            q = X[0]+(X[-1]-X[0])*0; far = np.min(np.linalg.norm(pts[263:290, None]-X[None], axis=2))                          # fine dew on the threads we see up close in the finale
            if far < 130:
                for x in np.arange(rnd.uniform(0, 1), L[-1], 1.15):
                    p_ = A([np.interp(x, L, X[:, k]) for k in range(3)])+rnd.normal(0, .03, 3)
                    if 6 < np.min(np.linalg.norm(pts[263:290]-p_, axis=1)) < 130: pearls.append((*p_, float(np.clip(rnd.lognormal(-1.6, .5), .08, .45))))
        x = rnd.uniform(0, 4); step = 5.5+bead_r*.12
        while x < L[-1]:                                                     # pearls: the small drops that draw the web
            r_ = float(np.clip(rnd.lognormal(0, .35), .5, 2.2))*(.75+bead_r*.05); q = A([np.interp(x, L, X[:, k]) for k in range(3)])
            if hero is False and np.min(np.linalg.norm(pts-q, axis=1)) > r_+5: pearls.append((*q, r_))
            x += step*rnd.uniform(.7, 1.35)
    # the opening dives past big beads, close to the lens, each on a thread of its own
    for f, an, r_ in ((701, 205, 15.), (707, 28, 19.), (713, 158, 13.), (718, -28, 17.), (724, 118, 12.)):
        k = int(f-646); e, M_ = cam_path["pos"][k], cam_path["rot"][k]; sd_ = M_[:, 0]*cos(radians(an))+M_[:, 1]*sin(radians(an)); q = e+sd_*(r_+8.); u_ = unit(np.cross(sd_, M_[:, 2])+sd_*.12)
        if np.min(np.linalg.norm(pts-q, axis=1)) > r_+5: beads.append((*q, r_))
        else: print("WEB dive bead dropped", f)
        t = np.linspace(-1, 1, 41); X = q+u_*t[:, None]*230+sd_*(18*t*t)[:, None]; X = X[np.min(np.linalg.norm(X[:, None]-pts[None], axis=2), axis=1) > 5]; string(X, .11, 7, gap=2.2)
    for k, a in enumerate(ph):                                               # radial threads
        dd = np.concatenate([np.linspace(4, 700, 60), np.linspace(712, 1500, 60)]); X = wpoint(dd, a)
        if k: X[:, 2] -= 5*np.sin(np.linspace(0, 1, len(dd))*pi)*0; X += rnd.normal(0, 1.2, 3)*np.sin(np.linspace(0, 1, len(dd))*pi)[:, None]*3
        if k: string(X, np.interp(np.linalg.norm(X, axis=1), [0, 60, 170, 400, 1500], [.06, .09, .15, .27, .62]), 11, gap=1.9)
    for q, d in enumerate(deps):                                             # rings: chords that sag toward the hub
        for k in range(NRAD):
            a0, a1 = ph[k], ph[k]+2*pi/NRAD; p0, p1 = wpoint(d, a0), wpoint(d, a1); t = np.linspace(0, 1, 13); X = p0+(p1-p0)*t[:, None]; L = np.linalg.norm(p1-p0)
            sag = 4*t*(1-t); X = X+sag[:, None]*(unit(-(p0+p1)/2)*L*.07+A([0, 0, -1.])*L*.05)
            if (k == 0 or k == NRAD-1) and any(abs(d/cos(P.ALPHA)-s) < 1 for s in P.S_BEAD):     # these threads end on a hero bead: stop at its skin
                m = np.linalg.norm(X-(p0 if k == 0 else p1), axis=1) > P.R*.98; X = X[m]
                if len(X) < 2: continue
                j = 0 if k == 0 else -1; cb = p0 if k == 0 else p1; X[j] = cb+unit(X[j]-cb)*P.R*.985
            string(X, float(np.interp(d, [0, 60, 170, 400, 1500], [.05, .07, .12, .23, .55])), min(19, 5+d*.035) if d > 60 else 3.2, gap=1.35)
    o = J.make("DS_threads", [mats["silk"]], True, col=c)
    g, gi, go = geo_tree("DS_shake"); s = attr(g, "sd"); st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, shake(g, None, s), st.inputs["Offset"]); g.links.new(st.outputs[0], go.inputs[0]); o.modifiers.new("shake", "NODES").node_group = g
    print("WEB threads", len(o.data.vertices), "beads", len(beads), "pearls", len(pearls)); return c, A(beads), A(pearls)

def hero_thread(mats, c):
    """the thread we fly along: two fine fibres twisted round each other with glue droplets; cut out inside the hero beads"""
    J = Join(); rnd = np.random.default_rng(3); segs = []; s = 6.; ends = sorted(P.S_BEAD)
    for b in ends: segs.append((s, b-P.R*.985)); s = b+P.R*.985
    segs.append((s, 1500)); drops = []
    for a, b in segs:
        n = max(8, int((b-a)/(.20 if b < 800 else 4))); t = np.linspace(a, b, n)
        base = P.strand(1)[None]*t[:, None] if b < 760 else wpoint(t*cos(P.ALPHA), P.PHI0)
        thin = .55 if b < 800 and a > P.S_BEAD[-1]-40 else 1.
        if b < 800:                                                            # near the lens: a loose braid of six fine fibres, every one with its own pitch
            fine = np.interp(t, [90, 150], [2.6, 1.])
            for k in range(6): an = t*(1.5+.37*k)*(-1 if k % 2 else 1)+k*1.05; ro = (.030+.030*np.sin(t*.61+k*1.9)**2+.045*np.sin(t*.23+k)**4)*fine; V, F, u = tube(base+ro[:, None]*(P.N[None]*np.cos(an)[:, None]+P.B[None]*np.sin(an)[:, None]), (.011 if k % 3 else .016)*fine, 6); J.add(V, F, 0, sd=np.linalg.norm(V, axis=1))
        else:
            for k in (0, pi): an = t*2.6+k; V, F, u = tube(base+.055*thin*(P.N[None]*np.cos(an)[:, None]+P.B[None]*np.sin(an)[:, None]), .05*thin, 8); J.add(V, F, 0, sd=np.linalg.norm(V, axis=1))
        x = a+1.
        while x < min(b, 1000):                                                # sticky micro-beads
            r = float(rnd.choice([.13, .22, .40, .80], p=[.38, .32, .20, .10] if thin == 1. else [.62, .33, .05, 0.]))*rnd.uniform(.8, 1.2)
            if x-r > a and x+r < b: drops.append((x, r))
            x += rnd.uniform(.5, 1.9)+r
    # the hit tears our thread: the part under the lens whips away to the side
    g, gi, go = geo_tree("DS_snap"); q = attr(g, "sd"); f = frame_value(g); t = (f-P.PLUCK-1).max(0); far = q.step(152, 176); st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); wh = t**1.45*far*1.7
    put(g, vm(g, "ADD", vm(g, "SCALE", shake(g, None, q), 1-far*(t*.3).min(1)), vm(g, "ADD", vm(g, "SCALE", tuple(P.B), wh*(1+(q*.06-t*.5).sin()*.25)), vm(g, "SCALE", tuple(P.N), wh*.45))), st.inputs["Offset"]); g.links.new(st.outputs[0], go.inputs[0])
    o = J.make("DS_hero_thread", [mats["silk"]], True, col=c); o.modifiers.new("shake", "NODES").node_group = g
    # the little thread the last drop hangs from; it shoots up when the drop lets go
    top = P.strand(P.S7); V, F, u = tube(A([[0, 0, 0], [0, 0, -(P.HANG-P.R7)*.5], [0, 0, -(P.HANG-P.R7)-.3]]), .05, 8); h = mesh("DS_hang_thread", V, F, [mats["silk"]], True, col=c); h.location = top
    for f_, z_ in ((900, 1.), (P.LETGO, 1.), (P.LETGO+1, .55), (P.LETGO+3, .12)): h.scale = (1, 1, z_); h.keyframe_insert("scale", frame=f_)
    X, F = uvs(24, 16); J = Join()
    for x, r in drops: J.add(X @ np.stack([P.D*r*1.25, P.N*r, P.B*r])+P.strand(x), F, 0, sd=float(x))
    o = J.make("DS_glue", [mats["water"]], True, col=c); o.modifiers.new("shake", "NODES").node_group = g; return o

def bead_mesh(nu=192, nv=128, neck=.06):
    """a dew bead on a thread: a ball that is drawn out a little where the thread enters. axis = x"""
    X, F = uvs(nu, nv); ax = np.abs(X[:, 0]); k = np.clip((ax-.955)/.045, 0, 1)**2; X = X.copy(); X[:, 0] *= 1+k*neck; return X, F

def instancer(name, pts, src, c, extra=None, realign=True, unit=1.):
    """Instance on Points with radius, type, shake and the ringing of the pluck. pts: x y z r; src: collection (children = types)"""
    n = len(pts); rnd = np.random.default_rng(11); t = rnd.integers(0, len(src.children) or 1, n) if extra is None else extra
    o = mesh(name, pts[:, :3], np.zeros((0, 3), int), col=c, r=pts[:, 3], typ=t, sd=np.linalg.norm(pts[:, :3], axis=1), rot=rnd.uniform(0, 6.28, (n, 3)), ph=rnd.uniform(0, 6.28, n)) if False else None
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", np.asarray(pts[:, :3], np.float32).ravel())
    for k, a in dict(r=pts[:, 3], typ=t, sd=np.linalg.norm(pts[:, :3], axis=1), ph=rnd.uniform(0, 6.28, n)).items(): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(a, np.float32))
    me.attributes.new("rot", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", rnd.uniform(-.6, .6, (n, 3)).astype(np.float32).ravel()+np.tile([0, 0, 0], n)); me.update()
    o = bpy.data.objects.new(name, me); c.objects.link(o)
    g, gi, go = geo_tree(name); s = attr(g, "sd"); r = attr(g, "r"); ph = attr(g, "ph"); f = frame_value(g)
    sp = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], sp.inputs[0]); put(g, shake(g, None, s), sp.inputs["Offset"])
    mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(sp.outputs[0], mp.inputs[0])
    ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src
    ip = node(g, "GeometryNodeInstanceOnPoints", {"Pick Instance": True}); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"])
    put(g, attr(g, "typ"), ip.inputs["Instance Index"]); rr = attr(g, "rot", "FLOAT_VECTOR"); spin = vm(g, "ADD", rr, vec(g, 0., 0., f*.012+ph)); put(g, spin, ip.inputs["Rotation"])
    age = f-P.PLUCK-s/34.; ring = age.step(0, 2)*(age.max(0)*-.06).exp()*(f*1.25+ph).sin()*.16
    r = r*unit; put(g, vec(g, r*(1+ring), r*(1-ring*.6), r*(1-ring*.5)), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("inst", "NODES").node_group = g; return o

# ------------------------------------------------------------ materials of the outside
def outside_mats():
    M = {}
    m, nt = new_mat("DS_silk"); p = node(nt, "ShaderNodeNewGeometry").outputs["Position"]; gl = noise(nt, p, .55, 3, .7).step(.52, .74); g = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": (.92, .84, .84, 1), "Roughness": .18, "Metallic": .35})      # wet silk: it glints in places
    tr = node(nt, "ShaderNodeBsdfTranslucent", {"Color": (1, .78, .66, 1)}); mx = mixs(nt, .45, g, tr); e = node(nt, "ShaderNodeEmission", {0: mix(nt, gl, (1., .50, .42), (1., .74, .46))}); put(nt, gl*2.4+.30, e.inputs[1]); a = node(nt, "ShaderNodeAddShader"); nt.links.new(mx.outputs[0], a.inputs[0]); nt.links.new(e.outputs[0], a.inputs[1]); finish(nt, a); M["silk"] = m
    M["water"] = water("DS_water")
    return M
def water(name, ior=1.333, tint=(1, 1, 1), bump=None, rim=None, edge=(.38, .80)):
    """clear water: real refraction; light passes straight through for shadows and diffuse bounces"""
    m, nt = new_mat(name); g = node(nt, "ShaderNodeBsdfGlass", {"Color": (*tint, 1), "Roughness": 0, "IOR": ior}); lp = node(nt, "ShaderNodeLightPath"); tr = node(nt, "ShaderNodeBsdfTransparent")
    f = out(lp, "Is Shadow Ray").max(out(lp, "Is Diffuse Ray")); sh = g
    if rim: fa = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .5}), "Facing"); sh = mixs(nt, fa.step(*edge)*.94, g, node(nt, "ShaderNodeEmission", {0: (*rim, 1), 1: 1.}))      # the edge of the water catches the sky instead of the dark things behind it
    finish(nt, mixs(nt, f, sh, tr)); m["glass"] = g.name; return m
