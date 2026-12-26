"""seawall materials"""
from swlib import *
import cam as C
ALLF = np.arange(FP0-2, F1+3); HAZE = (.42, .76, 1.02, 1)     # light at the horizon, shared by sky and far sea
def T(n):
    """film seconds inside any node tree"""
    v = n("ShaderNodeValue"); n.last.name = n.last.label = "SW_T"; key(n.t, 'nodes["%s"].outputs[0].default_value' % n.last.name, ALLF, ALLF/30.); return v
def geo(n, o): g = n("ShaderNodeNewGeometry", out=None); return g.outputs[o]
def at(n, name, o="Fac"): return n("ShaderNodeAttribute", attribute_name=name, out=None).outputs[o]
def noise(n, v, sc, det=4., ro=.55, dist=0., out=0, dim="3D", w=None):
    k = dict(Scale=sc, Detail=det, Roughness=ro, Distortion=dist)
    if w is not None: k["W"] = w; dim = "4D"
    x = n("ShaderNodeTexNoise", out=None, noise_dimensions=dim, **k); n.put(x.inputs["Vector"], v); return x.outputs[out]
def bounce():
    """sunlight thrown up by the sea: slow caustics on everything that faces the water (+X). Color in -> emission Color out"""
    g = bpy.data.node_groups.get("SW_bounce")
    if g: return g
    g = bpy.data.node_groups.new("SW_bounce", "ShaderNodeTree"); g.interface.new_socket("Color", in_out="INPUT", socket_type="NodeSocketColor"); g.interface.new_socket("Strength", in_out="INPUT", socket_type="NodeSocketFloat"); g.interface.new_socket("Color", in_out="OUTPUT", socket_type="NodeSocketColor")
    n = N(g); gi = n("NodeGroupInput", out=None); t = T(n); P_ = geo(n, "Position"); nx = n("ShaderNodeSeparateXYZ", geo(n, "Normal"), out=None).outputs[0]
    s3 = n("ShaderNodeSeparateXYZ", P_, out=None).outputs; im = bpy.data.images.load(HERE+r"\parts\caustic.png", check_existing=True); im.colorspace_settings.name = "Non-Color"; c = None
    for sc, ax, ay in ((1/170., .035, .022), (1/113., -.030, .026)):   # two layers of a baked picture sliding over each other: cheap, and it dances
        x = n("ShaderNodeTexImage", out=None, image=im); n.put(x.inputs[0], n("ShaderNodeCombineXYZ", n.m("ADD", n.m("MULTIPLY", n.m("ADD", s3[1], n.m("MULTIPLY", s3[0], .35)), sc), n.m("MULTIPLY", t, ax)), n.m("ADD", n.m("MULTIPLY", n.m("ADD", s3[2], n.m("MULTIPLY", s3[0], .22)), sc), n.m("MULTIPLY", t, ay)), 0.)); c = x.outputs[0] if c is None else n.m("MULTIPLY", n.m("ADD", n.m("MINIMUM", c, x.outputs[0]), n.m("MULTIPLY", n.m("MULTIPLY", c, x.outputs[0]), .5)), 4.2)
    f = n.m("POWER", n.m("MAXIMUM", n.m("ADD", n.m("MULTIPLY", nx, .72), .28), 0.), 1.4); s = n.m("MULTIPLY", n.m("ADD", n.m("MULTIPLY", n.m("MINIMUM", c, 3.), .85), .30), f)
    col = n.mix(1., gi.outputs[0], (.70, .97, 1., 1), "MULTIPLY"); o = n("NodeGroupOutput", out=None); g.links.new(n.sc(col, n.m("MULTIPLY", s, gi.outputs[1])), o.inputs[0]); return g
def add_bounce(n, sh, col, strength):
    x = n("ShaderNodeGroup", out=None, node_tree=bounce()); n.put(x.inputs[0], col); n.put(x.inputs[1], strength); e = n("ShaderNodeEmission", x.outputs[0], 1.); return n("ShaderNodeAddShader", sh, e)
def bump(n, h, strength, dist, nrm_=None):
    b = n("ShaderNodeBump", out=None, Strength=strength, Distance=dist, Height=h)
    if nrm_ is not None: n.put(b.inputs["Normal"], nrm_)
    return b.outputs[0]
EDGE = (.56, .30, .70, 1.55)      # border of the whale's white: share of the soft smudge, speckles from-to, darkening of the greys
def whale(m=None):
    if m is None: m = bpy.data.materials.new("SW_whale")
    m.use_nodes = True; m.node_tree.nodes.clear(); m.cycles.emission_sampling = "NONE"; n = N(m.node_tree); t = T(n); rp = at(n, "rp", "Vector"); wh = at(n, "white"); cav = at(n, "cav"); kd = at(n, "kind"); tb = at(n, "tub")
    n1 = noise(n, rp, .16, 4., .62); n2 = noise(n, rp, 1.1, 5., .65); n3 = noise(n, rp, 6., 4., .6)
    # black meets white: distance to the border in metres. A soft grey smudge, drawn out along the body, two or three metres wide; in it fine speckles, more white ones towards the belly, more black ones towards the back; far from the border only a rare faint freckle
    sd = at(n, "sd"); off = lambda x, k: n.m("MULTIPLY", n.m("SUBTRACT", x, .5), k); ql = n("ShaderNodeVectorMath", rp, (1., .42, 1.), operation="MULTIPLY")
    d_ = n.m("ADD", n.m("ADD", n.m("MULTIPLY", sd, .9), off(noise(n, ql, .34, 3., .55), 3.4)), off(noise(n, ql, 1.5, 4., .58), 3.0)); soft = n.mr(d_, -1.35, 1.55)
    spk = n.mr(n.m("ADD", soft, n.m("ADD", off(noise(n, rp, 4.6, 3., .6), 1.25), off(noise(n, rp, 11., 2., .6, w=5.), 1.7))), EDGE[1], EDGE[2])
    w = n.m("POWER", n.m("ADD", n.m("MULTIPLY", soft, EDGE[0]), n.m("MULTIPLY", spk, 1-EDGE[0])), EDGE[3])
    w = n.m("MULTIPLY", w, n.m("SUBTRACT", 1., n.m("MULTIPLY", n.mr(n.m("SUBTRACT", noise(n, rp, 3.1, 3., .6, w=9.), n.m("MULTIPLY", n.m("ABSOLUTE", sd), .022)), .60, .68), .42)))
    dark = n.mix(n.mr(n1, .3, .72), (.0065, .0088, .0125, 1), (.030, .038, .047, 1)); dark = n.mix(n.m("MULTIPLY", n.mr(n3, .55, .8), .35), dark, (.075, .085, .095, 1))
    bel = n.mix(n.mr(n1, .3, .7), (.50, .53, .53, 1), (.78, .80, .79, 1)); bel = n.mix(n.m("MULTIPLY", n.mr(n2, .5, .75), .45), bel, (.46, .43, .36, 1)); bel = n.mix(n.m("MULTIPLY", n.mr(noise(n, rp, 2.6, 5., .7), .60, .70), .75), bel, (.06, .065, .07, 1))
    col = n.mix(w, dark, bel); col = n.mix(n.m("MULTIPLY", cav, .80), col, n.mix(w, (.004, .005, .007, 1), (.115, .10, .105, 1)))
    # scars, each one drawn on its own (parts/skin_marks.py): rake marks of teeth, faded straight scratches, rings where barnacles sat
    sc = None
    for nm, at_ in (("body", "mu"), ("fluke", "fu")):
        im = bpy.data.images.load(HERE+r"\parts\scars_%s.png" % nm, check_existing=True); im.colorspace_settings.name = "Non-Color"; q = n("ShaderNodeSeparateXYZ", at(n, at_, "Vector"), out=None).outputs; x = n("ShaderNodeTexImage", out=None, image=im, extension="CLIP"); n.put(x.inputs[0], n("ShaderNodeCombineXYZ", q[0], q[1], 0.)); l = n.m("MULTIPLY", x.outputs[0], q[2]); sc = l if sc is None else n.m("MAXIMUM", sc, l)
    col = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", sc, .74), n.m("SUBTRACT", 1., n.m("MULTIPLY", w, .75))), col, (.32, .34, .35, 1)); col = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", tb, n.mr(n3, .35, .6)), .30), col, (.16, .165, .165, 1))
    barn = n.m("MULTIPLY", n.m("GREATER_THAN", kd, .5), n.m("LESS_THAN", kd, 1.5)); ey = n.m("GREATER_THAN", kd, 1.5); col = n.mix(barn, col, n.mix(n.mr(n3, .35, .65), (.22, .21, .18, 1), (.62, .60, .54, 1))); col = n.mix(ey, col, (.010, .007, .005, 1))
    # running water film
    fl = n.v("ADD", n.v("MULTIPLY", rp, (1.6, .16, 1.6)), n("ShaderNodeCombineXYZ", 0., n.m("MULTIPLY", t, -3.2), 0.)); f1 = noise(n, fl, 1., 4., .55, .6); f2 = noise(n, n.v("MULTIPLY", fl, (3.1, 3.1, 3.1)), 1., 2., .5)
    skin_ = bump(n, n.m("ADD", n3, n.m("MULTIPLY", noise(n, rp, 24., 3., .6), .5)), .35, .045); film = bump(n, n.m("ADD", f1, n.m("MULTIPLY", f2, .3)), .8, .16, skin_)
    b = n("ShaderNodeBsdfPrincipled", Base_Color=col, Roughness=n.m("ADD", n.m("MULTIPLY", n2, .22), n.m("MULTIPLY", barn, .3)), IOR=1.42, Normal=skin_, Coat_Weight=n.m("SUBTRACT", 1., n.m("MULTIPLY", barn, .6)), Coat_Roughness=.035, Coat_IOR=1.33, Coat_Normal=film)
    mout(n, add_bounce(n, b, col, .55)); return m
def whale_shadow():
    """top view of the whale as a soft picture, 150 m square, head at the bottom (u = .10 of the height)"""
    gaussian_filter = lambda a, s: gauss(gauss(a, s, 0), s, 1)
    v = np.load(HERE+r"\parts\whale_pts.npz")["v"]; h = np.histogram2d(v[:, 1]/150+.10, v[:, 0]/150+.5, 512, [[0, 1], [0, 1]])[0]; a = gaussian_filter(np.clip(gaussian_filter((h > 0).astype(float), 3)*2.2, 0, 1), 5.); im = bpy.data.images.new("SW_whaleshadow", 512, 512, float_buffer=False); im.colorspace_settings.name = "Non-Color"; im.pixels.foreach_set(np.repeat(np.clip(a, 0, 1).ravel(), 4).astype(np.float32)); im.pack(); return im
def sea():
    m, n = mat("SW_sea"); t = T(n); sc = at(n, "sc", "Vector"); h = at(n, "h"); fo = at(n, "foam"); rl = n("ShaderNodeLightPath", out=None).outputs["Ray Length"]
    mv = lambda a, b: n.v("ADD", sc, n("ShaderNodeCombineXYZ", n.m("MULTIPLY", t, a), n.m("MULTIPLY", t, b), 0.))
    warp = n.sc(n.v("SUBTRACT", noise(n, mv(.4, .3), .11, 3., .6, out=1), (.5, .5, .5)), 7.); p = n.v("ADD", mv(.3, .1), warp); ex = at(n, "exf")
    # foam: broken crests in patches; a lace of bubbles only where something churned the water (ship, falls, whale)
    fn = noise(n, n.v("MULTIPLY", p, (1.5, .75, 1.)), .75, 6., .72); fine = noise(n, n.v("MULTIPLY", p, (2.2, 1., 1.)), 3.0, 3., .70); gr = n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", fn, .5), 1.5), n.m("MULTIPLY", n.m("SUBTRACT", fine, .5), .9))
    # foam dissolves like the real thing: a full white core opens into round bubbles, then into a net of thin walls, then nothing. Three bubble sizes
    patch = n.mr(noise(n, mv(.5, .3), .021, 2., .5), .53, .68); cover = n.m("MAXIMUM", n.m("MULTIPLY", n.m("MULTIPLY", fo, 1.1), patch), 0.); cg = n.m("ADD", cover, gr)
    Mf = n.m("MAXIMUM", n.m("MULTIPLY", n.mr(cg, .50, 1.30), .96), n.mr(n.m("ADD", n.m("MULTIPLY", ex, 1.10), n.m("MULTIPLY", gr, 1.25)), .34, 1.42))
    def cells(scale, vec, less, soft):
        v = n("ShaderNodeTexVoronoi", out=None, voronoi_dimensions="2D", feature="DISTANCE_TO_EDGE", Scale=scale); n.put(v.inputs["Vector"], vec); w_ = n.m("MULTIPLY", n.m("SUBTRACT", Mf, less), .62); return n.mr(v.outputs[0], n.m("ADD", w_, soft), n.m("SUBTRACT", w_, soft))
    f = n.m("MAXIMUM", n.m("MAXIMUM", cells(.50, n.v("MULTIPLY", p, (1.5, .8, 1.)), .10, .030), cells(1.9, n.v("ADD", p, n.sc(warp, .3)), .22, .045)), cells(6.5, n.v("ADD", p, n.sc(warp, .5)), .34, .07))
    pz = n("ShaderNodeSeparateXYZ", geo(n, "Position"), out=None).outputs; fw = n.mr(pz[1], 700., 1900.); s3 = n("ShaderNodeSeparateXYZ", sc, out=None).outputs; up_ = n("ShaderNodeCombineXYZ", n.m("SUBTRACT", n.m("MULTIPLY", s3[0], .0030), n.m("MULTIPLY", t, .10)), n.m("MULTIPLY", s3[1], .0125), 0.); fz = noise(n, up_, 1., 6., .62, .7); fl2 = n("ShaderNodeTexVoronoi", out=None, feature="DISTANCE_TO_EDGE", Scale=2.1); n.put(fl2.inputs["Vector"], n.v("ADD", up_, n.sc(noise(n, up_, 1.7, 3., out=1), .55)))
    cz = n.m("MULTIPLY", n.mr(n.m("ADD", pz[2], n.m("MULTIPLY", n.m("SUBTRACT", fz, .5), 700.)), 900., 1650.), fw); fe = n.m("MULTIPLY", n.mr(n.m("ADD", pz[2], n.m("MULTIPLY", n.m("SUBTRACT", fz, .5), 620.)), 1560., 1690.), fw); flines = n.m("MULTIPLY", n.m("MULTIPLY", n.mr(fl2.outputs[0], .075, .012), n.mr(fz, .42, .66)), n.m("MULTIPLY", fw, .8)); f = n.m("MAXIMUM", f, n.m("MAXIMUM", fe, flines))
    lw = n("ShaderNodeLayerWeight", out=None, Blend=.35).outputs["Facing"]; swell = noise(n, sc, .006, 1.); deep = n.mix(n.mr(swell, .35, .65), (.000, .050, .085, 1), (.000, .105, .135, 1)); crest = n.mix(n.mr(h, -1.0, 6.5), deep, (.010, .42, .40, 1)); col = n.mix(n.m("MULTIPLY", n.mr(lw, .55, .95), .45), crest, (.02, .33, .36, 1))
    # the shadow of the whale under the surface (its real outline, softened by the depth)
    wu = n("ShaderNodeSeparateXYZ", at(n, "wuv", "Vector"), out=None).outputs; wb_ = n.m("MULTIPLY", n.m("SUBTRACT", noise(n, mv(1.2, .8), .10, 3.), .5), 9.); im = whale_shadow(); tx = n("ShaderNodeTexImage", out=None, image=im, extension="CLIP"); n.put(tx.inputs[0], n("ShaderNodeCombineXYZ", n.m("ADD", n.m("DIVIDE", n.m("ADD", wu[0], wb_), 150.), .5), n.m("ADD", n.m("DIVIDE", n.m("ADD", wu[1], wb_), 150.), .10), 0.))
    col = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", tx.outputs[0], wu[2]), .93), col, (.000, .010, .020, 1))
    far = n.mr(rl, 60., 1200., 1., .30); b1 = noise(n, n.v("MULTIPLY", mv(1.6, .6), (1.7, .62, 1.)), .42, 4., .56); b2 = noise(n, mv(-.7, 1.1), 3.4, 3., .62); rg = n.m("SUBTRACT", 1., n.m("ABSOLUTE", n.m("MULTIPLY", n.m("SUBTRACT", noise(n, n.v("MULTIPLY", mv(1.1, .9), (1.25, .8, 1.)), .17, 3., .5, .4), .5), 3.2))); nb = bump(n, n.m("ADD", n.m("ADD", b1, n.m("MULTIPLY", rg, 1.25)), n.m("MULTIPLY", b2, .15)), n.m("MULTIPLY", far, .95), .80, bump(n, fz, n.m("MULTIPLY", fw, .9), 60.))
    col = n.mix(n.m("MULTIPLY", fw, .8), col, n.mix(n.mr(fz, .34, .66), (.000, .040, .075, 1), (.002, .16, .20, 1))); col = n.mix(cz, col, (.015, .60, .56, 1))     # deep teal below, sunlit glass at the crest
    under = n.m("MULTIPLY", n.mr(n.m("ADD", n.m("MAXIMUM", cover, ex), n.m("MULTIPLY", n.m("SUBTRACT", fn, .5), .8)), .10, .90), .70); col = n.mix(under, col, (.08, .55, .56, 1))   # aerated water round the foam
    w = n("ShaderNodeBsdfPrincipled", Base_Color=col, Roughness=.045, IOR=1.333, Normal=nb, Specular_IOR_Level=.55); fs = n("ShaderNodeBsdfPrincipled", Base_Color=(.90, .95, .96, 1), Roughness=.75, Normal=nb, Specular_IOR_Level=.2)
    em = n("ShaderNodeEmission", n.sc(col, 1.), n.m("ADD", n.m("MULTIPLY", n.mr(h, .5, 7.), .35), n.m("MULTIPLY", cz, .55))); dy = n("ShaderNodeSeparateXYZ", n("ShaderNodeVectorMath", geo(n, "Position"), (0., -100., 0.), operation="ADD"), out=None).outputs[1]; hz = n.m("SUBTRACT", 1., n.m("EXPONENT", n.m("MULTIPLY", n.m("POWER", n.m("DIVIDE", n.m("MAXIMUM", dy, 0.), 15000.), 1.5), -1.)))      # far along the coast the sea fades into the same light as the horizon
    mout(n, n("ShaderNodeMixShader", hz, n("ShaderNodeMixShader", f, n("ShaderNodeAddShader", w, em), fs), n("ShaderNodeEmission", HAZE, 1.))); return m
def water(name="SW_water", tint=(.985, 1., 1.), bmp=.10, glow=0.):
    """clear water for the splash: true refraction, light passes in shadow rays"""
    m, n = mat(name); lp = n("ShaderNodeLightPath", out=None).outputs; P_ = geo(n, "Position"); nb = bump(n, noise(n, P_, .6, 1., .5), bmp, .30)
    g = n("ShaderNodeBsdfGlass", Color=(*tint, 1), Roughness=0., IOR=1.333, Normal=nb); tr = n("ShaderNodeBsdfTransparent", (.90, .98, .99, 1)); g = n("ShaderNodeMixShader", n.m("GREATER_THAN", lp["Transmission Depth"], 6.5), g, n("ShaderNodeEmission", (.10, .34, .66, 1), .9)); mout(n, n("ShaderNodeMixShader", lp["Is Shadow Ray"], g, tr)); return m
def film():
    """a torn sheet of water: one surface that stands for two. You see through it almost unbent; it shows itself by the sky it mirrors and by its ripples"""
    m, n = mat("SW_film"); lp = n("ShaderNodeLightPath", out=None).outputs; P_ = geo(n, "Position"); h = n.m("ADD", noise(n, P_, .55, 2., .5), n.m("MULTIPLY", noise(n, P_, 2.3, 1., .5), .16)); nb = bump(n, h, .55, .45); nr = bump(n, h, .8, .45)
    fr = n("ShaderNodeFresnel", IOR=1.333, Normal=nb); fr = n.m("MINIMUM", n.m("DIVIDE", n.m("MULTIPLY", fr, 2.), n.m("ADD", fr, 1.)), .34); rf = n("ShaderNodeBsdfRefraction", Color=(.95, .99, .995, 1), Roughness=0., IOR=1.055, Normal=nr); gl = n("ShaderNodeBsdfAnisotropic", Color=(1, 1, 1, 1), Roughness=0., Normal=nb)
    tr = n("ShaderNodeBsdfTransparent", (.93, .98, .99, 1)); graz = n.mr(n.m("ABSOLUTE", n("ShaderNodeVectorMath", geo(n, "Incoming"), nr, operation="DOT_PRODUCT", out=None).outputs["Value"]), .42, .60, 1., 0.); body = n("ShaderNodeMixShader", n.m("MAXIMUM", graz, n.m("GREATER_THAN", lp["Transmission Depth"], 5.5)), rf, tr); clear = n("ShaderNodeMixShader", lp["Is Shadow Ray"], n("ShaderNodeMixShader", fr, body, gl), tr)
    # where air is whipped in, the sheet turns white in streaks that break up into fine bubbles, and glows when the sun is behind it
    mk = at(n, "milk"); fl = n("ShaderNodeSeparateXYZ", at(n, "flow", "Vector"), out=None).outputs; fv = lambda a, b: n("ShaderNodeCombineXYZ", n.m("MULTIPLY", fl[0], a), n.m("MULTIPLY", fl[1], b), 0.)
    wr = n.sc(n.v("SUBTRACT", noise(n, fv(.16, .10), 1., 2., .5, out=1), (.5, .5, .5)), 1.6); N1 = noise(n, n.v("ADD", fv(.42, .075), wr), 1., 4., .60); N2 = noise(n, n.v("ADD", fv(1.9, .30), n.sc(wr, 2.6)), 1., 4., .66); rd = n.m("SUBTRACT", 1., n.m("ABSOLUTE", n.m("MULTIPLY", n.m("SUBTRACT", N2, .5), 4.2)))      # big torn curtains, fine threads in them
    N3 = noise(n, n.v("ADD", fv(5.5, 1.6), n.sc(wr, 5.)), 1., 3., .7); near = n.mr(lp["Ray Length"], 10., 55., -.24, .02)      # clearer close to the lens
    q = n.m("ADD", n.m("ADD", n.m("ADD", mk, near), n.m("MULTIPLY", n.m("SUBTRACT", N1, .5), 1.6)), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", rd, .55), .60), n.m("MULTIPLY", n.m("SUBTRACT", N3, .5), .70))); k = n.m("MULTIPLY", n.mr(q, .36, .92), .86); tone = n.mr(n.m("ADD", n.m("MULTIPLY", N2, .6), n.m("MULTIPLY", N3, .4)), .36, .62); nw = bump(n, n.m("ADD", n.m("ADD", N2, N1), n.m("MULTIPLY", N3, .4)), 1., .9)
    wh = n("ShaderNodeAddShader", n("ShaderNodeBsdfDiffuse", n.mix(tone, (.06, .27, .31, 1), (.62, .69, .71, 1)), Normal=nw), n("ShaderNodeBsdfTranslucent", n.mix(tone, (.05, .28, .32, 1), (.50, .58, .60, 1)), Normal=nw)); wh = n("ShaderNodeMixShader", n.m("MULTIPLY", fr, .7), wh, gl); mout(n, n("ShaderNodeMixShader", k, clear, wh)); return m
def pt_water():
    """exact full-sphere water for point clouds (idea and maths: frozenrain, fr_water.py)"""
    if bpy.data.materials.get("SW_ptwater"): return bpy.data.materials["SW_ptwater"]
    m, n = mat("SW_ptwater"); m.cycles.use_bump_map_correction = False; g = n("ShaderNodeNewGeometry", out=None).outputs; Nn, I = g["Normal"], g["Incoming"]; lp = n("ShaderNodeLightPath", out=None).outputs
    dot = lambda a, b: n("ShaderNodeVectorMath", a, b, operation="DOT_PRODUCT", out=None).outputs["Value"]
    c = n.m("MINIMUM", n.m("MAXIMUM", dot(I, Nn), .0005), .99999); ti = n.m("ARCCOSINE", c); tt = n.m("ARCSINE", n.m("DIVIDE", n.m("SINE", ti), 1.333)); dl = n.m("MULTIPLY", n.m("SUBTRACT", ti, tt), 2.); din = n.sc(I, -1.)
    tv = n("ShaderNodeVectorMath", n.v("SUBTRACT", n.sc(din, n.m("MULTIPLY", c, -1.)), Nn), operation="NORMALIZE"); do = n.v("ADD", n.sc(din, n.m("COSINE", dl)), n.sc(tv, n.m("SINE", dl))); nn = n("ShaderNodeVectorMath", n.v("SUBTRACT", din, n.sc(do, 10.)), operation="NORMALIZE")
    rf = n("ShaderNodeBsdfRefraction", Color=(1, 1, 1, 1), Roughness=0., IOR=10., Normal=nn); gl = n("ShaderNodeBsdfAnisotropic", Color=(1, 1, 1, 1), Roughness=0.); fr = n("ShaderNodeFresnel", IOR=1.333)
    mout(n, n("ShaderNodeMixShader", lp["Is Shadow Ray"], n("ShaderNodeMixShader", fr, rf, gl), n("ShaderNodeBsdfTransparent", (.8, .9, .93, 1)))); return m
def spray():
    """fine white spray: tiny drops too small to see through"""
    if bpy.data.materials.get("SW_spray"): return bpy.data.materials["SW_spray"]
    m, n = mat("SW_spray"); col = (.93, .97, .98, 1); b = n("ShaderNodeAddShader", n("ShaderNodeBsdfDiffuse", (.56, .60, .61, 1)), n("ShaderNodeBsdfTranslucent", (.42, .49, .52, 1))); sv = [n("ShaderNodeValue") for _ in range(3)]; nd = [q.node for q in sv]; D = C.sun(ALLF)
    for i, q in enumerate(nd): q.name = q.label = "SW_sun%d" % i; key(n.t, 'nodes["%s"].outputs[0].default_value' % q.name, ALLF, D[:, i])
    ca = n("ShaderNodeVectorMath", geo(n, "Incoming"), n("ShaderNodeCombineXYZ", *sv), operation="DOT_PRODUCT", out=None).outputs["Value"]; an = n.m("MULTIPLY", n.m("ARCCOSINE", ca), 180/math.pi)
    rb = n.ramp(n.mr(an, 38.5, 45.), (0, (0, 0, 0)), (.15, (.22, .02, .60)), (.32, (.02, .20, .95)), (.48, (.02, .75, .25)), (.62, (.95, .80, .03)), (.76, (1., .22, .01)), (.88, (.75, .01, .02)), (1., (0, 0, 0))); mout(n, n("ShaderNodeAddShader", add_bounce(n, b, col, .16), n("ShaderNodeEmission", rb, .9))); return m
def crest():
    """far spray: white, already half in the light of the horizon"""
    m, n = mat("SW_crest"); mout(n, n("ShaderNodeMixShader", .45, n("ShaderNodeBsdfDiffuse", (.85, .90, .93, 1)), n("ShaderNodeEmission", (.72, .88, 1., 1), 1.05))); return m
def tex(n, a, kind, scale, cs="sRGB", vec=None):
    import glob; f = [x for x in glob.glob(DL+r"\ph\%s\%s_%s*.jpg" % (a, a, kind))][0]; im = bpy.data.images.load(f, check_existing=True); im.colorspace_settings.name = cs; v = vec or n.sc(geo(n, "Position"), scale); x = n("ShaderNodeTexImage", out=None, image=im, projection="BOX", projection_blend=.25); n.put(x.inputs[0], v); return x.outputs[0]
def city():
    """slots: plaster, dark, turquoise tile, gold, shutters, stone trim, wood, green, magenta, pool"""
    L = []
    def fin(m, n, b, col, s=1.): mout(n, add_bounce(n, b, col, s*.33)); L.append(m)
    rnd = lambda n: n("ShaderNodeObjectInfo", out=None).outputs["Random"]
    m, n = mat("SW_plaster"); P_ = geo(n, "Position"); st = noise(n, n.v("MULTIPLY", P_, (.05, .5, .5)), 1., 3., .62); c = n.mix(n.mr(noise(n, P_, .07, 4.), .35, .7), (.86, .83, .77, 1), (.80, .775, .72, 1)); c = n.mix(n.m("MULTIPLY", n.mr(st, .52, .78), .42), c, (.52, .47, .39, 1)); di = n("ShaderNodeTexVoronoi", out=None, Scale=.0085, Randomness=1.); n.put(di.inputs["Vector"], n.v("ADD", n.v("MULTIPLY", P_, (0., 1., 1.)), n.sc(noise(n, P_, .02, 2., out=1), 18.))); dr = n("ShaderNodeSeparateColor", di.outputs["Color"], out=None).outputs[0]
    c = n.mix(1., c, n.ramp(dr, (0, (1., 1., 1.)), (.50, (1., .90, .74)), (.64, (1., 1., 1.)), (.80, (.98, .70, .52)), (.90, (1., .97, .90)), interp="CONSTANT"), "MULTIPLY")   # districts: white, sand, white, terracotta, ivory
    fin(m, n, n("ShaderNodeBsdfDiffuse", c), c, 1.05)
    m, n = mat("SW_dark"); c = (.018, .022, .028, 1); w_ = n("ShaderNodeTexWhiteNoise", out=None); n.put(w_.inputs[0], n("ShaderNodeVectorMath", n.sc(geo(n, "Position"), .22), operation="FLOOR")); lit = n.m("MULTIPLY", n.m("GREATER_THAN", w_.outputs["Value"], .80), 1.6)
    b_ = n("ShaderNodeAddShader", n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.12, IOR=1.5), n("ShaderNodeEmission", (1., .50, .16, 1), lit)); fin(m, n, b_, c, .5)
    m, n = mat("SW_tile"); P_ = geo(n, "Position"); v = n("ShaderNodeTexVoronoi", out=None, Scale=1.6); n.put(v.inputs["Vector"], P_); c = n.mix(v.outputs["Color"], (.010, .20, .26, 1), (.018, .36, .38, 1)); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.16, Coat_Weight=.6, Coat_Roughness=.05), c, .9)
    m, n = mat("SW_gold"); c = (.95, .60, .20, 1); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Metallic=1., Roughness=n.mr(noise(n, geo(n, "Position"), .8, 4.), .3, .7, .16, .34)), c, .35)
    m, n = mat("SW_shutter"); c = n.mix(n.mr(rnd(n), .3, .7), (.035, .22, .29, 1), (.05, .13, .30, 1)); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.5), c, .8)
    m, n = mat("SW_trim"); P_ = geo(n, "Position"); c = n.mix(n.mr(noise(n, P_, .35, 5., .65), .3, .75), (.72, .66, .56, 1), (.52, .45, .35, 1)); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.7), c, 1.)
    m, n = mat("SW_wood"); c = (.13, .075, .04, 1); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.7), c)
    for nm, a_, b_ in (("SW_green", (.022, .060, .014, 1), (.075, .14, .030, 1)), ("SW_magenta", (.55, .02, .16, 1), (.78, .06, .30, 1))):
        m, n = mat(nm); c = n.mix(n.mr(noise(n, geo(n, "Position"), 1.1, 3.), .3, .7), a_, b_); fin(m, n, n("ShaderNodeMixShader", .4, n("ShaderNodeBsdfDiffuse", c), n("ShaderNodeBsdfTranslucent", c)), c, 1.)
    m, n = mat("SW_pool"); c = (.02, .38, .42, 1); fin(m, n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=.03, IOR=1.33), c, 1.)
    return L
def rock():
    m, n = mat("SW_rock"); P_ = geo(n, "Position"); a = tex(n, "coast_sand_rocks_02", "diffuse", .035); pv = at(n, "paved"); s1 = noise(n, n.v("MULTIPLY", P_, (1.2, .22, .22)), .11, 4., .66); c = n.mix(n.mr(s1, .3, .72), (.30, .235, .17, 1), (.66, .56, .43, 1)); c = n.mix(.55, c, n.sc(a, 1.7), "MULTIPLY")
    v = n("ShaderNodeTexVoronoi", out=None, Scale=.55, feature="DISTANCE_TO_EDGE"); n.put(v.inputs["Vector"], P_); pc = n.mix(n.mr(v.outputs[0], .02, .06), (.20, .18, .155, 1), (.34, .31, .27, 1)); c = n.mix(n.mr(pv, .4, .7), c, pc)
    yy = n("ShaderNodeSeparateXYZ", P_, out=None).outputs[1]; fr = n("ShaderNodeMath", n.m("DIVIDE", n.m("SUBTRACT", yy, -190.+3*21.), 147.), operation="FRACT"); dc = n.m("MULTIPLY", n.m("MINIMUM", fr, n.m("SUBTRACT", 1., fr)), 147.); ca = n.m("MULTIPLY", n.m("LESS_THAN", dc, 5.6), n.mr(pv, .6, .9)); kb = n.m("MULTIPLY", n.m("LESS_THAN", dc, 6.6), n.mr(pv, .6, .9)); c = n.mix(kb, c, (.80, .77, .70, 1)); c = n.mix(ca, c, (.012, .36, .42, 1))   # canals
    mout(n, add_bounce(n, n("ShaderNodeBsdfPrincipled", Base_Color=c, Roughness=n.m("SUBTRACT", .85, n.m("MULTIPLY", ca, .80))), c, .38)); return m
