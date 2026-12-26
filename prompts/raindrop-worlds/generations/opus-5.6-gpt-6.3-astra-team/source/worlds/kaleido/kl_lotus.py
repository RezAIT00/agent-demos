"""KALEIDO 46.0-49.0: a lotus whose petals are city districts, around the round city of world 6.
Petal space: +X outward from the hinge (u), Y sideways (v), +Z toward the lens. Light is computed from the plan (distance to the lit avenues), so it is noise free and perfectly symmetric."""
import bpy, math, random
import numpy as np
from math import *
from kl_util import *

RING = False      # option "ring": crisp gold ring + deeper colour behind the 1426 wave
def join(name, parts, mats):
    """parts: (mesh, 4x4 matrix, tint rgb, k). Fast numpy join that keeps uv, hrnd, hlip, KLc and stores the tint per face in KLt"""
    CO, VI, LT, MI, UV, HR, HL, KC, KT = ([] for _ in range(9)); nv = 0
    for me, M, tint, k in parts:
        n, l, f = len(me.vertices), len(me.loops), len(me.polygons); a = np.empty(n*3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)@np.asarray(M)[:3, :3].T+np.asarray(M)[:3, 3]; CO.append(a)
        v = np.empty(l, np.int32); me.loops.foreach_get("vertex_index", v); VI.append(v+nv); nv += n; t = np.empty(f, np.int32); me.polygons.foreach_get("loop_total", t); LT.append(t); m = np.empty(f, np.int32); me.polygons.foreach_get("material_index", m); MI.append(m)
        def at(n_, d, fld, sz, dom):
            q = me.attributes.get(n_); z = np.zeros((l if dom else f)*sz, np.float32)
            if q: q.data.foreach_get(fld, z)
            return z
        u = np.zeros(l*2, np.float32); 
        if me.uv_layers: me.uv_layers[0].data.foreach_get("uv", u)
        UV.append(u); HR.append(at("hrnd", 0, "value", 1, 0)); HL.append(at("hlip", 0, "value", 1, 1)); KC.append(at("KLc", 0, "vector", 3, 0)); KT.append(np.tile(np.array((*tint, k), np.float32), f))
    CO, VI, LT, MI = map(np.concatenate, (CO, VI, LT, MI)); me = bpy.data.meshes.new(name); me.vertices.add(len(CO)); me.vertices.foreach_set("co", CO.astype(np.float32).ravel()); me.loops.add(len(VI)); me.loops.foreach_set("vertex_index", VI)
    me.polygons.add(len(LT)); me.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(LT)[:-1]]).astype(np.int32)); me.polygons.foreach_set("material_index", MI)
    for m in mats: me.materials.append(m)
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(UV))
    for n, d, dom, fld, v in (("hrnd", "FLOAT", "FACE", "value", HR), ("hlip", "FLOAT", "CORNER", "value", HL), ("KLc", "FLOAT_VECTOR", "FACE", "vector", KC), ("KLt", "FLOAT_COLOR", "FACE", "color", KT)): me.attributes.new(n, d, dom).data.foreach_set(fld, np.concatenate(v))
    me.update(calc_edges=True); return me

def bend(V, th0, kap, cup, L):
    """(u, v, z) of the flat plan -> a petal that arches over: th0 = tilt at the hinge, kap = droop per unit, cup raises the edges"""
    V = np.asarray(V, float); n = 400; us = np.linspace(-4, L*1.15, n); th = th0+kap*np.maximum(us, 0); d = np.diff(us, prepend=us[0]); cx = np.cumsum(np.cos(th)*d); cz = -np.cumsum(np.sin(th)*d); i0 = np.interp(0, us, cx); z0 = np.interp(0, us, cz)
    u, v, z = V[:, 0], V[:, 1], V[:, 2]+cup*V[:, 1]**2; t = th0+kap*np.maximum(u, 0)
    return np.stack([np.interp(u, us, cx)-i0+np.sin(t)*z, v, np.interp(u, us, cz)-z0+np.cos(t)*z], 1)
def bend_mesh(me, *a):
    n = len(me.vertices); c = np.empty(n*3, np.float32); me.vertices.foreach_get("co", c); me.attributes.new("KLp", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", c); me.vertices.foreach_set("co", bend(c.reshape(-1, 3), *a).astype(np.float32).ravel()); me.update(); return me

class Petal:
    """gothic petal: two circle arcs that meet in a point at u = L"""
    def __init__(s, r0, L, u0, W, D=8., us=1.2): s.r0, s.L, s.u0, s.W, s.D, s.us = r0, L, u0, W, D, us; s.Rc = ((L-u0)**2+W*W)/(2*W)
    def w(s, u): return max(0., sqrt(max(0., s.Rc**2-(u-s.u0)**2))-(s.Rc-s.W))
    def outline(s, off=0., n=60):
        u = [s.L*(1-(1-i/n)**1.0) for i in range(n+1)]; a = [(q, max(0, s.w(q)-off)) for q in u if s.w(q)-off > 0 or q == s.L]; a[-1] = (s.L-off*2.2, 0) if off else (s.L, 0); return a

def light_group(name, kind, P=None, gold=(1., .50, .13), canal=(.12, .75, .62), kg=1., kc=1., fall=3.2):
    """light that rises from the avenues: colour at any point of the plan. kind 'petal' or 'core'"""
    g = bpy.data.node_groups.new(name, "ShaderNodeTree"); g.interface.new_socket("Light", in_out="OUTPUT", socket_type="NodeSocketColor"); g.interface.new_socket("d", in_out="OUTPUT", socket_type="NodeSocketFloat"); g.interface.new_socket("s", in_out="OUTPUT", socket_type="NodeSocketFloat")
    class G(NT):
        def __init__(s, tree): s.t = tree
    t = G(g); sx = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeAttribute", attribute_name="KLp").outputs["Vector"] if kind == "petal" else t.n("ShaderNodeTexCoord").outputs["Object"]}); x, y, z = sx.outputs[0], sx.outputs[1], sx.outputs[2]; ay = t.math("ABSOLUTE", y)
    N_ = t.n("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT", i={0: t.n("ShaderNodeNewGeometry").outputs["Normal"]}).outputs[0]
    toward = lambda v, lo=.10: t.math("ADD", lo, t.math("MULTIPLY", t.math("MAXIMUM", t.n("ShaderNodeVectorMath", operation="DOT_PRODUCT", i={0: N_, 1: v}).outputs["Value"], 0.), 1.25))
    ex = lambda d, k: t.math("EXPONENT", t.math("DIVIDE", t.math("MULTIPLY", t.math("MAXIMUM", d, 0.), -1.), k))
    sg_ = t.math("SIGN", y)
    if kind == "petal":
        q = t.math("SUBTRACT", x, P.u0); w = t.math("SUBTRACT", t.math("SQRT", t.math("MAXIMUM", t.math("SUBTRACT", P.Rc**2, t.math("MULTIPLY", q, q)), 0.)), P.Rc-P.W); d = t.math("SUBTRACT", w, ay); s = ay
        row = t.math("MULTIPLY", t.math("FRACT", t.math("DIVIDE", t.math("SUBTRACT", x, P.us), P.D)), P.D); a, b = ex(row, 2.6), ex(t.math("SUBTRACT", s, .7), fall*1.3)      # row: how far behind the street in front of it
        up = t.math("ADD", ex(z, 5.0), .06); xy = lambda u_, v_, w_: t.n("ShaderNodeCombineXYZ", i={0: u_, 1: t.math("MULTIPLY", sg_, v_), 2: w_}).outputs[0]
        cg = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: gold, "Scale": t.math("MULTIPLY", t.math("MULTIPLY", a, kg), toward((-.95, 0, .30), .12))}).outputs[0]; cc = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: canal, "Scale": t.math("MULTIPLY", t.math("MULTIPLY", b, kc), toward(xy(-.15, -.80, .55), .06))}).outputs[0]
    elif kind == "house":
        d = t.math("SUBTRACT", 5.4, y); s = z; a = ex(d, fall); up = t.math("ADD", ex(z, 6.5), .05); cg = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: gold, "Scale": t.math("MULTIPLY", t.math("MULTIPLY", a, kg), toward((0, .92, .38)))}).outputs[0]; cc = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: canal, "Scale": t.math("MULTIPLY", kc, toward((0, -.5, .86), 0.))}).outputs[0]
    else:
        r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", x, x), t.math("MULTIPLY", y, y))); th = t.math("ABSOLUTE", t.math("ARCTAN2", y, x)); d = t.math("MULTIPLY", t.math("PINGPONG", th, pi/12), r); s = t.math("MULTIPLY", t.math("SUBTRACT", pi/12, t.math("PINGPONG", th, pi/12)), r)
        rg = lambda q, k: ex(t.math("ABSOLUTE", t.math("SUBTRACT", r, q)), k); cr = t.n("ShaderNodeValToRGB", i={0: t.math("DIVIDE", t.math("SUBTRACT", r, 20.), 40.)}); el = cr.color_ramp.elements
        for i, (p, c) in enumerate([(0, (1., .50, .10)), (.24, (1., .47, .08)), (.36, (.80, .62, .13)), (.52, (.30, .72, .20)), (.68, (.07, .60, .30)), (1, (.03, .42, .30))]): e = el[i] if i < 2 else el.new(p); e.position = p; e.color = (*c, 1)
        k = t.math("ADD", t.math("ADD", ex(t.math("SUBTRACT", d, .5), 1.6), t.math("MULTIPLY", ex(s, 1.), .45)), t.math("ADD", t.math("ADD", rg(20., 1.8), t.math("MULTIPLY", rg(32., 1.1), .8)), t.math("MULTIPLY", rg(46., .9), .5)))
        up = t.math("ADD", ex(z, 3.2), .08); cg = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: cr.outputs[0], "Scale": t.math("MULTIPLY", k, kg)}).outputs[0]; cc = (0, 0, 0)
    L = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: t.n("ShaderNodeVectorMath", operation="ADD", i={0: cg, 1: cc}).outputs[0], "Scale": up}).outputs[0]
    if kind != "house":       # shock wave of light (world radius pulse_r, strength pulse_a, driven from the build): sharp front, then a glow that dies over 6-8 frames so nothing blinks
        P_ = t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: t.n("ShaderNodeNewGeometry").outputs["Position"], 1: (1., 0., 1.)}).outputs[0]; pr, pa = t.n("ShaderNodeValue"), t.n("ShaderNodeValue"); pr.name, pa.name = "pulse_r", "pulse_a"
        q_ = t.math("SUBTRACT", t.n("ShaderNodeVectorMath", operation="LENGTH", i={0: P_}).outputs["Value"], pr.outputs[0]); cw = t.math("MULTIPLY", pa.outputs[0], t.math("MULTIPLY", ex(q_, 2.2), t.math("ADD", t.math("MULTIPLY", ex(t.math("MULTIPLY", q_, -1.), 15.), .35), t.math("MULTIPLY", ex(t.math("MULTIPLY", q_, -1.), 48.), .65))))
        L = t.n("ShaderNodeVectorMath", operation="ADD", i={0: t.n("ShaderNodeVectorMath", operation="SCALE", i={0: L, "Scale": t.math("ADD", 1., t.math("MULTIPLY", cw, 1.5 if RING else 3.2))}).outputs[0], 1: t.n("ShaderNodeVectorMath", operation="SCALE", i={0: (1., .36, .035) if RING else (1., .60, .20), "Scale": t.math("MULTIPLY", cw, .55 if RING else 1.1)}).outputs[0]}).outputs[0]
    o = t.n("NodeGroupOutput"); t.set(o.inputs[0], L); t.set(o.inputs[1], d); t.set(o.inputs[2], s); return g

def lit_set(prefix, src, group, k=1., win=1., joined=True, copy=True):
    """copies of the house materials that take tint and random from KLt and glow in the light of the plan"""
    out = []
    for m0 in src:
        m = m0.copy() if copy else m0; m.name = m.name if not copy else prefix+m0.name.replace("houses_", "").replace("_mat", ""); nt = m.node_tree; at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "KLt"
        for n in [n for n in nt.nodes if n.bl_idname == "ShaderNodeObjectInfo" and joined]:
            for l in list(nt.links):
                if l.from_node == n and l.from_socket.name in ("Color", "Alpha", "Random"): nt.links.new(at.outputs["Color" if l.from_socket.name == "Color" else "Alpha"], l.to_socket)
        gr = nt.nodes.new("ShaderNodeGroup"); gr.node_tree = group
        for b in [n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"]:
            I = b.inputs
            if I["Emission Strength"].is_linked:           # window: brighter, and fewer dark ones
                s = I["Emission Strength"].links[0].from_socket; q = nt.nodes.new("ShaderNodeMath"); q.operation = "MULTIPLY"; q.inputs[1].default_value = win; nt.links.new(s, q.inputs[0]); nt.links.new(q.outputs[0], I["Emission Strength"]); continue
            mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1.
            if I["Base Color"].is_linked: nt.links.new(I["Base Color"].links[0].from_socket, mx.inputs[6])
            else: mx.inputs[6].default_value = I["Base Color"].default_value
            nt.links.new(gr.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], I["Emission Color"]); I["Emission Strength"].default_value = k
        m.cycles.emission_sampling = "NONE"; out.append(m)
    return out

def plate(name, P, group, col, line=1., canal=3.):
    """the petal's ground: wet dark stone, a canal of light down the spine, warm streets in front of every row, lamps along the wall"""
    m = bpy.data.materials.new(name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); g = t.n("ShaderNodeGroup"); g.node_tree = group; d, s = g.outputs[1], g.outputs[2]; u = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeAttribute", attribute_name="KLp").outputs["Vector"]}).outputs[0]
    st = t.math("MULTIPLY", t.math("FRACT", t.math("DIVIDE", t.math("SUBTRACT", u, P.us), P.D)), P.D); st = t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", st, P.D-.75)), .55, .15); fl = t.n("ShaderNodeValue"); fl.name = "flow"; ca = t.math("MULTIPLY", t.ramp(s, .85, .6), t.ramp(t.math("SINE", t.math("SUBTRACT", t.math("MULTIPLY", u, .62), fl.outputs[0])), -.2, 1., .45, 1.5))
    dots = t.math("MULTIPLY", t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", s, 1.25)), .20, .12), t.math("GREATER_THAN", t.math("PINGPONG", u, .55), .30))
    e = t.mix(1., t.n("ShaderNodeVectorMath", operation="SCALE", i={0: (1., .48, .12), "Scale": t.math("ADD", t.math("MULTIPLY", st, line), t.math("MULTIPLY", dots, 5.))}).outputs[0], t.n("ShaderNodeVectorMath", operation="SCALE", i={0: col, "Scale": t.math("MULTIPLY", ca, canal)}).outputs[0], "ADD"); e = t.mix(1., e, t.mix(1., g.outputs[0], (.03, .03, .035, 1), "MULTIPLY"), "ADD")
    b = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": (.030, .028, .030, 1), "Roughness": .22, "Emission Color": e, "Emission Strength": 1.}); t.t.links.new(b.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m

def petal_parts(P, LIB, SIZE, lod, names, sc, tints, rnd, hk=1., margin=2.4):
    """an amphitheatre: straight rows across the petal, every front faces the heart of the flower. Mirrored left and right."""
    parts = []; i = 0; u = P.us
    while u+P.D < P.L-1.5:
        room = min(P.w(u), P.w(min(P.L, u+P.D)))-margin; v = 1.75; row = []
        while v < room-1.6:
            n = names[(i*5+int(u*7)) % len(names)]; i += 1; w, dp, hh = SIZE[n]; k = min(1.12, (room-v)/(w*sc)); 
            if k < .55: break
            row.append((n, v, w*sc*k, k, dp)); v += w*sc*k+.08
        for n, v, w, k, dp in row:
            tint = tints[rnd.randrange(len(tints))]; kr = rnd.random(); q = (.86+.5*sin(pi*min(1, (u+4)/P.L)))*(1-.30*(v/P.W)**2)*hk*rnd.uniform(.9, 1.12); kd = min(1., (P.D-1.55)/(dp*sc))
            for sd in (1, -1): M = Mrot("z", pi/2)@np.diag([sc*k*(-sd), sc*kd, sc*q, 1.]); M[:3, 3] = (u+(P.D-1.5)/2, sd*(v+w/2), 0); parts.append((LIB[lod, n], M, tint, kr))
        u += P.D
    return parts
