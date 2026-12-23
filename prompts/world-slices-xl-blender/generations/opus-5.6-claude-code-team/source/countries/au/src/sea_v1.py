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
    m = wt.sea("au_sea", deep=(.004, .034, .046), shallow=(.035, .20, .19), clear=3.2, chop=.8, foam=.35, wind=65); ob = wt._mesh("au_sea", co, re[q][:, ::-1], c, [m], dict(depth=np.clip(d.ravel()[us], 0, 200), foam=f.ravel()[us], cell=cell.ravel()[us]), co[:, [1, 0]]); 
    if ob.data.polygons[0].normal.z < 0: ob.data.flip_normals()
    _waves()(ob, **W_ARGS); ob.visible_shadow = False; print("SEA tris", tris(ob.data)); return ob

def wall_mat():
    if bpy.data.materials.get("au_sea_cut"): return bpy.data.materials["au_sea_cut"]          # mat() would throw away the one the first walls use
    n = mat("au_sea_cut"); g = n.attr("dep"); p = n.obj(); x, y, z = n.sep(p); sh = n.noise(n.comb(n.add(n.mul(x, .09), n.mul(z, .05)), n.mul(y, .09), 0), 1, 3, .5); e = n.m("EXPONENT", n.mul(g, -1/11)); col = n.mix(n.ss(g, 0, 34), (.045, .26, .27), (.004, .055, .078)); st = n.mul(n.add(.10, n.mul(n.mul(n.ss(sh, .42, .72), e), .55)), 1.0)
    w = n.bump(n.noise(p, .4, 3), .06); fr = n.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.2; n.set(fr.inputs["Normal"], w); body = n.bsdf(col, .6, emit=col, estr=st, spec=0); return n.out(n.mixs(fr.outputs[0], body, n.shader("BsdfGlossy", Roughness=.03, Normal=w)))

def walls(G, c, gaps, inv=False):
    """cut water where no aquarium stands: both radial faces and the rim. gaps {side: (r0, r1)}. inv: covers over the tanks for far views, with a slot left open where the camera leaves (r 702, z -30)"""
    m = wall_mat()
    def strip(name, x, y, on):
        b = G.height(x, y); ok = on & (b < -.05); i = np.where(ok[:-1] & ok[1:])[0]
        if not len(i): return
        nz = 9; t = np.linspace(0, 1, nz); z = np.minimum(b, 0)[:, None]*t[None]; V = np.stack([np.repeat(x[:, None], nz, 1), np.repeat(y[:, None], nz, 1), z], -1).reshape(-1, 3); q = np.concatenate([np.stack([i*nz+k, i*nz+k+1, (i+1)*nz+k+1, (i+1)*nz+k], 1) for k in range(nz-1)]); mesh(name, V, q, c, [m], None, dict(dep=-V[:, 2]))
    r = np.arange(600, 1199.9, 2.0)
    for sd, sg in (("in", -1), ("out", 1)): g0, g1 = gaps.get(sd, (0, 0)); strip(f"au_cut_{sd}" + ("_cover" if inv else ""), r*sg*np.sin(H-.00012), r*np.cos(H-.00012), ((r >= g0 - 2) & (r <= g1 + 2) & ~((sd == "out") & (r > 687) & (r < 715))) if inv else ((r <= g0) | (r >= g1)))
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
