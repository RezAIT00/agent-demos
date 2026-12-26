"""World 1 water effects: splashes when the rain lands, the canal that leaps up into the exit drop. All frame driven."""
from io_geo import *
import io_cam as C, portal
def water_mat(name="wet", tint=(.93, .97, 1.), glow=0.):
    """real refraction for the camera, no shadows"""
    m = bpy.data.materials.new("IO_"+name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = NT(nt); gl = g.N("ShaderNodeBsdfGlass", {"Color": (*tint, 1), "Roughness": 0., "IOR": 1.33}); tr = g.N("ShaderNodeBsdfTransparent"); mx = g.N("ShaderNodeMixShader", {0: g.N("ShaderNodeLightPath").outputs["Is Shadow Ray"]}); nt.links.new(gl.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); o = mx
    if glow:
        lw = g.N("ShaderNodeLayerWeight", {0: .35}).outputs["Facing"]; e = g.N("ShaderNodeEmission", {0: (1., .40, .07, 1), 1: g.m("MULTIPLY", g.m("POWER", lw, 2.), glow)}); a = g.N("ShaderNodeAddShader"); nt.links.new(mx.outputs[0], a.inputs[0]); nt.links.new(e.outputs[0], a.inputs[1]); o = a
    nt.links.new(o.outputs[0], g.N("ShaderNodeOutputMaterial").inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def crown_mesh(name, mat, seed=0):
    """one splash crown, radius 1: flared wall with beaded points"""
    g = random.Random(seed); m = MB(); n = 48; k = 12; ph = g.uniform(0, 6); P = []; Q = []
    for i in range(n+1):
        a = 2*pi*i/n; f = .5+.5*math.cos(k*a+ph); hh = .42+.42*f**2+.1*math.sin(3*a+ph); P.append([((.55+.45*v**1.5)*math.cos(a), (.55+.45*v**1.5)*math.sin(a), hh*v) for v in np.linspace(0, 1, 7)]); Q.append([((.50+.45*v**1.5-.03*(1-v))*math.cos(a), (.50+.45*v**1.5-.03*(1-v))*math.sin(a), hh*v) for v in np.linspace(1, 0, 7)])
    m.grid([p+q for p, q in zip(P, Q)], 0, None, True)
    for j in range(k):
        a = (2*pi*j-ph)/k; r = g.uniform(.05, .10); c = np.array((1.04*math.cos(a), 1.04*math.sin(a), .92+g.uniform(0, .25))); m.lathe([(0, -r), (r*.7, -r*.7), (r, 0), (r*.7, r*.7), (0, r)], 8, 0, c=c)
        if g.random() < .6: c = c*np.array((1.2, 1.2, 1.35)); m.lathe([(0, -r*.7), (r*.5, -r*.5), (r*.7, 0), (r*.5, r*.5), (0, r*.7)], 8, 0, c=c)
    m.lathe([(0, .05), (.5, .04), (.56, 0)], 24, 0); return m.mesh(name, [mat])
def splashes(recs, parent, col, lib, mat, wave=None):
    """recs: (pos, up, size, frame it lands)"""
    cc = bpy.data.collections.new("IO_crowns"); lib.children.link(cc)
    for k in range(3): obj("IO_crown_%d" % k, crown_mesh("IO_crown_%d" % k, mat, k), cc)
    me = bpy.data.meshes.new("IO_splash"); me.from_pydata([tuple(r[0]) for r in recs], [], []); me.attributes.new("up", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [c for r in recs for c in r[1]]); me.attributes.new("sz", "FLOAT", "POINT").data.foreach_set("value", [r[2] for r in recs]); me.attributes.new("t0", "FLOAT", "POINT").data.foreach_set("value", [r[3] for r in recs]); me.attributes.new("vi", "INT", "POINT").data.foreach_set("value", [i % 3 for i in range(len(recs))])
    o = obj("IO_splash", me, col, parent); G, t, gi, go = gn("splash"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; age = t.m("SUBTRACT", f, attr(t, "t0")); sz = attr(t, "sz"); life = t.m("DIVIDE", age, t.m("ADD", 9., t.m("MULTIPLY", sz, 2.5)))
    sel = t.N("FunctionNodeBooleanMath", {0: t.N("FunctionNodeCompare", {0: life, 1: 0.}, data_type="FLOAT", operation="GREATER_THAN").outputs[0], 1: t.N("FunctionNodeCompare", {0: life, 1: 1.}, data_type="FLOAT", operation="LESS_THAN").outputs[0]}, operation="AND").outputs[0]
    ci = t.N("GeometryNodeCollectionInfo", {0: cc, 1: True, 2: True}, transform_space="ORIGINAL"); wide = t.m("MULTIPLY", sz, t.m("MULTIPLY", t.m("SQRT", t.m("MAXIMUM", life, 0.)), 1.5)); high = t.m("MULTIPLY", sz, t.m("MULTIPLY", t.m("SINE", t.m("MULTIPLY", life, pi)), 1.25))
    rot = t.N("FunctionNodeAlignRotationToVector", {"Vector": attr(t, "up", "FLOAT_VECTOR")}, axis="Z").outputs[0]
    if wave: gi = t.N("GeometryNodeSetPosition", {0: gi, "Offset": wave(t, t.N("GeometryNodeInputPosition").outputs[0])[0]}).outputs[0]      # they ride on the shock wave instead of drowning in it
    i = t.N("GeometryNodeInstanceOnPoints", {"Points": gi, "Selection": sel, "Instance": ci.outputs[0], "Pick Instance": True, "Instance Index": attr(t, "vi", "INT"), "Rotation": rot, "Scale": t.vec(wide, wide, high)}); t.put(go, i.outputs[0]); o.modifiers.new("splash", "NODES").node_group = G; return o
def leap(parent, col, mat, M4, f0, f1, top, birth, heave):
    """the canal erupts: a crown of water and a neck that throws the big drop up. Local z = up, z = 0 water level. M4 = placement"""
    nu, nv = 288, 46; V = []; A = []; Vv = []; S = []; F = []
    for sd in (1, -1):
        for i in range(nv):
            for j in range(nu): V.append((0, 0, 0)); A.append(2*pi*j/nu); Vv.append(i/(nv-1)); S.append(sd)
    ix = lambda b, i, j: b*nv*nu+i*nu+j % nu
    for i in range(nv-1):
        for j in range(nu): F.append((ix(0, i, j), ix(0, i, j+1), ix(0, i+1, j+1), ix(0, i+1, j))); F.append((ix(1, i, j), ix(1, i+1, j), ix(1, i+1, j+1), ix(1, i, j+1)))
    for j in range(nu): F.append((ix(0, nv-1, j), ix(0, nv-1, j+1), ix(1, nv-1, j+1), ix(1, nv-1, j)))
    me = bpy.data.meshes.new("IO_leap"); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(mat)
    for n, v in (("a", A), ("v", Vv), ("sd", S)): me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", v)
    o = obj("IO_leap", me, col, parent, M=M4); G, t, gi, go = gn("leap"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; a, v, sd = attr(t, "a"), attr(t, "v"), attr(t, "sd"); m = t.m; age = m("MAXIMUM", m("SUBTRACT", f, float(f0)), 0.)
    q = m("MINIMUM", m("DIVIDE", age, float(f1-f0)), 1.); rad = m("ADD", 2.2, m("MULTIPLY", m("POWER", q, .62), 5.6)); hgt = m("MULTIPLY", m("POWER", m("MAXIMUM", m("SINE", m("MULTIPLY", q, pi*.999)), 0.), .8), 8.5)
    nz = lambda k, sc, w: m("SUBTRACT", t.noise(t.vec(m("MULTIPLY", m("COSINE", a), sc), m("MULTIPLY", m("SINE", a), sc), m("ADD", m("MULTIPLY", v, .7), k)), 1., 2., dim="4D", w=m("MULTIPLY", f, w)), .5)
    fing = m("POWER", m("ADD", .5, m("MULTIPLY", .5, m("COSINE", m("ADD", m("MULTIPLY", a, 22.), m("MULTIPLY", nz(3., 1.2, .01), 9.))))), 2.); hh = m("MULTIPLY", hgt, m("ADD", m("ADD", .62, m("MULTIPLY", nz(0., 1.1, .015), .9)), m("MULTIPLY", fing, m("MULTIPLY", m("POWER", v, 2.), .42))))
    r = m("ADD", m("MULTIPLY", rad, m("ADD", .78, m("MULTIPLY", m("POWER", v, 1.7), .42))), m("MULTIPLY", nz(7., 2.4, .03), m("MULTIPLY", v, .9))); th = m("ADD", .03, m("MULTIPLY", m("POWER", v, 7.), m("MULTIPLY", m("ADD", .3, fing), .26))); th = m("ADD", th, m("MULTIPLY", m("POWER", m("SUBTRACT", 1., v), 4.), .5)); r = m("ADD", r, m("MULTIPLY", th, sd))
    pos = t.vec(m("MULTIPLY", r, m("COSINE", a)), m("MULTIPLY", r, m("SINE", a)), m("SUBTRACT", m("MULTIPLY", hh, v), m("ADD", .3, m("MULTIPLY", m("POWER", q, 8.), 1.6)))); sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": pos}); t.put(go, sp.outputs[0]); o.modifiers.new("leap", "NODES").node_group = G
    # neck
    nu, nv = 64, 70; V = []; A = []; Vv = []; F = []
    for i in range(nv):
        for j in range(nu): V.append((0, 0, 0)); A.append(2*pi*j/nu); Vv.append(i/(nv-1))
    for i in range(nv-1):
        for j in range(nu): F.append((i*nu+j, i*nu+(j+1) % nu, (i+1)*nu+(j+1) % nu, (i+1)*nu+j))
    me = bpy.data.meshes.new("IO_neck"); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(mat)
    for n, v in (("a", A), ("v", Vv)): me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", v)
    o2 = obj("IO_neck", me, col, parent, M=M4); G, t, gi, go = gn("neck"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; a, v = attr(t, "a"), attr(t, "v"); m = t.m; q = m("DIVIDE", m("SUBTRACT", f, float(f0)), float(f1-f0+8)); pin = t.ramp(q, .25, 1., 1., .02)
    prof = m("ADD", m("MULTIPLY", m("EXPONENT", m("MULTIPLY", v, -7.)), 3.4), m("MULTIPLY", m("ADD", m("MULTIPLY", m("POWER", v, 5.), 2.2), m("ADD", .55, m("MULTIPLY", m("SINE", m("ADD", m("MULTIPLY", v, 21.), m("MULTIPLY", f, -.5))), .16))), pin)); rr = m("MULTIPLY", prof, m("ADD", 1., m("MULTIPLY", m("SINE", m("ADD", m("MULTIPLY", a, 3.), m("ADD", m("MULTIPLY", v, 9.), m("MULTIPLY", f, .2)))), .10)))
    H = t.key("height", [(f_, max(.05, float(birth(f_)[0]))) for f_ in range(355, 377)]+[(377, top+.1), (378, top)]); rr = m("MULTIPLY", rr, t.key("thick", [(355, .15), (358, .62), (362, 1.), (376, 1.)])); pos = t.vec(m("MULTIPLY", rr, m("COSINE", a)), m("MULTIPLY", rr, m("SINE", a)), m("SUBTRACT", m("MULTIPLY", v, H), .3)); sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": pos}); t.put(go, sp.outputs[0]); o2.modifiers.new("neck", "NODES").node_group = G
    # drops thrown off the crown
    g = np.random.default_rng(9); N = 420; an = g.uniform(0, 2*pi, N); sp_ = g.uniform(.10, .42, N); vz = g.uniform(.35, 1.05, N); t0 = f0+g.uniform(1, 9, N); rr = g.uniform(.05, .30, N)**1.2; b = portal._ico("IO_bead", 3); b.materials.append(mat); bo = obj("IO_bead", b, bpy.data.collections["IO_lib"])
    me = bpy.data.meshes.new("IO_beads"); me.from_pydata([(3.*math.cos(x), 3.*math.sin(x), 0) for x in an], [], []); me.attributes.new("vel", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", [c for x, s, z in zip(an, sp_, vz) for c in (s*math.cos(x), s*math.sin(x), z)]); me.attributes.new("t0", "FLOAT", "POINT").data.foreach_set("value", t0); me.attributes.new("sz", "FLOAT", "POINT").data.foreach_set("value", rr)
    o3 = obj("IO_beads", me, col, parent, M=M4); G, t, gi, go = gn("beads"); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]; m = t.m; age = m("SUBTRACT", f, attr(t, "t0")); p = t.v("ADD", t.N("GeometryNodeInputPosition").outputs[0], t.v("SCALE", attr(t, "vel", "FLOAT_VECTOR"), scale=age)); p = t.v("ADD", p, t.vec(0., 0., m("MULTIPLY", m("MULTIPLY", age, age), -.0135)))
    sp = t.N("GeometryNodeSetPosition", {0: gi, "Position": p}); z = t.xyz(p)[2]; sel = t.N("FunctionNodeBooleanMath", {0: t.N("FunctionNodeCompare", {0: age, 1: 0.}, data_type="FLOAT", operation="GREATER_THAN").outputs[0], 1: t.N("FunctionNodeCompare", {0: z, 1: -.4}, data_type="FLOAT", operation="GREATER_THAN").outputs[0]}, operation="AND").outputs[0]; i = t.N("GeometryNodeInstanceOnPoints", {"Points": sp.outputs[0], "Selection": sel, "Instance": t.N("GeometryNodeObjectInfo", {0: bo}).outputs["Geometry"], "Scale": attr(t, "sz")}); t.put(go, i.outputs[0]); o3.modifiers.new("beads", "NODES").node_group = G
    ff_ = np.arange(384, 406); up_ = np.array(M4)[:3, 2]; up_ = up_/np.linalg.norm(up_)
    for ob in (o, o2, o3):
        ob.visible_shadow = False
        for k_ in range(3): curve(ob, "location", k_, ff_, [float(ob.location[k_])+up_[k_]*heave(0., x_) for x_ in ff_])      # crown and neck are lifted together with the canal
        for fr, h in ((356, True), (357, False)) if ob is o2 else ((f0-1, True), (f0, False)): ob.hide_render = h; ob.keyframe_insert("hide_render", frame=fr)
    return o, o2, o3
