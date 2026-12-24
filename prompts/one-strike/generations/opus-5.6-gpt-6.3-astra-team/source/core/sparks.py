"""SPARKS: steel-on-steel sparks, their light, and the beads blown off the blades. Owner: SPARKS.
Pure function of  T = REAL seconds since the blades touched  (same seed -> S08's last frame and S09's first are the same instant).

IN A SHOT      import sparks; sparks.add(S)            S08 / S09 (or S07 with contact near the end): filaments, chips, flash, lights
               sparks.blowoff(S)                       ring of droplets + mist leaving both blades
ANYWHERE       sparks.build(coll, t_of_frame, frames, origin, normal, up, seed=808, count=3000, power=1, exposure=.0036, cam=..., colliders=[objs])
               t_of_frame(f) -> T in seconds (negative = before contact: nothing there)
               exposure = seconds of motion one filament shows (length = speed * exposure): constant, NOT the frame's own dt, so frozen time keeps streaks
KNOBS          power = light on the scene, glow = brightness of the filaments themselves, beat = seconds between first white point and the burst
Objects are SPARKS_*: one mesh holds every frame, Geometry Nodes show the current one (no handlers). Lights SPARKS_L* are keyed point lights.
"""
import bpy, os, sys, math, json
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SEED = 808
ORIGIN = (0., 0., 1.55); NORMAL = (.80, .60, 0.); UP = (0., 0., 1.)
TEND_S08 = .028       # fallback T at the last frame of S08 until CAM publishes
G = 9.81; NS = 420    # samples in time

# ------------------------------------------------------------------ clock
def clock(shot):
    """-> function frame -> T (seconds since contact)"""
    import cam
    try:
        if shot == "S09":
            try: end = clock("S08")(cam.data("S08")["frames"])
            except Exception: end = TEND_S08
            t1 = cam.time("S09", 1)[0]; return lambda f: end + cam.time("S09", f)[0] - t1
        c = cam.event(shot, "contact"); t0 = cam.time(shot, c)[0]; return lambda f: cam.time(shot, f)[0] - t0
    except Exception as e:
        print("!! SPARKS: no clock for", shot, repr(e), "- fallback")
        if shot == "S09": return lambda f: TEND_S08 + (f - 1) * .00006 + max(0, f - 146) * .004
        return lambda f: (f - 12) * TEND_S08 / 60

# ------------------------------------------------------------------ colour
_L = np.arange(380, 781, 10) * 1e-9
def _g(x, m, a, b): return np.exp(-.5 * ((x - m) / np.where(x < m, a, b)) ** 2)
_n = _L * 1e9
_X = 1.056 * _g(_n, 599.8, 37.9, 31.0) + .362 * _g(_n, 442, 16, 26.7) - .065 * _g(_n, 501.1, 20.4, 26.2)
_Y = .821 * _g(_n, 568.8, 46.9, 40.5) + .286 * _g(_n, 530.9, 16.3, 31.1); _Z = 1.217 * _g(_n, 437, 11.8, 36) + .681 * _g(_n, 459, 26, 13.8)
def blackbody(T):
    """linear Rec.709 with luminance 1, and visible luminance relative to 2400 K"""
    T = np.maximum(np.asarray(T, float), 600.); B = 1 / (_L ** 5 * (np.exp(.014388 / (_L * T[..., None])) - 1))
    X, Y, Z = (B * _X).sum(-1), (B * _Y).sum(-1), (B * _Z).sum(-1)
    rgb = np.stack([3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .2040 * Y + 1.0570 * Z], -1) / Y[..., None]
    B0 = 1 / (_L ** 5 * (np.exp(.014388 / (_L * 2400)) - 1)); return np.maximum(rgb, 0), Y / (B0 * _Y).sum()

# ------------------------------------------------------------------ simulation
def _basis(n, up):
    n = np.array(n, float); n /= np.linalg.norm(n); u = np.array(up, float); u -= n * u.dot(n); u /= np.linalg.norm(u); return n, u, np.cross(u, n)
def body_proxies():
    """[(centre, radius)] heads, chests, shoulders in CLASH: what the sparks bounce off"""
    A = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "anchors.json"))); out = []
    for w in "AB":
        a = {k: np.array(v, float) for k, v in A[w + "_CLASH"].items()}; b = a["helmet_top"] - a["face"]; out += [(a["face"] + b * .55 + (a["helmet_top"] - a["eyes"]) * [.25, .25, 0], .125), (a["chest"], .19)]
    return out
def _bvh(objs):
    if objs and isinstance(objs[0], tuple):
        V, F = [], []
        for c, rad in objs:
            b = len(V); n, m = 24, 14
            V += [Vector((c[0] + rad * math.sin(math.pi * j / m) * math.cos(6.28318 * i / n), c[1] + rad * math.sin(math.pi * j / m) * math.sin(6.28318 * i / n), c[2] + rad * math.cos(math.pi * j / m))) for j in range(m + 1) for i in range(n)]
            F += [(b + j * n + i, b + j * n + (i + 1) % n, b + (j + 1) * n + (i + 1) % n, b + (j + 1) * n + i) for j in range(m) for i in range(n)]
        return BVHTree.FromPolygons(V, F)
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []; b = 0
    for o in objs:
        if o.type != 'MESH' or o.hide_render: continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        if m and len(m.polygons):
            M = o.matrix_world; V += [M @ v.co for v in m.vertices]; F += [[b + i for i in p.vertices] for p in m.polygons]; b = len(V)
        e.to_mesh_clear()
    return BVHTree.FromPolygons(V, F) if F else None

def simulate(origin=ORIGIN, normal=NORMAL, up=UP, seed=SEED, count=3000, beat=.0032, tmax=.12, colliders=None, wind=(.5, 0, 0), speed=1.0, near=None, fall=3.5):
    """-> dict of arrays: pos[N,NS,3], birth, death, T0, tau, d (metres), rad, flick..., grid (seconds)"""
    r = np.random.default_rng(seed); n, u, h = _basis(normal, up); O = np.array(origin, float)
    grid = np.linspace(0, tmax, NS); dt = grid[1]
    # jets: the two edges slide over each other, so nearly everything leaves in two fans along the blades (46 and 134 deg in the edge plane),
    # one much stronger than the other, plus a sideways spit towards the camera; bare gaps between them
    ja = np.array([139, 131, 149, 121, 41, 49, 30, 183, 171, 317, 224, 88, 352, 262.]); jw = np.array([3.4, 2.3, 1.5, .55, 1.9, 1.2, .6, 1.0, .6, .42, .50, .12, .28, .10]); J = len(ja)
    ja = ja + r.normal(0, 2.5, J); jn = r.normal(0, .16, J); jw = jw * r.uniform(.8, 1.25, J); js = np.array([1.25, 1.05, .8, 1.3, 1.15, .85, 1.0, 1.35, .9, 1.0, .8, .9, 1.2, .8]); jspr = r.uniform(.030, .085, J)
    SUB = 6; sa = r.normal(0, 1.5, (J, SUB)); se = r.normal(0, 1.5, (J, SUB)); sw = r.dirichlet(np.full(SUB, .7), J)                 # inside a jet: a few tight strands, unevenly filled
    pt = np.array([0, .0026, .0061, .0105, .0165, .0245, .034, .044]); pw = np.array([.20, .24, .17, .12, .10, .08, .05, .04])       # the edges stick and slip: the shower comes in kicks
    N = count; j = r.choice(J, N, p=jw / jw.sum()); wide = r.random(N) < .11; k = np.minimum((r.random(N)[:, None] > np.cumsum(sw, 1)[j]).sum(1), SUB - 1)
    a = np.radians(ja[j]) + (sa[j, k] + r.normal(0, .55, N)) * jspr[j]; el = jn[j] + (se[j, k] + r.normal(0, .55, N)) * jspr[j]
    D = (np.cos(a)[:, None] * h + np.sin(a)[:, None] * u) * np.cos(el)[:, None] + np.sin(el)[:, None] * n
    W = r.normal(0, 1, (N, 3)); W += (W @ n)[:, None] * n * .25; W += u * .25; W /= np.linalg.norm(W, axis=1)[:, None]; D[wide] = W[wide]
    d = np.clip(r.lognormal(math.log(0.86e-4), .58, N), 3e-5, 4.5e-4)                        # particle diameter
    v = np.clip(r.lognormal(math.log(8.5), .80, N), .8, 48) * js[j] * speed; v[wide] *= .62
    pulse = r.choice(len(pt), N, p=pw / pw.sum()); birth = beat + pt[pulse] + r.exponential(.0007 + pt[pulse] * .06, N); late = pulse > 1
    first = np.arange(N) < 16; birth[first] = r.uniform(0, beat * .8, 16); v[first] = r.uniform(3, 16, 16)            # the few before the burst
    if near is not None:                                                                        # a few heavy grains fly at the lens
        q = np.arange(N) >= N - 8; m = q.sum(); L = np.array(near, float) - O; dist = np.linalg.norm(L); side = np.cross(L, u); side /= np.linalg.norm(side)
        off = side * r.uniform(-.15, .15, m)[:, None] + u * r.uniform(-.085, .085, m)[:, None]; T = L * r.uniform(.22, .56, m)[:, None] + off; D[q] = T / np.linalg.norm(T, axis=1)[:, None]
        d[q] = r.uniform(2.2e-4, 4.2e-4, m); birth[q] = beat + r.uniform(0, .012, m); v[q] = np.linalg.norm(T, axis=1) / r.uniform(.022, .048, m)
    P0 = O + r.normal(0, 1, (N, 3)) * .0012 + (r.uniform(-1, 1, N)[:, None] * (u * .006 + h * .004)) * late[:, None]
    V0 = D * v[:, None]
    T0 = r.normal(2380, 150, N); burn = .0025 + .045 * (d / 1.4e-4) ** 1.5 * r.lognormal(0, .55, N); cool = .004 + .040 * (d / 1.4e-4) ** 1.3
    star = (r.random(N) < .15) & (d > 7e-5); tb = birth + r.uniform(.003, .040, N); tstar = np.where(star, tb, 9.)
    # children: iron carries carbon; it boils and the drop bursts into a little star
    ks = np.nonzero(star)[0]; nc = r.integers(4, 11, len(ks)); par = np.repeat(ks, nc); C = len(par); M = N + C
    cd = r.normal(0, 1, (C, 3)); cd /= np.linalg.norm(cd, axis=1)[:, None]
    dA = np.concatenate([d, np.clip(d[par] * r.uniform(.25, .55, C), 2.5e-5, 1)]); birthA = np.concatenate([birth, tstar[par]])
    T0A = np.concatenate([T0, r.normal(2560, 90, C)]); burnA = np.concatenate([burn, r.uniform(.002, .010, C)]); coolA = np.concatenate([cool, r.uniform(.002, .006, C)])
    death = np.full(M, 9.); death[:N][star] = tstar[star]
    tauv = np.clip(.055 * (dA / 1.05e-4) ** 1.4, .010, .5)                                    # drag time
    pos = np.zeros((M, NS, 3), np.float32); p = np.concatenate([P0, np.zeros((C, 3))]); vel = np.concatenate([V0, np.zeros((C, 3))])
    kick = cd * r.uniform(1.5, 7.5, C)[:, None]; wob = r.normal(0, 1, (M, 3)); wf = r.uniform(250, 900, M); wp = r.uniform(0, 6.28, M); wa = r.uniform(60, 900, M) * (dA < 1.0e-4) + 40
    tree = _bvh(colliders) if colliders else None; wnd = np.array(wind); alive = np.zeros(M, bool); STEP = 6; back = p.copy(); hits = 0
    for i in range(NS):
        t = grid[i]
        born = (~alive) & (birthA <= t + dt)
        if born.any():
            k = np.nonzero(born)[0]; cch = k[k >= N]
            p[cch] = p[par[cch - N]]; vel[cch] = vel[par[cch - N]] * .8 + kick[cch - N]
            f = np.clip(t + dt - birthA[k], 0, dt)[:, None]; pos[k, :i] = p[k][:, None]; pos[k, i] = p[k]; p[k] = p[k] - vel[k] * (dt - f) ; back[k] = p[k]; alive[k] = True
        pos[~alive, i] = p[~alive]; pos[alive, i] = p[alive]
        acc = -(vel - wnd) / tauv[:, None] * (1 + np.linalg.norm(vel, axis=1)[:, None] * .035) - np.array([0, 0, G * fall]) + wob * (wa * np.sin(wf * t + wp))[:, None]
        m = alive; vel[m] += acc[m] * dt; p[m] += vel[m] * dt
        w = m & (p[:, 2] < .001) & (death > t); death[w] = t                                   # out on the water
        if tree and i % STEP == STEP - 1:
            for k in np.nonzero(m & (death > t))[0]:
                s = p[k] - back[k]; L = float(np.linalg.norm(s))
                if L < 1e-5: continue
                if np.linalg.norm(back[k] - O) < .03: back[k] = p[k]; continue                  # still leaving the edge
                q, nn, _, dist = tree.ray_cast(Vector(back[k]), Vector(s / L), L)
                if q is None: back[k] = p[k]; continue
                nn = np.array(nn); q = np.array(q); hits += 1
                if nn.dot(s) > 0: nn = -nn
                vn = vel[k].dot(nn); nv = (vel[k] - nn * vn) * r.uniform(.45, .8) - nn * vn * r.uniform(.25, .6) + r.normal(0, .5, 3)
                vel[k] = nv; p[k] = q + nn * .0006 + nv * dt * 1.5; q0 = q + nn * .0005; e0 = i - STEP + 1; ih = e0 + int(STEP * dist / L)
                for c in range(ih, i + 1): pos[k, c] = q0 + nv * dt * (c - ih)
                burnA[k] *= .6; back[k] = p[k]
        elif not tree and i % STEP == STEP - 1: back[:] = p
    if tree: print(f"SPARKS bounces {hits}")
    return dict(pos=pos, grid=grid, birth=birthA, death=death, T0=T0A, burn=burnA, cool=coolA, d=dA, jet=np.concatenate([j, j[par]]), origin=O, basis=(n, u, h), N=M, NP=N,
                flick=r.uniform(.0, .45, M), ff=r.uniform(900, 5200, M), fp=r.uniform(0, 6.28, M), gain=np.clip(r.lognormal(-.25, 1.0, M), 0, 6), beat=beat, seed=seed)

def _at(S, k, t):
    """positions of particles k at times t [K,q] -> [K,q,3]"""
    x = np.clip(t / S["grid"][1], 0, NS - 1.001); i = x.astype(int); f = (x - i)[..., None]; P = S["pos"]; kk = k[:, None]
    return P[kk, i] * (1 - f) + P[kk, i + 1] * f
def _temp(S, k, t):
    age = t - S["birth"][k][:, None]; b = S["burn"][k][:, None]; T0 = S["T0"][k][:, None]
    up = 1 + .06 * np.clip(age / b, 0, 1); return 600 + (T0 * up - 600) * np.exp(-np.maximum(0, age - b) / S["cool"][k][:, None])

QP = 9
def filaments(S, T, exposure, cam=None, px=None, glow=1.0):
    """polylines for one instant: pts[K,QP,3], rad[K,QP], rgb*strength[K,QP,3], plus luminous power per particle (relative)"""
    k = np.nonzero((S["birth"] < T) & (S["death"] > T - exposure * .7))[0]
    if not len(k): return None
    a = np.maximum(T - exposure, S["birth"][k]); b = np.minimum(T, S["death"][k]); ok = b - a > 1e-6; k, a, b = k[ok], a[ok], b[ok]
    if not len(k): return None
    q = np.array([0, .03, .14, .32, .5, .68, .86, .97, 1.]); t = a[:, None] + (b - a)[:, None] * q
    P = _at(S, k, t); Tm = _temp(S, k, t); rgb, lum = blackbody(Tm); keep = lum.max(1) > 8e-4
    k, P, Tm, rgb, lum, t = k[keep], P[keep], Tm[keep], rgb[keep], lum[keep], t[keep]
    if not len(k): return None
    d = S["d"][k][:, None]; L = np.linalg.norm(P[:, -1] - P[:, 0], axis=1)[:, None]
    I = lum ** .95 * S["gain"][k][:, None] * (d * 6 / (L + d * 6)) ** .45                      # a fast grain spreads its light over a longer line
    I *= 1 + S["flick"][k][:, None] * np.sin(S["ff"][k][:, None] * t + S["fp"][k][:, None])    # tumbling
    I *= .55 + .45 * q[None] ** .8
    R = d * .5 * 1.25 * np.array([.35, .7, .85, .95, 1, 1.05, 1.1, .85, .30])[None]
    al = np.ones_like(R); lens = None
    if cam is not None and len(cam) == 4: cam, axis, apert, focus = cam; lens = True
    if cam is not None:                                                                         # never thinner than a fraction of a pixel (same light, no flicker)
        dist = np.linalg.norm(P - np.array(cam)[None, None], axis=2); m = dist * px * .36; f = np.maximum(1, m / (d * .85)); R = R * f; I = I / f ** .8
        if lens:                                                                                # out of focus: a wide soft see-through streak, so the lens blur has little left to do (no noise)
            z = (P - np.array(cam)) @ np.array(axis); coc = apert * np.abs(z - focus) / focus; w = np.maximum(1, .30 * coc / R); R = R * w; al = 1 / w
    return dict(k=k, P=P, R=R, C=rgb * (I * 110 * glow)[..., None], A=al, lum=(lum.mean(1) * S["d"][k] ** 2 / 1e-8), T=Tm)

# ------------------------------------------------------------------ blender side
def _nodes(idb):
    try: idb.use_nodes = True
    except Exception: pass
    return idb.node_tree
def emit_mat(name="SPARKS_Glow"):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); nt = _nodes(m); nt.nodes.clear(); a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "glow"; e = nt.nodes.new("ShaderNodeEmission"); t = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(a.outputs["Color"], e.inputs[0]); e.inputs[1].default_value = 1; nt.links.new(a.outputs["Alpha"], mx.inputs[0]); nt.links.new(t.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0])
    m.cycles.emission_sampling = 'NONE'; return m          # seen and reflected; the light itself comes from the keyed lamps: no noise
def _group(name): 
    g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry'); return g
def _attr(g, name, typ):
    n = g.nodes.new("GeometryNodeInputNamedAttribute"); n.data_type = typ; n.inputs["Name"].default_value = name; return n.outputs["Attribute"]
def _this_frame(g, geo):
    """keep only the points whose 'frame' is the current one -> selected geometry, and (Frame - round(Frame)) for motion blur"""
    N, L = g.nodes.new, g.links.new; st = N("GeometryNodeInputSceneTime"); ro = N("ShaderNodeMath"); ro.operation = 'ROUND'; L(st.outputs["Frame"], ro.inputs[0])
    su = N("ShaderNodeMath"); su.operation = 'SUBTRACT'; L(_attr(g, "frame", 'FLOAT'), su.inputs[0]); L(ro.outputs[0], su.inputs[1]); ab = N("ShaderNodeMath"); ab.operation = 'ABSOLUTE'; L(su.outputs[0], ab.inputs[0])
    lt = N("ShaderNodeMath"); lt.operation = 'LESS_THAN'; L(ab.outputs[0], lt.inputs[0]); lt.inputs[1].default_value = .25
    sg = N("GeometryNodeSeparateGeometry"); sg.domain = 'POINT'; L(geo, sg.inputs["Geometry"]); L(lt.outputs[0], sg.inputs["Selection"])
    df = N("ShaderNodeMath"); df.operation = 'SUBTRACT'; L(st.outputs["Frame"], df.inputs[0]); L(ro.outputs[0], df.inputs[1]); return sg.outputs["Selection"], df.outputs[0]
def tube_group():
    g = bpy.data.node_groups.get("SPARKS_Tubes")
    if g: return g
    g = _group("SPARKS_Tubes"); N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); sel, _ = _this_frame(g, i.outputs[0])
    mc = N("GeometryNodeMeshToCurve"); L(sel, mc.inputs[0]); ci = N("GeometryNodeCurvePrimitiveCircle"); ci.inputs["Resolution"].default_value = 6; ci.inputs["Radius"].default_value = 1
    cm = N("GeometryNodeCurveToMesh"); L(mc.outputs[0], cm.inputs[0]); L(ci.outputs[0], cm.inputs[1]); cm.inputs["Fill Caps"].default_value = True; ra = _attr(g, "rad", 'FLOAT')
    if "Scale" in cm.inputs: L(ra, cm.inputs["Scale"])
    else: sr = N("GeometryNodeSetCurveRadius"); L(mc.outputs[0], sr.inputs[0]); L(ra, sr.inputs["Radius"]); L(sr.outputs[0], cm.inputs[0])
    ss = N("GeometryNodeSetShadeSmooth"); L(cm.outputs[0], ss.inputs[0]); sm = N("GeometryNodeSetMaterial"); L(ss.outputs[0], sm.inputs[0]); sm.inputs["Material"].default_value = emit_mat(); L(sm.outputs[0], o.inputs[0]); return g
def _mesh(name, V, E, attrs, coll, F=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    if E is not None and len(E): me.edges.add(len(E)); me.edges.foreach_set("vertices", np.asarray(E, np.int32).ravel())
    for n, (typ, key, arr) in attrs.items(): me.attributes.new(n, typ, 'POINT').data.foreach_set(key, np.asarray(arr, np.float32).ravel())
    me.update(); o = bpy.data.objects.new(name, me); coll.objects.link(o); return o
def _gn(o, g): m = o.modifiers.new("GN", 'NODES'); m.node_group = g; return o
def _linear(idb):
    for lay in idb.animation_data.action.layers:
        for st in lay.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    for k in fc.keyframe_points: k.interpolation = 'LINEAR'

def build(coll, t_of_frame, frames, origin=ORIGIN, normal=NORMAL, up=UP, seed=SEED, count=3000, power=1.0, glow=1.0, exposure=.0036, beat=.0032, cam=None, px=None, colliders=None, lights=9, tag="", speed=1.0, near=None):
    """cam: function frame -> camera location (keeps far filaments from flickering); px: metres per pixel at 1 m distance"""
    frames = list(frames); Ts = {f: t_of_frame(f) for f in frames}; tmax = max(max(Ts.values()) + .004, .03)
    S = simulate(origin, normal, up, seed, count, beat, max(tmax, .08), colliders, speed=speed, near=near); V, R, C, FR, AL = [], [], [], [], []; lamp = {}
    r = np.random.default_rng(seed + 5); O = S["origin"]
    # lamps: each follows the light centre of its share of the jets
    grp = S["jet"] % lights
    for f in frames:
        F = filaments(S, Ts[f], exposure, cam(f) if cam else None, px or .000375, glow)
        if F is None: continue
        V.append(F["P"].reshape(-1, 3)); R.append(F["R"].ravel()); C.append(F["C"].reshape(-1, 3)); FR.append(np.full(F["R"].size, f)); AL.append(F["A"].ravel())
        c = F["P"].mean(1); g = grp[F["k"]]
        for i in range(lights):
            m = g == i; w = F["lum"][m]
            if w.sum() > 0: lamp.setdefault(i, {})[f] = ((c[m] * w[:, None]).sum(0) / w.sum(), w.sum(), float((F["T"][m].mean(1) * w).sum() / w.sum()))
    out = []
    if V:
        V, R, C, FR, AL = map(np.concatenate, (V, R, C, FR, AL)); n = len(V); e = np.arange(n - 1); e = e[(e % QP) != QP - 1]
        o = _mesh("SPARKS_Filaments" + tag, V, np.stack([e, e + 1], 1), dict(rad=('FLOAT', 'value', R), frame=('FLOAT', 'value', FR), glow=('FLOAT_COLOR', 'color', np.concatenate([C, AL[:, None]], 1))), coll)
        _gn(o, tube_group()); o["sparks"] = 1; out.append(o); print(f"SPARKS {n//QP} filaments over {len(frames)} frames")
    peak = max([sum(l[f][1] for l in lamp.values() if f in l) for f in frames] + [1e-9])
    for i, L in lamp.items():
        l = bpy.data.lights.new(f"SPARKS_L{i}{tag}", 'POINT'); l.shadow_soft_size = .012; o = bpy.data.objects.new(l.name, l); coll.objects.link(o); o.visible_camera = False
        for f in frames:
            if f in L: c, w, T = L[f]; o.location = c; rgb, _ = blackbody(np.array([min(T, 2350.)])); l.color = tuple(rgb[0] / rgb[0].max())
            else: w = 0
            l.energy = 26. * power * w / peak; o.keyframe_insert("location", frame=f); l.keyframe_insert("energy", frame=f); l.keyframe_insert("color", frame=f)
        _linear(o); _linear(l); out.append(o)
    out += flash(coll, Ts, S, power, glow, tag)
    ch = chips(coll, Ts, S, glow, tag); return S, out + ([ch] if ch else [])

def flash_curve(T, beat):
    """steel welding and tearing at the contact: a prick of light, a beat, the bang, then a long glow"""
    if T < 0: return 0.
    a = .55 * math.exp(-T / .0018); s = T - beat; b = 0 if s < 0 else (1 - math.exp(-s / .0004)) * (math.exp(-s / .0035) + .16 * math.exp(-s / .030)); return max(a, b)
def flash(coll, Ts, S, power, glow, tag):
    """the white-hot contact: small ragged glowing lips on the two edges plus one strong lamp"""
    O = S["origin"]; n, u, h = S["basis"]; r = np.random.default_rng(S["seed"] + 9); fr = sorted(Ts); out = []
    l = bpy.data.lights.new("SPARKS_Contact" + tag, 'POINT'); l.shadow_soft_size = .006; l.color = (1, .74, .42); lo = bpy.data.objects.new(l.name, l); coll.objects.link(lo); lo.location = O; lo.visible_camera = False
    V, R, C, FR = [], [], [], []; K = 26; base = r.normal(0, 1, (K, 3)) * .0011; dr = (r.normal(0, 1, (K, 1)) * u + r.normal(0, 1, (K, 1)) * h * .8 + r.normal(0, .35, (K, 1)) * n); sz = r.uniform(.4, 1.4, K)
    for f in fr:
        c = flash_curve(Ts[f], S["beat"]); l.energy = 46. * power * c; l.keyframe_insert("energy", frame=f)
        if c < .004: continue
        burst = Ts[f] > S["beat"]; Ln = (.0045 if burst else .0009) * c ** .5; m = K if burst else 9; rgb, _ = blackbody(np.array([2000 + 900 * min(1, c * 1.6)]))
        for i in range(m):
            q = np.linspace(-.5, 1, QP)[:, None]; V.append(O + base[i] * (1 if burst else .3) + dr[i] * q * Ln * sz[i]); R.append((.00028 + .0009 * c ** .5 * sz[i]) * np.sin(np.linspace(.15, 3.0, QP)) * (1 if burst else .95)); C.append(np.tile(rgb[0] * 900 * glow * c ** .6, (QP, 1))); FR.append(np.full(QP, f))
    _linear(l); out.append(lo)
    if V:
        V, R, C, FR = map(np.concatenate, (V, R, C, FR)); k = len(V); e = np.arange(k - 1); e = e[(e % QP) != QP - 1]
        o = _mesh("SPARKS_Core" + tag, V, np.stack([e, e + 1], 1), dict(rad=('FLOAT', 'value', R), frame=('FLOAT', 'value', FR), glow=('FLOAT_COLOR', 'color', np.concatenate([C, np.ones((k, 1))], 1))), coll); _gn(o, tube_group()); out.append(o)
    return out

def chip_mat():
    m = bpy.data.materials.get("SPARKS_Chip")
    if m: return m
    m = bpy.data.materials.new("SPARKS_Chip"); nt = _nodes(m); nt.nodes.clear(); a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_type = 'INSTANCER'; a.attribute_name = "glow"; b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (.30, .29, .28, 1); b.inputs["Metallic"].default_value = 1; b.inputs["Roughness"].default_value = .38; nt.links.new(a.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m
def chip_group():
    g = bpy.data.node_groups.get("SPARKS_Chips")
    if g: return g
    r = np.random.default_rng(3); me = bpy.data.meshes.new("SPARKS_chip"); a = np.sort(r.uniform(0, 6.28, 9)); q = r.uniform(.45, 1.1, 9)      # a torn sliver, thicker on one side
    V = [(math.cos(x) * k * 1.0, math.sin(x) * k * .45, z * (.10 + .10 * math.cos(x)) + .12 * math.cos(x * 2)) for z in (-1, 1) for x, k in zip(a, q)]; me.from_pydata(V, [], [tuple(range(8, -1, -1)), tuple(range(9, 18))] + [(i, (i + 1) % 9, 9 + (i + 1) % 9, 9 + i) for i in range(9)]); me.materials.append(chip_mat())
    ob = bpy.data.objects.new("SPARKS_chip", me)
    g = _group("SPARKS_Chips"); N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); sel, df = _this_frame(g, i.outputs[0])
    vm = N("ShaderNodeVectorMath"); vm.operation = 'SCALE'; L(_attr(g, "vel", 'FLOAT_VECTOR'), vm.inputs[0]); L(df, vm.inputs["Scale"]); sp = N("GeometryNodeSetPosition"); L(sel, sp.inputs[0]); L(vm.outputs[0], sp.inputs["Offset"])
    oi = N("GeometryNodeObjectInfo"); oi.inputs["Object"].default_value = ob; er = N("FunctionNodeEulerToRotation"); L(_attr(g, "rot", 'FLOAT_VECTOR'), er.inputs[0])
    io = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], io.inputs["Points"]); L(oi.outputs["Geometry"], io.inputs["Instance"]); L(er.outputs[0], io.inputs["Rotation"]); L(_attr(g, "size", 'FLOAT'), io.inputs["Scale"]); L(io.outputs[0], o.inputs[0]); return g
def chips(coll, Ts, S, glow, tag, count=46):
    """slivers of steel torn out of the two edges: tumbling, red hot, going dark"""
    r = np.random.default_rng(S["seed"] + 21); n, u, h = S["basis"]; O = S["origin"]; K = count; fr = sorted(Ts)
    D = r.normal(0, 1, (K, 3)); D -= (D @ n)[:, None] * n * .3; D += u * .5; D /= np.linalg.norm(D, axis=1)[:, None]; v0 = D * np.clip(r.lognormal(math.log(4.2), .5, K), 1.2, 14)[:, None]
    tb = S["beat"] + r.exponential(.0018, K); late = r.random(K) < .3; tb[late] += r.uniform(.004, .03, late.sum()); sz = np.clip(r.lognormal(math.log(.00055), .5, K), .0003, .0018); w = r.normal(0, 1, (K, 3)) * r.uniform(60, 420, K)[:, None]; r0 = r.uniform(0, 6.28, (K, 3))
    T0 = r.uniform(1450, 2050, K); tc = .035 * (sz / .0006) ** 1.1 * r.uniform(.6, 1.6, K); td = .35 * (sz / .0006); V, VE, RO, SZ, GL, FR = [], [], [], [], [], []
    for k, f in enumerate(fr):
        a = Ts[f] - tb; m = a > 0
        if not m.any(): continue
        kk = td * (1 - np.exp(-np.maximum(a, 0) / td)); x = O + v0 * kk[:, None] - np.outer(.5 * np.maximum(a, 0) ** 2 * G, (0, 0, 1)); dT = (Ts[fr[min(k + 1, len(fr) - 1)]] - Ts[fr[max(k - 1, 0)]]) / 2
        T = 500 + (T0 - 500) * np.exp(-np.maximum(a, 0) / tc); rgb, lum = blackbody(T); m &= x[:, 2] > 0
        V.append(x[m]); VE.append((v0 * np.exp(-np.maximum(a, 0) / td)[:, None] * dT)[m]); RO.append((r0 + w * np.maximum(a, 0)[:, None])[m]); SZ.append(sz[m]); GL.append((rgb * (lum ** .8 * 26 * glow)[:, None])[m]); FR.append(np.full(m.sum(), f))
    if not V: return None
    V, VE, RO, SZ, GL, FR = map(np.concatenate, (V, VE, RO, SZ, GL, FR))
    o = _mesh("SPARKS_Chips" + tag, V, None, dict(frame=('FLOAT', 'value', FR), size=('FLOAT', 'value', SZ), vel=('FLOAT_VECTOR', 'vector', VE), rot=('FLOAT_VECTOR', 'vector', RO), glow=('FLOAT_COLOR', 'color', np.concatenate([GL, np.ones((len(GL), 1))], 1))), coll); return _gn(o, chip_group())

def contact():
    """contact point and normal (A -> B) from POSE"""
    d = os.path.dirname(os.path.abspath(__file__))
    try: C = json.load(open(os.path.join(d, "clash.json"))); return tuple(C["contact"]), tuple(C["normal_A_to_B"])
    except Exception: pass
    try:
        A = json.load(open(os.path.join(d, "anchors.json"))); c = (np.array(A["A_CLASH"]["blade_mid"]) + np.array(A["B_CLASH"]["blade_mid"])) / 2
        return tuple(c), tuple(np.array(A["A_CLASH"]["edge_dir"]))
    except Exception: return ORIGIN, NORMAL
def face_curve(T, beat=.0032):
    s = T - beat; a = .30 * math.exp(-T / .0025) if T >= 0 else 0.; return a if s < 0 else max(a, (1 - math.exp(-s / .00035)) * (1.15 * math.exp(-s / .0045) + .60 * math.exp(-s / .060)))
def add(S, colliders=None, face=1.0, **k):
    """S = shot from core/shot.py. Call after S.camera()."""
    import cam as _cam
    c = bpy.data.collections.new("SPARKS"); S.scene.collection.children.link(c); T = clock(S.id); o, n = contact(); o0 = o; w = S.scene.render.resolution_x or 1920
    def loc(f):
        try:
            e = _cam.data(S.id)["f"][max(0, min(S.n + 1, int(f)))]; w, x, y, z = e["quat"]
            return e["loc"], (-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))), e["lens"] / e["fstop"] / 1000, e["focus"]
        except Exception: return tuple(S.scene.camera.matrix_world.translation)
    lens = S.scene.camera.data.lens if S.scene.camera else 50
    if colliders is None:
        try: colliders = body_proxies()
        except Exception as e: print('!! SPARKS no body proxies', repr(e))
    if "near" not in k:
        try: k["near"] = _cam.loc("S08", 40)
        except Exception: pass
    k.setdefault("origin", o); k.setdefault("normal", n); k.setdefault("px", 36 / lens / 1920)
    r = build(c, T, range(0, S.n + 2), cam=loc, colliders=colliders, **k)
    # the travelling lamps stand for hundreds of sparks: in mirror steel they would show as one fat ball, there the filaments reflect themselves
    bl = [o for o in S.scene.objects if o.type == 'MESH' and "BLADE" in o.name.upper()]
    if bl:
        x = bpy.data.collections.new("SPARKS_NOT_BLADES")
        for o in bl: x.objects.link(o)
        for co in x.collection_objects: co.light_linking.link_state = 'EXCLUDE'
        for o in c.objects:
            if o.name.startswith("SPARKS_L"): o.light_linking.receiver_collection = x
    # the faces get a second helping from the crossing point: wrinkles, brows, teeth
    fc = [o for o in S.scene.objects if o.type == 'MESH' and any(q in o.name.upper() for q in ("MASK", "KABUTO"))]
    if fc and face:
        x = bpy.data.collections.new("SPARKS_FACES"); [x.objects.link(o) for o in fc]; l = bpy.data.lights.new("SPARKS_Face", 'POINT'); l.shadow_soft_size = .02; l.color = (1, .60, .27)
        fo = bpy.data.objects.new("SPARKS_Face", l); c.objects.link(fo); fo.location = o0; fo.visible_camera = False; fo.light_linking.receiver_collection = x; P = k.get("power", 1.0)
        for f in range(0, S.n + 2): l.energy = 30. * face * P * face_curve(T(f)); l.keyframe_insert("energy", frame=f)
        _linear(l); r[1].append(fo)
    return r

# ------------------------------------------------------------------ water blown off the blades
def drop_mat():
    m = bpy.data.materials.get("SPARKS_Water")
    if m: return m
    m = bpy.data.materials.new("SPARKS_Water"); nt = _nodes(m); nt.nodes.clear(); g = nt.nodes.new("ShaderNodeBsdfGlass"); g.inputs["IOR"].default_value = 1.33; g.inputs["Roughness"].default_value = 0
    # light must reach things behind the spray: shadow rays pass
    t = nt.nodes.new("ShaderNodeBsdfTransparent"); lp = nt.nodes.new("ShaderNodeLightPath"); mx = nt.nodes.new("ShaderNodeMixShader"); nt.links.new(lp.outputs["Is Shadow Ray"], mx.inputs[0]); nt.links.new(g.outputs[0], mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0]); return m
def drop_group():
    g = bpy.data.node_groups.get("SPARKS_Drops")
    if g: return g
    g = _group("SPARKS_Drops"); N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); sel, df = _this_frame(g, i.outputs[0])
    vm = N("ShaderNodeVectorMath"); vm.operation = 'SCALE'; L(_attr(g, "vel", 'FLOAT_VECTOR'), vm.inputs[0]); L(df, vm.inputs["Scale"]); sp = N("GeometryNodeSetPosition"); L(sel, sp.inputs[0]); L(vm.outputs[0], sp.inputs["Offset"])
    ic = N("GeometryNodeMeshIcoSphere"); ic.inputs["Radius"].default_value = 1; ic.inputs["Subdivisions"].default_value = 3; ss = N("GeometryNodeSetShadeSmooth"); L(ic.outputs[0], ss.inputs[0]); sm = N("GeometryNodeSetMaterial"); L(ss.outputs[0], sm.inputs[0]); sm.inputs["Material"].default_value = drop_mat()
    al = N("FunctionNodeAlignRotationToVector"); al.axis = 'Z'; L(_attr(g, "vel", 'FLOAT_VECTOR'), al.inputs["Vector"])
    io = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], io.inputs["Points"]); L(sm.outputs[0], io.inputs["Instance"]); L(al.outputs[0], io.inputs["Rotation"]); L(_attr(g, "size", 'FLOAT_VECTOR'), io.inputs["Scale"]); L(io.outputs[0], o.inputs[0]); return g

def blade_frames():
    """tsuba, blade direction, edge direction, tip for A and B in CLASH (from POSE's anchors)"""
    A = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "anchors.json"))); out = []
    for w in "AB":
        a = A[w + "_CLASH"]; p, t, e = [np.array(a[k], float) for k in ("tsuba", "tip", "edge_dir")]; z = t - p; L = np.linalg.norm(z); z /= L; e -= z * e.dot(z); e /= np.linalg.norm(e); out.append((p, z, e, L))
    return out

def blow_build(coll, t_of_frame, frames, blades, origin=ORIGIN, seed=SEED + 3, beads=620, mist=5200, wave=260., tag=""):
    """blades: [(tsuba, dir, edge, length)]. The blow runs along the steel at `wave` m/s; each bead lets go as it passes, stretches, tears and the
    crumbs open into a ring round each blade. Before contact the beads sit on the steel (WET owns the resting beads; these start 1.5 ms before release)."""
    r = np.random.default_rng(seed); O = np.array(origin); P, U, R0, TB, TAU, OSC = [], [], [], [], [], []
    for b, (p, z, e, L) in enumerate(blades):
        x = np.cross(z, e); n = beads + mist; ism = np.arange(n) >= beads
        s = r.uniform(.03, .985, n) * L; s[ism] = np.where(r.random(mist) < .55, np.clip(np.linalg.norm(O - p) + r.normal(0, .11, mist), .02, L * .98), s[ism])
        w = r.uniform(-.012, .012, n); side = r.choice([-1, 1], n); q = p + z * s[:, None] + e * w[:, None] + x * (side * .0045)[:, None]
        # uneven: water sat in rows and patches
        patch = .5 + .5 * np.sin(s * 95 + b) * np.sin(s * 41 + 2 * b); keep = r.random(n) < .30 + .70 * patch; q, s, w, side, ism = q[keep], s[keep], w[keep], side[keep], ism[keep]; n = len(q)
        dist = np.abs(s - np.linalg.norm(O - p)); near = np.exp(-dist / .16)
        # opens as a flat ring across the blade: mostly off the flats, thrown forward over the edge and back over the spine
        a = r.normal(0, .55, n); d = x * (side * np.cos(a))[:, None] + e * np.sin(a)[:, None] + z * (np.sign(s - np.linalg.norm(O - p)) * r.uniform(.0, .45, n))[:, None] + r.normal(0, .10, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        v = np.where(ism, r.lognormal(math.log(4.6), .42, n), r.lognormal(math.log(2.1), .38, n)) * (.42 + .95 * near)
        P.append(q); U.append(d * v[:, None]); R0.append(np.where(ism, np.clip(r.lognormal(math.log(.00016), .5, n), 6e-5, 6e-4), np.clip(r.lognormal(math.log(.00062), .40, n), 2.5e-4, 1.5e-3)))
        TB.append(dist / wave + r.exponential(.0006, n) + ism * r.exponential(.0012, n)); OSC.append(r.uniform(0, 6.28, n))
    P, U, R0, TB, OSC = map(np.concatenate, (P, U, R0, TB, OSC)); TAU = np.clip(.045 * (R0 / 1.6e-4) ** 1.25, .008, .9); W = np.array([.5, 0, 0])
    V, SZ, VEL, FR = [], [], [], []
    def at(t):
        a = np.maximum(t - TB, 0)[:, None]; T = TAU[:, None]; k = T * (1 - np.exp(-a / T)); return P + (U - W) * k + W * a - np.array([0, 0, G]) * (T * (a - k))
    for f in frames:
        t = t_of_frame(f); m = TB < t
        if not m.any(): continue
        x = at(t)[m]; vel = (at(t_of_frame(f + .5) if f < max(frames) else t) - at(t_of_frame(f - .5) if f > min(frames) else t))[m]; a = (t - TB)[m]; R = R0[m]
        # just torn off: long ligaments; then they ring between cigar and pancake and settle to balls
        om = np.sqrt(8 * .072 / (1000 * R ** 3)); A = 1.1 * np.exp(-a / .0035) + .30 * np.exp(-a / (.012 + R * 20)) * np.cos(om * a + OSC[m]); st = np.clip(1 + A, .62, 2.6)
        ok = x[:, 2] > .002; V.append(x[ok]); VEL.append(vel[ok]); SZ.append(np.stack([R / np.sqrt(st), R / np.sqrt(st), R * st], 1)[ok]); FR.append(np.full(ok.sum(), f))
    if not V: return None
    V, SZ, VEL, FR = map(np.concatenate, (V, SZ, VEL, FR)); o = _mesh("SPARKS_Blowoff" + tag, V, None, dict(frame=('FLOAT', 'value', FR), size=('FLOAT_VECTOR', 'vector', SZ), vel=('FLOAT_VECTOR', 'vector', VEL)), coll)
    print(f"SPARKS blow-off {len(P)} drops"); return _gn(o, drop_group())
def blowoff(S, **k):
    c = bpy.data.collections.get("SPARKS_WATER") or bpy.data.collections.new("SPARKS_WATER")
    if c.name not in S.scene.collection.children: S.scene.collection.children.link(c)
    return blow_build(c, clock(S.id), range(0, S.n + 2), blade_frames(), origin=contact()[0], **k)

# ------------------------------------------------------------------ the steel rings
def ring_group():
    g = bpy.data.node_groups.get("SPARKS_Ring")
    if g: return g
    g = _group("SPARKS_Ring")
    for n in ("M1", "M2"): g.interface.new_socket(n, in_out='INPUT', socket_type='NodeSocketFloat')
    N, L = g.nodes.new, g.links.new; i = N("NodeGroupInput"); o = N("NodeGroupOutput"); po = N("GeometryNodeInputPosition"); sx = N("ShaderNodeSeparateXYZ"); L(po.outputs[0], sx.inputs[0]); terms = []
    for k, (w, sock) in enumerate(((2.6, "M1"), (7.4, "M2"))):          # clamped at the hands, free at the tip
        a = N("ShaderNodeMath"); a.operation = 'MULTIPLY'; L(sx.outputs[2], a.inputs[0]); a.inputs[1].default_value = w; s = N("ShaderNodeMath"); s.operation = 'SINE'; L(a.outputs[0], s.inputs[0])
        b = N("ShaderNodeMath"); b.operation = 'MULTIPLY'; L(s.outputs[0], b.inputs[0]); L(i.outputs[sock], b.inputs[1]); c = N("ShaderNodeMath"); c.operation = 'MULTIPLY'; L(b.outputs[0], c.inputs[0]); L(sx.outputs[2], c.inputs[1]); terms.append(c.outputs[0])
    ad = N("ShaderNodeMath"); L(terms[0], ad.inputs[0]); L(terms[1], ad.inputs[1]); cb = N("ShaderNodeCombineXYZ"); L(ad.outputs[0], cb.inputs[0]); sp = N("GeometryNodeSetPosition"); L(i.outputs[0], sp.inputs[0]); L(cb.outputs[0], sp.inputs["Offset"]); L(sp.outputs[0], o.inputs[0]); return g
def ring(S, colls, amp=1.0):
    """blades shiver after the hit (sideways, millimetres). colls = the two SAM collections; any object with BLADE in its name."""
    T = clock(S.id); g = ring_group(); ids = {s.name: s.identifier for s in g.interface.items_tree if s.item_type == 'SOCKET' and s.in_out == 'INPUT'}
    for q, c in enumerate(colls):
        for o in [o for o in c.all_objects if "BLADE" in o.name.upper() and o.type == 'MESH']:
            m = o.modifiers.new("RING", 'NODES'); m.node_group = g; sg = 1 - 2 * q
            for f in range(0, S.n + 2):
                t = T(f); a = 0 if t < 0 else amp
                v1 = float(sg * a * .0062 * math.exp(-max(t, 0) / .030) * math.sin(2 * math.pi * (118 + 9 * q) * max(t, 0))); v2 = float(a * .0034 * math.exp(-max(t, 0) / .013) * math.sin(2 * math.pi * (390 + 24 * q) * max(t, 0)))
                for n, v in (("M1", v1), ("M2", v2)): getattr(m.properties.inputs, ids[n]).value = v; o.keyframe_insert(f'modifiers["RING"].properties.inputs.{ids[n]}.value', frame=f)
            _linear(o)
