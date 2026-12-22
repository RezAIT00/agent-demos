"""Patio: folding table set gone grey, grubby plastic chairs, parasol, covered grill + gas bottle, coir mat, boots, crate, hose, string lights."""
from yl import *
from shed import simple, leaves
from fence import iron
from mathutils.bvhtree import BVHTree
PZ = L.PATIO["z"]; FEET = []
def bvh(ob): return BVHTree.FromPolygons([ob.matrix_world @ v.co for v in ob.data.vertices], [p.vertices for p in ob.data.polygons])
def top(t, x, y, z=3.0): h = t.ray_cast(Vector((x, y, z)), Vector((0, 0, -1))); return h[0].z if h[0] else None
def feet(name, ob):
    bpy.context.view_layer.update(); v = np.array([ob.matrix_world @ q.co for q in ob.data.vertices]); lo = v[v[:, 2] < v[:, 2].min() + .02][:, :2]; pts = []
    for p in lo:
        if all(np.hypot(*(p - q)) > .12 for q in pts): pts.append(p)
    FEET.append((name, [[round(float(x), 3), round(float(y), 3)] for x, y in pts[:8]])); return pts
def cloth_mat(name, col, tex_id="rough_linen", fade=(.6, .58, .5), k=.4, stain=.35, tr=0.0, uvs=3.0, stripe=None):
    g = G(name); uv = g.scl(g.uv(), uvs); p = g.obj(); w = g.new("ShaderNodeRGBToBW", {0: g.img(tex(tex_id, "diffuse"), uv)}).outputs[0]; c = g.mix(col, tuple(x * .55 for x in col), g.step(w, .75, .25))
    if stripe:   # woven border bands near both ends, a little uneven
        v_ = g.add(g.sep(g.uv())[1], g.mul(g.sub(g.noise(p, 6, 2), .5), .012))
        for y0, y1 in ((.085, .118), (.135, .147), (1.135, 1.147), (1.165, 1.198)): c = g.mix(c, stripe, g.mul(g.mul(g.step(v_, y0 - .003, y0 + .003), g.step(v_, y1 + .003, y1 - .003)), .8))
    nz = g.sep(g.geo("Normal"))[2]; c = g.mix(c, fade, g.mul(g.step(nz, -.1, .9), k)); c = g.mix(c, (.08, .065, .045), g.mul(g.step(g.noise(p, 5, 8, .68), .48, .75), stain))
    n = g.bump(g.noise(p, 14, 5), .006, .6, g.nmap(g.img(tex(tex_id, "nor_gl"), uv, True), .8)); g.done(c, .92, n, Specular_IOR_Level=.2, Sheen_Weight=.15)
    if tr:
        t = g.new("ShaderNodeBsdfTranslucent"); g.set(t.inputs[0], c); m = g.new("ShaderNodeMixShader", {0: tr, 1: g.p.outputs[0], 2: t.outputs[0]}); g.l.new(m.outputs[0], g.out.inputs[0])
    return g.m
def glassy():
    g = G("tumbler"); t = g.new("ShaderNodeBsdfTransparent", {0: (.90, .93, .91, 1)}); s = g.new("ShaderNodeBsdfGlossy", {1: .05}); lw = g.new("ShaderNodeLayerWeight", {0: .35}); m = g.new("ShaderNodeMixShader", {0: g.add(g.mul(lw.outputs[1], .75), .03), 1: t.outputs[0], 2: s.outputs[0]}); g.l.new(m.outputs[0], g.out.inputs[0]); return g.m
def cover(c, x, y, r):
    """grill under a sagging cover: cloth simulated once at build time and cached as plain vertices"""
    K = Buf(); W, D = .60, .50
    for sx in (-1, 1):
        for sy in (-1, 1): box(K, (sx * .52, sy * .19, .42), (.034, .034, .84), bev=.004)
    box(K, (0, 0, .20), (.56, .42, .02), bev=.004); box(K, (0, 0, .80), (W, D, .26), bev=.03); lathe(K, [(.02, -.30), (.215, -.295), (.235, -.27), (.235, .27), (.215, .295), (.02, .30)], (0, 0, .93), rot(0, 90, 0), 20, caps=True); box(K, (-.46, 0, .855), (.32, .46, .05), bev=.008); box(K, (.46, 0, .855), (.32, .46, .05), bev=.008); box(K, (0, 0, .50), (1.16, .47, .62), bev=.03)   # cabinet under the shelves: the cover hangs straight round it
    wh = Buf()
    for sy in (-1, 1): lathe(wh, [(.02, -.02), (.075, -.02), (.082, -.012), (.082, .012), (.075, .02), (.02, .02)], (-.42, sy * .19, .082), rot(90, 0, 0), 20, caps=True)
    gr = K.obj("grill_body", [simple("grill_black", (.02, .02, .02), .5, dirt=(.10, .06, .03), dirt_k=.5)], c); wo = wh.obj("grill_wheels", [simple("wheel_black", (.025, .025, .025), .7)], c); cache = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cover.npz")
    if not os.path.exists(cache):
        nx, ny, nz, wx, wy, h0, h1 = 50, 24, 40, 1.34, .62, .19, 1.235; V, F, idx = [], [], {}
        def vid(p): k = tuple(np.round(p, 5)); idx.setdefault(k, len(V)) == len(V) and V.append(p); return idx[k]
        X, Y, Z = np.linspace(-wx / 2, wx / 2, nx), np.linspace(-wy / 2, wy / 2, ny), np.linspace(h1, h0, nz)
        def patch(f, a, b_):
            for i in range(len(a) - 1):
                for j in range(len(b_) - 1): F.append([vid(f(a[i], b_[j])), vid(f(a[i + 1], b_[j])), vid(f(a[i + 1], b_[j + 1])), vid(f(a[i], b_[j + 1]))])
        fl = lambda z: 1 + .05 * (h1 - z)
        patch(lambda q, w: (q, w, h1), X, Y)
        for s_ in (-1, 1): patch(lambda q, w: (q * fl(w), s_ * wy / 2 * fl(w), w), X, Z); patch(lambda q, w: (s_ * wx / 2 * fl(w), q * fl(w), w), Y, Z)
        me = bpy.data.meshes.new("cov"); me.from_pydata([tuple(np.array(v) + r.normal(0, .002, 3)) for v in V], [], F); co = bpy.data.objects.new("cov", me); c.objects.link(co); m = co.modifiers.new("c", "CLOTH"); q = m.settings; q.quality = 6; q.mass = .12; q.tension_stiffness = q.compression_stiffness = 45; q.shear_stiffness = 12; q.bending_stiffness = 2.5; q.air_damping = 2; m.collision_settings.distance_min = .006; m.collision_settings.use_self_collision = False
        gr.modifiers.new("col", "COLLISION"); gr.collision.thickness_outer = .008; sc = bpy.context.scene; sc.frame_start, sc.frame_end = 1, 45; m.point_cache.frame_end = 45
        for f in range(1, 46): sc.frame_set(f)
        ev = co.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co for v in ev.vertices]); np.savez(cache, P=P, F=np.array(F)); bpy.data.objects.remove(co); gr.modifiers.clear(); sc.frame_set(1); print("cover sim z", P[:, 2].min(), P[:, 2].max())
    d = np.load(cache); P = d["P"].copy(); q = P[:, 2] < .80; P[q, 2] = .80 - (.80 - P[q, 2]) * (.665 + .03 * np.sin(P[q, 0] * 4 + 1)) / (.80 - P[:, 2].min()); me = bpy.data.meshes.new("YARD_grill_cover"); me.from_pydata(P.tolist(), [], d["F"].tolist()); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); o = bpy.data.objects.new("YARD_grill_cover", me); c.objects.link(o)
    s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = 1; s2 = o.modifiers.new("t", "SOLIDIFY"); s2.thickness = .003
    g = G("grill_cover"); p = g.obj(); nz_ = g.sep(g.geo("Normal"))[2]; co_ = g.mix((.050, .050, .052), (.105, .098, .088), g.step(g.noise(p, 3, 7, .65), .3, .7)); co_ = g.mix(co_, (.185, .175, .155), g.mul(g.step(nz_, .45, .98), g.step(g.noise(p, 7, 8, .7), .30, .70, .35, .9)))
    ring = g.math("ABSOLUTE", g.sub(g.noise(p, 4.3, 3), .52)); co_ = g.mix(co_, (.30, .28, .24), g.mul(g.mul(g.step(ring, .022, .006), g.step(nz_, .6, .95)), .5)); sp = g.mul(g.step(g.voro(p, 5.5), .085, .06), g.step(nz_, .5, .9)); co_ = g.mix(co_, (.55, .55, .50), g.mul(sp, g.step(g.noise(p, 5.5, 1), .56, .6)))
    co_ = g.mix(co_, (.12, .10, .07), g.mul(g.step(g.sep(p)[2], .45, .2), .55)); o.data.materials.append(g.done(co_, g.add(.52, g.mul(g.step(nz_, .4, .9), .3)), g.bump(g.noise(p, 320, 2), .0006, .6, g.bump(g.noise(p, 9, 5, .6), .012, .7)), Specular_IOR_Level=.35))
    for q in (gr, wo, o): place(q, x, y, PZ, 184.5)
    return o
def mat_(c, r):
    x0, y0, w, d = 0.015, .425, .60, .40; b = Buf(); M = rot(0, 0, 3.5); n = 26000; u, v = r.uniform(-w / 2 + .012, w / 2 - .012, n), r.uniform(-d / 2 + .012, d / 2 - .012, n)
    wear = np.exp(-((u + .04) / .17) ** 2 - ((v - .0) / .12) ** 2); hh = (.013 - .006 * wear) * r.uniform(.7, 1.15, n); keep = r.random(n) > .25 * wear; u, v, hh = u[keep], v[keep], hh[keep]; n = len(u); a = r.uniform(0, 6.28, n); lx, ly = r.normal(0, .0045, n) + .003 * wear[keep], r.normal(0, .0045, n) - .003 * wear[keep]; wd = r.uniform(.0007, .0014, n)
    V = np.empty((n, 3, 3)); V[:, 0] = np.c_[u - wd * np.cos(a), v - wd * np.sin(a), np.full(n, .006)]; V[:, 1] = np.c_[u + wd * np.cos(a), v + wd * np.sin(a), np.full(n, .006)]; V[:, 2] = np.c_[u + lx, v + ly, .007 + hh]; V = V.reshape(-1, 3) @ M.T + (x0, y0, PZ)
    me = bpy.data.meshes.new("YARD_mat_fibres"); me.from_pydata(V.tolist(), [], np.arange(3 * n).reshape(-1, 3).tolist()); me.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.repeat(np.c_[np.tile([0, 0, .33], n)[:n] * 0 + r.random(n), wear[keep], np.zeros(n), np.ones(n)], 3, 0).astype(np.float32).ravel()); me.attributes["tone"].data.foreach_set("color", np.c_[np.repeat(r.random(n), 3), np.repeat(wear[keep], 3), np.tile([0, 0, 1.0], n), np.ones(3 * n)].astype(np.float32).ravel())
    g = G("coir"); t = g.new("ShaderNodeSeparateColor", {0: g.attr("tone")}).outputs; cc = g.mix((.155, .090, .040), (.34, .225, .115), t[0]); cc = g.mix(cc, (.030, .020, .012), g.sub(.75, g.mul(t[2], .75))); cc = g.mix(cc, (.17, .14, .10), g.mul(t[1], .45)); cc = g.mix(cc, (.10, .085, .06), g.mul(g.step(g.noise(g.geo(), 11, 5), .45, .7), .5)); me.materials.append(g.done(cc, .9)); o = bpy.data.objects.new("YARD_mat_fibres", me); c.objects.link(o)
    box(b, (0, 0, .004), (w, d, .009), bev=.003, r=r); q = b.obj("mat_base", [simple("mat_base", (.05, .035, .022), .95, .001, nscale=220, dirt=(.16, .13, .09), dirt_k=.6)], c); q.matrix_world = Matrix.Translation((x0, y0, PZ)) @ Matrix(M.tolist()).to_4x4()
def hose(c, r):
    tz = lambda x, y: (PZ if (-4 < x < 4 and 0 <= y < 3.6) else gz(x, y)); H = .0095
    pts = [(1.25, .105, .372), (1.252, .118, .30), (1.262, .16, .10), (1.30, .235, -.06), (1.40, .33, PZ + H)]; cx, cy = 1.80, .50; 
    for i in range(62):   # five lazy loops, each a different egg shape
        a = math.radians(200 + i * 29.5); k = i // 12; rr = .225 + .035 * math.sin(k * 2.3 + 1) + .018 * math.sin(a * 2 + k); pts.append((cx + (.03 * math.sin(k * 1.9)) + rr * 1.12 * math.cos(a), cy + .02 * math.cos(k * 2.7) + rr * math.sin(a), PZ + H + (.0 if k == 0 else .0135 * k * (.72 + .28 * math.sin(a * 1.5 + k))) + .003 * math.sin(a * 3)))
    pts += [(1.50, .92, PZ + H + .012), (1.24, 1.22, PZ + H), (1.08, 1.62, PZ + H), (1.17, 2.02, PZ + H + .004), (1.13, 2.13, PZ + H + .020), (1.02, 2.20, PZ + H + .003), (.93, 2.62, PZ + H), (1.05, 3.10, PZ + H), (1.23, 3.52, PZ + H), (1.31, 3.64, PZ + H - .004)]
    for x, y, e in [(1.40, 3.82, .022), (1.62, 4.35, .024), (1.60, 5.0, .018), (1.33, 5.55, .022), (1.38, 6.1, .03), (1.52, 6.22, .045), (1.72, 6.25, .024), (2.02, 6.55, .020), (2.12, 7.0, .02), (2.27, 7.20, .055)]: pts.append((x, y, gz(x, y) + e))
    P = smooth_path(pts, 1500); P[:, 2] += .0; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; cur = np.linalg.norm(np.gradient(T, axis=0), axis=1); kink = np.zeros(len(P))
    for kx, ky in ((1.13, 2.13), (1.45, 6.17)): d = np.linalg.norm(P[:, :2] - (kx, ky), axis=1); kink = np.maximum(kink, np.exp(-(d / .018) ** 2))
    b = Buf(); tube(b, P, .0092 * (1 + .12 * kink), 12, sq=1 - .55 * kink, usize=1, vsize=1)
    g = G("hose"); uv = g.sep(g.uv()); s = uv[1]; th = g.mul(uv[0], 6.283 / .0578); br = g.math("SINE", g.add(g.mul(th, 6.0), g.mul(s, 420.0))); br2 = g.math("SINE", g.sub(g.mul(th, 6.0), g.mul(s, 420.0))); p = g.geo(); nz = g.sep(g.geo("Normal"))[2]
    cc = g.mix((.030, .115, .045), (.055, .155, .065), g.step(g.math("MAXIMUM", br, br2), .7, .95)); st = g.step(g.math("COSINE", th), .93, .97); cc = g.mix(cc, (.45, .40, .10), st); cc = g.mix(cc, (.21, .27, .19), g.mul(g.step(nz, .0, .9), g.step(g.noise(p, 2.1, 5), .3, .7, .25, .7))); cc = g.mix(cc, (.075, .055, .035), g.mul(g.step(g.noise(p, 9, 7, .68), .46, .7), .65)); b.obj("hose", [g.done(cc, .48, g.bump(g.noise(p, 300, 2), .0004))], c)
    m = Buf(); lathe(m, [(.0135, .034), (.0155, .030), (.0155, .004), (.012, .0), (.0112, -.016)], (1.25, .105, .366), n=18, wobble=lambda t, z, q: .0009 * np.sign(np.sin(t * 9)) * (z > .003)); m.obj("hose_coupling", [simple("brass_hose", (.36, .25, .10), .40, metal=.9, nscale=80, dirt=(.06, .07, .04), dirt_k=.6)], c); return P
def lights(c, r):
    y, z = .485, 2.715; xs = [-3.8]
    while xs[-1] < 3.75: xs.append(min(3.8, xs[-1] + r.uniform(.82, 1.12)))
    xs = np.array(xs); w = Buf(); hk = Buf(); bl = Buf(); P = []; S_ = []
    for i in range(len(xs) - 1):
        a, e = xs[i], xs[i + 1]; sag = r.uniform(.07, .12); t = np.linspace(0, 1, 14)[: -1 if i < len(xs) - 2 else None]
        if i == 5: sag = .26
        P += [(a + (e - a) * q, y + .012 * math.sin(q * 3.1) * r.uniform(-1, 1), z - .028 - 4 * sag * q * (1 - q)) for q in t]
        tube(hk, [(a + .006 * math.cos(k), y, z - .012 + .012 * math.sin(k) - (.0 if j else -.012)) for j, k in enumerate(np.linspace(1.6, 6.6, 9))], .0014, 6)
    P = np.array(P); P = np.r_[P, [[3.86, .47, 2.70], [3.93, .40, 2.712]]]; tube(w, P, .0026, 6); D = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = 0
    for q in np.arange(.20, D[-1] - .3, .345):
        o = np.array([np.interp(q, D, P[:, k]) for k in range(3)]); n += 1; M = rot(r.normal(0, 7), r.normal(0, 7), 0); lathe(w, [(.004, .004), (.0135, -.002), (.0145, -.010), (.0135, -.040), (.012, -.043)], o, M, 12, caps=True)
        if n in (7, 16): continue
        lathe(bl, [(.0110, -.040), (.0125, -.050), (.0195, -.066), (.0225, -.082), (.0195, -.100), (.0100, -.112), (.0008, -.1145)], o, M, 14); lathe(hk, [(.002, -.045), (.0022, -.070), (.004, -.080), (.0015, -.092)], o, M, 6)
    w.obj("string_cable", [simple("cable_black", (.022, .022, .022), .6, dirt=(.12, .11, .09), dirt_k=.5)], c); bl.obj("string_bulbs", [glassy()], c); hk.obj("string_hooks", [simple("hook_zinc", (.35, .34, .32), .4, metal=.8)], c)

def build(col):
    r = R(77); c = bpy.data.collections.new("YARD_patio"); col.children.link(c); X, Y = L.PATIO_SET["x"], L.PATIO_SET["y"]
    # --- folding set, silvered by the weather
    names = ["table", "chair_01", "chair_02"]; ob = {}
    for n in names:
        o = ph_model("outdoor_table_chair_set_01", "2k", c, ["set_01_" + n]); v = np.array([q.co for q in o.data.vertices]); m = (v.min(0) + v.max(0)) / 2; o.data.transform(Matrix.Translation((-m[0], -m[1], -v[:, 2].min()))); ob[n] = weather(o, "set_" + n, sat=.42, val=.95, fade=(.42, .39, .34), fade_k=.62, dirt=(.075, .070, .045), dirt_k=.55, low=.08, low_k=.8, rough_add=.22, scale=9)
    tb = place(ob["table"], X, Y, PZ, 9, (.5, .3), name="table"); c1 = place(ob["chair_01"], X + .52, Y - .60, PZ, 38, name="chair_fold_a"); c2 = place(ob["chair_02"], X - .30, Y + .86, PZ, -152, name="chair_fold_b"); bpy.context.view_layer.update()
    mo = weather(ph_model("plastic_monobloc_chair_01", "2k", c), "mono", sat=.8, val=.60, fade=(.43, .42, .37), fade_k=.55, dirt=(.085, .095, .050), dirt_k=.92, low=.22, low_k=1.0, rough_add=.25, scale=9); grub(mo); place(mo, X - .98, Y - .28, PZ, 71, name="chair_plastic_a"); m2 = place(dup(mo, "chair_plastic_b", c), 4.55, 5.0, gz(4.55, 5.0), 28 + 180, (1.2, -1.8), 1, .015, "chair_plastic_b")
    for n, o in (("table", tb), ("chair_fold_a", c1), ("chair_fold_b", c2), ("chair_plastic_a", mo), ("chair_plastic_lawn", m2)): feet(n, o)
    # cushion slipped forward on a folding chair
    bt = bvh(c2); cw = c2.matrix_world.translation; q = [(top(bt, cw.x + dx, cw.y + dy, PZ + .62), dx, dy) for dx in np.linspace(-.12, .12, 5) for dy in np.linspace(-.12, .12, 5)]; q = [z for z in q if z[0] and z[0] > PZ + .3]; sz = float(np.median([z[0] for z in q])); print("seat z", sz - PZ)
    cb = Buf(); nn = 40; th = np.linspace(0, 2 * np.pi, nn, endpoint=False); sup = lambda a, e: np.sign(a) * np.abs(a) ** e; rows = []
    for k, (rr, zz) in enumerate([(.02, .012), (.35, .010), (.75, .004), (.95, .008), (1.0, .020), (.97, .033), (.80, .046), (.45, .043), (.10, .034), (.02, .031)]): xx, yy = .19 * rr * sup(np.cos(th), .42), .185 * rr * sup(np.sin(th), .42); rows.append(np.c_[xx, yy, zz + (.004 * np.sin(xx * 34 + 1) * np.cos(yy * 29) + .010 * (np.abs(xx) > .10) * (yy < -.1)) * (rr > .3)])
    cb.loft(np.stack(rows)); cu = cb.obj("cushion", [cloth_mat("cushion_faded", (.33, .10, .065), fade=(.52, .36, .28), k=.6, stain=.55, uvs=2.2)], c); place(cu, cw.x + .012, cw.y - .012, sz - .003, -146, (1.5, -1.5))
    # table things
    tt = bvh(tb); tz = lambda x, y: top(tt, x, y) or (PZ + .726); Q = [(X + dx, Y + dy) for dx, dy in ((-.19, .13), (.13, .19), (.17, -.12), (-.11, -.17))]; tzz = max(tz(*q) for q in Q); print("table top z", tzz)
    mg = Buf(); x, y = Q[0]; pr = [(.002, .004), (.031, .003), (.036, .0), (.039, .004), (.0405, .05), (.041, .092), (.0398, .0945), (.0375, .092), (.037, .05), (.036, .022), (.002, .020)]; lathe(mg, pr, n=32); a = np.linspace(-1.25, 1.25, 12); tube(mg, [(.038 + .026 * math.cos(q), 0, .049 + .029 * math.sin(q)) for q in a], np.linspace(.0052, .0052, 12), 8, sq=np.full(12, 1.25)); g = G("mug"); p = g.obj(); z = g.sep(p)[2]; cc = g.mix((.50, .48, .42), (.07, .12, .17), g.step(z, .031, .033)); cc = g.mix(cc, (.10, .055, .025), g.mul(g.step(g.noise(g.scl(p, (60, 60, 9)), 1.0, 4), .58, .7), .7)); m_ = mg.obj("mug", [g.done(cc, .28)], c); place(m_, x, y, tzz, 215)
    te = Buf(); lathe(te, [(.0005, .0), (.0362, .0)], (x, y, tzz + .034), n=24); te.obj("tea", [simple("tea", (.045, .018, .007), .12, dirt_k=0)], c)
    gl = Buf(); x, y = Q[1]; lathe(gl, [(.001, .0), (.029, .0), (.031, .003), (.036, .118), (.0355, .1195), (.0345, .118), (.0296, .012), (.001, .010)], n=28); place(gl.obj("glass", [glassy()], c), x, y, tzz, 0)
    am = Buf(); lathe(am, [(.001, .0105), (.0293, .0108), (.0298, .024), (.0005, .024)], (x, y, tzz), n=24); am.obj("glass_dregs", [simple("dregs", (.20, .10, .02), .1, dirt_k=0)], c)
    sa = Buf(); x, y = Q[2]; lathe(sa, [(.001, .006), (.050, .005), (.056, .0), (.067, .024), (.070, .027), (.0675, .029), (.0635, .026), (.054, .010), (.001, .010)], n=30, wobble=lambda t, z, q: .0006 * np.sin(3 * t)); place(sa.obj("ashtray_saucer", [simple("terracotta_old", (.36, .155, .085), .85, .0006, nscale=60, dirt=(.06, .055, .05), dirt_k=.8, dscale=18)], c), x, y, tzz)
    bu = Buf(); 
    for i in range(6): a = r.uniform(0, 6.28); o = np.array((x + r.normal(0, .020), y + r.normal(0, .020), tzz + .0145 + .003 * i % .009)); v = np.array((math.cos(a), math.sin(a), r.uniform(-.05, .25))); l = r.uniform(.022, .036); tube(bu, [o, o + v * l * .62], .0037, 8, mat=0); tube(bu, [o + v * l * .62, o + v * l], [.0037, .0033], 8, mat=1)
    bu.obj("butts", [simple("filter", (.50, .24, .08), .9), simple("paper_ash", (.42, .40, .37), .95, dirt=(.03, .03, .03), dirt_k=.8, dscale=60)], c)
    gv = weather(ph_model("garden_gloves_01", "1k", c), "gloves", sat=.6, val=.9, fade_k=.35, dirt_k=.7, scale=14); gb = min(v.co.z for v in gv.data.vertices); place(gv, Q[3][0] - .02, Q[3][1] - .01, tzz - gb - .004, 143, (0, 0), .92, name="gloves")
    leaves("patio_leaves", [(X + r.uniform(-.3, .3), Y + r.uniform(-.3, .3), tzz + .002, 0, 0, 1) for _ in range(5)] + [(cw.x + .1, cw.y - .1, sz + .046, 0, 0, 1)] + [(r.uniform(-3.8, 3.9), 3.55 - abs(r.normal(0, .5)), PZ + .002, 0, 0, 1) for _ in range(26)] + [(3.55 + r.normal(0, .5), .22 + abs(r.normal(0, .12)), PZ + .002, 0, 0, 1) for _ in range(26)] + [(.6 + r.uniform(0, 1.5), .06 + abs(r.normal(0, .07)), PZ + .002, 0, 0, 1) for _ in range(9)], c, r)
    # parasol, strapped shut, a bit off plumb
    px, py = X + .98, Y + .72; ps = Buf(); M = rot(1.6, 2.2, 0); base = np.array((px, py, PZ)); lathe(ps, [(.01, .0), (.235, .0), (.245, .012), (.240, .045), (.215, .060), (.045, .075), (.034, .085), (.032, .30), (.027, .305)], base, n=36, caps=True, mat=0); tube(ps, [base + M @ np.array((0, 0, z)) for z in (.05, 2.46)], .019, 14, mat=1); lathe(ps, [(.024, 2.45), (.030, 2.47), (.022, 2.50), (.004, 2.515)], base, M, 14, 1, True); box(ps, base + np.array((.036, 0, .25)), (.05, .012, .03), bev=.004, mat=0); ps.obj("parasol_frame", [simple("parasol_base", (.055, .06, .058), .75, .001, dirt=(.17, .16, .11), dirt_k=.7), simple("parasol_pole", (.20, .125, .07), .55, nscale=30, dirt=(.09, .08, .05))], c, base)
    zz = np.linspace(0, 1, 60); th = np.linspace(0, 2 * np.pi, 145)[:-1]; prof = np.interp(zz, [0, .03, .15, .45, .62, .66, .70, .85, 1], [.020, .035, .058, .086, .080, .056, .078, .118, .140]); rows = []
    for k, (t, rr) in enumerate(zip(zz, prof)):
        dp = np.interp(t, [0, .1, .5, .62, .66, .70, 1], [.1, .3, .50, .40, .28, .42, .58]); f = 1 - dp * (.5 + .5 * np.cos(8 * th + .9 * np.sin(t * 5) + 1.4 * t)) ** 1.6 + .07 * np.sin(3 * th + t * 7) + .05 * np.sin(19 * th + t * 14) * dp; tw = th + .35 * t + .10 * np.sin(8 * th) * dp; z = 2.44 - 1.16 * t - (.045 * np.cos(8 * th + 1.4) * (t > .97)) - .02 * np.sin(5 * th) * t; rows.append(np.stack([rr * f * np.cos(tw), rr * f * np.sin(tw), z], 1))
    pc = Buf(); pc.loft(np.stack(rows) @ M.T + base, caps=False); pc.obj("parasol_canvas", [cloth_mat("parasol_canvas", (.115, .165, .115), fade=(.36, .37, .28), k=.35, stain=.5, tr=.18, uvs=3)], c, base, recalc=False); sb = Buf(); k = 39; rr = np.array(rows[k]); q = rr[:, :2] * 1.0; h = np.stack([np.c_[q * s_, np.full(len(q), z)] for s_, z in ((1.05, rr[:, 2].mean() + .017), (1.10, rr[:, 2].mean()), (1.05, rr[:, 2].mean() - .017))]); sb.loft(h @ M.T + base, caps=False); sb.obj("parasol_strap", [cloth_mat("strap", (.20, .22, .17), k=.3)], c, base, recalc=False)
    # grill + gas bottle
    gx, gy = L.GRILL["x"], L.GRILL["y"]; cover(c, gx, gy, r); lp = weather(ph_model("small_lpg_tank", "1k", c), "lpg", sat=.10, val=1.55, fade=(.5, .5, .48), fade_k=.45, dirt=(.16, .075, .03), dirt_k=.6, low=.12, low_k=.9, rough_add=.15, scale=8); place(lp, gx - .72, gy - .22, PZ, 140, (0, 0), .76, name="gas_bottle"); gh = Buf(); tube(gh, smooth_path([(gx - .72, gy - .22, PZ + .42), (gx - .66, gy - .29, PZ + .46), (gx - .60, gy - .20, PZ + .33), (gx - .53, gy - .10, PZ + .25), (gx - .40, gy - .05, PZ + .32)], 40), .0062, 8); gh.obj("gas_hose", [bpy.data.materials["YARD_wheel_black"]], c); FEET.append(("grill_wheels_legs", [[gx - .27, gy - .2], [gx + .27, gy - .2], [gx - .27, gy + .2], [gx + .27, gy + .2]])); FEET.append(("gas_bottle r.14", [[gx - .72, gy - .22]])); FEET.append(("parasol_base r.245", [[round(px, 2), round(py, 2)]]))
    # door mat, boots, crate of pots, watering can
    mat_(c, r); bo = ph_model("rubber_boots", "1k", c, ["dirty_l_LOD0", "dirt_r_LOD0"], join=False)
    for i, o in enumerate(bo): weather(o, f"boot{i}", sat=.7, val=1.1, fade_k=.35, dirt=(.13, .095, .06), dirt_k=.7, low=.12, low_k=1.0, rough_add=.2, scale=10)
    return_boots(bo, r); cr = weather(ph_model("plastic_crate_02", "1k", c), "crate", sat=.6, val=.95, fade=(.62, .52, .32), fade_k=.55, dirt_k=.65, scale=9); place(cr, 2.35, .27, PZ, 3.5, name="crate")
    # watering can removed 20:55: read as melted in f1265
    FEET.append(("crate .5x.4", [[2.35, .27]]))
    P = hose(c, r); lights(c, r); import json; json.dump({n: p for n, p in FEET}, open(os.path.join(ROOT, "work", "YARD", "patio_contacts.json"), "w"), indent=0); np.save(os.path.join(ROOT, "work", "YARD", "hose_path.npy"), P)
def grub(ob):
    """years outdoors: grey film everywhere, green in slots and where arms meet legs, scuffed feet"""
    m = ob.material_slots[0].material; g = G.__new__(G); g.m = m; g.t = m.node_tree; g.n = g.t.nodes; g.l = g.t.links; g.p = next(n for n in g.n if n.type == "BSDF_PRINCIPLED"); s = g.p.inputs["Base Color"]; c = s.links[0].from_socket; p = g.obj(); w = g.geo(); z = g.sep(p)[2]
    crev = g.step(g.geo("Pointiness"), .495, .455); c = g.mix(c, (.060, .075, .030), g.mul(crev, g.step(g.noise(w, 9, 5), .32, .55)))
    run = g.step(g.noise(g.scl(w, (38, 38, 2.2)), 1.0, 5, .6), .46, .70); c = g.mix(c, (.12, .115, .085), g.mul(run, .55)); film = g.step(g.noise(w, 3.1, 7, .66), .30, .68); c = g.mix(c, (.20, .195, .165), g.mul(film, .38))
    c = g.mix(c, (.07, .055, .035), g.mul(g.step(z, .13, .0), g.step(g.noise(w, 34, 6, .7), .30, .52))); g.set(s, c)
def return_boots(bo, r):
    for o in bo: v = np.array([q.co for q in o.data.vertices]); m = (v.min(0) + v.max(0)) / 2; o.data.transform(Matrix.Translation((-m[0], -m[1], -v[:, 2].min())))
    place(bo[0], .80, .20, PZ, 164, name="boot_l"); o = bo[1]; o.matrix_world = Matrix.Translation((1.02, .27, PZ + .055)) @ Euler((0, math.radians(90), math.radians(63))).to_matrix().to_4x4(); o.name = "YARD_boot_r"; bpy.context.view_layer.update(); z = min((o.matrix_world @ v.co).z for v in o.data.vertices); o.matrix_world = Matrix.Translation((0, 0, PZ - z)) @ o.matrix_world
