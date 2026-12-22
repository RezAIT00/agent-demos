from kit import *
A = "assets/other/KITCHEN/"; PHD = "assets/ph/"
CTZ = .91
def oak(name, tex, size, rot, tint, sat=1., val=1., r0=.34, r1=.52, grime=.8, knob=True, warm=0., tex2=None):
    s = NT(name); u = s.uv("UVMap", 1 / size, rot); t = s.attr("tint")
    c = s.img(PHD + f"{tex}/{tex}_Diffuse_2k.jpg", u)
    if tex2:      # about half the boards come from another log: broad arches, colour-matched. picked by a hash of tint, so grain and tone are independent
        n2, sz2, rot2, gain = tex2; c2 = s.img(PHD + f"{n2}/{n2}_Diffuse_2k.jpg", s.uv("UVMap", 1 / sz2, rot2)); c2 = s.mix(1., s.mix(1., c2, gain, "MULTIPLY"), s.ramp(c2, .19, .33, .52, 1.12), "MULTIPLY")
        c = s.mix(s.math("GREATER_THAN", s.math("FRACT", s.math("MULTIPLY", t, 7.31)), .48), c, c2)
    c = s.hsv(c, s.ramp(t, 0, 1, .490, .507), sat, s.ramp(t, 0, 1, val * .82, val * 1.12)); c = s.mix(1., c, tint, "MULTIPLY")
    b = s.noise(2.3, det=4); c = s.mix(s.ramp(b, .42, .72, 0, .28), c, (.42, .30, .20), "MULTIPLY")          # uneven ageing of the varnish
    z = s.xyz(s.obj())[2]; low = s.ramp(s.math("ADD", z, s.math("MULTIPLY", s.noise(9), .12)), .30, .10); c = s.mix(s.math("MULTIPLY", low, .35), c, (.35, .27, .2), "MULTIPLY")
    rg = s.ramp(s.math("ADD", s.math("MULTIPLY", s.noise(14, det=5), .6), s.math("MULTIPLY", b, .4)), .3, .7, r0, r1)
    if knob:
        k = s.math("MULTIPLY", s.knob(.125, .030), s.ramp(s.noise(26, s.map(s.obj(), (1, 1, .6)), 5, off=3), .25, .62, .45, 1.)); c = s.mix(s.math("MULTIPLY", k, grime), c, (.25, .16, .10), "MULTIPLY"); rg = s.math("SUBTRACT", rg, s.math("MULTIPLY", k, .10))
    s.p(col=c, rough=rg, nor=s.bump(s.noise(55, s.map(s.uv(), (1, .06, 1)), 4), .12, .0008), spec=.45); return s.mat
def plain(name, col, rough=.5, metal=0., var=.12, nsc=8, bump=0, bsc=200, spec=.5, coat=0, sss=0, **k):
    s = NT(name); n = s.noise(nsc, det=4); c = s.mix(s.ramp(n, .35, .7), tuple(x * (1 - var) for x in col), tuple(min(1, x * (1 + var * .5)) for x in col)); s.p(col=c, rough=s.ramp(s.noise(nsc * 2.7, det=4, off=3), .3, .7, max(.03, rough * .75), min(1, rough * 1.3)), metal=metal, spec=spec, coat=coat, **k)
    if bump: s.p(nor=s.bump(s.noise(bsc, det=2), bump, .001))
    if sss: s.p(sss=sss, sscale=.004)
    return s.mat
def enamel(name, col, orange=0., greasy=False, knob=True):
    """white goods: yellowed, orange-peel, smudged round the handles, dirt low down"""
    s = NT(name); o = s.obj(); z = s.xyz(o)[2]; n = s.noise(3.1, det=5); c = s.mix(s.ramp(n, .4, .75, 0, .5), col, (col[0] * .93, col[1] * .89, col[2] * .78)); sm = s.noise(21, s.map(o, (1, 1, .45)), 5, .62, .6)
    c = s.mix(s.math("MULTIPLY", s.ramp(z, .34, .03), s.ramp(sm, .38, .62, .15, .6)), c, (.45, .38, .3), "MULTIPLY"); r = s.ramp(sm, .35, .68, .22, .46)
    if knob:
        k = s.math("MULTIPLY", s.knob(.17, .10, 17), s.ramp(s.noise(48, det=3), .38, .62)); c = s.mix(s.math("MULTIPLY", k, .62), c, (.52, .45, .37), "MULTIPLY"); r = s.math("ADD", r, s.math("MULTIPLY", k, .2))
    if greasy: g = s.math("MULTIPLY", s.ramp(s.noise(11, det=5, off=7), .45, .68), s.ramp(z, .6, 1.0)); c = s.mix(s.math("MULTIPLY", g, .4), c, (.66, .50, .28), "MULTIPLY"); r = s.math("ADD", r, s.math("MULTIPLY", g, .22))
    s.p(col=c, rough=s.math("MINIMUM", r, .9), spec=.5)
    if orange: s.p(nor=s.bump(s.noise(330, det=1), orange, .0006))
    return s.mat
def steel(name, col=(.60, .59, .57), r0=.2, r1=.42, brush=(1, 60, 1), spots=True, wet=False, lime=None):
    s = NT(name); o = s.obj(); b = s.noise(24, s.map(o, brush), 5, .65); r = s.ramp(b, .3, .7, r0, r1); c = s.mix(s.ramp(s.noise(5), .35, .7), tuple(x * .86 for x in col), col)
    if spots:
        d = s.vor(70, s.map(o, 1, (.3, .2, .1))); ring = s.math("SUBTRACT", s.ramp(d, .30, .22), s.ramp(d, .20, .12)); m = s.math("MULTIPLY", ring, s.ramp(s.noise(13, det=2, off=5), .48, .62)); c = s.mix(s.math("MULTIPLY", m, .5), c, (.82, .81, .78)); r = s.math("ADD", r, s.math("MULTIPLY", m, .35))
        f = s.ramp(s.noise(30, det=5, off=2), .5, .75); r = s.math("ADD", r, s.math("MULTIPLY", f, .14)); c = s.mix(s.math("MULTIPLY", f, .25), c, (.8, .79, .76))
    if lime:
        d = s.n("ShaderNodeVectorMath", operation="DISTANCE"); s.l(o, d.inputs[0]); d.inputs[1].default_value = lime; q = s.math("MULTIPLY", s.ramp(d.outputs["Value"], .10, .03), s.ramp(s.noise(60, det=5), .4, .6)); c = s.mix(s.math("MULTIPLY", q, .8), c, (.80, .78, .72)); r = s.math("ADD", r, s.math("MULTIPLY", q, .4)); s.p(metal=s.math("SUBTRACT", 1., s.math("MULTIPLY", q, .75)))
    else: s.p(metal=1.)
    s.p(col=c, rough=s.math("MINIMUM", r, .85), nor=s.bump(b, .05, .0004)); return s.mat
def tile():
    s = NT("tile"); o = s.obj(); t = s.attr("tint"); x, y, z = s.xyz(o)
    c = s.mix(t, (.70, .66, .57), (.80, .775, .70)); c = s.mix(s.ramp(s.noise(38, det=3), .4, .75, 0, .35), c, (.72, .66, .54))
    near = s.math("MULTIPLY", s.math("MULTIPLY", s.ramp(x, 3.9, 4.3), s.ramp(y, -2.55, -2.05)), s.ramp(y, -.85, -1.35)); g = s.math("MULTIPLY", near, s.ramp(s.noise(21, s.map(o, (1, 1, .75)), 6), .42, .70))
    c = s.mix(s.math("MULTIPLY", g, .55), c, (.68, .51, .28), "MULTIPLY"); r = s.ramp(s.noise(9, det=5), .35, .7, .07, .2); r = s.math("ADD", r, s.math("MULTIPLY", g, .32))
    spl = s.math("MULTIPLY", s.ramp(z, 1.06, .93), s.ramp(s.noise(34, det=4, off=9), .46, .62)); r = s.math("ADD", r, s.math("MULTIPLY", spl, .25))
    s.p(col=c, rough=r, nor=s.bump(s.noise(26, det=2, off=4), .10, .0016), spec=.55); return s.mat
def grout():
    s = NT("grout"); o = s.obj(); x, y, z = s.xyz(o); c = s.mix(s.ramp(s.noise(12, det=5), .35, .7), (.36, .32, .26), (.56, .52, .45)); c = s.mix(s.ramp(z, 1.06, .92, 0, .85), c, (.17, .14, .11)); s.p(col=c, rough=.92, nor=s.bump(s.noise(300), .3, .0008)); return s.mat
def laminate():
    """granite-look laminate: three sizes of speckle under a satin film, worn dull patches, rings and wipes"""
    s = NT("laminate"); o = s.obj(); u = s.map(o, 1, (.13, .37, .21))
    a = s.vor(260, u, out="Color"); b = s.vor(620, u, out="Color"); av = s.xyz(a)[0]; bv = s.xyz(b)[1]; n = s.noise(33, u, 4)
    c = s.mix(s.ramp(n, .35, .65), (.300, .262, .215), (.375, .335, .280)); c = s.mix(s.ramp(av, .80, .84), c, (.115, .092, .075)); c = s.mix(s.ramp(av, .17, .13), c, (.52, .48, .41)); c = s.mix(s.ramp(bv, .85, .88), c, (.07, .058, .05)); c = s.mix(s.ramp(bv, .13, .1), c, (.58, .545, .48))
    d = s.noise(7.5, o, 5, .6, .4); r = s.ramp(d, .32, .7, .24, .46); w = s.ramp(s.noise(3.2, det=3, off=6), .5, .68); r = s.math("ADD", r, s.math("MULTIPLY", w, .1)); c = s.mix(s.math("MULTIPLY", w, .2), c, (.5, .47, .42))
    v = s.vor(6.5, s.map(o, 1, (.4, .1, 0))); ring = s.math("SUBTRACT", s.ramp(v, .275, .262), s.ramp(v, .245, .23)); ring = s.math("MULTIPLY", ring, s.ramp(s.noise(5, det=2, off=11), .54, .6)); c = s.mix(s.math("MULTIPLY", ring, .4), c, (.14, .09, .05)); r = s.math("ADD", r, s.math("MULTIPLY", ring, .14))
    x, y, z = s.xyz(o); ed = s.math("MULTIPLY", s.ramp(z, CTZ - .001, CTZ - .008), s.ramp(s.noise(19, det=4, off=2), .5, .66)); c = s.mix(s.math("MULTIPLY", ed, .5), c, (.54, .49, .42))
    s.p(col=c, rough=r, spec=.45); return s.mat
def tex(name, path, rough=.6, spec=.4, sheen=0, bump=0, val=1., sat=1., trans=0, col=None, uv=True, dirt=.12, metalmask=None, coat=0):
    s = NT(name); c = s.img(path, s.uv() if uv else None)
    c = s.hsv(c, .5, sat, val)
    if col: c = s.mix(1., c, col, "MULTIPLY")
    c = s.mix(s.ramp(s.noise(14, det=4), .45, .75, 0, dirt * 2), c, (.62, .55, .46), "MULTIPLY"); s.p(col=c, rough=s.ramp(s.noise(31, det=4, off=2), .3, .7, rough * .75, min(1, rough * 1.25)), spec=spec, sheen=sheen, coat=coat)
    if metalmask: # steel parts of a scan: grey + bright -> metal
        lo, hi, r = metalmask; h = s.n("ShaderNodeSeparateColor", mode="HSV"); s.l(c, h.inputs[0]); m = s.math("MULTIPLY", s.ramp(h.outputs[2], lo, hi), s.ramp(h.outputs[1], .28, .14)); s.p(metal=m, rough=s.math("ADD", s.math("MULTIPLY", m, r - rough), rough)); s.p(col=s.mix(m, c, (.62, .61, .59)))
    if bump: s.p(nor=s.bump(s.noise(420, det=2), bump, .001))
    return s.mat
def thinglass(name="glassware", tint=(.965, .975, .97), smear=.05):
    """no refraction: transparent + mirror by facing, a bit of dried-water haze"""
    s = NT(name); s.nt.nodes.remove(s.b); t = s.n("ShaderNodeBsdfTransparent"); g = s.n("ShaderNodeBsdfAnisotropic"); d = s.n("ShaderNodeBsdfDiffuse"); f = s.n("ShaderNodeLayerWeight"); f.inputs[0].default_value = .5; e = s.math("POWER", f.outputs["Facing"], 2.6)
    s.set(t.inputs[0], s.mix(e, tint, tuple(x * .72 for x in tint))); g.inputs["Roughness"].default_value = .04; s.set(g.inputs[0], (.95, .95, .95)); s.set(d.inputs[0], (.8, .8, .78))
    m = s.n("ShaderNodeMixShader"); s.set(m.inputs[0], s.math("ADD", .045, s.math("MULTIPLY", e, .75))); s.l(t.outputs[0], m.inputs[1]); s.l(g.outputs[0], m.inputs[2]); h = s.n("ShaderNodeMixShader"); s.set(h.inputs[0], s.math("MULTIPLY", s.ramp(s.noise(40, det=4), .4, .7), smear)); s.l(m.outputs[0], h.inputs[1]); s.l(d.outputs[0], h.inputs[2])
    lp = s.n("ShaderNodeLightPath"); q = s.n("ShaderNodeMixShader"); s.l(lp.outputs["Is Shadow Ray"], q.inputs[0]); s.l(h.outputs[0], q.inputs[1]); t2 = s.n("ShaderNodeBsdfTransparent"); t2.inputs[0].default_value = (.86, .87, .86, 1); s.l(t2.outputs[0], q.inputs[2]); s.l(q.outputs[0], s.out.inputs[0]); return s.mat
def realglass(name, ior=1.46, tint=(.98, .99, .985), shadow=.88):
    s = NT(name); s.nt.nodes.remove(s.b); g = s.n("ShaderNodeBsdfGlass"); g.inputs["Roughness"].default_value = 0; g.inputs["IOR"].default_value = ior; s.set(g.inputs[0], tint); lp = s.n("ShaderNodeLightPath"); t = s.n("ShaderNodeBsdfTransparent"); s.set(t.inputs[0], (shadow,) * 3)
    m = s.n("ShaderNodeMixShader"); s.set(m.inputs[0], s.math("MAXIMUM", lp.outputs["Is Shadow Ray"], lp.outputs["Is Diffuse Ray"])); s.l(g.outputs[0], m.inputs[1]); s.l(t.outputs[0], m.inputs[2]); s.l(m.outputs[0], s.out.inputs[0]); return s.mat
def cloth(name, img=None, size=.3, col=(.5, .5, .5), sat=1., val=1., stripes=None, rough=.9):
    s = NT(name); u = s.uv("UVMap", 1.)
    c = s.img(img, s.uv("UVMap", size), True) if img else s.mix(s.ramp(s.noise(60, s.uv(), 4), .3, .7), tuple(x * .85 for x in col), col)
    if img: c = s.mix(1., s.hsv(c, .5, sat, val), col, "MULTIPLY")
    if stripes:
        v = s.xyz(u)[1]
        for a, b, k in stripes: c = s.mix(s.math("MULTIPLY", s.math("GREATER_THAN", v, a), s.math("LESS_THAN", v, b)), c, k)
    s.p(col=c, rough=rough, sheen=.25, sheenr=.5, spec=.2, nor=s.bump(s.noise(900, s.uv(), 2), .25, .0006)); return s.mat
