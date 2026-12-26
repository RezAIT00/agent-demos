"""waterfalls that pour sideways: from the hanging city (x=CITY_X) across the gap into the standing sea (x=0).
Like a real tall fall they are not sheets but 'comets': a dense head of white water that sheds a tail of drops. Every drop is computed from the film time, nothing is simulated.
Also: single big glass drops raining out of the city everywhere (SW_rain)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C
G_ = 26.; V0 = 7.
def tof(d): return (-V0+math.sqrt(V0*V0+2*G_*d))/G_
def shrink(n, p, sz, a, b):
    """drops get small close to the lens, so nothing big pops in front of it"""
    c = n("GeometryNodeObjectInfo", bpy.data.objects["SW_cam"], out=None); d = n("ShaderNodeVectorMath", p, c.outputs["Location"], operation="DISTANCE", out=None).outputs["Value"]; return n.m("MULTIPLY", sz, n("ShaderNodeMapRange", d, a, b, 0., 1.))
def build(c, M, obj_):
    r = np.random.default_rng(17); mist = M.spray(); cam_ = C.camera()[0]
    def flow(name, mode="", strand=False):
        t, n, gi = gn(name); ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); T_ = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[2]
        life = nattr(n, "life", False); a = n.m("MULTIPLY", n("ShaderNodeMath", n.m("ADD", n.m("DIVIDE", T_, life), nattr(n, "ph", False)), operation="FRACT"), life); a = n.m("MAXIMUM", n.m("SUBTRACT", a, n.m("MULTIPLY", nattr(n, "lag", False), n.m("MINIMUM", n.m("MULTIPLY", a, .55), 1.4))), 0.)
        X = n.m("ADD", n.m("MULTIPLY", a, V0), n.m("MULTIPLY", n.m("MULTIPLY", a, a), G_/2)); s = n.m("DIVIDE", a, life); s2 = n.m("POWER", s, 2.2)
        p = n.v("ADD", nattr(n, "p0"), n.sc(nattr(n, "wide"), n.m("ADD", .62, n.m("MULTIPLY", s, 1.25)))); p = n.v("ADD", p, n.sc(nattr(n, "off"), n.m("ADD", .22, n.m("MULTIPLY", s, 1.35)))); p = n.v("ADD", p, n.sc(nattr(n, "drift"), s2))
        wb = n("ShaderNodeTexNoise", out=None, noise_dimensions="3D", Scale=1., Detail=2.); n.put(wb.inputs["Vector"], n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("SUBTRACT", a, T_), 1.7), n.m("MULTIPLY", nattr(n, "life", False), 91.), n.m("MULTIPLY", s, 1.5))); p = n.v("ADD", p, n.v("MULTIPLY", n.v("SUBTRACT", wb.outputs[1], (.5, .5, .5)), n("ShaderNodeCombineXYZ", 0., n.m("MULTIPLY", s, 26.), n.m("MULTIPLY", s, 16.))))
        p = n.v("ADD", p, n("ShaderNodeCombineXYZ", X, 0., 0.)); px = n("ShaderNodeSeparateXYZ", p, out=None).outputs[0]; g = n("GeometryNodeDeleteGeometry", n("GeometryNodeSetPosition", gi, None, p), n("FunctionNodeCompare", px, 1.5, data_type="FLOAT", operation="GREATER_THAN"), domain="POINT"); ps = n("GeometryNodeInputPosition")
        if mode:      # one object holds the white mass, a second one only the drops round the lens, as clear water (a point cloud can have one material only)
            cm = n("GeometryNodeObjectInfo", bpy.data.objects["SW_cam"], out=None); dc = n("ShaderNodeVectorMath", ps, cm.outputs["Location"], operation="DISTANCE", out=None).outputs["Value"]; g = n("GeometryNodeDeleteGeometry", g, n("FunctionNodeCompare", n.m("ADD", dc, n.m("MULTIPLY", nattr(n, "ph", False), 26.)), 44., data_type="FLOAT", operation="LESS_THAN" if mode == "far" else "GREATER_EQUAL"), domain="POINT")
        rad_ = shrink(n, ps, nattr(n, "sz", False), 1.2, 11.)
        if strand:
            cv = n("GeometryNodeMeshToCurve", g)
            if mode == "near":     # clear threads: swell, neck and tear into beads (the pattern hangs on the water, so it travels with it)
                cv = n("GeometryNodeResampleCurve", n("GeometryNodeCurveSplineType", cv, spline_type="CATMULL_ROM"), Mode="Length", Length=.085); bn = n("ShaderNodeTexNoise", out=None, noise_dimensions="2D", Scale=1., Detail=1.5); n.put(bn.inputs["Vector"], n("ShaderNodeCombineXYZ", n.m("MULTIPLY", nattr(n, "lag", False), 270.), n.m("MULTIPLY", nattr(n, "fid", False), 377.), 0.))
                be = n.mr(bn.outputs[0], .38, .72, 0., 1.); cv = n("GeometryNodeSetCurveRadius", cv, None, n.m("MULTIPLY", rad_, n.m("ADD", .16, n.m("MULTIPLY", be, 1.7)))); pr = n("GeometryNodeCurvePrimitiveCircle", 8, Radius=1.); ra = n("GeometryNodeInputRadius")
                ms = n("GeometryNodeSetShadeSmooth", n("GeometryNodeCurveToMesh", cv, pr, ra), None, True); gnout(n, n("GeometryNodeSetMaterial", ms, None, M.water("SW_threadwater", bmp=0.))); return t
            gnout(n, n("GeometryNodeSetMaterial", n("GeometryNodeSetCurveRadius", cv, None, rad_), None, mist)); return t
        gnout(n, n("GeometryNodeSetMaterial", n("GeometryNodeMeshToPoints", g, None, None, rad_), None, M.pt_water() if mode == "near" else mist)); return t
    AA, BB = [], []
    A = {k: [] for k in ("p0", "wide", "off", "drift", "life", "ph", "lag", "sz")}; B = {k: [] for k in ("p0", "v0", "life", "ph", "sz")}; S_ = {k: [] for k in ("p0", "wide", "off", "drift", "life", "ph", "lag", "sz", "fid", "K")}
    for fi, (y, z, hw, hd, up, near, dy, dz) in enumerate(C.FALLS):
        x0 = C.CITY_X+up; tm = tof(-x0+2); nc, m = (820, 230) if near else (620, 90); nr = 7 if near else 6
        # ropes at the lip, comets inside the ropes, drops inside the comets
        ru = np.sort(r.uniform(-1, 1, nr)); rw = r.normal(0, .5, nr); rp = r.dirichlet(np.ones(nr)*1.6); k = r.choice(nr, nc, p=rp); cu = ru[k]+r.normal(0, .13, nc); cw = rw[k]+r.normal(0, .25, nc); st = r.random(nc) < .22; cu[st] = r.normal(0, 1.15, st.sum()); big = np.clip(np.exp(r.normal(0, .60, nc)), .3, 3.2); big[st] *= .6
        cph = r.random(nc); cph = (cph+.024*np.sin(cph*2*np.pi*6+k*1.7)+.010*np.sin(cph*2*np.pi*15+k)) % 1; life = tm*r.uniform(1.0, 1.07, nc)      # surges: the water comes in pulses
        w = np.repeat(np.arange(nc), m); N_ = nc*m; lag = r.gamma(1.5, .26, N_)*r.uniform(.6, 1.4, nc)[w]; tail = np.minimum(lag/.42, 2.4); a0 = r.uniform(0, 6.283, nc)[w]; fr = r.uniform(3, 9, nc)[w]
        rad = (.34+.95*tail**1.1)*big[w]*(1. if near else 1.7); q = r.standard_t(4, (N_, 3))*.5; off = q*rad[:, None]; off[:, 1] += np.sin(lag*fr+a0)*1.3*tail*big[w]; off[:, 2] += np.cos(lag*fr*.8+a0)*.9*tail*big[w]
        A["p0"].append(np.tile([x0, y, z], (N_, 1))+r.normal(0, .3, (N_, 3))); A["wide"].append(np.c_[0*w, cu[w]*hw, cw[w]*hd]); A["off"].append(off); A["drift"].append(np.tile([0., dy, dz], (N_, 1))); A["life"].append(life[w]); A["ph"].append(cph[w]); A["lag"].append(lag); s0 = .040 if near else .20; A["sz"].append(np.clip(s0*np.exp(r.normal(0, .62, N_))*(1.35-.35*np.minimum(tail, 1)), .012, .13 if near else .6))
        nf, K = (34, 11) if near else (20, 9); w = np.repeat(np.arange(nc), nf); M_ = nc*nf; l0 = r.gamma(.9, .16, M_)*r.uniform(.6, 1.4, nc)[w]; ln = r.uniform(.05, .26, M_)*(1+1.2*l0); u = np.linspace(0, 1, K); lag = (l0[:, None]+ln[:, None]*u); tail = np.minimum(lag/.42, 2.4); q = r.standard_t(5, (M_, 3))*.46; B_ = big[w][:, None]
        rad = (.30+.72*tail**1.1)*B_*(1. if near else 1.7); off = q[:, None]*rad[..., None]; a1 = r.uniform(0, 6.283, M_)[:, None]; f1 = r.uniform(5, 16, M_)[:, None]; k1 = r.uniform(.05, .28, M_)[:, None]*B_*(.4+tail); off[..., 1] += np.sin(lag*fr[::m][w][:, None]+a0[::m][w][:, None])*1.3*tail*B_+np.sin(lag*f1+a1)*k1; off[..., 2] += np.cos(lag*fr[::m][w][:, None]*.8+a0[::m][w][:, None])*.9*tail*B_+np.cos(lag*f1*1.3+a1)*k1
        rep = lambda v: np.repeat(v, K, 0); s0 = .085 if near else .27; sz = np.clip(s0*np.exp(r.normal(0, .5, M_)), .03, .32 if near else .8)[:, None]*(np.sin(np.pi*(.05+.9*u))**.7)[None]
        S_["p0"].append(rep(np.tile([x0, y, z], (M_, 1))+r.normal(0, .3, (M_, 3)))); S_["wide"].append(rep(np.c_[0*w, cu[w]*hw, cw[w]*hd])); S_["off"].append(off.reshape(-1, 3)); S_["drift"].append(np.tile([0., dy, dz], (M_*K, 1))); S_["life"].append(rep(life[w])); S_["ph"].append(rep(cph[w])); S_["lag"].append(lag.ravel()); S_["sz"].append(sz.ravel()); S_["fid"].append(rep(r.random(M_))); S_["K"].append(K)
        nb = 26000 if near else 12000; aa = r.uniform(0, 6.283, nb); vv = r.gamma(2., 7., nb); k_ = .55 if near else 1.5; B["p0"].append(np.c_[np.full(nb, 0.), y+dy+r.normal(0, hw*1.25, nb), z+dz+r.normal(0, hd*2.0, nb)]); B["v0"].append(np.c_[-r.gamma(1.9, 10., nb)-V0, vv*np.cos(aa), vv*np.sin(aa)]); B["life"].append(r.uniform(.6, 2.4, nb)); B["ph"].append(r.random(nb)); B["sz"].append(np.clip(.085*k_*np.exp(r.normal(0, .5, nb)), .03, .34*k_))
    F_ = np.arange(FP0-2, F1+3); total = 0
    # one object per time of use, so that a fall costs nothing once it is behind us: (falls, last frame)
    GROUPS = (((0, 1), 532), ((2,), 609), ((3, 4), 999)); tm_ = {}
    for gi_, (ids, last) in enumerate(GROUPS):
        q = {k: np.concatenate([v[i] for i in ids]) for k, v in A.items()}; me = mesh("SW_falls%d" % gi_, q["p0"], np.zeros((0, 3), int)); [attr(me, k, v) for k, v in q.items()]; o = obj_("SW_falls%d" % gi_, me, c); addgn(o, flow("SW_flow%d" % gi_, "" if gi_ else "far")); total += len(q["sz"]); last < 999 and key(o, "hide_render", F_, (F_ > last).astype(float))
        q = {k: np.concatenate([v[i] for i in ids]) for k, v in S_.items() if k != "K"}; K = S_["K"][ids[0]]; e = np.arange(len(q["sz"])).reshape(-1, K); assert all(S_["K"][i] == K for i in ids)
        def strands(nm, sel):
            q_ = {k: v.reshape(-1, K, *v.shape[1:])[sel].reshape(-1, *v.shape[1:]) for k, v in q.items()}; me = bpy.data.meshes.new(nm); e_ = np.arange(len(q_["sz"])).reshape(-1, K); ed = np.stack([e_[:, :-1], e_[:, 1:]], -1).reshape(-1, 2); me.vertices.add(len(q_["sz"])); me.vertices.foreach_set("co", q_["p0"].astype(np.float32).ravel()); me.edges.add(len(ed)); me.edges.foreach_set("vertices", ed.astype(np.int32).ravel()); me.update(); [attr(me, k, v) for k, v in q_.items()]; return obj_(nm, me, c)
        o = strands("SW_strands%d" % gi_, np.arange(len(e))); addgn(o, flow("SW_sflow%d" % gi_, "" if gi_ else "far", True)); last < 999 and key(o, "hide_render", F_, (F_ > last).astype(float)); total += len(q["sz"])
        if gi_ == 0: o = strands("SW_strands_near", np.flatnonzero(np.random.default_rng(4).random(len(e)) < .055)); addgn(o, flow("SW_sflow_near", "near", True)); key(o, "hide_render", F_, ((F_ < 486) | (F_ > 516)).astype(float))
        if gi_ == 0: o = obj_("SW_falls_near", me, c); addgn(o, flow("SW_flow_near", "near")); key(o, "hide_render", F_, ((F_ < 486) | (F_ > 516)).astype(float))
    def flights(name, B, m_, near_):
        t2, n, gi = gn(name); ci = n("GeometryNodeObjectInfo", bpy.data.objects["SW_ctl"], out=None); T_ = n("ShaderNodeSeparateXYZ", ci.outputs["Location"], out=None).outputs[2]; life = nattr(n, "life", False); a = n.m("MULTIPLY", n("ShaderNodeMath", n.m("ADD", n.m("DIVIDE", T_, life), nattr(n, "ph", False)), operation="FRACT"), life)
        p = n.v("ADD", n.v("ADD", nattr(n, "p0"), n.sc(nattr(n, "v0"), a)), n("ShaderNodeCombineXYZ", n.m("MULTIPLY", n.m("MULTIPLY", a, a), G_/2), 0., 0.)); g = n("GeometryNodeSetPosition", gi, None, p); ps = n("GeometryNodeInputPosition"); gnout(n, n("GeometryNodeSetMaterial", n("GeometryNodeMeshToPoints", g, None, None, shrink(n, ps, nattr(n, "sz", False), *near_)), None, m_))
        me = mesh(name, B["p0"], np.zeros((0, 3), int)); [attr(me, k, v) for k, v in B.items()]; o = obj_(name, me, c); addgn(o, t2); return o
    for gi_, (ids, last) in enumerate(GROUPS): o = flights("SW_fallsplash%d" % gi_, {k: np.concatenate([v[i] for i in ids]) for k, v in B.items()}, mist, (2., 20.)); last_ = 645 if last == 609 else last; last < 999 and key(o, "hide_render", F_, (F_ > last_).astype(float))
    nr = 26000; L = {"p0": np.c_[C.CITY_X+r.uniform(10, 150, nr), r.uniform(-420, 1150, nr), r.uniform(40, 1350, nr)], "v0": np.c_[r.uniform(0, 8, nr), r.normal(0, .8, (nr, 2))], "ph": r.random(nr), "sz": np.clip(.20*np.exp(r.normal(0, .55, nr)), .05, .9)}
    L["life"] = (-L["v0"][:, 0]+np.sqrt(L["v0"][:, 0]**2+2*G_*(2-L["p0"][:, 0])))/G_; flights("SW_rain", L, M.pt_water(), (3., 24.))
    return total, nr
