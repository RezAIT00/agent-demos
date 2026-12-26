"""Night market: stalls with real goods (market kit of an earlier film: Poly Haven CC0 scans + our own meshes), storm lanterns along the kerb, stone sills over the paving seams"""
import bpy, math, random
import numpy as np
from io_geo import *
import io_mats as M
from io_props import paper_ball, WOOD, IRON, AWNING, GOODS, PAPER
KIT = r"{{EARLIER_FILM_1}}\modules\market\release\market_kit.blend"          # read only
NAMES = """p_apple p_applebowl p_applec p_lemon p_pear p_pome p_porc p_grey p_onion p_loaf p_crois loafl0 loafl1 loafl2 loafr0 loafr1 loafr2 cutboard sacks0 sacks1 sacks2 sack0 sack1 sack2 sack3 sack4
claypot gaze gazf gazg gazh celc cele peri1 peri2 peri3 peri4 helio smallpot fernpot avase cvase1 cvase2 cvase3 cvase4 jug teapot plate cup bowls b_big0 b_big1 b_big2 b_big3 b_jar0 b_jar1 b_jar2 b_jar3 b_round0 b_round1 b_round2 b_round3
b_tall0 b_tall1 b_tall2 b_pear0 b_pear1 b_cone0 b_cone1 b_square0 b_square1 cr0 bolt0 bolt1 bolt2 bolt3 bolt4 bolt5 p_yarn yarn0 yarn1 yarn2 yarn3 yarn4 yarn5 h_lavender0 h_lavender1 h_rose0 h_rose1 h_sage0 h_straw0 h_wheat0 h_wheat1 h_yarrow0 h_yarrow1""".split()
K, BB = {}, {}

def load(glow=1.0):
    """goods of the kit as meshes; everything gets the prefix IO_mk_"""
    with bpy.data.libraries.load(KIT, link=False) as (src, dst): miss = [n for n in NAMES if "market_"+n not in src.meshes]; dst.meshes = ["market_"+n for n in NAMES if n not in miss]
    if miss: print("MARKET missing in kit:", miss)
    mats = set()
    for me in dst.meshes:
        n = me.name[7:].split(".")[0]; K[n] = me; me.name = "IO_mk_"+n; a = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3); BB[n] = (a.min(0), a.max(0)); mats |= {m for m in me.materials if m}
    for m in mats:                                               # the lantern light of the stall, baked in as a little warm self-light like on the house fronts
        m.name = "IO_mk_"+m.name.replace("market_", ""); m.cycles.emission_sampling = "NONE"
        for im in {x.image for x in m.node_tree.nodes if x.type == "TEX_IMAGE" and x.image}: im.name = "IO_mk_"+im.name.replace("market_", "") if not im.name.startswith("IO_") else im.name
        bs = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"]
        if not bs or "liquid" in m.name or "flame" in m.name or not bs[0].inputs["Base Color"].links: continue
        g = NT(m.node_tree); c = bs[0].inputs["Base Color"].links[0].from_socket; g.put(bs[0].inputs["Emission Color"], g.mix(1., c, (1., .66, .38, 1), "MULTIPLY")); g.put(bs[0].inputs["Emission Strength"], g.m("MULTIPLY", M.glow(g), glow))
    print("MARKET kit: %d meshes, %d materials, %d polys" % (len(K), len(mats), sum(len(m.polygons) for m in K.values())), flush=True)

# ---------------------------------------------------------------- cloth and paper
def cloth(g, uv, amount=1.):
    """uv in metres -> (brightness of the weave with stains, height for the bump)"""
    u, v, _ = g.xyz(uv); a = g.noise(g.vec(g.m("MULTIPLY", u, 9.), g.m("MULTIPLY", v, 170.)), 1., 2.); b = g.noise(g.vec(g.m("MULTIPLY", u, 170.), g.m("MULTIPLY", v, 9.)), 1., 2.); yarn = g.m("ADD", g.m("MULTIPLY", a, .5), g.m("MULTIPLY", b, .5))
    slub = g.m("MULTIPLY", g.m("ADD", g.noise(g.vec(g.m("MULTIPLY", u, 5.), g.m("MULTIPLY", v, 46.)), 1., 2.), g.noise(g.vec(g.m("MULTIPLY", u, 46.), g.m("MULTIPLY", v, 5.)), 1., 2.)), .5); weave = g.ramp(slub, .38, .62, .84, 1.12); big = g.noise(uv, 1.1, 2., .45); stain = g.ramp(big, .34, .60, .70, 1.); tide = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", big, .43)), .0, .035, .90, 1.)              # dried puddles have a slightly darker edge
    drip = g.ramp(g.noise(g.vec(g.m("MULTIPLY", u, 7.), g.m("MULTIPLY", v, .8)), 1., 4., .6), .34, .60, .74, 1.05); spots = g.ramp(g.noise(uv, 13., 2.), .27, .33, .70, 1.)
    val = g.m("MULTIPLY", g.m("MULTIPLY", g.m("MULTIPLY", g.ramp(yarn, .30, .70, .80, 1.14), weave), g.m("MULTIPLY", stain, tide)), g.m("MULTIPLY", drip, spots)); fold = g.noise(g.vec(g.m("MULTIPLY", u, 3.4), g.m("MULTIPLY", v, 1.5)), 1., 4., .55)
    return g.m("ADD", 1.-amount, g.m("MULTIPLY", val, amount)), g.m("ADD", g.m("MULTIPLY", yarn, .10), fold)
LAMPS = (-.95, .05, 1.0)
def stall_cloth():
    """striped canvas over a lamp-lit stall: the three lanterns shine through it"""
    def fn(g, out, b):
        uv = g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; u, v, _ = g.xyz(uv); uw = g.m("ADD", u, g.m("MULTIPLY", g.m("SUBTRACT", g.noise(uv, 5., 3.), .5), .022)); uw = g.m("MAXIMUM", uw, .004); o = g.N("ShaderNodeAttribute", attribute_name="aw", attribute_type="INSTANCER").outputs["Fac"]
        st = g.m("GREATER_THAN", g.m("FRACT", g.m("MULTIPLY", uw, 1.6)), .5); cr = g.N("ShaderNodeValToRGB", {0: o}); cr.color_ramp.interpolation = "CONSTANT"; el = cr.color_ramp.elements; cols = [(0, (.60, .045, .035)), (.2, (.035, .19, .44)), (.4, (.70, .27, .03)), (.6, (.045, .30, .15)), (.8, (.44, .05, .27))]
        while len(el) < len(cols): el.new(1.)
        for e, (p, c) in zip(el, cols): e.position = p; e.color = (*c, 1)
        val, h = cloth(g, uv); seam = g.ramp(g.m("PINGPONG", g.m("ADD", u, .44), .4375), .003, .011, .55, 1.); grime = g.ramp(g.m("ADD", v, g.m("MULTIPLY", g.noise(uv, 3., 3.), .5)), 2.35, 2.75, 1., .70); val = g.m("MULTIPLY", val, g.m("MULTIPLY", seam, grime)); nb = M.bump(g, h, .05, .8)
        vt = g.N("ShaderNodeVectorTransform", {0: nb}, vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT").outputs[0]; val = g.m("MULTIPLY", val, g.ramp(g.v("DOT_PRODUCT", vt, tuple(unit(np.array((.62, -.42, .66))))), .0, .92, .56, 1.12))      # wrinkles and sag shade the glowing cloth
        c = g.v("SCALE", g.mix(st, cr.outputs[0], (.60, .49, .33, 1)), scale=val); g.put(b.inputs["Base Color"], c); sp = None
        for x_ in LAMPS: d2 = g.m("ADD", g.m("POWER", g.m("SUBTRACT", u, x_+1.75), 2.), g.m("POWER", g.m("SUBTRACT", v, 2.0), 2.)); q = g.m("EXPONENT", g.m("MULTIPLY", d2, -6.5)); sp = q if sp is None else g.m("ADD", sp, q)
        g.put(b.inputs["Emission Color"], g.mix(1., c, (1., .64, .30, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", M.glow(g), g.m("ADD", .95, g.m("MULTIPLY", sp, 1.9)))); g.put(b.inputs["Normal"], nb)
    m = material("stallcloth", fn, Roughness=.82, Sheen_Weight=.25); m.cycles.emission_sampling = "NONE"; return m
def dress_paper(mat):
    """paper lanterns seen from close by: a flame in the middle, thin ribs, fibres and small creases in the paper, no two alike. Light on the street stays as it was"""
    g = NT(mat.node_tree); em = [n for n in mat.node_tree.nodes if n.type == "EMISSION"][0]; old_s, old_c = em.inputs[1].links[0].from_socket, em.inputs[0].links[0].from_socket
    u, v, _ = g.xyz(g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0]); isl = g.N("ShaderNodeNewGeometry").outputs["Random Per Island"]; oi = g.N("ShaderNodeObjectInfo").outputs["Random"]; seed = g.m("ADD", g.m("MULTIPLY", isl, 57.), g.m("MULTIPLY", oi, 23.)); r1 = g.m("FRACT", g.m("MULTIPLY", isl, 713.)); r2 = g.m("FRACT", g.m("MULTIPLY", isl, 1931.))
    P = g.vec(g.m("MULTIPLY", u, 1.9), g.m("MULTIPLY", v, .85), seed); x, y, z = g.xyz(P); fib = g.noise(g.vec(g.m("MULTIPLY", x, 14.), g.m("MULTIPLY", y, 95.), z), 1., 3., .6); fib2 = g.noise(g.vec(g.m("MULTIPLY", x, 70.), g.m("MULTIPLY", y, 16.), z), 1., 3., .6); hair = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", g.noise(P, 26., 2.), .5)), 0., .022, 1.28, 1.)
    cloud = g.ramp(g.noise(P, 4.2, 4.), .3, .7, .74, 1.14); tex = g.m("MULTIPLY", g.m("MULTIPLY", g.ramp(fib, .3, .7, .80, 1.16), g.ramp(fib2, .3, .7, .86, 1.12)), g.m("MULTIPLY", hair, cloud))
    rp = g.m("PINGPONG", g.m("MULTIPLY", v, 12.), .5); rib = g.ramp(rp, .025, .075, .30, 1.); soft = g.ramp(rp, .05, .42, .80, 1.06); ga = g.m("MULTIPLY", g.m("ADD", .5, g.m("MULTIPLY", g.m("SINE", g.m("ADD", g.m("MULTIPLY", u, 2*pi*34), g.m("MULTIPLY", g.noise(P, 6., 2.), 9.))), .5)), g.ramp(rp, .0, .30, .30, .0)); crease = g.m("SUBTRACT", 1., ga); seam = g.ramp(g.m("PINGPONG", u, .5), .002, .006, .55, 1.)
    fc = g.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; hot = g.m("EXPONENT", g.m("MULTIPLY", g.m("POWER", fc, 1.5), g.m("MULTIPLY", g.m("ADD", .8, g.m("MULTIPLY", r1, .5)), -9.))); body = g.ramp(fc, .15, .98, .62, .20)
    s = g.m("MULTIPLY", g.m("ADD", body, g.m("MULTIPLY", hot, 1.75)), g.m("MULTIPLY", g.m("MULTIPLY", tex, g.m("MULTIPLY", rib, soft)), g.m("MULTIPLY", g.m("MULTIPLY", crease, seam), g.m("ADD", .72, g.m("MULTIPLY", r2, .5))))); s = g.m("MULTIPLY", s, g.m("MULTIPLY", M.glow(g), 1.15))
    lp = g.N("ShaderNodeLightPath").outputs["Is Diffuse Ray"]; near = g.ramp(g.N("ShaderNodeCameraData").outputs["View Distance"], 26., 44., 1., 0.); k = g.m("MULTIPLY", near, g.m("SUBTRACT", 1., lp))              # far away they stay the small bright dots they were
    mx = g.N("ShaderNodeMix", data_type="FLOAT"); g.put(mx.inputs[0], k); g.put(mx.inputs[2], old_s); g.put(mx.inputs[3], s); g.put(em.inputs[1], mx.outputs[0]); warm = g.mix(g.m("MULTIPLY", hot, .55), old_c, (1., .62, .22, 1)); g.put(em.inputs[0], g.mix(k, old_c, warm))
def dress_cloth(mat, amount=.9):
    """washing and flags: weave, stains and creases instead of one flat colour"""
    g = NT(mat.node_tree); b = [x for x in mat.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; val, h = cloth(g, g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0], amount)
    for nm in ("Base Color", "Emission Color"): c = b.inputs[nm].links[0].from_socket; g.put(b.inputs[nm], g.v("SCALE", c, scale=val))
    g.put(b.inputs["Normal"], M.bump(g, h, .03, .5)); b.inputs["Roughness"].default_value = .8; b.inputs["Coat Weight"].default_value = 0.
def spice_mat():
    def fn(g, out, b):
        c = g.N("ShaderNodeAttribute", attribute_name="sp", attribute_type="GEOMETRY").outputs["Color"]; oc = g.N("ShaderNodeTexCoord").outputs["Object"]; n = g.noise(oc, 90., 4., .7); n2 = g.noise(oc, 11., 3.); c2 = g.v("SCALE", c, scale=g.m("MULTIPLY", g.ramp(n, .3, .7, .55, 1.3), g.ramp(n2, .3, .7, .8, 1.15)))
        g.put(b.inputs["Base Color"], c2); g.put(b.inputs["Emission Color"], g.mix(1., c2, (1., .70, .42, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], M.glow(g)); g.put(b.inputs["Normal"], M.bump(g, n, .01, .8))
    m = material("spice", fn, Roughness=.95); m.cycles.emission_sampling = "NONE"; return m
def glazes():
    """the kit's white glaze in five kiln colours"""
    base = [m for m in K["cvase1"].materials if m][0]; out = [base]
    for k, c in enumerate(((.05, .16, .55), (.06, .42, .40), (.62, .10, .05), (.78, .42, .08), (.16, .36, .12))):
        m = base.copy(); m.name = "IO_mk_glaze%d" % k; g = NT(m.node_tree); b = [x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; q = b.inputs["Base Color"].links[0].from_socket; tn = g.N("ShaderNodeObjectInfo").outputs["Random"]
        n = g.noise(g.N("ShaderNodeTexCoord").outputs["Object"], 7., 4.); c_ = g.mix(1., q, g.mix(g.ramp(n, .3, .7), tuple(x*.55 for x in c)+(1,), (*c, 1)), "MULTIPLY"); g.put(b.inputs["Base Color"], c_); g.put(b.inputs["Emission Color"], g.mix(1., c_, (1., .66, .38, 1), "MULTIPLY")); out.append(m)
    return out

def petal_mat(name, tip, base, k=1.25):
    def fn(g, out, b):
        v = g.xyz(g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0])[1]; r = g.N("ShaderNodeNewGeometry").outputs["Random Per Island"]; c = g.v("SCALE", g.mix(g.ramp(v, .08, .55, 0., 1.), (*base, 1), (*tip, 1)), scale=g.m("ADD", .72, g.m("MULTIPLY", r, .5)))
        g.put(b.inputs["Base Color"], c); g.put(b.inputs["Emission Color"], g.mix(1., c, (1., .78, .56, 1), "MULTIPLY")); g.put(b.inputs["Emission Strength"], g.m("MULTIPLY", M.glow(g), k))
    m = material("mk_"+name, fn, Roughness=.55); m.cycles.emission_sampling = "NONE"; return m
FLOWERS = [((.80, .035, .02), (.30, .01, .01)), ((.88, .20, .40), (.60, .05, .20)), ((.86, .78, .62), (.70, .55, .20)), ((.92, .50, .03), (.70, .18, .01)), ((.34, .08, .66), (.12, .02, .30)), ((.92, .22, .03), (.55, .05, .01))]
def bushes():
    """six flower cushions (radius 1, seat at z = 0): folded leaves all round, open blossoms with cupped petals on top"""
    lf = petal_mat("leaf", (.10, .30, .045), (.03, .12, .02), 1.1); ey = petal_mat("eye", (.90, .55, .06), (.60, .25, .02)); out = []; ga = pi*(3-5**.5)
    for k, (tip, base) in enumerate(FLOWERS):
        g = random.Random(50+k); m = MB(); pm = petal_mat("petal%d" % k, tip, base)
        def fan(c, n, up, r, wid, mt, cup, L=4):
            """one leaf or petal: starts at c, runs along n, faces up"""
            s_ = unit(np.cross(n, up)); u_ = unit(np.cross(s_, n)); T = np.linspace(0, 1, L); m.grid([[c+n*(r*t)+u_*(cup*r*t*t)+s_*(q*wid*r*(math.sin(pi*min(1., .12+t*.80))**.8))+u_*(abs(q)*.16*wid*r) for t in T] for q in (-1, 0, 1)], mt, [[(q*.5+.5, t) for t in T] for q in (-1, 0, 1)], True)
        for i in range(74):
            th = math.acos(1-1.12*(i+.5)/74); a = i*ga+g.uniform(-.2, .2); d = np.array((math.sin(th)*math.cos(a), math.sin(th)*math.sin(a), math.cos(th)*.82)); out_ = unit(np.array((math.cos(a), math.sin(a), .10-.35*(th > 1.2)))); fan(d*.62, unit(d*.55+out_*.55), unit(d+np.array((0, 0, .5))), g.uniform(.40, .56), .34, 0, -.18)
        for i in range(24):
            th = math.acos(1-.86*(i+.5)/24); a = i*ga+1.1+g.uniform(-.15, .15); d = unit(np.array((math.sin(th)*math.cos(a), math.sin(th)*math.sin(a), math.cos(th)))); c = d*np.array((1., 1., .84))*g.uniform(.96, 1.10); x = unit(np.cross(d, (.3, .2, .9))); y = np.cross(d, x); r = g.uniform(.17, .25); a0 = g.uniform(0, 6)
            for j in range(6): q = a0+j*pi/3; fan(c, unit(x*math.cos(q)+y*math.sin(q)+d*.25), d, r, .50, 1, .22)
            m.lathe([(r*.30, .0), (r*.27, r*.16), (0, r*.24)], 8, 2, c=c, M=np.stack([x, y, d], 1))
        out.append(m.mesh("IO_mk_bush%d" % k, [lf, pm, ey]))
    return out
def dress_lamp(mat):
    """glass bulbs seen from close by: hot in the middle, deep amber at the rim, instead of one flat white. Far away and for the light on the walls they stay as they were"""
    g = NT(mat.node_tree); em = [n for n in mat.node_tree.nodes if n.type == "EMISSION"][0]; old = em.inputs[1].links[0].from_socket; oc = tuple(em.inputs[0].default_value); fc = g.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]; hot = g.m("EXPONENT", g.m("MULTIPLY", g.m("POWER", fc, 1.4), -5.))
    k = g.m("MULTIPLY", g.ramp(g.N("ShaderNodeCameraData").outputs["View Distance"], 26., 44., 1., 0.), g.m("SUBTRACT", 1., g.N("ShaderNodeLightPath").outputs["Is Diffuse Ray"])); s = g.m("MULTIPLY", old, g.m("ADD", .17, g.m("MULTIPLY", hot, .55)))
    mx = g.N("ShaderNodeMix", data_type="FLOAT"); g.put(mx.inputs[0], k); g.put(mx.inputs[2], old); g.put(mx.inputs[3], s); g.put(em.inputs[1], mx.outputs[0]); g.put(em.inputs[0], g.mix(k, oc, g.mix(hot, (1., .24, .022, 1), (1., .52, .17, 1))))
CARGO = [[("p_applec", -.42, -3.0, 1.5), ("sacks0", .30, -2.0, 1.15), ("p_pome", -.50, -1.7, 1.15), ("p_applec", .42, -.55, .1), ("fernpot", -.45, -.1, 0.), ("sacks2", .25, 1.15, 1.7), ("p_lemon", -.52, 1.5, 0.), ("p_applec", -.05, 2.55, 0.), ("p_apple", .12, 3.35, 0.)],
         [("sacks1", -.25, -3.0, 1.5), ("p_yarn", .45, -2.1, 0.), ("avase", -.55, -1.6, 0.), ("p_applec", .40, -.8, 1.5), ("p_lemon", -.45, -.2, 0.), ("p_applec", -.35, 1.2, .2), ("fernpot", .50, 1.5, 0.), ("sacks0", .0, 2.7, .3), ("p_pear", .05, 3.5, 0.)],
         [("p_applec", .32, -3.0, 0.), ("p_apple", -.45, -2.5, 0.), ("sacks2", .25, -1.7, 1.4), ("fernpot", -.52, -1.0, 0.), ("p_yarn", .48, -.2, 0.), ("sacks1", -.25, 1.0, 1.7), ("p_pome", .52, 1.4, 0.), ("p_applec", .15, 2.5, .2), ("avase", -.30, 3.2, 0.)]]
def cargo(ob, k, col, hook=None):
    """crates, sacks and baskets on the deck of a lantern boat"""
    for i, (nm, x, y, rot) in enumerate(CARGO[k % 3]):
        e = BB[nm]; s = 1.18; c = (e[0]+e[1])/2*s; o = bpy.data.objects.new("%s_c%d" % (ob.name, i), K[nm]); col.objects.link(o); o.parent = ob; o.rotation_euler = (0, 0, rot); o.location = (x-(c[0]*math.cos(rot)-c[1]*math.sin(rot)), y-(c[0]*math.sin(rot)+c[1]*math.cos(rot)), .245+.55*(abs(y)/5.25)**3-float(e[0][2])*s); o.scale = (s,)*3
        if hook: hook(o)

# ---------------------------------------------------------------- the stall itself
XF, YB, YF = 1.75, -1.15, 1.22                                  # half width, back and front edge of the awning
def beam(m, p, q, w, mat=WOOD):
    p, q = np.asarray(p, float), np.asarray(q, float); z = unit(q-p); x = unit(np.cross((0, 1., 0) if abs(z[1]) < .9 else (1., 0, 0), z)); m.box((p+q)/2, (w, w*1.15, float(np.linalg.norm(q-p))), mat, np.stack([x, np.cross(z, x), z], 1))
def sheet(m, P, UV, th=.011, hem=.013):
    """cloth with a thickness: upper and lower side plus a rolled hem all the way round"""
    P = np.asarray(P, float); UV = np.asarray(UV, float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); n = np.cross(du, dv); n /= np.linalg.norm(n, axis=2)[..., None]+1e-9
    m.grid(P, AWNING, UV, True); m.grid(P-n*th*np.sign(n[..., 2:3].mean() or 1), AWNING, UV, True, flip=True)
    edge = [(P[:, 0], UV[:, 0]), (P[-1, :], UV[-1, :]), (P[::-1, -1], UV[::-1, -1]), (P[0, ::-1], UV[0, ::-1])]; path = np.concatenate([e[0][:-1] for e in edge]+[edge[0][0][:1]]); uv = np.concatenate([e[1][:-1] for e in edge]+[edge[0][1][:1]]); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9
    a = np.cross(t, (0, 0, 1.)); a /= np.linalg.norm(a, axis=1)[:, None]+1e-9; c = np.cross(a, t); an = np.linspace(0, 2*pi, 7); m.grid([[p+hem*(math.cos(q)*a_+math.sin(q)*c_) for q in an] for p, a_, c_ in zip(path, a, c)], AWNING, [[(k[0], k[1]) for q in an] for k in uv], True)
def body(name, mats, seed):
    g = random.Random(seed*7+3); ph = [g.uniform(0, 6.28) for _ in range(9)]; m = MB(); RX = (-1.5, -.5, .5, 1.5); zc = lambda y: 2.95-.30*(y+1.05)
    for x in (-1.5, 1.5):
        for y in (-1., 1.): m.box((x, y, (zc(y)-.13)/2), (.085, .085, zc(y)-.13), WOOD)
        beam(m, (x, -1., 1.95), (x, -.55, zc(-.55)-.12), .05); beam(m, (x*.99, 1., 1.75), (x-.42*np.sign(x), 1., zc(1.)-.15), .05)
    for y in (-1., 1.): beam(m, (-1.70, y, zc(y)-.150), (1.70, y, zc(y)-.150), .07)
    for x in RX: beam(m, (x, YB+.07, zc(YB+.07)-.080), (x, YF-.10, zc(YF-.10)-.080), .045)
    def top(x, y):
        t = min(1., max(0., (y+1.)/2.)); bay = math.sin(pi*(x+1.5))**2 if abs(x) < 1.5 else 0.; sag = .105*bay*(4*t*(1-t))**.6+.028*bay*(t > .5)*(2*t-1); over = .075*((abs(x)-1.5)/.25)**2 if abs(x) > 1.5 else 0.
        w = .014*math.sin(17*x*.9+6.*y+ph[0]+1.6*math.sin(2.1*y+ph[1]))+.011*math.sin(11.*x-13*y*.55+ph[2]+1.3*math.sin(3.*x+ph[3]))+.012*math.sin(2.6*x+ph[4])*math.sin(2.2*y+ph[5]); pull = 0.
        for rx in RX:                                            # creases that run away from the places where the cloth is tied down
            for ty in (-1.05, 1.1): dx, dy = x-rx, y-ty; r = math.hypot(dx, dy)+1e-6; pull += .022*math.exp(-r/.42)*math.sin(6.*math.atan2(dy, dx)+rx*5)*min(1., r/.10)
        return zc(y)-sag-over+(w+pull)*min(1., .25+bay)+.006
    X = np.linspace(-XF, XF, 85); Y = np.linspace(YB, YF, 50); P = [[(x, y, top(x, y)) for y in Y] for x in X]; sheet(m, P, [[(x+XF, y-YB) for y in Y] for x in X])
    V = np.linspace(0, 1, 9); drop = lambda x: .24+.085*abs(math.sin(pi*(x+XF)/.4375))**.75; F = [[(x+.012*v*math.sin(21*x+ph[6]), YF+.012+.035*v*math.sin(13*x+ph[7]+1.2*math.sin(5*x))+.05*v, top(x, YF)-.004-v*drop(x)) for v in V] for x in X]; sheet(m, F, [[(x+XF, YF-YB+v*.34) for v in V] for x in X], .008, .010)
    XB = np.linspace(-1.5, 1.5, 61); ZB = np.linspace(.42, zc(-1.)-.08, 20); B = [[(x, -1.045-.035*math.sin(9*x+ph[8]+.5*math.sin(3*z))*min(1., (ZB[-1]-z)*.9)-.012*math.sin(23*x+z*2), z) for z in ZB] for x in XB]; sheet(m, B, [[(x+1.5, 2.3-z*.55) for z in ZB] for x in XB], .008, .010)
    # tables: boards with gaps, front planks, a raised shelf behind
    for k in range(5): m.box((0, .12+k*.155, .785+g.uniform(-.003, .003)), (3.08+g.uniform(-.05, .03), .148, .035), WOOD)
    for k in range(3): m.box((0, -.52+k*.165, 1.065+g.uniform(-.003, .003)), (3.0+g.uniform(-.05, .03), .158, .03), WOOD)
    for k in range(4): m.box((0, .835, .10+k*.175), (3.04+g.uniform(-.05, .03), .025, .165), WOOD)
    for x in (-1.46, 0., 1.46): m.box((x, .78, .385), (.07, .07, .765), WOOD); m.box((x, .08, .385), (.07, .07, .765), WOOD); m.box((x, -.55, .525), (.06, .06, 1.05), WOOD)
    m.tube([(x, .18, 2.40-.05*math.sin(pi*(x+1.5)/3)) for x in np.linspace(-1.5, 1.5, 15)], .011, 5, IRON)      # line for the herbs
    for x in LAMPS: r = g.uniform(.17, .21); zb = zc(1.)-.18; m.box((x, 1., zb-.07), (.010, .010, .16), IRON); paper_ball(m, (x, 1., zb-.13-r*.86), r)
    return m.mesh(name, mats)
SPICE = [(.82, .36, .015), (.60, .055, .012), (.88, .52, .05), (.26, .095, .03), (.40, .015, .05), (.24, .33, .05), (.02, .07, .50), (.72, .12, .26), (.86, .70, .36), (.48, .20, .04)]
def stalls(PM, lib, wave_col, n=7):
    """seven stalls, each a child collection of wave_col, so the points of the town can pick one"""
    SM = list(PM); SM[AWNING] = stall_cloth(); spm = spice_mat(); GZ = glazes(); mo = MB(); q = random.Random(4)
    prof = [(.150, .0), (.138, .022), (.110, .055), (.070, .090), (.030, .118), (0., .126)]; A = np.linspace(0, 2*pi, 33); mo.grid([[(r*(1+.05*math.sin(3*a+r*30)+.03*math.sin(7*a))*math.cos(a), r*(1+.05*math.sin(3*a+r*30)+.03*math.sin(7*a))*math.sin(a), z+.006*math.sin(5*a+z*60)*(r > 0)) for r, z in prof] for a in A], 0, None, True); mound = []
    for k_, c_ in enumerate(SPICE): me_ = mo.mesh("IO_mk_mound%d" % k_, [spm]); at_ = me_.attributes.new("sp", "FLOAT_COLOR", "POINT"); at_.data.foreach_set("color", np.tile(np.array((*c_, 1.), np.float32), len(me_.vertices))); mound.append(me_)
    BU = bushes(); mo = MB(); br, bh = .155, .078; mo.lathe([(0, .006), (.060, .0), (.066, .010), (.105, .026), (.140, .054), (.155, .078), (.148, .080), (.132, .058), (.098, .034), (.050, .020), (0, .018)], 40, WOOD); bowl_ = mo.mesh("IO_mk_turnedbowl", SM)
    TY, TZ, SY, SZ, GY = (.26, .60), .8045, -.29, 1.082, 1.24; out = []
    for t in range(n):
        c = bpy.data.collections.new("IO_stall_%d" % t); wave_col.children.link(c); g = random.Random(100+t); cnt = [0]; o_ = bpy.data.objects.new("IO_stall_%d_a" % t, body("IO_stallbody_%d" % t, SM, t)); c.objects.link(o_)
        def put(nm, x, y, z, rot=0., s=1., tilt=0., mat=None, me=None, colr=None):
            o = bpy.data.objects.new("IO_stall_%d_%03d" % (t, cnt[0]), me or K[nm]); cnt[0] += 1; o.location = (x, y, z); o.rotation_euler = (tilt, 0, rot); o.scale = (s,)*3; c.objects.link(o)
            if mat: o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = mat
            if colr: o.color = (*colr, 1)
            return o
        def width(nm, s): e = BB["claypot" if nm.startswith("fl") else nm]; return float(e[1][0]-e[0][0])*s*(1.22 if nm.startswith("fl") else 1.)
        def thing(nm, x, y, z, s, rot):
            if nm.startswith("fl"): e = BB["claypot"]; r_ = float(e[1][0]-e[0][0])/2*s; put("claypot", x-(e[0][0]+e[1][0])/2*s, y-(e[0][1]+e[1][1])/2*s, z-float(e[0][2])*s, rot*0, s); put(None, x, y, z+float(e[1][2]-e[0][2])*s*.93, rot, r_*g.uniform(1.18, 1.36), me=BU[int(nm[2:])])
            else: e = BB[nm]; put(nm, x-(e[0][0]+e[1][0])/2*s, y-(e[0][1]+e[1][1])/2*s, z-float(e[0][2])*s, rot, s, mat=g.choice(GZ[1:]) if nm[:5] in ("cvase", "jug", "teapo", "cup") and g.random() < .85 else None)
        def row(names, y, z, x0=-1.40, x1=1.40, s=1., jit=.12, turn=None):
            w = [width(k, s) for k in names]; f = min(1., (x1-x0)/(sum(w)+.012*len(w))); gap = ((x1-x0)-sum(w)*f)/max(1, len(w)); x = x0+gap/2
            for nm, wd in zip(names, w): thing(nm, x+wd*f/2, y+g.uniform(-.015, .015), z, s*f, g.uniform(-jit, jit) if turn is None else g.uniform(0, turn)); x += wd*f+gap
        def herbs(names):
            for k, nm in enumerate(names): x = -1.25+2.5*k/(len(names)-1); put(nm, x, .18, 2.40-.05*math.sin(pi*(x+1.5)/3)-.05, g.uniform(0, 6), g.uniform(.8, .95))
        def bowls_of(y, z, cols, r=.155):
            for k, cc in enumerate(cols): x = -1.40+2.8*(k+.5)/len(cols); s_ = r/br; put(None, x, y, z, g.uniform(0, 6), s_, me=bowl_); put(None, x, y, z+bh*s_*.70, g.uniform(0, 6), s_*.92, me=mound[cc])
        def crate(names, x, y, z, rot, s=.8, base="cr0"):
            put(base, x, y, z, rot)
            for i, nm in enumerate(names): dx = (i-(len(names)-1)/2)*.165; put(nm, x+dx*math.cos(rot), y+dx*math.sin(rot), z+.03, g.uniform(0, 6), s)
        if t == 0:                                               # fruit
            row(["p_apple", "p_lemon", "p_pear", "p_pome", "p_lemon", "p_applebowl", "p_apple"], TY[0], TZ); row(["p_pome", "p_applebowl", "p_lemon", "p_apple", "p_lemon", "p_pear", "p_applebowl"], TY[1], TZ); row(["p_grey", "p_applebowl", "p_porc", "p_lemon", "p_pome", "p_apple", "p_lemon"], SY, SZ); row(["p_applec", "p_onion", "p_applec", "p_grey", "p_applec"], GY, 0.); herbs(["h_straw0", "h_sage0", "h_wheat0", "h_sage0", "h_rose0"])
        elif t == 1:                                             # bread
            row(["p_loaf", "p_crois", "loafr0", "loafl0", "loafl1", "p_crois", "loafr1", "p_loaf"], TY[0], TZ); row(["loafl2", "loafr2", "loafl0", "loafr1", "cutboard", "loafl1", "loafr0", "loafl2", "loafr1", "loafl0", "loafr2"], TY[1], TZ); row(["p_crois", "p_loaf", "p_crois", "p_loaf", "p_crois", "p_loaf"], SY, SZ); row(["sacks0", "p_loaf", "sacks1", "sack1", "p_loaf", "sacks2"], GY, 0.); herbs(["h_wheat0", "h_wheat1", "h_straw0", "h_wheat0", "h_wheat1"])
        elif t == 2:                                             # flowers
            row(["fl0", "fl3", "fl1", "fl4", "fl2", "fl0", "fl5", "fl3"], TY[0], TZ, turn=6.); row(["fl4", "fl2", "fl5", "fl1", "fl3", "fl0", "fl2", "fl4"], TY[1], TZ, turn=6.); row(["fl1", "smallpot", "fl5", "fl0", "smallpot", "fl3", "fl4", "fl2", "smallpot"], SY, SZ, turn=6.)
            row(["fl2", "fl0", "fernpot", "fl4", "fl3", "fl1"], GY-.02, 0., s=1.15, turn=6.); herbs(["h_lavender0", "h_rose0", "h_yarrow0", "h_lavender1", "h_rose1", "h_yarrow1"])
        elif t == 3:                                             # pottery
            row(["cvase1", "avase", "cvase4", "cvase2", "jug", "cvase3", "avase", "cvase1", "cvase2", "cvase4"], TY[0], TZ, turn=6.); row(["plate", "teapot", "cup", "jug", "plate", "cup", "cup", "teapot", "plate", "bowls", "cup"], TY[1], TZ, turn=6.); row(["cvase3", "cvase2", "avase", "cvase1", "cvase3", "cvase4", "cvase1", "avase", "cvase2", "cvase3"], SY, SZ, turn=6.); row(["avase", "claypot", "cvase1", "cvase4", "claypot", "cvase2", "avase"], GY, 0., s=1.45, turn=6.); herbs(["h_straw0", "h_sage0", "h_straw0"])
        elif t == 4:                                             # bottles
            row(["b_big0", "b_jar1", "b_round0", "b_big2", "b_jar3", "b_tall1", "b_big1", "b_round1", "b_jar0", "b_big3", "b_pear0", "b_jar2", "b_big0"], TY[0], TZ, turn=6., s=1.05); row(["b_round2", "b_cone0", "b_jar0", "b_square1", "b_pear1", "b_round3", "b_tall0", "b_cone1", "b_jar2", "b_square0", "b_round0", "b_tall2", "b_cone0", "b_pear0", "b_round1", "b_jar3"], TY[1], TZ, turn=6., s=1.05); row(["b_big3", "b_big1", "b_jar2", "b_big0", "b_big2", "b_jar0", "b_big1", "b_big3", "b_jar1", "b_big2"], SY, SZ, turn=6., s=1.1)
            [crate(nn, x, GY, 0., g.uniform(-.08, .08)) for x, nn in ((-1.05, ["b_big0", "b_big2", "b_big1"]), (-.35, ["b_big3", "b_big1", "b_big0"]), (.35, ["b_big2", "b_big0", "b_big3"]), (1.05, ["b_big1", "b_big3", "b_big2"]))]; herbs(["h_lavender0", "h_sage0", "h_yarrow0", "h_lavender1"])
        elif t == 5:                                             # spices and pigments
            bowls_of(TY[0]+.01, TZ, (0, 1, 6, 2, 4, 5, 7, 3)); bowls_of(TY[1]+.03, TZ, (7, 2, 3, 0, 5, 1, 8, 6)); row(["b_jar0", "b_jar3", "b_jar2", "b_jar1", "b_big2", "b_jar3", "b_jar0", "b_jar2", "b_big3", "b_jar1", "b_jar0", "b_jar3"], SY, SZ, turn=6., s=1.1); row(["sack0", "sack1", "sack2", "sack3", "sack4", "sack0"], GY, 0., turn=6.); herbs(["h_yarrow0", "h_lavender0", "h_rose0", "h_sage0", "h_rose1", "h_wheat0"])
        else:                                                    # cloth and yarn
            for x in (-1.02, -.28):
                for lv, nb in ((0, 5), (1, 4), (2, 3)):
                    for i in range(nb): put("bolt%d" % g.randrange(6), x+g.uniform(-.02, .02), .14+lv*.065+i*.135, TZ+lv*.108, g.uniform(-.03, .03), 1.)
            row(["p_yarn", "p_yarn"], TY[0], TZ, .16, 1.40); row(["yarn0", "yarn3", "yarn1", "yarn5", "yarn2", "yarn4", "yarn0", "yarn5"], TY[1]+.03, TZ, .14, 1.42, turn=6., s=1.15)
            for i in range(4):
                for x in (-1.05, -.35, .35, 1.05): put("bolt%d" % g.randrange(6), x, -.48+i*.125, SZ, g.uniform(-.03, .03), 1.)
            row(["p_yarn", "p_yarn", "p_yarn", "p_yarn", "p_yarn"], GY, 0.); herbs(["h_lavender0", "h_straw0", "h_lavender1"])
        out.append(c)
    print("MARKET stalls: %s things" % [len(c.objects) for c in out], flush=True); return out

# ---------------------------------------------------------------- storm lanterns on the street
def lamp_glass(name, col, s):
    m = M.emit(name, col, s); g = NT(m.node_tree); em = [n for n in m.node_tree.nodes if n.type == "EMISSION"][0]; old = em.inputs[1].links[0].from_socket; v = g.xyz(g.N("ShaderNodeUVMap", uv_map="UVMap").outputs[0])[1]; fc = g.N("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]
    hot = g.m("MULTIPLY", g.m("EXPONENT", g.m("MULTIPLY", g.m("POWER", fc, 1.6), -7.)), g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", v, .5)), .08, .42, 1., 0.)); g.put(em.inputs[1], g.m("MULTIPLY", old, g.m("ADD", g.ramp(fc, .1, .95, .62, .25), g.m("MULTIPLY", hot, 1.6)))); g.put(em.inputs[0], g.mix(g.m("MULTIPLY", hot, .7), (*col, 1), (1., .66, .26, 1))); return m
def storm_lantern(m, p, M3, r, kind):
    """iron foot, bellied glass, four bars, hat and ring; stands on p"""
    N_ = 16; m.lathe([(0, 0), (r*.92, 0), (r*.96, r*.10), (r*.74, r*.26), (r*.60, r*.30)], N_, 3, c=p, M=M3); prof = [(.58, .28), (.78, .52), (.88, .86), (.86, 1.22), (.70, 1.58), (.56, 1.76)]; A = np.linspace(0, 2*pi, N_+1); M_ = np.asarray(M3); L = lambda v: np.asarray(p)+M_ @ np.asarray(v, float)
    m.grid([[L((q*r*math.cos(a), q*r*math.sin(a), z*r)) for q, z in prof] for a in A], kind, [[(a, (z-.28)/1.48) for q, z in prof] for a in A], True)
    for k in range(4): a = pi/4+k*pi/2; m.tube([L(((q+.05)*r*math.cos(a), (q+.05)*r*math.sin(a), z*r)) for q, z in prof], r*.045, 5, 3)
    m.lathe([(r*.60, r*1.73), (r*.92, r*1.78), (r*.90, r*1.86), (r*.46, r*2.12), (r*.26, r*2.30), (r*.26, r*2.44), (0, r*2.50)], N_, 3, c=p, M=M3); m.tube([L((r*.34*math.cos(a), 0, r*(2.70+.34*math.sin(a)))) for a in np.linspace(0, 2*pi, 15)], r*.035, 5, 3)

# ---------------------------------------------------------------- sills
def road_h(prof, o): return float(np.interp(o, [q[0] for q in prof], [q[1] for q in prof]))
def sill(m, pa, s, prof, dphi, frame_at, floor=0., wide=.36, mat=4):
    """a row of worn threshold stones across an avenue; covers the gap between two pieces of paving"""
    w = prof[7][0]; E = [prof[0][0]+.01, (prof[0][0]-w)/2, -w-.02]+list(np.linspace(-w-.02, w+.02, 11)[1:-1])+[w+.02, (w+prof[-1][0])/2, prof[-1][0]-.01]; g = random.Random(int(abs(s)*100)+int((pa % 7)*1000))
    for a, b in zip(E, E[1:]):
        top = max([road_h(prof, a+(b-a)*k) for k in (.03, .5, .97)]+[floor])+.012+g.uniform(0, .006); o = (a+b)/2; p, m3 = frame_at(pa+dphi(o, s), s, (top-.10)/2, 0.); m.box(p, (wide+g.uniform(-.02, .02), abs(b-a)-.012, top+.10), mat, m3, top=.985)
