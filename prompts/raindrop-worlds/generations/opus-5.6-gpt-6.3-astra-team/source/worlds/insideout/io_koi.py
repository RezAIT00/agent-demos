"""lantern koi: festival carp of oiled paper, lit from inside, that swim through the air above the canal"""
import bpy, math, random
import numpy as np
from io_geo import *
import io_mats as M, io_cam as C
L = 5.2
def koi_mat():
    """scales, ribs, red and gold patches on cream; brightest along the belly. uv: x round (0 = back), y nose to tail"""
    m = M.emit("koi", (1., .3, .05), 1., False); g = NT(m.node_tree); em = [n for n in m.node_tree.nodes if n.type == "EMISSION"][0]; uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u, v, _ = g.xyz(uv); r = g.N("ShaderNodeObjectInfo").outputs["Random"]
    row = g.m("MULTIPLY", v, 34.); ri = g.m("FLOOR", row); fr = g.m("SUBTRACT", row, ri); cx = g.m("FRACT", g.m("ADD", g.m("MULTIPLY", u, 22.), g.m("MULTIPLY", g.m("MODULO", ri, 2.), .5))); dx = g.m("SUBTRACT", cx, .5); d = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", dx, dx), g.m("MULTIPLY", g.m("MULTIPLY", fr, fr), .30)))
    edge = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", d, .47)), .03, .11, .30, 1.); body = g.m("MULTIPLY", g.ramp(v, .20, .24), g.ramp(v, .80, .86, 1., 0.)); edge = g.m("ADD", g.m("MULTIPLY", edge, body), g.m("SUBTRACT", 1., body))
    n = g.noise(g.vec(g.m("COSINE", g.m("MULTIPLY", u, 2*math.pi)), g.m("MULTIPLY", v, 4.2), g.m("MULTIPLY", r, 37.)), .95, 2.5); red = g.ramp(n, .50, .53); gold = g.m("MULTIPLY", g.ramp(n, .40, .42), g.m("SUBTRACT", 1., red)); c = g.mix(red, g.mix(gold, (1., .46, .15, 1), (1., .27, .02, 1)), (.98, .045, .012, 1))
    belly = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", u, .5)), .0, .5, 1.25, .45); rib = g.ramp(g.m("PINGPONG", g.m("MULTIPLY", v, 17.), .5), .02, .09, .55, 1.); fc = g.N("ShaderNodeLayerWeight", {0: .4}).outputs["Facing"]
    g.put(em.inputs[0], c); g.put(em.inputs[1], g.m("MULTIPLY", g.m("MULTIPLY", g.m("MULTIPLY", edge, belly), rib), g.ramp(fc, 0., .95, 1.75, .55))); return m
def fin_mat():
    m = M.emit("koifin", (1., .2, .03), 1., False); g = NT(m.node_tree); em = [n for n in m.node_tree.nodes if n.type == "EMISSION"][0]; u, v, _ = g.xyz(g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0])
    ray = g.ramp(g.m("PINGPONG", g.m("MULTIPLY", u, 15.), .5), .04, .20, .35, 1.); g.put(em.inputs[0], g.mix(v, (1., .10, .012, 1), (1., .42, .10, 1))); g.put(em.inputs[1], g.m("MULTIPLY", ray, g.ramp(v, 0., 1., 1.25, .55))); return m
def koi_mesh(name, mats):
    """length along +y (nose forward), z up"""
    m = MB(); nu, nv = 48, 90; A = np.linspace(0, 2*pi, nu+1); Vv = np.linspace(0, 1, nv+1)
    w = np.interp(Vv, [0, .02, .06, .12, .22, .34, .5, .66, .80, .90, 1.], [.02, .17, .29, .40, .52, .56, .50, .36, .20, .12, .10]); h = np.interp(Vv, [0, .02, .06, .12, .22, .34, .5, .66, .80, .90, 1.], [.02, .15, .27, .42, .62, .70, .62, .44, .26, .20, .24])
    k = np.ones(5)/5; w[3:-3] = np.convolve(w, k, "same")[3:-3]; h[3:-3] = np.convolve(h, k, "same")[3:-3]; y = L*(.5-Vv)
    m.grid([[(w[j]*math.sin(a), y[j], h[j]*math.cos(a)*(1. if math.cos(a) > 0 else .86)) for j in range(nv+1)] for a in A], 0, [[(a/(2*pi), Vv[j]) for j in range(nv+1)] for a in A], True)
    def fin(P0, P1, n=22, q=9, wav=.05):                          # P0 -> P1: root and outer edge curves, functions of t 0..1
        m.grid([[(1-e)*np.array(P0(t))+e*np.array(P1(t))+np.array((wav*math.sin(t*9+e*3)*e, 0, 0)) for e in np.linspace(0, 1, q)] for t in np.linspace(0, 1, n)], 1, [[(t, e) for e in np.linspace(0, 1, q)] for t in np.linspace(0, 1, n)], True)
    fin(lambda t: (0, L*(.24-.36*t), .66-.22*t*t), lambda t: (0, L*(.13-.40*t), .66+.62*math.sin(pi*min(1, t*.8+.18))-.25*t))                        # back
    for s in (1, -1):
        fin(lambda t: (0, -L*.485, s*.20*t), lambda t: (.0, -L*(.50+.36*t**.8)+(0 if t > .06 else .0), s*(.12+1.28*t)), wav=.12)                          # tail lobes
        fin(lambda t: (s*.44, L*(.27-.08*t), -.30), lambda t: (s*(.95+.75*t), L*(.25-.30*t), -.62-.10*math.sin(pi*t)), 16, 8)                              # breast
        fin(lambda t: (s*.26, L*(-.10-.07*t), -.46), lambda t: (s*(.50+.35*t), L*(-.14-.17*t), -.84), 12, 6)                                              # belly
        e_ = np.array((s*.335, L*.405, .13)); n_ = unit(np.array((s, .35, .22))); m.lathe([(0, .07), (.055, .06), (.085, .02), (.085, -.03)], 18, 2, c=e_, M=np.stack([unit(np.cross((0, 0, 1.), n_)), np.cross(n_, unit(np.cross((0, 0, 1.), n_))), n_], 1)); m.lathe([(.085, .02), (.125, .03), (.135, -.02)], 18, 3, c=e_, M=np.stack([unit(np.cross((0, 0, 1.), n_)), np.cross(n_, unit(np.cross((0, 0, 1.), n_))), n_], 1))
        m.tube([(s*.17, L*.485, -.08), (s*.30, L*.50, -.22), (s*.36, L*.475, -.42)], [.022, .015, .006], 6, 1)
    return m.mesh(name, mats)
def swim_group():
    """a wave runs from nose to tail, growing"""
    g, t, gi, go = gn("koiswim"); s = g.interface.new_socket("Phase", in_out="INPUT", socket_type="NodeSocketFloat"); inp = t.N("NodeGroupInput"); ph = inp.outputs["Phase"]; pos = t.N("GeometryNodeInputPosition").outputs[0]; x, y, z = t.xyz(pos); f = t.N("GeometryNodeInputSceneTime").outputs["Frame"]
    q = t.m("DIVIDE", t.m("SUBTRACT", L*.5, y), L); amp = t.m("ADD", .05, t.m("MULTIPLY", t.m("MULTIPLY", q, q), .62)); off = t.m("MULTIPLY", amp, t.m("SINE", t.m("ADD", t.m("SUBTRACT", t.m("MULTIPLY", q, 5.6), t.m("MULTIPLY", f, .30)), ph)))
    sp = t.N("GeometryNodeSetPosition", {0: gi, "Offset": t.vec(off, 0., 0.)}); t.put(go, sp.outputs[0]); return g, s.identifier
#        (scale, [(frame, metres along the canal from the avenue, across, height)])
SCHOOL = [(1.00, [(236, -4, -2.6, 10.4), (246, 15, -2.4, 8.8), (254, 33, 1.0, 10.6), (262, 49, 1.6, 8.2), (270, 64, -1.8, 7.6), (277, 78.5, -2.6, 10.6), (300, 130, 0., 10.), (430, 390, 0., 10.)]),
          (.85, [(236, -30, -4., 5.), (250, 6, -4., 4.4), (261, 33, -3., 10.4), (268, 48.5, -3.6, 7.2), (275, 63.5, -3.9, 6.8), (281, 78.5, -2.4, 11.0), (300, 122, 2., 10.), (430, 380, 2., 10.)]),
          (1.25, [(236, 14, 1., 10.), (247, 33, .5, 11.), (258, 52, 1.2, 7.4), (272, 78.5, 1.4, 11.), (300, 137, -1., 10.), (430, 400, -1., 10.)]),
          (.70, [(236, 20, -3., 9.), (243, 33, -2.6, 10.6), (258, 57, -3.4, 5.4), (270, 78.5, -2.4, 10.4), (300, 141, 2., 9.), (430, 410, 2., 9.)]),
          (.60, [(236, -26, -2.4, 7.), (251, 18, 1.4, 7.8), (257.5, 35.5, 1.6, 10.2), (266, 52, 3.8, 6.6), (274, 67, 3.9, 6.4), (280, 80, 2.6, 10.4), (300, 126, 3., 9.), (430, 384, 3., 9.)])]
def school(FR, col, parent, mats, curve_, Matrix):
    me = koi_mesh("IO_koi", mats); g, sid = swim_group(); out = []
    for k, (sc, K) in enumerate(SCHOOL):
        T_ = [q[0] for q in K]; S = spline(T_, [q[1:] for q in K], np.concatenate([FR, FR+.5])); n = len(FR); S = np.where(np.concatenate([FR, FR+.5])[:, None] < K[0][0], np.array(K[0][1:])[None], S); P = np.array([sph(C.PHI_AV+u/R, s, h)[0] for u, s, h in S]); o = obj("IO_koi_%d" % k, me, col, parent); o.rotation_mode = "QUATERNION"; q0 = None; Q = []
        for i in range(n):
            f_ = P[n+i]-P[i]; f_ = f_ if np.linalg.norm(f_) > 1e-6 else sph(C.PHI_AV, 0)[2]; f_ = unit(f_); up = -unit(P[i]); x = unit(np.cross(f_, up)); z = np.cross(x, f_); q = Matrix(np.stack([x, f_, z], 1).tolist()).to_quaternion()
            if q0 is not None and q.dot(q0) < 0: q = -q
            q0 = q; Q.append(tuple(q))
        Q = np.array(Q); [curve_(o, "location", a, FR, P[:n, a]) for a in range(3)]; [curve_(o, "rotation_quaternion", a, FR, Q[:, a]) for a in range(4)]; o.scale = (sc,)*3; md = o.modifiers.new("swim", "NODES"); md.node_group = g; getattr(md.properties.inputs, sid).value = k*1.9; out.append(o)
        o.hide_render = False; curve_(o, "hide_render", 0, [85, 233, 234, 320, 321], [1, 1, 0, 0, 1], "CONSTANT"); curve_(o, "hide_viewport", 0, [85, 233, 234, 320, 321], [1, 1, 0, 0, 1], "CONSTANT")
    # the close one: crosses right in front of the lens after the bridge. Keys relative to the camera: (frame, metres ahead, across, above)
    K = [(246, 12, 15, 8.), (251, 7.6, 11.5, 5.4), (255, 5.6, 7.8, 2.9), (258, 4.9, 4.3, 1.1), (261, 4.6, .9, .25), (264, 4.7, -2.6, .5), (267, 5.6, -5.8, 2.0), (272, 9., -8.6, 5.0), (285, 18., -6., 6.), (300, 44., -2., 6.), (330, 90., 0., 6.)]
    ff = np.arange(236, 331); cp = C.cam(np.minimum(ff, 281))[0]; rc = np.linalg.norm(cp, axis=1); uc = np.arctan2(cp[:, 1], cp[:, 0])*R+np.maximum(0, ff-281)*1.7; hc = R-rc; rel = spline([q[0] for q in K], [q[1:] for q in K], np.maximum(ff, K[0][0])); d_ = np.gradient(rel, axis=0)
    P = []; Q = []; q0 = None
    for i in range(len(ff)):
        p, up, ea, no = sph(C.PHI_AV+(uc[i]+rel[i, 0])/R, rel[i, 1], hc[i]+rel[i, 2]); P.append(p); f_ = unit(ea*(d_[i, 0]+.55)+no*d_[i, 1]+up*d_[i, 2]*.8); x = unit(np.cross(f_, up)); z = np.cross(x, f_); q = Matrix(np.stack([x, f_, z], 1).tolist()).to_quaternion()
        if q0 is not None and q.dot(q0) < 0: q = -q
        q0 = q; Q.append(tuple(q))
    P, Q = np.array(P), np.array(Q); o = obj("IO_koi_9", me, col, parent); o.rotation_mode = "QUATERNION"; [curve_(o, "location", a, ff, P[:, a]) for a in range(3)]; [curve_(o, "rotation_quaternion", a, ff, Q[:, a]) for a in range(4)]; o.scale = (1.12,)*3; md = o.modifiers.new("swim", "NODES"); md.node_group = g; getattr(md.properties.inputs, sid).value = .6
    curve_(o, "hide_render", 0, [85, 247, 248, 320, 321], [1, 1, 0, 0, 1], "CONSTANT"); curve_(o, "hide_viewport", 0, [85, 247, 248, 320, 321], [1, 1, 0, 0, 1], "CONSTANT"); out.append(o)
    # two more right past the lens while the camera falls away from the canal. Keys in the picture: (frame, right, up, metres ahead)
    for nm, sc, K in (("IO_koi_10", 1.25, [(278, -13., -6., 9.), (282, -7.4, -3.2, 6.6), (286, -2.0, -.9, 5.6), (290, 2.6, 1.0, 6.2), (295, 8., 3.6, 9.), (303, 20., 9., 20.), (320, 60., 30., 60.)]), ("IO_koi_11", 1.0, [(280, 11., -9., 10.), (285, 5.4, -4.6, 7.6), (290, .4, -1.8, 7.2), (295, -4.6, 1.2, 8.2), (300, -10., 4.4, 12.), (308, -24., 11., 26.), (320, -50., 24., 60.)])):
        ff = np.arange(278, 312); cp, cm, _ = C.cam(ff); rel = spline([q[0] for q in K], [q[1:] for q in K], np.maximum(ff, K[0][0])); d_ = np.gradient(rel, axis=0); P = []; Q = []; q0 = None
        for i in range(len(ff)):
            X, Y, Z = cm[i][:, 0], cm[i][:, 1], cm[i][:, 2]; P.append(cp[i]+X*rel[i, 0]+Y*rel[i, 1]-Z*rel[i, 2]); dk = rel[max(i, 5)+1]-rel[max(i, 5)]if i+1 < len(ff) else d_[i]; f_ = unit(X*dk[0]+Y*dk[1]-Z*dk[2]); up = unit(Y*.75+Z*.65); x = unit(np.cross(f_, up)); z = np.cross(x, f_); q = Matrix(np.stack([x, f_, z], 1).tolist()).to_quaternion()
            if q0 is not None and q.dot(q0) < 0: q = -q
            q0 = q; Q.append(tuple(q))
        P, Q = np.array(P), np.array(Q); o = obj(nm, me, col, parent); o.rotation_mode = "QUATERNION"; [curve_(o, "location", a, ff, P[:, a]) for a in range(3)]; [curve_(o, "rotation_quaternion", a, ff, Q[:, a]) for a in range(4)]; o.scale = (sc,)*3; md = o.modifiers.new("swim", "NODES"); md.node_group = g; getattr(md.properties.inputs, sid).value = sc*3
        for h_ in ("hide_render", "hide_viewport"): curve_(o, h_, 0, [85, 278, 279, 310, 311], [1, 1, 0, 0, 1], "CONSTANT")
        out.append(o)
    return out
