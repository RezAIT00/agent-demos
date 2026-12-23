"""world/core.blend: collection WS_CORE (origin = core centre, radius 45). Rig it by one empty: location = core_pos, scale = core_scale.
Values on the materials that the film drives: HEAT 0 = crusted core .. 1 = white-gold sun of the hollow world."""
import sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, water as W
from ntree import NT, material
ws.fresh(); sc = bpy.context.scene
c = bpy.data.collections.new("WS_CORE"); sc.collection.children.link(c)
R = 45.


def fire(t, T, gain=1.):
    """Black-body-like colour from 0 (cold rock) to 1 (white hot), scene-linear radiance."""
    r = t.n("ValToRGB"); e = r.color_ramp; e.interpolation = "EASE"
    stops = [(0., (0, 0, 0)), (.22, (.012, .0008, .0001)), (.42, (.16, .012, .001)), (.6, (.62, .10, .008)), (.78, (.95, .36, .05)), (.92, (1., .66, .22)), (1., (1., .86, .55))]
    while len(e.elements) < len(stops): e.elements.new(.5)
    for q, (p, col) in zip(e.elements, stops): q.position = p; q.color = (*col, 1)
    t.l(T, r.inputs[0])
    return r.outputs[0], t.mul(t.add(.55, t.mul(t.m("POWER", T, 6.), 7.5)), gain)


def surface():
    m, t = material("WS_CORE_SURF"); p = t.v("SCALE", t.n("TexCoord").outputs["Object"], 1 / R); time = t.time(); heat = t.val("HEAT", 0.)
    slow = t.mul(time, .05)
    c1, c2, hot = t.attr("c1"), t.attr("c2"), t.attr("hot")
    flow = t.noise(p, 2.1, 3, .55, dist=.6, w=slow)                                  # convection: glow wanders over the surface
    fine = t.noise(p, 17., 5, .62, dist=.8, w=t.mul(time, .11)); vein = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(p, 8.5, 5, .6, dist=1.1, w=t.mul(time, .04)), 2., -1.))
    act = t.m("MINIMUM", t.add(t.mul(hot, .42), t.ramp(flow, .47, .70, 0., .6), t.mul(heat, .85)), 1.3)
    w1 = t.add(.035, t.mul(act, .10)); w2 = t.add(.012, t.mul(act, .11))
    k1 = t.m("EXPONENT", t.mul(t.m("DIVIDE", c1, w1), -1.6)); k2 = t.mul(t.m("EXPONENT", t.mul(t.m("DIVIDE", c2, w2), -1.6)), t.add(.35, t.mul(act, .6)))
    k3 = t.mul(t.m("EXPONENT", t.mul(vein, -14.)), t.mul(act, .8))
    crack = t.m("MAXIMUM", t.m("MAXIMUM", k1, k2), k3)
    broad = t.noise(p, 1.05, 2, .5, dist=.4, w=t.mul(time, .03))                       # one side of the ball always runs hotter
    T = t.add(.30, t.mul(broad, .20), t.mul(fine, .13), t.mul(crack, t.add(.26, t.mul(act, .30), t.mul(fine, .16))), t.mul(act, .10))
    T = t.m("MINIMUM", T, 1.); col, st = fire(t, T, .62)
    # sun state, made to be fallen into: three sizes of granules with dark lanes, torn dark cracks with bright lips, spots, fibres that follow the flow, bright faculae
    q = t.v("ADD", p, t.v("SCALE", t.xyz(fine, flow, vein), .05)); ed = lambda sc_, w_, a_: t.ramp(t.voro(q, sc_, "DISTANCE_TO_EDGE", w=t.mul(time, w_)), 0., a_)
    g1, g2 = ed(11., .10, .16), ed(34., .32, .20); g3 = t.voro(q, 105., "F1", w=t.mul(time, .8))
    rid = lambda sc_, det, w_, off_: t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(t.v("ADD", p, (off_, 0., 0.)), sc_, det, .60, dist=1.5, w=t.mul(time, w_)), 2., -1.))
    ca, cb = rid(2.3, 7, .030, 0.), rid(6.5, 6, .050, 7.); where = t.ramp(t.noise(p, 1.7, 3, .55, w=t.mul(time, .025)), .40, .58)
    crk = t.m("MAXIMUM", t.mul(t.m("EXPONENT", t.mul(ca, -34.)), t.add(.25, t.mul(where, .75))), t.mul(t.m("EXPONENT", t.mul(cb, -30.)), where, .85)); lip = t.m("MAXIMUM", t.m("EXPONENT", t.mul(ca, -9.)), t.mul(t.m("EXPONENT", t.mul(cb, -10.)), where))
    fib = t.noise(t.v("ADD", t.v("SCALE", p, 5.), t.v("SCALE", t.xyz(flow, broad, vein), 9.)), 5.5, 6, .68, dist=2.2, w=t.mul(time, .16))
    sn = t.noise(p, 2.7, 2, .5, dist=.3, w=t.mul(time, .012)); umb, pen = t.ramp(sn, .285, .255), t.ramp(sn, .335, .275)
    G = t.add(.16, t.mul(g1, .17), t.mul(g2, .20), t.mul(t.m("SUBTRACT", .55, g3), .22), t.mul(fib, .42), t.mul(t.m("SUBTRACT", flow, .5), .75), t.mul(lip, .17)); G = t.mul(G, t.m("SUBTRACT", 1., t.mul(crk, .90)), t.m("SUBTRACT", 1., t.mul(pen, .42)), t.m("SUBTRACT", 1., t.mul(umb, .62)))
    rr = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(t.v("ADD", p, (31., 4., 0.)), 1.45, 7, .58, dist=1.1, w=t.mul(time, .02)), 2., -1.)); few = t.ramp(t.noise(t.v("ADD", p, (0., 17., 3.)), 1.25, 3, .5, w=t.mul(time, .02)), .51, .61)
    wid = t.add(9., t.mul(fine, 30.)); rift = t.mul(t.m("EXPONENT", t.mul(rr, wid, -1.)), few); bank = t.mul(t.m("EXPONENT", t.mul(rr, -8.5)), few)        # a few great rifts: white-gold deep down, dark torn banks either side
    G = t.add(t.mul(G, t.m("SUBTRACT", 1., t.mul(bank, .72))), t.mul(t.m("POWER", rift, 1.4), t.add(.62, t.mul(fib, .55))))
    G = t.m("MINIMUM", t.m("MAXIMUM", G, 0.), 1.); r = t.n("ValToRGB"); e = r.color_ramp; [e.elements.new(x) for x in (.2, .4, .6, .8)]
    for x, (pp, cc) in zip(e.elements, [(0., (.030, .0012, .0001)), (.20, (.30, .024, .0010)), (.40, (.88, .165, .006)), (.58, (1., .40, .020)), (.78, (1., .64, .075)), (1., (1., .84, .30))]): x.position = pp; x.color = (*cc, 1)
    t.l(G, r.inputs[0]); s2 = t.mul(t.val("SUN_GAIN", .50), t.add(.42, t.mul(t.m("POWER", G, 2.6), 8.5)))
    col = t.mix(heat, t.v("SCALE", col, t.mul(st, t.m("POWER", t.m("SUBTRACT", 1., heat), 1.5))), t.v("SCALE", r.outputs[0], s2)); st = 1.
    lw = t.n("LayerWeight"); lw.inputs[0].default_value = .3
    limb = t.add(t.m("SUBTRACT", 1., t.mul(t.m("POWER", lw.outputs["Facing"], 2.), heat, .55)), t.mul(t.m("POWER", lw.outputs["Facing"], 9.), heat, .9))         # limb darkening once it is a star
    crust = t.mix(fine, (.006, .005, .005), (.038, .030, .026))
    nor = t.bump(t.add(t.mul(fine, .012), t.mul(t.noise(p, 60., 4, .65), .004)), 45.)
    b = t.bsdf(Base_Color=crust, Roughness=t.add(.45, t.mul(fine, .4)), Normal=nor, Emission_Color=col, Emission_Strength=t.mul(limb, t.m("SUBTRACT", 1., t.mul(t.n("NewGeometry").outputs["Backfacing"], .945))))
    back = t.n("NewGeometry").outputs["Backfacing"]; ei = t.n("Emission"); t.l(t.v("MULTIPLY", col, (.115, .062, .030)), ei.inputs[0]); mx = t.mixs(back, b, ei.outputs[0])      # from inside only its own glow: the lamp in the middle would wash it out
    t.out(mx); m.cycles.emission_sampling = "NONE"
    return m


z = np.load(os.path.join(H, "cache", "core.npz"))
ob = W._mesh("WS_CORE_BODY", z["v"], z["f"], c, [surface()], dict(c1=z["c1"], c2=z["c2"], hot=z["hot"]))
ob.shape_key_add(name="crust"); kb = ob.shape_key_add(name="calm"); v_ = z["v"].astype(np.float64); r_ = np.linalg.norm(v_, axis=1, keepdims=True); kb.data.foreach_set("co", (v_ / r_ * (R + (r_ - R) * .16)).astype(np.float32).ravel()); ob.data.shape_keys.name = "WS_CORE_KEYS"      # calm 1 = smooth ball: a star has no crust
ob.visible_shadow = ob.visible_diffuse = False
ob.rotation_euler = (.35, .1, 0)
d = ob.driver_add("rotation_euler", 2).driver; d.expression = "frame*0.0034906585"                 # exactly one turn in 1800 frames

# corona: an analytic glow around the ball, streamers move outwards. Works from inside too
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=R * 2.3); cor = bpy.context.object; cor.name = "WS_CORE_CORONA"; ws.link(cor, c)
for q in cor.data.polygons: q.use_smooth = True
m, t = material("WS_CORE_CORONA"); P = t.n("TexCoord").outputs["Object"]; heat = t.val("HEAT", 0.); time = t.time()
I = t.n("VectorTransform", vector_type="VECTOR", convert_from="WORLD", convert_to="OBJECT"); t.l(t.n("NewGeometry").outputs["Incoming"], I.inputs[0]); I = t.v("NORMALIZE", I.outputs[0])
b = t.v("LENGTH", t.v("CROSS_PRODUCT", P, I)); Q = t.v("NORMALIZE", t.v("SUBTRACT", P, t.v("SCALE", I, t.v("DOT_PRODUCT", P, I))))
r = t.m("DIVIDE", b, R)
st = t.noise(t.v("ADD", t.v("SCALE", Q, 4.2), t.xyz(0., 0., t.mul(t.m("SUBTRACT", r, t.mul(time, .16)), .9))), 1.6, 5, .62, dist=.7)
tongue = t.noise(t.v("ADD", t.v("SCALE", Q, 5.), t.xyz(t.mul(time, .1), 0., t.mul(t.m("SUBTRACT", r, t.mul(time, .22)), 3.4))), 1.4, 4, .6, dist=1.2)
fall = t.m("POWER", t.ramp(r, 1., 2.25, 1., 0., "LINEAR"), 3.)
near = t.m("POWER", t.ramp(r, .985, 1.34, 1., 0., "LINEAR"), 2.2)
g = t.add(t.mul(fall, t.ramp(st, .3, .72, .12, 1.), t.add(.18, t.mul(heat, .55))), t.mul(near, t.ramp(tongue, .38, .66), t.add(1.6, t.mul(heat, -.75))))
g = t.mul(g, t.ramp(r, .95, 1.0), .5)                                            # the front and back halves each add half
em = t.n("Emission"); t.l(t.mix(t.ramp(r, 1., 1.5), t.mix(heat, (1., .42, .10), (1., .40, .065)), (1., .13, .015)), em.inputs[0]); t.l(g, em.inputs[1])
t.out(t.adds(t.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"; cor.data.materials.append(m)
cor.visible_shadow = cor.visible_diffuse = cor.visible_glossy = False

# prominences: braided arches of fire standing on the limb
g_ = np.random.default_rng(4); m, t = material("WS_CORE_ARCH"); uv = t.sep(t.n("UVMap").outputs[0]); lw = t.n("LayerWeight"); lw.inputs[0].default_value = .5
n = t.noise(t.xyz(t.m("SUBTRACT", t.mul(uv[0], 7.), t.mul(t.time(), .5)), t.mul(uv[1], 2.), t.attr("seed")), 1.7, 4, .6, dist=.7)
al = t.mul(t.m("POWER", t.m("SUBTRACT", 1., lw.outputs["Facing"]), 2.4), t.ramp(n, .40, .74)); col, s_ = fire(t, t.add(.46, t.mul(n, .42)))
em = t.n("Emission"); t.l(col, em.inputs[0]); t.l(t.mul(s_, al, .75), em.inputs[1]); t.out(t.adds(t.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"
co, fa, uvs, sd = [], [], [], []; NU, NV = 56, 6
reg = g_.normal(size=(9, 3)); reg /= np.linalg.norm(reg, axis=1)[:, None]                 # active regions: loops stand in groups
for a in range(96):
    hero = a < 22; d0 = reg[g_.integers(9)] + g_.normal(size=3) * (.30 if hero else .22) if a < 84 else g_.normal(size=3); d0 /= np.linalg.norm(d0); s1 = np.cross(d0, g_.normal(size=3)); s1 /= np.linalg.norm(s1); s2 = np.cross(d0, s1)
    sp, hh, tw = (g_.uniform(.13, .30), g_.uniform(9, 21), g_.uniform(-1.1, 1.1)) if hero else (g_.uniform(.035, .13), g_.uniform(1.8, 7.5), g_.uniform(-.6, .6)); nb = int(g_.integers(12, 19)) if hero else 7
    for br in range(nb):
        u = np.linspace(0, 1, NU); an = (u - .5) * 2 * sp * g_.uniform(.88, 1.1); ph = g_.uniform(0, 6.28); w_ = (br - (nb - 1) / 2) / nb
        pt = d0[None] * np.cos(an)[:, None] + s1[None] * np.sin(an)[:, None] + s2[None] * ((tw * .12 * (u - .5) * 2 + w_ * sp * g_.uniform(.5, 1.0)) * (.25 + np.sin(u * np.pi)) + .006 * np.sin(u * 9 + ph))[:, None]; pt /= np.linalg.norm(pt, axis=1)[:, None]
        pt = pt * (R - 1.8 + hh * np.sin(u * np.pi) ** .75 * (g_.uniform(.45, 1.05) + .05 * np.sin(u * 7 + ph)))[:, None]
        T_ = np.gradient(pt, axis=0); T_ /= np.linalg.norm(T_, axis=1)[:, None]; B = np.cross(T_, s2); B /= np.linalg.norm(B, axis=1)[:, None]; N_ = np.cross(T_, B)
        rad = (.035 + .13 * g_.random() ** 2) * (1 + 1.8 * np.abs(u - .5)) * (hh / 11) ** .5; v = np.linspace(0, 2 * np.pi, NV)
        b0 = sum(len(x) for x in co); co.append((pt[:, None] + rad[:, None, None] * (np.cos(v)[None, :, None] * B[:, None] + np.sin(v)[None, :, None] * N_[:, None])).reshape(-1, 3))
        fa.append(W._grid(NU, NV) + b0); uvs.append(np.stack(np.meshgrid(u, np.linspace(0, 1, NV), indexing="ij"), -1).reshape(-1, 2)); sd.append(np.full(NU * NV, a * 3.7 + br))
ar = W._mesh("WS_CORE_ARCHES", np.vstack(co), np.vstack(fa), c, [m], dict(seed=np.concatenate(sd)), np.vstack(uvs)); ar.visible_shadow = ar.visible_diffuse = ar.visible_glossy = False; ar.parent = ob

m, t = material("WS_CORE_INNER"); P = t.v("NORMALIZE", t.n("TexCoord").outputs["Object"]); time = t.time(); k_ = t.n("ObjectInfo").outputs["Object Index"]
fl = t.noise(t.v("ADD", t.v("SCALE", P, 1.5), t.xyz(k_, t.mul(time, .25), 0.)), 1.3, 7, .58, dist=2.4); a_ = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", fl, 2., -1.)); f_ = t.mul(t.m("EXPONENT", t.mul(a_, -26.)), t.ramp(t.noise(t.v("ADD", P, t.xyz(k_, 3., 0.)), 1.4, 2), .42, .66), 1.6)
em = t.n("Emission"); t.l(t.mix(t.ramp(f_, 0., 1.6), (1., .16, .01), (1., .62, .14)), em.inputs[0]); t.l(t.mul(f_, .42), em.inputs[1]); t.out(t.adds(t.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"
# the white-hot heart we fall towards: a boiling ball without a hard edge, streamers of fire around it, gold to deep orange outwards
mh, t = material("WS_CORE_HEART"); lw = t.n("LayerWeight"); lw.inputs[0].default_value = .5; P = t.v("NORMALIZE", t.n("TexCoord").outputs["Object"]); time = t.time(); fc = t.m("SUBTRACT", 1., lw.outputs["Facing"])
n1 = t.noise(t.v("ADD", t.v("SCALE", P, 2.6), t.xyz(0., 0., t.mul(time, .35))), 1.5, 6, .60, dist=1.6); n2 = t.m("ABSOLUTE", t.m("MULTIPLY_ADD", t.noise(t.v("ADD", t.v("SCALE", P, 4.4), t.xyz(t.mul(time, .3), 5., 0.)), 1.7, 6, .62, dist=2.0), 2., -1.))
x = t.add(fc, t.mul(t.m("SUBTRACT", n1, .5), .85), t.mul(t.m("SUBTRACT", .22, n2), .55)); x = t.mul(t.ramp(x, .30, 1.02), t.ramp(fc, .06, .42))
r = t.n("ValToRGB"); e = r.color_ramp; [e.elements.new(q) for q in (.3, .55, .8)]
for q, (pp, cc) in zip(e.elements, [(0., (.85, .075, .003)), (.30, (1., .20, .012)), (.55, (1., .42, .055)), (.80, (1., .64, .19)), (1., (1., .80, .42))]): q.position = pp; q.color = (*cc, 1)
t.l(x, r.inputs[0]); em = t.n("Emission"); t.l(r.outputs[0], em.inputs[0]); t.l(t.add(t.mul(x, .55), t.mul(t.m("POWER", x, 3.2), 2.3)), em.inputs[1]); t.out(t.adds(t.n("BsdfTransparent").outputs[0], em.outputs[0])); mh.cycles.emission_sampling = "NONE"
for i, k in enumerate((.80, .58, .38, .44)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=R * k); o = bpy.context.object; o.name = f"WS_CORE_INNER{i}"; o.pass_index = i * 5 + 1; ws.link(o, c); o.data.materials.append(mh if i == 3 else m); o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    for q in o.data.polygons: q.use_smooth = True

# the light it gives: one round lamp instead of a noisy glowing mesh
L = bpy.data.lights.new("WS_CORE_LIGHT", "POINT"); L.energy, L.color, L.shadow_soft_size = 2.4e7, (1., .40, .11), R * .92
lo = bpy.data.objects.new("WS_CORE_LIGHT", L); c.objects.link(lo); lo.visible_camera = lo.visible_glossy = False

# embers: rise from the ball, wander, cool down and go out. Separate collection, stays upright and unscaled
e = bpy.data.collections.new("WS_EMBERS"); sc.collection.children.link(e); g = np.random.default_rng(9); n = 5200; ra, rb, rc = g.random((3, n))
eb = W._mesh("WS_EMBERS", np.column_stack([ra, rb, rc]), np.zeros((0, 4), np.int32), e, attrs=dict(ra=ra, rb=rb, rc=rc))
G = bpy.data.node_groups.new("WS_EMBERS", "GeometryNodeTree"); G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
t = NT(G); i, o = t.n("NodeGroupInput").outputs, t.n("NodeGroupOutput"); s = []
for q in ("ra", "rb", "rc"): r = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); r.inputs["Name"].default_value = q; s.append(r.outputs[0])
sec = t.n("GeometryNodeInputSceneTime").outputs["Seconds"]
per = t.m("DIVIDE", 60., t.m("ROUND", t.add(3., t.mul(s[2], 5.)))); life = t.m("FRACT", t.add(t.m("DIVIDE", sec, per), s[1]))
hgt = t.mul(t.m("POWER", life, .85), t.add(90., t.mul(t.m("FRACT", t.mul(s[2], 9.7)), 330.))); an = t.add(t.mul(s[0], 6.2832), t.mul(life, 2.2)); rad = t.add(t.mul(t.m("SQRT", t.m("FRACT", t.mul(s[0], 37.3))), 36.), t.mul(t.m("POWER", life, .7), t.m("FRACT", t.mul(s[1], 53.1)), 75.))
q0 = t.xyz(t.mul(s[0], 90.), t.mul(s[1], 90.), t.add(t.mul(life, 7.), t.mul(s[2], 50.))); nz = t.n("ShaderNodeTexNoise"); t.l(q0, nz.inputs["Vector"]); nz.inputs["Scale"].default_value = .6
wob = t.v("SCALE", t.v("SUBTRACT", nz.outputs[1], (.5, .5, .5)), t.mul(life, 130.))
pos = t.v("ADD", t.xyz(t.mul(t.m("COSINE", an), rad), t.mul(t.m("SINE", an), rad), t.add(hgt, 22.)), wob)
cp = t.n("GeometryNodeSetPosition"); t.l(i[0], cp.inputs["Geometry"]); t.l(pos, cp.inputs["Position"])
ic = t.n("GeometryNodeMeshIcoSphere"); ic.inputs["Subdivisions"].default_value = 1
sz = t.mul(t.add(.022, t.mul(t.m("POWER", t.m("FRACT", t.mul(s[0], 71.7)), 12.), .15)), t.ramp(life, 0., .05), t.ramp(life, 1., .55, 0., 1.))
ip = t.n("GeometryNodeInstanceOnPoints"); t.l(cp.outputs[0], ip.inputs["Points"]); t.l(ic.outputs[0], ip.inputs["Instance"]); t.l(t.xyz(sz, sz, t.mul(sz, 1.5)), ip.inputs["Scale"])
sa = t.n("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="INSTANCE"); sa.inputs["Name"].default_value = "life"; t.l(ip.outputs[0], sa.inputs["Geometry"]); t.l(life, sa.inputs["Value"])
m, q = material("WS_EMBER"); lf = q.n("Attribute", attribute_name="life", attribute_type="INSTANCER").outputs["Fac"]; em = q.n("Emission"); q.l(q.mix(lf, (1., .55, .16), (1., .10, .01)), em.inputs[0]); q.l(q.ramp(lf, 0., 1., 16., 3.), em.inputs[1]); q.out(em.outputs[0]); m.cycles.emission_sampling = "NONE"
sm = t.n("GeometryNodeSetMaterial"); sm.inputs["Material"].default_value = m; t.l(sa.outputs[0], sm.inputs[0]); t.l(sm.outputs[0], o.inputs[0]); eb.modifiers.new("embers", "NODES").node_group = G
eb.visible_shadow = eb.visible_diffuse = False
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "core.blend"), compress=True); print("CORE", os.path.getsize(os.path.join(H, "core.blend")) >> 20, "MB", len(ob.data.polygons))
