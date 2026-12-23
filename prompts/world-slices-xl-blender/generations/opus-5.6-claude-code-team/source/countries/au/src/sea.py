"""Sydney Harbour: polar water sheet with real waves, aquarium windows in both cut faces, tinted cut walls elsewhere, wreck and jellyfish"""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\shared"]
from a5 import *; import water as wt
H = ws.HALF

def _waves():
    """agent 1's Gerstner waves, but a wave fades out where the mesh is too coarse for it (attribute cell); before that they tore the sheet into shards and beat against the grid"""
    import inspect; q = inspect.getsource(wt.waves).replace("WS_WAVES", "AU_WAVES"); a = 'amp = t.mul(amp, t.m("MINIMUM", 1., t.m("DIVIDE", depth, t.mul(L, .22))))'; assert a in q
    q = q.replace(a, a + """
        ce = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); ce.inputs["Name"].default_value = "cell"
        amp = t.mul(amp, t.m("MINIMUM", 1., t.m("MAXIMUM", 0., t.m("SUBTRACT", t.m("DIVIDE", L, t.mul(ce.outputs[0], 2.6)), 1.))))"""); ns = dict(wt.__dict__); exec(q, ns); return ns["waves"]
def sheet(G, c, coarse, hulls=()):
    k = 2.2 if coarse else 1.0; r = wd.axis(600, 1199.8, 3.2*k, [(655, 860, 1.15*k), (640, 790, .55*k)]); u = wd.axis(-1, 1, k/330, [(-1, 1, k/270), (.46, 1, k/560)]); rr, uu = np.meshgrid(r, u, indexing="ij"); a = uu*(H - .00004); x, y = rr*np.sin(a), rr*np.cos(a); bed = G.height(x, y); d = -bed
    q = wt._grid(len(r), len(u)); f = np.zeros_like(x); cell = np.maximum(np.gradient(r)[:, None], rr*np.gradient(u)[None]*H)
    for px, py, w in hulls: f = np.maximum(f, np.exp(-((x-px)**2 + (y-py)**2)/w**2))
    keep = d.ravel()[q].max(1) > -.12; q = q[keep]; us = np.unique(q); re = np.zeros(x.size, np.int64); re[us] = np.arange(len(us)); co = np.stack([x, y, 0*x], -1).reshape(-1, 3)[us]
    # what a pilot sees from above: pale banks and channels, weed and reef on the shoals, lanes of foam down the wind, slicks
    X, Y = co[:, 0].astype(float), co[:, 1].astype(float); dt = np.clip(d.ravel()[us], 0, 200); w0 = math.radians(65); al, ac = X*math.sin(w0) + Y*math.cos(w0), X*math.cos(w0) - Y*math.sin(w0); open_ = wd.smooth(5, 16, dt); wx, wy = X + 16*wd.fbm(X/50, Y/50, 3, 501), Y + 16*wd.fbm(X/50, Y/50, 3, 502)
    ban = 1 - np.abs(wd.fbm(wx/150, wy/95, 4, 503))*4.2; ban = np.clip(ban, 0, 1)*wd.smooth(-.18, .16, wd.fbm(X/210, Y/210, 2, 504)); dv = dt*(1 - open_*ban*.93) + open_*ban*(1.7 + 1.6*np.abs(wd.fbm(X/14, Y/14, 3, 505)) + 1.1*np.abs(wd.fbm((X*.6+Y*.8)/9, (Y*.6-X*.8)/42, 3, 506))); dv = np.where(Y > 1035, dt, dv); dv = np.maximum(dv, np.minimum(dt, 1.3))
    rfk = wd.smooth(.06, .20, wd.fbm(X/19, Y/19, 5, 507) + .22*wd.fbm(X/4.5, Y/4.5, 3, 508))*wd.smooth(13, 6.5, dv)*wd.smooth(1.2, 2.4, dv)*(Y < 1035); lane = wd.smooth(.24, .40, wd.fbm(al/150, ac/6.5, 4, 509))*wd.smooth(-.05, .22, wd.fbm(X/120, Y/120, 3, 510))*wd.smooth(6, 14, dt); f_ = np.clip(f.ravel()[us] + .36*lane, 0, 1); slick = wd.smooth(.05, .30, wd.fbm(al/260, ac/46, 4, 511))
    # where the camera dives in, the short choppy waves are left out: seen from a metre away their crests fold over into white corners
    cp = np.load(P("countries/au/assets/cam.npy")); cp = cp[(cp[:, 0] >= 1171) & (cp[:, 0] <= 1188), 1:3].astype(float); calm = np.zeros(len(X))
    for a_, b_ in zip(cp[:-1], cp[1:]): v_ = b_ - a_; t_ = np.clip(((X-a_[0])*v_[0] + (Y-a_[1])*v_[1])/max(float(v_ @ v_), 1e-6), 0, 1); calm = np.maximum(calm, 2.3*np.exp(-((X-a_[0]-t_*v_[0])**2 + (Y-a_[1]-t_*v_[1])**2)/13.**2))
    m = wt.sea("au_sea", deep=(.004, .034, .046), shallow=(.035, .20, .19), clear=3.2, chop=.8, foam=.35, wind=65); ob = wt._mesh("au_sea", co, re[q][:, ::-1], c, [m], dict(depth=dv, foam=f_, cell=np.maximum(cell.ravel()[us], calm), reefk=rfk, slick=slick), co[:, [1, 0]]); 
    if ob.data.polygons[0].normal.z < 0: ob.data.flip_normals()
    above(bpy.data.materials["au_sea"]); _waves()(ob, **W_ARGS); ob.visible_shadow = False; print("SEA tris", tris(ob.data), "banks", round(float((dv < 5).mean()), 3), "reef", round(float((rfk > .5).mean()), 3), "lanes", round(float((lane > .4).mean()), 3)); return ob
def above(m):
    """adds reef and weed colour and wind slicks to agent 1's sea material, and lets the ripples glitter further out"""
    t = m.node_tree; N_ = t.nodes; at = lambda k: (lambda n: (setattr(n, "attribute_name", k), n)[1])(N_.new("ShaderNodeAttribute")).outputs["Fac"]
    for n in list(N_):
        if n.type == "BSDF_DIFFUSE" and n.inputs["Color"].is_linked:
            src = n.inputs["Color"].links[0].from_socket; pc = N_.new("ShaderNodeTexCoord").outputs["Object"]; nz = N_.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .55; nz.inputs["Detail"].default_value = 6; nz.inputs["Roughness"].default_value = .72; t.links.new(pc, nz.inputs["Vector"]); rp = N_.new("ShaderNodeValToRGB"); el = rp.color_ramp.elements; el[0].position, el[0].color = .36, (.010, .034, .026, 1); el[1].position, el[1].color = .66, (.075, .088, .040, 1); t.links.new(nz.outputs[0], rp.inputs[0])
            mx = N_.new("ShaderNodeMix"); mx.data_type = "RGBA"; k = N_.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .82; t.links.new(at("reefk"), k.inputs[0]); t.links.new(k.outputs[0], mx.inputs[0]); t.links.new(src, mx.inputs[6]); t.links.new(rp.outputs[0], mx.inputs[7])
            hs = N_.new("ShaderNodeHueSaturation"); mr = N_.new("ShaderNodeMapRange"); mr.inputs[3].default_value, mr.inputs[4].default_value = .82, 1.45; t.links.new(at("slick"), mr.inputs[0]); t.links.new(mr.outputs[0], hs.inputs["Value"]); t.links.new(mx.outputs[2], hs.inputs["Color"]); t.links.new(hs.outputs[0], n.inputs["Color"])
        if n.type == "MATH" and n.operation == "DIVIDE" and abs(n.inputs[1].default_value - 260.) < .1 and not n.inputs[1].is_linked: n.inputs[1].default_value = 480.

def wall_mat():
    if bpy.data.materials.get("au_sea_cut"): return bpy.data.materials["au_sea_cut"]          # mat() would throw away the one the first walls use
    n = mat("au_sea_cut"); g = n.attr("dep"); p = n.obj(); x, y, z = n.sep(p); sh = n.noise(n.comb(n.add(n.mul(x, .09), n.mul(z, .05)), n.mul(y, .09), 0), 1, 3, .5); e = n.m("EXPONENT", n.mul(g, -1/11)); col = n.mix(n.ss(g, 0, 34), (.045, .26, .27), (.004, .055, .078)); st = n.mul(n.add(.10, n.mul(n.mul(n.ss(sh, .42, .72), e), .55)), 1.0)
    al = n.m("SQRT", n.add(n.mul(x, x), n.mul(y, y)))
    for k_, (fr_, am, z0_, hz_) in enumerate(((.012, 11., -21., .30), (.021, 10., -25., .52), (.040, 8., -29., .78))):          # hills of the sea floor behind the glass, the nearer the darker
        ri = n.add(n.add(z0_, n.mul(n.sub(n.noise(n.comb(n.mul(al, fr_), k_*7.3 + 1.1, 0), 1, 5, .55), .5), am*2.6)), n.mul(n.sub(n.noise(n.comb(n.mul(al, .22), k_*3.1, 0), 1, 4, .7), .5), 3.2)); ms = n.mul(n.ss(n.sub(ri, z), -.7, .9), hz_); col = n.mix(ms, col, (.003, .030, .038)); st = n.mul(st, n.sub(1, n.mul(ms, .75)))
    w = n.bump(n.noise(p, .4, 3), .06); fr = n.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.2; n.set(fr.inputs["Normal"], w); body = n.bsdf(col, .6, emit=col, estr=st, spec=0); return n.out(n.mixs(fr.outputs[0], body, n.shader("BsdfGlossy", Roughness=.03, Normal=w)))

def walls(G, c, gaps, inv=False):
    """cut water where no aquarium stands: both radial faces and the rim. gaps {side: (r0, r1)}. inv: covers over the tanks for far views"""
    m = wall_mat()
    def strip(name, x, y, on):
        b = G.height(x, y); ok = on & (b < -.05); i = np.where(ok[:-1] & ok[1:])[0]
        if not len(i): return
        nz = 9; t = np.linspace(0, 1, nz); z = np.minimum(b, 0)[:, None]*t[None]; V = np.stack([np.repeat(x[:, None], nz, 1), np.repeat(y[:, None], nz, 1), z], -1).reshape(-1, 3); q = np.concatenate([np.stack([i*nz+k, i*nz+k+1, (i+1)*nz+k+1, (i+1)*nz+k], 1) for k in range(nz-1)]); mesh(name, V, q, c, [m], None, dict(dep=-V[:, 2]))
    r = np.arange(600, 1199.9, 2.0)
    for sd, sg in (("in", -1), ("out", 1)): g0, g1 = gaps.get(sd, (0, 0)); strip(f"au_cut_{sd}" + ("_cover" if inv else ""), r*sg*np.sin(H-(.00006 if inv else .00012)), r*np.cos(H-(.00006 if inv else .00012)), ((r >= g0 - 6) & (r <= g1 + 6)) if inv else ((r <= g0) | (r >= g1)))
    if inv: return
    a = np.linspace(-H+.0002, H-.0002, 500); strip("au_cut_rim", 1199.3*np.sin(a), 1199.3*np.cos(a), np.ones(500, bool))

def jelly_poses(c, N=48):
    """jelly blubber: thick pulsing bell, eight frilled arms; model height about 1, scaled by the flock"""
    n = mat("au_jelly"); p = n.attrc("rest"); r = n.v("LENGTH", n.v("MULTIPLY", p, (1, 1, 0))); a = n.noise(p, 9, 3, .6); lw = n.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = .35; rim = lw.outputs[1]; col = n.mix(n.ss(r, .1, .5), (.95, .72, .48), (.62, .72, .92)); col = n.mix(n.mul(n.rnd(), .6), col, (.98, .55, .42)); e = n.bsdf(col, .3, emit=col, estr=n.add(.10, n.mul(rim, .55)), spec=.4); tl = n.shader("BsdfTranslucent", Color=col); n.out(n.mixs(n.add(.30, n.mul(rim, .5)), n.shader("BsdfTransparent", Color=(.86, .94, .98)), n.mixs(.45, e, tl)))
    pc = coll("pose_jelly", c); pc.use_fake_user = True; m = bpy.data.materials["au_jelly"]
    for i in range(N):
        t = i/N; s = (1 - math.cos(2*math.pi*t**.7))/2; mb = MB(); th = np.linspace(0, 2*np.pi, 49); ph = np.linspace(.02, 1, 15); R0 = .5*(1 - .24*s); hh = .30*(1 + .30*s)
        def bell(k, dz): rr = R0*np.sin(ph*1.72)**.8*k; zz = hh*np.cos(ph*1.72)*k + dz; lob = 1 + .035*np.cos(th*16)[None]*ph[:, None]**6; return np.stack([rr[:, None]*np.cos(th)[None]*lob, rr[:, None]*np.sin(th)[None]*lob, np.repeat(zz[:, None], 49, 1)], -1)
        mb.grid(bell(1, 0)); mb.grid(bell(.86, -.03), flip=True)
        for k in range(8):
            q = 2*np.pi*k/8 + .2; L = np.linspace(0, 1, 16); sw = .09*np.sin(2*np.pi*(t - L*.8) + k*.4)*L; rad = .13*(1-.3*L) + sw + .05*s*L; X = np.stack([rad*np.cos(q) + .02*np.sin(L*22+k), rad*np.sin(q) + .02*np.cos(L*19+k), .05 - .95*L*(1 + .08*s)], 1); mb.tube(X, .062*(1-L)**.55*(1+.35*np.sin(L*30+k)) + .008, 7)
        o = mb.ob(f"jelly_{i:02d}", pc, [m]); v = np.concatenate(mb.v); a_ = o.data.attributes.new("rest", "FLOAT_VECTOR", "POINT"); a_.data.foreach_set("vector", v.astype(np.float32).ravel()); o.data.polygons.foreach_set("use_smooth", np.ones(len(o.data.polygons), bool))
    return pc

W_ARGS = dict(height=.42, length=15, heading=70, chop=.42, spread=78, count=17, seed=4)
def haze_glass(name):
    """seen from inside the water, the open cut must not show the sky as a pale band: the water seems to run on into haze, brightest under the surface. fades out when the camera is about to leave through it"""
    m = bpy.data.materials[name]; t = m.node_tree; N_, L_ = t.nodes, t.links; out = next(n for n in N_ if n.type == "OUTPUT_MATERIAL"); src = out.inputs[0].links[0].from_socket; geo = N_.new("ShaderNodeNewGeometry"); sp = N_.new("ShaderNodeSeparateXYZ"); vt = N_.new("ShaderNodeVectorTransform"); vt.vector_type = "VECTOR"; vt.convert_from = "WORLD"; vt.convert_to = "OBJECT"; L_.new(geo.outputs["Incoming"], vt.inputs[0]); L_.new(vt.outputs[0], sp.inputs[0]); lp = N_.new("ShaderNodeLightPath")
    def mr(x, a, b, c, d): n = N_.new("ShaderNodeMapRange"); n.interpolation_type = "SMOOTHSTEP"; L_.new(x, n.inputs[0]); [setattr(n.inputs[i+1], "default_value", v) for i, v in enumerate((a, b, c, d))]; return n.outputs[0]
    def mu(a, b): n = N_.new("ShaderNodeMath"); n.operation = "MULTIPLY"; L_.new(a, n.inputs[0]); L_.new(b, n.inputs[1]); return n.outputs[0]
    up = mr(sp.outputs[2], .34, -.02, .30, .97); near = mr(lp.outputs["Ray Length"], 5., 19., 0., 1.); fac = mu(mu(mu(up, near), geo.outputs["Backfacing"]), lp.outputs["Is Camera Ray"])          # Incoming points back at the eye: z < 0 = the look goes up
    cr = N_.new("ShaderNodeValToRGB"); e = cr.color_ramp.elements; e[0].position, e[0].color = 0., (.003, .030, .042, 1); e[1].position, e[1].color = 1., (.030, .205, .205, 1); q = e.new(.62); q.color = (.008, .085, .098, 1); L_.new(mr(sp.outputs[2], .55, -.06, 0., 1.), cr.inputs[0])
    em = N_.new("ShaderNodeEmission"); em.inputs[1].default_value = 1.; L_.new(cr.outputs[0], em.inputs[0]); mx = N_.new("ShaderNodeMixShader"); L_.new(fac, mx.inputs[0]); L_.new(src, mx.inputs[1]); L_.new(em.outputs[0], mx.inputs[2]); L_.new(mx.outputs[0], out.inputs[0]); m.cycles.emission_sampling = "NONE"
def waterline(G, MAIN, CUT, body, sd, r0, r1):
    """makes the top of the aquarium follow the sheet's waves, lays the line of foam where the water is cut, and closes the opening for views from far away"""
    me = body.data; n = len(me.vertices)//4; co = np.empty(n*12, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); dep = np.maximum(-G.height(co[:, 0].astype(float), co[:, 1].astype(float)), 0); dep[n:3*n] = 0; ce = .56 if sd > 0 else 1.16
    for k_, v in (("depth", dep), ("cell", np.full(4*n, ce))): me.attributes.new(k_, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    _waves()(body, **W_ARGS); al, inw = np.array([sd*math.sin(H), math.cos(H)]), np.array([-sd*math.cos(H), math.sin(H)]); r = np.arange(r0, r1+.01, .22); zs = np.array([.055, .02, -.04, -.12, -.26, -.48, -.80]); dn = np.array([.10, .02, .0, .0, .0, .0, .0]); xy = al[None]*r[:, None]; dp = np.maximum(-G.height(xy[:, 0], xy[:, 1]), 0); V = np.concatenate([(xy[:, None] + inw*(.03 + dn)[None, :, None]), np.repeat(zs[None, :, None], len(r), 0)], -1).reshape(-1, 3); q = wt._grid(len(r), len(zs)); q = q[dp[q[:, 0]//len(zs)] > .15]
    m = bpy.data.materials.get("au_foamline")
    if not m: t = mat("au_foamline"); v = t.attr("fv"); u, w, _ = t.sep(t.uv()); a, b = t.noise(t.comb(t.mul(u, .55), t.mul(w, 2.2), 0), 1, 5, .68), t.vor(t.comb(u, t.mul(w, 1.0), 0), 15, "DISTANCE_TO_EDGE"); f = t.ss(t.add(t.add(t.mul(a, .9), t.mul(t.ss(b, .10, .02), .10)), t.mul(v, -.95)), .30, .44); t.out(t.mixs(f, t.shader("BsdfTransparent"), t.bsdf((.86, .90, .90), .75, emit=(.7, .95, .95), estr=.10, normal=t.bump(b, .02)))); m = bpy.data.materials["au_foamline"]
    ob = wt._mesh(f"au_foamline_{'out' if sd > 0 else 'in'}", V, q, MAIN, [m], dict(depth=np.repeat(dp, len(zs)), cell=np.full(len(V), ce), fv=np.tile(np.linspace(0, 1, len(zs)), len(r))), np.stack([np.repeat(r, len(zs)), np.tile(zs, len(r))], 1)); _waves()(ob, **W_ARGS); ob.visible_shadow = False
    r = np.arange(r0-1, r1+1.1, 2.0); xy = al[None]*r[:, None] + inw*43.5; b = np.minimum(G.height(xy[:, 0], xy[:, 1]), -.1); zz = np.linspace(0, 1, 9); V = np.stack([np.repeat(xy[:, 0:1], 9, 1), np.repeat(xy[:, 1:2], 9, 1), b[:, None]*zz[None] - .3], -1).reshape(-1, 3); mesh(f"au_aq_back_{sd}", V, wt._grid(len(r), 9), MAIN, [bpy.data.materials["au_sea_cut"]], None, dict(dep=-V[:, 2]))
def jellies(G, c, side, r0, r1, n, seed, src, N=48):
    """slow drift on closed loops behind the glass"""
    g = np.random.default_rng(seed); f = frames(); sg = -1 if side == "in" else 1; al = np.array([sg*math.sin(H), math.cos(H)]); inw = np.array([-sg*math.cos(H), math.sin(H)]); pos = np.zeros((n, NS, 3)); r = g.uniform(r0, r1, n); d = 1.2 + 16*g.random(n)**1.6; w = 2*np.pi*(f-1)/1800
    for i in range(n):
        a, b, ph = g.integers(1, 3), g.integers(1, 3), g.uniform(0, 6.28, 3); rr = r[i] + 3.0*np.sin(a*w + ph[0]); dd = d[i] + .8*np.sin(b*w + ph[1]); xy = al*rr[:, None] + inw*dd[:, None]; be = float(G.height(xy[0, 0], xy[0, 1])); z0 = g.uniform(min(be*.75, -3), -1.8); pos[i] = np.c_[xy, z0 + np.minimum(1.6, abs(z0)-1.2)*np.sin(w*g.integers(1, 3) + ph[2])]
    sc = (.45 + 1.9*g.random(n)**2.2)*np.where(d < 4, .9, 1.25); return herd(f"au_jellies_{side}", src, c, pos, g.uniform(0, 6.28, (n, 1)) + .3*np.sin(w)[None], np.repeat((f-1)[None].astype(float), n, 0)*(N/60) + g.uniform(0, N, (n, 1)), 0, N, sc, .25*np.sin(w*2 + g.uniform(0, 6, (n, 1))), .25*np.cos(w*2 + g.uniform(0, 6, (n, 1))))
