"""KALEIDO materials that need more than a colour."""
import bpy
from math import *
from kl_util import NT
def new(name): m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); b = t.n("ShaderNodeBsdfPrincipled"); t.t.links.new(b.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m, t, o, b.inputs
def pos(t): c = t.n("ShaderNodeTexCoord").outputs["Object"]; s = t.n("ShaderNodeSeparateXYZ", i={0: c}); return c, s.outputs[0], s.outputs[1], s.outputs[2]
def bump(t, h, d, k=1.): return t.n("ShaderNodeBump", i={"Height": h, "Distance": d, "Strength": k}).outputs[0]
def metal(name, col, rough):
    """old polished clock metal: turned rings, fine scratches, dark patina in the hollows"""
    m, t, o, I = new(name); c, x, y, z = pos(t); r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", x, x), t.math("MULTIPLY", y, y))); ring = t.noise(t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", r, 14.), 1: 0., 2: 0.}).outputs[0], 1., 3.); n = t.noise(c, .9, 5.); f = t.noise(c, 6., 4.)
    t.set(I["Base Color"], t.mix(t.ramp(n, .50, .74, 0, .75), t.mix(t.ramp(f, .3, .7), (*col, 1), (*[q*.72 for q in col], 1)), (*[q*.22 for q in col], 1))); I["Metallic"].default_value = 1.
    t.set(I["Roughness"], t.math("ADD", rough-.06, t.math("ADD", t.math("MULTIPLY", ring, .12), t.math("MULTIPLY", t.ramp(n, .5, .74), .25)))); t.set(I["Normal"], bump(t, t.math("ADD", ring, t.math("MULTIPLY", f, .6)), .02, .5)); return m
def whale():
    """humpback fluke: dark wet slate and deep teal, fine scars, barnacle spots, a thin line of foam along the trailing edge (white fields looked like torn paper at phone size)"""
    m, t, o, I = new("whale"); c, x, y, z = pos(t); q = t.math("DIVIDE", t.math("ABSOLUTE", x), 10.5); P = lambda a, k: t.math("POWER", a, k)
    le = t.math("ADD", -1.2, t.math("ADD", t.math("MULTIPLY", P(q, 1.35), 5.6), t.math("MULTIPLY", P(q, 4.), 1.6))); te = t.math("ADD", 4.6, t.math("ADD", t.math("MULTIPLY", t.math("SINE", t.math("MULTIPLY", t.math("MINIMUM", q, .75), pi/.75)), .9), t.math("MULTIPLY", P(q, 1.6), 2.35)))
    v = t.math("DIVIDE", t.math("SUBTRACT", y, le), t.math("MAXIMUM", t.math("SUBTRACT", te, le), .2)); n = t.math("SUBTRACT", t.noise(c, .55, 5., .65), .5); fine = t.noise(c, 5., 4.); w = t.math("ADD", v, t.math("MULTIPLY", n, .9))
    k = t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(w, .16, .30), t.ramp(w, .92, .76)), t.math("MULTIPLY", t.ramp(t.math("ADD", q, t.math("MULTIPLY", n, .3)), .06, .15), t.ramp(t.math("ADD", q, t.math("MULTIPLY", n, .3)), .97, .86)))
    st = t.noise(t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: c, 1: (1.2, .10, 1.)}).outputs[0], 5., 3.); k = t.math("MULTIPLY", k, t.ramp(st, .66, .58, .25, 1.)); sc = t.ramp(t.noise(t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: c, 1: (.25, 2.2, 1.)}).outputs[0], 4., 2.), .69, .73)
    vo = t.n("ShaderNodeTexVoronoi", i={"Vector": c, "Scale": 1.1}); sp = t.math("MULTIPLY", t.ramp(vo.outputs[0], .13, .09), t.math("GREATER_THAN", t.n("ShaderNodeSeparateXYZ", i={0: vo.outputs["Color"]}).outputs[0], .72))
    b = t.mix(k, t.mix(t.ramp(fine, .3, .75), (.010, .014, .020, 1), (.030, .040, .052, 1)), t.mix(fine, (.012, .060, .090, 1), (.040, .165, .200, 1))); edge = t.math("MULTIPLY", t.ramp(t.math("ADD", v, t.math("MULTIPLY", n, .10)), .90, .955), t.ramp(fine, .30, .55, .35, 1.)); b = t.mix(t.math("MULTIPLY", edge, .85), b, (.55, .80, .78, 1)); b = t.mix(t.math("MULTIPLY", sc, .45), b, (.30, .42, .45, 1)); b = t.mix(sp, b, (.55, .50, .42, 1))
    t.set(I["Base Color"], b); I["Roughness"].default_value = .45; I["Coat Weight"].default_value = .55; I["Coat Roughness"].default_value = .24; t.set(I["Normal"], bump(t, t.math("ADD", t.math("MULTIPLY", st, .5), t.math("ADD", t.math("MULTIPLY", fine, .4), t.math("MULTIPLY", sp, 1.2))), .05, .6)); return m
def petal():
    """cherry petal: deep rose at the heart, almost white edge, veins, light shines through"""
    m, t, o, I = new("petal"); c, x, y, z = pos(t); u = t.n("ShaderNodeAttribute", attribute_name="KLr").outputs["Fac"]; a = t.math("ARCTAN2", y, x)
    vein = t.noise(t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", a, 11.), 1: t.math("MULTIPLY", u, .8), 2: 0.}).outputs[0], 1.6, 3.); cr = t.n("ShaderNodeValToRGB", i={0: t.math("ADD", u, t.math("MULTIPLY", t.math("SUBTRACT", vein, .5), .16))}); el = cr.color_ramp.elements
    for i, (p, q) in enumerate([(0., (.62, .02, .14)), (.26, (.86, .13, .32)), (.62, (.96, .42, .58)), (1., (1., .74, .80))]): e = el[i] if i < 2 else el.new(p); e.position = p; e.color = (*q, 1)
    t.set(I["Base Color"], cr.outputs[0]); I["Roughness"].default_value = .42; I["Specular IOR Level"].default_value = .3; t.set(I["Normal"], bump(t, vein, .04, .5)); t.set(I["Emission Color"], cr.outputs[0]); I["Emission Strength"].default_value = .06
    b = next(n for n in t.t.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"); tr = t.n("ShaderNodeBsdfTranslucent", i={0: t.hsv(cr.outputs[0], .5, 1.15, 1.)}); mx = t.n("ShaderNodeMixShader", i={0: .45}); t.t.links.new(b.outputs[0], mx.inputs[1]); t.t.links.new(tr.outputs[0], mx.inputs[2]); t.t.links.new(mx.outputs[0], o.inputs[0]); return m
def paper(name, col, k):
    """lantern paper over a flame: hot low centre, darker rim and ribs"""
    m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); c, x, y, z = pos(t); lw = t.n("ShaderNodeLayerWeight", i={0: .5}).outputs["Facing"]; core = t.math("POWER", t.math("SUBTRACT", 1., lw), 1.6); rib = t.math("ADD", .55, t.math("MULTIPLY", t.math("ABSOLUTE", t.math("SINE", t.math("MULTIPLY", t.math("ARCCOSINE", t.math("MULTIPLY", z, 1.45)), 16.))), .45)); f = t.noise(c, 4., 3.)
    hot = t.mix(core, (*[q*.55 for q in col], 1), (1., min(1, col[1]*2.6+.05), col[2]*3.+.02, 1)); e = t.n("ShaderNodeEmission", i={0: hot, 1: t.math("MULTIPLY", t.math("MULTIPLY", t.math("ADD", .18, core), rib), t.math("MULTIPLY", t.ramp(f, .2, .8, .75, 1.1), k))}); g = t.n("ShaderNodeBsdfGlossy", i={0: (.04, .04, .04, 1), "Roughness": .35}); ad = t.n("ShaderNodeAddShader"); t.t.links.new(e.outputs[0], ad.inputs[0]); t.t.links.new(g.outputs[0], ad.inputs[1]); t.t.links.new(ad.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def stone(eld):
    """wet quay stone (Poly Haven, CC0)"""
    import os
    m, t, o, I = new("stone"); c, x, y, z = pos(t); a = "castle_wall_slates"; d = os.path.join(eld, "downloads", "polyhaven", a)
    fs = [os.path.join(r, f) for r, _, F in os.walk(d) for f in F if f.endswith(".jpg")]; pick = lambda k: next((f for f in sorted(fs) if k in f), None); dn, nn = pick("_diff"), pick("_nor_gl")
    def tex(f, data):
        im = bpy.data.images.load(f, check_existing=True); 
        if data: im.colorspace_settings.name = "Non-Color"
        n = t.n("ShaderNodeTexImage", image=im, i={"Vector": t.n("ShaderNodeMapping", i={"Vector": c, "Scale": (.28, .28, .28)}).outputs[0]}); n.projection = "BOX"; n.projection_blend = .2; return n.outputs[0]
    col = tex(dn, False); wet = t.ramp(t.noise(c, .35, 4.), .42, .60); t.set(I["Base Color"], t.mix(1., col, t.mix(wet, (.62, .56, .50, 1), (.26, .25, .27, 1)), "MULTIPLY")); t.set(I["Roughness"], t.math("SUBTRACT", .72, t.math("MULTIPLY", wet, .56))); t.set(I["Normal"], bump(t, t.n("ShaderNodeRGBToBW", i={0: col}).outputs[0], .06, .8)); return m

def water_light(t, vec, sc, deep, mid, hi):
    """light inside water: two caustic nets that wander (drive the returned value node), deep colour between them"""
    w = t.n("ShaderNodeValue"); w.name = "time"; nets = []
    warp = t.n("ShaderNodeVectorMath", operation="ADD", i={0: vec, 1: t.n("ShaderNodeVectorMath", operation="SCALE", i={0: t.n("ShaderNodeTexNoise", i={"Vector": vec, "Scale": sc*1.3, "Detail": 2.}).outputs["Color"], "Scale": 1.1/sc}).outputs[0]}).outputs[0]
    for k, (q, o) in enumerate(((1., 0.), (2.3, 7.))):
        v = t.n("ShaderNodeTexVoronoi", voronoi_dimensions="4D", feature="DISTANCE_TO_EDGE", i={"Vector": warp, "Scale": sc*q}); t.set(v.inputs["W"], t.math("ADD", t.math("MULTIPLY", w.outputs[0], (1., 1.4)[k]), o)); nets.append(t.math("POWER", t.ramp(v.outputs[0], (.16, .13)[k], 0.), 3.))
    n = t.noise(vec, sc*.7, 3.); c = t.mix(t.ramp(n, .3, .75), (*deep, 1), (*mid, 1)); k = t.math("ADD", t.math("MULTIPLY", nets[0], .75), t.math("MULTIPLY", nets[1], .35)); return t.mix(k, c, (*hi, 1)), w.name
def brocade():
    """red silk with a woven gold lattice and flowers"""
    m, t, o, I = new("cloth"); c, x, y, z = pos(t); a = t.math("MULTIPLY", t.math("ARCTAN2", t.math("SUBTRACT", z, .3), x), 1.4); fx = t.math("DIVIDE", t.math("PINGPONG", t.math("ADD", a, 20.), .28), .28); fy = t.math("DIVIDE", t.math("PINGPONG", t.math("ADD", y, 20.), .36), .36); d = t.math("ADD", fx, fy)
    g = t.math("MAXIMUM", t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", d, 1.)), .14, .08), t.math("MAXIMUM", t.ramp(d, .34, .28), t.ramp(d, 1.66, 1.72))); w = t.math("MULTIPLY", t.math("SINE", t.math("MULTIPLY", a, 160.)), t.math("SINE", t.math("MULTIPLY", y, 160.)))
    t.set(I["Base Color"], t.mix(g, (.50, .006, .012, 1), (.95, .55, .14, 1))); t.set(I["Metallic"], t.math("MULTIPLY", g, .9)); t.set(I["Roughness"], t.mix(g, (.45, .45, .45, 1), (.25, .25, .25, 1))); t.set(I["Normal"], bump(t, t.math("ADD", t.math("MULTIPLY", w, .2), g), .02, .5)); t.set(I["Emission Color"], t.mix(g, (.5, .006, .01, 1), (1., .4, .06, 1))); I["Emission Strength"].default_value = .22; return m

def neon(name, edge, core, k=1.):
    """gas tube: bright coloured heart, deep saturated glass towards the edge"""
    m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); f = t.math("POWER", t.math("SUBTRACT", 1., t.n("ShaderNodeLayerWeight", i={0: .5}).outputs["Facing"]), 2.2)
    e = t.n("ShaderNodeEmission", i={0: t.mix(t.ramp(f, .25, .95), (*edge, 1), (*core, 1)), 1: t.math("MULTIPLY", t.ramp(f, .0, 1., .75, 3.6), k)}); g = t.n("ShaderNodeBsdfGlossy", i={0: (.04, .04, .04, 1), "Roughness": .05}); ad = t.n("ShaderNodeAddShader"); t.t.links.new(e.outputs[0], ad.inputs[0]); t.t.links.new(g.outputs[0], ad.inputs[1]); t.t.links.new(ad.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m

def far(name, lo, hi):
    """mountain in evening light: dark violet flanks, glowing where the slope looks at the low sun in the middle, never black"""
    m, t, o, I = new(name); N = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeNewGeometry").outputs["Normal"]}); P = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeNewGeometry").outputs["Position"]})
    side = t.math("MULTIPLY", N.outputs[0], t.math("SIGN", t.math("MULTIPLY", P.outputs[0], -1.))); k = t.math("ADD", t.ramp(side, -.05, .55), t.math("MULTIPLY", t.ramp(P.outputs[2], 0., 70.), .25)); k = t.math("MULTIPLY", k, t.ramp(t.noise(t.n("ShaderNodeNewGeometry").outputs["Position"], .05, 6.), .25, .7, .6, 1.2))
    t.set(I["Base Color"], (0., 0., 0., 1)); I["Specular IOR Level"].default_value = 0.; t.set(I["Emission Color"], t.mix(k, (*lo, 1), (*hi, 1))); I["Emission Strength"].default_value = 1.; return m

def jewel_town(fac):
    """turns the borrowed house materials into this town's own: walls of glazed mosaic, painted and gilded beams, honey stone. Call it after the lotus has taken its copies"""
    G = bpy.data.materials
    def tree(n): t = NT.__new__(NT); t.t = G["houses_%s_mat" % n].node_tree; b = next(q for q in t.t.nodes if q.bl_idname == "ShaderNodeBsdfPrincipled"); return t, b.inputs
    # ---- walls
    t, I = tree("plaster"); cr = next(n for n in t.t.nodes if n.bl_idname == "ShaderNodeValToRGB" and len(n.color_ramp.elements) == 12)
    for i, c in enumerate(fac): cr.color_ramp.elements[i].color = (*c, 1)
    old = I["Base Color"].links[0].from_socket; oa = t.n("ShaderNodeObjectInfo").outputs["Alpha"]; h1, h2 = t.math("FRACT", t.math("MULTIPLY", oa, 131.7)), t.math("FRACT", t.math("MULTIPLY", oa, 57.3)); uv = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]}); u, v = uv.outputs[0], uv.outputs[1]
    S = 1.80; pu, pv = [t.math("DIVIDE", t.math("PINGPONG", t.math("ADD", q, 40.), S/2), S/2) for q in (u, v)]; di = t.math("ADD", pu, pv); mxx, mnn = t.math("MAXIMUM", pu, pv), t.math("MINIMUM", pu, pv)
    star = t.math("MINIMUM", mxx, t.math("MULTIPLY", di, .7071)); d1 = t.math("SUBTRACT", star, .46); star2 = t.math("MINIMUM", t.math("SUBTRACT", 1., mnn), t.math("MULTIPLY", t.math("SUBTRACT", 2., di), .7071)); d2 = t.math("SUBTRACT", star2, .30); band = t.math("ABSOLUTE", t.math("SUBTRACT", t.math("MAXIMUM", pu, pv), .94))
    in1, in2 = t.math("LESS_THAN", d1, 0.), t.math("LESS_THAN", d2, 0.); core = t.math("LESS_THAN", star, .19)
    st = .1625; cu, cv = t.math("FLOOR", t.math("DIVIDE", u, st)), t.math("FLOOR", t.math("DIVIDE", v, st)); wn = t.n("ShaderNodeTexWhiteNoise", noise_dimensions="2D", i={"Vector": t.n("ShaderNodeCombineXYZ", i={0: cu, 1: cv}).outputs[0]}).outputs["Value"]
    grout = t.math("MINIMUM", t.math("PINGPONG", t.math("ADD", u, 40.), st/2), t.math("PINGPONG", t.math("ADD", v, 40.), st/2)); line = t.math("MAXIMUM", t.ramp(grout, .010, .004), t.math("MAXIMUM", t.ramp(t.math("ABSOLUTE", d1), .035, .015), t.ramp(t.math("ABSOLUTE", d2), .035, .015)))
    a1 = t.mix(t.math("GREATER_THAN", h1, .5), (.80, .48, .12, 1), (.02, .10, .42, 1)); a2 = t.mix(t.math("GREATER_THAN", h2, .5), (.95, .46, .07, 1), (.02, .34, .34, 1))
    m_ = t.mix(in1, cr.outputs[0], a1); m_ = t.mix(core, m_, a2); m_ = t.mix(in2, m_, a2); m_ = t.hsv(m_, t.math("ADD", .48, t.math("MULTIPLY", wn, .04)), 1.08, t.math("ADD", .66, t.math("MULTIPLY", wn, .62))); m_ = t.mix(t.math("MULTIPLY", line, .80), m_, (.05, .04, .045, 1))
    c = t.mix(.86, old, m_); t.set(I["Base Color"], c); t.set(I["Roughness"], t.math("ADD", .16, t.math("ADD", t.math("MULTIPLY", wn, .14), t.math("MULTIPLY", line, .4)))); I["Coat Weight"].default_value = .5; I["Coat Roughness"].default_value = .06; I["Specular IOR Level"].default_value = .6
    tilt = t.n("ShaderNodeBump", i={"Height": t.math("ADD", t.math("MULTIPLY", wn, .35), t.math("SUBTRACT", 1., line)), "Distance": .018, "Strength": .6}); t.set(I["Normal"], tilt.outputs[0])
    # ---- beams
    for nm in ("timber", "deck"):
        t, I = tree(nm); old = I["Base Color"].links[0].from_socket; oa = t.n("ShaderNodeObjectInfo").outputs["Alpha"]; h = t.math("FRACT", t.math("MULTIPLY", oa, 91.9)); gv = t.n("ShaderNodeRGBToBW", i={0: old}).outputs[0]; w = t.ramp(gv, .02, .30, .62, 1.1); cr = t.n("ShaderNodeValToRGB", i={0: h}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements
        for i, (p, q) in enumerate(((0., (.90, .50, .13)), (.36, (.70, .55, .36)), (.62, (.012, .045, .16)), (.82, (.22, .010, .020)))): e = el[i] if i < 2 else el.new(p); e.position = p; e.color = (*q, 1)
        gold = t.math("LESS_THAN", h, .36); t.set(I["Base Color"], t.mix(1., cr.outputs[0], t.n("ShaderNodeCombineColor", i={0: w, 1: w, 2: w}).outputs[0], "MULTIPLY")); t.set(I["Metallic"], t.math("MULTIPLY", gold, .9)); t.set(I["Roughness"], t.math("SUBTRACT", .42, t.math("MULTIPLY", gold, .14))); I["Coat Weight"].default_value = .4
    # ---- stone ground floors: honey sandstone
    for nm in ("stone", "block", "brick"):
        t, I = tree(nm); old = I["Base Color"].links[0].from_socket; t.set(I["Base Color"], t.mix(1., t.hsv(old, .5, .9, 1.55), (1., .80, .56, 1), "MULTIPLY"))

def domeglaze(name, a, b_, n=16):
    """glazed dome: zigzag and diamond courses in two enamels and gold, every tile catches the light a little differently"""
    m, t, o, I = new(name); c, x, y, z = pos(t); an = t.math("MULTIPLY", t.math("ADD", t.math("DIVIDE", t.math("ARCTAN2", y, x), 2*pi), 1.), float(n)); q = t.math("DIVIDE", t.math("PINGPONG", an, .5), .5); v = t.math("MULTIPLY", z, .62); zg = t.math("ADD", v, t.math("MULTIPLY", q, .55)); k = t.math("FRACT", zg); f = t.math("FLOOR", zg)
    alt = t.math("GREATER_THAN", t.math("FRACT", t.math("MULTIPLY", f, .5)), .25); wn = t.n("ShaderNodeTexWhiteNoise", noise_dimensions="2D", i={"Vector": t.n("ShaderNodeCombineXYZ", i={0: t.math("FLOOR", t.math("MULTIPLY", an, 5.)), 1: t.math("FLOOR", t.math("MULTIPLY", z, 3.2))}).outputs[0]}).outputs["Value"]
    ln = t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", k, .5)), .40, .46); col = t.mix(alt, (*a, 1), (*b_, 1)); col = t.hsv(col, t.math("ADD", .48, t.math("MULTIPLY", wn, .04)), 1., t.math("ADD", .6, t.math("MULTIPLY", wn, .8))); t.set(I["Base Color"], t.mix(ln, col, (.95, .55, .14, 1))); t.set(I["Metallic"], t.math("MULTIPLY", ln, .95))
    t.set(I["Roughness"], t.math("ADD", .14, t.math("MULTIPLY", wn, .12))); I["Coat Weight"].default_value = .7; I["Coat Roughness"].default_value = .05; t.set(I["Normal"], bump(t, wn, .03, .35)); return m
