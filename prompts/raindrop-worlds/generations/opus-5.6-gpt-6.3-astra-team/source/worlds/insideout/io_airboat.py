"""the second at 166: a lantern boat hanging from a giant striped paper balloon sails between the lens and the roofs"""
import bpy, math, numpy as np, io_cam as C
from io_props import bulb
from io_geo import MB, NT, spline, unit
KEYS = [(146, -36., -19., 36.), (151, -22., -14.5, 29.), (157, -9.5, -8.6, 21.), (162, -3.6, -3.4, 15.5), (166, -1.2, -2.2, 13.8), (170, .3, -3.0, 13.2), (175, .4, -7.6, 12.), (181, -1.5, -18., 10.), (186, -4., -32., 9.)]      # (frame, right, up, metres ahead) in the picture
def gore_mat():
    m = bpy.data.materials.new("IO_balloon"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = NT(nt); x, y, z = g.xyz(g.N("ShaderNodeTexCoord").outputs["Object"]); z = g.m("SUBTRACT", z, 8.6)
    a = g.m("DIVIDE", g.m("ARCTAN2", x, y), 2*math.pi/14); st = g.m("LESS_THAN", g.m("PINGPONG", a, 1.), .5); seam = g.ramp(g.m("PINGPONG", g.m("ADD", a, .5), .5), .0, .05, .45, 1.); rib = g.ramp(g.m("PINGPONG", g.m("MULTIPLY", z, 1.55), .5), .015, .075, .5, 1.)
    fc = g.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; core = g.ramp(fc, .0, .85, 1.25, .26); low = g.ramp(z, -4.2, 3.6, 1.45, .42); e = g.N("ShaderNodeEmission", {0: g.mix(st, (1., .085, .012, 1), (1., .46, .10, 1))}); g.put(e.inputs[1], g.m("MULTIPLY", g.m("MULTIPLY", g.m("MULTIPLY", core, low), g.m("MULTIPLY", g.m("MULTIPLY", seam, rib), g.m("MULTIPLY", g.ramp(g.noise(g.v("MULTIPLY", g.N("ShaderNodeTexCoord").outputs["Object"], (1., 1., .35)), 5., 6., .7), .3, .7, .80, 1.12), g.ramp(g.noise(g.N("ShaderNodeTexCoord").outputs["Object"], .55, 3.), .3, .7, .82, 1.1)))), 1.4)); nt.links.new(e.outputs[0], g.N("ShaderNodeOutputMaterial").inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def add(FR, col, parent, boat_me, rope_mat, gold_mat, lamp_mat, curve_, obj, Matrix):
    m = MB(); r = 4.3; pr = [(max(.02, r*math.sin(t)*(1-.10*math.cos(t))), -r*1.06*math.cos(t)) for t in np.linspace(.13, math.pi-.03, 40)]; m.lathe(pr, 84, 0, c=(0, 0, 8.6))
    m.lathe([(.50, 4.30), (.66, 4.30), (.66, 3.98), (.50, 3.98), (.50, 4.30)], 28, 2); m.lathe([(.02, 13.7), (.20, 13.45), (.44, 13.2), (.30, 13.12)], 18, 2)
    for k in range(14):                          # gold ropes over the seams, and two belts of little lamps
        a = 2*math.pi*(k+.5)/14; m.tube([((q+.03)*math.sin(a), (q+.03)*math.cos(a), 8.6+z) for q, z in pr[2:-1:2]], .035, 6, 2)
    for zb, nb in ((-.55, 42), (2.35, 28)):
        t_ = math.acos(-zb/(r*1.06)); qb = r*math.sin(t_)*(1-.10*math.cos(t_)); m.lathe([(qb-.02, -.06), (qb+.05, -.06), (qb+.05, .06), (qb-.02, .06), (qb-.02, -.06)], 84, 2, c=(0, 0, 8.6+zb))
        for k in range(nb): a = 2*math.pi*k/nb; bulb(m, ((qb+.15)*math.sin(a), (qb+.15)*math.cos(a), 8.6+zb), (math.sin(a), math.cos(a), 0), .115, 3, 2)
    for y in (-3.9, -1.9, 1.9, 3.9):
        for s in (1, -1): m.tube([(s*1.02*(1-abs(y/5.25)**2.6)**.62, y, .72), (s*.62*abs(math.cos(y*.3)), .16*y, 4.0)], .032, 6, 1)
    bal = m.mesh("IO_airballoon", [gore_mat(), rope_mat, gold_mat, lamp_mat]); ff = np.arange(145, 188); cp, cm, _ = C.cam(ff); K = KEYS; rel = spline([q[0] for q in K], [q[1:] for q in K], np.maximum(ff, K[0][0])); P, Q, q0 = [], [], None
    for i, f in enumerate(ff):
        X, Y, Z = cm[i][:, 0], cm[i][:, 1], cm[i][:, 2]; P.append(cp[i]+X*rel[i, 0]+Y*(rel[i, 1]-3.6)-Z*rel[i, 2]); sw = .09*math.sin(f*.16); up = unit(Y*.94-X*(.16+sw)+Z*.24); y_ = X*.90+Z*.42; y_ = unit(y_-up*(y_ @ up)); x_ = np.cross(y_, up); q = Matrix(np.stack([x_, y_, up], 1).tolist()).to_quaternion()
        if q0 is not None and q.dot(q0) < 0: q = -q
        q0 = q; Q.append(tuple(q))
    P, Q = np.array(P), np.array(Q); e = obj("IO_airboat", bal, col, parent); e.rotation_mode = "QUATERNION"; [curve_(e, "location", a, ff, P[:, a]) for a in range(3)]; [curve_(e, "rotation_quaternion", a, ff, Q[:, a]) for a in range(4)]; b = obj("IO_airboat_hull", boat_me, col, e)
    for o in (e, b):
        for h_ in ("hide_render", "hide_viewport"): curve_(o, h_, 0, [85, 145, 146, 186, 187], [1, 1, 0, 0, 1], "CONSTANT")
    return e
