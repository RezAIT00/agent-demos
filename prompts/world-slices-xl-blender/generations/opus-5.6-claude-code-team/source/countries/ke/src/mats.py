"""terrain and cut-face materials for au and ke"""
from a5 import *
T = lambda n, k: f"shared/tex/{n}/{n}_{k}.jpg"

def tx(n, name, vec, size, box=None, h=True, val=1.0):
    """photo texture that never shows its tile: two copies, different scale and offset, mixed by noise. returns colour, height"""
    a = n.scale(vec, 1/size); b = n.v("ADD", n.scale(vec, .61/size), (.37, .71, .13)); f = n.ss(n.noise(vec, .23/size, 3, .6), .42, .58)
    c = n.mix(f, n.img(T(name, "diff"), a, box=box)[0], n.img(T(name, "diff"), b, box=box)[0])
    if not h: return c, None
    return c, n.mixf(f, n.img(T(name, "disp"), a, True, box=box)[0], n.img(T(name, "disp"), b, True, box=box)[0])

def macro(n, p):
    """slow brightness drift at three scales, about 1.0"""
    a, b, c = n.noise(p, .011, 4, .55), n.noise(p, .06, 5, .6), n.noise(p, .5, 4, .6)
    return n.add(n.mul(n.sub(a, .5), .55), n.add(n.mul(n.sub(b, .5), .5), n.add(n.mul(n.sub(c, .5), .3), 1.0)))

def au_terrain():
    n = mat("au_terrain"); p = n.obj(); x, y, z = n.sep(p); up = n.sep(n.nrm())[2]; mac = macro(n, p)
    s, sh = tx(n, "red_sand", p, 3.2); g, gh = tx(n, "red_laterite_soil_stones", p, 2.6); d, dh = tx(n, "red_dirt_mud_01", p, 3.4)
    # the red land: sand sheets, stony crust, clay pans, old burns, each with its own colour
    tone = n.noise(p, .016, 5, .6); tone2 = n.noise(p, .052, 5, .62); sand = n.hsv(n.mix(1, s, (1.38, .94, .70), "MULTIPLY"), .5, n.remap(tone, .3, .7, .74, 1.0), n.remap(tone2, .3, .7, .72, 1.10)); sand = n.mix(n.mul(n.ss(tone, .52, .66), .55), sand, n.hsv(n.mix(1, s, (1.7, 1.42, 1.18), "MULTIPLY"), .505, .72, 1.05)); grav = n.mix(1, g, (1.55, 1.26, 1.02), "MULTIPLY")
    k = n.ss(n.noise(p, .045, 6, .62), .44, .60); c = n.mix(k, sand, n.mix(.62, sand, grav)); h = n.add(n.mul(sh, .3), n.mul(gh, k))
    wd_ = n.noise(p, .021, 3); warp = n.scale(n.noise(p, .22, 4, .6, color=True), 4.2); rip = n.wave(n.v("ADD", p, warp), 1.15, 2.6, 3, dir="Y"); rip2 = n.wave(n.v("ADD", n.v("ADD", p, n.comb(n.mul(y, .55), 0, 0)), warp), 2.7, 3.4, 2, dir="Y"); rm = n.mul(n.sub(1, k), n.ss(n.noise(p, .07, 4, .6), .43, .62)); h = n.add(h, n.mul(n.add(n.mul(rip, .34), n.mul(rip2, .12)), rm))
    pan = n.mul(n.ss(n.noise(p, .031, 4, .55), .60, .645), n.sub(1, n.ss(n.noise(p, .3, 3), .60, .7))); ck = n.vor(n.v("ADD", p, n.scale(n.noise(p, 1.5, 3, color=True), .4)), 2.2, "DISTANCE_TO_EDGE"); pc = n.mix(n.ss(ck, .05, .015), n.mix(n.noise(p, .9, 4), (.40, .225, .125), (.52, .33, .20)), (.16, .07, .035)); c = n.mix(n.mul(pan, .8), c, pc); h = n.add(h, n.mul(pan, n.mul(n.ss(ck, .05, .0), -.5)))
    v = n.new("ShaderNodeTexVoronoi", feature="F1"); n.set(v.inputs["Vector"], n.v("ADD", p, n.scale(n.noise(p, 3, 2, color=True), .15))); n.set(v.inputs["Scale"], 4.2); cs = n.sep(v.outputs["Color"]); peb = n.mul(n.ss(v.outputs["Distance"], .30, .24), n.mul(n.ss(cs[0], .55, .6), n.ss(n.noise(p, .11, 4, .65), .52, .62))); c = n.mix(peb, c, n.mix(cs[1], (.13, .055, .032), (.36, .20, .13))); h = n.add(h, n.mul(peb, .8))
    lit = n.ss(n.noise(p, 2.2, 5, .7), .56, .66); c = n.mix(n.mul(lit, n.mul(k, .55)), c, (.115, .055, .028))                     # leaf litter, charcoal
    burn = n.mul(n.ss(n.noise(p, .0125, 4, .6), .605, .635), n.ss(n.noise(p, .8, 5, .7), .36, .52)); c = n.mix(n.mul(burn, .62), c, (.050, .034, .027)); gsc = n.mul(n.ss(n.noise(p, .4, 5, .7), .50, .66), n.ss(tone2, .42, .60)); c = n.mix(n.mul(gsc, .30), c, (.33, .27, .125))
    road = n.attr("road"); c = n.mix(n.mul(road, .85), c, n.mix(1, d, (1.35, .92, .72), "MULTIPLY")); h = n.mixf(road, h, n.mul(dh, .5))
    crk = n.attr("creek"); c = n.mix(n.mul(crk, .92), c, n.mix(n.noise(p, .35, 5, .6), (.44, .30, .185), (.60, .47, .32))); c = n.mix(n.mul(n.mul(crk, n.ss(n.noise(n.scale(p, (1, 1, 1)), .16, 4, .6), .60, .66)), .75), c, (.17, .095, .055))
    sl = n.attr("salt"); poly = n.vor(n.v("ADD", p, n.scale(n.noise(p, .5, 3, color=True), .9)), .95, "DISTANCE_TO_EDGE"); pk = n.ramp(n.add(n.mul(n.noise(p, .035, 5, .6), .7), n.mul(n.noise(p, .3, 5, .65), .3)), [(.34, (.55, .20, .22)), (.48, (.66, .32, .33)), (.58, (.74, .50, .48)), (.70, (.80, .72, .68))]); pk = n.mix(n.mul(n.ss(poly, .06, .012), n.mul(.62, n.ss(n.noise(p, .11, 4, .6), .38, .62))), pk, (.86, .82, .78)); rim_ = n.ss(sl, .75, .15); pk = n.mix(n.mul(n.ss(sl, .0, .25), rim_), pk, (.80, .76, .70)); c = n.mix(n.ss(sl, .04, .30), c, pk)
    op = n.attr("opal"); chalk = n.mix(n.noise(p, .7, 6, .7), (.56, .47, .39), (.78, .73, .66)); c = n.mix(n.mul(op, n.remap(n.noise(p, .20, 5, .65), .35, .55, .35, .95)), c, chalk); vi = n.attr("vine"); c = n.mix(n.mul(vi, .9), c, n.mix(n.noise(p, .4, 5, .7), (.20, .105, .055), (.17, .17, .055)))
    be = n.attr("beach"); wet = n.ss(z, .75, .2); bs = n.mix(n.ss(n.attr("north"), 0, .01), n.hsv(s, .515, .85, 2.0), n.mix(n.noise(p, .8, 5, .7), (.62, .49, .32), (.76, .64, .46))); c = n.mix(n.mul(be, .85), c, n.mix(n.ss(y, 900, 910), n.hsv(s, .515, .85, 2.0), n.mix(n.noise(p, .8, 5, .7), (.60, .47, .30), (.75, .63, .45)))); c = n.mix(n.mul(wet, be), c, n.hsv(c, .5, 1.05, .50))
    ci = n.attr("city"); ta = n.attr("tar"); pv = n.new("ShaderNodeTexBrick"); n.set(pv.inputs["Vector"], p); [setattr(pv.inputs[q], "default_value", w) for q, w in (("Scale", 1.), ("Mortar Size", .015), ("Brick Width", 1.2), ("Row Height", .6), ("Color1", (.27, .255, .235, 1)), ("Color2", (.34, .32, .295, 1)), ("Mortar", (.12, .11, .10, 1)))]; pav = n.mix(n.mul(n.ss(n.noise(p, .7, 6, .7), .5, .7), .45), pv.outputs[0], (.15, .14, .13)); c = n.mix(ci, c, pav)
    no = n.attr("north"); gr = n.mix(n.noise(p, .5, 6, .7), (.045, .066, .020), (.14, .15, .048)); gr = n.mix(n.mul(n.ss(n.noise(p, .035, 5, .6), .52, .66), .6), gr, (.26, .22, .10)); sst, sth = tx(n, "sandstone_cracks", p, 7, .3); steep = n.ss(up, .86, .66)
    c = n.mix(no, c, n.mix(steep, gr, n.hsv(sst, .5, .8, .62))); asp = n.mix(n.noise(p, .9, 6, .7), (.045, .045, .047), (.105, .10, .098)); c = n.mix(ta, c, asp); h = n.mixf(ta, h, n.mul(n.noise(p, 8, 3), .1))
    # Uluru: rust skin over grey arkose, dark water marks in the flutes, pale scars where slabs came off, honeycombed caves
    ro = n.attr("rock"); fl = n.attr("flute"); cv = n.attr("cave"); rc, rh = tx(n, "sandstone_cracks", p, 11, .35); b1, b2 = n.noise(p, .06, 6, .62), n.noise(p, .55, 6, .7); ul = n.mix(b1, (.33, .105, .045), (.50, .185, .085)); ul = n.mix(1, ul, n.hsv(rc, .5, .45, 1.75), "MULTIPLY"); ul = n.mix(n.mul(n.ss(b2, .57, .68), .55), ul, (.40, .27, .20)); ul = n.mix(n.mul(n.ss(n.vor(n.v("ADD", p, n.scale(n.noise(p, .4, 4, color=True), 3)), .16), .22, .17), n.ss(b1, .5, .56)), ul, (.52, .30, .19))
    beds = n.noise(n.comb(n.add(n.mul(x, .80), n.mul(y, .60)), n.mul(z, .02), 0), 1.4, 5, .65); ul = n.mix(n.mul(n.ss(beds, .56, .68), n.mul(n.ss(up, .55, .9), .55)), ul, (.24, .075, .038)); ul = n.mix(n.mul(n.ss(fl, .22, .75), n.remap(b2, .35, .6, .35, .95)), ul, (.052, .036, .034)); ul = n.mix(n.ss(cv, .2, .8), ul, n.mix(n.ss(n.vor(p, 1.1), .25, .5), (.055, .026, .018), (.22, .10, .06)))
    # close up: rills that run down the flanks, black algae where the rain comes down, skin that flakes off in plates, honeycomb holes low on the walls
    flank = n.ss(up, .86, .52); wp = n.v("ADD", p, n.scale(n.noise(p, .35, 4, .6, color=True), 1.7)); ril = n.noise(n.scale(wp, (1.35, 1.35, .10)), 1, 6, .66); ril2 = n.noise(n.scale(wp, (.42, .42, .035)), 1, 5, .62); alg = n.mul(n.mul(n.ss(ril2, .53, .63), n.ss(ril, .38, .56)), n.mul(flank, n.ss(b1, .36, .56))); ul = n.mix(n.mul(alg, .88), ul, (.030, .024, .026)); ul = n.mix(n.mul(n.mul(n.ss(ril, .58, .70), flank), .55), ul, n.hsv(ul, .505, .85, 1.55))
    fk = n.new("ShaderNodeTexVoronoi", feature="F1"); n.set(fk.inputs["Vector"], n.v("ADD", p, n.scale(n.noise(p, 1.1, 5, .7, color=True), 1.5))); n.set(fk.inputs["Scale"], .42); fc = n.sep(fk.outputs["Color"]); fkm = n.mul(n.ss(fc[0], .52, .56), n.ss(n.noise(p, .13, 4, .6), .44, .56)); ul = n.mix(n.mul(fkm, .40), ul, n.mix(fc[1], (.30, .115, .060), (.56, .27, .15))); taf = n.vor(n.v("ADD", n.scale(p, (1, 1, .8)), n.scale(n.noise(p, .8, 3, color=True), .8)), .95); tm_ = n.mul(n.mul(n.ss(taf, .36, .22), flank), n.mul(n.ss(n.noise(p, .085, 4, .6), .54, .62), n.ss(z, 34, 12))); ul = n.mix(n.mul(tm_, .9), ul, (.040, .020, .015))
    c = n.mix(ro, c, ul); h = n.mixf(ro, h, n.add(n.add(n.mul(rh, 1.8), n.add(n.mul(b2, 2.6), n.mul(beds, 1.4))), n.add(n.add(n.mul(n.mul(ril, flank), 5.5), n.mul(n.mul(ril2, flank), 6.)), n.sub(n.mul(fkm, 1.3), n.mul(tm_, 6.)))))
    ka = n.attr("kata"); kv = n.new("ShaderNodeTexVoronoi", feature="F1"); n.set(kv.inputs["Vector"], p); n.set(kv.inputs["Scale"], 1.5); kc = n.mix(b1, (.36, .125, .06), (.52, .22, .115)); kc = n.mix(n.mul(n.ss(kv.outputs["Distance"], .42, .30), .5), kc, n.mix(n.sep(kv.outputs["Color"])[0], (.22, .10, .065), (.50, .34, .24))); kst = n.noise(n.scale(p, (.35, .35, .03)), 1, 5, .62); kc = n.mix(n.mul(n.ss(kst, .56, .68), n.ss(up, .85, .3)), kc, (.075, .042, .034)); c = n.mix(ka, c, kc); h = n.mixf(ka, h, n.add(n.mul(n.ss(kv.outputs["Distance"], .45, .25), .8), n.mul(b2, 2)))
    sea = n.ss(z, .1, -.8); c = n.mix(sea, c, n.mix(n.noise(p, .35, 5, .7), (.16, .145, .095), (.045, .055, .035))); rf = n.attr("reef"); c = n.mix(n.mul(rf, .8), c, n.ramp(n.noise(p, .8, 6, .72), [(.32, (.055, .045, .035)), (.46, (.16, .10, .07)), (.56, (.24, .075, .085)), (.66, (.30, .24, .12)), (.76, (.12, .15, .07))]))
    c = n.hsv(c, .5, 1, n.mixf(n.m("MAXIMUM", ci, n.m("MAXIMUM", ta, sl)), mac, 1.0)); rough = n.mixf(n.m("MAXIMUM", n.mul(wet, be), n.mul(n.ss(sl, .5, .9), n.ss(n.noise(p, .06, 4), .5, .58))), .93, .30)
    return n.out(n.bsdf(c, rough, normal=n.bump(h, .045, .9), spec=.25))

def ke_terrain():
    n = mat("ke_terrain"); p = n.obj(); x, y, z = n.sep(p); up = n.sep(n.nrm())[2]; mac = macro(n, p)
    a, ah = tx(n, "brown_mud_dry", p, 2.8); b, bh = tx(n, "red_dirt_mud_01", p, 3.1); m, mh = tx(n, "brown_mud_03", p, 3.6)
    soil = n.mix(n.ss(n.noise(p, .03, 5, .6), .4, .62), n.mix(1, a, (1.25, 1.0, .82), "MULTIPLY"), n.mix(1, b, (.95, .82, .72), "MULTIPLY"))
    # thatch between the tufts: seen from far away this has to carry the colour of the whole plain
    g1, g2 = n.noise(p, .021, 6, .6), n.noise(p, .16, 6, .68); fib = n.noise(n.scale(p, (1, 1, .3)), 9, 6, .75)
    straw = n.ramp(n.add(n.mul(g1, .55), n.add(n.mul(g2, .3), n.mul(fib, .15))), [(.30, (.095, .085, .030)), (.42, (.20, .145, .048)), (.52, (.33, .225, .075)), (.62, (.40, .275, .10)), (.75, (.27, .165, .065))])
    straw = n.hsv(straw, .5, .92, n.remap(fib, .3, .7, .55, 1.25)); bare = n.attr("bare"); br = n.ss(n.add(bare, n.mul(n.sub(n.noise(p, 1.3, 6, .7), .5), 1.1)), .35, .65)
    c = n.mix(br, straw, soil); h = n.add(n.mul(n.mixf(br, fib, ah), .8), n.mul(bh, .2))
    gr = n.attr("green"); lush = n.ramp(n.add(n.mul(g2, .6), n.mul(fib, .4)), [(.32, (.036, .054, .014)), (.5, (.085, .112, .028)), (.66, (.165, .175, .050))]); c = n.mix(n.mul(gr, n.mul(n.sub(1, n.mul(br, .85)), .82)), c, lush)
    bu_ = n.attr("burn"); burn = n.mul(bu_, n.remap(n.noise(p, .42, 6, .7), .34, .62, .55, 1.0)); ash_ = n.mix(n.ss(n.noise(p, .13, 6, .68), .40, .62), (.034, .029, .025), (.105, .082, .058)); ash_ = n.mix(n.mul(n.ss(n.noise(p, .9, 5, .7), .55, .66), .7), ash_, (.075, .115, .030)); c = n.mix(n.mul(burn, .92), c, ash_)                       # last month's bush fire
    rk, rh = tx(n, "cliff_side", p, 9, .3); hill = n.mul(n.attr("hill"), .75); c = n.mix(hill, c, n.hsv(rk, .5, .7, .9)); h = n.mixf(hill, h, n.mul(rh, 3)); c = n.mix(n.attr("tea"), c, n.mix(1, b, (.80, .52, .40), "MULTIPLY"))
    # Mount Kenya: forest floor, golden moorland, scree, dark towers with joints, snow on ledges and in the couloirs
    mo = n.attr("mount"); zn = n.add(z, n.mul(n.sub(n.noise(p, .035, 6, .65), .5), 46)); jo = n.noise(n.scale(p, (.20, .20, .085)), 1, 7, .68); jo2 = n.noise(n.scale(p, (1.1, 1.1, .50)), 1, 5, .65); moor = n.mix(n.ss(n.noise(p, .22, 6, .7), .38, .62), (.155, .125, .042), (.072, .080, .026)); forest = n.mix(n.noise(p, .3, 5, .7), (.018, .026, .010), (.050, .058, .020))
    mk = n.mix(n.ss(zn, 52, 74), forest, moor); led = n.noise(n.v("ADD", n.scale(p, (.035, .035, .40)), n.scale(n.noise(p, .05, 4, color=True), 2.2)), 1, 5, .66); scr = n.mix(n.ss(n.add(n.add(n.mul(jo, .42), n.mul(jo2, .28)), n.mul(led, .30)), .34, .66), (.030, .028, .028), (.235, .205, .175)); scr = n.mix(n.mul(n.ss(n.noise(p, .045, 5, .6), .52, .64), .5), scr, (.17, .125, .085)); mk = n.mix(n.m("MAXIMUM", n.ss(zn, 92, 128), n.mul(n.ss(n.add(up, n.mul(n.sub(n.noise(p, .3, 5, .7), .5), .30)), .66, .50), n.ss(z, 14, 40))), mk, scr); mk = n.mix(n.mul(n.ss(n.noise(p, .5, 5, .7), .55, .66), n.ss(z, 80, 105)), mk, (.13, .115, .055))
    sn = n.add(n.mul(n.ss(up, .34, .78), .66), n.add(n.mul(n.ss(z, 112, 215), .62), n.add(n.add(n.mul(n.sub(jo, .5), 1.5), n.mul(n.sub(led, .5), 1.3)), n.mul(n.sub(n.noise(p, .07, 5, .6), .5), .9)))); sn = n.mul(n.ss(sn, .60, .74), n.ss(n.add(z, n.mul(n.sub(jo, .5), 50)), 112, 142)); mk = n.mix(sn, mk, (.80, .83, .88)); c = n.mix(n.ss(mo, .25, .75), c, mk); mh = n.mixf(sn, n.add(n.add(n.mul(jo, 5), n.mul(jo2, 3.4)), n.mul(led, 7)), n.mul(jo, .8)); h = n.mixf(n.mul(mo, n.ss(z, 60, 110)), h, mh)
    # the soda lake's shore: cracked salt crust in rings, pink mud
    lk = n.attr("lake"); ring = n.noise(n.comb(n.mul(lk, 26), 0, 0), 1, 3, .6); cru = n.mix(n.ss(ring, .42, .56), (.42, .35, .30), (.72, .68, .62)); cru = n.mix(n.ss(n.noise(p, .4, 5, .65), .5, .62), cru, (.42, .22, .19)); c = n.mix(n.mul(n.ss(lk, 1.42, 1.18), .9), c, cru)
    w = n.attr("wet"); c = n.mix(w, c, n.hsv(m, .492, 1.05, 1.15)); h = n.mixf(w, h, n.mul(mh, 1.6)); rough = n.mixf(n.mul(w, n.ss(z, 0, -1.5)), .95, .32)
    return n.out(n.bsdf(n.hsv(c, .5, 1, n.mixf(n.ss(mo, .3, .8), mac, 1.0)), rough, normal=n.bump(h, .05, .9), spec=.25))

def maps(cc, side):
    """the painted section of strata.py for one cut face"""
    q = np.load(P(f"countries/{cc}/assets/deep_{side}.npz")); pre = P(f"countries/{cc}/assets/deep_{cc}_{side}"); return dict(ext=[float(v) for v in q["ext"]], col=pre + "_col.png", h=pre + "_h.png")
def face(name, stops, topsoil, cfg):
    """cross-section. stops: (metres below datum, colour). cfg: veins, roots, glow..."""
    n = mat(name); uv = n.uv(); r, z, _ = n.sep(uv); dep = n.attr("depth"); c3 = n.v("ADD", uv, (0, 0, cfg.get("seed", 0)))
    # strata bend slowly, wobble at metre scale and are torn at hand scale
    big, mid, fin = n.noise(n.scale(c3, (.006, .012, 1)), 1, 3, .5), n.noise(n.scale(c3, (.05, .10, 1)), 1, 5, .6), n.noise(n.scale(c3, (.5, .9, 1)), 1, 5, .65)
    zz = n.add(n.add(z, n.mul(n.sub(big, .5), cfg.get("fold", 34))), n.add(n.mul(n.sub(mid, .5), 7), n.mul(n.sub(fin, .5), 1.9)))
    for fr_, dip, th_ in cfg.get("faults", ()): zz = n.add(zz, n.mul(n.ss(n.add(n.sub(r, fr_), n.add(n.mul(z, dip), n.mul(n.sub(mid, .5), 5))), -.25, .25), th_))          # faults: the beds jump where the ground once broke
    lo = stops[-1][0]
    base = n.ramp(n.m("DIVIDE", n.m("MULTIPLY", zz, -1), lo), [(min(1, max(0, s/lo)), col) for s, col in stops])
    # thin beds inside each unit
    lam = n.noise(n.comb(n.mul(r, .015), n.mul(zz, 1.7), cfg.get("seed", 0)), 1, 6, .7); lam2 = n.noise(n.comb(n.mul(r, .06), n.mul(zz, 7), 3), 1, 4, .6); base = n.hsv(base, n.remap(lam, .3, .7, .488, .512), n.remap(lam, .3, .7, .8, 1.15), n.remap(n.add(n.mul(lam, .7), n.mul(lam2, .3)), .3, .7, .62, 1.38))
    e, eh = tx(n, "excavated_soil_wall", uv, 7.0); l, lh = tx(n, "red_laterite_soil_stones", uv, 2.3); q, qh = tx(n, cfg.get("rock", "rock_face_03"), uv, 11.0); rk = n.ss(n.add(zz, n.mul(n.sub(mid, .5), 9)), cfg.get("rockz", -40), cfg.get("rockz", -40) - 7)
    xb = n.wave(n.v("ADD", n.comb(n.mul(r, .22), n.mul(zz, .9), 0), n.scale(n.noise(uv, .06, 2, color=True), 2.0)), .9, 2.5, 3, dir="Y"); det = n.mixf(rk, n.add(n.mul(n.bw(e), 3.6), n.mul(n.sub(n.bw(l), .055), 5)), n.mul(n.add(n.mul(n.bw(q), cfg.get("rockv", 6.5)*.62), .32), n.remap(xb, 0, 1, .78, 1.15))); c = n.mix(1, base, n.comb(det, det, det), "MULTIPLY"); c = n.mix(.22, c, n.mix(rk, l, q)); wide = n.bw(tx(n, "brown_mud_03", uv, 23, h=False)[0]); pat = n.noise(n.scale(c3, (.028, .05, 1)), 1, 5, .62); c = n.hsv(c, .5, n.remap(pat, .3, .7, .82, 1.12), n.mul(n.remap(wide, .03, .16, .72, 1.25), n.remap(pat, .32, .68, .66, 1.28))); h = n.mixf(rk, n.add(n.mul(eh, .5), n.mul(lh, .55)), n.mul(qh, 2.4))
    # stones lie in channel lenses and thin gravel lines, from pebbles to boulders, with clean soil between
    lens = n.noise(n.comb(n.mul(r, .035), n.mul(zz, .33), cfg.get("seed", 0) + 5), 1, 3, .5); lens = n.ss(lens, .575, .625); line = n.noise(n.comb(n.mul(r, .02), n.mul(zz, .9), cfg.get("seed", 0) + 17), 1, 2, .5); line = n.ss(line, .64, .665); fine_ = n.ss(n.noise(uv, .07, 3), .42, .58)
    for sc, th, lo_, mk_ in ((.42, .36, .42, n.mul(lens, n.sub(1, fine_))), (1.05, .33, .30, lens), (2.7, .30, .22, n.m("MAXIMUM", lens, line)), (6.0, .30, .20, n.m("MAXIMUM", n.mul(lens, fine_), line))):
        v = n.new("ShaderNodeTexVoronoi", feature="F1"); n.set(v.inputs["Vector"], n.v("ADD", n.scale(uv, (.8, 1.25, 1)), n.scale(n.noise(uv, 1.7*sc, 2, color=True), .35/sc))); n.set(v.inputs["Scale"], sc); cs = n.sep(v.outputs["Color"]); size = n.remap(cs[1], 0, 1, .55, 1.0); d_ = n.m("DIVIDE", v.outputs["Distance"], size); st = n.mul(n.mul(n.ss(d_, th, th*.80), n.ss(cs[0], lo_, lo_+.05)), n.mul(mk_, n.sub(1, n.mul(rk, .75))))
        sc_ = n.mix(cs[2], cfg.get("stone", (.20, .10, .06)), (.34, .28, .22)); dd = n.add(det, .22); sh = n.remap(d_, th*.2, th, 1.12, .55); c = n.mix(n.mul(st, .92), c, n.mix(1, sc_, n.comb(n.mul(dd, sh), n.mul(dd, sh), n.mul(dd, sh)), "MULTIPLY")); h = n.add(h, n.mul(n.mul(st, n.sub(1, n.m("DIVIDE", d_, th*1.3))), 1.5/sc))
    # rock: broken joints along the beds, only in places. soil: thin upright shrinkage cracks
    warp = n.scale(n.noise(uv, .5, 5, color=True), 2.4); cr = n.vor(n.v("ADD", n.scale(uv, (.55, 1.25, 1)), warp), .30, "DISTANCE_TO_EDGE", detail=1.0); ck = n.mul(n.mul(n.ss(cr, .018, 0), rk), n.ss(n.noise(uv, .09, 4, .6), .52, .66))
    up = n.m("ABSOLUTE", n.sub(n.noise(n.scale(uv, (.9, .16, 1)), 1.0, 6, .62, .8), .5)); uc = n.mul(n.mul(n.ss(up, .008, 0), n.sub(1, rk)), n.ss(n.noise(uv, .13, 3), .56, .70))
    c = n.mix(n.mul(ck, .8), c, (.022, .014, .010)); c = n.mix(n.mul(uc, .42), c, n.hsv(c, .5, 1.05, .30)); h = n.sub(h, n.add(n.mul(ck, 1.5), n.mul(uc, .45)))
    led = n.noise(n.comb(n.mul(r, .03), n.mul(zz, .9), 11), 1, 5, .6); h = n.add(h, n.mul(led, 3.2)); c = n.hsv(c, .5, 1, n.remap(led, .35, .65, .78, 1.14))
    # the deep part, seen from the other lands: lava flows with columns, baked red soils between them, dykes, pale veins, swirled basement rock
    D_ = cfg.get("maps")
    if D_:
        a0, a1, z0, z1 = D_["ext"]; mv = n.comb(n.m("DIVIDE", n.sub(r, a0), a1-a0), n.m("DIVIDE", n.sub(z, z1), z0-z1), 0); tc = n.img(D_["col"], mv)[0]; hc = n.sep(n.img(D_["h"], mv, True)[0]); m_ = n.mul(hc[1], n.ss(z, .8, -.6))
        gr_ = n.add(n.mul(n.noise(uv, .55, 6, .68), .6), n.mul(n.noise(uv, 3.1, 4, .7), .4)); g2_ = n.remap(gr_, .30, .70, .66, 1.34); pt = n.noise(uv, .16, 5, .62); tone = n.hsv(tc, n.remap(pt, .3, .7, .493, .507), n.remap(pt, .3, .7, .88, 1.12), n.mul(g2_, n.remap(pt, .3, .7, .86, 1.14)))
        c = n.mix(m_, c, tone); h = n.mixf(m_, h, n.add(n.mul(hc[0], 62.), n.mul(gr_, 4.2)))                       # map height 0..1 = 10 m, the bump's unit is .11 m, a good part of it is real geometry (deep.py)
    # topsoil: dark humus with hair roots
    hum = n.ss(n.add(dep, n.mul(n.sub(mid, .5), 1.1)), topsoil[0]*1.5, topsoil[0]*.55); rt = n.noise(n.v("ADD", n.scale(uv, (5.5, .75, 1)), n.scale(n.noise(uv, 2, 3, color=True), 1.3)), 1.6, 5, .75, ty="RIDGED_MULTIFRACTAL" if False else None); rm = n.mul(n.ss(rt, .60, .66), n.ss(dep, topsoil[0]*4.5, 0))
    c = n.mix(hum, c, n.mix(1, topsoil[1], n.comb(det, det, det), "MULTIPLY")); c = n.mix(n.mul(rm, .7), c, (.21, .155, .095)); h = n.add(h, n.mul(rm, .5))
    # seepage and rain-wash streaks
    sk = n.noise(n.comb(n.mul(r, .55), n.mul(z, .035), 7), 1, 5, .62); sk = n.mul(n.ss(sk, .56, .70), n.ss(n.noise(uv, .05, 3), .42, .6)); c = n.mix(n.mul(sk, .55), c, n.hsv(c, .5, 1.1, .42)); rough = n.mixf(sk, .93, .42)
    dk = n.mul(n.ss(z, -210, -440), .55 if D_ else .85); c = n.mix(dk, c, (.030, .022, .020)); gl = n.mul(n.mul(n.ss(z, -190, -400), n.ss(r, 520, 90)), n.mul(n.m("MAXIMUM", n.ss(n.m("ABSOLUTE", n.sub(n.noise(uv, .026, 6, .64), .5)), .0085, .0015), n.mul(n.ss(n.m("ABSOLUTE", n.sub(n.noise(n.v("ADD", uv, (31, 7, 3)), .061, 5, .62), .5)), .010, .002), .6)), n.ss(n.noise(uv, .013, 4, .6), .50, .60)))
    return n.out(n.bsdf(c, rough, normal=n.bump(h, cfg.get("bump", .11), 1.0), spec=.3, emit=(1, .23, .04), estr=n.mul(gl, 5)))

def au_face(side="in"): return face("au_face_"+side, [(0, (.42, .145, .055)), (7, (.36, .11, .045)), (13, (.30, .085, .04)), (16, (.10, .040, .026)), (18.5, (.36, .14, .07)), (22, (.36, .20, .11)), (24.5, (.52, .40, .28)), (27, (.27, .13, .065)), (30, (.40, .25, .135)), (33, (.085, .055, .045)), (35, (.10, .065, .05)), (37, (.38, .22, .115)), (44, (.30, .165, .085)), (47, (.45, .33, .21)), (51, (.24, .135, .075)), (57, (.07, .055, .05)), (60, (.26, .17, .10)), (70, (.17, .115, .075)), (90, (.11, .09, .08)), (150, (.075, .068, .07))],
                           (.35, (.17, .06, .03)), dict(seed=4, rockz=-24, rockv=5.6, stone=(.10, .045, .03), fold=26, maps=maps("au", side)))
def ke_face(side="in"): return face("ke_face_"+side, [(0, (.33, .105, .045)), (6, (.36, .10, .040)), (13, (.29, .075, .034)), (17, (.40, .16, .075)), (20, (.46, .39, .31)), (22.5, (.36, .30, .24)), (24.5, (.27, .13, .08)), (29, (.42, .35, .27)), (31, (.21, .12, .09)), (38, (.115, .10, .097)), (60, (.085, .078, .078)), (90, (.12, .085, .07)), (150, (.055, .05, .05))],
                           (.55, (.075, .045, .026)), dict(seed=9, rockz=-33, stone=(.16, .06, .035), fold=22, maps=maps("ke", side)))

def water(name, tint=(.010, .075, .085), absorb=(.42, .085, .065), dens=.32, murk=None, wave=1.0, foam=None, surf=(.42, .46, .48)):
    """closed body of water: clean surface, analytic absorption + glow (no noise), lets sun through to what is under it"""
    n = mat(name); p = n.obj(); lp = n.new("ShaderNodeLightPath")
    h = n.add(n.mul(n.noise(p, .11, 4, .55), 1.6), n.add(n.mul(n.noise(n.scale(p, (1, .72, 1)), .55, 5, .62), .55), n.mul(n.noise(p, 2.8, 5, .65), .11)))
    flat = n.ss(n.m("ABSOLUTE", n.sep(n.nrm(True))[2]), .4, .6)                        # no ripples on the aquarium wall
    nm = n.bump(n.mul(h, n.sub(1, flat)), .55*wave, 1.0)
    g = n.new("ShaderNodeBsdfPrincipled"); 
    top = n.mix(flat, (1, 1, 1), surf)
    for k, v in (("Base Color", top), ("Roughness", .035), ("IOR", 1.333), ("Transmission Weight", 1.0), ("Normal", nm)): n.set(g.inputs[k], v)
    tr = n.shader("BsdfTransparent", Color=(.86, .93, .93, 1)); s = n.mixs(n.m("MAXIMUM", lp.outputs["Is Shadow Ray"], lp.outputs["Is Diffuse Ray"]), g.outputs[0], tr)
    if foam: s = foam(n, p, s)
    a = n.new("ShaderNodeVolumeAbsorption"); n.set(a.inputs["Color"], tuple(1 - q for q in absorb)); n.set(a.inputs["Density"], dens)
    e = n.new("ShaderNodeEmission"); n.set(e.inputs["Color"], tint); n.set(e.inputs["Strength"], dens*1.0)
    return n.out(s, n.adds(a.outputs[0], e.outputs[0]))
