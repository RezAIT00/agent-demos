"""Egypt terrain and river."""
from common import *
def m_ground():
    g = mat("eg_ground"); p = g.pos(); fld, rock, wetm, path = (g.attr(k) for k in ("field", "rock", "wet", "path")); up = g.nrm().z
    n1, n2, n3 = g.noise(p, .021, 5, .6), g.noise(p, .27, 6, .62), g.noise(p, 2.1, 5, .6)
    S1 = g.tex("sand_01", p, 2.9, rot=.5); S2 = g.tex("aerial_sand", p, 23., rot=1.2); GR = g.tex("gravelly_sand", p, 3.7, rot=.9); RK = g.tex("rocky_terrain_02", p, 7.5, box=True); MD = g.tex("brown_mud_dry", p, 3.3); GG = g.tex("leafy_grass", p, 2.7, rot=.3); LM = g.tex("worn_rock_natural_01", p, 6., box=True)
    sand = g.mix(g.mix(S1["col"], S2["col"], .5), g.ramp(n1 * .7 + n2 * .3, [(.36, (.50, .345, .195)), (.52, (.60, .435, .265)), (.66, (.54, .375, .215))]), .72)
    # wind ripples, 13 cm apart, warped, fading out on slip faces
    w = p * (.88, .47, 0.); ph = w.x + w.y + n2 * .55 + g.noise(p, .9, 3, .5) * .30; rp = g.math("PINGPONG", ph * 7.4, .5) * 2; ripple = rp * n1.ss(.36, .52)
    col = sand; nor = g.mix(S1["nor"], S2["nor"], .4)
    k = (rock + (n2 - .5) * .7 + (n3 - .5) * .3 + (1 - up) * 1.4).ss(.42, .66); stone = g.mix(g.mix(LM["col"], RK["col"], n1.ss(.42, .58)), (.60, .47, .33), .45); stone = g.hsv(stone, .5, .95, 1.12); col = g.mix(col, stone, k); nor = g.mix(nor, g.mix(LM["nor"], RK["nor"], .5), k)
    kg = (rock + (n2 - .5) * .9).ss(.18, .5) * (1 - k); col = g.mix(col, g.mix(GR["col"], (.55, .41, .26), .45), kg * .8); nor = g.mix(nor, GR["nor"], kg)
    soil = g.mix(MD["col"], (.42, .30, .20), 1., "MULTIPLY"); soil = g.hsv(soil, .5, 1., 1.5); green = g.mix(GG["col"], (.40, .46, .22), 1., "MULTIPLY"); fk = g.white(g.math("FLOOR", p * (.052, .071, 0.))); fc = g.mix(soil, green, (fk + (n2 - .5) * .7).ss(.32, .52)); fc = g.mix(fc, (.23, .20, .07), (fk * 3.7).frac().gt(.78) * .55)
    f = (fld + (n3 - .5) * .35 + (n2 - .5) * .3).ss(.42, .6); col = g.mix(col, fc, f); nor = g.mix(nor, g.mix(MD["nor"], GG["nor"], .5), f)
    wt = (wetm + (n3 - .5) * .4).ss(.35, .65); col = g.mix(col, g.mix(MD["col"], (.24, .175, .115), .55), wt); nor = g.mix(nor, MD["nor"], wt)
    pt = (path + (n3 - .5) * .4).ss(.42, .6); col = g.mix(col, g.mix(GR["col"], (.47, .37, .26), .6), pt * .85)
    col = g.hsv(col, .5, 1., g.map(n1, .3, .7, .88, 1.10)); h = n3 * .35 + ripple * .30 * (1 - k) * (1 - f) * (1 - wt) * up.ss(.905, .965)
    b = g.bump(h, .075, .8, g.nmap(nor, g.mixf(.9, 1.4, k))); return g.out(g.bsdf(col, g.mixf(.93, .38, wt), b, Specular_IOR_Level=.22))
def m_river():
    """Nile: green-brown depth tint, wind ripples and longer chop, moving"""
    g = mat("eg_river"); p = g.pos(); t = g.n("ShaderNodeValue"); drive(t.outputs[0], "default_value", "frame/30"); T = S(g, t.outputs[0]); d = g.attr("depth")
    q = p + g.xyz(T * .9, T * .28, 0); a = g.noise(q * (1., 1.9, 1.) + g.xyz(0, 0, T * .12), .55, 4, .55); b = g.noise(q * (1.5, 1., 1.) - g.xyz(T * .5, 0, T * .2), 2.6, 4, .55); c = g.noise(q, .06, 3, .5); gust = c.ss(.40, .64)
    nor = g.bump(a * .75 + b * .25 * g.map(gust, 0, 1, .35, 1.1), .16, g.map(gust, 0, 1, .28, .85))
    col = g.mix((.115, .098, .050), (.026, .044, .032), d.ss(.1, 3.2)); body = g.bsdf(col, .9, nor, Specular_IOR_Level=0.); clear = g.shader("BsdfTransparent", Color=(.72, .66, .44, 1)); base = g.mixs(clear, body, d.ss(.0, 1.1))
    fr = g.n("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.333; g.put(fr.inputs["Normal"], nor); return g.out(g.mixs(base, g.shader("BsdfAnisotropic", Color=(1, 1, 1, 1), Roughness=.035, Normal=nor), S(g, fr.outputs[0])))
def sphm(x, y):
    """1 around the Sphinx, where no crops grow (same zone as flora.sph)"""
    sx, sy, sa = L.SPHINX; u = (x - sx) * math.sin(sa) + (y - sy) * math.cos(sa); v = (x - sx) * math.cos(sa) - (y - sy) * math.sin(sa); w = 5 * fbm(x / 9, y / 9, 3, 191); return ss(64, 57, np.abs(u - 14) + w) * ss(34, 27, np.abs(v) + w)
def build(C):
    r, u = axis(60, 1200, 1.75), axis(-1, 1, 1 / 340); K = {}
    def h(x, y):
        z, rd, far, west, plat, north = L.height(x, y, True); K.update(rd=rd, far=far, west=west, plat=plat, north=north); return z
    vil = lambda x, y: ss(1.15, .8, np.hypot((x - L.VILLAGE[0]) / L.VILLAGE[2], (y - L.VILLAGE[1]) / L.VILLAGE[3]))
    at = dict(field=lambda x, y, z: np.maximum(ss(5, -3, K["far"]) * ss(5, 11, K["rd"]) * (1 - vil(x, y)) * ss(5.4, 4.2, z) * ss(-.5, 1.5, L.wide(x, y, "z")), ss(16, 5, L.oasis_d(x, y))) * (1 - sphm(x, y)), rock=lambda x, y, z: ss(.8, 6, K["plat"]) * (1 - .9 * K["west"]) * (.72 + .5 * fbm(x / 55, y / 55, 4, 81)), wet=lambda x, y, z: np.maximum(ss(4.5, .5, K["rd"]), np.maximum(ss(L.CANAL_W + 3.2, L.CANAL_W + 1., polynear(x, y, L.CANAL, 14.)[0]), ss(2.5, .3, L.oasis_d(x, y)))), path=lambda x, y, z: np.maximum.reduce([vil(x, y), ss(2.2, -1., L.wide(x, y, "r")), ss(1.2, -1.5, L.wide(x, y, "z")) * (K["far"] < 200) * .9, *[ss(8, 6, polydist(x, y, c)[0]) for c in L.CAUSE]]))
    P = facebuild.make("eg", C, h, r, u, at, m_ground(), ("sandstone_cracks", "worn_rock_natural_01", .42, .42), hole=lambda rr, zz: (rr > L.TOMB[0] + .5 * fbm(zz / 1.1, rr * 0, 4, 5)) & (rr < L.TOMB[1] + .5 * fbm(zz / 1.1, rr * 0 + 9, 4, 6)) & (zz > L.TOMB[2] - .1) & (zz < L.TOMB[3] + .45 * fbm(rr / 1.3, zz * 0, 4, 7)), finds=__import__("finds").F, deep=__import__("deepmap").DEEP)
    # river surface: strip mesh with depth attribute, waves come from the shader
    s = L.RIVER; t = np.gradient(s, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); n = np.stack([-t[:, 1], t[:, 0]], 1); w = np.linspace(-46, 46, 47); X, Y = s[:, None, 0] + n[:, None, 0] * w, s[:, None, 1] + n[:, None, 1] * w; e = edge(X, Y); q = np.arange(X.size).reshape(X.shape); q = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4)[:, ::-1]
    f = np.clip(-e, 0, None); Y0 = Y; Y = Y + f / math.sin(HALF); q = q[e.ravel()[q].max(1) > 0]; use, q = np.unique(q, return_inverse=True); q = q.reshape(-1, 4); X, Y = X.ravel()[use], Y.ravel()[use]; assert edge(X, Y).min() > -.05, edge(X, Y).min(); z = L.height(X, Y); mesh("eg_river", np.c_[X, Y, np.full(len(X), L.RIV_Z)], None, q, None, dict(depth=L.RIV_Z - z), None, [m_river()], coll=C["MAIN"])
