"""World 1 materials"""
import os
from io_geo import *
ED = r"{{EARLIER_FILM_1}}\downloads\polyhaven"; CX = r"{{EARLIER_FILM_2}}\downloads\polyhaven"; OWN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "downloads", "insideout")
WARM = (1., .40, .10); GOLD = (1., .52, .16); BLUE = (.10, .20, .42)
def img(a, k):
    n = "IO_im_%s_%s" % (a, k); im = bpy.data.images.get(n)
    if im: return im
    for d in (ED, CX, OWN):
        for q in ("2k", "1k", "4k"):
            p = os.path.join(d, a, q, "%s_%s_%s.jpg" % (a, k, q))
            if os.path.exists(p):
                im = bpy.data.images.load(p); im.name = n
                if k != "diff": im.colorspace_settings.name = "Non-Color"
                return im
    raise FileNotFoundError(a+" "+k)
def tex(g, a, k, vec): return g.N("ShaderNodeTexImage", {0: vec}, image=img(a, k)).outputs[0]
def scaled(g, vec, s): return g.v("SCALE", vec, scale=s)
def bump(g, h, dist, s=1., nrm=None): b = g.N("ShaderNodeBump", {"Height": h, "Distance": dist, "Strength": s, "Normal": nrm}); return b.outputs[0]
def paving(name, a, size, dark, pud=(.50, .60), pool=0., plaza=False):
    """wet stone: albedo darkened by water, puddles that go mirror flat, optional painted lantern pools (uv in metres)"""
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]
        if plaza:                                # round the poles the map of the ball is stretched, so the two squares use their own flat coordinates
            X, Y, Z = g.xyz(g.N("ShaderNodeTexCoord").outputs["Object"]); rr = g.m("SQRT", g.m("ADD", g.m("MULTIPLY", X, X), g.m("MULTIPLY", Y, Y))); inp = g.m("LESS_THAN", rr, 60.); uv = g.mix(inp, uv, g.vec(X, Y, 0.))
        u = scaled(g, uv, 1/size); c = tex(g, a, "diff", u); big = g.noise(uv, .11, 3.); wet = g.ramp(big, *pud)
        c = g.N("ShaderNodeHueSaturation", {"Saturation": .9, "Value": g.ramp(wet, 0, 1, dark, dark*.6), "Color": c}).outputs[0]
        if plaza:                                # a compass rose of inlaid stone and brass round each great clock
            an = g.m("DIVIDE", g.m("ADD", g.m("ARCTAN2", Y, X), math.pi), 2*math.pi/16); tri = g.m("MULTIPLY", g.m("PINGPONG", an, .5), 2.); rb = g.m("ADD", 18.8, g.m("MULTIPLY", tri, 10.6)); d = g.m("SUBTRACT", rb, rr); star = g.m("GREATER_THAN", d, 0.); half = g.m("LESS_THAN", g.m("FRACT", an), .5)
            vo = g.N("ShaderNodeTexVoronoi", {"Vector": uv, "Scale": .55}); dot = g.m("LESS_THAN", vo.outputs["Distance"], .20); ivory, rust, blue = (.34, .25, .16, 1), (.24, .085, .035, 1), (.014, .045, .13, 1); chk = g.m("LESS_THAN", g.m("FRACT", g.m("MULTIPLY", an, 3.)), .5); rim = g.m("MULTIPLY", g.m("GREATER_THAN", rr, 30.1), g.m("LESS_THAN", rr, 31.9))
            flat = g.mix(rim, g.mix(star, g.mix(dot, blue, (.30, .20, .09, 1)), g.mix(half, ivory, rust)), g.mix(chk, ivory, blue)); line = g.m("LESS_THAN", g.m("MINIMUM", g.m("MULTIPLY", g.m("ABSOLUTE", d), .55), g.m("MINIMUM", g.m("ABSOLUTE", g.m("SUBTRACT", rr, 30.1)), g.m("MINIMUM", g.m("ABSOLUTE", g.m("SUBTRACT", rr, 31.9)), g.m("ABSOLUTE", g.m("SUBTRACT", rr, 17.4))))), .13)
            ins = g.m("MULTIPLY", g.m("LESS_THAN", rr, 32.03), g.m("GREATER_THAN", rr, 17.27)); lum = g.m("MULTIPLY", g.m("ADD", .35, g.m("MULTIPLY", g.N("ShaderNodeRGBToBW", {0: tex(g, a, "diff", u)}).outputs[0], 2.2)), .85); stone_ = g.v("SCALE", g.mix(line, flat, (.95, .50, .12, 1)), scale=lum); c = g.mix(ins, c, stone_); g.put(b.inputs["Emission Color"], (1., .42, .08, 1)); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", g.m("MULTIPLY", line, ins), g.m("MULTIPLY", glow(g), .34)))
        g.put(b.inputs["Base Color"], c)
        r = g.ramp(g.noise(uv, .9, 4.), .3, .7, .10, .34); g.put(b.inputs["Roughness"], g.ramp(wet, 0, 1, r, .03))
        nm = g.N("ShaderNodeNormalMap", {"Color": tex(g, a, "nor_gl", u), "Strength": g.ramp(wet, 0, 1, 1.0, .10)}, uv_map="UVMap").outputs[0]; g.put(b.inputs["Normal"], nm)
        if pool:
            x, y, _ = g.xyz(uv); px = g.m("SUBTRACT", g.m("PINGPONG", x, 4.5), 0.); d2 = g.m("ADD", g.m("MULTIPLY", px, px), g.m("POWER", g.m("SUBTRACT", g.m("ABSOLUTE", y), 3.6), 2.)); k = g.m("DIVIDE", 1., g.m("ADD", 1.2, d2))
            g.put(b.inputs["Emission Color"], g.mix(1., g.mix(.35, c, (.5, .5, .5, 1)), (1., .30, .045, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", k, g.m("MULTIPLY", glow(g), pool)))
    return material(name, fn)
def glow_group():
    """one knob for every lit thing in the town: 1 = normal, keyed over time, with a wave of light that runs over the ball when the rain lands"""
    ng = bpy.data.node_groups.get("IO_glow")
    if ng: return ng
    ng = bpy.data.node_groups.new("IO_glow", "ShaderNodeTree"); ng.interface.new_socket("Value", in_out="OUTPUT", socket_type="NodeSocketFloat"); g = NT(ng)
    lvl = g.key("level", [(91, 1.35), (300, 1.35), (312, .85), (340, .75), (350, .85), (364, .95), (367, 2.6), (378, 2.0), (421, 1.75)])
    g.put(g.N("NodeGroupOutput").inputs[0], lvl); return ng
def glow(g): return g.N("ShaderNodeGroup", node_tree=glow_group()).outputs[0]
def emit(name, col, s, use_glow=True, real=False):
    m = bpy.data.materials.new("IO_"+name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = NT(nt); e = g.N("ShaderNodeEmission", {0: (*col, 1), 1: s})
    if use_glow: g.put(e.inputs[1], g.m("MULTIPLY", glow(g), s))
    nt.links.new(e.outputs[0], g.N("ShaderNodeOutputMaterial").inputs[0]); m.cycles.emission_sampling = "NONE"; return m
def canal_water():
    """dark water: moving chop, ring ripples when the rain lands, a bore that runs round the ball"""
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; t = g.key("t", [(0, 0.), (600, 20.)])
        w1 = g.noise(uv, .35, 3., dim="4D", w=t); w2 = g.noise(uv, 1.9, 2., dim="4D", w=g.m("MULTIPLY", t, 1.6)); h = g.m("ADD", w1, g.m("MULTIPLY", w2, .16))
        # rain rings: voronoi cells, each with its own start
        amp = g.key("rings", [(364, 0.), (366, 1.), (380, .8), (400, .25), (421, .1)]); age = g.key("age", [(364, 0.), (421, 4.5)])
        for sc, off in ((.30, 0.), (.52, 7.3)):
            v = g.N("ShaderNodeTexVoronoi", {"Vector": g.v("ADD", uv, (off, off*1.7, 0)), "Scale": sc}); d = g.m("DIVIDE", v.outputs["Distance"], sc); q = g.m("SUBTRACT", d, g.m("MULTIPLY", age, 1.5)); env = g.m("EXPONENT", g.m("MULTIPLY", g.m("MULTIPLY", q, q), -3.2))
            h = g.m("ADD", h, g.m("MULTIPLY", g.m("MULTIPLY", g.m("COSINE", g.m("MULTIPLY", q, 11.)), env), g.m("MULTIPLY", amp, .42)))
        g.put(b.inputs["Normal"], bump(g, h, .10, 1.))
        # lamps under water along both quays: the canal is a teal ring of light round the whole ball
        x, y, _ = g.xyz(uv); e = g.m("SUBTRACT", 6.6, g.m("ABSOLUTE", y)); lampx = g.m("SUBTRACT", g.m("PINGPONG", x, 3.), 0.); d2 = g.m("ADD", g.m("MULTIPLY", g.m("MULTIPLY", lampx, lampx), .35), g.m("MULTIPLY", e, e)); k = g.m("DIVIDE", 1.1, g.m("ADD", .75, d2)); ca = g.N("ShaderNodeTexVoronoi", {"Vector": g.v("ADD", uv, g.v("SCALE", g.noise(uv, .5, 2., dim="4D", w=t, color=True), scale=1.6)), "Scale": .95}, feature="DISTANCE_TO_EDGE").outputs[0]; net = g.ramp(ca, .16, .0, .25, 1.5)
        g.put(b.inputs["Emission Color"], g.mix(g.ramp(k, .05, 1.1), (.0, .20, .34, 1), (.03, .85, .72, 1))); es = g.m("MULTIPLY", g.m("ADD", g.m("MULTIPLY", k, .72), .05), g.m("MULTIPLY", net, .55)); ec = b.inputs["Emission Color"].links[0].from_socket
        # the burst sun turns the canal to liquid gold: streams of light running along it, that flow back to teal in the last act
        pat = g.noise(g.vec(g.m("MULTIPLY", x, .05), g.m("MULTIPLY", y, .16), 3.), 1., 3.); thr = g.key("gold", [(91, 1.1), (421, 1.1)]); gold = g.ramp(pat, thr, g.m("ADD", thr, .04))      # gold and teal never mix to grey: one eats into the other
        fl = g.N("ShaderNodeTexNoise", {"Vector": g.vec(g.m("ADD", g.m("MULTIPLY", x, .10), g.m("MULTIPLY", t, .35)), g.m("MULTIPLY", y, .55), 0.), "Scale": 1., "Detail": 3., "Distortion": 1.6}).outputs[0]
        vein = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", g.m("FRACT", g.m("MULTIPLY", fl, 7.)), .5)), .0, .5, 1., 0.); vein = g.m("POWER", vein, 2.6); gs = g.m("ADD", .30, g.m("MULTIPLY", vein, 1.5)); gc = g.mix(g.ramp(vein, .1, .9), (.80, .13, .004, 1), (1., .40, .035, 1))
        g.put(b.inputs["Emission Color"], g.mix(gold, ec, gc)); g.put(b.inputs["Emission Strength"], g.m("ADD", g.m("MULTIPLY", es, g.m("SUBTRACT", 1., gold)), g.m("MULTIPLY", gs, gold)))
    m = material("water", fn, Base_Color=(.004, .012, .018), Roughness=.02, IOR=1.33, Specular_IOR_Level=.5); return m
def metal(name, col, rough, dirt=.5, wet=True):
    def fn(g, out, b):
        oc = g.N("ShaderNodeTexCoord").outputs["Object"]; n = g.noise(oc, .8, 5., .62); f = g.noise(oc, 7., 3.); k = g.m("MULTIPLY", g.ramp(n, .42, .68), dirt)
        g.put(b.inputs["Base Color"], g.mix(k, (*col, 1), (col[0]*.22, col[1]*.20, col[2]*.22, 1))); g.put(b.inputs["Roughness"], g.m("ADD", rough, g.m("ADD", g.m("MULTIPLY", k, .25), g.m("MULTIPLY", f, .10)))); g.put(b.inputs["Normal"], bump(g, g.m("ADD", n, g.m("MULTIPLY", f, .2)), .03, .5))
    return material(name, fn, Metallic=1.)
def stone(name, a, size, dark, rough=.3):
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u = scaled(g, uv, 1/size); c = tex(g, a, "diff", u); n = g.noise(uv, .25, 4.)
        g.put(b.inputs["Base Color"], g.N("ShaderNodeHueSaturation", {"Saturation": .85, "Value": g.ramp(n, .3, .7, dark, dark*.6), "Color": c}).outputs[0]); g.put(b.inputs["Roughness"], g.ramp(n, .35, .65, rough, rough*.45)); g.put(b.inputs["Normal"], g.N("ShaderNodeNormalMap", {"Color": tex(g, a, "nor_gl", u), "Strength": 1.}, uv_map="UVMap").outputs[0])
    return material(name, fn)

PANES = [(0, (1., .30, .045)), (.30, (1., .20, .02)), (.50, (1., .42, .10)), (.68, (.95, .13, .015)), (.80, (1., .52, .20)), (.88, (.85, .05, .03)), (.92, (.08, .55, .20)), (.955, (.06, .26, .95)), (.985, (.6, .10, .75))]
def pane_ramp(g, f):
    cr = g.N("ShaderNodeValToRGB", {0: f}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements
    while len(el) < len(PANES): el.new(1.)
    for e, (p, c) in zip(el, PANES): e.position = p; e.color = (*c, 1)
    return cr.outputs[0]
def window_mat():
    """a lit room behind old glass: every window its own colour, lamp, curtains, shelves; about a fifth stay dark"""
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u, v, _ = g.xyz(uv); r = g.N("ShaderNodeNewGeometry").outputs["Random Per Island"]; o = g.N("ShaderNodeObjectInfo").outputs["Random"]
        w = g.N("ShaderNodeTexWhiteNoise", {0: g.vec(g.m("MULTIPLY", r, 311.), g.m("MULTIPLY", o, 97.), 0.)}, noise_dimensions="3D"); r1, r2, r3 = g.xyz(w.outputs["Color"]); r4 = w.outputs["Value"]
        col = pane_ramp(g, r1); dx = g.m("SUBTRACT", u, g.m("ADD", .3, g.m("MULTIPLY", r2, .4))); dy = g.m("SUBTRACT", v, g.m("ADD", .3, g.m("MULTIPLY", r3, .35))); lamp = g.m("DIVIDE", .10, g.m("ADD", .075, g.m("ADD", g.m("MULTIPLY", dx, dx), g.m("MULTIPLY", dy, dy))))
        edge = g.m("ABSOLUTE", g.m("SUBTRACT", u, .5)); cw = g.m("ADD", .20, g.m("MULTIPLY", r4, .28)); folds = g.m("ADD", .62, g.m("MULTIPLY", .38, g.m("SINE", g.m("MULTIPLY", u, 58.)))); cur = g.ramp(edge, cw, g.m("ADD", cw, .02)); shade = g.m("ADD", g.m("MULTIPLY", g.m("SUBTRACT", 1., cur), 1.), g.m("MULTIPLY", cur, g.m("MULTIPLY", folds, .42)))
        sh = g.m("LESS_THAN", g.m("ABSOLUTE", g.m("SUBTRACT", g.m("FRACT", g.m("MULTIPLY", v, g.m("ADD", 2.2, g.m("MULTIPLY", r2, 2.)))), .1)), .07); items = g.m("LESS_THAN", g.m("FRACT", g.m("ADD", g.m("MULTIPLY", v, g.m("ADD", 2.2, g.m("MULTIPLY", r2, 2.))), .87)), g.m("MULTIPLY", g.N("ShaderNodeTexWhiteNoise", {"W": g.m("ADD", g.m("FLOOR", g.m("MULTIPLY", u, 17.)), g.m("MULTIPLY", r, 40.))}, noise_dimensions="1D").outputs[0], .62)); dark = g.m("SUBTRACT", 1., g.m("MULTIPLY", g.m("MAXIMUM", sh, items), g.m("MULTIPLY", g.m("GREATER_THAN", r3, .45), .72)))
        s = g.m("MULTIPLY", g.m("MULTIPLY", g.m("MULTIPLY", lamp, shade), dark), g.m("MULTIPLY", g.m("GREATER_THAN", g.m("FRACT", g.m("MULTIPLY", r4, 7.7)), .20), g.m("ADD", .75, g.m("MULTIPLY", r3, 1.1))))
        # leaded diamonds: every pane its own shade, a few coloured ones, a coloured border, dark lead between them
        p1, p2 = g.m("ADD", g.m("MULTIPLY", u, 4.), g.m("MULTIPLY", v, 7.)), g.m("SUBTRACT", g.m("MULTIPLY", u, 4.), g.m("MULTIPLY", v, 7.)); lead = g.m("MINIMUM", g.m("PINGPONG", p1, .5), g.m("PINGPONG", p2, .5)); lead = g.ramp(lead, .030, .055)
        pw = g.N("ShaderNodeTexWhiteNoise", {0: g.vec(g.m("FLOOR", p1), g.m("FLOOR", p2), g.m("ADD", g.m("MULTIPLY", r, 53.), g.m("MULTIPLY", o, 19.)))}, noise_dimensions="3D"); q1, q2, q3 = g.xyz(pw.outputs["Color"])
        rim = g.m("GREATER_THAN", g.m("MAXIMUM", edge, g.m("ABSOLUTE", g.m("SUBTRACT", v, .5))), .43); stain = g.m("MAXIMUM", rim, g.m("LESS_THAN", q1, .13)); col = g.mix(stain, col, pane_ramp(g, g.m("ADD", .80, g.m("MULTIPLY", q2, .199)))); s = g.m("MULTIPLY", g.m("MULTIPLY", s, lead), g.m("ADD", .55, g.m("MULTIPLY", q3, .75)))
        g.put(b.inputs["Emission Color"], g.mix(cur, col, g.mix(.5, col, (.8, .10, .03, 1)))); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", s, glow(g)))
        n = g.noise(g.N("ShaderNodeTexCoord").outputs["Object"], 1.7, 2.); g.put(b.inputs["Normal"], bump(g, n, .05, .35))
    return material("window", fn, Base_Color=(.012, .014, .016), Roughness=.05, Specular_IOR_Level=.7)
def awning_mat():
    """striped cloth, lit from inside"""
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u, v, _ = g.xyz(uv); o = g.N("ShaderNodeObjectInfo").outputs["Random"]; st = g.m("GREATER_THAN", g.m("FRACT", g.m("MULTIPLY", u, 1.6)), .5); cr = g.N("ShaderNodeValToRGB", {0: o}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements; cols = [(0, (.62, .04, .03)), (.22, (.04, .22, .42)), (.42, (.70, .28, .03)), (.6, (.05, .30, .16)), (.78, (.42, .05, .26))]
        while len(el) < len(cols): el.new(1.)
        for e, (p, c) in zip(el, cols): e.position = p; e.color = (*c, 1)
        c = g.mix(st, cr.outputs[0], (.62, .52, .36, 1)); g.put(b.inputs["Base Color"], c); g.put(b.inputs["Emission Color"], g.mix(1., c, (1., .62, .28, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", glow(g), g.ramp(g.noise(uv, .5, 2.), .3, .7, .9, 2.4))); g.put(b.inputs["Normal"], bump(g, g.noise(uv, 60., 2.), .004, .5))
    return material("awning", fn, Roughness=.55, Coat_Weight=.3, Coat_Roughness=.2)
def goods_mat():
    def fn(g, out, b):
        r = g.N("ShaderNodeNewGeometry").outputs["Random Per Island"]; o = g.N("ShaderNodeObjectInfo").outputs["Random"]; c = g.N("ShaderNodeHueSaturation", {"Hue": g.m("FRACT", g.m("ADD", g.m("MULTIPLY", r, .55), .72)), "Saturation": 1., "Value": g.m("ADD", .5, g.m("MULTIPLY", g.m("FRACT", g.m("MULTIPLY", r, 9.)), .7)), "Color": (.65, .16, .05, 1)}).outputs[0]; g.put(b.inputs["Base Color"], c); g.put(b.inputs["Emission Color"], g.mix(1., c, (1., .5, .2, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", glow(g), 1.1))
    return material("goods", fn, Roughness=.32)

def enamel_mat():
    """deep blue fired glass with gold stars"""
    def fn(g, out, b):
        oc = g.N("ShaderNodeTexCoord").outputs["Object"]; v = g.N("ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 1.55}); st = g.m("LESS_THAN", v.outputs["Distance"], g.m("MULTIPLY", g.xyz(v.outputs["Color"])[0], .10)); n = g.noise(oc, .6, 4.)
        g.put(b.inputs["Base Color"], g.mix(st, g.mix(g.ramp(n, .3, .7), (.004, .018, .085, 1), (.010, .055, .20, 1)), (1., .62, .2, 1))); g.put(b.inputs["Metallic"], st); g.put(b.inputs["Emission Color"], (.02, .10, .42, 1)); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", g.m("MULTIPLY", glow(g), .55), g.key("face", [(91, 3.6), (142, 3.6), (157, 1.), (421, 1.)]))); g.put(b.inputs["Normal"], bump(g, g.noise(oc, 2.2, 3.), .02, .3))
    return material("enamel", fn, Roughness=.12, Coat_Weight=1., Coat_Roughness=.04)
