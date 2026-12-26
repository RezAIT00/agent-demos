"""Materials of world 6. City light is computed from the plan (distance to the canals), so it is clean and free."""
import bpy, numpy as np, sys, os
from ey_util import *
import ey_time as TM, ey_iris as IR
FR = TM.FR
PI = np.pi


def relit(t, q): e = lambda n, a: t.ss(.07, -.07, q - t.keyed(n, FR, a)); return e("run2", TM.run2) * (1. - e("run3", TM.run3))


def city_plan(eye):
    """node group: where am I in the round city -> canal, lamps, glow and zone colour"""
    g = bpy.data.node_groups.new(P + "plan", "ShaderNodeTree"); t = T(g)
    for n, k in (("Zone", "NodeSocketColor"), ("Canal", "NodeSocketFloat"), ("Glow", "NodeSocketFloat"), ("Lamp", "NodeSocketFloat"), ("q", "NodeSocketFloat"), ("City", "NodeSocketFloat"), ("Pos", "NodeSocketVector"), ("Ring", "NodeSocketFloat"), ("Radius", "NodeSocketFloat")): g.interface.new_socket(n, in_out="OUTPUT", socket_type=k)
    tc = t.nt.nodes.new("ShaderNodeTexCoord"); tc.object = eye; pos = E(t, tc.outputs["Object"]); x, y, z = t.xyz(pos)
    r = t.sqrt(x * x + y * y); th = t.atan2(y, x); pup = t.keyed("pupil", FR, TM.pupil); q = (r - pup) / (IR.R + .6 - pup); city = t.max(t.keyed("city", FR, TM.city), relit(t, q)); fr = t.keyed("clock", [1400, 1801], [1400., 1801.])
    zone = t.ramp(q, [(0, (1.0, .50, .10)), (.22, (1.0, .47, .08)), (.33, (.80, .62, .13)), (.50, (.30, .72, .20)), (.66, (.07, .60, .30)), (.86, (.03, .42, .30)), (1, (.004, .03, .03))])
    a = th * (6 / PI); dc = t.abs(t.frac(a + .5) - .5) * (PI / 6) * r; da = t.abs(t.frac(a) - .5) * (PI / 6) * r; ds = t.abs(t.frac(th * (36 / PI) + .5) - .5) * (PI / 36) * r
    wig = t.noise(pos, .35, 2.) - .5; wc = .50 + wig * .10
    canal = t.ss(wc + .07, wc - .07, dc) * t.ss(-.015, .0, q) * t.ss(.985, .95, q)
    ring1 = t.ss(.62, .40, t.abs(q - IR.QC) * 40.6); ring2 = t.ss(.40, .26, t.abs(q - IR.QR2) * 40.6); quay = t.ss(.62, .40, t.abs(q * 40.6 - .15)); lampq = t.ss(.10, .05, t.sqrt((t.abs(q * 40.6 - .42)) ** 2.0 + ((t.frac(th * 90 / PI) - .5) * (PI / 90) * r) ** 2.0))
    flow = t.sin((q * 40.6) * 1.1 + fr * .55 + t.floor(a + .5) * 1.7); flow = t.ss(.2, 1., flow) * .9 + .65
    lamp_a = t.ss(.11, .06, t.sqrt((t.abs(da - .28)) ** 2.0 + ((t.frac(q * 40.6 / .9) - .5) * .9) ** 2.0)); lamp_s = t.ss(.055, .02, t.sqrt(ds ** 2.0 + ((t.frac(q * 40.6 / .62) - .5) * .62) ** 2.0))
    lampr = t.ss(.09, .045, t.sqrt((t.abs(t.abs(q - IR.QC) * 40.6 - .42)) ** 2.0 + ((t.frac(th * 90 / PI) - .5) * (PI / 90) * r) ** 2.0))
    lamp = t.sat(lamp_a + lamp_s * .8 + lampr + lampq); gl = t.exp((dc - .45) * -1.05) * flow * 1.0 + t.exp(t.abs(q - IR.QC) * 40.6 * -1.0) * .8 + t.exp(t.abs(q - IR.QR2) * 40.6 * -1.3) * .45 + t.exp(t.max(q, 0.) * 40.6 * -.62) * 1.0 + t.exp(da * -1.6) * .28 + .05
    o = t.nt.nodes.new("NodeGroupOutput")
    for n, v in (("Zone", zone), ("Canal", canal * flow * (t.ss(.42, .74, t.noise(t.vec(q * 40.6 * .75 - fr * .035, dc * 6.5, t.floor(a + .5) * 3.1 + fr * .012), 1.7, 4., .62, .6)) * 1.55 + .16)), ("Glow", gl), ("Lamp", lamp), ("q", q), ("City", city), ("Pos", pos), ("Ring", ring1 * .55 + ring2 * .7 + quay * .62), ("Radius", r)): t.set(o.inputs[n], v)
    return g


def plan(t, g):
    n = t.nt.nodes.new("ShaderNodeGroup"); n.node_tree = g; return {o.name: E(t, o) for o in n.outputs}


def m_strand(g):
    """wet collagen ropes: fine strings twisted along the rope, light from inside on their tops, a film of water over them"""
    m = material("strand"); t = T(m); p = plan(t, g); c = t.attr("c", "Color"); a, b, w = t.xyz(t.attr("uvw", "Vector")); cc, wv = wave_colour(t, p, c); pos = p["Pos"]
    tw = b + a * .11; ang = tw * 6.2832; string = t.noise(t.vec(t.cos(ang) * 2.6, t.sin(ang) * 2.6, a * .22 + w), 2.2, 4., .65); hair = t.noise(t.vec(t.cos(ang) * 9., t.sin(ang) * 9., a * .5 + w), 2., 2.); node_ = t.noise(t.vec(a * .9, w, 0.), 1., 2.)
    inner = t.keyed("inner", FR, np.interp(FR, [1420, 1524, 1548, 1801], [0, .1, 1, 1])); sh = lid_shade(t, p); geo = t.node("ShaderNodeNewGeometry", out=None); nz = t.max(t.xyz(E(t, geo.outputs["Normal"]))[2], 0.); st = t.ss(.30, .72, string)
    base = t.scale(cc, .16 + st * .75 + hair * .2); emit = t.scale(t.vmul(cc, cc), inner * (st * 1.15 + .02) * sh * (nz * nz * 1.0 + .02) * (.55 + node_ * .9)); emit = t.vadd(emit, t.scale(t.vmul(cc, t.mix(.35, cc, (1., .85, .5))), wv * (.4 + nz) * 1.7))
    n = t.bump(string * .16 + hair * .05, .9, 1.); t.out(t.principled(Base_Color=base, Roughness=.45, Specular_IOR_Level=.5, Subsurface_Weight=.25, Subsurface_Radius=(.5, .35, .2), Subsurface_Scale=.6, Coat_Weight=1., Coat_Roughness=.09, Coat_IOR=1.4, Coat_Normal=t.bump(string * .07, .8, 1.), Emission_Color=emit, Emission_Strength=1., Normal=n)); return m


def wave_colour(t, p, c):
    """shock waves through the iris: 1 = pupil snap, 2 = after the blink, 3 = the tear lets go (colours run with it)"""
    wf = t.keyed("wave", FR, np.interp(FR, [1420, 1546, 1562, 1604, 1605, 1619, 1674, 1675, 1696, 1801], [-1, -.1, 1.15, 1.2, -.1, 1.2, 1.2, -.12, 1.25, 1.25])); wa = t.keyed("wave_amp", FR, np.interp(FR, [1420, 1546, 1547, 1563, 1604, 1605, 1620, 1675, 1676, 1692, 1698, 1801], [0, 0, 1, .4, 0, .45, 0, 0, 1., .6, 0, 0])); wq = (p["q"] - wf) / .05
    wave = t.mixf(t.m("GREATER_THAN", wq, 0.), t.exp(wq * .45), t.exp(wq * wq * -1.)) * wa
    # colour runs: violet behind the first front, gold behind the second, green again behind the third
    f1 = t.keyed("run1", FR, TM.run1); f2 = t.keyed("run2", FR, TM.run2); f3 = t.keyed("run3", FR, TM.run3); q = p["q"] + (t.noise(p["Pos"], .12, 2.) - .5) * .10
    r_, g_, b_ = t.xyz(c); lum = r_ * .45 + g_ * .50 + b_ * .05; vio = t.vec(lum * 1.05 + r_ * .15, lum * .22, lum * 1.75 + b_ * .3); gol = t.vec(lum * 1.75, lum * .78, lum * .10); a = t.ss(.05, -.05, q - f1); b = t.ss(.05, -.05, q - f2); d = t.ss(.05, -.05, q - f3)
    return t.mix(d, t.mix(b, t.mix(a, c, vio), gol), c), wave


def lid_shade(t, p):
    """soft shade that the upper lid and its lashes throw on the ball"""
    y = t.xyz(E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Position"]))[1]; k = t.keyed("lidshade", FR, .72 * sstep(1524, 1546, FR)); edge = t.keyed("lidedge", FR, 53 - 72 * np.clip(TM.lid, 0, 1)); return 1. - t.ss(-34., 0., y - edge) * k


def m_iris(g):
    m = material("iris"); t = T(m); p = plan(t, g); c = t.attr("iris_c", "Color"); sx, hole, ridge = t.xyz(t.attr("iris_m", "Vector")); geo = t.node("ShaderNodeNewGeometry", out=None); nz = t.xyz(E(t, geo.outputs["Normal"]))[2]
    city = p["City"]; cm = t.ss(.2, .9, city); pos = p["Pos"]
    stone = t.mix(t.noise(pos, 3., 4.), (.010, .012, .012), (.04, .042, .038)); base = t.mix(cm, c, stone); fine = t.noise(pos, 6., 3.)
    glow = t.scale(p["Zone"], p["Glow"] * city * .22); emit = t.vadd(glow, t.scale(p["Zone"], (p["Canal"] * 1.35 + p["Ring"] * (.35 + fine * fine * 2.2) + p["Lamp"] * 5.) * city))
    inner = t.keyed("inner", FR, np.interp(FR, [1420, 1518, 1548, 1801], [0, 0, 1, 1])); emit = t.vadd(emit, t.scale(t.vmul(c, c), inner * (sx * 1.9 + .2)))
    cc, wave = wave_colour(t, p, c); emit = t.vadd(glow, t.scale(p["Zone"], (p["Canal"] * 1.35 + p["Ring"] * (.35 + fine * fine * 2.2) + p["Lamp"] * 5.) * city)); emit = t.vadd(emit, t.scale(t.vmul(cc, cc), inner * (sx * .30 + .02) * (1. - hole) * lid_shade(t, p))); emit = t.vadd(emit, t.scale(cc, wave * (sx * 1.6 + .1))); base = t.mix(cm, t.scale(cc, .55), stone)
    fr_ = t.keyed("clock", [1400, 1801], [1400., 1801.]); la = t.node("ShaderNodeTexVoronoi", {"Vector": pos, "Scale": 3.6}, out=None); cl = t.keyed("crypt", FR, sstep(1536, 1556, FR)); road = t.attr("road", "Fac"); cob = t.noise(t.vadd(pos, t.vec(fr_ * -.02, 0., 0.)), 7., 3.); emit = t.vadd(emit, t.scale((1., .47, .10), hole * cl * (t.ss(.10, .04, E(t, la.outputs["Distance"])) * 9. * t.ss(.24, .34, t.abs(road)) + t.exp(road * road * -14.) * (.10 + cob * .30) + .015)))
    base = t.mix(hole * cl, t.mix(1. - cm, base, t.scale(base, .35)), (.020, .013, .010))
    rough = t.mixf(cm, .42, t.mixf(t.sat(p["Canal"]), .5, .08))
    s = t.principled(Base_Color=base, Roughness=rough, Specular_IOR_Level=.35, Emission_Color=emit, Emission_Strength=1., Coat_Weight=t.mixf(cm, 1., 0.), Coat_Roughness=.06, Normal=t.bump(fine * .06 + wave * .9, .6, 1.)); t.out(s); return m


def m_city(g, always=0.):
    """wall, roof, window, gold. always > 0: lights that stay on (houses in the crypts)"""
    out = []; info = lambda t: t.node("ShaderNodeObjectInfo", out=None)
    def tex(t): tc = t.nt.nodes.new("ShaderNodeTexCoord"); return E(t, tc.outputs["Object"])
    def lit(t, p, base, k):                      # light that comes up from the canals and streets: stronger low on the walls
        zz = t.xyz(tex(t))[2]; geo = t.node("ShaderNodeNewGeometry", out=None); nz = t.abs(t.xyz(E(t, geo.outputs["Normal"]))[2]); up = t.exp(t.max(zz, 0.) * -.8) * (1.1 - nz * .75)
        return t.vmul(base, t.scale(p["Zone"], p["Glow"] * p["City"] * up * k))
    def blocks(t, sx, sz):
        """stone courses from the object position: (joint 0..1, tone per block)"""
        o = tex(t); x, y, z = t.xyz(o); u = t.atan2(y, x) * 1.0; row = t.floor(z * sz); cu = t.frac((x + y * 1.7) * sx + row * .37); cz = t.frac(z * sz); j = t.min(t.min(cu, 1. - cu) * (1. / sx) * 3., t.min(cz, 1. - cz) * (1. / sz) * 3.); wn = t.node("ShaderNodeTexWhiteNoise", {"Vector": t.vec(t.floor((x + y * 1.7) * sx + row * .37), row, 3.)}); return t.ss(.0, .035, j), wn
    m = material("wall"); t = T(m); p = plan(t, g); rn = E(t, info(t).outputs["Random"]); jo, tone = blocks(t, 5., 9.); n = t.noise(tex(t), 5., 5., .62); b = t.mix(n, (.13, .095, .065), (.34, .26, .175)); b = t.mix(rn * .55, b, (.12, .15, .13)); b = t.scale(b, (jo * .45 + .55) * (tone * .5 + .7)); t.out(t.principled(Base_Color=b, Roughness=.72, Emission_Color=t.scale(lit(t, p, b, 3.0), .35 + n * 1.0), Emission_Strength=1., Normal=t.bump(jo * .5 + n * .5, .5, .03))); out.append(m)
    m = material("roof"); t = T(m); p = plan(t, g); rn = E(t, info(t).outputs["Random"]); o = tex(t); x, y, z = t.xyz(o); n = t.noise(o, 4., 6., .65); rowf = t.frac(z * 13.); seam = t.frac(t.atan2(y, x) * 5.093 + t.floor(z * 13.) * .5); sc = t.ss(0., .22, rowf) * t.ss(0., .10, t.min(seam, 1. - seam)); gild = t.ramp(p["q"], [(0, (.62, .25, .05)), (.30, (.56, .32, .07)), (.45, (.18, .32, .13)), (.7, (.05, .27, .17)), (1, (.02, .10, .09))])
    ver = t.ss(.46, .66, t.noise(t.vmul(o, (3., 3., 1.1)), 1.2, 5., .65) + (rn - .5) * .25); b = t.mix(ver * .85, gild, (.10, .33, .25)); b = t.scale(b, (sc * .6 + .4) * (.55 + n * .9)); t.out(t.principled(Base_Color=b, Metallic=.35, Roughness=t.mixf(n, .25, .6), Emission_Color=lit(t, p, b, 3.6), Emission_Strength=1., Normal=t.bump(sc, .6, .02))); out.append(m)
    m = material("win"); t = T(m); p = plan(t, g); wn = t.node("ShaderNodeNewGeometry", out=None); rn = E(t, wn.outputs["Random Per Island"]); wc = t.mix(.30, p["Zone"], (1.0, .52, .15)); wc = t.mix(t.ss(.90, .93, rn) * .8, wc, (.30, .95, .75)); t.out(t.emission(wc, (.45 + rn * rn * 2.6) * t.min(p["City"] * 1.5, 1.2))); out.append(m)
    m = material("gold"); t = T(m); p = plan(t, g); b = (.85, .50, .14); t.out(t.principled(Base_Color=b, Metallic=1., Roughness=.24, Emission_Color=lit(t, p, b, .8), Emission_Strength=1.)); out.append(m)
    return out


def m_lake():
    m = material("lake"); t = T(m); tc = t.nt.nodes.new("ShaderNodeTexCoord"); pos = E(t, tc.outputs["Object"]); fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); w = t.noise(t.vadd(t.vmul(pos, (26., 26., 1.)), t.vec(fr * .02, fr * .013, fr * .02)), 1.1, 3.); lk = t.keyed("mirror", FR, 1 - sstep(1514, 1521, FR))
    gl = t.node("ShaderNodeBsdfGlossy", {"Color": (.9, .95, 1.), "Roughness": .03, "Normal": t.bump(w, .10, .35)}); fre = t.node("ShaderNodeFresnel", {"IOR": 1.33}); blk = t.node("ShaderNodeBsdfDiffuse", {"Color": (0, 0, 0)})
    live = t.keyed("live", FR, sstep(1471.5, 1481, FR) * (1 - sstep(1486, 1496, FR)) + sstep(1512, 1517, FR) * (1 - sstep(1524, 1536, FR))); x, y, _ = t.xyz(pos); r = t.sqrt(x * x + y * y); th = t.atan2(y, x); age = t.max(fr - 1472., 0.)
    ring = t.sin((r * 1. - age * .030) * 46.) * t.ss(0., -.12, r - age * .042) * t.exp((r - age * .042) * 1.9)                       # rings that run from the middle to the shore
    wob = t.noise(t.vadd(t.vmul(pos, (9., 9., 1.)), t.vec(0., 0., fr * .05)), 1.6, 3.) - .5; rr = r + ring * .030 + wob * .05
    def streak(n, sd, w0): a = th * (n / 6.2832) + wob * n * .012 + sd; i = t.floor(a); rn = t.node("ShaderNodeTexWhiteNoise", {"Vector": t.vec(i, sd, 0.)}); ln = .035 + rn * rn * .17; br = t.ss(.34, .70, t.noise(t.vec(th * n * .10 + i * .6, rr * 44. + fr * .16, sd), 1., 3.)); return t.ss(w0, 0., t.abs(t.frac(a) - .5)) * t.exp((rr - 1.) / ln) * br * (.25 + rn), rn
    s1, r1 = streak(130., 0., .46); s2, r2 = streak(290., 7., .48); s3, _ = streak(12., 13.5, .07); gold = t.mix(r1, (1., .40, .07), (1., .62, .22)); em = t.vadd(t.vadd(t.scale(t.mix(t.m("GREATER_THAN", r1, .84), gold, (.10, .70, .40)), s1 * 2.4), t.scale(t.mix(t.m("GREATER_THAN", r2, .80), (1., .46, .10), (.08, .55, .42)), s2 * 1.6)), t.scale((1., .60, .20), s3 * 2.2))
    crest = t.ss(.45, 1., ring); em = t.vadd(em, t.scale((.42, .34, .16), crest * (.03 + r * r * .34) * (.4 + t.ss(.35, .7, t.noise(t.vec(th * 9., rr * 5., 3.), 1.6, 3.)) * 1.2)))                                    # crests catch the shore light
    u = (x + .43) / .40 + wob * .35 + ring * .06; v = (y - .40) / .50 + wob * .30 + ring * .06; pu, pv = t.abs(u), t.abs(v); win = t.ss(1., .90, pu) * t.ss(1., .92, pv) * t.ss(.045, .10, pu) * t.ss(.035, .08, pv); deep = win * (.35 + t.ss(.35, .75, t.noise(t.vec(u * 2., v * 2.5, fr * .02), 2.4, 3.)) * .9)
    em = t.vadd(em, t.scale((.05, .16, .20), deep * t.keyed("deep", FR, sstep(1476, 1490, FR) * (FR < 1505)))); em = t.vadd(em, t.scale((.004, .016, .020), t.ss(1., .2, r)))
    t.out(t.adds(t.mixs(fre * lk, blk, gl), t.emission(em, live))); return m


def ripples(t, pos):
    """the water skin: rings that run out from where the lens broke through"""
    x, y, z = t.xyz(pos); f0 = 1517.; fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); age = t.max(fr - f0, 0.); d = t.sqrt(x * x + (y + 4.) ** 2.0); fromt = age * 2.1
    amp = t.keyed("amp", FR, np.where(FR < 1512, 0, np.interp(FR, [1512, 1517, 1524, 1540, 1562, 1600], [0, .9, 1.1, .45, .05, 0])))
    return t.sin((d - fromt) * .44) * t.exp(d * -.022) * t.ss(6., -4., d - fromt) * amp


def window_uv(t, pos, normal):
    """uv on the window plane that this surface point mirrors towards the lens; 0..1 = the pane we fall into"""
    geo = t.node("ShaderNodeNewGeometry", out=None); inc = E(t, geo.outputs["Incoming"]); P0 = E(t, geo.outputs["Position"]); R_ = t.v("REFLECT", t.scale(inc, -1.), normal); C = tuple(TM.PANE); n = tuple(TM.WN)
    k = t.dot(t.vsub(C, P0), n) / t.max(t.dot(R_, n), 1e-3); hit = t.vsub(t.vadd(P0, t.scale(R_, k)), C); return t.dot(hit, tuple(TM.WU)) / TM.PW + .5, t.dot(hit, tuple(TM.WV)) / TM.PH + .5


def pane_pic(t, portal, u, v, boost, soft):
    """2 x 2 panes with rain: colour and mask. Pane 0..1 is the way out"""
    B = TM.BAR; iu = t.floor((u + B * .5) / (1. + B)); iv = t.floor((v + B * .5) / (1. + B)); pu = u - iu * (1. + B); pv = v - iv * (1. + B)
    inside = t.ss(-.005, soft, pu) * t.ss(1.005, 1. - soft, pu) * t.ss(-.005, soft, pv) * t.ss(1.005, 1. - soft, pv) * t.m("GREATER_THAN", iu, -1.5) * t.m("LESS_THAN", iu, .5) * t.m("GREATER_THAN", iv, -.5) * t.m("LESS_THAN", iv, 1.5)
    img = t.nt.nodes.new("ShaderNodeGroup"); img.node_tree = portal.plate_group(1801); t.set(img.inputs[0], t.vec(pu, pv))
    # the three other panes: each its own part of the rainy glass, larger, turned or mirrored, without the big town ball and the eye. The cuts lie behind the window bars
    gw = bpy.data.node_groups.get(P + "plate_wide")
    if gw is None: gw = img.node_tree.copy(); gw.name = P + "plate_wide"; gw.nodes["plate"].interpolation = "Linear"
    le, up = t.m("LESS_THAN", iu, -.5), t.m("GREATER_THAN", iv, .5); wide = t.nt.nodes.new("ShaderNodeGroup"); wide.node_tree = gw
    pw = t.mixf(up, .98 - .40 * pu, t.mixf(le, .46 - .42 * pu, .95 - .40 * pu)); qw = t.mixf(up, 1. - .40 * pv, t.mixf(le, .58 + .42 * pv, .40 - .40 * pv)); t.set(wide.inputs[0], t.vec(pw, qw))
    pic = t.scale(t.mix(t.max(le, up), E(t, img.outputs[0]), E(t, wide.outputs[0])), boost)
    cold = t.keyed("cold", FR, np.interp(FR, [1420, 1700, 1720, 1742], [1, 1, .55, 0])); w = t.vec(u + iu * 3.1, v * 1.25 + iv * 2.7, 0.); hz = t.noise(w, 2.2, 3.)
    vo = t.node("ShaderNodeTexVoronoi", {"Vector": t.vadd(w, t.scale(t.noise(w, 14., 2., out=1), .03)), "Scale": 13.}, out=None); d = E(t, vo.outputs["Distance"]); rnd = t.xyz(E(t, vo.outputs["Color"]))[0]; rad = .16 + rnd * .26; ring = t.ss(rad + .06, rad - .02, d) * t.ss(rad * .25, rad * .95, d); core = t.ss(rad * .55, 0., d)
    sky = t.mix(pv, (.16, .42, .62), (.50, .84, 1.0)); lum = t.ss(.25, .80, hz) * (1. - ring * .92) * 1.1 + .16 + core * .9
    return t.vadd(pic, t.scale(sky, lum * cold * 3.0)), inside


def m_cornea(portal):
    """glass dome + white of the eye in one skin"""
    m = material("cornea"); t = T(m); tc = t.nt.nodes.new("ShaderNodeTexCoord"); pos = E(t, tc.outputs["Object"]); x, y, z = t.xyz(pos); r = t.sqrt(x * x + y * y); fr = t.keyed("clock", [1400, 1801], [1400., 1801.])
    film = t.noise(t.vadd(pos, t.vec(0., fr * .05, fr * .02)), .05, 1.) * t.keyed("calm", FR, .03 + .22 * sstep(1520, 1545, FR)); nrm2 = t.bump(film + ripples(t, pos) * t.keyed("winrip", FR, .20 - .14 * sstep(1526, 1540, FR)), 1., 1.); tear = t.noise(t.vadd(pos, t.vec(0., fr * .05, fr * .02)), .07, 2.) * t.keyed("tearfilm", FR, .03 + .17 * sstep(1520, 1545, FR)) + ripples(t, pos) * .55; nrm = t.bump(tear, 1., 1.)
    lp = t.node("ShaderNodeLightPath", out=None); lum = E(t, lp.outputs["Is Shadow Ray"]); on = t.keyed("on", FR, TM.cornea_on); an = t.keyed("refl_an", FR, TM.window_l); kuv = t.keyed("refl_uv", FR, TM.refl_uv); op = t.keyed("refl_op", FR, TM.refl_op); boost = t.keyed("boost", FR, TM.refl_boost)
    inner = E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Backfacing"]); bend = t.max(inner, t.keyed("bend", FR, TM.cornea_n)); an = an * t.max(inner, t.keyed("panes_in", FR, TM.panes_in))
    refr = t.node("ShaderNodeBsdfRefraction", {"IOR": 1. + .34 * bend, "Roughness": 0., "Normal": nrm}); u, v = window_uv(t, pos, nrm2); B_ = 1. + TM.BAR; u2, v2 = window_uv(t, pos, nrm); notwin = 1. - t.m("GREATER_THAN", u2, -B_ - .12) * t.m("LESS_THAN", u2, 1.12) * t.m("GREATER_THAN", v2, -.12) * t.m("LESS_THAN", v2, 1.12 + B_); refl = t.node("ShaderNodeBsdfGlossy", {"Roughness": 0., "Normal": nrm, "Color": t.vec(notwin, notwin, notwin)}); fre = t.node("ShaderNodeFresnel", {"IOR": 1. + .36 * bend, "Normal": nrm})
    glass = t.mixs(fre, refr, refl); clear = t.node("ShaderNodeBsdfTransparent")
    wn = t.nt.nodes.new("ShaderNodeTexCoord"); wx, wy, _ = t.xyz(E(t, wn.outputs["Window"])); uu = t.mixf(kuv, u, wx); vv = t.mixf(kuv, v, wy)
    pic, mask = pane_pic(t, portal, uu, vv, boost, t.mixf(op, t.keyed("softedge", FR, np.interp(FR, [1420, 1722, 1750, 1801], [.075, .075, .02, .02])), .0001)); mask = t.max(mask, t.ss(.9985, 1., kuv))
    body = t.mixs(mask * op * an, glass, clear_black(t)); faint = t.keyed("faint", FR, np.interp(FR, [1420, 1700, 1722, 1734, 1748, 1758, 1801], [.26, .26, .30, .56, .92, 1., 1.])); win = t.emission(pic, mask * an * t.mixf(op, fre * .9 * 7. * faint, 1.)); full = t.adds(body, win)
    corn = t.mixs(t.max(lum, 1. - on), full, clear)
    # --- white of the eye
    vein = t.image(bpy.data.images[P + "sclera"], t.vec(x / 250. + .5, y / 250. + .5)); vz = t.noise(pos, .05, 3.)
    sc = t.principled(Base_Color=vein, Subsurface_Weight=.6, Subsurface_Radius=(3.2, 1.3, .7), Subsurface_Scale=1.6, Roughness=.42, Specular_IOR_Level=.5, Coat_Weight=1., Coat_Roughness=.03, Coat_IOR=1.36, Normal=t.bump(t.noise(pos, .35, 4.), .35, .9), Coat_Normal=t.bump(t.noise(pos, .16, 3.), .30, .8))
    limb = t.ss(55.8, 61.2, r + (t.noise(pos, .22, 3.) - .5) * 2.4)
    t.out(t.mixs(t.max((1. - inner) * t.keyed("open", FR, TM.ball_open), 1. - on), t.mixs(limb, corn, sc), clear)); return m


def clear_black(t): return t.node("ShaderNodeBsdfDiffuse", {"Color": (0, 0, 0)})


def m_window(portal):
    m = material("window"); m["rw_real_light"] = True; t = T(m); tc = t.nt.nodes.new("ShaderNodeTexCoord"); x, y, _ = t.xyz(E(t, tc.outputs["UV"])); lv = t.keyed("level", FR, TM.window_l * (1 - .5 * sstep(1700, 1760, FR))); lp = t.node("ShaderNodeLightPath", out=None); gone = t.keyed("mirror_gone", FR, 1 - TM.refl_an)
    col, mask = pane_pic(t, portal, x, y, 3.2, .02); geo = t.node("ShaderNodeNewGeometry", out=None); sharp = E(t, lp.outputs["Is Singular Ray"]); t.out(t.mixs(E(t, geo.outputs["Backfacing"]), t.emission(col, mask * lv * t.mixf(sharp, 2.6, 7.)), t.node("ShaderNodeBsdfTransparent"))); return m


def m_skin(upper):
    """macro skin: colour, relief and gloss from the painted maps (ey_skin.py) plus living noise"""
    nm = "up" if upper else "low"; m = material("skin_" + nm); t = T(m); uv = t.nt.nodes.new("ShaderNodeTexCoord"); x, n, _ = t.xyz(E(t, uv.outputs["UV"])); x = x * 300.; n = n * 300.; v = t.vec(x, n, 0.); q = t.vec((x + 250.) / 500., (n + 20.) / 150., 0.)
    def tex(k, srgb=False):
        im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tex", "skin_%s_%s.png" % (nm, k))); im.name = P + "skin_%s_%s" % (nm, k); im.colorspace_settings.name = "Non-Color"; im.pack(); nd = t.node("ShaderNodeTexImage", {"Vector": q}, out=None); nd.image = im; nd.interpolation = "Cubic"; nd.extension = "EXTEND"; return E(t, nd.outputs["Color"])
    hp = t.xyz(tex("b"))[0]; cav, hole, crest = t.xyz(tex("c")); ves, pale, red = t.xyz(tex("d")); mar = t.ss(3., -3., n); wet = t.ss(1.5, -5., n); far = t.ss(20., 70., n)
    cel = t.node("ShaderNodeTexVoronoi", {"Vector": t.vmul(t.vadd(v, t.scale(t.noise(v, 1.2, 2., out=1), .5)), (1., 1.25, 1.)), "Scale": 2.6}, out=None, feature="DISTANCE_TO_EDGE"); cell = t.ss(0., .16, E(t, cel.outputs[0])); fine = t.noise(v, 3.2, 3., .6)          # the smallest skin cells
    h = (hp - .5) * 1.6 + (cell * .030 + fine * .035) * (1. - mar * .75); nb = t.bump(h, 1., 1.)
    big, mid, sml = t.noise(v, .030, 3.), t.noise(v, .11, 4., .6), t.noise(v, .9, 3., .6); base = t.mix(t.ss(.30, .72, big), (.56, .345, .255), (.70, .475, .375)); base = t.mix(t.ss(.52, .78, mid) * .55, base, (.66, .315, .245)); base = t.mix(t.ss(.50, .24, mid) * .30, base, (.60, .43, .30))
    frk = t.ss(.60, .70, t.noise(t.vadd(v, (40., 9., 0.)), .30, 3., .55)) * t.ss(.42, .62, t.noise(v, .05, 2.)); base = t.mix(frk * .42, base, (.33, .165, .095)); base = t.scale(base, .86 + sml * .28); base = t.mix(t.ss(16., 0., n) * .62, base, (.68, .285, .235))
    base = t.mix(cav * .32, base, (.46, .190, .135)); base = t.mix(crest * .20, base, (.82, .60, .49)); base = t.mix(red * .55, base, (.58, .185, .145)); base = t.mix(ves * .45 * (1. - mar), base, (.44, .19, .20))
    mb = t.mix(t.ss(.3, .7, t.noise(v, .16, 4., .6)), (.68, .255, .215), (.83, .455, .385)); mb = t.mix(t.ss(-14., -19., n) * .45, mb, (.80, .27, .225)); mb = t.mix(pale * .42, mb, (.88, .64, .50)); mb = t.mix(ves * .64, mb, (.56, .080, .070)); mb = t.mix(cav * .30, mb, (.50, .13, .11))
    col = t.mix(mar, base, mb); col = t.mix(hole * .80, col, (.13, .045, .032))
    oil = t.ss(.44, .66, t.noise(t.vadd(v, (7., 80., 0.)), .085, 4., .62)); film = t.noise(t.vmul(v, (.55, 1., 1.)), .34, 3., .55)
    rough = t.mixf(oil, .54, .40) + (sml - .5) * .22 + cav * .12; cw = t.mixf(wet, oil * .24 * (1. - far * .6), .90) * (1. - cav * .55 * (1. - wet)); cn = t.bump(h * t.mixf(wet, .55, .26) + film * t.mixf(wet, .08, .34) + t.noise(v, 1.1, 2.) * .03, 1., 1.)
    s = t.principled(Base_Color=col, Subsurface_Weight=.85, Subsurface_Radius=(4.6, 1.35, .70), Subsurface_Scale=t.mixf(t.ss(14., -8., n), .85, t.keyed("shut", FR, 1.9 - 1.45 * sstep(.70, .97, TM.lid))), Roughness=t.mixf(mar, rough, .34), Specular_IOR_Level=.5, Coat_Weight=cw, Coat_Roughness=t.mixf(wet, .34, .17), Coat_IOR=1.38, Normal=nb, Coat_Normal=cn); t.out(s); return m


def m_fuzz():
    """downy hair: pale, thin, lets light through"""
    m = material("fuzz"); t = T(m); s = t.mixs(.5, t.principled(Base_Color=(.66, .47, .33), Roughness=.42, Specular_IOR_Level=.4), t.node("ShaderNodeBsdfTranslucent", {"Color": (.80, .56, .40)})); t.out(t.mixs(.25, s, t.node("ShaderNodeBsdfTransparent"))); return m


def m_meniscus():
    """the tear film's edge: clear, only its mirror is seen, broken into small lights"""
    m = material("meniscus"); t = T(m); p = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); lp = t.node("ShaderNodeLightPath", out=None); N = t.bump(t.noise(t.vmul(t.vadd(p, t.vec(0., fr * .012, 0.)), (.30, 1., 1.)), .30, 3., .45) * .55, 1., 1.); fre = t.node("ShaderNodeFresnel", {"IOR": 1.36, "Normal": N})
    k = t.min(fre * 1.3, 1.); s = t.adds(t.node("ShaderNodeBsdfTransparent", {"Color": (.97, .95, .94)}), t.node("ShaderNodeBsdfGlossy", {"Roughness": .075, "Normal": N, "Color": t.vec(k, k, k)})); t.out(t.mixs(E(t, lp.outputs["Is Shadow Ray"]), s, t.node("ShaderNodeBsdfTransparent"))); return m


def m_lash():
    m = material("lash"); t = T(m); t.out(t.principled(Base_Color=t.mix(E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Random Per Island"]), (.006, .0035, .0025), (.034, .017, .009)), Roughness=.40, Specular_IOR_Level=.42, Coat_Weight=.18, Coat_Roughness=.16)); return m


def m_water(name="water", ior=1.33, tint=(1, 1, 1)):
    m = material(name); t = T(m); lp = t.node("ShaderNodeLightPath", out=None); g = t.node("ShaderNodeBsdfGlass", {"IOR": ior, "Roughness": 0., "Color": tint}); g = t.mixs(t.m("GREATER_THAN", E(t, lp.outputs["Ray Depth"]), 1.5), g, t.emission((.030, .014, .005), 1.)) if name == "tearwater" else g      # no light bouncing about inside the drop: a clean dark rim
    t.out(t.mixs(E(t, lp.outputs["Is Shadow Ray"]), g, t.node("ShaderNodeBsdfTransparent", {"Color": (.95, .97, 1)}))); return m


def m_dew():
    """a small water drop on skin: clear glass plus the crisp bright dot of the big soft light"""
    m = material("dew"); t = T(m); lp = t.node("ShaderNodeLightPath", out=None); ge = t.node("ShaderNodeNewGeometry", out=None); N, I = E(t, ge.outputs["Normal"]), E(t, ge.outputs["Incoming"]); rim = 1. - t.ss(.46, .12, t.dot(N, I)) * .62; g = t.node("ShaderNodeBsdfGlass", {"IOR": 1.33, "Roughness": 0., "Color": t.vec(rim, rim, rim)})
    R = t.vsub(t.scale(N, t.dot(N, I) * 2.), I); k = np.array([-230., 330., 300.]); k /= np.linalg.norm(k); hi = t.ss(.984, .993, t.dot(R, tuple(k))) * (1. - E(t, ge.outputs["Backfacing"])); lv = t.keyed("dew_light", FR, TM.window_l * (1 - .85 * (sstep(1684, 1698, FR) - sstep(1720, 1736, FR))))
    t.out(t.mixs(E(t, lp.outputs["Is Shadow Ray"]), t.adds(g, t.emission((.90, .96, 1.), hi * lv * 1.1)), t.node("ShaderNodeBsdfTransparent", {"Color": (.95, .97, 1)}))); return m


def m_town():
    """wall, roof, window, gold for the little ball town (world 1) in the tear"""
    out = []; tc = lambda t: E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); rnd = lambda t: E(t, t.node("ShaderNodeObjectInfo", out=None).outputs["Random"])
    m = material("tw_wall"); t = T(m); t.out(t.principled(Base_Color=t.mix(rnd(t), (.20, .13, .075), (.36, .26, .16)), Roughness=.7, Emission_Color=(1., .45, .12), Emission_Strength=t.exp(t.max(t.xyz(tc(t))[2], 0.) * -2.2) * .16)); out.append(m)
    m = material("tw_roof"); t = T(m); r = rnd(t); t.out(t.principled(Base_Color=t.ramp(r, [(0, (.05, .075, .13)), (.55, (.08, .11, .17)), (.62, (.30, .10, .045)), (1, (.40, .16, .07))], "CONSTANT"), Roughness=.35)); out.append(m)
    m = material("tw_win"); t = T(m); g = t.node("ShaderNodeNewGeometry", out=None); t.out(t.emission((1., .56, .17), 2.5 + E(t, g.outputs["Random Per Island"]) * 8.)); out.append(m)
    m = material("tw_gold"); t = T(m); t.out(t.principled(Base_Color=(.85, .50, .16), Metallic=1., Roughness=.25)); out.append(m); return out


def tear_front(t, tear_root):
    a = t.nt.nodes.new("ShaderNodeTexCoord"); a.object = tear_root; o = t.vadd(E(t, a.outputs["Object"]), (0., 1.03, 0.)); d = t.vec(*[t.keyed("eye_%d" % i, FR, TM.tear_view[:, i]) for i in range(3)]); return t.dot(o, d)


TW_S = 1.75; TW_R = .70; TW_K = .86 / TW_R          # radius of the town ball in the tear


def m_tw_ground(tear_root):
    m = material("tw_ground"); t = T(m); front = tear_front(t, tear_root) * TW_K; o = t.scale(E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]), TW_K); x, y, z = t.xyz(o); n = t.noise(o, 16., 4.)
    cx = t.abs(x + (t.noise(o, 2.5, 1.) - .5) * .06); can = t.ss(.075, .062, cx); quay = t.ss(.016, .006, t.abs(cx - .088)); fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); fl = t.noise(t.vadd(o, t.vec(0., fr * .006, 0.)), 40., 2.)
    ang = t.atan2(z, x); st = t.abs(t.frac(ang * (14. / 6.2832)) - .5) * (6.2832 / 14.) * t.sqrt(x * x + z * z); lat = t.abs(t.frac((y + .90) * (5.5 / TW_S) + .5) - .5) / (5.5 / TW_S); street = t.max(t.ss(.022, .010, st), t.ss(.018, .008, lat)); gar = street * t.ss(.40, .24, t.length(t.vsub(t.frac3(t.scale(o, 38.)), (.5, .5, .5))))
    s = t.principled(Base_Color=t.mix(can, t.mix(n, (.03, .027, .03), (.09, .07, .055)), (.01, .03, .06)), Roughness=t.mixf(can, .35, .06), Emission_Color=t.mix(can, (1., .46, .12), (.05, .22, .55)), Emission_Strength=can * (fl * .8 + .15) + quay * 2.2 + street * (.45 + n * .8) + gar * 16.); back = E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Backfacing"]); t.out(t.mixs(t.max(t.ss(.20, .23, front), back), s, t.node("ShaderNodeBsdfTransparent"))); return m


def m_street():
    m = material("street"); t = T(m); c = t.attr("sc", "Color"); e = t.attr("se"); z = t.noise(E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]), 30., 3.); on = t.keyed("crypt", FR, sstep(1536, 1556, FR)); t.out(t.principled(Base_Color=t.scale(c, .7 + z * .6), Roughness=.6, Coat_Weight=.4, Coat_Roughness=.15, Emission_Color=t.vadd(t.scale(c, e), t.scale(t.vmul(c, (1., .5, .16)), .35)), Emission_Strength=on)); return m


def m_lakeglow():
    """warm lamp light lying on the water round each boat, broken by ripples"""
    m = material("lakeglow"); t = T(m); g = t.attr("gw"); p = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); n = t.noise(t.vmul(p, (1., 1., 0.)), 2.6, 3.); t.out(t.adds(t.node("ShaderNodeBsdfTransparent"), t.emission((1., .40, .08), g * (.25 + 1.5 * t.ss(.42, .66, n)) * .55))); return m


def m_lakeboat():
    m = material("lakeboat"); t = T(m); c = t.attr("sc", "Color"); e = t.attr("se"); t.out(t.principled(Base_Color=c, Roughness=.55, Emission_Color=t.scale(c, e + .12), Emission_Strength=1.)); return m


def m_streetwater():
    m = material("streetwater"); t = T(m); o = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); fr = t.keyed("clock", [1400, 1801], [1400., 1801.]); on = t.keyed("crypt", FR, sstep(1536, 1556, FR)); w = t.noise(t.vadd(t.vmul(o, (9., 26., 1.)), t.vec(fr * .06, 0., fr * .03)), 1.4, 3., .55); st = t.ss(.55, .72, w)
    t.out(t.principled(Base_Color=(.015, .012, .010), Roughness=.05, Specular_IOR_Level=1., Coat_Weight=1., Coat_Roughness=.02, Emission_Color=t.mix(st, (.10, .034, .006), (1.0, .46, .09)), Emission_Strength=on * (st * 1.5 + .35), Normal=t.bump(w, .35, .05))); return m


def m_tw_pic(tear_root):
    """world 1 itself, as its own camera saw it, on the far side of the drop: bent like in a lens, turning from upside down to upright while the tear swells"""
    m = material("tw_pic"); t = T(m); a = t.nt.nodes.new("ShaderNodeTexCoord"); a.object = tear_root; o = t.scale(t.vadd(E(t, a.outputs["Object"]), (0., 1.03, 0.)), 1. / TW_R); B = [TM.basis(f)[0] for f in FR]
    ax = lambda k: t.vec(*[t.keyed("tw_%d%d" % (k, i), FR, np.array([b[i, k] for b in B])) for i in range(3)]); x, y, z = t.dot(o, ax(0)), t.dot(o, ax(1)), t.dot(o, ax(2)); r = t.max(t.sqrt(x * x + y * y), 1e-4)
    ang = np.radians(np.interp(sstep(1612, 1682, FR), [0, 1], [205, 12])); c, s = t.keyed("tw_c", FR, np.cos(ang)), t.keyed("tw_s", FR, np.sin(ang)); zoom = t.keyed("tw_zoom", FR, np.interp(FR, [1604, 1640, 1690], [.80, .78, .64])); k = (r * .62 + r * r * r * .38) * .5 * zoom / r
    im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "shared", "atlas", "insideout_c.exr")); im.name = P + "world1"; im.colorspace_settings.name = "Linear Rec.709"; im.pack()
    pic = t.image(im, t.vec((x * c - y * s) * k + .405, (x * s + y * c) * k + .46)); gain = t.nt.nodes.new("ShaderNodeValue"); gain.name = "RW_plate_gain"; gain.outputs[0].default_value = 1.
    back = E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Backfacing"]); t.out(t.mixs(t.max(t.ss(-.02, .03, z), 1. - back), t.emission(pic, E(t, gain.outputs[0]) * (1.55 + t.ss(.8, 1., r) * .5)), t.node("ShaderNodeBsdfTransparent"))); return m


def m_sun():
    m = material("tw_sun"); t = T(m); t.out(t.emission((1., .55, .18), 7.)); return m


def m_lantern():
    m = material("tw_lantern"); t = T(m); r = E(t, t.node("ShaderNodeNewGeometry", out=None).outputs["Random Per Island"]); t.out(t.emission(t.ramp(r, [(0, (1., .40, .08)), (.45, (1., .60, .20)), (.75, (1., .26, .10)), (.88, (.30, .85, .75))], "CONSTANT"), 2.6 + t.frac(r * 17.) * 4.5)); return m


def m_conj():
    m = material("conj"); t = T(m); p = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); n = t.noise(p, .12, 4.); px, py, _ = t.xyz(p); white = t.image(bpy.data.images[P + "sclera"], t.vec(px / 250. + .5, py / 250. + .5)); vn = t.ss(.016, .0, t.abs(t.noise(t.vmul(p, (.5, 1.5, 1.)), .11, 3., .6) - .5)) * t.ss(.35, .65, t.noise(p, .06, 2.)); pk = t.ss(96., 140., t.abs(px) + (n - .5) * 26.); t.out(t.principled(Base_Color=t.mix(vn * .45, t.mix(pk, white, t.mix(n, (.62, .34, .29), (.78, .54, .48))), (.55, .16, .14)), Subsurface_Weight=.7, Subsurface_Radius=(3.5, 1.2, .7), Subsurface_Scale=1.4, Roughness=.42, Coat_Weight=1., Coat_Roughness=.06, Normal=t.bump(n + t.noise(p, .55, 2.) * .06, .5, 1.0), Coat_Normal=t.bump(n + t.noise(p, .30, 2.) * .10, .5, 1.1))); return m


def world1_mats():
    """simple, cheap versions of world 1's house materials: they are only a few dozen pixels tall here. Street light climbs the walls"""
    def base(name, a, b, rough, k, coat=.5, metal=0., scale=.9):
        m = material("lh_" + name); t = T(m); o = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); rn = E(t, t.node("ShaderNodeObjectInfo", out=None).outputs["Random"]); n = t.noise(o, scale, 4., .6); c = t.scale(t.mix(n, a, b), .7 + rn * .6); z = t.xyz(o)[2]
        glow = t.scale(t.vmul(c, (1., .47, .13)), t.exp(t.max(z, 0.) * -.28) * k); t.out(t.principled(Base_Color=c, Roughness=rough, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.12, Emission_Color=glow, Emission_Strength=1.)); return m
    def roofs():
        m = material("lh_slate"); t = T(m); o = E(t, t.nt.nodes.new("ShaderNodeTexCoord").outputs["Object"]); rn = E(t, t.node("ShaderNodeObjectInfo", out=None).outputs["Random"]); n = t.noise(o, .9, 4., .6); qc = t.attr("qcol", "Color", "INSTANCER"); has = t.ss(0., .001, t.length(qc)); x, y, z = t.xyz(o); row = t.ss(0., .35, t.frac(z * 2.6)); c = t.mix(has, t.ramp(rn, [(0, (.085, .040, .020)), (.35, (.15, .062, .026)), (.6, (.05, .050, .040)), (.85, (.20, .070, .030))], "CONSTANT"), qc); c = t.scale(c, (.30 + n * .62) * (.5 + row * .6) * (.7 + rn * .6))
        t.out(t.principled(Base_Color=c, Roughness=.38, Coat_Weight=.8, Coat_Roughness=.12, Emission_Color=t.scale(c, .07), Emission_Strength=1.)); return m
    slate = roofs(); wood = base("wood", (.03, .017, .010), (.10, .055, .03), .6, 5.); plaster = base("plaster", (.26, .17, .10), (.52, .37, .23), .8, 7., .15); stone = base("stone", (.09, .075, .06), (.23, .19, .15), .7, 5., .4)
    m = material("lh_glass"); t = T(m); u, v, _ = t.xyz(E(t, t.nt.nodes.new("ShaderNodeUVMap").outputs[0])); rn = E(t, t.node("ShaderNodeObjectInfo", out=None).outputs["Random"]); h = t.attr("hrnd"); r = t.frac(h * 17.3 + rn * 5.7); lit = t.ss(.08, .12, r); col = t.ramp(t.frac(r * 7.1), [(0, (1., .40, .09)), (.5, (1., .56, .18)), (.8, (1., .70, .33)), (1, (1., .45, .12))]); t.out(t.emission(col, lit * (2.6 + t.frac(r * 13.) * 6.5) + .04)); glass = m
    return dict(slate=slate, deck=wood, timber=wood, plank=wood, paint=wood, iron=wood, plaster=plaster, stone=stone, brick=stone, block=stone, glass=glass, glassh=glass, room=glass, leaf=stone)
