"""frozen lightning, sky, key lights"""
import bpy, numpy as np, math
import fr_motion as M, fr_nodes as N
from fr_motion import FR, IX
BOLT_BASE = np.array([4., 101., 0.]); BOLT_TOP = np.array([-16., 168., 460.])       # it strikes the avenue itself
def bolt_paths(seed=17):
    r = np.random.default_rng(seed); paths = []
    def walk(a, b, rough, rad, depth, near=False):
        n = 10 if depth == 0 else 7 if near else 6; P = np.array([a, b], float); amp = np.linalg.norm(b-a)*rough
        for _ in range(n):
            mid = (P[1:]+P[:-1])/2+r.normal(size=(len(P)-1, 3))*amp*.5; Q = np.empty((len(P)*2-1, 3)); Q[0::2] = P; Q[1::2] = mid; P = Q; amp *= .52
        t = np.linspace(0, 1, len(P)); paths.append((P, rad*(1-.45*t if depth == 0 else (1-t)**.8+.10)*np.exp(r.normal(0, .10, len(P)))))
        if depth < 2:
            for _ in range(9 if depth == 0 else 3):
                i = r.integers(int(len(P)*.08), int(len(P)*.9)); L = np.linalg.norm(b-a)*r.uniform(.08, .30); d = (b-a)/np.linalg.norm(b-a)+r.normal(size=3)*.6; walk(P[i], P[i]+d/np.linalg.norm(d)*L, rough*1.15, rad*r.uniform(.25, .5), depth+1)
    walk(BOLT_TOP, BOLT_BASE, .085, .075, 0)
    # low branches that reach across the street, and creepers on the wet road round the strike
    base = paths[0][0]; low = [i for i in range(len(base)) if 5 < base[i][2] < 60]
    for i in r.choice(low, 9): d = np.array([r.choice([-1, 1])*r.uniform(.6, 1.), r.uniform(-.9, .3), r.uniform(-.5, .35)]); walk(base[i], base[i]+d/np.linalg.norm(d)*r.uniform(12, 24), .17, r.uniform(.024, .042), 1, True)
    for _ in range(16):
        a = r.uniform(0, 6.283); e = BOLT_BASE+np.array([math.cos(a), math.sin(a), 0])*r.uniform(3, 11); n0 = len(paths); walk(BOLT_BASE+np.array([0, 0, .1]), e, .26, .016, 1, True)
        for i in range(n0, len(paths)): paths[i] = (np.c_[paths[i][0][:, :2], np.abs(paths[i][0][:, 2])*.10+.02], paths[i][1])
    for _ in range(5): q = base[np.argmin(np.abs(base[:, 2]-r.uniform(5, 13)))]; walk(q, BOLT_BASE+np.array([r.normal()*1.6, r.normal()*1.6, 0]), .17, .03, 2, True)      # strands that split off just above the road
    return paths
def flash():
    """0 before the strike, 1 on the stop frame, settles to a steady frozen glow, leaves when time runs back"""
    f = FR.astype(float); again = sum(np.where(f < q, 0, k*np.exp(-np.clip(f-q, 0, None)/d)) for q, k, d in ((M.HIT, 1.35, 3.2), (M.HIT+5, .75, 2.4), (M.HIT+11, .55, 3.)))      # the second strike and its two re-strikes
    return (np.where(f < M.STOP, 0, .42+.58*np.exp(-(f-M.STOP)/5.))+again)*(1-M.ss(f, 1168, 1180))
def build(s, E, coll, obj, GREY, log):
    c = coll("FR_light"); m, t, o = N.material("FR_bolt"); val = t.n("ShaderNodeValue"); val.name = "FR_flash"; lw = t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; nz = t.n("ShaderNodeTexNoise", {"Vector": t.n("ShaderNodeNewGeometry").outputs["Position"], "Scale": .16, "Detail": 3.}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeEmission", {0: t.mix(t.rng(lw, .05, .75), (.86, .90, 1, 1), (.20, .26, 1, 1), "RGBA"), 1: t.m("MULTIPLY", t.m("MULTIPLY", val.outputs[0], t.rng(nz, .36, .66, .30, 1.7)), t.rng(lw, 0., .9, 60., 9.))}, 0))
    N.key_path(m.node_tree, 'nodes["FR_flash"].outputs[0].default_value', FR, flash())
    m["rw_real_light"] = True; m.cycles.emission_sampling = "FRONT"
    # time stops while the bolt still hangs above the street. At HIT it lets go: the lower part shoots down, then creepers run over the road
    parts = {"hang": [], "drop": [], "trunk": [], "creep": []}; CUT = 34.
    for P, rad in bolt_paths():
        rad = rad*np.ones(len(P))
        if P[0, 2] > CUT and P[:, 2].min() < CUT and len(P) > 900: i = int(np.argmax(P[:, 2] < CUT)); parts["hang"].append((P[:i+1], rad[:i+1])); parts["trunk"].append((P[i:], rad[i:]))
        else: parts["creep" if P[:, 2].max() < 3. else "drop" if P[0, 2] < CUT+1 else "hang"].append((P, rad))
    f = FR.astype(float); grow = {"hang": None, "drop": np.clip((f-(M.HIT-3))/3., 0, 1)**.8, "creep": np.clip((f-M.HIT)/5., 0, 1)**.6}; grow["trunk"] = grow["drop"]; vis = {"hang": flash() > 0, "drop": (f > M.HIT-3) & (flash() > 0), "creep": (f > M.HIT) & (flash() > 0)}; vis["trunk"] = vis["drop"]; swell = M.ss(f, 1112, 1150)      # while the halves close, the charge gathers in the trunk and the small branches starve
    def curve(name, mat, part, mul, add, res):
        q = bpy.data.curves.new(name, "CURVE"); q.dimensions = "3D"; q.bevel_depth = 1; q.bevel_resolution = res; q.materials.append(mat)
        for P, rad in parts[part]:
            if mul > 1 and len(P) > 40: P, rad = np.r_[P[:-1:3], P[-1:]], np.r_[rad[:-1:3], rad[-1:]]
            sp = q.splines.new("POLY"); sp.points.add(len(P)-1); sp.points.foreach_set("co", np.c_[P, np.ones(len(P))].ravel()); sp.points.foreach_set("radius", rad*mul+add)
        o_ = obj(name, q, c); N.key_path(o_, "hide_render", FR, (~vis[part]).astype(float))
        if part in ("trunk", "drop"): N.key_path(q, "bevel_depth", FR, 1+(1.7 if part == "trunk" else -.5)*swell)
        if grow[part] is not None: N.key_path(q, "bevel_factor_end", FR, np.maximum(grow[part], .001))
        return o_
    for part in parts: curve("FR_bolt_"+part, m, part, 1., 0., 2)
    # ionised air round the channel: a soft violet sheath, geometry instead of bloom
    mh, th, oh = N.material("FR_bolthalo"); vh = th.n("ShaderNodeValue"); vh.name = "FR_flash"; N.key_path(mh.node_tree, 'nodes["FR_flash"].outputs[0].default_value', FR, flash()); lh = th.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]
    th.set(oh, 0, th.n("ShaderNodeAddShader", {0: th.n("ShaderNodeBsdfTransparent").outputs[0], 1: th.n("ShaderNodeEmission", {0: (.24, .26, 1, 1), 1: th.m("MULTIPLY", vh.outputs[0], th.m("MULTIPLY", 1.15, th.m("POWER", th.m("SUBTRACT", 1., lh), 3.2)))}).outputs[0]}).outputs[0])
    for part in parts: bh = curve("FR_halo_"+part, mh, part, 8., .03, 5); bh.visible_shadow = bh.visible_diffuse = False
    ld = bpy.data.lights.new("FR_flashsun", "SUN"); ld.angle = .05; ld.color = (.50, .48, 1); so = obj("FR_flashsun", ld, c); so.visible_glossy = so.visible_transmission = False
    from mathutils import Vector
    so.rotation_euler = Vector((.10, .86, .42)).to_track_quat("Z", "Y").to_euler(); N.key_path(ld, "energy", FR, flash()*1.15)
    w = bpy.data.worlds.new("FR_world"); s.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); t = N.NT(w.node_tree); out = w.node_tree.nodes.new("ShaderNodeOutputWorld")
    dirv = t.v("NORMALIZE", t.n("ShaderNodeTexCoord").outputs["Generated"]); d = t.sep(dirv)[2]
    # storm clouds: domain-warped, lit from below by the city and from inside by the bolt
    pl = t.v("SCALE", dirv, scale=t.m("DIVIDE", 1., t.m("ADD", t.m("MAXIMUM", d, .0), .16))); w1 = t.n("ShaderNodeTexNoise", {"Vector": pl, "Scale": .8, "Detail": 3.}).outputs["Color"]; nz = t.n("ShaderNodeTexNoise", {"Vector": t.v("ADD", pl, t.v("SCALE", w1, scale=1.1)), "Scale": 1.15, "Detail": 9., "Roughness": .58}).outputs[0]
    cl = t.rng(nz, .34, .68, 0., 1., True); val = t.n("ShaderNodeValue"); val.name = "FR_flash"; N.key_path(w.node_tree, 'nodes["FR_flash"].outputs[0].default_value', FR, flash())
    hz = t.rng(d, -.02, .55); base = t.mix(1., t.ramp(hz, [(0, (.20, .075, .115)), (.22, (.085, .042, .095)), (.6, (.026, .022, .055)), (1, (.012, .012, .03))]), t.xyz(*(3*[t.rng(cl, 0, 1, .35, 1.25)])), "RGBA", "MULTIPLY")
    bd = np.array([-.10, .82, .50]); bd /= np.linalg.norm(bd); near = t.m("POWER", t.m("MAXIMUM", t.v("DOT_PRODUCT", dirv, tuple(bd)), 0.), 7.); lum = t.m("MULTIPLY", t.m("ADD", .10, t.m("MULTIPLY", near, 1.35)), t.m("ADD", .10, t.m("MULTIPLY", t.m("POWER", cl, 1.6), 1.1)))
    fl = t.mix(1., (.20, .15, .70, 1), t.xyz(lum, lum, lum), "RGBA", "MULTIPLY")
    t.link(t.n("ShaderNodeBackground", {0: t.mix(val.outputs[0], base, t.mix(1., base, fl, "RGBA", "ADD"), "RGBA"), 1: 1.}, 0), out.inputs[0])
    for z, en in ((1.6, 1500), (9, 9000), (32, 16000), (75, 26000)): ld2 = bpy.data.lights.new("FR_boltl", "POINT"); ld2.color = (.62, .72, 1); ld2.shadow_soft_size = .6; lb = obj("FR_boltl", ld2, c, None, (4, 101, z)); lb.visible_camera = lb.visible_glossy = lb.visible_transmission = False; N.key_path(ld2, "energy", FR, en*flash()*2*(1 if z > 30 else (FR >= M.HIT)))
    if GREY:   # a few area lamps so the street reads
        for k in range(0, M.NS):
            for sd in (-1, 1):
                l = bpy.data.lights.new("FR_gl", "AREA"); l.energy = 2600; l.size = 6; l.color = [(1, .1, .4), (1, .45, .1)][(k+(sd > 0)) % 2] if M.SLABS[k] > 300 else [(.1, .7, 1), (.8, .1, 1)][(k+(sd > 0)) % 2]; obj("FR_gl", l, c, E[k], (sd*17, 13, 7), (0, sd*.5, 0))
    if not GREY:
        bite(obj, c); f = FR.astype(float)
        for i, (y, z) in enumerate(((101, 9), (76, 13), (126, 13), (52, 17), (150, 16), (28, 20), (4, 20))):       # the lit drops light the street as the ring runs through
            q = f-M.HIT-abs(y-101)/M.HIT_V; e = np.where(q < 0, 0, .30+.70*np.exp(-np.clip(q, 0, None)/9.))*(1-M.ss(f, 1096, 1140)); ld = bpy.data.lights.new("FR_shockl", "POINT"); ld.color = [(.30, .06, 1), (.02, .62, 1)][i % 2]; ld.shadow_soft_size = 4.; lo = obj("FR_shockl", ld, c, None, (0, y, z)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False; N.key_path(ld, "energy", FR, 52000*e)
    log("light")

def bite(obj, c):
    """the towers lock at 1154: arcs jump between the teeth, flicker, die into the ball"""
    from fr_neon import sweep; from fr_build import Mesh
    f = FR.astype(float); on = (.5*M.ss(f, M.T_LOCK-12, M.T_LOCK-3)+.5*M.ss(f, M.T_LOCK-4, M.T_LOCK+3))*(1-M.ss(f, 1166, 1186)); NV = 5; m, t, o = N.material("FR_bite"); v = t.n("ShaderNodeValue"); v.name = "FR_v"; fl = .80+.08*np.sin(f*.42)+1.0*M.ss(f, M.T_LOCK-5, M.T_LOCK+2)*np.exp(-np.clip(f-M.T_LOCK-2, 0, None)/9.)          # eased: no strobe
    N.key_path(m.node_tree, 'nodes["FR_v"].outputs[0].default_value', FR, on*fl); t.set(o, 0, t.n("ShaderNodeEmission", {0: (.55, .66, 1, 1), 1: t.m("MULTIPLY", v.outputs[0], 26.)}, 0)); pairs = [(sd, y) for y in (52, 65, 91, 117, 143, 169) for sd in (-1, 1)]
    for k in range(NV):
        r = np.random.default_rng(900+k); g = Mesh()
        for sd, y in pairs:
            if r.random() < .25: continue
            a = np.array([sd*(24+r.uniform(0, 6)), y+r.uniform(-7, 7), r.uniform(60, 84)]); b = np.array([sd*(22+r.uniform(0, 5)), y+26*r.choice([-1, 1])+r.uniform(-6, 6), r.uniform(56, 88)]); P = np.array([a, b]); amp = np.linalg.norm(b-a)*.24
            for _ in range(6): mid = (P[1:]+P[:-1])/2+r.normal(size=(len(P)-1, 3))*amp*.5; Q = np.empty((len(P)*2-1, 3)); Q[0::2] = P; Q[1::2] = mid; P = Q; amp *= .54
            g.raw(sweep(P, .13, False, 6), 0)
            for _ in range(3):
                i = r.integers(8, 56); P2 = np.array([P[i], P[i]+r.normal(size=3)*7]); amp = 2.
                for _ in range(4): mid = (P2[1:]+P2[:-1])/2+r.normal(size=(len(P2)-1, 3))*amp*.5; Q = np.empty((len(P2)*2-1, 3)); Q[0::2] = P2; Q[1::2] = mid; P2 = Q; amp *= .55
                g.raw(sweep(P2, .06, False, 5), 0)
        ob = obj("FR_bite%d" % k, g.mesh("FR_bite%d" % k, [m]), c); N.key_path(ob, "hide_render", FR, (((FR//4) % NV != k) | (on < .02)).astype(float))
    # the bolt dies into the newborn ball: forks jump from the tower teeth to its skin, thinner every beat
    m2, t2, o2 = N.material("FR_feed"); v2 = t2.n("ShaderNodeValue"); v2.name = "FR_v"; e2 = M.ss(f, 1168, 1177)*(1-M.ss(f, 1190, 1204))*(1+.12*np.sin(f*.40)); N.key_path(m2.node_tree, 'nodes["FR_v"].outputs[0].default_value', FR, e2); t2.set(o2, 0, t2.n("ShaderNodeEmission", {0: (.30, .42, 1, 1), 1: t2.m("MULTIPLY", v2.outputs[0], 22.)}, 0))
    for k in range(4):
        r = np.random.default_rng(950+k); g = Mesh()
        for sd, y, z in ((-1, 150, 98), (1, 158, 52), (-1, 186, 60), (1, 192, 96)):
            if r.random() < .3: continue
            a = np.array([sd*21., y+r.uniform(-8, 8), z+r.uniform(-8, 8)]); b = M.BALL_C+(a-M.BALL_C)*.25; P = np.array([a, b]); amp = np.linalg.norm(b-a)*.30
            for _ in range(7): mid = (P[1:]+P[:-1])/2+r.normal(size=(len(P)-1, 3))*amp*.5; Q = np.empty((len(P)*2-1, 3)); Q[0::2] = P; Q[1::2] = mid; P = Q; amp *= .54
            g.raw(sweep(P, .10, False, 6), 0)
        ob = obj("FR_feed%d" % k, g.mesh("FR_feed%d" % k, [m2]), c); N.key_path(ob, "hide_render", FR, (((FR//4) % 4 != k) | (e2 < .02)).astype(float))
    for sd, y in ((-1, 62), (1, 78), (-1, 118), (1, 130)): ld = bpy.data.lights.new("FR_bitel", "POINT"); ld.color = (.62, .74, 1); ld.shadow_soft_size = 1.; lo = obj("FR_bitel", ld, c, None, (sd*17, y, 72)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False; N.key_path(ld, "energy", FR, 60000*on*fl)
