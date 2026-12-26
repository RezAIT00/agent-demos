"""materials of the night city"""
import bpy, os, sys
import fr_nodes as N, fr_motion as M
from fr_motion import FR
DL = r"{{FOLDER}}\downloads\frozenrain" if sys.platform == "win32" else ""
_im = {}
def img(name, tag, data):
    k = name+tag
    if k not in _im: i = bpy.data.images.load(os.path.join(DL, "tex", name, "%s_%s.jpg" % (name, tag))); i.colorspace_settings.name = "Non-Color" if data else "sRGB"; _im[k] = i
    return _im[k]
def tex(t, name, tag, vec, box=True):
    nd = t.n("ShaderNodeTexImage", {0: vec}); nd.image = img(name, tag, tag != "diff")
    if box: nd.projection = "BOX"; nd.projection_blend = .12
    return nd.outputs[0]
def rain_clock(t, m):
    """film time in seconds that stands still after the stop"""
    v = t.n("ShaderNodeValue"); v.name = "FR_clock"; import numpy as np; N.key_path(m.node_tree, 'nodes["FR_clock"].outputs[0].default_value', FR, np.minimum(FR, M.STOP+.0)/30.); return v.outputs[0]
def wall(key, texname, size, tint=(1, 1, 1), rough=(.25, .75), bump=.6, dirt=.55, val=1.):
    """rain-wet facade: box-mapped CC0 texture, soot and water streaks, a little darker and shinier low down"""
    m, t, o = N.material("FR_wall_"+key); tc = t.n("ShaderNodeTexCoord").outputs["Object"]; v = t.v("SCALE", tc, scale=1./size); oi = t.n("ShaderNodeObjectInfo")
    c = tex(t, texname, "diff", v); s = t.v("MULTIPLY", tc, (.55, .55, .035)); st = t.n("ShaderNodeTexNoise", {"Vector": s, "Scale": 2.2, "Detail": 5.}).outputs[0]; big = t.n("ShaderNodeTexNoise", {"Vector": tc, "Scale": .11, "Detail": 3.}).outputs[0]
    d = t.m("MULTIPLY", t.rng(st, .38, .62, 1.-dirt, 1.), t.rng(big, .3, .7, .72, 1.08)); hv = t.rng(oi.outputs["Random"], 0, 1, .75, 1.15)
    col = t.mix(1., t.mix(1., c, (*[a*val for a in tint], 1), "RGBA", "MULTIPLY"), t.xyz(*(3*[t.m("MULTIPLY", d, hv)])), "RGBA", "MULTIPLY")
    r = t.m("MULTIPLY", t.rng(tex(t, texname, "rough", v), 0, 1, *rough), t.rng(st, .35, .65, .62, 1.1)); b = t.n("ShaderNodeBump", {"Strength": bump, "Distance": .03, "Height": tex(t, texname, "disp", v)}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": col, "Roughness": r, "Normal": b, "Specular IOR Level": .5}, 0)); return m
def solid(key, col, rough=.4, metal=0., noise=.25):
    m, t, o = N.material("FR_"+key); tc = t.n("ShaderNodeTexCoord").outputs["Object"]; nz = t.n("ShaderNodeTexNoise", {"Vector": t.v("MULTIPLY", tc, (1, 1, .15)), "Scale": 1.7, "Detail": 5.}).outputs[0]
    k = t.rng(nz, .3, .7, 1-noise, 1+noise); t.set(o, 0, t.n("ShaderNodeBsdfPrincipled", {"Base Color": t.mix(1., (*col, 1), t.xyz(k, k, k), "RGBA", "MULTIPLY"), "Roughness": t.m("MULTIPLY", k, rough), "Metallic": metal}, 0)); return m
def glass():
    """window pane: clear, reflects by Fresnel, slightly wavy so reflections break like in real glass"""
    m, t, o = N.material("FR_glass"); tc = t.n("ShaderNodeTexCoord").outputs["Object"]; nz = t.n("ShaderNodeTexNoise", {"Vector": tc, "Scale": .55, "Detail": 1.}).outputs[0]; b = t.n("ShaderNodeBump", {"Strength": .22, "Distance": .05, "Height": nz}).outputs[0]
    fr = t.n("ShaderNodeFresnel", {"IOR": 1.62, "Normal": b}).outputs[0]; g = t.n("ShaderNodeBsdfAnisotropic", {"Color": (.92, .96, 1, 1), "Roughness": .02, "Normal": b}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeMixShader", {0: t.m("ADD", t.m("MULTIPLY", fr, 1.05), .03, clamp=True), 1: t.n("ShaderNodeBsdfTransparent", {0: (.80, .86, .86, 1)}).outputs[0], 2: g})); return m
WARM = [(0, (1, .36, .09)), (.30, (1, .50, .17)), (.62, (1, .66, .33)), (.80, (1, .82, .58)), (.92, (.75, .88, 1)), (1, (1, .16, .22))]
COOL = [(0, (.10, .55, 1)), (.16, (.42, .85, 1)), (.30, (.12, .42, 1)), (.38, (1, .50, .18)), (.62, (1, .40, .11)), (.78, (1, .64, .30)), (.86, (.16, 1, .74)), (.93, (1, .10, .46)), (1, (.52, .16, 1))]
def room():
    """lit rooms as pure emission: per-window switch, colour temperature, ceiling lamps, fall-off, furniture shadow. attribute rnd = (lit, tone, level, kind)"""
    m, t, o = N.material("FR_room"); a = t.n("ShaderNodeAttribute", attribute_name="rnd"); sp = t.n("ShaderNodeSeparateColor", {0: a.outputs[0]}).outputs; kind = a.outputs["Alpha"]; oi = t.n("ShaderNodeObjectInfo"); uv = t.sep(t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]); u, v = uv[0], uv[1]
    R = oi.outputs["Random"]; hs = lambda x, k: t.m("FRACT", t.m("ADD", x, t.m("MULTIPLY", R, k))); far = t.sep(oi.outputs["Color"])[0]; dens = oi.outputs["Alpha"]
    on = t.m("LESS_THAN", hs(sp[0], 7.31), dens); tone = hs(sp[1], 3.77); lev = hs(sp[2], 5.13)
    col = t.mix(far, t.ramp(tone, COOL), t.ramp(tone, WARM), "RGBA"); is_ = lambda q: t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", kind, q)), .05)
    du = t.m("SUBTRACT", u, .5); back = t.m("MULTIPLY", t.rng(v, 0, 1, .22, 1.), t.rng(t.m("MULTIPLY", du, du), 0, .25, 1., .45)); pic = t.n("ShaderNodeTexVoronoi", {"Vector": t.n("ShaderNodeCombineXYZ", {0: t.m("ADD", t.m("MULTIPLY", u, 3.1), t.m("MULTIPLY", sp[0], 91.)), 1: t.m("ADD", t.m("MULTIPLY", v, 2.3), t.m("MULTIPLY", sp[1], 57.)), 2: 0.}).outputs[0], "Scale": 1., "Randomness": .7}, distance="CHEBYCHEV"); stuff = t.rng(t.m("FRACT", t.m("MULTIPLY", t.sep(pic.outputs["Color"])[0], 7.)), 0, 1, .32, 1.1)
    back = t.m("MULTIPLY", back, stuff); lampu = t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", t.m("FRACT", t.m("MULTIPLY", u, 2.)), .5)), .17); lampv = t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", t.m("FRACT", t.m("MULTIPLY", v, 2.)), .5)), .36)
    ceil = t.m("ADD", .35, t.m("MULTIPLY", t.m("MULTIPLY", lampu, lampv), t.m("MULTIPLY", 7., t.m("GREATER_THAN", sp[2], .35)))); side = t.m("MULTIPLY", t.rng(v, 0, 1, .2, .75), t.rng(u, 0, 1, .5, 1.))
    fold = t.m("MULTIPLY", t.rng(t.m("SINE", t.m("ADD", t.m("MULTIPLY", u, 60.), t.m("MULTIPLY", t.m("SINE", t.m("MULTIPLY", u, 17.)), 2.))), -1, 1, .16, .46), t.rng(v, 0, 1, .35, 1.)); sl = t.m("FRACT", t.m("MULTIPLY", v, 21.)); slat = t.m("MULTIPLY", t.rng(sl, .25, 1., .05, .62), t.rng(du, -.5, .5, .55, 1.)); isb = t.m("GREATER_THAN", v, 1.5); cur = t.mix(isb, fold, slat); k = t.m("ADD", t.m("ADD", t.m("MULTIPLY", is_(0.), back), t.m("MULTIPLY", is_(.25), ceil)), t.m("ADD", t.m("ADD", t.m("MULTIPLY", is_(.5), .16), t.m("MULTIPLY", is_(.75), side)), t.m("MULTIPLY", is_(1.), cur)))
    e = t.m("MULTIPLY", t.m("MULTIPLY", k, on), t.m("POWER", 2., t.rng(lev, 0, 1, -2.2, 1.35))); em = t.n("ShaderNodeEmission", {0: col, 1: t.m("ADD", t.m("MULTIPLY", e, 1.05), t.m("MULTIPLY", k, .006))}).outputs[0]; t.set(o, 0, em); return m
def room_shop():
    """shop interiors: always lit, saturated, brighter near the ceiling, shelves as dark shapes"""
    m, t, o = N.material("FR_shop"); a = t.n("ShaderNodeAttribute", attribute_name="rnd"); sp = t.n("ShaderNodeSeparateColor", {0: a.outputs[0]}).outputs; kind = a.outputs["Alpha"]; oi = t.n("ShaderNodeObjectInfo"); uv = t.sep(t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]); R = oi.outputs["Random"]; far = t.sep(oi.outputs["Color"])[0]
    tone = t.m("FRACT", t.m("ADD", sp[1], t.m("MULTIPLY", R, 9.7))); col = t.mix(far, t.ramp(tone, [(0, (.35, .85, 1)), (.25, (.9, .95, 1)), (.45, (.25, .5, 1)), (.6, (1, .62, .28)), (.8, (1, .18, .55)), (1, (.45, 1, .85))], "CONSTANT"), t.ramp(tone, [(0, (1, .55, .2)), (.35, (1, .75, .45)), (.6, (1, .3, .1)), (.8, (1, .2, .3))], "CONSTANT"), "RGBA")
    # back wall: glowing shelves with goods of every height and colour
    gu, gv = t.m("ADD", t.m("MULTIPLY", uv[0], 17.), t.m("MULTIPLY", t.m("FLOOR", t.m("MULTIPLY", sp[0], 71.)), 17.)), t.m("MULTIPLY", uv[1], 4.6); fu, fv = t.m("FRACT", gu), t.m("FRACT", gv); wn = t.n("ShaderNodeTexWhiteNoise", {"Vector": t.xyz(t.m("FLOOR", gu), t.m("FLOOR", gv), t.m("FLOOR", t.m("MULTIPLY", sp[1], 57.)))}, noise_dimensions="3D"); hv = t.sep(wn.outputs["Color"])
    item = t.m("MULTIPLY", t.m("LESS_THAN", fv, t.rng(hv[0], 0, 1, .22, .88)), t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", fu, .5)), t.rng(hv[1], 0, 1, .16, .46))); board = t.m("LESS_THAN", fv, .07); is_ = lambda q: t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", kind, q)), .05)
    glowk = t.m("MULTIPLY", t.rng(fv, .1, 1., .30, 1.35), t.rng(uv[1], 0, 1, .55, 1.1)); kk = t.mix(item, glowk, t.rng(hv[2], 0, 1, .05, .75)); kk = t.mix(board, kk, .03); cb = t.mix(t.m("MULTIPLY", item, is_(0.)), t.mix(.08, col, (1, .80, .58, 1), "RGBA"), wn.outputs["Color"], "RGBA")
    lampk = t.m("MULTIPLY", t.m("LESS_THAN", t.m("ABSOLUTE", t.m("SUBTRACT", t.m("FRACT", t.m("MULTIPLY", uv[0], 3.)), .5)), .10), 6.)
    k = t.m("ADD", t.m("ADD", t.m("MULTIPLY", is_(0.), kk), t.m("MULTIPLY", is_(.25), t.m("ADD", .06, lampk))), t.m("ADD", t.m("MULTIPLY", is_(.5), .14), t.m("MULTIPLY", is_(.75), t.rng(uv[1], 0, 1, .15, .7))))
    t.set(o, 0, t.n("ShaderNodeEmission", {0: cb, 1: t.m("MULTIPLY", k, 1.5)}).outputs[0]); return m
def flood():
    """a hand of water over the sidewalk: black mirror with drop rings, ragged edge"""
    m, t, o = N.material("FR_flood"); p = t.n("ShaderNodeTexCoord").outputs["Object"]; ck = rain_clock(t, m); rp = t.m("ADD", ripple(t, p, ck, .55, .30, 3.), ripple(t, p, ck, .9, .45, 5.)); sw = t.n("ShaderNodeTexNoise", {"Vector": p, "Scale": 1.1, "Detail": 1.}).outputs[0]
    b = t.n("ShaderNodeBump", {"Strength": 1., "Distance": 1., "Height": t.m("ADD", t.m("MULTIPLY", rp, .10), t.m("MULTIPLY", sw, .0022))}).outputs[0]; fr = t.n("ShaderNodeFresnel", {"IOR": 1.333, "Normal": b}).outputs[0]; q = t.sep(p); nz = t.n("ShaderNodeTexNoise", {"Vector": p, "Scale": .8, "Detail": 5.}).outputs[0]
    ed = t.m("MINIMUM", t.m("MINIMUM", t.rng(q[0], 5.4, 7.4, 1., 0.), t.rng(q[1], .3, 3.5)), t.rng(q[1], 24., 29.5, 1., 0.)); a = t.rng(t.m("ADD", ed, t.m("MULTIPLY", t.m("SUBTRACT", nz, .5), .7)), .42, .50, 0., 1., True)
    t.set(o, 0, t.n("ShaderNodeMixShader", {0: t.m("MULTIPLY", a, t.m("MAXIMUM", fr, .74)), 1: t.n("ShaderNodeBsdfTransparent").outputs[0], 2: t.n("ShaderNodeBsdfAnisotropic", {"Color": (.86, .90, .97, 1), "Roughness": 0., "Normal": b}).outputs[0]}).outputs[0]); return m
def neon(core=3.3):
    """gas tube: the colour comes from the object, white-hot core toward the middle"""
    m, t, o = N.material("FR_neon"); oi = t.n("ShaderNodeObjectInfo"); lw = t.n("ShaderNodeLayerWeight", {0: .35}).outputs["Facing"]; at = t.n("ShaderNodeAttribute", attribute_name="rnd"); a = at.outputs["Color"]; al = at.outputs["Alpha"]; c = t.mix(t.m("MULTIPLY", t.rng(lw, .0, .8, .30, 0.), t.m("GREATER_THAN", al, .9)), a, (1, 1, 1, 1), "RGBA")
    fl = t.mix(t.m("MULTIPLY", t.m("GREATER_THAN", al, .19), t.m("LESS_THAN", al, .9)), 1., t.rng(t.m("POWER", t.m("SUBTRACT", 1., t.n("ShaderNodeLayerWeight", {0: .5}).outputs["Facing"]), 1.7), 0, 1, .16, 1.5)); em = t.n("ShaderNodeEmission", {0: c, 1: t.m("MULTIPLY", t.m("MULTIPLY", al, fl), core)}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeMixShader", {0: t.m("MULTIPLY", t.n("ShaderNodeFresnel", {0: 1.4}).outputs[0], .5), 1: em, 2: t.n("ShaderNodeBsdfAnisotropic", {"Roughness": .05}).outputs[0]})); return m
def glow(key, col, strength):
    m, t, o = N.material("FR_glow_"+key); t.set(o, 0, t.n("ShaderNodeEmission", {0: (*col, 1), 1: strength}, 0)); return m
def trail(key, col, strength, speed):
    """long-exposure light trails with pulses of traffic: they run, freeze with time, then run backwards. object colour R = slab position / 1000"""
    import numpy as np
    m, t, o = N.material("FR_"+key); v = t.n("ShaderNodeValue"); v.name = "FR_run"; f = FR.astype(float); N.key_path(m.node_tree, 'nodes["FR_run"].outputs[0].default_value', FR, np.where(f < M.STOP, f-M.STOP, np.where(f < 1171, 0, -(f-1171)*1.6*M.ss(f, 1171, 1185)))/30.)
    q = t.sep(t.n("ShaderNodeTexCoord").outputs["Object"]); s = t.m("ADD", q[1], t.m("MULTIPLY", t.sep(t.n("ShaderNodeObjectInfo").outputs["Color"])[0], 1000.)); lane = t.m("FLOOR", t.m("MULTIPLY", q[0], .74)); h = t.m("FRACT", t.m("MULTIPLY", t.m("SINE", t.m("MULTIPLY", lane, 12.99)), 437.5))
    x = t.m("FRACT", t.m("ADD", t.m("DIVIDE", t.m("SUBTRACT", s, t.m("MULTIPLY", v.outputs[0], t.m("MULTIPLY", speed, t.rng(h, 0, 1, .7, 1.3)))), t.rng(h, 0, 1, 31., 58.)), h)); dr = t.n("ShaderNodeValue"); dr.name = "FR_drain"; N.key_path(m.node_tree, 'nodes["FR_drain"].outputs[0].default_value', FR, 1-M.ss(f, 1126, 1158)); k = t.m("MULTIPLY", dr.outputs[0], t.m("ADD", .25, t.m("MULTIPLY", t.m("POWER", x, 5.), 2.6)))
    t.set(o, 0, t.n("ShaderNodeEmission", {0: (*col, 1), 1: t.m("MULTIPLY", k, strength)}, 0)); return m
def ripple(t, p, clock, cell, rmax, seed):
    """height field of raindrop rings: one drop per cell, its own beat; the clock stops with the world"""
    v = t.v("ADD", t.v("SCALE", p, scale=1./cell), (seed*3.7, seed*1.9, 0)); n = t.n("ShaderNodeTexVoronoi", {"Vector": v, "Scale": 1., "Randomness": .85}, voronoi_dimensions="2D"); d = t.m("MULTIPLY", n.outputs["Distance"], cell); h = t.sep(n.outputs["Color"])
    ph = t.m("FRACT", t.m("ADD", t.m("MULTIPLY", clock, t.rng(h[1], 0, 1, .9, 1.7)), h[0])); r = t.m("MULTIPLY", ph, rmax); x = t.m("DIVIDE", t.m("SUBTRACT", d, r), t.m("ADD", .006, t.m("MULTIPLY", ph, .016)))
    return t.m("MULTIPLY", t.m("MULTIPLY", t.m("COSINE", t.m("MULTIPLY", x, 2.6)), t.m("EXPONENT", t.m("MULTIPLY", t.m("MULTIPLY", x, x), -.35))), t.m("MULTIPLY", t.m("SUBTRACT", 1., ph), t.m("MULTIPLY", .0042, t.rng(ph, 0, .08))))
MIRROR_C, MIRROR_R = (-4.5, 4., 0.), (13., 20., 1.)          # the flooded stretch of street we dive at and skim over (y -16 to 24)
def road(kind="road"):
    """wet asphalt with mirror puddles and raindrop rings. UV map = metres (x, distance along the avenue)"""
    m, t, o = N.material("FR_"+kind); p = t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; tx, sz = ("asphalt_02", 3.2) if kind == "road" else ("concrete_pavers", 2.6); v = t.v("SCALE", p, scale=1./sz); ck = rain_clock(t, m)
    c = tex(t, tx, "diff", v, False); ro = tex(t, tx, "rough", v, False); dp = tex(t, tx, "disp", v, False); x = t.sep(p)[0]
    lvl = puddle_level(t, p, dp)
    pud = t.rng(lvl, .515, .540, 0, 1, True) if kind == "road" else t.rng(lvl, .475, .505, 0, 1, True); wet = t.rng(lvl, .30, .53, 0, 1, True)
    b0 = t.n("ShaderNodeBump", {"Strength": .55, "Distance": .012, "Height": dp}).outputs[0]; rp = t.m("ADD", t.m("ADD", ripple(t, p, ck, .34, .19, 1.), ripple(t, p, ck, .23, .12, 2.)), ripple(t, p, ck, .55, .30, 3.)); sw = t.m("MULTIPLY", t.n("ShaderNodeTexNoise", {"Vector": p, "Scale": 2.2, "Detail": 2.}).outputs[0], .0012)
    mir = t.rng(t.v("LENGTH", t.v("DIVIDE", t.v("SUBTRACT", p, MIRROR_C), MIRROR_R)), .70, 1.05, 1., 0., True)
    import numpy as np, fr_motion as M; fc = FR.astype(float); calm = t.n("ShaderNodeValue"); calm.name = "FR_calm"; N.key_path(m.node_tree, 'nodes["FR_calm"].outputs[0].default_value', FR, .035+.27*M.ss(fc, 961, 971)*(1-M.ss(fc, 983, 997)))          # rain beats on the big mirror while we fall; it lies still when time stops
    b1 = t.n("ShaderNodeBump", {"Strength": 1., "Distance": 1., "Height": t.m("MULTIPLY", t.m("ADD", t.m("MULTIPLY", rp, t.rng(mir, 0, 1, 1., calm.outputs[0])), t.m("MULTIPLY", sw, t.rng(mir, 0, 1, 1., .5))), 1.)}).outputs[0]
    mark = None
    base = t.mix(t.m("MAXIMUM", pud, t.m("MULTIPLY", wet, .75)), t.mix(1., c, (.17, .18, .20, 1), "RGBA", "MULTIPLY"), t.mix(1., c, (.12, .13, .15, 1), "RGBA", "MULTIPLY"), "RGBA")
    dry = t.n("ShaderNodeBsdfPrincipled", {"Base Color": base, "Roughness": t.m("MULTIPLY", t.rng(ro, 0, 1, .22, .62), t.rng(wet, 0, 1, 1., .45)), "Normal": b0, "Specular IOR Level": .6, "Coat Weight": t.m("MULTIPLY", wet, .8), "Coat Roughness": .09, "Coat IOR": 1.33}).outputs[0]
    wat = t.n("ShaderNodeBsdfPrincipled", {"Base Color": t.mix(1., c, (.21, .225, .25, 1), "RGBA", "MULTIPLY"), "Roughness": .0, "IOR": 1.333, "Normal": b1, "Specular IOR Level": .5}).outputs[0]
    if kind == "road": wat = t.n("ShaderNodeMixShader", {0: t.m("MULTIPLY", mir, .78), 1: wat, 2: t.n("ShaderNodeBsdfAnisotropic", {"Color": (.86, .90, .96, 1), "Roughness": 0., "Normal": b1}).outputs[0]}).outputs[0]       # the skim: a black mirror
    if kind == "road":       # a rained-on street at night is a dark mirror: the neon lies in it from every side
        n2 = t.n("ShaderNodeBump", {"Strength": .35, "Distance": .010, "Height": dp}).outputs[0]; dry = t.n("ShaderNodeMixShader", {0: t.m("ADD", .20, t.m("MULTIPLY", wet, .30)), 1: dry, 2: t.n("ShaderNodeBsdfAnisotropic", {"Color": (.84, .88, .95, 1), "Roughness": t.rng(wet, 0, 1, .24, .07), "Normal": n2}).outputs[0]}).outputs[0]
    t.set(o, 0, t.n("ShaderNodeMixShader", {0: pud, 1: dry, 2: wat})); return m
def puddle_level(t, p, dp=None):
    n1 = t.n("ShaderNodeTexNoise", {"Vector": t.v("MULTIPLY", p, (1., .34, 1.)), "Scale": .30, "Detail": 6., "Roughness": .60}).outputs[0]
    e = t.v("LENGTH", t.v("DIVIDE", t.v("SUBTRACT", p, MIRROR_C), MIRROR_R)); n1 = t.m("ADD", n1, t.rng(e, .55, 1.15, .17, 0., True))      # the big mirror we skim over
    return n1 if dp is None else t.m("ADD", n1, t.m("MULTIPLY", t.m("SUBTRACT", dp, .5), .12))
def paint():
    m, t, o = N.material("FR_paint"); p = t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]; nz = t.n("ShaderNodeTexNoise", {"Vector": p, "Scale": 9., "Detail": 8., "Roughness": .7}).outputs[0]
    # the lens skims right over the centre line at 989-997, there it would be one white smear: worn off by then (after the plates)
    import fr_motion as M; sk = t.n("ShaderNodeValue"); sk.name = "FR_skim"; N.key_path(m.node_tree, 'nodes["FR_skim"].outputs[0].default_value', M.FR, M.ss(M.FR.astype(float), 979, 988)); worn = t.mix(sk.outputs[0], 1., t.rng(t.v("LENGTH", t.v("DIVIDE", t.v("SUBTRACT", p, (0., -6., 0.)), (5., 9., 1.))), 1., 1.35))
    pr = t.n("ShaderNodeBsdfPrincipled", {"Base Color": (.27, .28, .27, 1), "Roughness": .30, "Coat Weight": .8, "Coat Roughness": .07}).outputs[0]; t.set(o, 0, t.n("ShaderNodeMixShader", {0: t.m("MULTIPLY", t.m("MULTIPLY", worn, t.rng(nz, .30, .40, .35, .85)), t.m("MULTIPLY", t.rng(puddle_level(t, p), .49, .53, 1., .0), t.rng(t.v("LENGTH", t.v("DIVIDE", t.v("SUBTRACT", p, MIRROR_C), MIRROR_R)), 1.05, 1.3))), 1: t.n("ShaderNodeBsdfTransparent").outputs[0], 2: pr})); return m
