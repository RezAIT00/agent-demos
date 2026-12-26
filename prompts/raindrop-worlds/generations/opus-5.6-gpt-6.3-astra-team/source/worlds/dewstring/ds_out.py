"""DEWSTRING outside, real: the spider at the hub, small dew beads with the real planets inside, misty firs, lily pads and lotus on the mirror pond."""
from ds_kit import *
K_ = 1.7                                                                   # scale of the spider
def chitin(name, base, band, fz, fz_=1.):
    """dark lacquer with pale rings; thin parts let the sun through"""
    m, nt = new_mat(name); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); u = out(node(nt, "ShaderNodeAttribute", attribute_name="u"), "Fac"); n1 = noise(nt, oc, .22, 5, .6); r = ((u*fz+n1*.9).sin()*.5+.5).step(.62, .80); c = mix(nt, r, mix(nt, n1.step(.35, .7), base, tuple(2.2*q for q in base)), band)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": c, "Roughness": .30, "Coat Weight": .6, "Coat Roughness": .12}); put(nt, bump(nt, noise(nt, oc, 1.1, 6, .7), .5, .5), b.inputs["Normal"]); t = node(nt, "ShaderNodeBsdfTranslucent", {"Color": mix(nt, r, (.55, .10, .015), (1., .42, .08))}); lw = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .30}), "Facing"); put(nt, mix(nt, r, (.60, .07, .02), (1., .36, .06)), b.inputs["Emission Color"]); jt = 0
    for q_ in (.335, .66, .905): jt = (1-((u/3.6)-q_).abs().step(.010, .030))+jt                      # the joints are amber glass
    put(nt, lw.step(.45, 1.)*.38+jt*fz_*1.1, b.inputs["Emission Strength"]); finish(nt, mixs(nt, .22, b, t)); return m
def jewel():
    """the abdomen: a cut-stone sheen of violet, teal and gold, lit from behind by the sun"""
    m, nt = new_mat("DS_abdomen"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); u = out(node(nt, "ShaderNodeAttribute", attribute_name="u"), "Fac"); q = vm(nt, "SCALE", oc, 1/30.); vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": q, "Scale": 7.}, feature="DISTANCE_TO_EDGE"); ed = 1-out(vo, "Distance").step(.015, .06); n1 = noise(nt, q, 1.6, 4, .55, .8); fa = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .35}), "Facing")
    col = ramp(nt, n1*.7+fa*.5, [(0, (.02, .30, .34)), (.35, (.03, .10, .46)), (.55, (.36, .02, .40)), (.75, (.80, .10, .10)), (1, (1., .50, .08))]); b = node(nt, "ShaderNodeBsdfPrincipled", {"Roughness": .12, "Coat Weight": 1., "Coat Roughness": .03, "Metallic": .55}); put(nt, mix(nt, ed, col, (1., .66, .22)), b.inputs["Base Color"]); put(nt, mix(nt, ed, col, (1., .50, .10)), b.inputs["Emission Color"]); put(nt, ed*.9+fa.step(.25, 1.)*.75+.10, b.inputs["Emission Strength"]); put(nt, bump(nt, ed*-1.+noise(nt, q, 20., 3)*.15, .8, .6), b.inputs["Normal"]); finish(nt, b); return m
def hair_mat():
    m, nt = new_mat("DS_hair"); u = out(node(nt, "ShaderNodeAttribute", attribute_name="u"), "Fac"); d = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": (.20, .08, .03, 1), "Roughness": .35}); t = node(nt, "ShaderNodeBsdfTranslucent", {"Color": (1., .45, .16, 1)}); e = node(nt, "ShaderNodeEmission", {0: (1., .30, .06, 1)}); put(nt, u.step(.2, 1.)*.16, e.inputs[1]); a = node(nt, "ShaderNodeAddShader"); mx = mixs(nt, .6, d, t); nt.links.new(mx.outputs[0] if hasattr(mx, "outputs") else mx, a.inputs[0]); nt.links.new(e.outputs[0], a.inputs[1]); finish(nt, a); return m
def eye_mat():
    """black glass with the green eyeshine of a real spider; it wakes up when the leg lifts"""
    m, nt = new_mat("DS_eye"); lw = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .5}), "Facing"); k = keyed(nt, "wake", [(900, .5), (911, .6), (916, 2.0), (919, 3.2), (922, 2.4), (925, 3.6), (940, 1.6)]); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": (.004, .004, .006, 1), "Roughness": .03, "Coat Weight": 1.}); put(nt, mix(nt, lw.step(.0, .45), (.25, 1., .55), (.0, .30, .42)), b.inputs["Emission Color"]); put(nt, (1-lw.step(.10, .62))*k*.8, b.inputs["Emission Strength"]); finish(nt, b); return m
def hairs(J, rnd, P_, N_, T_, L, w, mat, u0=0.):
    """one blade per hair; P root, N outward, T the way they lie"""
    n = len(P_); d = N_*rnd.uniform(.55, 1., (n, 1))+T_*rnd.uniform(.3, .9, (n, 1))+rnd.normal(0, .16, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; s = np.cross(d, rnd.normal(0, 1, (n, 3))); s /= np.linalg.norm(s, axis=1)[:, None]; L = np.broadcast_to(L, n)[:, None]; mid = P_+d*L*.55+T_*L*.04; tip = P_+d*L+T_*L*.22
    V = np.stack([P_-s*w, P_+s*w, mid+s*w*.6, mid-s*w*.6, tip], 1).reshape(-1, 3); i = np.arange(n)[:, None]*5; J.add(V, np.concatenate([i+A([0, 1, 2]), i+A([0, 2, 3]), i+A([3, 2, 4])]), mat, u=np.tile(A([0, 0, .5, .5, 1.]), n))
def rows(V): return V/(np.linalg.norm(V, axis=1)[:, None]+1e-9)
def on_web(s, dphi): dep = s*cos(P.ALPHA); r = dep*math.tan(P.ALPHA); a = P.PHI0+radians(dphi); return A([r*cos(a), -dep, r*sin(a)])
FOOT_L, FOOT_R = on_web(202, -20), on_web(150, 40)
REACH = {(1, -62): (P.strand(149.), (.55, 0, .85), 64.), (-1, -62): (FOOT_L, (-1., 0, .62), 52.), (1, -28): (FOOT_R, (1., 0, .30), 42.)}
def lerpk(f, keys):
    """keys (frame, vector, ease): ease 'in' = speeds up into the key (a blow), 's' = soft"""
    if f <= keys[0][0]: return A(keys[0][1], float)
    for (f0, a, _), (f1, b, e) in zip(keys, keys[1:]):
        if f <= f1: x = (f-f0)/(f1-f0); x = x**2.4 if e == "in" else x*x*(3-2*x); return A(a, float)*(1-x)+A(b, float)*x
    return A(keys[-1][1], float)
D3 = P.D; BODY = [(906, D3*50, "s"), (911, D3*46, "s"), (914, D3*52, "s"), (918, D3*-44, "in"), (921, D3*-33, "s"), (923, D3*-30, "s"), (925, D3*-40-Z*4, "in"), (928, D3*-33, "s"), (932, D3*-35, "s")]
FEET = {(-1, -62): [(904, FOOT_L+Z*62+D3*46, "s"), (907, FOOT_L+Z*58+D3*22, "s"), (912, FOOT_L-Z*1.5, "in"), (914, FOOT_L+Z*.6, "s"), (916, FOOT_L, "s")],
        (1, -28): [(910, FOOT_R+D3*62, "s"), (914, FOOT_R+D3*30+Z*46, "s"), (918, FOOT_R-Z*1.5, "in"), (920, FOOT_R+Z*.5, "s"), (922, FOOT_R, "s")],
        (1, -62): [(913, P.strand(92.), "s"), (919, P.strand(140.)+Z*46+P.N*4, "s"), (922, P.strand(143.)+Z*50+P.N*4, "s"), (925, P.strand(149.)-Z*2.4, "in"), (927, P.strand(149.)+Z*1.2, "s"), (929, P.strand(149.), "s"), (935, P.strand(149.), "s"), (946, P.strand(140.)+Z*30, "s")]}
def splash(c, mats, path):
    """every blow on the web blasts dew off it: a spray, and big drops that fly right past the lens"""
    rnd = np.random.default_rng(88); PP, VV, RR, TT = [], [], [], []
    for f0, F0, dr, n, nb in ((912, FOOT_L, (-P.D+0*Z), 420, 26), (918, FOOT_R, -P.D, 380, 22), (925, P.strand(149.), -P.D, 1500, 64)):
        s = rnd.uniform(-1, 1, n)**3*40; p = F0-P.D*s[:, None]; v = rnd.normal(0, 1, (n, 3)); v /= np.linalg.norm(v, axis=1)[:, None]; v = v*rnd.uniform(.5, 4.4 if f0 == 925 else 2.8, (n, 1))+dr*rnd.uniform(.2, 3.2, (n, 1))+Z*rnd.uniform(.4, 3.4, (n, 1)); PP.append(p); VV.append(v); RR.append(np.clip(rnd.lognormal(-1.15, .6, n), .08, 1.3)); TT.append(f0+np.abs(s)/34)
        for _ in range(nb):                                                   # aimed: passes the lens at frame ft, off to one side
            ft = f0+rnd.uniform(6, 14); k = int(ft)-646; r_ = float(np.clip(rnd.lognormal(.0, .5), .35, 2.6)); a = rnd.uniform(0, 6.28); M_ = path["rot"][k]; tg = path["pos"][k]+(M_[:, 0]*cos(a)+M_[:, 1]*sin(a))*(r_+rnd.uniform(2.2, 9.)); t = ft-f0; p = F0+rnd.normal(0, 4, 3); PP.append(p[None]); VV.append(((tg-p+Z*.15*t*t)/t)[None]); RR.append(A([r_])); TT.append(A([float(f0)]))
    p, v, r, t0 = np.concatenate(PP), np.concatenate(VV), np.concatenate(RR), np.concatenate(TT); ok = np.ones(len(p), bool)
    for f in range(912, 961): t = np.maximum(0, f-t0)[:, None]; q = p+v*t-Z*.15*t*t; d_ = np.linalg.norm(q-path["pos"][f-646], axis=1); z_ = -((q-path["pos"][f-646]) @ path["rot"][f-646])[:, 2]; ok &= (d_ > r+1.2) & ~((z_ > .55*d_) & (r > .30*d_))      # (no single drop may fill the picture)
    n0 = ok.sum()
    for f in range(924, 943):                                                  # nothing may cover the spider's eyes while it stares at us
        t = np.maximum(0, f-t0)[:, None]; q = (p+v*t-Z*.15*t*t-path["pos"][f-646]) @ path["rot"][f-646]; d_ = np.maximum(-q[:, 2], .01); u_, w_ = .5+q[:, 0]/d_*24/28.8, .5-q[:, 1]/d_*24/36; vy = np.interp(f, [924, 931, 934, 942], [.32, .31, .25, .13]); m_ = r/d_*.7
        ok &= ~((t[:, 0] > .5) & (q[:, 2] < 0) & (np.hypot((u_-.445)/(.115+m_), (w_-vy)/(.085+m_)) < 1))
    print("SPLASH kept off the eyes:", n0-ok.sum())
    p, v, r, t0 = p[ok], v[ok], r[ok], t0[ok]
    for f in (920, 923):                                                       # the one widest drop of these two frames stays under a fifth of the picture width, same flight
        t = np.maximum(0, f-t0)[:, None]; q = (p+v*t-Z*.15*t*t-path["pos"][f-646]) @ path["rot"][f-646]; d_ = np.maximum(-q[:, 2], .01); w_ = 2*r/d_*24/28.8*((t[:, 0] > 0) & (q[:, 2] < 0) & (np.abs(q[:, 0]/d_*24/28.8) < .5) & (np.abs(q[:, 1]/d_*24/36) < .5)); i = int(w_.argmax()); print("SPLASH f%d drop %d width %.2f r %.2f" % (f, i, w_[i], r[i])); r[i] *= min(1., .185/w_[i])
    V, F = ico(3); src = coll("DS_splashsrc", c); mesh("DS_splashball", V, F, [mats["water"]], True, col=src); src.hide_render = True; me = bpy.data.meshes.new("DS_splash"); me.vertices.add(len(p)); me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    for k, a in dict(t0=t0, r=r).items(): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", a.astype(np.float32))
    me.attributes.new("vel", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.astype(np.float32).ravel()); o = bpy.data.objects.new("DS_splash", me); c.objects.link(o); g, gi, go = geo_tree("DS_splash"); t = (frame_value(g)-attr(g, "t0")).max(0); st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, vm(g, "ADD", vm(g, "SCALE", attr(g, "vel", "FLOAT_VECTOR"), t), vec(g, 0., 0., t*t*-.15)), st.inputs["Offset"])
    mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(st.outputs[0], mp.inputs[0]); ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src; ip = node(g, "GeometryNodeInstanceOnPoints"); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"]); q = attr(g, "r")*t.step(0, 1.); w = (frame_value(g)*1.1+attr(g, "t0")*9).sin()*.14; vn = vm(g, "ADD", attr(g, "vel", "FLOAT_VECTOR"), vec(g, 0., 0., t*-.30)); al = node(g, "FunctionNodeAlignRotationToVector", {"Vector": vn}, axis="Z"); g.links.new(al.outputs[0], ip.inputs["Rotation"]); st_ = (vm(g, "LENGTH", vn, o=1)*.30/attr(g, "r").max(.2)).min(1.5).max(0)*attr(g, "r").step(.22, .75, .62, .14)*t.step(0, 1.); put(g, vec(g, q*(1-w)*(1-st_*.16), q*(1-w)*(1-st_*.16), q*(1+w)*(1+st_)), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("fly", "NODES").node_group = g; print("SPLASH", len(p)); return o
def spider(c, mats):
    rnd = np.random.default_rng(77); Fw = unit(A([.17, -.95, -.26])); Up = unit(A([0, 0, 1.])-Fw*Fw[2]); Rt = np.cross(Fw, Up); BS_ = 1.42; BM = np.stack([Rt, Fw, Up])*BS_; OF = Fw*15*K_+Z*12*K_;       # the body hangs in front of the web, so the face is free
    ms = [chitin("DS_chitin", (.020, .0075, .005), (.62, .24, .055), 9.), hair_mat(), eye_mat(), mats["water"], jewel()]; S, SF = ico(6); s4, f4 = ico(4); s3, f3 = ico(3); s2, f2 = ico(2); J = Join()
    def blob(cen, rad, mat, shape=None, nh=0, hl=(1., 3.), nd=0, amp=.05):
        V = S*A(rad); N_ = rows(S/A(rad)); V = V*(1+fbm(S, 1.9, 4, int(sum(map(abs, rad))*10))[:, None]*amp)
        if shape is not None: V = shape(V, S)
        W = (V+A(cen)) @ BM*K_+OF; NW = N_ @ BM/BS_; J.add(W, SF, mat, u=S[:, 2]*.5+.5)
        if nh: k = rnd.integers(0, len(W), nh); hairs(J, rnd, W[k], NW[k], np.broadcast_to(-Fw*.8+Up*.2, (nh, 3)), rnd.uniform(*hl, nh)*K_, .040*K_, 1)
        for k in rnd.integers(0, len(W), nd): r = float(np.clip(rnd.lognormal(-1.1, .55), .12, 1.1))*K_; J.add(s3*r+W[k]+NW[k]*r*.72, f3, 3, u=0.)
    # local axes: x right, y toward us (face), z up
    def pear(V, S_): V = V.copy(); V[:, 0] *= 1+.16*S_[:, 2]; V[:, 2] += -3.*np.clip(-S_[:, 1], 0, 1)**2; V[:, 1] += 1.2*np.exp(-((S_[:, 0]/.35)**2+((S_[:, 2]-.25)/.3)**2)); return V
    blob((0, -13, 15.5), (13.5, 12, 16.5), 4, pear, 9000, (.7, 2.0), 420, .02)                         # abdomen
    blob((0, 1.5, -2.5), (7.4, 8.6, 6.8), 0, lambda V, S_: V*(1-.10*np.exp(-(S_[:, :1]/.25)**2)*(S_[:, 2:3] > 0)), 15000, (.8, 2.4), 120)   # carapace
    blob((0, 8.4, -1.6), (4.7, 3.8, 4.6), 0, None, 3000, (.4, 1.1), 24)                                   # head
    for sx in (-1, 1):
        blob((sx*1.9, 10.6, -6.4), (1.75, 1.9, 4.0), 0, None, 2600, (.4, 1.3), 8)                         # chelicerae and fangs
        t = np.linspace(0, 1, 12); f_ = np.stack([sx*(2.2-1.9*t**1.5), 11.4+1.2*np.sin(t*pi), -9.6-3.6*t+1.1*t*t], 1); V, F, u = tube(f_ @ BM*K_+OF, (.62*(1-t)**.8+.03)*K_*BS_, 10); J.add(V, F, 0, u=.2)
        q = np.stack([sx*(3.6+3.2*np.sin(t*2.4)), 8+7.5*np.sin(t*1.9), -4.5+2.5*np.sin(t*pi)-8*t*t], 1); V, F, u = tube(q @ BM*K_+OF, (.95-.25*t+.35*np.exp(-((t-.95)/.08)**2))*K_*BS_, 12); J.add(V, F, 0, u=u/12*4); k = rnd.integers(0, len(V), 2600); hairs(J, rnd, V[k], rows(V[k]-(q[u] @ BM*K_+OF)[k]), np.broadcast_to(Fw*.4-Up*.6, (2600, 3)), rnd.uniform(.5, 1.6, 2600)*K_, .035*K_, 1)
    for x, z, r in ((1.45, .0, 1.42), (3.35, .65, .86), (1.45, 2.65, .86), (3.35, 2.95, .72)):                   # eight eyes
        for sx in (-1, 1): y = 8.4+3.8*sqrt(max(0, 1-(x/4.7)**2-(z/4.6)**2)); J.add((s4*r+A([sx*x, y-r*.05, z-1.6])) @ BM*K_+OF, f4, 2, u=0.); 
    body = J.make("DS_spider", ms, True, col=c); legs = []
    # legs: femur up toward us, knee, tibia down, foot on a radial thread
    for sx in (-1, 1):
        for a, L in ((-62, 74), (-28, 58), (22, 52), (58, 70)):
            d = A([sx*cos(radians(a)), 0, sin(radians(a))]); p0 = (d*7.0+A([0, -2.5, -2.]))*K_+OF; hero = (sx, a) == (1, -62); Q = A([0*d, d*L*.10+A([0, -6, 0]), d*L*.30+A([0, -17.5, 0])+Z*3, d*L*.40+A([0, -19, 0])+Z*3.4, d*L*.66+A([0, -11, 0])+Z*1., d*L*.90+A([0, -2.0, 0]), d*L+A([0, 2.2, -.5])])*K_-OF*A([0, .1, .3, .4, .68, .9, 1.])[:, None]; tq = A([0, .10, .32, .42, .68, .91, 1.]); t = np.linspace(0, 1, 110)
            if (sx, a) in REACH:                                                 # three legs stand far out on the web, right beside us
                T0_, side, mg = REACH[(sx, a)]; tip = T0_-p0; Q = np.stack([tip*q_+unit(A(side))*mg*z_ for q_, z_ in ((0, 0), (.05, .20), (.26, .86), (.38, 1.), (.68, .56), (.92, .12), (1, 0))])
            X = np.stack([np.interp(t, tq, Q[:, k]) for k in range(3)], 1); ker = np.exp(-(np.arange(-5, 6)/2.4)**2); ker /= ker.sum(); X = np.stack([np.convolve(np.pad(X[:, k], 5, mode="edge"), ker, "valid") for k in range(3)], 1)
            r = np.interp(t, [0, .04, .16, .30, .335, .37, .42, .50, .64, .68, .80, .90, .93, 1.], [1.9, 1.7, 2.25, 1.75, 1.45, 1.85, 1.35, 1.65, 1.20, 1.0, .85, .62, .58, .22])*K_*(1.25 if (sx, a) in REACH else 1.); J = Join(); V, F, u = tube(X, r, 26); NN = rows(V-X[u]); V = V+NN*(fbm(V*.05, 2., 3, int(L)+sx)*.22*K_)[:, None]; J.add(V, F, 0, u=u/110*3.6); T_ = rows(np.gradient(X, axis=0)); nh = 9500; k = rnd.integers(0, len(V), nh); hairs(J, rnd, V[k], NN[k], T_[u[k]], rnd.uniform(.7, 2.6, nh)*K_*np.clip(1.25-t[u[k]]*.7, .3, 1.2), .036*K_, 1)
            for k in rnd.integers(0, len(V), 110): q = float(np.clip(rnd.lognormal(-1.25, .5), .10, .9))*K_; J.add(s3*q+V[k]+NN[k]*q*.7, f3, 3, u=0.)
            o = J.make("DS_leg_%d_%d" % (sx, a), ms, True, col=c); o.location = p0
            legs.append((o, p0, X[-1], (sx, a)))
    # the body lunges, the feet stay planted or step: every leg is aimed (and a little stretched) from its root to its foot
    for f in range(900, 951):
        bo = lerpk(f, BODY)+Z*.5*sin(f*.5); body.location = bo; body.keyframe_insert("location", frame=f)
        for o, p0, tp, key in legs:
            rt = p0+bo; ft = lerpk(f, FEET[key]) if key in FEET else p0+tp; w = Vector((ft-rt).tolist()); q = Vector(tp.tolist()); o.rotation_mode = "QUATERNION"; o.location = rt; o.rotation_quaternion = q.rotation_difference(w); o.scale = (w.length/q.length,)*3
            for k_ in ("location", "rotation_quaternion", "scale"): o.keyframe_insert(k_, frame=f)
    for o in [body]+[l_[0] for l_ in legs]:
        for k_ in ("location", "rotation_quaternion", "scale"):
            try: set_interp(o, "LINEAR", k_)
            except Exception: pass
    return body
def minis(c, mats):
    """six dew beads with the real planets inside (no storm, no sky lights): the same objects, instanced"""
    top = coll("DS_mini", c); V, F = ico(5); D, DF = ico(4)
    for i, b in enumerate(P.BEADS):
        k = coll("DS_mini_%d_%s" % (i, b["name"]), top); k.instance_offset = P.C[i].tolist(); src = bpy.data.collections["DS_B%d_%s" % (i+1, b["name"])]; n = 0
        for o in src.objects:
            if o.type != "MESH" or o.modifiers or o.name.startswith("DS_dome") or ("aur_" in o.name and o.name != "DS_4_aur_a") or "threads" in o.name or "strings" in o.name: continue
            bb = A([tuple(q) for q in o.bound_box]); sz = np.max(np.ptp(bb, axis=0))*o.matrix_basis.to_scale()[0]
            if sz < 1.25 and sum(map(ord, o.name)) % 5: continue                # tiny things are not seen in a small bead: every fifth is enough
            if o.name == "DS_4_aur_a": o = o.copy(); o.name = "DS_4_miniaur"; o.animation_data_clear(); o.hide_render = False
            if o.name == "DS_4_snow":                                          # the ice planet keeps its own light: pale blue snow under a green sky
                o = o.copy(); o.name = "DS_4_minisnow"; o.material_slots[0].link = "OBJECT"; ms, mt = new_mat("DS_minisnow"); oc = E(mt, node(mt, "ShaderNodeTexCoord").outputs["Object"]); lk = out(node(mt, "ShaderNodeAttribute", attribute_name="lake"), "Fac").step(.45, .55); up = dot(mt, vm(mt, "NORMALIZE", oc), (.1, -.45, .88)).step(-.7, .9); c_ = mix(mt, lk, mix(mt, up, (.10, .22, .50), (.55, .95, 1.)), (.0, .42, .50)); bs = node(mt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(mt, lk, (.86, .93, 1.), (.02, .20, .26)), "Roughness": .5, "Emission Strength": .42}); put(mt, c_, bs.inputs["Emission Color"]); put(mt, bump(mt, noise(mt, oc, 2.2, 6), .08, .8), bs.inputs["Normal"]); finish(mt, bs); o.material_slots[0].material = ms
            k.objects.link(o); n += 1
        s = mesh("DS_mskin_%d" % i, V*P.R, F, [mats["water"]], True, col=k); s.location = P.C[i]; s.visible_shadow = False; lo, hi = [((.02, .20, .26), (.05, .55, .60)), ((.10, .42, .62), (.02, .20, .55)), ((.55, .07, .015), (.10, .008, .015)), ((.0, .30, .16), (.004, .03, .08)), ((.16, .02, .34), (.01, .003, .04)), ((.95, .34, .08), (.05, .22, .40))][i]
        m, nt = new_mat("DS_mdome_%d" % i); tc = node(nt, "ShaderNodeTexCoord").outputs["Object"]; n_ = vm(nt, "NORMALIZE", tc); _, _, z = xyz(nt, n_); em = node(nt, "ShaderNodeEmission", {0: mix(nt, (z*.5+.5+(noise(nt, n_, 2.4, 5)-.5)*.6).step(.2, .8), lo, hi), 1: .8}); geo = node(nt, "ShaderNodeNewGeometry"); lp = node(nt, "ShaderNodeLightPath"); tr = node(nt, "ShaderNodeBsdfTransparent"); finish(nt, mixs(nt, out(geo, "Backfacing")*(1-out(lp, "Is Shadow Ray"))*.55, tr, em)); q = mesh("DS_mdome_%d" % i, D*.95*P.R, DF, [m], True, col=k); q.location = P.C[i]; q.visible_shadow = False
        print("MINI", b["name"], n, "objects")
    return top
AZ0 = math.atan2(SUN[0], SUN[1])
def shore(d):
    """distance of the shoreline, d = angle from the sun: the lake runs out into a bay under the sun"""
    d = (np.asarray(d)+pi) % (2*pi)-pi; return 3300+2300*np.exp(-(d/.30)**2)-950*np.exp(-((np.abs(d+.02)-.50)/.12)**2)+230*np.sin(d*5.3+1)+150*np.sin(d*12.7)+80*np.sin(d*29+2)+45*np.sin(d*61)
def land(d, r):
    """height of the land over the water"""
    d = (np.asarray(d)+pi) % (2*pi)-pi; s = r-shore(d); sm = lambda x: np.clip(x, 0, 1)**2*(3-2*np.clip(x, 0, 1)); w = lambda *k: sum(np.sin(d*a+b)/(q+1) for q, (a, b) in enumerate(k))/1.8
    h = np.where(s > 0, 16*sm(s/90), -30*sm(-s/60)); h = h+150*sm((s-150)/1500)*(1+.6*w((7, 1), (17, 2), (31, 0)))
    h = h+1080*np.exp(-((r-9000)/1700)**2)*(1+.55*w((5.3, 2), (11, 1), (23, 4)))*(1-.72*np.exp(-((d+.05)/.26)**2)); return h+2700*np.exp(-((r-16500)/2900)**2)*(1+.5*w((4.1, 5), (9.3, 0), (19, 2), (43, 1)))*(1-.50*np.exp(-((d-.04)/.20)**2))
def mist(nt, near=.55):
    """how much sunrise mist lies between the lens and this point, and its colour: gold toward the sun, rose away from it"""
    x, y, z = xyz(nt, node(nt, "ShaderNodeNewGeometry").outputs["Position"]); r = (x*x+y*y).sqrt(); g = ((1-(x*sin(AZ0)+y*cos(AZ0))/r.max(1.))*-9.).exp(); base = 1-((r-2900.).max(0)*(-1/10500.)).exp(); up = z-P.POND
    n1 = noise(nt, vec(nt, x*.00075, y*.00075, z*.0022+fval(nt)*.004), 1., 5, .6); low = (up.max(0)/(r*.016+45.)*-1).exp()*(n1.step(.30, .62)*.65+.35)*(r.step(3200., 6500.)*(.93-near)+near)
    f = base+(1-base)*low; far = r.step(4200., 15000.); return f.min(1.), mix(nt, far*.8, mix(nt, g, (.52, .19, .25), (1.45, .60, .45)), mix(nt, g, (.50, .20, .38), (1.25, .50, .56))), up
def forest(c):
    """real firs (the ones of an earlier film, without their snow) on a shoreline and two ranges of hills, with mist between the layers"""
    rnd = np.random.default_rng(4); m, nt = new_mat("DS_fir"); ti = out(node(nt, "ShaderNodeAttribute", attribute_name="tint"), "Fac"); ndl = out(node(nt, "ShaderNodeAttribute", attribute_name="ndl"), "Fac"); rr = out(node(nt, "ShaderNodeObjectInfo"), "Random"); f, mc, up = mist(nt, .26)
    col = mix(nt, ti.step(.05, .95), (.008, .022, .022), (.034, .070, .044)); col = mix(nt, ndl, (.075, .045, .032), hsv(nt, col, rr*.05+.475, 1., rr*.7+.7)); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": .8, "Specular IOR Level": 0.}); tl = node(nt, "ShaderNodeBsdfTranslucent", {"Color": vm(nt, "MULTIPLY", col, (3.2, 1.8, .9))}); em = node(nt, "ShaderNodeEmission", {0: mc, 1: 1.}); finish(nt, mixs(nt, f, mixs(nt, ndl*.45, b, tl), em))
    fc = os.path.join(HERE, "work", "cache", "firs_raw.npz"); q = np.load(fc if os.path.exists(fc) else os.path.join(HERE, "lib", "firs.npz")); src = coll("DS_firsrc", c); src.hide_render = True
    for k in "abcde": mesh("DS_fir_"+k, q["V"+k], q["F"+k], [m], False, col=src, tint=q["t"+k], ndl=q["m"+k].astype(np.float32))
    pts = []; near_ = []; gap = lambda d: .5+.5*np.sin(d*19+1)*np.sin(d*7.3)+.25*np.sin(d*47)
    def lay(n, dw, s0, s1, h0, h1, rad=None, dens=None):
        k = 0
        for _ in range(n*12):
            if k >= n: break
            d = rnd.uniform(-dw, dw) if dw else rnd.uniform(1.35, 2*pi-1.35); r = (shore(d) if rad is None else 0)+s0+(s1-s0)*rnd.uniform(0, 1)**1.3
            if dens is not None and rnd.uniform(0, 1) > dens(d): continue
            h = float(np.clip(rnd.lognormal(math.log(h0), .40), h0*.33, h1)); x, y = sin(d+AZ0)*r, cos(d+AZ0)*r
            if rad is None and s1 < 700:
                if any((x-a)**2+(y-b_)**2 < (.13*(h+hh))**2 for a, b_, hh in near_): continue
                near_.append((x, y, h))
            pts.append((x, y, P.POND+float(land(d, r))-h*.012, h)); k += 1
    side = lambda d: np.clip(gap(d)*1.3, .05, 1)*(1-.80*np.exp(-(d/.10)**2))
    lay(560, 1.35, 12, 420, 470, 980, dens=side); lay(1000, 1.35, 420, 2600, 400, 760, dens=lambda d: np.clip(gap(d+.4)*1.2, .12, 1)); lay(3000, 1.35, 6300, 10800, 400, 640, 1); lay(3600, 1.35, 12500, 18500, 380, 600, 1); lay(420, 0, 12, 600, 480, 760); lay(700, 0, 600, 3000, 440, 700); lay(900, 0, 6300, 10800, 420, 640, 1)
    p = A(pts); n = len(p); me = bpy.data.meshes.new("DS_forest"); me.vertices.add(n); me.vertices.foreach_set("co", p[:, :3].astype(np.float32).ravel()); o = bpy.data.objects.new("DS_forest", me); c.objects.link(o)
    for k, a in dict(h=p[:, 3], ty=rnd.integers(0, 5, n), w=rnd.uniform(.88, 1.35, n), rz=rnd.uniform(0, 6.28, n), tx=rnd.normal(0, .022, n), tz=rnd.normal(0, .022, n)).items(): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(a, np.float32))
    g, gi, go = geo_tree("DS_forest"); mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(gi.outputs[0], mp.inputs[0]); ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src; ip = node(g, "GeometryNodeInstanceOnPoints", {"Pick Instance": True}); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"]); put(g, attr(g, "ty"), ip.inputs["Instance Index"]); put(g, vec(g, attr(g, "tx"), attr(g, "tz"), attr(g, "rz")), ip.inputs["Rotation"]); h = attr(g, "h"); put(g, vec(g, h*attr(g, "w"), h*attr(g, "w"), h), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("firs", "NODES").node_group = g
    # the land itself
    na, nr = 1100, 130; a = np.linspace(-pi, pi, na+1); t = np.linspace(0, 1, nr); R_ = np.stack([shore(a)-80+(23000-shore(a))*t_**2.1 for t_ in t]); Hh = np.stack([land(a, R_[k]) for k in range(nr)]); bump_ = fbm(np.stack([np.sin(a)[None]*R_, np.cos(a)[None]*R_, 0*R_], -1).reshape(-1, 3), .0021, 4, 3).reshape(nr, na+1)*np.clip((R_-shore(a))/500, 0, 1)*(28+R_*.006); V = np.stack([np.sin(a+AZ0)[None]*R_, np.cos(a+AZ0)[None]*R_, P.POND+Hh+bump_], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(nr-1), np.arange(na), indexing="ij"); k = (i*(na+1)+j).ravel()
    m2, nt = new_mat("DS_land"); ps = node(nt, "ShaderNodeNewGeometry").outputs["Position"]; f, mc, up = mist(nt, .16); g1 = noise(nt, vm(nt, "SCALE", ps, .012), 1., 6, .65); col = mix(nt, g1.step(.35, .65), (.020, .034, .014), (.085, .085, .030)); col = mix(nt, up.step(26., 6.), col, (.075, .055, .040)); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": .9}); em = node(nt, "ShaderNodeEmission", {0: mc, 1: 1.}); finish(nt, mixs(nt, f, b, em))
    mesh("DS_land", V, np.stack([k, k+na+1, k+na+2, k+1], 1), [m2], True, col=c); print("FOREST firs", n, "near", len(near_)); return o
def lilies(c):
    """lily pads and glowing lotus under the fall"""
    rnd = np.random.default_rng(9); m, nt = new_mat("DS_pad"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); x, y, z = xyz(nt, oc); r = (x*x+y*y).max(1e-5).sqrt(); an = node(nt, "ShaderNodeMath", {0: y, 1: x}, operation="ARCTAN2"); ve = (out(an)*13).sin().abs(); g = mix(nt, noise(nt, oc, 2.5, 5).step(.3, .7), (.03, .10, .05), (.10, .20, .07)); g = mix(nt, 1-ve.step(.03, .16), g, (.34, .30, .13)); g = mix(nt, r.step(.80, 1.), g, (.48, .07, .10)); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": g, "Roughness": .75, "Specular IOR Level": .04}); put(nt, bump(nt, ve*.4+noise(nt, oc, 9., 4)*.4, .03, .8), b.inputs["Normal"]); tl = node(nt, "ShaderNodeBsdfTranslucent", {"Color": mix(nt, 1., g, (1.6, 1.9, .9), "MULTIPLY")}); finish(nt, mixs(nt, .25, b, tl))
    m2, nt = new_mat("DS_lotus"); t = out(node(nt, "ShaderNodeAttribute", attribute_name="t"), "Fac"); col = ramp(nt, t, [(0, (1., .62, .16)), (.25, (1., .72, .66)), (.7, (1., .30, .42)), (1, (.85, .05, .24))]); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": .4, "Emission Color": col}); put(nt, (1-t)*.9+.12, b.inputs["Emission Strength"]); tr = node(nt, "ShaderNodeBsdfTranslucent", {"Color": col}); finish(nt, mixs(nt, .4, b, tr))
    th = np.linspace(.13, 2*pi-.13, 90); q = np.linspace(0, 1, 10); Q, T = np.meshgrid(q, th, indexing="ij"); R_ = Q*(1+.02*np.sin(T*9)); V = np.stack([R_*np.cos(T), R_*np.sin(T), .045*np.clip((Q-.86)/.14, 0, 1)**2+.012*np.sin(T*7)*Q], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(9), np.arange(89), indexing="ij"); a = (i*90+j).ravel(); pad = mesh("DS_pad", V, np.stack([a, a+90, a+91, a+1], 1), [m], True, link=False); J = Join()
    for ring, (n, L, op, w) in enumerate([(9, 1., .22, .30), (9, .95, .50, .30), (8, .86, .80, .28), (7, .70, 1.08, .24), (5, .52, 1.32, .18)]):
        for k in range(n):
            a_ = 2*pi*k/n+ring*.37; s = np.linspace(0, 1, 9); prof = w*np.sin(np.clip(s*.95+.05, 0, 1)*pi)**.75; el = op+.55*s; xs = np.cumsum(np.cos(el))/9*L; zs = np.cumsum(np.sin(el))/9*L; Vv = [np.stack([xs, sg*prof, zs+(.10*abs(sg)*prof)], 1) for sg in (-1, 0, 1)]; Vv = np.concatenate(Vv) @ rz(a_).T; i, j = np.meshgrid(np.arange(2), np.arange(8), indexing="ij"); q_ = (i*9+j).ravel(); J.add(Vv, np.stack([q_, q_+9, q_+10, q_+1], 1), 0, t=np.tile(s, 3))
    S_, SF = ico(2); J.add(S_*.14+A([0, 0, .16]), SF, 0, t=0.); lo = J.make("DS_lotus", [m2], True, col=c); lme = lo.data; bpy.data.objects.remove(lo); done = []; cx, cy = P.C7[0], P.C7[1]
    for _ in range(9000):
        if len(done) >= 330: break
        a_, r_ = rnd.uniform(0, 2*pi), 1500*sqrt(rnd.uniform(0, 1)); p = A([cx+cos(a_)*r_, cy+260+sin(a_)*r_]); s = float(np.clip(rnd.lognormal(3.55, .45), 14, 78))
        if np.sin(p[0]*.006+1)*np.cos(p[1]*.007) < -.15 or any(np.hypot(*(p-q[:2])) < (s+q[2])*.96 for q in done): continue
        done.append((p[0], p[1], s)); o = bpy.data.objects.new("DS_pad%03d" % len(done), pad); c.objects.link(o); o.location = (p[0], p[1], P.POND+.8); o.scale = (s,)*3; o.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
        if rnd.random() < .22: q = bpy.data.objects.new("DS_lotus%03d" % len(done), lme); c.objects.link(q); k = rnd.uniform(26, 46); q.location = (p[0]+s*.9, p[1]+s*.7, P.POND+1.); q.scale = (k,)*3; q.rotation_euler = (rnd.uniform(-.1, .1), rnd.uniform(-.1, .1), rnd.uniform(0, 6))
    print("LILIES", len(done))
