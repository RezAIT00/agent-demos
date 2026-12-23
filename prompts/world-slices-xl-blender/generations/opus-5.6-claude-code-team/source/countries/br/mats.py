import numpy as np, bpy
from a3geo import *
import a3lib as A

SUN = (262.0, 30.0)
_h = np.cos(np.radians(SUN[1])) / 1.333; REFR = (float(-np.sin(np.radians(SUN[0])) * _h / np.sqrt(1 - _h * _h)), float(-np.cos(np.radians(SUN[0])) * _h / np.sqrt(1 - _h * _h)))      # drift of the refracted sun per metre of depth
ABSORB = (.095, .0235, .0170)
GLOW = (.010, .245, .330)


def uw_light(n, col, co, k=1.0):
    """Light under water that a path tracer can't find cheaply: blue-green skylight from above plus moving caustic net.
    Returns an emission colour for a surface with albedo `col`."""
    nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]                          # object space: the light stays put when the slice folds
    z = n.m("MINIMUM", n("SeparateXYZ", Vector=co).outputs[2], 0.0)
    t = n.m("DIVIDE", frame_value(n), 30.0)
    # project along the refracted sun ray so the net slides over the relief
    pr = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", z, REFR[0]), Y=n.m("MULTIPLY", z, REFR[1]), Z=n.m("MULTIPLY", z, -1)).outputs[0]).outputs[0]
    wp = n("TexNoise", {"noise_dimensions": "4D"}, Vector=pr, W=n.m("MULTIPLY", t, .35), Scale=.55, Detail=2)
    v1 = n("TexVoronoi", {"feature": "SMOOTH_F1", "voronoi_dimensions": "4D"}, Vector=n.mix(.20, pr, wp.outputs[1]), W=n.m("MULTIPLY", t, .7), Scale=1.05, Smoothness=.25)
    v2 = n("TexVoronoi", {"feature": "SMOOTH_F1", "voronoi_dimensions": "4D"}, Vector=n.mix(.25, pr, wp.outputs[1]), W=n.m("ADD", n.m("MULTIPLY", t, .55), 4.0), Scale=1.45, Smoothness=.25)
    ca = n.m("MULTIPLY", n.m("POWER", n.rng(v1.outputs[0], .25, .85), 3.2), n.m("POWER", n.rng(v2.outputs[0], .20, .85), 2.2))
    up = n.rng(nz, -.35, 1.0, .10, 1.0)
    dep = n.m("EXPONENT", n.m("MULTIPLY", z, .030))
    dv = A.day_value(n, "br"); amb = n.m("MULTIPLY", dv, n.m("MULTIPLY", n.m("MULTIPLY", up, dep), .80 * k))
    cs = n.m("MULTIPLY", n.m("MULTIPLY", n.m("MULTIPLY", ca, n.rng(nz, 0, .8)), n.m("EXPONENT", n.m("MULTIPLY", z, .050))), n.m("MULTIPLY", dv, 7.5 * k))
    L = n("CombineColor", Red=n.m("ADD", n.m("MULTIPLY", amb, .30), n.m("MULTIPLY", cs, .72)), Green=n.m("ADD", n.m("MULTIPLY", amb, .95), cs), Blue=n.m("ADD", amb, n.m("MULTIPLY", cs, .88)))
    return n.mix(1.0, col, L.outputs[0], "MULTIPLY")


def granite(n, co, scale=1.0):
    """Rio gneiss: grey-buff sheets with long black water streaks, bromeliad stains and pale exfoliation scars"""
    t = tex2(n, "worn_rock_natural_01", co, 11 * scale)
    t2 = tex2(n, "rock_face_03", co, 23 * scale)
    c = n.mix(.45, n.mix(1.0, t, (.92, .90, .94), "MULTIPLY"), n.mix(1.0, t2, (.95, .98, 1.08), "MULTIPLY"))
    c = n("HueSaturation", Saturation=.62, Value=.86, Color=c).outputs[0]
    c = n.mix(n.rng(n.noise(co, .028, 6, .6), .42, .66), c, n.mix(1.0, c, (.62, .58, .56), "MULTIPLY"))
    wv = n("Mapping", Vector=n.mix(.030, co, n.noise(co, .05, 4).outputs[1]), Scale=(.22, .22, .012)).outputs[0]
    s1 = n.noise(wv, 1.0, 7, .72, .3)
    s2 = n.noise(n("Mapping", Vector=co, Scale=(.9, .9, .035)).outputs[0], 1.0, 6, .7)
    st = n.m("MAXIMUM", n.rng(s1, .50, .66), n.m("MULTIPLY", n.rng(s2, .55, .72), .7))
    c = n.mix(n.m("MULTIPLY", st, .88), c, (.030, .028, .026))
    c = n.mix(n.rng(s1, .40, .28, 0, .5), c, (.48, .43, .36))
    r = n.mixf(st, .80, n.rng(s2, .4, .7, .55, .16))
    h = n.m("ADD", n.m("ADD", n.m("MULTIPLY", lum(n, tex2(n, "worn_rock_natural_01", co, 11 * scale, "disp")), .5), n.m("MULTIPLY", lum(n, tex2(n, "rock_face_03", co, 23 * scale, "disp")), .8)), n.m("MULTIPLY", n.noise(co, .35, 6, .6).outputs[0], .7))
    return c, h, r, st


def terrain():
    m, n = A.material("br_terrain")
    co = n("TexCoord").outputs["Object"]
    at = lambda k: n.attr(k).outputs[2]
    sand, wet, reef, city, rocky, lawn, dirt = (at(k) for k in ("sand", "wet", "reef", "city", "rocky", "lawn", "dirt"))
    nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]
    z = n("SeparateXYZ", Vector=co).outputs[2]
    gc, gh, gr, _ = granite(n, co)
    fl = n.mix(1.0, tex2(n, "forest_floor", co, 3.5), (.62, .66, .46), "MULTIPLY")
    fl = n.mix(n.rng(n.noise(co, .10, 5), .40, .62), fl, (.030, .046, .012))
    steep = n.rng(n.m("ADD", nz, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .16, 6, .65).outputs[0], .5), .42)), .60, .74, 1, 0)
    steep = n.m("MAXIMUM", steep, rocky)
    c, h, r = n.mix(steep, fl, gc), n.mixf(steep, .3, gh), n.mixf(steep, .92, gr)
    # sand: warm quartz, trampled, scalloped, damp near the water
    sd = tex2(n, "coast_sand_01", co, 2.2)
    sc = n.mix(.55, n.mix(1.0, sd, (1.18, 1.12, 1.06), "MULTIPLY"), n.ramp(n.noise(co, .30, 6, .65), [(.35, (.42, .345, .245)), (.65, (.55, .465, .345))]))
    tr = n("TexVoronoi", {"feature": "SMOOTH_F1"}, Vector=n.mix(.15, co, n.noise(co, 1.4, 4).outputs[1]), Scale=2.6, Smoothness=.55)
    foot = n.noise(co, 3.1, 5, .7)
    sh = n.m("ADD", n.m("MULTIPLY", tr.outputs[0], .20), n.m("MULTIPLY", foot.outputs[0], .13))
    w = n.m("MULTIPLY", wet, n.rng(n.noise(co, .2, 5, .6), .25, .5, .6, 1))
    sc = n.mix(w, sc, n.mix(1.0, sc, (.40, .37, .34), "MULTIPLY"))
    sr = n.mixf(w, .92, n.rng(n.noise(co, .9, 4), .35, .65, .05, .22))
    sh = n.m("MULTIPLY", sh, n.mixf(w, 1, .12))
    under = n.rng(z, -.4, -1.6)
    rip = lum(n, tex2(n, "aerial_beach_01", co, 7, "disp"))
    sh = n.mixf(under, sh, n.m("MULTIPLY", rip, .35))
    # reef rock with algae turf, pink coralline crust and sponge patches
    rc = n.mix(1.0, tex2(n, "coral_ground_02", co, 3.2), (.60, .60, .60), "MULTIPLY")
    pn = n.noise(co, .42, 6, .68)
    pv = n("TexVoronoi", Vector=n.mix(.2, co, pn.outputs[1]), Scale=.9)
    alg = n.ramp(pv.outputs[2], [(0, (.10, .12, .04)), (.2, (.30, .16, .08)), (.38, (.42, .13, .22)), (.55, (.44, .32, .13)), (.72, (.16, .20, .09)), (.86, (.30, .16, .34)), (1, (.50, .22, .10))], "CONSTANT")
    rc = n.mix(n.rng(pn, .40, .56, .35, .9), rc, alg); rc = n.mix(n.m("MULTIPLY", n.rng(z, -12.0, -4.0), n.rng(n.noise(co, .13, 6, .7), .30, .52, .45, .88)), rc, n.mix(n.rng(pn, .38, .62), (.030, .062, .046), (.085, .125, .062)))          # the tops of the reef are overgrown: from above they are dark green, not yellow stains
    rh = n.m("ADD", n.m("MULTIPLY", lum(n, tex2(n, "coral_ground_02", co, 3.2, "disp")), .7), n.m("MULTIPLY", n.noise(co, 2.4, 6, .72).outputs[0], .7))
    sc, sh, sr = n.mix(reef, sc, rc), n.mixf(reef, sh, rh), n.mixf(reef, sr, .8)
    c, h, r = n.mix(sand, c, sc), n.mixf(sand, h, sh), n.mixf(sand, r, sr)
    pv_ = n.mix(1.0, tex2(n, "asphalt_02", co, 4.0), (1.9, 1.82, 1.70), "MULTIPLY")
    pn2 = n.noise(co, .10, 6, .7); bk = n("TexBrick", {"offset": .5}, Vector=co, Scale=.9); bk.inputs["Color1"].default_value = (.46, .44, .40, 1); bk.inputs["Color2"].default_value = (.36, .345, .32, 1); bk.inputs["Mortar"].default_value = (.15, .14, .13, 1); bk.inputs["Mortar Size"].default_value = .012
    wv = n("TexWave", {"wave_type": "BANDS", "bands_direction": "Y"}, Vector=co, Scale=.42, Distortion=0.0); sx_ = n("SeparateXYZ", Vector=co); wv = n.m("GREATER_THAN", n.m("SINE", n.m("ADD", n.m("MULTIPLY", sx_.outputs[1], 2.1), n.m("MULTIPLY", n.m("SINE", n.m("MULTIPLY", sx_.outputs[0], 1.05)), 1.5))), 0.0); calc = n.mix(wv, (.60, .58, .53), (.050, .050, .052))          # black and white wave pavement on the squares
    slab = n.mix(n.rng(pn2, .60, .605), n.mix(1.0, bk.outputs[0], tex2(n, "white_plaster_rough_01", co, 5.0), "MULTIPLY"), calc); pv_ = n.mix(n.rng(pn2, .45, .456), pv_, slab); pv_ = n.mix(n.rng(n.noise(co, .9, 6, .75), .50, .72, 0, .5), pv_, n.mix(1.0, pv_, (.62, .60, .58), "MULTIPLY"))
    c, h, r = n.mix(city, c, pv_), n.mixf(city, h, .1), n.mixf(city, r, .85)
    gt_ = n.noise(co, 1.9, 6, .75); ln_ = n.mix(1.0, n.mix(.45, n.ramp(n.noise(co, .09, 5, .65), [(.34, (.045, .085, .020)), (.55, (.080, .130, .030)), (.70, (.150, .150, .055))]), tex2(n, "sparse_grass", co, 3.2)), n.ramp(gt_, [(.35, (.5, .5, .5)), (.65, (1.4, 1.4, 1.3))]), "MULTIPLY"); c, h, r = n.mix(lawn, c, ln_), n.mixf(lawn, h, n.m("MULTIPLY", gt_.outputs[0], .3)), n.mixf(lawn, r, .92)
    dt_ = n.mix(.5, n.mix(1.0, tex2(n, "gravelly_sand", co, 3.0), (.62, .36, .24), "MULTIPLY"), n.ramp(n.noise(co, .22, 6, .7), [(.34, (.12, .058, .030)), (.55, (.215, .110, .060)), (.72, (.30, .19, .115))])); c, h, r = n.mix(dirt, c, dt_), n.mixf(dirt, h, n.m("MULTIPLY", gt_.outputs[0], .25)), n.mixf(dirt, r, .95)
    p = n("BsdfPrincipled", Base_Color=c, Roughness=r, Normal=n("Bump", Strength=1.0, Distance=.55, Height=h).outputs[0])
    lit = n.m("MULTIPLY", n.attr("lamp").outputs[2], n.m("MULTIPLY", A.night_value(n, "br"), .75))                          # lamps on the beach and in the favela lanes
    e_ = n.mix(1.0, n.mix(n.m("MULTIPLY", under, n.rng(sand, .1, .85)), (0, 0, 0), uw_light(n, c, co)), n.mix(1.0, n.mix(1.0, c, (1, .70, .38), "MULTIPLY"), n("CombineColor", Red=lit, Green=lit, Blue=lit).outputs[0], "MULTIPLY"), "ADD")
    n.put(p, "Emission Color", e_); p.inputs["Emission Strength"].default_value = 1.0
    A.out(n, p)
    return m


PALETTE = [(.50, .45, .37), (.58, .56, .52), (.44, .33, .23), (.34, .34, .33), (.56, .44, .31), (.42, .24, .16), (.38, .41, .37), (.60, .52, .36), (.24, .20, .17), (.52, .39, .34)]


def wall(name="br_wall", palette=PALETTE, dirt=1.0, tile=True):
    m, n = A.material(name)
    co = n("TexCoord").outputs["Object"]
    tone, rnd = n.attr("tone").outputs[2], n.attr("rnd").outputs[2]
    k = len(palette)
    c = n.ramp(tone, [(i / k, p) for i, p in enumerate(palette)], "CONSTANT")
    c = n("HueSaturation", Value=n.rng(rnd, 0, 1, 1.04, 1.26), Color=c).outputs[0]
    pl = tex2(n, "white_plaster_rough_01", co, 3.0)
    c = n.mix(.35, c, n.mix(1.0, c, n.mix(1.0, pl, (1.5, 1.5, 1.5), "MULTIPLY"), "MULTIPLY"))
    st = n.noise(n("Mapping", Vector=co, Scale=(1.6, 1.6, .10)).outputs[0], 1.0, 6, .7)
    bg = n.noise(co, .12, 5, .6)
    d = n.m("MULTIPLY", n.rng(st, .50, .74), n.rng(bg, .35, .62, .25, .8 * dirt))
    c = n.mix(d, c, n.mix(1.0, c, (.34, .32, .29), "MULTIPLY"))
    c = n.mix(n.rng(n.noise(co, .6, 6, .75), .60, .70, 0, .35 * dirt), c, (.10, .095, .080))
    h = n.m("ADD", n.m("MULTIPLY", lum(n, tex(n, "white_plaster_rough_01", co, 2.0, "disp")), .4), n.m("MULTIPLY", n.noise(co, 1.2, 4).outputs[0], .3))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.86, Normal=n("Bump", Strength=.4, Distance=.05, Height=h).outputs[0])
    z = n("SeparateXYZ", Vector=co).outputs[2]                                            # street light climbing the lowest floors, patches of it higher up
    A.night_glow(n, "br", p, c, n.m("ADD", n.m("MULTIPLY", n.m("EXPONENT", n.m("MULTIPLY", n.m("MAXIMUM", n.m("SUBTRACT", z, 3.5), 0.0), -.125)), .50), n.m("MULTIPLY", n.rng(n.noise(co, .17, 3, .5), .47, .66), .34)))
    A.out(n, p); return m


def glass():
    """Window seen from outside: dark room, curtain or blind behind reflecting glass. rnd picks the state, tone > .97 is a lit room."""
    m, n = A.material("br_glass")
    co = n("TexCoord").outputs["Object"]
    rnd, tone = n.attr("rnd").outputs[2], n.attr("tone").outputs[2]
    c = n.ramp(rnd, [(0, (.018, .022, .026)), (.20, (.050, .056, .060)), (.36, (.10, .095, .085)), (.46, (.30, .27, .21)), (.60, (.42, .40, .35)), (.70, (.20, .15, .10)), (.78, (.16, .20, .22)), (.86, (.34, .30, .26)), (.94, (.07, .06, .05))], "CONSTANT")
    fold = n("TexWave", Vector=co, Scale=3.2, Distortion=2.0, Detail=2).outputs[1]
    c = n.mix(n.m("MULTIPLY", n.m("GREATER_THAN", rnd, .55), .35), c, n.mix(1.0, c, n("CombineColor", Red=fold, Green=fold, Blue=fold).outputs[0], "MULTIPLY"))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.35)
    p.inputs["Coat Weight"].default_value = 1.0; p.inputs["Coat Roughness"].default_value = .02; p.inputs["Coat IOR"].default_value = 1.55; always = n.m("GREATER_THAN", tone, .955)
    hs = n.m("FRACT", n.m("ADD", n.m("MULTIPLY", tone, 37.7), n.m("MULTIPLY", rnd, 91.3)))                                # every flat has its own evening: dark, lamp, ceiling light, television
    n.put(p, "Emission Color", n.mix(n.m("MULTIPLY", always, .7), n.ramp(n.m("FRACT", n.m("MULTIPLY", hs, 29.0)), [(0, (1, .34, .085)), (.34, (1, .47, .16)), (.66, (1, .64, .32)), (.88, (1, .80, .56)), (.94, (.28, .48, 1))], "CONSTANT"), (1, .84, .62)))
    lit = n.m("MAXIMUM", n.m("GREATER_THAN", hs, .50), always)
    n.put(p, "Emission Strength", n.m("ADD", n.m("MULTIPLY", always, .16), n.m("MULTIPLY", n.m("MULTIPLY", n.m("MULTIPLY", A.night_value(n, "br"), lit), n.rng(n.m("POWER", n.m("FRACT", n.m("MULTIPLY", hs, 13.0)), 2.2), 0, 1, .30, 2.6)), n.m("MULTIPLY", n.rng(n.noise(co, .85, 3, .5), .32, .68, .35, 1.25), n.m("ADD", .55, n.m("MULTIPLY", fold, .7))))))
    A.out(n, p)
    return m


def simple(name, col, rough=.6, metal=0.0, noise=.0, var=None, coat=0.0):
    m, n = A.material(name)
    c = n("RGB").outputs[0]; c.default_value = (*col, 1)
    if var:
        c = n.ramp(n.attr("rnd").outputs[2], [(i / len(var), v) for i, v in enumerate(var)], "CONSTANT")
    if noise:
        c = n.mix(n.rng(n.noise(n("TexCoord").outputs["Object"], 1.7, 6, .7), .40, .68, 0, noise), c, n.mix(1.0, c, (.35, .32, .28), "MULTIPLY"))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=rough, Metallic=metal)
    p.inputs["Coat Weight"].default_value = coat
    A.out(n, p)
    return m


def awning():
    m, n = A.material("br_awning")
    rnd, u = n.attr("rnd").outputs[2], n.attr("u").outputs[2]
    c = n.ramp(rnd, [(0, (.42, .03, .025)), (.16, (.03, .16, .08)), (.32, (.62, .58, .48)), (.46, (.02, .08, .24)), (.6, (.62, .36, .05)), (.74, (.30, .30, .28)), (.88, (.45, .16, .05))], "CONSTANT")
    s = n.m("GREATER_THAN", n.m("FRACT", n.m("MULTIPLY", u, 2.4)), .5)
    c = n.mix(n.m("MULTIPLY", s, n.m("GREATER_THAN", n.m("FRACT", n.m("MULTIPLY", rnd, 7.3)), .5)), c, (.66, .64, .58))
    p, t = n("BsdfPrincipled", Base_Color=c, Roughness=.85), n("BsdfTranslucent", Color=c)
    A.out(n, n("MixShader", i0=.35, i1=p, i2=t))
    return m


def mosaic():
    """The Copacabana wave: black basalt and white limestone setts. s = metres along, n = metres across."""
    m, n = A.material("br_mosaic")
    s, w = n.attr("s").outputs[2], n.attr("w").outputs[2]
    uv = n("CombineXYZ", X=s, Y=w, Z=0.0).outputs[0]
    cell = n("TexVoronoi", {"voronoi_dimensions": "2D"}, Vector=uv, Scale=15.0, Randomness=.55)      # 6-7 cm setts
    edge = n("TexVoronoi", {"voronoi_dimensions": "2D", "feature": "DISTANCE_TO_EDGE"}, Vector=uv, Scale=15.0, Randomness=.55)
    q = n("SeparateXYZ", Vector=cell.outputs["Position"])                                              # colour per sett: crisp, hand-laid edges
    cs, cw = q.outputs[0], q.outputs[1]
    wob = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(uv, .5, 3).outputs[0], .5), .10)
    ph = n.m("MULTIPLY", cs, 2 * math.pi / 6.4)
    off = n.m("MULTIPLY", n.m("ADD", n.m("SINE", ph), n.m("MULTIPLY", n.m("SINE", n.m("MULTIPLY", ph, 2)), .16)), .98)
    f = n.m("FRACT", n.m("DIVIDE", n.m("ADD", n.m("ADD", cw, off), wob), 2.15))
    blk = n.m("LESS_THAN", f, n.m("ADD", .5, n.m("MULTIPLY", n.m("COSINE", ph), .07)))
    bord = n.m("GREATER_THAN", n.m("ABSOLUTE", cw), 6.05)
    blk = n.mixf(bord, blk, n.m("LESS_THAN", n.m("ABSOLUTE", n.m("SUBTRACT", n.m("ABSOLUTE", cw), 6.28)), .10))
    rv = n("SeparateColor", Color=cell.outputs[1]).outputs[0]
    c = n.mix(blk, n.mix(rv, (.50, .47, .41), (.66, .635, .575)), n.mix(rv, (.030, .031, .034), (.070, .070, .074)))
    co = n("TexCoord").outputs["Object"]
    grime = n.noise(co, .35, 7, .72)
    c = n.mix(n.rng(grime, .45, .72, 0, .42), c, (.20, .18, .15))
    c = n.mix(n.rng(n.noise(co, 2.2, 5, .8), .66, .74, 0, .5), c, (.10, .09, .08))
    snd = n.m("MULTIPLY", n.rng(w, -3.0, -6.5), n.rng(n.noise(co, .8, 6, .7), .42, .62))
    c = n.mix(snd, c, (.50, .42, .31))
    gap = n.rng(edge.outputs[0], .0, .010, 1, 0)
    c = n.mix(n.m("MULTIPLY", gap, .8), c, (.17, .15, .12))
    r = n.mixf(blk, n.rng(rv, 0, 1, .35, .62), n.rng(rv, 0, 1, .22, .5))
    h = n.m("ADD", n.m("MULTIPLY", rv, .25), n.m("MULTIPLY", gap, -1.0))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=r, Normal=n("Bump", Strength=.45, Distance=.012, Height=h).outputs[0]); A.night_glow(n, "br", p, c, n.m("MULTIPLY", n.attr("lamp").outputs[2], .9)); A.out(n, p)
    return m


def asphalt():
    m, n = A.material("br_asphalt")
    s, w = n.attr("s").outputs[2], n.attr("w").outputs[2]                                             # w: metres from the promenade centre
    co = n("TexCoord").outputs["Object"]
    c = n.mix(1.0, tex2(n, "asphalt_02", co, 3.0), (.80, .80, .84), "MULTIPLY")
    c = n.mix(n.rng(n.noise(n("CombineXYZ", X=n.m("MULTIPLY", s, .05), Y=w, Z=0.0).outputs[0], 1.6, 5), .5, .7, 0, .5), c, (.022, .022, .024))
    wear = n.rng(n.noise(co, 3.0, 5, .75), .34, .52)
    def line(at, wd, dash=None):
        l = n.m("LESS_THAN", n.m("ABSOLUTE", n.m("SUBTRACT", w, at)), wd)
        return n.m("MULTIPLY", l, n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", s, dash)), .4)) if dash else l
    ln = None
    for a in (line(12.6, .07, 7.0), line(24.0, .07, 7.0), line(27.4, .06, 7.0), line(9.5, .08), line(16.5, .08), line(21.0, .08)):
        ln = a if ln is None else n.m("MAXIMUM", ln, a)
    zb = n.m("MULTIPLY", n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", s, 88.0)), .045), n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", w, 1.0)), .5))
    ln = n.m("MAXIMUM", ln, zb)
    c = n.mix(n.m("MULTIPLY", ln, wear), c, (.62, .62, .60))
    cyc = n.m("LESS_THAN", w, 9.1)
    c = n.mix(cyc, c, n.mix(1.0, c, (2.4, .75, .50), "MULTIPLY"))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.72, Normal=n("Bump", Strength=.4, Distance=.02, Height=lum(n, tex2(n, "asphalt_02", co, 3.0, "disp"))).outputs[0]); A.night_glow(n, "br", p, c, n.m("MULTIPLY", n.attr("lamp").outputs[2], 1.6)); A.out(n, p)
    return m


def paving(name="br_paving"):
    """Inland pavement: small black and white abstract Burle Marx fields"""
    m, n = A.material(name)
    s, w = n.attr("s").outputs[2], n.attr("w").outputs[2]
    uv = n("CombineXYZ", X=s, Y=w, Z=0.0).outputs[0]
    cell = n("TexVoronoi", {"voronoi_dimensions": "2D"}, Vector=uv, Scale=14.0, Randomness=.6)
    big = n("TexVoronoi", {"voronoi_dimensions": "2D"}, Vector=n.mix(.12, cell.outputs["Position"], n.noise(uv, .25, 2).outputs[1]), Scale=.19)
    k = n("SeparateColor", Color=big.outputs[1]).outputs[0]
    rv = n("SeparateColor", Color=cell.outputs[1]).outputs[0]
    c = n.ramp(k, [(0, (.052, .052, .056)), (.33, (.56, .53, .47)), (.75, (.28, .13, .085))], "CONSTANT")
    c = n.mix(n.m("MULTIPLY", rv, .35), c, (.30, .28, .25))
    co = n("TexCoord").outputs["Object"]
    c = n.mix(n.rng(n.noise(co, .5, 7, .72), .45, .7, 0, .5), c, (.17, .155, .135))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.6); A.night_glow(n, "br", p, c, n.m("MULTIPLY", n.attr("lamp").outputs[2], .9)); A.out(n, p)
    return m


def underwater_copy(mat, k=1.0, gain=1.0, hue=True):
    """Give an imported (textured) material the under-water light. Works on Principled materials."""
    nt = mat.node_tree; n = A.N(nt)
    p = next((x for x in nt.nodes if x.type == "BSDF_PRINCIPLED"), None)
    if not p: return mat
    s = p.inputs["Base Color"]
    if s.is_linked: c = s.links[0].from_socket
    else:
        r = n("RGB"); r.outputs[0].default_value = s.default_value; c = r.outputs[0]
    if hue:
        i = n("ObjectInfo").outputs["Random"]
        tint = n.ramp(i, [(0, (1.0, .74, .42)), (.18, (.95, .45, .52)), (.34, (.72, .82, .40)), (.5, (.70, .45, .85)), (.66, (1.0, .60, .28)), (.82, (.50, .74, .85))], "CONSTANT")
        c = n.mix(.80, c, n.mix(1.0, n.mix(.55, c, (.6, .6, .6)), tint, "MULTIPLY"))
    c = n.mix(1.0, c, (gain, gain, gain), "MULTIPLY")
    nt.links.new(c, s)
    co = A.slice_pos(n)
    n.put(p, "Emission Color", uw_light(n, c, co, k)); p.inputs["Emission Strength"].default_value = 1.0
    p.inputs["Metallic"].default_value = 0.0
    for l in list(p.inputs["Metallic"].links): nt.links.remove(l)
    return mat


def stained_glass():
    """the tall windows of the cathedral: leaded panes, each strip with its own main colour. u = metres across, tone = height / 50, rnd = number of the strip / 4. Glows from inside at night"""
    m, n = A.material("br_stained"); u, z, s = n.attr("u").outputs[2], n.m("MULTIPLY", n.attr("tone").outputs[2], 50.0), n.attr("rnd").outputs[2]
    p = n("CombineXYZ", X=u, Y=z, Z=n.m("MULTIPLY", s, 40.0)).outputs[0]; q = n("Mapping", Vector=p, Scale=(1.0, .62, 1.0)).outputs[0]
    v = n("TexVoronoi", Vector=q, Scale=1.55, Randomness=.8); e = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=q, Scale=1.55, Randomness=.8).outputs[0]; r = n("SeparateColor", Color=v.outputs[1]); a = n.ramp(r.outputs[0], [(0, (.55, .012, .02)), (.18, (.02, .07, .55)), (.38, (.75, .36, .02)), (.55, (.02, .32, .09)), (.70, (.30, .03, .42)), (.84, (.70, .62, .45)), (.93, (.02, .34, .48))], "CONSTANT")
    b = n.ramp(s, [(0, (.03, .36, .10)), (.24, (.62, .015, .02)), (.49, (.02, .09, .62)), (.74, (.80, .40, .02))], "CONSTANT"); c = n.mix(n.m("GREATER_THAN", r.outputs[1], .52), a, b)
    h = n.m("FRACT", n.m("DIVIDE", z, 7.5)); d = n.m("SQRT", n.m("ADD", n.m("POWER", u, 2.0), n.m("POWER", n.m("MULTIPLY", n.m("SUBTRACT", h, .5), 7.5), 2.0))); ring = n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", d, 1.12)), .16, .12); c = n.mix(ring, c, (.85, .60, .10)); c = n.mix(n.rng(d, .40, .34), c, (.90, .82, .60))          # a round medallion in every field
    ld = n.m("MAXIMUM", n.rng(e, .055, .030), n.m("MAXIMUM", n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", h, .5)), .488, .492), n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", d, 1.30)), .05, .02))); c = n.mix(ld, c, (.012, .012, .012)); f = n.rng(r.outputs[2], 0, 1, .55, 1.25)
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.16, Emission_Color=c, Emission_Strength=n.m("MULTIPLY", f, n.m("ADD", .42, n.m("MULTIPLY", A.night_value(n, "br"), 3.2))))); return m


def jungle_rock():
    """wet grey gneiss with moss and lichen on its upper side"""
    m, n = A.material("br_jungle_rock"); co = A.slice_pos(n); nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]; a = n.noise(co, .9, 6, .7).outputs[0]; b = n.noise(co, 5.0, 5, .7).outputs[0]
    c = n.mix(n.rng(a, .35, .65), (.055, .052, .048), (.17, .155, .135)); c = n.mix(n.rng(b, .60, .70, 0, .55), c, (.36, .37, .30)); ms = n.m("MULTIPLY", n.rng(n.m("ADD", nz, n.m("MULTIPLY", n.m("SUBTRACT", a, .5), 1.6)), .25, .65), n.rng(b, .30, .55, .45, 1.0))
    c = n.mix(ms, c, n.mix(b, (.030, .055, .008), (.105, .145, .022))); h = n.m("ADD", n.m("MULTIPLY", b, .5), n.m("MULTIPLY", ms, .35))
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=n.rng(ms, 0, 1, .48, .95), Normal=n("Bump", Strength=.8, Distance=.10, Height=h).outputs[0])); return m


def reef_rock():
    m, n = A.material("br_reef_rock")
    co = A.slice_pos(n)
    rc = n.mix(1.0, tex2(n, "coral_ground_02", co, 2.6), (.78, .74, .62), "MULTIPLY")
    pn = n.noise(co, .55, 6, .70)
    pv = n("TexVoronoi", Vector=n.mix(.25, co, pn.outputs[1]), Scale=1.7)
    alg = n.ramp(pv.outputs[2], [(0, (.10, .12, .04)), (.18, (.34, .17, .08)), (.36, (.46, .13, .24)), (.52, (.48, .34, .12)), (.68, (.16, .21, .09)), (.82, (.30, .15, .38)), (1, (.56, .23, .09))], "CONSTANT")
    c = n.mix(n.rng(pn, .38, .54, .35, .92), rc, alg)
    h = n.m("ADD", n.m("MULTIPLY", lum(n, tex2(n, "coral_ground_02", co, 2.6, "disp")), .7), n.m("MULTIPLY", n.noise(co, 3.1, 6, .74).outputs[0], .8))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.85, Normal=n("Bump", Strength=1.0, Distance=.30, Height=h).outputs[0])
    n.put(p, "Emission Color", uw_light(n, c, co, 1.1)); p.inputs["Emission Strength"].default_value = 1.0
    A.out(n, p)
    return m


# the pile of beds in the deep rock, bottom to top: (height in the pile, kind). Kinds: 0 grey gneiss, 1 rose augen gneiss, 2 white quartzite, 3 black amphibolite, 4 green mica schist, 5 rusty gneiss, 6 blue-grey and cream marble, 7 red-banded iron ore, 8 old red sandstone
SOFT = {0: 1.0, 1: .5, 2: 0.0, 3: 1.6, 4: 3.6, 5: 2.1, 6: 2.7, 7: .3, 8: 2.4}
PILE = {"in": [(-600, 1), (-430, 6), (-394, 4), (-380, 0), (-332, 7), (-306, 5), (-292, 2), (-274, 0), (-236, 3), (-226, 1), (-186, 4), (-172, 6), (-150, 2), (-141, 0), (-104, 5), (-92, 1), (-62, 3), (-55, 0), (-28, 2), (-20, 0)],
        "out": [(-600, 0), (-440, 7), (-412, 0), (-372, 6), (-330, 3), (-318, 1), (-282, 8), (-238, 4), (-226, 2), (-214, 7), (-184, 0), (-150, 5), (-138, 6), (-114, 0), (-86, 7), (-70, 4), (-60, 1), (-30, 3), (-24, 0)],
        "rim": [(-600, 6), (-160, 3), (-150, 1), (-128, 8), (-103, 2), (-95, 4), (-86, 0), (-68, 7), (-58, 6), (-42, 1), (-24, 5), (-16, 0)]}
FOLDS = {"in": [(30, 430, .10, -160), (11, 150, .4, -60)], "out": [(38, 520, .55, -140), (9, 120, .1, -70)], "rim": [(17, 390, .30, -50), (6, 110, .7, -30)]}
FAULTS = {"in": [(208, .30, -26, -400, -40), (470, -.35, 34, -400, -16), (705, .22, -19, -260, -30), (1010, -.28, 23, -200, -20)], "out": [(170, -.25, 28, -400, -60), (455, .32, -31, -400, -20), (738, -.20, 24, -300, -34), (985, .35, -22, -200, -14)], "rim": [(-400, .30, 15, -140, -14), (-196, -.35, -21, -140, -20), (140, .28, 18, -140, -12), (420, -.25, -14, -140, -20)]}
BODIES = {"in": [(442, -190, 62, 74), (1120, -96, 70, 40), (120, -330, 60, 80)], "out": [(470, -330, 86, 70), (1090, -70, 76, 38), (752, -120, 34, 44)], "rim": [(-150, -118, 58, 46), (190, -96, 42, 40)]}


def strata(F, side, calm=()): F.strata(PILE[side], SOFT, FOLDS[side], FAULTS[side], BODIES[side], calm, seed=dict(**{"in": 11, "out": 12, "rim": 13})[side])


def gneiss_face(side):
    """Real Rio section: dark humus, red-brown soil, saprolite with grey corestones, banded biotite gneiss with feldspar eyes, a grey granite body below, a few straight pegmatite dikes, sheet joints"""
    m, n = A.material(f"br_face_{side}"); co = n("TexCoord").outputs["Object"]; dp = n.attr("depth").outputs[2]; w1 = n.m("SUBTRACT", n.noise(co, .040, 5, .6).outputs[0], .5); w2 = n.m("SUBTRACT", n.noise(co, .35, 5, .65).outputs[0], .5); d = n.m("ADD", dp, n.m("ADD", n.m("MULTIPLY", w1, 14.0), n.m("MULTIPLY", w2, 1.6)))
    t1, t2 = tex2(n, "worn_rock_natural_01", co, 7.0), tex2(n, "rock_face_03", co, 15.0); rough_ = n.m("ADD", n.m("MULTIPLY", lum(n, t1), 1.5), n.m("MULTIPLY", lum(n, t2), 1.2))          # scanned stone gives the small light and dark
    wp = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("VectorMath", {"operation": "SCALE"}, i0=n("VectorMath", {"operation": "SUBTRACT"}, i0=n.noise(co, .030, 4, .55).outputs[1], i1=(.5, .5, .5)).outputs[0], Scale=17.0).outputs[0]).outputs[0]          # folds
    fo = n("VectorMath", {"operation": "DOT_PRODUCT"}, i0=wp, i1=(.22, .16, .96)).outputs["Value"]; al = n("CombineXYZ", X=n.m("MULTIPLY", n("SeparateXYZ", Vector=co).outputs[0], .045), Y=n.m("MULTIPLY", n("SeparateXYZ", Vector=co).outputs[1], .045), Z=fo).outputs[0]
    sc = lambda k, dt, r: n.noise(n("Mapping", Vector=al, Scale=(1, 1, k)).outputs[0], 1.0, dt, r).outputs[0]; b1, b2, b3 = sc(.30, 5, .62), sc(1.7, 5, .66), sc(9.0, 4, .7)
    f = n.m("ADD", n.m("ADD", n.m("MULTIPLY", b1, .50), n.m("MULTIPLY", b2, .36)), n.m("MULTIPLY", b3, .20)); gn = n.ramp(f, [(.38, (.085, .083, .084)), (.46, (.135, .130, .127)), (.53, (.196, .188, .179)), (.60, (.262, .249, .230)), (.68, (.345, .326, .297))])
    ey = n("TexVoronoi", Vector=n("Mapping", Vector=al, Scale=(26, 26, 5.5)).outputs[0], Scale=1.0); gn = n.mix(n.m("MULTIPLY", n.rng(ey.outputs[0], .34, .20), n.rng(b2, .46, .60, .15, .75)), gn, (.44, .405, .365))          # augen
    g1, g2 = n("TexVoronoi", Vector=co, Scale=7.0), n("TexVoronoi", Vector=co, Scale=19.0); cr = lambda v: n.ramp(n("SeparateColor", Color=v.outputs[1]).outputs[0], [(0, (.36, .325, .300)), (.38, (.275, .270, .265)), (.70, (.420, .390, .355)), (.86, (.055, .054, .056))], "CONSTANT"); gr = n.mix(.5, cr(g1), cr(g2)); gr = n.mix(n.rng(n.noise(co, .055, 5, .6), .38, .66), gr, n.mix(1.0, gr, (.66, .66, .69), "MULTIPLY"))
    zn = n.noise(n("Mapping", Vector=al, Scale=(.55, .55, .055)).outputs[0], 1.0, 4, .55).outputs[0]; gn = n.mix(n.rng(zn, .60, .625, 0, .85), gn, n.mix(1.0, gr, (.92, .90, .90), "MULTIPLY")); am = n.m("MULTIPLY", n.rng(zn, .385, .365), n.rng(b1, .36, .50)); gn = n.mix(n.m("MULTIPLY", am, .82), gn, (.060, .062, .062))          # sheets of plain granite, dark amphibolite lenses
    k_ = n.rng(n.m("ADD", d, n.m("MULTIPLY", w1, 90.0)), 96, 99, 0, 1); rock = n.mix(k_, gn, gr); rock = n.mix(1.0, rock, n.ramp(n.m("MULTIPLY", rough_, .5), [(.05, (.50, .50, .52)), (.35, (1.0, .99, .97)), (.85, (1.45, 1.42, 1.36))]), "MULTIPLY")
    # beds of nine kinds of rock: which one lies where comes from the attribute lay (Face.strata), so colour, stripes and the steps in the wall agree
    dn = n.rng(d, 11, 17); ly = n.m("ADD", n.attr("lay").outputs[2], n.m("ADD", n.m("MULTIPLY", w2, 1.5), n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, 1.9, 4, .7).outputs[0], .5), .7))); lx = n("CombineXYZ", X=n.m("MULTIPLY", n("SeparateXYZ", Vector=co).outputs[0], .045), Y=n.m("MULTIPLY", n("SeparateXYZ", Vector=co).outputs[1], .045), Z=ly).outputs[0]
    ls = lambda k, dt, r: n.noise(n("Mapping", Vector=lx, Scale=(1, 1, k)).outputs[0], 1.0, dt, r).outputs[0]; e1, e2, e3 = ls(.22, 5, .62), ls(1.1, 5, .66), ls(5.0, 4, .7); st_ = [((h + 600) / 660, k) for h, k in PILE[side]]; kd = n.ramp(n.m("DIVIDE", n.m("ADD", ly, 600.0), 660.0), [(a, (k / 10, k / 10, k / 10)) for a, k in st_], "CONSTANT"); kd = n("SeparateColor", Color=kd).outputs[0]; is_ = lambda k: n.m("COMPARE", kd, k / 10, .03)
    fq = n.m("ADD", n.m("ADD", n.m("MULTIPLY", e1, .50), n.m("MULTIPLY", e2, .36)), n.m("MULTIPLY", e3, .20)); ag = n("TexVoronoi", Vector=n("Mapping", Vector=lx, Scale=(17, 17, 2.1)).outputs[0], Scale=1.0); eye = n.m("MULTIPLY", n.rng(ag.outputs[0], .36, .22), n.rng(e2, .40, .56, .25, 1)); ga = n("TexVoronoi", Vector=co, Scale=2.6)
    K_ = {0: n.ramp(fq, [(.38, (.075, .074, .077)), (.46, (.135, .131, .128)), (.53, (.205, .197, .187)), (.60, (.275, .262, .242)), (.68, (.37, .35, .32))]),
          1: n.mix(eye, n.ramp(fq, [(.38, (.115, .080, .070)), (.50, (.245, .165, .138)), (.60, (.36, .255, .215)), (.70, (.48, .37, .32))]), (.60, .47, .40)),
          2: n.ramp(e3, [(.32, (.33, .31, .285)), (.42, (.50, .475, .43)), (.60, (.63, .605, .56)), (.72, (.47, .36, .26))]),
          3: n.mix(n.rng(ga.outputs[0], .20, .13), n.ramp(e2, [(.34, (.016, .020, .019)), (.56, (.042, .050, .046)), (.72, (.105, .110, .098))]), (.17, .030, .022)),
          4: n.ramp(e3, [(.32, (.034, .050, .038)), (.46, (.080, .112, .078)), (.60, (.150, .190, .128)), (.70, (.31, .33, .25))]),
          5: n.ramp(fq, [(.38, (.115, .052, .026)), (.48, (.285, .125, .048)), (.58, (.42, .225, .088)), (.68, (.205, .150, .115))]),
          6: n.ramp(e2, [(.32, (.245, .285, .305)), (.42, (.50, .52, .50)), (.52, (.70, .665, .585)), (.62, (.38, .42, .43)), (.72, (.62, .50, .37))]),
          7: n.ramp(e3, [(.36, (.040, .042, .048)), (.455, (.080, .078, .082)), (.47, (.29, .062, .026)), (.54, (.42, .115, .045)), (.56, (.070, .068, .074)), (.68, (.24, .20, .175))]),
          8: n.ramp(fq, [(.36, (.24, .072, .032)), (.48, (.40, .150, .066)), (.58, (.55, .27, .130)), (.68, (.33, .115, .055))])}
    bed = K_[0]
    for k in sorted({k for _, k in PILE[side]} - {0}): bed = n.mix(is_(k), bed, K_[k])
    edge_ = n.m("FRACT", n.m("MULTIPLY", ly, .31)); bed = n.mix(n.m("MULTIPLY", n.rng(edge_, .055, .0), .55), bed, n.mix(1.0, bed, (.35, .33, .32), "MULTIPLY")); bed = n.mix(1.0, bed, n.ramp(n.m("MULTIPLY", rough_, .5), [(.05, (.52, .52, .54)), (.35, (1.0, .99, .97)), (.85, (1.42, 1.39, 1.34))]), "MULTIPLY"); rock = n.mix(dn, rock, bed)
    pu = n.m("ADD", n.attr("plu").outputs[2], n.m("ADD", n.m("MULTIPLY", w2, 5.0), n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, 1.1, 5, .7).outputs[0], .5), 1.6))); rg = n.m("MULTIPLY", n.rng(pu, 0, .5), dn); xn = n("TexVoronoi", Vector=n("Mapping", Vector=wp, Scale=(.13, .13, .20)).outputs[0], Scale=1.0, Randomness=1.0); xs = n("SeparateColor", Color=xn.outputs[1]).outputs[0]          # rose granite that rose as a melt: baked rim, dark rafts torn off the walls, thickest near the edge
    rock = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", n.rng(pu, -5.5, -.2), dn), .5), rock, n.mix(1.0, rock, (.52, .40, .34), "MULTIPLY")); rock = n.mix(rg, rock, n.mix(1.0, gr, (1.34, .92, .78), "MULTIPLY")); xr = n.m("MULTIPLY", n.rng(n.m("SUBTRACT", xn.outputs[0], n.m("MULTIPLY", xs, .50)), .02, -.01), n.rng(pu, 34, 12, .12, 1)); rock = n.mix(n.m("MULTIPLY", rg, n.rng(xr, .35, .5)), rock, n.mix(1.0, gn, (.34, .35, .38), "MULTIPLY"))
    fz_ = n.m("ABSOLUTE", n.m("ADD", n.attr("flt").outputs[2], n.m("MULTIPLY", w2, 2.4))); rock = n.mix(n.m("MULTIPLY", n.rng(fz_, 1.7, .5), dn), rock, n.mix(n.rng(n("TexVoronoi", Vector=n.mix(.3, co, n.noise(co, .8, 4).outputs[1]), Scale=1.5).outputs[0], .34, .46), n.mix(1.0, rock, (.75, .72, .70), "MULTIPLY"), (.105, .060, .036)))          # crushed rock and clay along a fault
    pg = None                                                                                # pegmatite: thin planes cutting across everything, coarse pink-white crystals
    for dr, off, wd in (((.62, .20, .76), 41., .34), ((-.50, .30, .81), 130., .52), ((-.71, -.1, .70), 330., .62)):
        q = n.m("FRACT", n.m("DIVIDE", n.m("ADD", n.m("ADD", n("VectorMath", {"operation": "DOT_PRODUCT"}, i0=co, i1=dr).outputs["Value"], n.m("MULTIPLY", w1, 9.0)), off + 4000), 260.0)); q = n.m("MULTIPLY", n.m("ABSOLUTE", n.m("SUBTRACT", q, .5)), 260.0); l = n.m("MULTIPLY", n.rng(n.m("DIVIDE", q, n.rng(n.noise(co, .055, 4, .6).outputs[0], .40, .66, .02, 1.5)), wd, wd * .8), .75); pg = l if pg is None else n.m("MAXIMUM", pg, l)
    px = n("TexVoronoi", Vector=co, Scale=2.6); pc = n.ramp(n("SeparateColor", Color=px.outputs[1]).outputs[0], [(0, (.33, .27, .235)), (.4, (.37, .335, .30)), (.68, (.25, .25, .245)), (.88, (.06, .058, .06))], "CONSTANT"); rock = n.mix(pg, rock, pc)
    # diabase dikes: dark sheets that rose through everything 130 million years ago, straight and steep, with pale baked edges and cooling cracks across them
    uv_ = n("SeparateXYZ", Vector=n("UVMap").outputs[0]); us, zs = uv_.outputs[0], uv_.outputs[1]; ds = None; w3 = n.m("SUBTRACT", n.noise(co, .012, 3, .5).outputs[0], .5)
    # (u at z = 0, lean, half width, lower end, upper end): no two alike; some stop halfway, some split off another one, some are level sills (lean None: z, u from, u to)
    DK = {"in": ((578, .22, 3.6, -400, 90), (566, -.42, 1.3, -118, -34), (771, -.30, 6.4, -400, 20), (792, .16, 1.7, -400, -84), (868, .10, .9, -150, 90), (1062, .26, 2.4, -96, 90), (1040, -.5, .8, -400, -60), (320, -.2, 4.6, -400, -22), (338, .34, 1.1, -108, -40), (430, .06, .6, -400, 90)),
          "out": ((660, -.24, 5.4, -400, 30), (640, .30, 1.5, -400, -76), (858, .20, 1.1, -130, 90), (884, .30, 3.4, -400, -18), (905, -.36, .9, -92, -20), (1062, -.16, 2.2, -84, 90), (1090, .5, 1.2, -400, -40), (380, .25, 4.4, -400, -36), (240, -.1, .8, -400, 90), (470, -.45, .7, -140, -30)),
          "rim": ((-318, .25, 4.4, -400, 10), (-338, -.38, 1.2, -400, -58), (-98, -.28, 7.0, -400, -8), (-72, -.05, 1.0, -112, 90), (-128, .30, 1.8, -400, -98), (12, .18, 1.6, -76, 90), (268, -.22, 4.4, -400, -26), (292, .28, 1.4, -400, -90), (372, .20, 1.0, -136, 90), (160, .55, .7, -400, -40), (430, -.12, 2.6, -400, -70), (-420, .08, .7, -400, 90))}[side]
    SL = {"in": ((-88, 560, 790, 2.2), (-141, 820, 1080, 3.4), (-60, 300, 420, .9), (-128, 190, 420, 1.6)), "out": ((-74, 640, 830, 1.8), (-132, 380, 620, 3.0), (-150, 880, 1120, 2.0), (-52, 1000, 1110, .8)), "rim": ((-84, -110, 90, 2.4), (-138, -420, -190, 3.2), (-122, 170, 400, 1.9), (-58, 280, 410, .9), (-150, -60, 130, 1.4))}[side]
    for i_, (u0, lean, hw_, lo_, hi_) in enumerate(DK):
        vv = n.noise(n("CombineXYZ", X=float(i_ * 17.3 + 4), Y=n.m("MULTIPLY", zs, .021)).outputs[0], 1.0, 4, .62); v1, v2 = n("SeparateColor", Color=vv.outputs[1]).outputs[0], n("SeparateColor", Color=vv.outputs[1]).outputs[1]; tp_ = n.m("MULTIPLY", n.rng(zs, lo_, lo_ + 42), n.rng(zs, hi_, hi_ - 24)); w_ = n.m("SUBTRACT", n.m("MULTIPLY", n.m("MULTIPLY", n.rng(v1, .34, .66, .16, 2.1), hw_), tp_), n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.rng(tp_, 0, .10)), 1.5))
        q = n.m("SUBTRACT", n.m("ABSOLUTE", n.m("ADD", n.m("ADD", us, n.m("MULTIPLY", zs, lean)), n.m("ADD", n.m("ADD", n.m("MULTIPLY", w3, 40.0), n.m("MULTIPLY", n.m("SUBTRACT", v2, .5), 34.0)), n.m("ADD", n.m("MULTIPLY", w2, 1.2), -float(u0))))), w_); ds = q if ds is None else n.m("MINIMUM", ds, q)
    for i_, (z0, ua, ub, hw_) in enumerate(SL):
        vv = n.noise(n("CombineXYZ", X=float(i_ * 13.1 + 71), Y=n.m("MULTIPLY", us, .017)).outputs[0], 1.0, 4, .62); v1, v2 = n("SeparateColor", Color=vv.outputs[1]).outputs[0], n("SeparateColor", Color=vv.outputs[1]).outputs[1]; tp_ = n.m("MULTIPLY", n.rng(us, ua, ua + 38), n.rng(us, ub, ub - 38)); w_ = n.m("SUBTRACT", n.m("MULTIPLY", n.m("MULTIPLY", n.rng(v1, .34, .66, .2, 1.9), hw_), tp_), n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.rng(tp_, 0, .10)), 1.5))
        ds = n.m("MINIMUM", ds, n.m("SUBTRACT", n.m("ABSOLUTE", n.m("ADD", n.m("SUBTRACT", zs, z0), n.m("ADD", n.m("MULTIPLY", w1, 14.0), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", v2, .5), 30.0), n.m("MULTIPLY", w2, 1.8))))), w_))
    di = n.rng(ds, .06, -.06); cj = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=n("Mapping", Vector=co, Scale=(.35, .35, 1.25)).outputs[0], Scale=1.0).outputs[0]; dc = n.mix(1.0, n.ramp(n.noise(co, .9, 6, .7).outputs[0], [(.34, (.048, .050, .052)), (.55, (.092, .093, .090)), (.72, (.150, .138, .120))]), n.ramp(n.m("MULTIPLY", rough_, .5), [(.05, (.55, .55, .55)), (.8, (1.5, 1.5, 1.45))]), "MULTIPLY"); dc = n.mix(n.rng(cj, .05, .012, 0, .8), dc, (.012, .012, .012)); rock = n.mix(n.m("MULTIPLY", n.rng(ds, 1.3, .1), .45), rock, n.mix(1.0, rock, (1.25, .98, .78), "MULTIPLY")); rock = n.mix(di, rock, dc)
    al_ = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", n.m("DIVIDE", n.m("ADD", dp, n.m("ADD", n.m("MULTIPLY", w1, 11.0), n.m("MULTIPLY", w2, 1.2))), 9.5)), .5)); jt = n.m("MULTIPLY", n.rng(al_, .012, .003), n.rng(n.noise(co, .08, 4, .6), .46, .58))          # sheet joints, broken and thin
    st = n.m("MULTIPLY", n.rng(n.noise(n("Mapping", Vector=co, Scale=(.5, .5, .022)).outputs[0], 1.0, 6, .7), .53, .70), n.rng(dp, 200, 6, .15, .8)); rock = n.mix(n.m("MULTIPLY", jt, .75), rock, (.035, .033, .032)); rock = n.mix(st, rock, n.mix(1.0, rock, (.36, .33, .31), "MULTIPLY"))
    sp = n.m("MULTIPLY", n.rng(n.noise(n("Mapping", Vector=co, Scale=(.16, .16, .010)).outputs[0], 1.0, 5, .62), .60, .66), n.rng(n.noise(co, .021, 3, .5), .50, .58)); rock = n.mix(n.m("MULTIPLY", sp, .75), rock, n.mix(n.rng(n.noise(co, .9, 5, .7), .44, .58), n.mix(1.0, rock, (.30, .30, .29), "MULTIPLY"), (.055, .085, .022)))          # water that runs out of the joints, moss beside it
    rust = n.m("MULTIPLY", n.rng(d, 34, 8), n.rng(n.noise(co, .13, 6, .7), .46, .62, 0, .55)); rock = n.mix(rust, rock, n.mix(1.0, rock, (1.05, .74, .50), "MULTIPLY"))
    # the beds looked like marbled paper: less colour, less difference between neighbours, a third darker, dust and damp that run across all of them (orchestrator, 22 Dec). The caves are the brightest things in the wall
    tx_ = n.ramp(n.m("MULTIPLY", rough_, .5), [(.05, (.50, .49, .49)), (.35, (1.0, .98, .96)), (.85, (1.5, 1.46, 1.40))]); rock = n.mix(.46, rock, n("RGBToBW", Color=rock).outputs[0]); rock = n.mix(.50, rock, n.mix(1.0, (.165, .152, .140), tx_, "MULTIPLY"))
    du = n.noise(n("Mapping", Vector=co, Scale=(.034, .034, .015)).outputs[0], 1.0, 7, .74).outputs[0]; rock = n.mix(n.rng(du, .47, .64, 0, .55), rock, n.mix(1.0, (.105, .078, .055), tx_, "MULTIPLY"))          # brown dust and clay
    wet = n.m("MULTIPLY", n.rng(n.noise(n("Mapping", Vector=co, Scale=(.11, .11, .012)).outputs[0], 1.0, 6, .70), .50, .62), n.rng(n.noise(co, .017, 4, .6), .44, .54)); rock = n.mix(1.0, rock, n.mix(wet, (.74, .74, .74), (.36, .36, .38)), "MULTIPLY")
    # weathered mantle
    wc = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("VectorMath", {"operation": "SCALE"}, i0=n("VectorMath", {"operation": "SUBTRACT"}, i0=n.noise(co, .28, 5, .65).outputs[1], i1=(.5, .5, .5)).outputs[0], Scale=3.4).outputs[0]).outputs[0]; core = None
    for sc_, zz_, lo in ((.105, 1.35, .30), (.23, 1.7, .12), (.62, 1.4, -.02)):          # blocks of many sizes, each with its own radius, most of them only part free of the clay; they crowd together with depth
        v_ = n("TexVoronoi", Vector=n("Mapping", Vector=wc, Rotation=(.35, .2, sc_ * 9), Scale=(1, 1, zz_)).outputs[0], Scale=sc_, Randomness=1.0); r_ = n("SeparateColor", Color=v_.outputs[1]).outputs[0]; q_ = n.rng(n.m("SUBTRACT", v_.outputs[0], n.m("ADD", n.m("SUBTRACT", n.m("MULTIPLY", r_, .74), .46), n.rng(d, 3.0, 14, 0, .34 + lo))), .035, -.01); core = q_ if core is None else n.m("MAXIMUM", core, q_)
    core = n.m("MULTIPLY", n.m("MULTIPLY", core, n.rng(d, 2.2, 5.0)), n.rng(n.noise(co, .42, 5, .7), .36, .46))
    so = n.mix(1.0, tex2(n, "gravelly_sand", co, 3.0), n.ramp(n.m("ADD", n.m("MULTIPLY", n.noise(co, .20, 6, .7).outputs[0], .7), n.m("MULTIPLY", n.rng(d, 0, 12), .45)), [(.28, (.30, .165, .095)), (.52, (.44, .255, .150)), (.80, (.62, .48, .34))]), "MULTIPLY"); so = n.mix(n.rng(sc(2.6, 6, .7), .50, .64, 0, .55), so, n.mix(1.0, so, (.62, .55, .50), "MULTIPLY"))
    so = n.mix(n.rng(d, 1.1, .5), so, n.mix(1.0, tex2(n, "gravelly_sand", co, 2.0), (.085, .062, .045), "MULTIPLY")); top = n.rng(d, 13.5, 11.5); mant = n.m("MULTIPLY", top, n.m("SUBTRACT", 1.0, core)); c = n.mix(mant, rock, so)
    sea_ = None
    if side in ("in", "rim"):          # under the bay: cross-bedded sand with dark mineral lines and shell beds, a gravel lag, then rock
        sea_ = n.rng(n.m("ADD", n("SeparateXYZ", Vector=n("UVMap").outputs[0]).outputs[0], n.m("MULTIPLY", w1, 30.0)), *((545, 560) if side == "in" else (-50, -66))); tl = n.m("ADD", n("VectorMath", {"operation": "DOT_PRODUCT"}, i0=co, i1=(.11, -.08, 1.0)).outputs["Value"], n.m("MULTIPLY", n.noise(co, .10, 5, .6).outputs[0], 2.4)); ln = lambda k, s_: n.noise(n("CombineXYZ", X=tl, Y=n.m("MULTIPLY", w1, 2.0)).outputs[0], k, 5, s_).outputs[0]
        sd = n.mix(1.0, tex2(n, "gravelly_sand", co, 2.5), n.ramp(ln(1.3, .7), [(.30, (.40, .39, .35)), (.45, (.74, .72, .64)), (.60, (.96, .94, .86)), (.72, (.58, .56, .50))]), "MULTIPLY"); vo = n("TexVoronoi", Vector=n("Mapping", Vector=co, Scale=(1, 1, 1.9)).outputs[0], Scale=3.4); shb = n.m("MULTIPLY", n.rng(vo.outputs[0], .26, .20), n.rng(ln(.42, .5), .56, .60)); sd = n.mix(shb, sd, n.mix(n("SeparateColor", Color=vo.outputs[1]).outputs[0], (.60, .54, .45), (.34, .25, .19)))
        lg = n("TexVoronoi", Vector=n("Mapping", Vector=n.mix(.22, co, n.noise(co, 1.1, 4).outputs[1]), Scale=(1, 1, 1.5)).outputs[0], Scale=1.1); lag = n.m("MULTIPLY", n.rng(n.m("SUBTRACT", lg.outputs[0], n.m("MULTIPLY", n("SeparateColor", Color=lg.outputs[1]).outputs[1], .5)), .06, .01), n.rng(d, 9.6, 10.2)); sd = n.mix(lag, sd, n.mix(1.0, tex2(n, "worn_rock_natural_01", co, 3.0), n.ramp(n("SeparateColor", Color=lg.outputs[1]).outputs[0], [(0, (.55, .52, .50)), (.5, (.95, .85, .74)), (1, (.36, .36, .38))]), "MULTIPLY"))
        c = n.mix(n.m("MULTIPLY", sea_, n.rng(d, 12.6, 11.4)), n.mix(sea_, c, rock), sd); mant = n.mixf(sea_, mant, n.rng(d, 12.6, 11.4))
    rt = n.noise(n("Mapping", Vector=co, Scale=(1.1, 1.1, .28)).outputs[0], 1.0, 5, .65, .6).outputs[0]; c = n.mix(n.m("MULTIPLY", n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", rt, .5)), .012, .004), n.m("MULTIPLY", n.rng(d, 4.2, .6, 0, .8), n.m("SUBTRACT", 1.0, sea_) if sea_ is not None else 1.0)), c, (.050, .034, .022))          # roots
    h = n.m("ADD", n.m("ADD", n.m("MULTIPLY", lum(n, tex2(n, "worn_rock_natural_01", co, 7.0, "disp")), .5), n.m("MULTIPLY", lum(n, tex2(n, "rock_face_03", co, 15.0, "disp")), .8)), n.m("SUBTRACT", n.m("MULTIPLY", n.m("MULTIPLY", b2, .5), n.m("SUBTRACT", 1.0, k_)), n.m("MULTIPLY", jt, .5))); h = n.mixf(mant, h, n.m("MULTIPLY", n.noise(co, 1.6, 6, .72).outputs[0], .6))
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(n.m("MULTIPLY", n.m("MAXIMUM", n.m("MULTIPLY", st, .8), wet), n.m("SUBTRACT", 1.0, mant)), .90, .36), Normal=n("Bump", Strength=1.0, Distance=.60, Height=h).outputs[0])); return m
