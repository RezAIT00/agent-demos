"""Bead 3: burning autumn lantern festival. A narrow street of timber houses that curves over the edge of the world; every maple burns, lanterns rise in every direction."""
from ds_kit import *
from ds_p_cherry import lantern
HB = None
FIRE = [(.92, .13, .012), (1., .28, .015), (.80, .055, .012), (1., .45, .03), (.65, .03, .015)]
def houses(names, glow=5.):
    global HB
    if HB is None: import ds_kit; HB = ds_kit._load("em_houses", "em_houses.py")
    mats = HB.make_materials(EM); bpy.data.node_groups["houses_glow"].nodes["glow"].outputs[0].default_value = glow; out_ = []
    for mt in mats:                                                              # roofs in warm clay red instead of near black: the town must read against the night
        if any(k in mt.name for k in ("slate", "tile", "shingle", "shake", "roof")) and "DS_warm" not in mt.node_tree.nodes:
            nt = mt.node_tree; bs = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); so = bs.inputs["Base Color"]; src = so.links[0].from_socket if so.links else None; x = nt.nodes.new("ShaderNodeMix"); x.name = "DS_warm"; x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.clamp_result = False; x.inputs[0].default_value = 1.; x.inputs[7].default_value = (4.2, 1.75, 1.0, 1)
            if src: nt.links.new(src, x.inputs[6])
            else: x.inputs[6].default_value = so.default_value
            nt.links.new(x.outputs[2], so); print("WARM", mt.name)
    import hashlib, os; HERE_ = os.path.dirname(os.path.abspath(__file__)); tag = hashlib.md5(open(os.path.join(HERE_, "lib", "em_houses.py"), "rb").read()).hexdigest()[:10]
    for name, fn, seed in HB.VARIANTS:
        if name not in names: continue
        fc = os.path.join(HERE_, "work", "cache", "h_%s_%s.npz" % (name, tag))
        if os.path.exists(fc):                                                  # the arrays of an earlier build of the very same source: 1 s instead of 12
            q = np.load(fc); me = bpy.data.meshes.new("DS_h_"+name); nl = len(q["co"]); me.vertices.add(nl); me.vertices.foreach_set("co", q["co"].ravel()); me.loops.add(nl); me.loops.foreach_set("vertex_index", np.arange(nl, dtype=np.int32)); me.polygons.add(len(q["ls"])); me.polygons.foreach_set("loop_start", q["ls"]); me.polygons.foreach_set("material_index", q["mi"])
            for mt in mats: me.materials.append(mt)
            me.uv_layers.new(name="UVMap").data.foreach_set("uv", q["uv"].ravel()); me.attributes.new("hrnd", "FLOAT", "FACE").data.foreach_set("value", q["hr"]); me.attributes.new("hlip", "FLOAT", "CORNER").data.foreach_set("value", q["hl"]); me.update(calc_edges=True); w, d, h = map(float, q["whd"]); out_.append(dict(me=me, w=w, d=d, h=h, name=name)); continue
        m = HB.MB(seed, 2 if name in HB.HERO else 1); m.shed = name in HB.SHED; fn(m); me, P_, W_, ch = HB.finish(m, name, mats, name in HB.MIRROR, "DS_h_"); wn, wx = W_.min(0), W_.max(0)
        w, d = (2*abs(m.dims[0]/2), 2*abs(m.dims[1]/2)) if m.dims else (2*max(-wn[0], wx[0]), 2*max(-wn[1], wx[1])); h = float(P_[:, 2].max()); out_.append(dict(me=me, w=w, d=d, h=h, name=name))
        g_ = lambda seq, k, n, t: (lambda a: (seq.foreach_get(k, a), a)[1])(np.empty(n, t)); nl, nf = len(me.loops), len(me.polygons); os.makedirs(os.path.dirname(fc), exist_ok=True)
        if len(me.vertices) == nl: np.savez(fc, co=g_(me.vertices, "co", nl*3, np.float32).reshape(-1, 3), ls=g_(me.polygons, "loop_start", nf, np.int32), mi=g_(me.polygons, "material_index", nf, np.int32), uv=g_(me.uv_layers["UVMap"].data, "uv", nl*2, np.float32).reshape(-1, 2), hr=g_(me.attributes["hrnd"].data, "value", nf, np.float32), hl=g_(me.attributes["hlip"].data, "value", nl, np.float32), whd=A([w, d, h]))
    return out_
def maple(m, seed, H, dens=22., kids=(4, 4, 3), size=.24, spread=(.5, 1.05)):
    rnd = np.random.default_rng(seed); L = limbs(rnd, A([0, 0, -.6]), unit(A([rnd.normal(0, .1), rnd.normal(0, .1), 1])), H*.36, H*.038, 0, kids, .16, .5, spread=spread); bark_limbs(m, L, (.12, .08, .06)); lv = len(kids); P_ = along(rnd, L, dens, (lv, lv-1), .34); N_ = rnd.normal(0, .8, P_.shape)+A([0, 0, 1.])
    hot = rnd.integers(0, 3); flowers(m, P_, N_, size*rnd.uniform(.7, 1.25, len(P_)), FIRE[hot:hot+3], rnd, petals=5, cup=.12, mat=LEAF)
def brazier(m):
    for k in range(3): a = k*2.09; pipe(m, A([(cos(a)*.65, sin(a)*.65, -.4), (cos(a)*.32, sin(a)*.32, 1.3)]), .06, DARK, 6, col=(.1, .1, .1))
    lathe(m, [(.18, .95), (.55, 1.2), (.62, 1.45), (.56, 1.42), (.2, 1.2)], DARK, sides=14, col=(.12, .10, .09)); flame(m, 0, 0, 1.25, .5, 1.6, 5)
def flame(m, x, y, z, r, h, n=7):
    g = np.random.default_rng(int(abs(x*31+y*17+h*7))+n); T = 18; S = 12
    for k in range(n+3):
        a = g.uniform(0, 6.28); rr = r*g.uniform(0, .62) if k else 0.; hh = h*(1.12 if k == 0 else g.uniform(.40, 1.)*(1-.45*rr/r)); t = np.linspace(0, 1, T); ph = g.uniform(0, 6.28); sw = .13*h*t**1.3
        c_ = np.stack([x+cos(a)*rr*(1-.6*t)+sw*np.sin(t*6.5+ph), y+sin(a)*rr*(1-.6*t)+sw*np.cos(t*5.3+ph*1.7), z+hh*t], 1); w = r*(.72 if k == 0 else g.uniform(.34, .55))*np.sin(np.clip(t*.86+.14, 0, 1)*pi)**.7*(1-t)**.55*(1+.14*np.sin(t*11+ph)); V, F, u = tube(c_, np.maximum(w, .003), S); V = V.reshape(T, S, 3); V = np.concatenate([V, V[:, :1]], 1)
        m.grid(V, FLAME, uv=np.stack(np.broadcast_arrays(np.linspace(0, 1, S+1)[None], t[:, None]), -1), lit=1., smooth=True, rnd=g.uniform(0, 1))
def lampstring(m, a, b, sag, n, r=.10, cols=((1., .34, .012), (1., .22, .006), (1., .48, .03))):
    t = np.linspace(0, 1, 24)[:, None]; P_ = a+(b-a)*t; dn = -unit((a+b)/2); P_ = P_+dn*(sag*4*t*(1-t)); pipe(m, P_, .012, DARK, 4, col=(.05, .04, .03))
    for q in np.linspace(.08, .92, n): p = a+(b-a)*q+dn*(sag*4*q*(1-q)+r*1.5); n0 = len(m.V); lantern(m, (0, 0, 0), r, cols[m.r.randint(0, len(cols)-1)], lit=1.05); up = -dn; X = unit(np.cross(up, A([0, 1., .1]))); shift(m, n0, np.stack([X, np.cross(up, X), up], 1), p)
def rising(name, ball, src_me, n, rnd, lo, hi, speed, scale, clear=1.3):
    """lanterns that leave the ground in every direction, forever"""
    d = np.array([unit(rnd.normal(0, 1, 3)) for _ in range(n)]); ph = rnd.uniform(0, 1, n); f = ball.f[:, None]; sp = speed*rnd.uniform(.7, 1.3, n); r = lo+(hi-lo)*np.mod(ph+sp*(f-691)/(hi-lo), 1); q = r[..., None]*d[None]; dm = np.min(np.linalg.norm(q-ball.cam[:, None], axis=2), 0); k = dm > clear; d, ph, sp = d[k], ph[k], sp[k]; n = len(d)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", d.astype(np.float32).ravel())
    for q_, v in dict(ph=ph, sp=sp/(hi-lo), s=rnd.uniform(*scale, n)).items(): me.attributes.new(q_, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    o = ball.add(name, me); src = coll(name+"_src", ball.c); src.objects.link(bpy.data.objects.new(name+"_srcob", src_me)); src.hide_render = True
    g, gi, go = geo_tree(name); f = frame_value(g); u = out(node(g, "ShaderNodeMath", {0: attr(g, "ph")+(f-691)*attr(g, "sp")}, operation="FRACT")); p = out(node(g, "GeometryNodeInputPosition")); side = vm(g, "NORMALIZE", vm(g, "CROSS_PRODUCT", p, (.3, .2, 1.))); st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, vm(g, "ADD", vm(g, "SCALE", p, u*(hi-lo)+lo), vm(g, "SCALE", side, (f*.05+attr(g, "ph")*40).sin()*.35)), st.inputs["Position"])
    cp = node(g, "GeometryNodeCaptureAttribute") if False else None; me.attributes.new("dir", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", d.astype(np.float32).ravel()); al = node(g, "FunctionNodeAlignRotationToVector", {"Vector": attr(g, "dir", "FLOAT_VECTOR")}, axis="Z")
    mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(st.outputs[0], mp.inputs[0]); ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src; ip = node(g, "GeometryNodeInstanceOnPoints"); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"]); g.links.new(al.outputs[0], ip.inputs["Rotation"])
    k = attr(g, "s")*u.step(0, .04)*(1-u.step(.95, 1.)); put(g, vec(g, k, k, k), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("rise", "NODES").node_group = g; print("SWARM", name, n); return o
def sky(nt, n, f):
    x, y, z = xyz(nt, n); q = vm(nt, "ADD", vm(nt, "MULTIPLY", n, (1.1, 1.1, 3.4)), vec(nt, f*.003, 0., 0.)); w = noise(nt, q, 1.3, 8, .62, .8); base = ramp(nt, y*.55+z*-.25+.5, [(0, (.012, .003, .010)), (.35, (.045, .006, .012)), (.62, (.20, .020, .010)), (.85, (.42, .050, .008)), (1, (.74, .15, .015))])
    c = mix(nt, w.step(.46, .70), base, vm(nt, "SCALE", base, 3.2)); return mix(nt, noise(nt, q, 2.4, 6, .6).step(.52, .74)*.8, c, (.010, .003, .006))
def build(i, c, path):
    rnd = np.random.default_rng(33); B_ = Ball(i, c, path); K = kit_mats("K3", .55); k = .255; pb = [q for q in K[LEAF].node_tree.nodes if q.type == "BSDF_PRINCIPLED"][0]; K[LEAF].node_tree.links.new(pb.inputs["Base Color"].links[0].from_socket, pb.inputs["Emission Color"]); pb.inputs["Emission Strength"].default_value = .22
    m, nt = new_mat("DS_K3_ground"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); s = lambda q: vm(nt, "SCALE", oc, 1./q); lane = out(node(nt, "ShaderNodeAttribute", attribute_name="lane"), "Fac"); st = hsv(nt, tex(nt, "cobblestone_floor_04", "diff", s(1.1), True), .5, .6, .9); lv = mix(nt, .6, tex(nt, "forest_leaves_02", "diff", s(1.), True), (.50, .085, .012)); vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 13.}); lf = mix(nt, bw(nt, vo.outputs["Color"]), (.75, .07, .008), (1., .36, .03)); n1 = noise(nt, oc, .8, 5)*.6+noise(nt, oc, 6., 3)*.4
    col = mix(nt, lane.step(.35, .65)*(1-n1.step(.52, .62)*.8), mix(nt, n1.step(.42, .6), lv, lf), st); b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": col}); put(nt, 1-lane*.62, b.inputs["Roughness"]); put(nt, bump(nt, bw(nt, tex(nt, "cobblestone_floor_04", "diff", s(1.1), True))*lane*1.2+out(vo, "Distance")*.6, .05, 1.), b.inputs["Normal"]); finish(nt, b)
    V, F = ico(7); la = np.exp(-(np.abs(V[:, 0])/.125)**6); la = np.maximum(la, np.exp(-(np.abs(V[:, 1]*.8+V[:, 2]*.6-.1)/.055)**6)); h = fbm(V, 2.5, 4, 7)*.14*(1-la); B_.add("DS_3_ground", mesh("DS_3_ground", V*(RP+h)[:, None], F, [m], True, link=False, lane=la))
    H = houses({"st01", "st04", "st05", "st07", "st08", "st12", "st16", "st17", "st21", "st24", "turret", "gable4", "inn"}, 5.5); print("AUT houses", [(q["name"], round(q["w"], 1), round(q["d"], 1), round(q["h"], 1)) for q in H]); tall = [q for q in H if q["name"].startswith("st")]
    # the street: two rows whose fronts (+Y) look at the lane x = 0
    for sd in (-1, 1):
        ph = -14.+(5 if sd > 0 else 0); j = 0
        while ph < 172:
            q = tall[(j*5+(3 if sd > 0 else 0)) % len(tall)]; kk = k*rnd.uniform(.92, 1.08); w = q["w"]*kk; dep = q["d"]*kk; ph += np.degrees(w/2/RP)/cos(.2)+.6; x = (1.36+dep/2)/RP; n = P.skim(ph, 1., sd*np.sin(x)); 
            fwd = -A([sd, 0, 0]); B0 = B_.basis(n, 0); yaw = atan2_(fwd, B0)
            if B_.clear(n, .55, q["h"]*kk*.8, .85): B_.put(q["me"], n, yaw, kk, .06, max(w, dep)*.55)
            ph += np.degrees(w/2/RP)/cos(.2)+.5; j += 1
    mk = lambda nm, fn, sd=1: (lambda mb: (fn(mb), to_mesh(mb, nm, K)[0])[1])(MB(sd))
    mp = [mk("DS_3_maple%d" % q, lambda mb: maple(mb, 80+q, H_), q) for q, H_ in enumerate((9., 11., 8.))]; big = mk("DS_3_maple_big", lambda mb: maple(mb, 91, 17., 20., (5, 4, 4, 3), .27, (.5, 1.)), 9); br = mk("DS_3_brazier", brazier)
    B_.put(big, (.46, .10, .88), 1.2, .33, .1, .9); B_.put(big, (-.52, -.50, .70), 3.1, .30, .1, .9); B_.put(big, (-.45, .62, .64), 5., .33, .1, .9)
    a = B_.scatter(rnd, 26, [(q["me"], .55*max(q["w"], q["d"]), q["h"], (k*.9, k*1.05), 1.) for q in H], pad=.80, sink=.08); b_ = B_.scatter(rnd, 60, [(t, 1.7, 9., (k*.85, k*1.25), 1.) for t in mp], pad=.55, gap=1.2); print("AUT scatter", a, "maples", b_)
    for ph in (12, 40, 68, 96, 124): 
        for sd in (-1, 1): B_.put(br, P.skim(ph+sd*4, 1., sd*.095), 0, k*1.0, 0, None)
    # lantern strings across the street
    ls = MB(4)
    for ph in np.arange(4, 160, 9.):
        d_ = rnd.uniform(12.35, 12.9); p2 = ph+rnd.uniform(-4, 4); d2 = d_+rnd.uniform(-.3, .3)
        for _ in range(14):
            a_, b2 = P.skim(ph, d_, -1.9), P.skim(p2, d2, 1.9); t_ = np.linspace(0, 1, 40)[:, None]; ln = a_+(b2-a_)*t_-unit((a_+b2)/2)*(1.2*t_*(1-t_)+.15); dm = np.min(np.linalg.norm(ln[:, None]-B_.cam[None], axis=2))
            if dm > 1.0: break
            d_ += .12; d2 += .12
        lampstring(ls, a_, b2, .30, 7, .115)
    # not where the lens flies
    me = to_mesh(ls, "DS_3_strings", K)[0]; B_.add("DS_3_strings", me)
    # fire: the crowns of the big maples and bonfires on the squares burn; tongues of flame, every one its own
    fm = []
    for q in range(4):
        mb = MB(90+q); g = np.random.default_rng(90+q)
        for j in range(9): a_ = g.uniform(0, 6.28); r_ = 1.1*sqrt(g.uniform(0, 1)); flame(mb, cos(a_)*r_, sin(a_)*r_, -.2, .75*g.uniform(.6, 1.), g.uniform(1.6, 4.2)*(1-.35*r_), 4)
        fm.append(to_mesh(mb, "DS_3_fire%d" % q, K)[0])
    nf = 0
    for q, (n, kk) in enumerate([((.46, .10, .88), .55), ((-.52, -.50, .70), .50), ((-.45, .62, .64), .55), ((.62, -.62, .48), .60), ((-.70, -.66, .10), .60), ((.35, -.88, .10), .55), ((-.30, -.92, .30), .42), ((.75, .45, .48), .55), ((-.80, .15, .55), .55), ((.12, -.70, -.70), .60), ((.9, -.3, -.3), .60), ((-.6, -.3, -.75), .6)]):
        n = unit(A(n))
        for j in range(3):
            n2 = unit(n+rnd.normal(0, .05, 3)); h_ = [3.4, 4.4, 2.6][j]*.62 if q < 3 else .0
            if B_.clear(n2, .5, h_+2.2, .5): o = B_.put(fm[(q+j) % 4], n2, rnd.uniform(0, 6), kk*rnd.uniform(.7, 1.15), -h_, None, take=False); o.scale = o.scale*1.; nf += 1; 
            for f_ in range(int(B_.f[0])-2, int(B_.f[-1])+3, 2): o.scale[2] = o.scale[0]*(1+.22*sin(f_*1.7+q*2+j)+.12*sin(f_*2.9+j*3)); o.keyframe_insert("scale", index=2, frame=f_)
        if q in (3, 4, 5, 8): lamp("POINT", "DS_blaze_%d" % q, c, 260., (1., .36, .07), loc=n*(RP+2.6), radius=.4, i=i, recv=c)
    print("AUT fires", nf)
    lm = mk("DS_3_sky_lantern", lambda mb: lantern(mb, (0, 0, 0), 1., (1., .33, .012), 1.35, 1.25)); rising("DS_3_rising", B_, lm, 420, rnd, 11.5, 32.5, .085, (.16, .36), 1.2)
    em = MB(2); em.tris([A([(-.45, -1., 0), (.45, -.8, .2), (0, 1.3, 0)])], np.zeros((3, 2)), GLOW, col=(1., .42, .03), lit=2.2); ep = to_mesh(em, "DS_3_ember", K)[0]; swarm("DS_3_embers", B_, ep, 5200, lambda r, n: (9.6+np.abs(r.normal(0, 1, n))*5.5, r.uniform(-8, 12, n)), unit(A([.2, .5, .8])), .035, rnd, scale=(.018, .045), clear=.8)
    for ph, sd in ((14, 1), (48, -1), (84, 1), (120, -1)): lamp("POINT", "DS_fire_%d" % ph, c, 230., (1., .38, .08), loc=P.skim(ph, 10.25, sd*.95), radius=.34, i=i, recv=c)
    for ph, sd in ((30, .3), (100, -.3)): lamp("POINT", "DS_high_%d" % ph, c, 560., (1., .38, .08), loc=P.skim(ph, 14.6, sd*3), radius=.5, i=i, recv=c)
    lamp("SUN", "DS_sun_3", c, 2.6, (1, .30, .10), direction=(.35, .85, .25), angle=3., i=i, recv=c); lamp("SUN", "DS_fill_3", c, 6.5, (1., .52, .27), direction=(-.45, -.80, .40), angle=3., i=i, recv=c)
    fl_ = bpy.data.objects["DS_fill_3"].data                                    # seen from outside the town needs more light than inside its street
    for f_, e_ in ((641, 15.), (P.E[i]+1, 15.), (P.E[i]+7, 6.5), (960, 6.5)): fl_.energy = e_; fl_.keyframe_insert("energy", frame=f_)
    set_interp(fl_, "LINEAR", "energy")
def atan2_(fwd, B0): return math.atan2(-(fwd @ B0[:, 0]), fwd @ B0[:, 1])
SKY, HALO = sky, (.34, .05, .012)
