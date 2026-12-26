"""rain: a million drops, streaks, near macro drops, the ball"""
import bpy, numpy as np, math
import fr_motion as M, fr_nodes as N
from fr_motion import FR, IX
try: from fr_flyby import OUT as FLYBY          # written by tools/giants.py
except ImportError: FLYBY = {}
def pt_water():
    """glass for POINT CLOUD spheres. Cycles points have no back side, so the two refractions of a full water sphere are folded into one:
    total deviation 2(ti-tt), produced by a Refraction BSDF (ior 10) with the normal that Snell's law needs for that direction. Exact for spheres."""
    m, t, o = N.material("FR_ptwater"); m.cycles.use_bump_map_correction = False
    g = t.n("ShaderNodeNewGeometry"); n = g.outputs["Normal"]; I = g.outputs["Incoming"]; c = t.m("MINIMUM", t.m("MAXIMUM", t.v("DOT_PRODUCT", I, n), .0005), .99999)
    ti = t.m("ARCCOSINE", c); tt = t.m("ARCSINE", t.m("DIVIDE", t.m("SINE", ti), 1.333)); dl = t.m("MULTIPLY", t.m("SUBTRACT", ti, tt), 2.)
    din = t.v("SCALE", I, scale=-1.); tv = t.v("NORMALIZE", t.v("SUBTRACT", t.v("SCALE", din, scale=t.m("MULTIPLY", c, -1.)), n))   # -n - (din . -n) din
    dout = t.v("ADD", t.v("SCALE", din, scale=t.m("COSINE", dl)), t.v("SCALE", tv, scale=t.m("SINE", dl)))
    nn = t.v("NORMALIZE", t.v("SUBTRACT", din, t.v("SCALE", dout, scale=10.)))
    rf = t.n("ShaderNodeBsdfRefraction", {"Color": (1, 1, 1, 1), "Roughness": 0., "IOR": 10., "Normal": nn}); gl = t.n("ShaderNodeBsdfAnisotropic" if hasattr(bpy.types, "XX") else "ShaderNodeBsdfGlossy", {"Color": (1, 1, 1, 1), "Roughness": 0.})
    fr = t.n("ShaderNodeFresnel", {"IOR": 1.333}); mx = t.n("ShaderNodeMixShader", {0: fr.outputs[0], 1: rf.outputs[0], 2: gl.outputs[0]}); t.set(o, 0, t.n("ShaderNodeAddShader", {0: mx.outputs[0], 1: t.n("ShaderNodeEmission", {0: t.n("ShaderNodeAttribute", attribute_name="lcol").outputs["Color"], 1: t.m("MULTIPLY", t.m("POWER", c, 5.), 3.6)}).outputs[0]}).outputs[0]); return m
def water(name="FR_water"):
    m, t, o = N.material(name); t.set(o, 0, t.n("ShaderNodeBsdfGlass", {"Color": (1, 1, 1, 1), "Roughness": 0., "IOR": 1.333}, 0)); return m
def lamp_water():
    """near drops: water that the shock ring turns into lamps"""
    m, t, o = N.material("FR_lampwater"); lw = t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; e = t.n("ShaderNodeEmission", {0: t.n("ShaderNodeAttribute", attribute_name="lcol", attribute_type="INSTANCER").outputs["Color"], 1: t.m("ADD", t.m("MULTIPLY", t.m("POWER", lw, 7.), .55), t.m("MULTIPLY", t.m("POWER", t.m("SUBTRACT", 1., lw), 7.), 4.2))}); la = t.n("ShaderNodeAttribute", attribute_name="lcol", attribute_type="INSTANCER"); tint = t.mix(t.m("MULTIPLY", t.v("LENGTH", la.outputs["Vector"]), .62, clamp=True), (1, 1, 1, 1), t.mix(.22, la.outputs["Color"], (1, 1, 1, 1), "RGBA"), "RGBA")
    t.set(o, 0, t.n("ShaderNodeAddShader", {0: t.n("ShaderNodeBsdfGlass", {"Color": tint, "Roughness": 0., "IOR": 1.333}).outputs[0], 1: e.outputs[0]}).outputs[0]); return m
def shock(t, pos, fr):
    """the ring of the second strike: lifts every hanging drop and lights it. returns lift vector, lamp colour"""
    q = t.sep(t.v("MULTIPLY", t.v("SUBTRACT", pos, tuple(M.HIT_P)), (1, 1, 0))); d = t.m("SQRT", t.m("ADD", t.m("MULTIPLY", q[0], q[0]), t.m("MULTIPLY", q[1], q[1]))); s = t.m("SUBTRACT", t.m("SUBTRACT", fr, float(M.HIT)), t.m("DIVIDE", d, M.HIT_V)); on = t.m("GREATER_THAN", s, 0.); s = t.m("MAXIMUM", s, 0.)
    rv = t.n("FunctionNodeRandomValue", {"ID": t.n("GeometryNodeInputIndex").outputs[0], "Seed": 5}, data_type="FLOAT"); R = next(x for x in rv.outputs if x.enabled); ex = lambda k: t.m("EXPONENT", t.m("MULTIPLY", s, -1./k))
    H = t.m("MULTIPLY", t.m("MULTIPLY", 3.0, t.m("EXPONENT", t.m("DIVIDE", d, -60.))), t.rng(R, 0, 1, .45, 1.5)); up = t.m("MULTIPLY", t.m("MULTIPLY", H, t.m("SUBTRACT", 1., ex(6.))), t.m("ADD", 1., t.m("MULTIPLY", t.m("MULTIPLY", ex(9.), .28), t.m("SINE", t.m("MULTIPLY", s, .6)))))
    lamp = t.m("MULTIPLY", t.m("MULTIPLY", on, t.m("ADD", .34, t.m("MULTIPLY", ex(11.), .9))), t.rng(fr, 1098, 1146, 1., 0.)); col = t.mix(t.m("GREATER_THAN", R, .46), (.30, .015, 1.), (.0, .50, 1.), "VECTOR")
    return t.xyz(0, 0, up), t.v("SCALE", col, scale=lamp)
def rush_water():
    """drops racing into the ball: water, plus the light of the storm core scattered forward through them"""
    m, t, o = N.material("FR_rushwater"); g = t.n("ShaderNodeNewGeometry"); nc = t.v("NORMALIZE", t.n("ShaderNodeVectorTransform", {0: g.outputs["Normal"]}, vector_type="NORMAL", convert_from="WORLD", convert_to="CAMERA").outputs[0])       # clear water between a pink and a cyan strip lamp
    def strip(L, col, p, k): L = np.array(L, float); L /= np.linalg.norm(L); return t.n("ShaderNodeEmission", {0: (*col, 1), 1: t.m("MULTIPLY", t.m("SUBTRACT", 1., g.outputs["Backfacing"]), t.m("MULTIPLY", t.m("POWER", t.m("MAXIMUM", t.v("DOT_PRODUCT", nc, tuple(L)), 0.), p), k))}).outputs[0]
    # camera space of Cycles: x right, y up, z into the picture, so a normal that faces us has z < 0
    E = [strip((-.84, .44, -.26), (1, .07, .40), 75., 5.0), strip((.90, -.32, -.24), (.03, .55, 1), 60., 5.0), strip((-.35, .62, -.70), (1, .95, .92), 420., 16.)]; s = t.n("ShaderNodeBsdfGlass", {"Color": (.93, .98, 1, 1), "Roughness": 0., "IOR": 1.333}).outputs[0]
    for e in E: s = t.n("ShaderNodeAddShader", {0: s, 1: e}).outputs[0]
    t.set(o, 0, s); return m
def path_dist(P):
    """distance of rest points to the camera path in rest space, 962..1215"""
    C = M.CAM_REST[IX(916):IX(1216):2]; d = np.full(len(P), 1e9)
    for a in range(0, len(P), 40000): d[a:a+40000] = np.sqrt(((P[a:a+40000, None]-C[None])**2).sum(-1)).min(1)
    return d
def hang_points(n, r):
    P = np.c_[r.uniform(-50, 50, n), -14+150*r.random(n)**1.4, r.uniform(.2, 95, n)]; d = path_dist(P); k = d > 1.0; P, d = P[k], d[k]
    return P, np.clip(.00062*d, .0022, .05)*np.exp(r.normal(0, .75, len(d))).clip(.3, 5)
def fall_points(n, r):
    C = M.CAM_REST[IX(950)]; P = np.c_[r.uniform(-20, 20, n)+C[0], r.uniform(-26, 40, n), r.uniform(-135, 12, n)]; d = path_dist(P); k = (d > 1.35); P, d = P[k], d[k]
    return P, np.clip(.0016*d, .004, .10)*r.uniform(.55, 1.45, len(d))
def short_streak(P, share=.25):
    """True where a falling drop never draws a line longer than this share of the picture height (966-1000)"""
    ok = np.ones(len(P), bool)
    for f in range(966, 1001, 2):
        q = P-M.CAM_REST[IX(f)]; d = np.linalg.norm(q, axis=1); ok &= (q@M.CAM_FWD[IX(f)] < 0) | (np.linalg.norm(M.STREAK[IX(f)])*1.09/(1.5*np.maximum(d, .05)) < share)
    return ok
def rain_water():
    """falling rain: a clear glass smear, thin at both ends. It gathers the light of whatever is behind it; the nearest lamp adds a breath of its colour"""
    m, t, o = N.material("FR_rainline"); lw = t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; z = t.sep(t.n("ShaderNodeTexCoord").outputs["Object"])[2]; rd = t.n("ShaderNodeObjectInfo").outputs["Random"]; at = t.n("ShaderNodeAttribute", attribute_name="lcol", attribute_type="INSTANCER").outputs["Color"]; f = FR.astype(float)
    gv = t.n("ShaderNodeValue"); gv.name = "FR_lineglow"; N.key_path(m.node_tree, 'nodes["FR_lineglow"].outputs[0].default_value', FR, .30+.60*M.ss(f, 984, 993))          # over the bright road the glass alone draws the line; against the black sky it needs the lamp
    tp = t.m("POWER", t.m("MAXIMUM", t.m("SUBTRACT", 1., t.m("MULTIPLY", z, z)), 0.), t.rng(t.m("FRACT", t.m("MULTIPLY", rd, 3.77)), 0, 1, .7, 2.6)); bd = t.m("ADD", .66, t.m("MULTIPLY", .34, t.m("SINE", t.m("ADD", t.m("MULTIPLY", z, t.rng(rd, 0, 1, 5., 13.)), t.m("MULTIPLY", rd, 40.))))); fc = t.m("MULTIPLY", tp, t.m("POWER", t.m("SUBTRACT", 1., lw), .8)); br = t.m("ADD", .12, t.m("MULTIPLY", t.m("POWER", t.m("FRACT", t.m("MULTIPLY", rd, 7.31)), 2.6), 2.3))
    g = t.n("ShaderNodeMixShader", {0: t.m("MULTIPLY", fc, .85), 1: t.n("ShaderNodeBsdfTransparent").outputs[0], 2: t.n("ShaderNodeBsdfGlass", {"Color": (1.20, 1.20, 1.22, 1), "Roughness": 0., "IOR": 1.333}).outputs[0]}).outputs[0]
    k = t.m("MULTIPLY", t.m("MULTIPLY", t.m("MULTIPLY", fc, bd), br), gv.outputs[0]); e = t.n("ShaderNodeEmission", {0: t.mix(1., at, (.045, .055, .080, 1), "RGBA", "ADD"), 1: t.m("MULTIPLY", k, 1.5)}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeAddShader", {0: g, 1: e}).outputs[0]); m.cycles.emission_sampling = "NONE"; return m
def spindle(name, seed, mat, NT=12, NZ=36):
    """the path a drop draws in one frame: runs out to nothing at both ends, never the same thickness twice"""
    r = np.random.default_rng(seed); z = -np.cos(np.linspace(0, np.pi, NZ+1)); a, b, c0 = r.uniform(0, 6.28, 3); u = (z+1)/2; pk = r.uniform(.40, .62); q = np.where(u < pk, u/pk, (1-u)/(1-pk)); R = np.sin(q*np.pi/2)**1.25*(1+.16*np.sin(5.3*z+a)+.10*np.sin(9.1*z+b)); th = np.arange(NT)/NT*2*np.pi; w = .10*np.sin(2.1*z+c0)*q
    V = [(R[i]*math.cos(k)+w[i], R[i]*math.sin(k), z[i]) for i in range(1, NZ) for k in th]+[(0, 0, -1.), (0, 0, 1.)]; n = (NZ-1)*NT; F = [(i*NT+j, i*NT+(j+1) % NT, (i+1)*NT+(j+1) % NT, (i+1)*NT+j) for i in range(NZ-2) for j in range(NT)]+[(n, (j+1) % NT, j) for j in range(NT)]+[(n+1, (NZ-2)*NT+j, (NZ-2)*NT+(j+1) % NT) for j in range(NT)]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.shade_smooth(); me.materials.append(mat); me.update(); return me
def light_points(E, obj, coll):
    """every lamp, sign and headlight near the fall as a point with its colour: the rain asks for the nearest one"""
    kk = {e.name: M.SLABS[k] for k, e in enumerate(E)}; P = []; Q = []
    for o in bpy.context.scene.objects:
        if o.type != "LIGHT" or not o.name.startswith(("FR_area", "FR_spot", "FR_shopl", "FR_winl", "FR_beam", "FR_lantl")) or not o.parent: continue
        L = np.array(o.location, float); q = o.parent
        if q.name not in kk: L = L*np.array([1, math.copysign(1, math.cos(q.rotation_euler[2])), 1])+np.array(q.location, float); q = q.parent
        if q is None or q.name not in kk: continue
        L[1] += kk[q.name]
        if not -60 < L[1] < 75: continue
        c = np.array(o.data.color, float); P.append(L); Q.append(c/max(c.max(), 1e-6))
    me = points_mesh("FR_lightpts", np.array(P), dict(lc=np.array(Q))); o = obj("FR_lightpts", me, coll); o.hide_render = True; print("FR light points for the rain", len(P)); return o
def micro_water():
    """clear water for the little splashes. The only highlight is the mirror image of the nearest real lamp (its colour and direction come with the splash)"""
    m, t, o = N.material("FR_microwater"); g = t.n("ShaderNodeNewGeometry"); A = lambda q: t.n("ShaderNodeAttribute", attribute_name=q, attribute_type="INSTANCER").outputs
    H = t.v("NORMALIZE", t.v("ADD", A("ldir")["Vector"], g.outputs["Incoming"])); sp = t.m("POWER", t.m("MAXIMUM", t.v("DOT_PRODUCT", g.outputs["Normal"], H), 0.), 38.); k = t.m("MULTIPLY", t.m("MULTIPLY", sp, 7.5), t.m("SUBTRACT", 1., g.outputs["Backfacing"]))
    t.set(o, 0, t.n("ShaderNodeAddShader", {0: t.n("ShaderNodeBsdfGlass", {"Color": (.98, .99, 1, 1), "Roughness": 0., "IOR": 1.333}).outputs[0], 1: t.n("ShaderNodeEmission", {0: t.mix(.25, A("lcol")["Color"], (1, 1, 1, 1), "RGBA", "MULTIPLY"), 1: k}).outputs[0]}).outputs[0]); return m
def micro_crown(name, seed, mat, NT=60, NS=11):
    """the crown of ONE raindrop on asphalt: a thin leaning wall of water, uneven, with a round lip that runs out into small points. outer radius 1, closed skin"""
    r = np.random.default_rng(seed); th = np.arange(NT)/NT*2*np.pi; s1 = 1-(1-np.linspace(0, 1, NS))**1.7; S = np.r_[s1, s1[::-1]]; T, SS = np.meshgrid(th, S); _, SD = np.meshgrid(th, np.r_[np.ones(NS), -np.ones(NS)]); K = int(r.integers(8, 13)); q = r.uniform(0, 6.28, 6)
    fin = (.5+.5*np.cos(K*T+.9*np.sin(2*T+q[0])+.6*np.sin(3*T+q[1])))**4*(.55+.45*np.sin(3*T+q[2])); top = .50*(1+.34*np.sin(T+q[3])+.20*np.sin(2*T+q[4]))+.30*fin
    rr = .56+.40*SS**1.6*(1+.07*np.sin(3*T+q[5]))+.13*fin*SS**3; z = top*SS**.85; half = (.017*(1-.35*SS)+(.030+.026*fin)*np.exp(-((1-SS)/.10)**2)+.03*np.exp(-(SS/.12)**2))*np.sqrt(np.clip(1-SS**26, .0, 1))
    V = np.stack([(rr+SD*half)*np.cos(T), (rr+SD*half)*np.sin(T), z+.0*SD], -1).reshape(-1, 3); n2 = 2*NS; F = [(i*NT+j, i*NT+(j+1) % NT, ((i+1) % n2)*NT+(j+1) % NT, ((i+1) % n2)*NT+j) for i in range(n2) if i != NS-1 for j in range(NT)]
    F += [((NS-1)*NT+j, (NS-1)*NT+(j+1) % NT, NS*NT+(j+1) % NT, NS*NT+j) for j in range(NT)]
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F); me.shade_smooth(); me.materials.append(mat); me.update(); return me
def light_at(t, pos, d0=5., gain=2.2):
    """nearest real light of a point: colour with falloff, direction"""
    lp = t.n("GeometryNodeObjectInfo", {0: bpy.data.objects["FR_lightpts"]}, transform_space="ORIGINAL"); lg = next(v for v in lp.outputs if v.name == "Geometry"); ix = t.n("GeometryNodeSampleNearest", {0: lg, 1: pos}).outputs[0]
    def smp(val): d = t.n("GeometryNodeSampleIndex", {0: lg}, data_type="FLOAT_VECTOR"); t.set(d, next(i for i, v in enumerate(d.inputs) if v.name == "Value" and v.enabled), val); t.set(d, "Index", ix); return next(v for v in d.outputs if v.enabled)
    L = t.v("SUBTRACT", smp(t.n("GeometryNodeInputPosition").outputs[0]), pos); lit = t.m("DIVIDE", gain, t.m("ADD", 1., t.m("POWER", t.m("DIVIDE", t.v("LENGTH", L), d0), 2.)))
    return t.v("SCALE", smp(t.n("GeometryNodeInputNamedAttribute", {0: "lc"}, data_type="FLOAT_VECTOR").outputs[0]), scale=lit), t.v("NORMALIZE", L)
def bounce(obj, c, coll, r=None):
    """rain that hits the road while we fall: little clear crowns open and close on the asphalt, beads fly off them. In the puddles the rings of the water do it alone. Stops with the world, then FR_splash stands there"""
    from fr_mats import puddle_level
    r = np.random.default_rng(961); n = 2700; T = 13.; x, y = r.uniform(-9, 9, n), np.where(r.random(n) < .72, r.uniform(-19, -1, n), r.uniform(-30, 24, n)); n = len(x); ph = r.random(n); sc = np.exp(r.normal(np.log(.030), .34, n)).clip(.014, .055); mw = micro_water(); fl = coll("FR_micro_lib"); fl.hide_render = True
    for i in range(6): obj("FR_mc%d" % i, micro_crown("FR_mc%d" % i, 700+i, mw), fl)
    fpx = 1350*np.asarray(M.CAM_LENS, float)/36.
    def tree(name, P, A, lib, crown):
        me = points_mesh(name, P, A); o = obj(name, me, c); g, t, gi, go = N.geogroup(name+"_gn", [("Cam", "NodeSocketVector", None), ("Px", "NodeSocketFloat", .001)]); at = lambda q, ty="FLOAT": t.n("GeometryNodeInputNamedAttribute", {0: q}, data_type=ty).outputs[0]; now = t.n("GeometryNodeInputSceneTime").outputs["Frame"]; fr = t.m("ADD", now, t.m("MULTIPLY", at("ph"), T)); cy = t.m("FLOOR", t.m("DIVIDE", fr, T)); a = t.m("SUBTRACT", fr, t.m("MULTIPLY", cy, T))
        def rnd(q): d = t.n("FunctionNodeRandomValue", {"ID": t.m("ADD", at("site"), t.m("MULTIPLY", cy, 5003.)), "Seed": q}, data_type="FLOAT"); return next(v for v in d.outputs if v.enabled)
        jx, jy = t.rng(rnd(1), 0, 1, -.35, .35), t.rng(rnd(2), 0, 1, -.35, .35); p0 = t.v("ADD", t.n("GeometryNodeInputPosition").outputs[0], t.xyz(jx, jy, 0)); q0 = t.v("ADD", at("home", "FLOAT_VECTOR"), t.xyz(jx, jy, 0)); dry = t.m("LESS_THAN", puddle_level(t, q0), .485); on = t.m("MULTIPLY", t.rng(now, 961.5, 969), dry)
        dist = t.v("DISTANCE", q0, gi.outputs["Cam"]); on = t.m("MULTIPLY", on, t.rng(dist, .5, 1.)); px = t.m("MULTIPLY", dist, gi.outputs["Px"]); pos = p0
        if crown: q = t.m("MINIMUM", t.m("DIVIDE", a, 7.5), 1.); R = t.m("MULTIPLY", t.m("MULTIPLY", t.m("MINIMUM", at("rad"), t.m("MULTIPLY", px, 10.5)), on), t.m("MULTIPLY", t.m("POWER", q, .45), t.m("LESS_THAN", q, .999))); sc_ = t.xyz(R, R, t.m("MULTIPLY", R, t.m("MULTIPLY", 1.25, t.m("SINE", t.m("MULTIPLY", q, math.pi))))); rot = t.xyz(0, 0, t.m("MULTIPLY", rnd(3), 6.28))
        else: s_ = t.m("DIVIDE", t.m("MAXIMUM", t.m("SUBTRACT", a, 1.5), 0.), 30.); v = at("v", "FLOAT_VECTOR"); fall = t.xyz(0, 0, t.m("MULTIPLY", t.m("MULTIPLY", s_, s_), -4.9)); pos = t.v("ADD", p0, t.v("ADD", t.v("SCALE", v, scale=s_), fall)); R = t.m("MULTIPLY", t.m("MULTIPLY", t.m("MINIMUM", at("rad"), t.m("MULTIPLY", px, 2.2)), on), t.m("MULTIPLY", t.m("GREATER_THAN", a, 1.5), t.m("GREATER_THAN", t.sep(pos)[2], .0))); sc_ = t.xyz(R, R, R); rot = (0, 0, 0)
        lc, ld = light_at(t, q0); cap = t.n("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Position": pos}).outputs[0]
        # everything is worked out at the resting place, before the points move
        geo = gi.outputs[0]
        for nm, val in (("sz", sc_), ("ro", rot), ("lcol", lc), ("ldir", ld), ("po", pos)): geo = t.n("GeometryNodeStoreNamedAttribute", {0: geo, "Name": nm, "Value": val}, data_type="FLOAT_VECTOR").outputs[0]
        geo = t.n("GeometryNodeDeleteGeometry", {0: geo, "Selection": t.n("FunctionNodeCompare", {0: t.sep(at("sz", "FLOAT_VECTOR"))[0], 1: 1e-5}, operation="LESS_THAN").outputs[0]}).outputs[0]; geo = t.n("GeometryNodeSetPosition", {"Geometry": geo, "Position": at("po", "FLOAT_VECTOR")}).outputs[0]
        t.link(t.n("GeometryNodeInstanceOnPoints", {"Points": t.n("GeometryNodeMeshToPoints", {0: geo}).outputs[0], "Instance": t.n("GeometryNodeCollectionInfo", {0: lib, 1: True, 2: True}).outputs[0], "Pick Instance": True, "Rotation": at("ro", "FLOAT_VECTOR"), "Scale": at("sz", "FLOAT_VECTOR")}).outputs[0], go.inputs[0]); md = N.add_mod(o, g); N.key_path(o, "hide_render", FR, ((FR < 962) | (FR >= M.STOP)).astype(float))
        for i in range(3): N.key_path(o, N.in_path(md, g, "Cam"), FR, M.CAM_POS[:, i], i)
        N.key_path(o, N.in_path(md, g, "Px"), FR, 1./fpx)
    H = np.c_[x, y, np.zeros(n)]; tree("FR_bounce", H, dict(rad=sc, ph=ph, site=np.arange(n, dtype=float), home=H), fl, True)
    m = 6; I = np.repeat(np.arange(n), m); a = r.uniform(0, 6.28, n*m); vh = r.uniform(.15, .70, n*m); D = np.stack([np.cos(a), np.sin(a), np.zeros(n*m)], 1); V = D*vh[:, None]+np.array([0, 0, 1.])*r.uniform(.7, 2.1, n*m)[:, None]; lib = coll("FR_bdrop_lib"); lib.hide_render = True; obj("FR_bdrop", ico("FR_bdrop", 2, mw), lib)
    tree("FR_bounced", H[I]+D*(sc[I]*.8)[:, None]+np.array([0, 0, .012]), dict(rad=r.uniform(.0022, .0058, n*m), ph=ph[I], site=I.astype(float), v=V, home=H[I]), lib, False)
def one_frame_giants(P, rad, a=1000, b=1066, share=.20, dwell=3):
    """drops that fill more than `share` of the picture width for fewer than `dwell` frames while time stands still: they read as a broken frame"""
    S = []
    for f in range(a-1, b+2):
        q = M.project(P, f); k = 18./M.CAM_LENS[IX(f)]; w = rad/(np.maximum(q[:, 2], .02)*k*.8); S.append(np.where((q[:, 2] > .02) & (np.abs(q[:, 0]) < 1+w) & (np.abs(q[:, 1]) < 1+w*.8), w, 0.))
    S = np.array(S); return (S.max(0) > share) & ((S > .45*S.max(0)).sum(0) < dwell), S.max(0)
def road_rain(n=1500, want=55):
    """978-988 we look down at the dark road from close by: rain between the lens and the road"""
    r = np.random.default_rng(981); out = []
    for i in range(n):
        f = r.integers(977, 990); a, b = M.screen_to_world(f, *r.uniform(-1.1, 1.1, 2), 1.), M.CAM_POS[IX(f)]; v = a-b; far = min(16., (b[2]-.1)/max(-v[2], 1e-3)) if v[2] < 0 else 16.
        if far > 2.6: out.append(b+v*r.uniform(2.6, far)-M.RAIN_OFF[IX(f)])
    P = np.array(out); P = P[(path_dist(P) > 1.3) & short_streak(P)]
    def seen(Q, f): W = Q+M.RAIN_OFF[IX(f)]; q = M.project(W, f); return (W[:, 2] > .05) & (q[:, 2] > 1.) & (np.abs(q[:, 0]) < 1) & (np.abs(q[:, 1]) < 1)
    V = np.array([seen(P, f) for f in range(974, 1000)]); cnt = np.zeros(len(V), int); keep = []
    for i in range(len(P)):          # take a drop only while every frame it appears in still has room: an even shower
        if V[:, i].any() and (cnt[V[:, i]] < want).all(): keep.append(i); cnt += V[:, i]
    print("FR road rain", len(keep), "drops, seen per frame 974-999:", cnt.tolist()); return P[keep]
def points_mesh(name, P, attrs):
    if name in FLYBY and "rad" in attrs: q = np.array(attrs["rad"], float); q[FLYBY[name]] = 0.; attrs = dict(attrs, rad=q); print("FR flyby", name, len(FLYBY[name]), "drops out, they filled the picture for a frame or two")
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set("co", P.astype("f4").ravel())
    for k, v in attrs.items():
        if v.ndim == 1: a = me.attributes.new(k, "FLOAT", "POINT"); a.data.foreach_set("value", v.astype("f4"))
        else: a = me.attributes.new(k, "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", v.astype("f4").ravel())
    me.update(); return me
def motion_nodes(t, g, gi, geo, df=0.):
    """shared: rest position -> position at this frame (fall offset, then the reverse rush into the ball). returns geometry, radius socket"""
    at = lambda nm, ty="FLOAT": t.n("GeometryNodeInputNamedAttribute", {0: nm}, data_type=ty).outputs[0]
    pos = t.n("GeometryNodeInputPosition").outputs[0]; fr = t.m("ADD", t.n("GeometryNodeInputSceneTime").outputs["Frame"], df); off = gi.outputs["Fall"]; rad = at("rad"); t0 = at("t0"); du = at("dur"); br = gi.outputs["Ball"]
    p = t.rng(fr, t0, t.m("ADD", t0, du)); e = t.m("POWER", p, 1.9)
    dr = at("land", "FLOAT_VECTOR"); C = t.xyz(*M.BALL_C); target = t.v("ADD", C, t.v("SCALE", dr, scale=t.m("MULTIPLY", br, .97)))
    lift = t.xyz(0, 0, t.m("MULTIPLY", t.m("MULTIPLY", t.m("MULTIPLY", p, t.m("SUBTRACT", 1., p)), 4.), at("lift"))); sh, lc = shock(t, pos, fr); t.lcol = lc; cur = t.v("ADD", t.v("ADD", t.v("ADD", pos, off), lift), sh); P = t.mix(e, cur, target, "VECTOR")
    return P, t.m("MULTIPLY", t.m("MULTIPLY", rad, t.rng(p, .55, 1., 1., 0.)), t.m("MULTIPLY", t.mix(t.m("MULTIPLY", at("thin"), t.rng(fr, 1168, 1182)), 1., 0.), t.mix(at("grow"), 1., t.rng(fr, t.m("SUBTRACT", t0, 9.), t.m("ADD", t0, 5.), 0., 1., True)))), p, fr
def clear_view(P):
    """nothing races between the lens and the ball: the ball stays readable"""
    A = np.array([-2., 60., 56.]); u = M.BALL_C-A; L_ = np.linalg.norm(u); u /= L_; q = P-A; al = q@u; off = np.linalg.norm(q-al[:, None]*u, axis=1); return P[~((al > -30) & (al < L_-8) & (off < 5+17*np.clip(al/L_, 0, 1)))]
def rush_attrs(P, r):
    d = np.linalg.norm(P-M.BALL_C, axis=1); dur = 32+d*.19+r.uniform(0, 8, len(P)); t0 = 1170+r.uniform(0, 5, len(P))+np.clip(d-30, 0, None)*.10; v = P-M.BALL_C+r.normal(size=P.shape)*8; v /= np.linalg.norm(v, axis=1)[:, None]
    keep = np.zeros(len(P)); keep[:] = 1; cv = clear_view(np.c_[P]); hs = {tuple(q) for q in cv[r.random(len(cv)) < .05]} if len(P) > 20000 else None; keep = np.array([0. if tuple(q) in hs else 1. for q in P]) if hs is not None else np.zeros(len(P))
    return dict(thin=keep, grow=np.zeros(len(P)), t0=t0, dur=dur, land=v, lift=r.uniform(3, 16, len(P))*np.clip(d/80, .1, 1))
def drops_object(name, P, rad, r, obj, c, mat, vis):
    A = rush_attrs(P, r); me = points_mesh(name, P, dict(rad=rad, **A)); o = obj(name, me, c); me.materials.append(mat)
    g, t, gi, go = N.geogroup(name+"_gn", [("Fall", "NodeSocketVector", None), ("Ball", "NodeSocketFloat", 0.)])
    pos, rr, p, fr = motion_nodes(t, g, gi, None); sp = t.n("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Position": pos}).outputs[0]
    z = t.sep(t.n("GeometryNodeInputPosition").outputs[0])[2]; kill = t.n("FunctionNodeBooleanMath", {0: t.n("FunctionNodeCompare", {0: z, 1: .02}, operation="LESS_THAN").outputs[0], 1: t.n("FunctionNodeCompare", {0: p, 1: .999}, operation="GREATER_THAN").outputs[0]}, operation="OR").outputs[0]
    cap = t.n("GeometryNodeStoreNamedAttribute", {0: sp, "Name": "r2", "Value": rr}, data_type="FLOAT").outputs[0]
    cap = t.n("GeometryNodeStoreNamedAttribute", {0: cap, "Name": "lcol", "Value": t.lcol}, data_type="FLOAT_VECTOR").outputs[0]
    dl = t.n("GeometryNodeDeleteGeometry", {0: cap, "Selection": kill}).outputs[0]
    mp = t.n("GeometryNodeMeshToPoints", {0: dl, "Radius": t.n("GeometryNodeInputNamedAttribute", {0: "r2"}, data_type="FLOAT").outputs[0]}).outputs[0]
    t.link(t.n("GeometryNodeSetMaterial", {0: mp, "Material": mat}).outputs[0], go.inputs[0]); md = N.add_mod(o, g); anim(md, o, g)
    lo, hi = vis; N.key_path(o, "hide_render", FR, ((FR < lo) | (FR > hi)).astype(float)); return o
def anim(md, o, g):
    for i in range(3): N.key_path(o, N.in_path(md, g, "Fall"), FR, M.RAIN_OFF[:, i], i)
    N.key_path(o, N.in_path(md, g, "Ball"), FR, M.BALL_RAD)
def ico(name, sub, mat, wob=0., seed=0):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); r = np.random.default_rng(seed); K = r.normal(size=(5, 3)); K /= np.linalg.norm(K, axis=1)[:, None]; A = r.normal(size=5)*wob
    for v in bm.verts:
        n = np.array(v.co); d = sum(a*(1.5*(n@k)**2-.5) for a, k in zip(A[:3], K))+sum(a*.5*(2.5*(n@k)**3-1.5*(n@k)) for a, k in zip(A[3:], K[3:])); v.co = v.co*(1+d)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat); return me
HERO = [  # frame, screen x, y (-1..1), distance m, radius m: composed drops (rest space), sharp and near
    (1003, -.62, .52, .60, .045), (1003, .66, .30, .75, .030), (1007, .45, .30, .85, .085), (1009, -.45, -.25, 1.0, .10), (1011, .55, -.30, 1.0, .12), (1012, -.10, .45, 1.3, .12), (1014, -.60, .30, 1.2, .13), (1016, .50, .38, 1.4, .15), (1015, .12, -.10, .95, .10), (1020, -.22, .02, .85, .095), (1023, .26, -.02, .85, .10), (1018, .58, -.35, 1.4, .10), (1021, .45, .40, 1.1, .10), (1022, .62, -.20, 1.0, .07), (1024, .35, .10, 1.4, .09), (1026, .60, .45, 1.2, .10),
    (1029, .5, .3, 1.4, .11), (1031, .1, -.4, 1.6, .10), (1033, .55, -.2, 1.5, .12), (1034, .2, .5, 2., .16), (1063, -.55, .35, 2.2, .16), (1065, .62, -.1, 2.0, .14), (1068, -.62, .25, 2.4, .16), (1071, .45, .55, 2.6, .18), (1077, -.55, -.3, 2.4, .16), (1084, .5, .3, 2.2, .16), (1088, -.5, .35, 2., .15),
    (1098, .58, .2, 2.2, .15), (1112, -.6, -.3, 2.2, .14), (1124, .6, .4, 2.2, .14), (1138, .55, -.45, 2.2, .12), (1152, .66, .1, 2.4, .13),
    (962, .42, .30, .30, .030), (962, -.50, -.25, .34, .028), (964, -.35, .55, .5, .03), (935, .5, -.4, .4, .03), (950, -.55, .4, .36, .03), (965, .55, -.50, .38, .024)]
def near_points(r):
    """macro drops along the camera path (rest space), composed: none in the lens, sizes 2-40 mm"""
    def tube(f0, f1, n, R, med, sig, lo, hi, ahead, rmin=.09): f = r.uniform(f0, f1, n); C = np.array([M.CAM_REST[IX(a)] for a in f]); fw = np.array([M.CAM_FWD[IX(a)] for a in f]); v = r.normal(size=C.shape); v -= (v*fw).sum(1)[:, None]*fw; v /= np.linalg.norm(v, axis=1)[:, None]; return C+v*(rmin+R*r.random(n)**1.3)[:, None]+fw*r.uniform(0, ahead, n)[:, None], np.exp(r.normal(np.log(med), sig, n)).clip(lo, hi)
    T = [tube(1000, 1007, 1300, 1.5, .0045, .85, .0011, .026, 1.6), tube(1006, 1028, 3000, 4., .012, .85, .0025, .055, 2.6, .35), tube(1026, 1040, 1500, 5., .014, .8, .003, .07, 3., .5), tube(1040, 1056, 500, 6., .013, .8, .003, .06, 2., 1.), tube(1057, 1084, 2300, 6., .015, .8, .003, .08, 4., .5), tube(917, 968, 1900, 1.9, .0052, .7, .0012, .019, 1.6), tube(1084, 1168, 1500, 3.5, .012, .8, .002, .05, 2.5, .3)]
    # 917-968: the entry burst stands 1 m in front of the lens, so these drops float 1.5 to 4 m away and are larger instead
    r5 = np.random.default_rng(917); n5 = 260; C5 = np.array([M.CAM_REST[IX(a)] for a in r5.uniform(917, 968, n5)]); F5 = M.CAM_FWD[IX(940)]; v5 = r5.normal(size=(n5, 3)); v5 -= (v5@F5)[:, None]*F5; v5 /= np.linalg.norm(v5, axis=1)[:, None]; T[5] = (C5+v5*(1.5+2.6*r5.random(n5))[:, None]+F5*r5.uniform(0, 3.4, n5)[:, None], np.exp(r5.normal(np.log(.015), .7, n5)).clip(.004, .055))
    P = np.concatenate([a for a, _ in T]); rad = np.concatenate([b for _, b in T]); d = path_dist(P); k = (d > .05+rad*2.2) & (np.linalg.norm(P-M.GD_C, axis=1) > 3.6); P, rad = P[k], rad[k]
    na = 1500; ya = r.uniform(6, 26, na); ln = r.random(na) < .62; za = np.where(ln, 2.28, 4.08)-.012-r.random(na)**3*1.3; xa = np.where(ln, -19.65, -17.36)+r.normal(0, .015, na); ra = np.exp(r.normal(np.log(.0075), .4, na)).clip(.003, .018); P = np.r_[P, np.c_[xa, ya, za]]; rad = np.r_[rad, ra]       # drip line of awnings and canopies
    ng = 150; Pg = np.c_[r.uniform(-18, 18, ng), r.uniform(58, 150, ng), 2.5+52*r.random(ng)**1.4]; rg = np.exp(r.normal(np.log(.36), .38, ng)).clip(.16, .85); kg = path_dist(Pg) > 2.0+rg*2; P = np.r_[P, Pg[kg]]; rad = np.r_[rad, rg[kg]]       # big drops round the place of the second strike: they become the lamps
    HQ = [(h[0], h[1], h[2], 1.7, h[4]*1.7/h[3]) if h[0] < 970 else h for h in HERO]; HP = np.array([M.screen_to_world(h[0], h[1], h[2], h[3])-M.RAIN_OFF[IX(h[0])] for h in HQ]); HR = np.array([h[4] for h in HQ]); dh = np.linalg.norm(HP[:, None]-M.CAM_REST[None], axis=2).min(1); k = (dh > HR+.03) & ((HP[:, 2] > HR+.02) | (HP[:, 2] < 0)); print("FR hero drops kept %d of %d, lost" % (k.sum(), len(k)), [HERO[i][:3] for i in np.nonzero(~k)[0]]); HP, HR = HP[k], HR[k]; P = np.r_[HP, P]; rad = np.r_[HR, rad]
    o = np.r_[np.arange(len(HP)), len(HP)+np.argsort(-rad[len(HP):])]; keep = []; G = {}; cell = .24      # no overlaps
    for i in o:
        key = tuple((P[i]//cell).astype(int)); ok = True
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                for e in (-1, 0, 1):
                    for j in G.get((key[0]+a, key[1]+b, key[2]+e), ()):
                        if np.linalg.norm(P[i]-P[j]) < (rad[i]+rad[j])*1.15: ok = False
        if ok: keep.append(i); G.setdefault(key, []).append(i)
    P, rad = P[keep], rad[keep]; g, w = one_frame_giants(P, rad); print("FR one-frame giants out: %d of %d, widths" % (g.sum(), len(g)), np.sort(w[g])[::-1][:12].round(2)); return P[~g], rad[~g]
def inst_object(name, P, rad, r, obj, c, meshes, coll, vis, streak=None, rush=False, attrs=None, near=False, ramp=None):
    lib = coll(name+"_lib"); lib.hide_render = True
    for i, me in enumerate(meshes): obj("%s_v%d" % (name, i), me, lib)
    A = attrs or rush_attrs(P, r)
    if streak: q_ = np.random.default_rng(len(P)); rad = rad*.66*np.exp(q_.normal(0, .36, len(P))); A = dict(A, lenf=1.+.60*q_.random(len(P))**1.5)
    if near: A = dict(A, few=np.where(short_streak(P), np.random.default_rng(5).random(len(P)), 1.))
    me = points_mesh(name, P, dict(rad=rad, rot=r.uniform(0, 6.28, (len(P), 3)), **A)); o = obj(name, me, c)
    g, t, gi, go = N.geogroup(name+"_gn", [("Fall", "NodeSocketVector", None), ("Ball", "NodeSocketFloat", 0.), ("Streak", "NodeSocketVector", None)])
    pos, rr, p, fr = motion_nodes(t, g, gi, None); sp = t.n("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Position": pos}).outputs[0]
    if ramp: rr = t.m("MULTIPLY", rr, t.rng(fr, *ramp))
    if near:       # as streaks they would close into a curtain: none stays while they fall (973-999), all are back when time stops
        gone = t.m("MULTIPLY", t.m("MULTIPLY", t.rng(fr, 963, 973), t.m("LESS_THAN", fr, 999.5)), t.m("GREATER_THAN", t.n("GeometryNodeInputNamedAttribute", {0: "few"}, data_type="FLOAT").outputs[0], -1.)); rr = t.m("MULTIPLY", rr, t.m("SUBTRACT", 1., gone))
    z = t.sep(t.n("GeometryNodeInputPosition").outputs[0])[2]; kill = t.n("FunctionNodeBooleanMath", {0: t.n("FunctionNodeCompare", {0: z, 1: .004}, operation="LESS_THAN").outputs[0], 1: t.n("FunctionNodeCompare", {0: p, 1: .999}, operation="GREATER_THAN").outputs[0]}, operation="OR").outputs[0]
    if rush or near:        # each drop is stretched by the way it goes until the next frame, so two pictures always overlap by half (tools/overlap.py)
        lc_ = t.lcol; P1 = motion_nodes(t, g, gi, None, 1.)[0]; t.lcol = lc_; vel = t.v("SUBTRACT", P1, pos)
        if near: vel = t.v("ADD", t.v("SCALE", vel, scale=t.m("GREATER_THAN", fr, 1165.)), t.v("SCALE", gi.outputs["Streak"], scale=t.m("MULTIPLY", .49, t.m("SUBTRACT", 1., t.m("MULTIPLY", t.m("GREATER_THAN", fr, 985.), t.m("GREATER_THAN", t.n("GeometryNodeInputNamedAttribute", {0: "few"}, data_type="FLOAT").outputs[0], -1.))))))      # those that come back when time stops appear round      # the shock at 1067 throws them up round, not as beams
        sp = t.n("GeometryNodeSetPosition", {"Geometry": t.n("GeometryNodeStoreNamedAttribute", {0: gi.outputs[0], "Name": "vel", "Value": vel}, data_type="FLOAT_VECTOR").outputs[0], "Position": pos}).outputs[0]
    if streak:
        lp = t.n("GeometryNodeObjectInfo", {0: bpy.data.objects["FR_lightpts"]}, transform_space="ORIGINAL"); lg = next(v for v in lp.outputs if v.name == "Geometry"); ix = t.n("GeometryNodeSampleNearest", {0: lg, 1: pos}).outputs[0]
        def smp(val): d = t.n("GeometryNodeSampleIndex", {0: lg}, data_type="FLOAT_VECTOR"); t.set(d, next(i for i, v in enumerate(d.inputs) if v.name == "Value" and v.enabled), val); t.set(d, "Index", ix); return next(v for v in d.outputs if v.enabled)
        dd = t.v("DISTANCE", smp(t.n("GeometryNodeInputPosition").outputs[0]), pos); lit = t.m("DIVIDE", 1.6, t.m("ADD", 1., t.m("POWER", t.m("DIVIDE", dd, 2.8), 2.))); t.lcol = t.v("SCALE", smp(t.n("GeometryNodeInputNamedAttribute", {0: "lc"}, data_type="FLOAT_VECTOR").outputs[0]), scale=lit)
    cap = t.n("GeometryNodeStoreNamedAttribute", {0: sp, "Name": "r2", "Value": rr}, data_type="FLOAT").outputs[0]; cap = t.n("GeometryNodeStoreNamedAttribute", {0: cap, "Name": "lcol", "Value": t.lcol}, data_type="FLOAT_VECTOR").outputs[0]; dl = t.n("GeometryNodeDeleteGeometry", {0: cap, "Selection": kill}).outputs[0]
    r2 = t.n("GeometryNodeInputNamedAttribute", {0: "r2"}, data_type="FLOAT").outputs[0]
    ci = t.n("GeometryNodeCollectionInfo", {0: lib, 1: True, 2: True}).outputs[0]
    if rush or near:
        S = t.n("GeometryNodeInputNamedAttribute", {0: "vel"}, data_type="FLOAT_VECTOR").outputs[0]; ln = t.m("MINIMUM", t.v("LENGTH", S), 14.); rot = t.n("FunctionNodeAlignRotationToVector", {"Vector": S}, axis="Z").outputs[0]; k = t.rng(ln, 0., .5 if near else 2.5, 1., .60); sc = t.xyz(t.m("MULTIPLY", r2, k), t.m("MULTIPLY", r2, k), t.m("ADD", r2, t.m("MULTIPLY", t.m("MULTIPLY", ln, 1.02), t.m("GREATER_THAN", r2, 1e-5))))
    elif streak is None: rot = t.n("GeometryNodeInputNamedAttribute", {0: "rot"}, data_type="FLOAT_VECTOR").outputs[0]; sc = t.xyz(r2, r2, r2)
    else:
        S = gi.outputs["Streak"]; ln = t.v("LENGTH", S); rot = t.n("FunctionNodeAlignRotationToVector", {"Vector": S}, axis="Z").outputs[0]; k = t.rng(ln, 0., 1.2, .33, .42); sc = t.xyz(t.m("MULTIPLY", r2, k), t.m("MULTIPLY", r2, k), t.m("MULTIPLY", t.m("ADD", t.m("MULTIPLY", r2, t.rng(ln, 0., 1.2, .33, 1.)), t.m("MULTIPLY", t.m("MULTIPLY", ln, .545), t.n("GeometryNodeInputNamedAttribute", {0: "lenf"}, data_type="FLOAT").outputs[0])), t.m("GREATER_THAN", r2, 1e-6)))
    ip = t.n("GeometryNodeInstanceOnPoints", {"Points": t.n("GeometryNodeMeshToPoints", {0: dl}).outputs[0], "Instance": ci, "Pick Instance": True, "Rotation": rot, "Scale": sc}).outputs[0]; t.link(ip, go.inputs[0]); md = N.add_mod(o, g); anim(md, o, g)
    if streak is not None or near:
        w_ = 0. if near else 1.          # near drops stay round: they float beside us, shrink away by 973 and are back when time stops
        for i in range(3): N.key_path(o, N.in_path(md, g, "Streak"), FR, M.STREAK[:, i]*w_, i)
    lo, hi = vis; N.key_path(o, "hide_render", FR, ((FR < lo) | (FR > hi)).astype(float)); return o
CROWNS = [(1059, M.GD_R, 3)]     # the giant drop: frame we fly through it, radius, variant
def crown_mesh(name, seed, mat, NT=360, NS=64, big=True, thin=False):
    """a drop that opens into a crown. Closed sheet: outer side (pole to rim) then inner side (rim to pole). +Z looks at the camera. Shape keys = time"""
    r = np.random.default_rng(seed); th = np.arange(NT)/NT*2*np.pi; s1 = np.linspace(0, 1, NS)**.8; S = np.r_[s1, s1[::-1]]; side = np.r_[np.full(NS, -1.), np.full(NS, 1.)]; T, SS = np.meshgrid(th, S); _, SD = np.meshgrid(th, side)
    K = int(r.integers(15, 20)); ph = r.normal(size=4)*.35; jig = sum(a*np.sin(m*T+q) for m, a, q in zip((2, 3, 5, 7), (.9, .7, .45, .3), r.uniform(0, 6.3, 4))); fin = (.5+.5*np.cos(K*T+jig))**7*(1+.45*np.sin(3*T+ph[0])+.35*np.sin(5*T+ph[1])); lump = .06*np.sin(4*T+ph[2])+.05*np.sin(7*T+ph[3])
    def at(p):
        al = np.where(SD < 0, SS*2.15, np.pi-(np.pi-2.15)*SS); sph = np.stack([np.sin(al)*np.cos(T), np.sin(al)*np.sin(T), -np.cos(al)], -1); yy = sph[..., 1]; sph = sph*(1+.035*(1-3*yy**2)+.022*sph[..., 0]*sph[..., 2]*3-.02*yy**3)[..., None]       # hangs a little flat, a little alive
        R = 1+5.2*p**.62; H = 2.4*np.sin(min(p*1.25, 1)*np.pi/2)**1.2; hole = max(0, p-.38)*7.5; rr = hole+(R-hole)*SS*(1+lump*SS*p**.3); zz = H*(SS**2.6)-.4*p-(1-SS)*.1
        A = (1.9 if big else 1.05)*max(0, p-.12)**.8; w = np.clip((SS-.80)/.20, 0, 1)**1.6; rr = rr+fin*w*A*.75; zz = zz+fin*w*A*.95
        t = .16*(1-.80*min(p*1.6, 1))+.012; bead = (.17-.05*p)*np.exp(-((1-SS)/.045)**2)*(1+.9*fin); inb = .10*np.exp(-(SS/.05)**2)*(p > .38); half = (t*(1-.35*SS)+bead+inb)*np.sqrt(np.clip(1-SS**60, 0, 1))
        if thin: tip = np.clip(fin, 0, 1.6); half = (t*.24*(1-.45*SS)+(.022+.050*tip**2)*np.exp(-((1-SS)/(.022+.020*tip))**2)+inb*.25)*np.sqrt(np.clip(1-SS**90, 0, 1))
        sl = np.gradient(zz, axis=0)/(np.gradient(rr, axis=0)+1e-6*np.sign(np.gradient(rr, axis=0)+1e-12)); sl = np.clip(np.nan_to_num(sl), -6, 6); nz = 1/np.sqrt(1+sl**2); nr = -sl*nz
        rr2 = rr+SD*half*nr; zz2 = zz+SD*half*nz; cr = np.stack([rr2*np.cos(T), rr2*np.sin(T), zz2], -1); e = M.sss(p, 0, .16); return (sph*(1-e)+cr*e).reshape(-1, 3)
    n2 = 2*NS; f = [((i % n2)*NT+j, (i % n2)*NT+(j+1) % NT, ((i+1) % n2)*NT+(j+1) % NT, ((i+1) % n2)*NT+j) for i in range(n2) for j in range(NT)]
    ps = [0, .06, .12, .2, .32, .46, .64, .82, 1.0]; V = [at(p) for p in ps]
    # beads thrown off the fingers
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); bv = np.array([v.co[:] for v in bm.verts]); bf = [[v.index for v in q.verts] for q in bm.faces]; bm.free(); nv = len(V[0]); faces = list(f); extra = [[] for _ in ps]; b0 = nv
    pk = [t for i, t in enumerate(th) if fin[-1][i] > fin[-1][i-1] and fin[-1][i] >= fin[-1][(i+1) % NT] and fin[-1][i] > .3]
    for t in pk:
        for q in range(int(r.integers(1, 4))):
            sz = r.uniform(.05, .17)/(1+.4*q); v1 = r.uniform(.9, 1.5)+.55*q; t2 = t+r.normal()*.03
            if thin: sz = min(sz, .10)*(.95 if q == 0 else .70); v1 = (.62 if q == 0 else v1*.85); t2 = t+(t2-t)*(.3 if q == 0 else 1.)
            for i, p in enumerate(ps):
                g = max(0, p-.10); R = 1+5.2*p**.62+1.4*g**.8+v1*g*2.2; z = 2.4*np.sin(min(p*1.25, 1)*np.pi/2)**1.2+1.8*g**.8+v1*g*1.9; k = M.ss(p, .12, .3)*sz; extra[i].append(bv*max(k, 1e-4)+np.array([R*np.cos(t2), R*np.sin(t2), z]) if p > .1 else bv*1e-4+np.array([0, 0, 0.]))
            faces += [tuple(a+b0 for a in q2) for q2 in bf]; b0 += len(bv)
    V = [np.concatenate([v]+e) for v, e in zip(V, extra)]; me = bpy.data.meshes.new(name); me.from_pydata(V[0].tolist(), [], faces); me.shade_smooth(); me.materials.append(mat); return me, ps, V
def crowns(s, obj, c, mat):
    from mathutils import Matrix
    for k, (fx, rad, var) in enumerate(CROWNS):
        i = IX(fx); d = M.CAM_POS[i]-M.CAM_POS[i-1]; d /= np.linalg.norm(d); C = M.GD_C; z = np.array([0, -1., 0]); x = np.cross((0, 0, 1), z); x /= np.linalg.norm(x); y = np.cross(z, x); me, ps, V = crown_mesh("FR_crown%d" % k, 11+var, mat, 480, 90)
        o = obj("FR_crown%d" % k, me, c); o.matrix_world = Matrix([[*(rad*x[j], rad*y[j], rad*z[j]), C[j]] for j in range(3)]+[[0, 0, 0, 1]]); o.shape_key_add(name="b")
        for j in range(1, len(ps)): kb = o.shape_key_add(name="p%d" % j); kb.data.foreach_set("co", V[j].astype("f4").ravel())
        f = FR.astype(float); p = np.interp(f, [1055, 1056, 1057, 1058, 1059, 1062, 1068], [0, .05, .16, .34, .50, .74, 1.])
        for j in range(1, len(ps)): N.key_path(me.shape_keys, 'key_blocks["p%d"].value' % j, FR, np.interp(p, ps, np.eye(len(ps))[j]))
        hid = (f > fx+14); N.key_path(o, "hide_render", FR, hid.astype(float))
def ground_crowns(obj, c):
    """a crown as big as the frame opens on the mirror while time stops; and the ring of water the second strike drives down the street"""
    mat = splash_water(); f = FR.astype(float)
    def keyed(name, seed, loc, scl, p, hid, NT, NS):
        me, ps, V = crown_mesh(name, seed, ring_water() if "ring" in name else mat, NT, NS, False, "ring" not in name); o = obj(name, me, c, None, loc); o.scale = scl if np.ndim(scl[0]) == 0 else (1, 1, 1); o.shape_key_add(name="b")
        for j in range(1, len(ps)): kb = o.shape_key_add(name="p%d" % j); kb.data.foreach_set("co", V[j].astype("f4").ravel()); N.key_path(me.shape_keys, 'key_blocks["p%d"].value' % j, FR, np.interp(p, ps, np.eye(len(ps))[j]))
        N.key_path(o, "hide_render", FR, hid.astype(float)); return o
    keyed("FR_hero_big", 64, (.5, 8.2, .0), (.50,)*3, .62*np.clip((f-973)/27., 0, 1)**.6, (f < 973) | (f > 1172), 420, 90)          # the one we dive at: it opens as high as a car while the last rain falls, then stands still
    keyed("FR_hero_crown2", 62, (-.95, 2.5, .0), (.030,)*3, .46*np.clip((f-992)/8., 0, 1)**.7, (f < 992) | (f > 1172), 240, 48)
    q = f-M.HIT; o = keyed("FR_shockring", 63, (4, 101, 0), (1, 1, 1), np.clip(.30+.02*q, .3, .64), (q < 0) | (q > 17), 480, 60); R = np.maximum(.2, .5+M.HIT_V*np.clip(q, 0, None))/4.2; h = 1.9*np.exp(-np.clip(q, 0, None)/9.)+.12
    for i in range(3): N.key_path(o, "scale", FR, R if i < 2 else h, i)
def ball(s, obj, c, mat):
    me = ico("FR_ball", 6, mat); o = obj("FR_ball", me, c, None, M.BALL_C)
    g, t, gi, go = N.geogroup("FR_ball_gn"); P = t.n("GeometryNodeInputPosition").outputs[0]; fr = t.n("GeometryNodeInputSceneTime").outputs["Frame"]
    ph = t.m("MULTIPLY", fr, .16); z = t.sep(P); wob = t.m("MULTIPLY", t.m("SINE", ph), t.m("SUBTRACT", t.m("MULTIPLY", t.m("MULTIPLY", z[2], z[2]), 1.5), .5)); wob2 = t.m("MULTIPLY", t.m("SINE", t.m("ADD", t.m("MULTIPLY", fr, .23), 1.)), t.m("MULTIPLY", z[0], z[1]))
    nz = t.n("ShaderNodeTexNoise", {"Vector": t.v("ADD", P, t.xyz(0, 0, t.m("MULTIPLY", fr, .02))), "Scale": 1.5, "Detail": 0.}, noise_dimensions="3D").outputs[0]
    am = t.m("MULTIPLY", t.rng(fr, 1180, 1240, 1., .35), t.rng(fr, 1246, 1256, 1., 0.)); d = t.m("MULTIPLY", am, t.m("ADD", t.m("ADD", t.m("MULTIPLY", wob, .07), t.m("MULTIPLY", wob2, .10)), t.m("MULTIPLY", t.m("SUBTRACT", nz, .5), .16)))
    t.link(t.n("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Position": t.v("SCALE", P, scale=t.m("ADD", 1., d))}).outputs[0], go.inputs[0]); N.add_mod(o, g)
    ball_portal(o, mat); ball_storm(o, obj, c)
    for i in range(3): N.key_path(o, "scale", FR, np.maximum(M.BALL_RAD, 1e-3), i)
    N.key_path(o, "hide_render", FR, (M.BALL_RAD <= .01).astype(float)); return o
def ball_storm(o, obj, c):
    """the lightning ends up inside the water: arcs from the core to the skin, a new pattern every second frame, and one real light that shines out"""
    from fr_neon import sweep; from fr_build import Mesh
    m, t, out = N.material("FR_arc"); v = t.n("ShaderNodeValue"); v.name = "FR_arc"; f = FR.astype(float); on = M.ss(f, 1173, 1178)*(1-M.ss(f, 1186, 1200)); fl = 1+.10*np.sin(f*.45)+.4*np.exp(-np.abs(f-1177)/5.); N.key_path(m.node_tree, 'nodes["FR_arc"].outputs[0].default_value', FR, on*fl)
    t.set(out, 0, t.n("ShaderNodeEmission", {0: (.50, .62, 1, 1), 1: t.m("MULTIPLY", v.outputs[0], 7.)}, 0)); NV = 9
    for k in range(NV):
        r = np.random.default_rng(300+k); g = Mesh()
        def arc(a, b, rad, dep):
            P = np.array([a, b], float); amp = np.linalg.norm(b-a)*.22
            for _ in range(5): mid = (P[1:]+P[:-1])/2+r.normal(size=(len(P)-1, 3))*amp*.5; Q = np.empty((len(P)*2-1, 3)); Q[0::2] = P; Q[1::2] = mid; P = Q; amp *= .55
            P /= np.maximum(1, np.linalg.norm(P, axis=1)/.72)[:, None]; g.raw(sweep(P, rad, False, 6), 0)
            if dep:
                for _ in range(3): i = r.integers(6, 28); d = r.normal(size=3); d /= np.linalg.norm(d); arc(P[i], P[i]+(d+P[i]/np.linalg.norm(P[i]+1e-6))*.28, rad*.45, dep-1)
        for _ in range(5): d = r.normal(size=3); d /= np.linalg.norm(d); arc(d*.02, d*.62, .0045, 2)
        ob = obj("FR_arc%d" % k, g.mesh("FR_arc%d" % k, [m]), c, o); idx = (FR//2) % NV; seq = np.random.default_rng(1).permutation(NV); N.key_path(ob, "hide_render", FR, ((seq[idx] != k) | (on < .02)).astype(float)); ob.visible_shadow = False
    ld = bpy.data.lights.new("FR_core", "POINT"); ld.color = (.60, .74, 1); ld.shadow_soft_size = 3.; lo = obj("FR_core", ld, c, None, M.BALL_C); lo.visible_transmission = lo.visible_camera = False; N.key_path(ld, "energy", FR, 240000*np.clip(M.ss(f, 1173, 1178)*fl, 0, 2)*(1-.55*M.ss(f, 1224, 1244))); o.visible_shadow = False
def splash_water():
    """crowns against dark asphalt: water plus the lightning scattered in the thin rims"""
    m, t, o = N.material("FR_splashwater"); t.set(o, 0, t.n("ShaderNodeBsdfGlass", {"Color": (.985, .993, 1, 1), "Roughness": 0., "IOR": 1.333}).outputs[0]); return m
def ring_water():
    """the wall of water the strike drives down the street: carries the light of the bolt"""
    m, t, o = N.material("FR_ringwater"); lw = t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; z = t.sep(t.n("ShaderNodeTexCoord").outputs["Object"])[2]; k = t.m("MULTIPLY", t.m("ADD", .015, t.m("MULTIPLY", t.m("POWER", lw, 3.), 1.9)), t.rng(z, .0, 3.0, .35, 1.8))
    t.set(o, 0, t.n("ShaderNodeAddShader", {0: t.n("ShaderNodeBsdfGlass", {"Roughness": 0., "IOR": 1.333}).outputs[0], 1: t.n("ShaderNodeEmission", {0: (.16, .42, 1, 1), 1: k}).outputs[0]}).outputs[0]); return m
def splashes(obj, c, coll, mat, r):
    """raindrop crowns on the wet street, caught in the act: they exist from the stop on"""
    from fr_build import Mesh
    lib = coll("FR_splash_lib"); lib.hide_render = True
    for i in range(6):
        me, ps, V = crown_mesh("FR_spl%d" % i, 40+i, mat, 144, 24, False, True); k = (2, 3, 4, 4, 5, 6)[i]; me.vertices.foreach_set("co", V[k].astype("f4").ravel()); me.update(); obj("FR_spl%d" % i, me, lib)
    n = 420; y = np.r_[r.uniform(-1, 11, n//2), 9+60*r.random(n-n//2)**1.6]; x = np.r_[r.normal(0, 2.2, n//2), r.uniform(-13, 13, n-n//2)]; q = 60; y[:q] = r.uniform(3.6, 9.5, q); x[:q] = r.normal(0, 1.1, q); cl = np.array([np.linalg.norm(M.CAM_POS[IX(1005):IX(1028), :2]-(a, b), axis=1).min() for a, b in zip(x, y)]); x = np.where(cl < .30, x+np.sign(x)*.45, x); P = np.c_[x, y, np.full(n, .0)]; sc = np.exp(r.normal(np.log(.0105), .35, n))*np.clip(np.hypot(x, y-3)/6., 1, 5); sc[:q] *= .95; me = points_mesh("FR_splash", P, dict(rad=sc, rz=r.uniform(0, 6.3, n))); o = obj("FR_splash", me, c); g, t, gi, go = N.geogroup("FR_splash_gn"); at = lambda q: t.n("GeometryNodeInputNamedAttribute", {0: q}, data_type="FLOAT").outputs[0]
    s = at("rad"); t.link(t.n("GeometryNodeInstanceOnPoints", {"Points": t.n("GeometryNodeMeshToPoints", {0: gi.outputs[0]}).outputs[0], "Instance": t.n("GeometryNodeCollectionInfo", {0: lib, 1: True, 2: True}).outputs[0], "Pick Instance": True, "Rotation": t.xyz(0, 0, at("rz")), "Scale": t.xyz(s, s, s)}).outputs[0], go.inputs[0]); N.add_mod(o, g); N.key_path(o, "hide_render", FR, ((FR < M.STOP) | (FR > 1172)).astype(float))
def big_rush(obj, c, coll, r):
    """the drops you feel: water gathers all round the lens, swells, then streams from every edge of the frame into the ball"""
    n = 330; t0 = 1167+38*np.arange(n)/n+r.uniform(-1, 1, n); du = r.uniform(34, 46, n); P = np.empty((n, 3)); u = np.array([0, -np.sin(np.radians(0)), 0.])
    for i in range(n):
        f = min(t0[i]+5, 1210); C, F = M.CAM_POS[IX(f)], M.CAM_FWD[IX(f)]; v = r.normal(size=3); v -= (v@F)*F; v /= np.linalg.norm(v); P[i] = C+v*r.uniform(6.5, 19)+F*r.uniform(-4, 34)
    k = (np.abs(P[:, 0]) < 19.8) & (P[:, 2] > 3) & (P[:, 2] < 143); P, t0, du = P[k], t0[k], du[k]; rad = np.exp(r.normal(np.log(.52), .48, len(P))).clip(.18, 1.35); land = P-M.BALL_C; land /= np.linalg.norm(land, axis=1)[:, None]
    # stay clear of the lens on the whole way
    f = np.arange(1160, 1253)[None, :]; p = np.clip((f-t0[:, None])/du[:, None], 0, 1)**1.9; Q = P[:, None]*(1-p[..., None])+(M.BALL_C+land[:, None]*M.BALL_RAD[IX(1160):IX(1252)+1][None, :, None]*.97)*p[..., None]; dm = np.linalg.norm(Q-M.CAM_POS[None, IX(1160):IX(1252)+1], axis=2).min(1); k = dm > rad+3.2; print("FR big rush drops", k.sum(), "of", len(k)); P, t0, du, rad, land = P[k], t0[k], du[k], rad[k], land[k]
    inst_object("FR_rush_big", P, rad, r, obj, c, [ico("FR_rb%d" % i, 5, bpy.data.materials["FR_rushwater"], wob, 20+i) for i, wob in enumerate((.02, .05, .035))], coll, (1158, 1252), rush=True, attrs=dict(t0=t0, dur=du, land=land, lift=np.zeros(len(P)), thin=np.zeros(len(P)), grow=np.ones(len(P))))
def ball_burst(obj, c, coll, F=1214):
    """the ball is full: it shakes off a shell of drops that shoots outward past us"""
    r = np.random.default_rng(88); n = 300; d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; a = np.array([0., -.99, -.10]); d = d[(d@a) < .80]; n = len(d); lib = coll("FR_burst_lib"); lib.hide_render = True; obj("FR_burst_v", ico("FR_bv", 4, rush_water()), lib)
    me = points_mesh("FR_shell", d, dict(rad=np.exp(r.normal(np.log(1.0), .5, n)).clip(.35, 2.6), v=r.uniform(1.0, 2.5, n))); o = obj("FR_shell", me, c, None, M.BALL_C); g, t, gi, go = N.geogroup("FR_shell_gn"); at = lambda q: t.n("GeometryNodeInputNamedAttribute", {0: q}, data_type="FLOAT").outputs[0]; pos = t.n("GeometryNodeInputPosition").outputs[0]
    s = t.m("MAXIMUM", t.m("SUBTRACT", t.n("GeometryNodeInputSceneTime").outputs["Frame"], float(F)), 0.); T = 14.; e = t.m("EXPONENT", t.m("DIVIDE", s, -T)); dist = t.m("ADD", 18.6, t.m("MULTIPLY", at("v"), t.m("MULTIPLY", T, t.m("SUBTRACT", 1., e)))); sp = t.m("MULTIPLY", at("v"), e); R = t.m("MULTIPLY", at("rad"), t.rng(s, 16, 34, 1., 0.))
    ip = t.n("GeometryNodeInstanceOnPoints", {"Points": t.n("GeometryNodeMeshToPoints", {0: t.n("GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Position": t.v("SCALE", pos, scale=dist)}).outputs[0]}).outputs[0], "Instance": t.n("GeometryNodeCollectionInfo", {0: lib, 1: True, 2: True}).outputs[0], "Pick Instance": True, "Rotation": t.n("FunctionNodeAlignRotationToVector", {"Vector": pos}, axis="Z").outputs[0], "Scale": t.xyz(R, R, t.m("ADD", R, t.m("MULTIPLY", sp, .75)))}).outputs[0]; t.link(ip, go.inputs[0]); N.add_mod(o, g); N.key_path(o, "hide_render", FR, ((FR < F) | (FR > F+33)).astype(float))
def ball_portal(o, water_mat):
    """the ball is real water with the real city in it; from 1220 the next world takes over inside (window's portal optics)"""
    import portal
    m = portal.drop_material(1261); m.name = "FR_ballwater"; t = N.NT(m.node_tree); out = next(n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL"); src = out.inputs[0].links[0].from_socket
    g = t.n("ShaderNodeBsdfGlass", {"Color": (1, 1, 1, 1), "Roughness": 0., "IOR": 1.333}).outputs[0]; v = t.n("ShaderNodeValue"); v.name = "FR_take"; f = FR.astype(float); N.key_path(m.node_tree, 'nodes["FR_take"].outputs[0].default_value', FR, M.ss(f, 1180, 1200))
    bf = t.n("ShaderNodeNewGeometry").outputs["Backfacing"]; fac = t.m("MULTIPLY", v.outputs[0], t.m("SUBTRACT", 1., t.m("MULTIPLY", bf, t.m("LESS_THAN", v.outputs[0], .999)))); mx = t.n("ShaderNodeMixShader", {0: fac, 1: g, 2: src}); lw = t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; rv = t.n("ShaderNodeValue"); rv.name = "FR_rim"; N.key_path(m.node_tree, 'nodes["FR_rim"].outputs[0].default_value', FR, M.ss(f, 1173, 1180)*(1-M.ss(f, 1232, 1248)))
    # early on we look at the roofs and the canal, not at the empty sky: the picture slides to its true place before the join
    pg = next(n for n in m.node_tree.nodes if n.type == "GROUP"); src_uv = pg.inputs[0].links[0].from_socket; pv = t.n("ShaderNodeValue"); pv.name = "FR_pan"; N.key_path(m.node_tree, 'nodes["FR_pan"].outputs[0].default_value', FR, 1-M.sss(f, 1220, 1250)); q = t.sep(src_uv); t.link(t.xyz(t.m("ADD", .5, t.m("MULTIPLY", t.m("SUBTRACT", q[0], .5), t.m("SUBTRACT", 1., t.m("MULTIPLY", pv.outputs[0], .06)))), t.m("ADD", t.m("MULTIPLY", pv.outputs[0], .11), t.m("MULTIPLY", q[1], t.m("SUBTRACT", 1., t.m("MULTIPLY", pv.outputs[0], .46)))), 0.), pg.inputs[0])
    rim = t.n("ShaderNodeEmission", {0: (.10, .55, 1, 1), 1: t.m("MULTIPLY", t.m("MULTIPLY", rv.outputs[0], t.m("SUBTRACT", 1., bf)), t.m("ADD", t.m("MULTIPLY", t.m("POWER", lw, 5.), 5.5), .05))}).outputs[0]       # bright rim: the ball reads from the first frame
    t.link(t.n("ShaderNodeAddShader", {0: mx.outputs[0], 1: rim}).outputs[0], out.inputs[0]); o.data.materials.clear(); o.data.materials.append(m)
def build(s, E, coll, obj, GREY, log):
    r = np.random.default_rng(77); c = coll("FR_rain"); light_points(E, obj, c); pw = pt_water(); w = water(); nH, nF = (90000, 14000) if GREY else (150000, 60000)
    P, rad = hang_points(nH, r); np.random.default_rng(3); drops_object("FR_hang", P, rad, r, obj, c, pw, (M.STOP, 1252)); log("hang", len(P))
    n = 9000; q = r.choice(len(P), n, replace=False); q = q[short_streak(P[q])][:2800]; rw = rain_water(); lo = [spindle("FR_lo%d" % i, 50+i, rw) for i in range(6)]; inst_object("FR_streak", P[q], rad[q]*3.0, r, obj, c, lo, coll, (966, M.STOP-1), streak=1)
    r4 = np.random.default_rng(404); q4 = r4.choice(len(P), 30000, replace=False); q4 = q4[short_streak(P[q4], .25)][:7000]; inst_object("FR_streak4", P[q4], rad[q4]*3.6, r4, obj, c, lo, coll, (971, M.STOP-1), streak=1, ramp=(970, 977))          # everybody must see that it falls, so that everybody sees it stop
    P, rad = fall_points(nF, r); drops_object("FR_fall", P, rad, r, obj, c, pw, (900, 975)); q = r.choice(len(P), 5000, replace=False); q = q[short_streak(P[q])][:1500]; inst_object("FR_streak2", P[q], rad[q]*2.2, r, obj, c, lo, coll, (970, M.STOP-1), streak=1)
    n = 5200; f = r.uniform(964, 1000, n); C = np.array([M.CAM_REST[IX(a)] for a in f]); P = C+r.normal(size=(n, 3))*np.array([1, 1, 1.4])*r.choice([.9, 2.6, 6.], n)[:, None]; d = path_dist(P); k = (d > 1.3) & short_streak(P); P, d = P[k][:900], d[k][:900]
    inst_object("FR_streak3", P, np.clip(.0060*d, .0030, .030)*r.uniform(.6, 1.3, len(d)), r, obj, c, lo, coll, (968, M.STOP-1), streak=1)
    P = road_rain(); d = path_dist(P); inst_object("FR_streak5", P, np.clip(.0044*d, .007, .022), np.random.default_rng(982), obj, c, lo, coll, (966, M.STOP-1), streak=1)
    P, rad = near_points(r); lw_ = lamp_water(); var = [ico("FR_drop%d" % i, 4 if GREY else 5, lw_, wob, i) for i, wob in enumerate((.012, .03, .05, .02, .07, .04))]; inst_object("FR_near", P, rad, r, obj, c, var, coll, (900, 1225), near=True); log("near", len(P))
    n = 420; nc = 60; Cc = np.c_[r.uniform(-20, 20, nc), r.uniform(45, 235, nc), r.uniform(6, 140, nc)]; Cc[:24, 0] = r.uniform(-60, 60, 24); P = Cc[r.integers(0, nc, n)]+r.normal(size=(n, 3))*np.array([1.5, 2.2, 2.2]); P = clear_view(P); d = path_dist(P); P, d = P[d > 1.2], d[d > 1.2]; rad = np.clip(.0050*d, .05, .45)*np.exp(r.normal(0, .45, len(d))).clip(.4, 2.2); inst_object("FR_rush", P, rad, r, obj, c, [ico("FR_rs", 4, rush_water())], coll, (1171, 1252), rush=True); big_rush(obj, c, coll, r)
    ball_burst(obj, c, coll); ball(s, obj, c, w); crowns(s, obj, c, w); ground_crowns(obj, c); splashes(obj, c, coll, splash_water(), r); bounce(obj, c, coll)
    import portal; portal.add_burst(s.camera, 961, scale=1.0, collection=c); log("water")
