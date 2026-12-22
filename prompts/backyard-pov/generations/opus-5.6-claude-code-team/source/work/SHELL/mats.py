"""All SHELL materials."""
import bpy, math
from kit import NT
from glass import make_glass

def wall(name, macro, colr, peel=.00078, rough=.62, tex_rot=0.):
    s = NT(name); uv = s.uv(); met = s.n("ShaderNodeUVMap", uv_map="metres").outputs[0]
    r, g, b = s.sep(s.img(macro, uv, ext="EXTEND")); a1 = s.sep(s.img("peel.png", s.map(met, (1 / 1.2, 1 / 1.2, 1), rot=tex_rot))); a2 = s.sep(s.img("peel.png", s.map(met, (1 / .97, 1 / .97, 1), (.37, .61, 0), rot=1.9 + tex_rot)))
    k = s.ss(s.noise(met, .9, 2, .5, "2D"), .38, .62); h = s.n("ShaderNodeMix", data_type="FLOAT"); s.put(h.inputs[0], k); s.put(h.inputs[2], a1[0]); s.put(h.inputs[3], a2[0])
    amp = s.ss(s.noise(met, 1.7, 2, .5, "2D"), .2, .8, .55, 1.15); amp = s.mul(amp, s.ss(g, .30, .85, 1.12, .35)); hh = s.add(s.mul(h.outputs[0], amp), s.mul(a1[1], .30))
    n1 = s.bump(b, .0016); n2 = s.bump(hh, peel, n1)
    c = s.mix(s.math("MINIMUM", s.mul(r, .62), .8), colr, tuple(x * y for x, y in zip(colr, (.48, .42, .345)))); c = s.mix(s.mul(k, .05), c, (.95, .9, .8), "MULTIPLY")
    ro = s.math("SUBTRACT", rough, s.mul(g, .20)); return s.set(Base_Color=c, Roughness=ro, Normal=n2, Specular_IOR_Level=.42)

def trim(name, colr=(.775, .760, .700), rough=.33, brush=.00016, dirt=1., dust=.75, tint2=(.735, .695, .585)):
    s = NT(name); uv = s.uv(); m = s.map(uv, (1., 8., 1)); st, chip, dent = s.sep(s.img("trim.png", m)); a = s.attr("col"); gr, rnd, _ = s.sep(a.outputs["Color"]); p = s.pos()
    nz = s.noise(p, 9, 4, .6); c = s.mix(s.ss(nz, .35, .75, 0, .45), colr, tint2)
    gd = s.mul(s.math("MINIMUM", s.mul(gr, dirt), 1.), s.ss(s.noise(p, 210, 5, .72), .36, .64, .10, 1.)); c = s.mix(s.mul(gd, .40), c, (.24, .205, .155)); c = s.mix(s.mul(chip, .38 * dirt), c, (.25, .20, .15))
    lowz = s.n("ShaderNodeSeparateXYZ"); s.k(p, lowz.inputs[0]); kick = s.mul(s.ss(lowz.outputs[2], .55, .02), s.ss(s.noise(p, 23, 4, .7), .48, .75)); c = s.mix(s.mul(kick, .33 * dirt), c, (.16, .135, .11))
    ro = s.add(s.add(rough, s.mul(s.math("SUBTRACT", nz, .5), .22)), s.mul(gd, .3)); c, ro, f = s.dust(c, ro, dust)
    n = s.bump(dent, .0011); n = s.bump(st, brush, n); return s.set(Base_Color=c, Roughness=ro, Normal=n, Specular_IOR_Level=.5)

def floor():
    s = NT("floor"); uv = s.uv(); p = s.pos(); t = s.attr("tint"); tr, tg, tb = s.sep(t.outputs["Color"]); al = t.outputs["Alpha"]
    base = s.img("boards_col.png", uv, True); hg = s.img("boards_hgt.png", uv); hg = s.sep(hg)[0]
    wear, dirt, haze = s.sep(s.img("floor_macro.png", s.map(p, (1 / 8., 1 / 8.2, 1), (3.6 / 8., 8.3 / 8.2, 0)), ext="EXTEND"))
    q1 = s.sep(s.img("scratch.png", s.map(p, (1 / 1.6, 1 / 1.6, 1)))); q2 = s.sep(s.img("scratch.png", s.map(p, (1 / 1.13, 1 / 1.13, 1), (.31, .73, 0), 1.1)))
    sc = s.math("MAXIMUM", q1[0], s.mul(q2[0], .8)); sw = s.mul(sc, s.add(.28, s.mul(wear, .85))); dent = s.math("MAXIMUM", q1[1], q2[1])
    c = s.mix(1., base, t.outputs["Color"], "MULTIPLY")
    xyz = s.n("ShaderNodeSeparateXYZ"); s.k(p, xyz.inputs[0]); wob = s.mul(s.math("SUBTRACT", s.noise(p, 1.3, 2), .5), .5); bx = s.add(xyz.outputs[0], wob); by = s.add(xyz.outputs[1], wob)      # decades of window sun: paler, less orange, soft edge
    ble = s.mul(s.mul(s.ss(bx, -2.9, -2.2), s.ss(bx, .35, -.45)), s.mul(s.ss(by, -2.55, -1.9), s.ss(by, -.30, -.75)))
    hsv = s.n("ShaderNodeHueSaturation"); s.put(hsv.inputs["Saturation"], s.math("SUBTRACT", 1., s.add(s.mul(wear, .16), s.mul(ble, .16)))); s.put(hsv.inputs["Value"], s.add(1., s.add(s.mul(s.math("SUBTRACT", s.noise(p, .7, 3, .55), .5), .30), s.mul(ble, .13)))); s.k(c, hsv.inputs["Color"]); c = hsv.outputs[0]
    c = s.mix(s.mul(s.mul(wear, s.ss(hg, .52, .30)), .45), c, (.055, .038, .024))                     # dirt worked into open grain where the finish is thin
    e = s.attr("edge"); er = s.sep(e.outputs["Color"])[0]; c = s.mix(s.mul(er, .60), c, (.035, .022, .013))
    c = s.mix(s.mul(sw, .34), c, (.60, .50, .38)); c = s.mix(s.mul(dent, .35), c, (.07, .045, .03))
    dd = s.math("MINIMUM", s.mul(dirt, .62), .8); c = s.mix(dd, c, (.23, .195, .155)); c = s.mix(s.mul(haze, .055), c, (.55, .50, .43))
    k1 = s.sep(s.img("grit.png", s.map(p, (.5, .5, 1), (.13, .27, 0), .35))); k2 = s.sep(s.img("grit.png", s.map(p, (1 / 1.43, 1 / 1.43, 1), (.61, .09, 0), 2.2)))      # two turned copies, so no repeat
    amt = s.math("MINIMUM", s.add(s.add(.34, s.mul(s.ss(s.noise(p, 1.9, 3), .35, .72), .45)), s.mul(dirt, .9)), 1.15); less = s.math("SUBTRACT", 1., s.mul(wear, .45)); amt = s.mul(amt, less)
    speck = s.math("MINIMUM", s.mul(s.math("MAXIMUM", k1[0], s.mul(k2[0], .9)), s.mul(amt, .95)), .9); fib = s.mul(s.math("MAXIMUM", k1[1], k2[1]), s.mul(amt, .55)); film = s.mul(s.mul(s.ss(k1[2], .30, .85), s.ss(k2[2], .15, .75)), s.mul(amt, .14))
    c = s.mix(film, c, (.50, .465, .415)); c = s.mix(speck, c, (.56, .52, .46)); c = s.mix(fib, c, s.mix(k2[2], (.62, .59, .55), (.10, .08, .065)))
    c = s.mix(s.mul(wear, .10), c, (.40, .335, .26))                                                  # traffic lane: finish scuffed grey
    ro = s.add(s.add(.205, s.mul(s.math("SUBTRACT", al, .5), .11)), s.add(s.mul(wear, .19), s.mul(haze, .15))); ro = s.add(ro, s.add(s.mul(sw, .24), s.mul(dirt, .38))); ro = s.add(ro, s.mul(s.math("SUBTRACT", .5, hg), .10)); ro = s.add(ro, s.add(s.mul(film, .75), s.mul(speck, .5)))
    rip = s.noise(s.map(p, (46., 15., 1)), 1., 2., .5, "2D")                                           # finish flowed over the wood: soft ripple, longer along the board
    n = s.bump(rip, .000075); n = s.bump(s.math("SUBTRACT", s.mul(hg, .55), s.add(s.mul(sw, .30), s.mul(dent, 1.2))), .00010, n)
    tan = s.n("ShaderNodeTangent", direction_type="UV_MAP", uv_map="UVMap").outputs[0]
    return s.set(Base_Color=c, Roughness=ro, Normal=n, Specular_IOR_Level=.5, Anisotropic=.22, Tangent=tan)

def simple(name, c, rough=.5, metal=0., spec=.5, bump=None, dust=0., var=.12, dirt=0.):
    s = NT(name); p = s.pos(); n = s.noise(p, 14, 3, .6); c2 = s.mix(s.ss(n, .3, .75, 0, 1), c, tuple(x * (1 - var) for x in c)); ro = s.add(rough, s.mul(s.math("SUBTRACT", n, .5), .18))
    if dirt: gr = s.sep(s.attr("col").outputs["Color"])[0]; c2 = s.mix(s.mul(s.mul(gr, dirt), s.ss(s.noise(p, 420, 5, .72), .36, .64, .12, 1)), c2, (.17, .14, .105))
    if dust: c2, ro, _ = s.dust(c2, ro, dust)
    if bump: s.k(s.bump(s.noise(p, bump[0], 2), bump[1]), s.b.inputs["Normal"])
    return s.set(Base_Color=c2, Roughness=ro, Metallic=metal, Specular_IOR_Level=spec)

def screen():
    m = bpy.data.materials.new("SHELL_screen"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; K = t.links.new
    o = N("ShaderNodeOutputMaterial"); lw = N("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .5; c = N("ShaderNodeMath"); c.operation = "SUBTRACT"; c.inputs[0].default_value = 1; K(lw.outputs["Facing"], c.inputs[1])
    mx = N("ShaderNodeMath"); mx.operation = "MAXIMUM"; K(c.outputs[0], mx.inputs[0]); mx.inputs[1].default_value = .12; d = N("ShaderNodeMath"); d.operation = "DIVIDE"; d.inputs[0].default_value = 1; K(mx.outputs[0], d.inputs[1])
    pw = N("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[0].default_value = .73; K(d.outputs[0], pw.inputs[1]); tr = N("ShaderNodeBsdfTransparent"); df = N("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (.045, .045, .047, 1)
    x = N("ShaderNodeMixShader"); K(pw.outputs[0], x.inputs[0]); K(df.outputs[0], x.inputs[1]); K(tr.outputs[0], x.inputs[2]); K(x.outputs[0], o.inputs[0]); return m

def glow():
    m = bpy.data.materials.new("SHELL_glow"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new("ShaderNodeOutputMaterial"); e = t.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (.86, .93, 1., 1); e.inputs[1].default_value = .25; t.links.new(e.outputs[0], o.inputs[0]); return m

WALLC = (.730, .715, .668)
def make():
    for k in ("back", "far", "left", "right"): wall("wall_" + k, f"wall_{k}.png", WALLC, tex_rot={"back": 0, "far": .8, "left": 2.1, "right": 3.7}[k])
    wall("wall_hall", "wall_left.png", tuple(x * .96 for x in WALLC), tex_rot=1.3); wall("ceil", "wall_ceil.png", (.79, .785, .76), peel=.00095, rough=.85, tex_rot=.5)
    trim("trim"); trim("doorpaint", (.765, .75, .70), .36, .00012, .9, .4); trim("stool", (.785, .77, .715), .30, .00016, 1.2, .8)
    simple("vinyl", (.755, .755, .73), .38, dust=.55, dirt=.6, var=.03, bump=(900, .00002)); simple("caulk", (.70, .665, .57), .45, var=.3)
    floor(); simple("gap", (.018, .012, .008), .9); simple("subfloor", (.25, .19, .13), .8); simple("void", (.012, .011, .010), .9, spec=.1)
    simple("ivory", (.715, .675, .565), .34, dust=.7, dirt=.6, var=.03, bump=(1400, .000015)); simple("whiteplastic", (.725, .715, .675), .38, dust=.6, dirt=.5, var=.03, bump=(1300, .00002)); simple("lcd", (.20, .235, .185), .15); simple("ink", (.06, .06, .06), .5)
    simple("steel", (.55, .54, .52), .34, 1.); simple("brass", (.60, .43, .19), .26, 1., dust=.5, var=.4); simple("ventpaint", (.70, .685, .63), .42, dust=.4, dirt=1.); simple("frost", (.80, .775, .70), .24, var=.10, dust=.2); simple("carpet", (.40, .345, .27), .95, spec=.1, bump=(260, .004))
    simple("crumb", (.30, .215, .13), .8, var=.7); simple("lint", (.36, .33, .30), .95, spec=.1, var=.5); make_glass("SHELL_glass"); screen(); glow()
