import numpy as np, bpy
from a3geo import *
import a3lib as A


def rock_layers(n, co, moss=.55, wet=None, scale=1.0, dark=1.0):
    """basalt colour/height/roughness with moss on ledges, lichen, rust and water streaks"""
    t1, t2 = tex2(n, "dark_rock", co, 5.5 * scale), tex(n, "dark_rock_02", co, 13 * scale, rot=.7)
    h1, h2 = tex2(n, "dark_rock", co, 5.5 * scale, "disp"), tex(n, "dark_rock_02", co, 13 * scale, "disp", rot=.7)
    big = n.noise(co, .06, 5, .6)
    c = n.mix(n.rng(big, .4, .62), t1, t2)
    c = n.mix(1.0, n("HueSaturation", Saturation=.38, Color=c).outputs[0], tuple(v * dark for v in (1.00, 1.03, 1.10)), "MULTIPLY")     # charcoal, faintly blue
    c = n.mix(n.rng(n.noise(co, .22, 4), .60, .78, 0, .45), c, (.070, .048, .034))                      # rusty
    g = n("NewGeometry")
    nz = n("SeparateXYZ", Vector=n("VectorTransform", {"vector_type": "NORMAL", "convert_from": "WORLD", "convert_to": "OBJECT"}, Vector=g.outputs["Normal"]).outputs[0]).outputs[2]
    st = n.noise(n("Mapping", Vector=co, Scale=(.6, .6, .05)).outputs[0], 1.0, 5, .65)
    c = n.mix(n.rng(st, .56, .72, 0, .6), c, n.mix(1.0, c, (.35, .36, .36), "MULTIPLY"))
    li = n.noise(co, 1.6, 6, .72)
    c = n.mix(n.rng(li, .60, .70, 0, .5), c, (.19, .19, .155))
    mt = tex2(n, "aerial_grass_rock", co, 4.0)
    mc = n.mix(.45, mt, n.ramp(n.noise(co, .5, 5, .65), [(.3, (.026, .046, .016)), (.55, (.058, .092, .028)), (.75, (.112, .142, .046))]))
    mn = n.noise(co, .30, 6, .68)
    mk = n.m("ADD", nz, n.m("MULTIPLY", n.m("SUBTRACT", mn.outputs[0], .5), 1.5))
    m0 = n.rng(mk, .62 - .55 * moss, .95 - .55 * moss, 0, 1, "SMOOTHSTEP")
    m0 = n.m("MULTIPLY", m0, n.m("SUBTRACT", 1.0, n.m("MULTIPLY", n.attr("nomoss").outputs[2], .92)))          # no moss lines on the joints of the columns
    c = n.mix(m0, c, mc)
    rough = n.mixf(n.rng(st, .56, .72), .82, .30)
    if wet is not None:
        c = n.mix(wet, c, n.mix(1.0, c, (.36, .38, .38), "MULTIPLY"))
        rough = n.mixf(wet, rough, .16)
    rough = n.mixf(m0, rough, .95)
    h = n.m("ADD", n.m("ADD", n.m("MULTIPLY", lum(n, h1), .42), n.m("MULTIPLY", lum(n, h2), .75)), n.m("MULTIPLY", m0, n.m("MULTIPLY", n.noise(co, 7, 4, .7).outputs[0], .30)))
    return c, h, rough, m0


def rock(name, moss=.55, wet=False, dist=.6, scale=1.0, dark=1.0):
    m, n = A.material(name)
    co = n("TexCoord").outputs["Object"]
    c, h, r, _ = rock_layers(n, co, moss, n.attr("wet").outputs[2] if wet else None, scale, dark)
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=r, Normal=n("Bump", Strength=1.0, Distance=dist, Height=h).outputs[0]))
    return m


def terrain():
    m, n = A.material("is_terrain")
    co = n("TexCoord").outputs["Object"]
    at = lambda k: n.attr(k).outputs[2]
    sand, wet, moss, snow, gravel, sinter, bog, scree, stream, ochre, scoria, field, fresh, lime, rhyo, purp, hot = (at(k) for k in ("sand", "wet", "moss", "snow", "gravel", "sinter", "bog", "scree", "stream", "ochre", "scoria", "field", "fresh", "lime", "rhyo", "purp", "hot"))
    rc, rh, rr, _ = rock_layers(n, co, .22)
    # black sand: ripples, pebbles, damp patches
    rip = tex2(n, "aerial_beach_01", co, 9, "disp")
    ds = tex2(n, "damp_beach_sand", co, 2.6)
    sc = n.mix(.55, n.mix(1.0, ds, (.115, .112, .120), "MULTIPLY"), n.ramp(n.noise(co, .35, 6, .65), [(.35, (.016, .016, .018)), (.7, (.044, .042, .043))]))
    gr = n("TexVoronoi", Vector=co, Scale=9.0)
    peb = n.m("MULTIPLY", n.rng(gr.outputs[0], .32, .16), n.rng(n.noise(co, .45, 5, .7), .52, .66))
    sc = n.mix(peb, sc, n.mix(1.0, gr.outputs[1], (.10, .10, .11), "MULTIPLY"))
    wn = n.noise(co, .16, 5, .6)
    w = n.m("MULTIPLY", wet, n.rng(wn, .28, .55, .55, 1))
    sc = n.mix(w, sc, (.0060, .0062, .0072))
    sr = n.mixf(w, .88, n.rng(n.noise(co, 1.3, 4), .35, .65, .035, .20))
    sh = n.m("MULTIPLY", n.m("ADD", n.m("MULTIPLY", lum(n, rip), .16), n.m("MULTIPLY", peb, .07)), n.mixf(w, 1, .10))
    # moss + turf
    mt = tex2(n, "aerial_grass_rock", co, 5.0)
    mn = n.noise(co, .11, 6, .65)
    mc = n.mix(.5, mt, n.ramp(mn, [(.30, (.030, .050, .017)), (.5, (.054, .088, .028)), (.7, (.092, .124, .042))]))
    gt = tex2(n, "sparse_grass", co, 3.6)
    gc = n.mix(.62, n.mix(1.0, gt, (.80, .92, .55), "MULTIPLY"), n.ramp(n.noise(co, .045, 6, .6), [(.3, (.030, .062, .012)), (.52, (.060, .108, .026)), (.72, (.108, .138, .044))]))
    tuft = n.noise(co, 2.3, 5, .72); gc = n.mix(1.0, gc, n.ramp(tuft, [(.34, (.42, .46, .40)), (.52, (1, 1, 1)), (.70, (1.55, 1.45, 1.25))]), "MULTIPLY")                # grass tufts seen from 20 m up
    mh = n.m("ADD", n.m("MULTIPLY", n.noise(co, 1.4, 6, .7).outputs[0], .55), n.m("MULTIPLY", lum(n, tex2(n, "aerial_grass_rock", co, 5.0, "disp")), .35))
    g = n("NewGeometry")
    nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]
    steep = n.rng(n.m("ADD", nz, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .35, 5, .65).outputs[0], .5), .40)), .70, .88, 1, 0, "SMOOTHSTEP")
    grav = n.mix(1.0, n("HueSaturation", Saturation=.30, Color=tex2(n, "gravelly_sand", co, 2.2)).outputs[0], (.24, .25, .27), "MULTIPLY")
    # heath: crowberry, dwarf birch, dry grass, frost boils of bare gravel
    ht = n.noise(co, .055, 7, .68, .5); hc = n.ramp(ht, [(.30, (.060, .066, .022)), (.38, (.120, .058, .024)), (.46, (.092, .108, .030)), (.55, (.056, .092, .022)), (.64, (.110, .120, .034)), (.74, (.170, .150, .060))])
    hc = n.mix(.40, hc, n.mix(1.0, gt, (1.0, .74, .48), "MULTIPLY")); hf = n.noise(co, 1.25, 7, .76); hc = n.mix(1.0, hc, n.ramp(hf, [(.36, (.28, .28, .27)), (.50, (.95, .95, .95)), (.66, (1.75, 1.6, 1.35))]), "MULTIPLY")
    boil = n.rng(n.m("ADD", n.noise(co, .17, 7, .74).outputs[0], n.m("MULTIPLY", n.m("SUBTRACT", hf.outputs[0], .5), .25)), .57, .62); hc = n.mix(boil, hc, n.mix(1.0, grav, (1.15, 1.05, .95), "MULTIPLY"))
    c, h, r = n.mix(field, hc, gc), n.m("ADD", n.m("MULTIPLY", mh, .40), n.m("MULTIPLY", tuft.outputs[0], .55)), .93
    bn = n.noise(co, .42, 6, .7); bc = n.ramp(bn, [(.34, (.016, .017, .012)), (.46, (.046, .046, .016)), (.58, (.098, .088, .026)), (.70, (.150, .118, .040))]); bw = n.rng(n.m("ADD", bn.outputs[0], n.m("MULTIPLY", n.m("SUBTRACT", hf.outputs[0], .5), .3)), .42, .37)          # bog: sedge, moss, black pools between
    c, h, r = n.mix(bog, c, bc), n.mixf(n.m("MULTIPLY", bog, bw), h, .0), n.mixf(n.m("MULTIPLY", bog, bw), r, .07)
    c, h = n.mix(moss, c, mc), n.mixf(moss, h, n.m("MULTIPLY", mh, .7))
    vs = n("TexVoronoi", Vector=n.mix(.12, co, n.noise(co, 1.6, 4).outputs[1]), Scale=1.5); v2 = n("TexVoronoi", Vector=co, Scale=4.6); st_ = n.mix(.5, n.mix(1.0, n("HueSaturation", Saturation=.12, Color=vs.outputs[1]).outputs[0], (.20, .185, .175), "MULTIPLY"), n.mix(1.0, n("HueSaturation", Saturation=.10, Color=v2.outputs[1]).outputs[0], (.22, .20, .19), "MULTIPLY"))
    st_ = n.mix(n.rng(n.noise(co, .6, 6, .7), .50, .62, 0, .8), st_, n.mix(.5, mc, (.13, .13, .05))); sq_ = n.rng(n.m("ADD", scree, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .30, 7, .74).outputs[0], .5), 1.1)), .42, .62); sh_ = n.m("SUBTRACT", .8, n.m("ADD", n.m("MULTIPLY", vs.outputs[0], .75), n.m("MULTIPLY", v2.outputs[0], .25)))
    c, h, r = n.mix(sq_, c, st_), n.mixf(sq_, h, sh_), n.mixf(sq_, r, .85)
    sc_ = n.ramp(n.noise(co, .20, 6, .7), [(.36, (.026, .021, .020)), (.52, (.070, .030, .022)), (.66, (.135, .042, .024))]); c, h = n.mix(scoria, c, n.mix(1.0, sc_, n.ramp(hf, [(.36, (.4, .4, .4)), (.64, (1.6, 1.6, 1.6))]), "MULTIPLY")), n.mixf(scoria, h, n.m("MULTIPLY", hf.outputs[0], .6))
    oc = n.ramp(n.noise(co, .33, 6, .68), [(.34, (.34, .33, .31)), (.46, (.42, .30, .14)), (.56, (.34, .13, .055)), (.66, (.46, .38, .20)), (.76, (.20, .19, .18))]); c, h, r = n.mix(ochre, c, oc), n.mixf(ochre, h, n.m("MULTIPLY", hf.outputs[0], .25)), n.mixf(ochre, r, .55); c = n("HueSaturation", Value=1.42, Saturation=.96, Color=c).outputs[0]          # the land side lies in the shade of the sun: lighter ground, or nobody can read it
    # the four loud colours of the land: woolly lime moss, purple lupins, painted rhyolite, new black lava with moss in its furrows
    lk = n.noise(co, .040, 6, .62); lm_ = n.ramp(n.m("ADD", lk.outputs[0], n.m("MULTIPLY", n.m("SUBTRACT", tuft.outputs[0], .5), .22)), [(.28, (.105, .078, .042)), (.36, (.072, .082, .024)), (.45, (.118, .138, .026)), (.54, (.190, .203, .036)), (.60, (.262, .250, .052)), (.66, (.128, .100, .046)), (.74, (.150, .148, .118))]); lm_ = n.mix(1.0, lm_, n.ramp(n.noise(co, 1.1, 6, .7).outputs[0], [(.32, (.45, .50, .42)), (.52, (1, 1, 1)), (.70, (1.35, 1.30, 1.2))]), "MULTIPLY")
    le = n.rng(n.m("ADD", lime, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .22, 7, .72).outputs[0], .5), .9)), .38, .60); c, h, r = n.mix(le, c, lm_), n.mixf(le, h, n.m("MULTIPLY", n.noise(co, 1.1, 6, .7).outputs[0], .85)), n.mixf(le, r, .95)
    pu = n.m("MULTIPLY", n.rng(n.m("ADD", purp, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .35, 6, .7).outputs[0], .5), .8)), .40, .62), n.rng(tuft.outputs[0], .36, .52, .12, .62)); c = n.mix(pu, c, (.088, .078, .165))
    ry = n.noise(n.mix(.35, co, n.noise(co, .05, 5, .6).outputs[1]), .034, 6, .66, .8); rk_ = n.ramp(ry, [(.30, (.38, .20, .15)), (.38, (.56, .33, .20)), (.45, (.62, .50, .32)), (.50, (.55, .21, .065)), (.56, (.62, .40, .12)), (.61, (.45, .42, .33)), (.66, (.30, .34, .24)), (.74, (.50, .26, .22))]); gu = n.noise(n("Mapping", Vector=co, Scale=(.5, .5, .10)).outputs[0], 1.0, 6, .72).outputs[0]; rk_ = n.mix(1.0, rk_, n.ramp(gu, [(.32, (.52, .50, .50)), (.50, (.95, .95, .95)), (.68, (1.30, 1.28, 1.22))]), "MULTIPLY")
    re = n.rng(n.m("ADD", rhyo, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .25, 6, .7).outputs[0], .5), .6)), .36, .62); c, h, r = n.mix(re, c, rk_), n.mixf(re, h, n.m("MULTIPLY", gu, .7)), n.mixf(re, r, .9)
    fb = n("TexVoronoi", Vector=n.mix(.22, co, n.noise(co, .9, 5).outputs[1]), Scale=.95); fc = n.mix(1.0, n.ramp(n("SeparateColor", Color=fb.outputs[1]).outputs[0], [(0, (.013, .013, .015)), (.6, (.026, .025, .026)), (1, (.048, .043, .042))]), n.ramp(n.noise(co, 2.1, 7, .76).outputs[0], [(.34, (.4, .4, .4)), (.52, (1, 1, 1)), (.68, (2.1, 2.0, 1.9))]), "MULTIPLY"); fh = n.m("SUBTRACT", n.m("MULTIPLY", n.noise(co, 1.6, 7, .75).outputs[0], 1.1), n.m("MULTIPLY", fb.outputs[0], .8))
    fc = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", n.rng(n.noise(co, .33, 7, .74).outputs[0], .56, .64), n.rng(fresh, 1.0, .55, .0, .9)), n.m("SUBTRACT", 1.0, hot)), fc, lm_); c, h, r = n.mix(fresh, c, fc), n.mixf(fresh, h, fh), n.mixf(fresh, r, .72)
    c, h, r = n.mix(gravel, c, grav), n.mixf(gravel, h, n.m("MULTIPLY", lum(n, tex2(n, "gravelly_sand", co, 2.2, "disp")), .12)), r
    stp = n.m("MULTIPLY", steep, n.m("SUBTRACT", 1.0, n.m("MAXIMUM", n.m("MAXIMUM", rhyo, fresh), scoria))); c, h, r = n.mix(stp, c, rc), n.mixf(stp, h, rh), n.mixf(stp, r, rr)
    xy_ = n("SeparateXYZ", Vector=co); ff = n.m("MULTIPLY", n.rng(xy_.outputs[0], 158, 184), n.rng(n.m("ADD", xy_.outputs[1], n.m("MULTIPLY", n.noise(co, .03, 4).outputs[0], 40)), 948, 984))          # the slope behind the town: a pile of old lava flows with green ledges between
    zb = n.m("FRACT", n.m("ADD", n.m("DIVIDE", xy_.outputs[2], 27.0), n.m("MULTIPLY", n.noise(co, .020, 6, .66).outputs[0], 4.2))); led = n.rng(n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.m("ABSOLUTE", n.m("SUBTRACT", n.m("MULTIPLY", zb, 2.0), 1.0))), .30), n.m("ADD", n.m("MULTIPLY", n.noise(co, .13, 7, .72).outputs[0], .55), n.m("MULTIPLY", n.noise(co, .028, 6, .68).outputs[0], .62))), .72, .84); lr = n.mix(1.0, rc, (3.6, 3.4, 3.15), "MULTIPLY"); lr = n.mix(n.rng(n.noise(n("Mapping", Vector=co, Scale=(.5, .5, .05)).outputs[0], 1.0, 5, .65), .55, .66, 0, .35), lr, (.19, .175, .15)); gl_ = n.mix(n.rng(n.noise(co, .4, 6, .7), .4, .62), n.mix(1.0, gc, (1.35, 1.25, 1.2), "MULTIPLY"), (.105, .098, .046)); c = n.mix(ff, c, n.mix(n.mixf(steep, 1.0, led), lr, gl_))
    c, h, r = n.mix(sand, c, sc), n.mixf(sand, h, sh), n.mixf(sand, r, sr)
    sn = n.m("MULTIPLY", snow, n.rng(n.m("ADD", nz, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .12, 6, .65).outputs[0], .5), .9)), .55, .72))
    c, h, r = n.mix(sn, c, n.mix(1.0, tex2(n, "snow_field_aerial", co, 24), (1.25, 1.27, 1.32), "MULTIPLY")), n.mixf(sn, h, .4), n.mixf(sn, r, .6)
    sv = n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=n.mix(.2, co, n.noise(co, .8, 4).outputs[1]), Scale=1.6, Smoothness=.5).outputs[0]
    si = n.mix(n.rng(n.noise(co, .45, 6, .7), .42, .60), (.46, .43, .38), (.34, .17, .055))                    # silica crust with orange bacterial runoff
    si = n.mix(n.rng(n.noise(co, .25, 5, .6), .52, .66), si, (.20, .19, .17))
    c, h, r = n.mix(sinter, c, si), n.mixf(sinter, h, n.m("MULTIPLY", sv, .25)), n.mixf(sinter, r, .18)
    sw = n.m("MULTIPLY", n.rng(n.m("ADD", stream, n.m("MULTIPLY", n.m("SUBTRACT", hf.outputs[0], .5), .5)), .80, .92), n.m("SUBTRACT", 1.0, sand)); rp = n("TexNoise", Vector=n("Mapping", Vector=co, Scale=(1.0, 1.0, .25)).outputs[0], Scale=1.5, Detail=6.0, Roughness=.68, Distortion=1.2).outputs[0]; fk = n.rng(n("TexNoise", Vector=co, Scale=2.6, Detail=6.0, Roughness=.75, Distortion=2.0).outputs[0], .60, .68, 0, .85); c, h, r = n.mix(sw, c, n.mix(fk, (.014, .030, .030), (.50, .54, .54))), n.mixf(sw, h, n.m("ADD", n.m("MULTIPLY", rp, .55), n.m("MULTIPLY", fk, .10))), n.mixf(sw, r, n.mixf(fk, .07, .6))          # open water in the becks: ripples and threads of foam
    p = n("BsdfPrincipled", Base_Color=c, Roughness=r, Normal=n("Bump", Strength=1.0, Distance=.55, Height=h).outputs[0]); A.night_glow(n, "is", p, c, n.m("MULTIPLY", at("lamp"), 1.5))
    ck = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.25, co, n.noise(co, .7, 5).outputs[1]), Scale=.85).outputs[0]; gl = n.m("MULTIPLY", n.rng(n.m("ADD", ck, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .9, 5, .7).outputs[0], .5), .16)), .028, .0), n.m("MULTIPLY", n.rng(hot, .35, 1.0), n.rng(n.noise(co, .16, 6, .72), .50, .62)))          # red cracks in the crust round the vent
    em = n("Emission", Color=n.mix(gl, (.9, .05, .004), (1, .30, .03)), Strength=n.m("MULTIPLY", gl, 4.5)); A.out(n, n("AddShader", i0=p, i1=em)); return m


def fjord_cut():
    """the sea of the harbour, cut through at the rim: light above, dark at the bottom, slanting light shafts. attribute depth = metres under the surface"""
    m, n = A.material("is_fjordcut"); d = n.attr("depth").outputs[2]; co = n("TexCoord").outputs["Object"]; t = n.rng(d, 0, 13); sh = n("TexNoise", Vector=n("Mapping", Vector=co, Rotation=(0, .35, 0), Scale=(.45, .45, .035)).outputs[0], Scale=1.0, Detail=4.0, Roughness=.6).outputs[0]
    c = n.mix(t, (.030, .250, .250), (.006, .060, .078)); c = n.mix(n.m("MULTIPLY", n.rng(sh, .52, .70), n.rng(d, 11, 1, 0, .55)), c, (.10, .44, .42)); c = n.mix(n.rng(d, .55, .10), c, (.36, .62, .60)); e = n.m("MULTIPLY", A.day_value(n, "is"), .62)
    A.out(n, n("BsdfPrincipled", Base_Color=n.mix(.55, c, (0, 0, 0)), Roughness=.12, Emission_Color=c, Emission_Strength=e)); return m


def ice_wall():
    """a glacier cut through: white firn, thousands of yearly layers bent by the flow, grey tephra bands of old eruptions, clear blue ice below, crevasses from the top, dirty ice with stones at the bed"""
    m, n = A.material("is_ice_wall"); co = n("TexCoord").outputs["Object"]; un, ov = n.attr("under").outputs[2], n.attr("over").outputs[2]; w1, w2 = n.m("SUBTRACT", n.noise(co, .022, 4, .55).outputs[0], .5), n.m("SUBTRACT", n.noise(co, .16, 5, .6).outputs[0], .5); rel = n.m("DIVIDE", un, n.m("MAXIMUM", n.m("ADD", un, ov), 1.0)); s_ = n.m("ADD", n.m("MULTIPLY", rel, 90.0), n.m("ADD", n.m("MULTIPLY", w1, 26.0), n.m("MULTIPLY", w2, 2.6)))
    ln = lambda k, d, r: n.noise(n("CombineXYZ", X=n.m("MULTIPLY", s_, k), Y=n.m("MULTIPLY", w1, 3.0)).outputs[0], 1.0, d, r).outputs[0]; fine, mid_ = ln(2.6, 6, .7), ln(.22, 4, .6); c = n.ramp(fine, [(.30, (.30, .45, .54)), (.46, (.46, .60, .67)), (.60, (.62, .72, .76)), (.74, (.76, .82, .84))])
    c = n.mix(n.m("MULTIPLY", n.rng(mid_, .44, .60), n.rng(rel, .10, .45, .1, .9)), c, n.mix(1.0, c, (.42, .74, .92), "MULTIPLY")); c = n.mix(n.rng(n.m("ADD", un, n.m("MULTIPLY", w2, 7.0)), 9.0, 1.5), c, (.80, .83, .85))
    tb = n.m("MULTIPLY", n.rng(ln(.75, 3, .5), .640, .665), n.rng(n.noise(co, .9, 5, .7), .36, .52, .25, 1)); c = n.mix(n.m("MULTIPLY", tb, .85), c, (.060, .056, .052)); fr = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n("Mapping", Vector=n.mix(.25, co, n.noise(co, .5, 4).outputs[1]), Rotation=(.3, .1, .2), Scale=(.17, .17, .075)).outputs[0], Scale=1.0).outputs[0]; c = n.mix(n.rng(fr, .020, .004, 0, .6), c, (.86, .91, .93))
    cv = n.m("MULTIPLY", n.rng(n.noise(n("Mapping", Vector=co, Scale=(.24, .24, .010)).outputs[0], 1.0, 4, .6), .60, .66), n.rng(un, 34, 6)); c = n.mix(n.m("MULTIPLY", cv, .8), c, (.045, .17, .27)); dirt = n.rng(n.m("ADD", ov, n.m("MULTIPLY", w2, 9.0)), 9.0, 2.0); st = n("TexVoronoi", Vector=co, Scale=1.7); dc = n.mix(n.rng(st.outputs[0], .30, .22), (.17, .175, .175), n.mix(1.0, n("HueSaturation", Saturation=.1, Color=st.outputs[1]).outputs[0], (.13, .12, .11), "MULTIPLY")); c = n.mix(n.m("MULTIPLY", dirt, .92), c, dc)
    h = n.m("ADD", n.m("ADD", n.m("MULTIPLY", fine, .30), n.m("MULTIPLY", n.noise(co, .7, 6, .7).outputs[0], .8)), n.m("MULTIPLY", n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=co, Scale=.8, Smoothness=.5).outputs[0], .5)); p = n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(dirt, .30, .85), Normal=n("Bump", Strength=.9, Distance=.45, Height=h).outputs[0]); n.put(p, "Subsurface Weight", .25); n.put(p, "Subsurface Radius", (.4, .9, 1.3)); A.out(n, p); return m


def glacier(_m=[]):
    if _m: return _m[0]                    # a second call would throw the first one away and leave the ice without a material
    m, n = A.material("is_glacier"); _m.append(m)
    co = n("TexCoord").outputs["Object"]
    cr, fl, ed = (n.attr(k).outputs[2] for k in ("crev", "along", "margin"))
    nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]
    # flow bands: dirty ogives and moraine stripes that follow the ice
    fv = n("CombineXYZ", X=n.m("MULTIPLY", ed, .16), Y=n.m("MULTIPLY", fl, .012), Z=0.0)
    band = n.noise(fv.outputs[0], 1.0, 6, .62, .4)
    og = n.m("ADD", n.m("SUBTRACT", fl, n.m("MULTIPLY", ed, .55)), n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .022, 5, .6).outputs[0], .5), 60.0))                    # metres along the ice, bowed down-glacier in the middle: ogives
    ob = n("TexNoise", {"noise_dimensions": "1D"}, W=og, Scale=.060, Detail=4, Roughness=.7).outputs[0]
    ash = n.m("MAXIMUM", n.m("MULTIPLY", n.rng(band, .54, .68), .9), n.m("MULTIPLY", n.rng(ob, .53, .62), .85)); ash = n.m("MULTIPLY", ash, n.rng(n.noise(co, .5, 6, .7), .30, .58))
    white = n.mix(n.rng(n.noise(co, .8, 6, .7), .35, .7), (.52, .59, .64), (.75, .785, .81))
    blue = n.mix(n.rng(n.noise(co, .25, 4), .35, .65), (.012, .215, .36), (.045, .40, .54))
    fr_ = n.rng(n.m("ADD", fl, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .06, 4).outputs[0], .5), 50.0)), 95, 8)                                                                # fresh breaks at the snout show the blue inside
    blue = n.mix(fr_, n.mix(n.rng(n.noise(co, .25, 4), .35, .65), (.20, .37, .46), (.36, .53, .61)), blue)                                                                     # up on the tongue the walls of the crevasses are pale: from above it is a white glacier with fine blue lines, only the snout is blue
    f = n.mixf(fr_, n.m("ADD", n.m("MULTIPLY", n.m("POWER", cr, 1.7), .75), n.m("MULTIPLY", n.rng(nz, .74, .30), .50), clamp=True), n.m("ADD", n.m("MULTIPLY", n.m("POWER", cr, .7), 1.5), n.m("MULTIPLY", n.rng(nz, .95, .50), 1.15), clamp=True))
    c = n.mix(f, white, blue)
    c = n.mix(n.m("MULTIPLY", n.rng(cr, .45, .95), n.mixf(fr_, .60, 1.0)), c, n.mix(fr_, (.035, .17, .28), (.002, .070, .17)))
    lay = n.noise(n("Mapping", Vector=co, Scale=(.05, .05, 1.8)).outputs[0], 1.0, 5, .6)
    c = n.mix(n.m("MULTIPLY", n.rng(nz, .7, .3), n.rng(lay, .56, .66, 0, .6)), c, (.030, .040, .050))
    c = n.mix(n.m("MULTIPLY", ash, n.rng(nz, .35, .75, .30, .70)), c, (.125, .120, .115))
    edge = n.m("MULTIPLY", n.rng(n.m("ADD", ed, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .10, 6, .7).outputs[0], .5), 26)), 3, 19, .95, 0), n.rng(n.noise(co, .7, 6, .72).outputs[0], .30, .52, .45, 1.0))
    c = n.mix(edge, c, n.mix(n.rng(n.noise(co, .4, 5, .7), .4, .6), (.040, .037, .035), (.105, .094, .082)))
    h = n.m("ADD", n.m("MULTIPLY", n.noise(co, .9, 7, .7).outputs[0], .8), n.m("MULTIPLY", n("TexVoronoi", Vector=co, Scale=1.6).outputs[0], .25))
    bp = n("Bump", Strength=.9, Distance=.5, Height=h)
    p = n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(f, .55, .22), Normal=bp.outputs[0])
    t = n("BsdfTranslucent", Color=n.mix(n.mixf(fr_, .18, .6), c, (.03, .50, .66)), Normal=bp.outputs[0])
    A.out(n, n("MixShader", i0=n.mixf(f, .10, n.mixf(fr_, .20, .38)), i1=p, i2=t))
    return m


def clear_ice():
    m, n = A.material("is_ice")
    co = n("TexCoord").outputs["Object"]
    info = n("ObjectInfo").outputs["Random"]
    cl = n.noise(co, 1.3, 6, .7)
    bub = n.rng(n.m("ADD", cl.outputs[0], n.m("MULTIPLY", info, .18)), .56, .74, 0, .85)
    h = n.m("ADD", n.m("MULTIPLY", n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=co, Scale=5.5, Smoothness=.6).outputs[0], .5), n.m("MULTIPLY", n.noise(co, 14, 3).outputs[0], .08))
    bp = n("Bump", Strength=.55, Distance=.10, Height=h)
    g = n("BsdfPrincipled", Base_Color=(.80, .93, .98, 1), Roughness=n.rng(cl, .3, .7, .03, .22), Normal=bp.outputs[0])
    g.inputs["IOR"].default_value = 1.31
    g.inputs["Transmission Weight"].default_value = 1.0
    w = n("BsdfPrincipled", Base_Color=(.62, .76, .84, 1), Roughness=.45, Normal=bp.outputs[0])
    s = n("MixShader", i0=bub, i1=g, i2=w)
    o = A.out(n, n("MixShader", i0=n.m("MULTIPLY", n("LightPath").outputs["Is Shadow Ray"], .75), i1=s, i2=n("BsdfTransparent", Color=(.62, .86, .95, 1))))
    n.put(o, "Volume", n("VolumeAbsorption", Color=(.30, .80, .95, 1), Density=.85))
    return m


SUN = (264.0, 22.0)


def sun_vec(az=SUN[0], el=SUN[1]):
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])


def rainbow_colour(n):
    """Rainbow in the right place: colour from the angle between the view ray and the anti-solar point (local space, so the wedge may turn)."""
    inc = n("VectorTransform", {"vector_type": "VECTOR", "convert_from": "WORLD", "convert_to": "OBJECT"}, Vector=n("NewGeometry").outputs["Incoming"]).outputs[0]
    dt = n("VectorMath", {"operation": "DOT_PRODUCT"}, i0=n("VectorMath", {"operation": "NORMALIZE"}, i0=inc).outputs[0], i1=tuple(sun_vec())).outputs[1]
    # Incoming points to the camera; the ray goes -Incoming; anti-solar = -sun: angle = acos(dot(Incoming, sun))
    ang = n.m("MULTIPLY", n.m("ARCCOSINE", dt), 180 / math.pi)
    f = n.rng(ang, 38.5, 54.5)
    P = lambda a: (a - 38.5) / 16
    stops = [(0, (.05, .05, .06)), (P(40.0), (.10, .07, .16)), (P(40.6), (.28, .10, .75)), (P(41.0), (.08, .32, .95)), (P(41.4), (.06, .85, .40)), (P(41.75), (.80, .85, .06)), (P(42.1), (1.0, .42, .03)),
             (P(42.5), (.85, .05, .02)), (P(43.1), (0, 0, 0)), (P(50.0), (0, 0, 0)), (P(50.8), (.24, .02, .01)), (P(51.4), (.24, .16, .01)), (P(52.0), (.02, .20, .10)), (P(52.7), (.02, .07, .24)), (P(53.8), (0, 0, 0))]
    return n.ramp(f, stops, "EASE")


def falling_water(name="is_fall"):
    """White water that accelerates: pattern moves in fall time (attribute 'tau'), so streaks stretch as they drop."""
    m, n = A.material(name)
    ac, tau, lay, ed = (n.attr(k).outputs[2] for k in ("across", "tau", "layer", "edge"))
    t = n.m("DIVIDE", frame_value(n), 30.0)
    ph = n.m("SUBTRACT", tau, t)
    v = n("CombineXYZ", X=n.m("ADD", n.m("MULTIPLY", ac, .55), n.m("MULTIPLY", lay, 7.7)), Y=n.m("MULTIPLY", ph, 2.1), Z=n.m("MULTIPLY", t, .16)).outputs[0]
    a = n.noise(v, 1.0, 5, .62, .5)
    v2 = n("CombineXYZ", X=n.m("ADD", n.m("MULTIPLY", ac, 2.7), n.m("MULTIPLY", lay, 3.1)), Y=n.m("MULTIPLY", ph, 5.4), Z=n.m("MULTIPLY", t, .3)).outputs[0]
    b = n.noise(v2, 1.0, 6, .72, .8)
    v3 = n("CombineXYZ", X=n.m("MULTIPLY", ac, 9.0), Y=n.m("MULTIPLY", ph, 11.0), Z=lay).outputs[0]
    d = n.noise(v3, 1.0, 5, .75)
    s = n.m("ADD", n.m("ADD", n.m("MULTIPLY", a.outputs[0], .52), n.m("MULTIPLY", b.outputs[0], .34)), n.m("MULTIPLY", d.outputs[0], .22))
    lo = n.rng(tau, 0, 3.6, .36, .53)
    al = n.rng(n.m("SUBTRACT", s, n.m("ADD", lo, n.m("MULTIPLY", n.m("POWER", n.m("ABSOLUTE", ed), 3.0), .22))), 0, .10, 0, 1, "SMOOTHSTEP")
    al = n.m("MULTIPLY", al, n.rng(tau, 0, .10, .55, 1))
    h = n.m("ADD", n.m("MULTIPLY", b.outputs[0], .6), n.m("MULTIPLY", d.outputs[0], .3))
    bp = n("Bump", Strength=1.0, Distance=.5, Height=h)
    col = n.mix(n.rng(b, .35, .7), (.60, .70, .74), (.93, .95, .96))
    df = n("BsdfDiffuse", Color=col, Normal=bp.outputs[0]); tr = n("BsdfTranslucent", Color=col, Normal=bp.outputs[0])
    w = n("MixShader", i0=.42, i1=df, i2=tr)
    A.out(n, n("MixShader", i0=n.m("MULTIPLY", al, .93), i1=n("BsdfTransparent"), i2=w))
    return m


def lava_pile(n, k, start=5.0, gain=1.0):
    """a pile of old lava flows below the soil: every flow has its own thickness and colour, jointed inside, red rubble on top, old soils, pale ash beds and brown palagonite between them, thin dikes cutting up through it"""
    co, dp = k["co"], k["dp"]; X = n("SeparateXYZ", Vector=co); a = n.m("ADD", n.m("MULTIPLY", X.outputs[0], .7), n.m("MULTIPLY", X.outputs[1], .7)); big = n.noise(co, .012, 3, .5).outputs[0]; mid = n.noise(co, .07, 5, .6).outputs[0]; fine = n.noise(co, .8, 6, .7).outputs[0]
    w = n.m("ADD", n.attr("flow").outputs[2], n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", mid, .5), .16), n.m("MULTIPLY", n.m("SUBTRACT", fine, .5), .07)))          # number of the flow, from Face.strata: thickness, faults and the steps in the wall belong together
    v = n("TexVoronoi", {"voronoi_dimensions": "1D", "feature": "F1"}, W=w, Scale=1.0, Randomness=0.0); e = n("TexVoronoi", {"voronoi_dimensions": "1D", "feature": "DISTANCE_TO_EDGE"}, W=w, Scale=1.0, Randomness=0.0).outputs[0]; r = n("SeparateColor", Color=v.outputs[1]); r1, r2, r3 = r.outputs[0], r.outputs[1], r.outputs[2]; up = n.m("SUBTRACT", n("SeparateXYZ", Vector=n("CombineXYZ", X=w).outputs[0]).outputs[0], v.outputs["W"])          # -..0..+ = from the top of a flow to its foot
    t1, t2, t3 = tex2(n, "dark_rock", co, 6.0), tex2(n, "dark_rock_02", co, 11.0), tex2(n, "rock_face_03", co, 24.0); g = n.m("ADD", n.m("ADD", n.m("MULTIPLY", lum(n, t1), .9), n.m("MULTIPLY", lum(n, t2), .9)), n.m("MULTIPLY", lum(n, t3), .22)); shade = n.mix(1.0, n.ramp(g, [(.05, (.26, .26, .27)), (.16, (.70, .70, .71)), (.27, (1.10, 1.09, 1.06)), (.50, (2.3, 2.2, 2.05))]), n.ramp(n.noise(co, .16, 6, .72).outputs[0], [(.30, (.55, .55, .57)), (.50, (1.0, 1.0, 1.0)), (.70, (1.42, 1.36, 1.28))]), "MULTIPLY")
    bas = n.ramp(r1, [(0, (.060, .058, .060)), (.18, (.088, .082, .078)), (.34, (.052, .053, .058)), (.50, (.104, .090, .080)), (.66, (.070, .068, .070)), (.80, (.120, .104, .090))], "CONSTANT"); jn = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n("Mapping", Vector=n.mix(.10, co, n.noise(co, .5, 3).outputs[1]), Scale=(1, 1, .10)).outputs[0], Scale=.72).outputs[0]; j2 = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n.mix(.25, co, n.noise(co, .7, 4).outputs[1]), Scale=.55).outputs[0]
    col = n.mixf(n.m("GREATER_THAN", r2, .55), n.rng(jn, .0, .055), n.rng(j2, .0, .045)); jnt = n.mixf(n.rng(n.noise(co, .13, 5, .7), .40, .60), 1.0, col); c = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", 1.0, jnt), .62), bas, (.018, .017, .017))
    am = n("TexVoronoi", Vector=co, Scale=5.5); c = n.mix(n.m("MULTIPLY", n.rng(am.outputs[0], .20, .14), n.rng(r3, .60, .66, 0, .7)), c, (.42, .41, .36))          # zeolite in the bubbles
    rub = n("TexVoronoi", Vector=n.mix(.2, co, n.noise(co, 1.1, 4).outputs[1]), Scale=1.7); rc = n.ramp(n("SeparateColor", Color=rub.outputs[1]).outputs[0], [(0, (.120, .058, .040)), (.35, (.085, .050, .040)), (.6, (.150, .080, .053)), (.85, (.075, .055, .048))], "CONSTANT"); rc = n.mix(n.rng(rub.outputs[0], .34, .58), rc, (.030, .020, .016)); top = n.m("MULTIPLY", n.rng(n.m("ADD", up, n.m("MULTIPLY", n.m("SUBTRACT", mid, .5), .5)), -.16, -.27), n.rng(r2, .22, .30)); c = n.mix(top, c, rc)          # clinker on the flow
    ash = n.m("GREATER_THAN", r1, .885); lam = n.noise(n("CombineXYZ", X=n.m("MULTIPLY", w, 16.0), Y=n.m("MULTIPLY", mid, 3.0)).outputs[0], 1.0, 5, .7).outputs[0]; ac = n.ramp(n.m("ADD", n.m("MULTIPLY", lam, .8), n.m("MULTIPLY", r3, .25)), [(.28, (.055, .046, .040)), (.40, (.19, .135, .085)), (.52, (.34, .27, .185)), (.62, (.45, .40, .32)), (.74, (.15, .11, .075))]); c = n.mix(ash, c, ac)
    pal = n.m("MULTIPLY", n.m("GREATER_THAN", r1, .80), n.m("SUBTRACT", 1.0, ash)); pv = n("TexVoronoi", Vector=co, Scale=1.05); pc = n.mix(n.rng(pv.outputs[0], .52, .44, 0, n.rng(n("SeparateColor", Color=pv.outputs[1]).outputs[0], .35, .4)), n.mix(n.rng(fine, .35, .65), (.155, .100, .052), (.215, .150, .080)), (.050, .046, .044)); c = n.mix(pal, c, pc)          # palagonite tuff with dark lava blocks
    ed_ = n.m("MULTIPLY", n.rng(n.m("ADD", e, n.m("MULTIPLY", n.m("SUBTRACT", fine, .5), .06)), .080, .030), n.rng(n.noise(co, .05, 5, .7), .36, .56, .15, 1)); c = n.mix(n.m("MULTIPLY", ed_, n.rng(r3, .30, .36, .15, .8)), c, n.mix(n.rng(fine, .4, .6), (.130, .054, .034), (.070, .036, .026)))          # baked red soil
    c = n.mix(1.0, c, n.mix(1.0, shade, (gain, gain * .97, gain * .93), "MULTIPLY"), "MULTIPLY"); dk = None
    for off, wd, sl in ((40., 1.5, .16), (173., .8, -.22), (292., 2.3, .05), (388., 1.0, .30)):
        q = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("MULTIPLY", n.m("FRACT", n.m("DIVIDE", n.m("ADD", n.m("ADD", a, n.m("MULTIPLY", X.outputs[2], sl)), n.m("ADD", n.m("MULTIPLY", mid, 9.0), off + 4000)), 430.)), 430.), 215.)); l = n.rng(q, wd, wd * .9); dk = l if dk is None else n.m("MAXIMUM", dk, l)
    dj = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n("Mapping", Vector=co, Scale=(.35, .35, 1.6)).outputs[0], Scale=1.0).outputs[0]; dc = n.mix(1.0, n.mix(n.rng(dj, .05, .0), (.115, .108, .104), (.024, .023, .023)), shade, "MULTIPLY"); c = n.mix(n.m("MULTIPLY", dk, n.m("LESS_THAN", r3, .93)), c, dc)
    # bodies of pale rhyolite that rose as a melt: flow bands, a glassy black rim, and round them rock that hot water has turned ochre, red and grey green
    pu = n.m("ADD", n.attr("plu").outputs[2], n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", mid, .5), 12.0), n.m("MULTIPLY", n.m("SUBTRACT", fine, .5), 2.6))); al = n.m("MULTIPLY", n.rng(pu, -22, -1), n.rng(n.noise(co, .10, 6, .72).outputs[0], .40, .58)); c = n.mix(n.m("MULTIPLY", al, .86), c, n.mix(.42, n.ramp(n.noise(co, .13, 6, .7).outputs[0], [(.32, (.20, .23, .17)), (.44, (.42, .29, .11)), (.54, (.48, .19, .075)), (.62, (.52, .42, .26)), (.72, (.30, .10, .055))]), c, "MULTIPLY"))
    fb = n.noise(n("Mapping", Vector=n.mix(.0, co, co), Scale=(.035, .035, .26), Rotation=(.35, .5, 0)).outputs[0], 1.0, 7, .74, 2.2).outputs[0]; rh = n.mix(1.0, n.ramp(fb, [(.30, (.17, .080, .050)), (.42, (.37, .22, .14)), (.50, (.52, .39, .28)), (.58, (.30, .145, .090)), (.66, (.46, .36, .28)), (.76, (.22, .13, .10))]), n.ramp(g, [(.05, (.50, .49, .48)), (.18, (.92, .92, .92)), (.40, (1.35, 1.32, 1.28))]), "MULTIPLY"); rh = n.mix(n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", pu, .8)), 1.0, .5), rh, (.020, .021, .024)); c = n.mix(n.rng(pu, -.2, .2), c, rh)
    fz_ = n.m("ABSOLUTE", n.m("ADD", n.attr("flt").outputs[2], n.m("MULTIPLY", n.m("SUBTRACT", mid, .5), 5.0))); c = n.mix(n.rng(fz_, 1.6, .5), c, n.mix(n.rng(rub.outputs[0], .30, .44), n.mix(1.0, c, (.72, .70, .68), "MULTIPLY"), (.110, .062, .036)))          # broken rock along the faults of the rift
    st = n.rng(n.noise(n("Mapping", Vector=co, Scale=(.40, .40, .020)).outputs[0], 1.0, 6, .7).outputs[0], .54, .72); c = n.mix(n.m("MULTIPLY", st, .62), c, n.mix(1.0, c, (.40, .39, .38), "MULTIPLY"))
    f = n.rng(n.m("ADD", dp, n.m("MULTIPLY", n.m("SUBTRACT", mid, .5), 3.0)), start - .2, start + .2, 0, 1, "SMOOTHSTEP"); k["col"] = n.mix(f, k["col"], c); k["rough"] = n.mixf(f, k["rough"], n.mixf(st, .84, .32)); h = n.m("ADD", n.m("ADD", n.m("MULTIPLY", g, .55), n.m("MULTIPLY", jnt, .22)), n.m("SUBTRACT", n.m("MULTIPLY", n.m("MULTIPLY", top, n.m("SUBTRACT", .6, rub.outputs[0])), .7), n.m("MULTIPLY", ed_, .5))); k["height"] = n.mixf(f, k["height"], h)
