"""Brazil, the fill: city centre with Lapa arches, steps, cathedral, Maracana, Sambadrome, second favela, lagoon with rowers, marina and cruise ship, pitches, imperial palms, forest with falls and clearings, islands, gliders, roads. Called once from build.py."""
import os, math, sys, os, traceback, importlib.util, numpy as np, bpy
from a3geo import *
import a3lib as A, a3kit as K, terrain as T, mats as MT, city as C, people as pp, water as WT, wedge
from wedge import _quads
sm = smooth
WALL, GLASS, FRAME, RAILG, AWNING, AC_, CONC, METAL, PLANT, TANK, FABRIC, LAWN, WHITE, LAMP, TILE, STONE, GOLD, PAINT, DARK, SOIL, SAND_, MEMB, MURAL, WARM, HULL, STAINED = range(26)
_c = {}
RIM = lambda x, y: math.atan2(-x, y)                                                     # direction of the rim tangent


def prep():
    X, Y, x0, y0, st = raster_grid(st=1.5); globals()["HR"] = Raster(T.height(X, Y), x0, y0, st); gy, gx = np.gradient(HR.z, st); globals()["SL"] = Raster(np.hypot(gx, gy), x0, y0, st)
    globals()["hz"] = lambda x, y: HR(np.asarray(x, float), np.asarray(y, float)); globals()["h1"] = lambda x, y: float(HR(np.array([x], float), np.array([y], float))[0])


def init(ctx):
    keep = set(globals()); globals().update({k: v for k, v in ctx.items() if k not in keep})


# reserved plots (x, y, angle, width, depth): nothing of the ordinary city is built there
R_ = math.radians; H_ = math.radians(22.5)
SAMBA = (200.0, 1135.0, -R_(10.0)); MARA = (318.0, 1030.0); CATH = (150.0, 1048.0); GARDEN = (292.0, 860.0, R_(58))
KEEP = [(*SAMBA, 172, 40), (*MARA, 0, 132, 108), (*CATH, 0, 68, 68), (70, 1020, R_(90), 134, 13), (62, 950, R_(80), 30, 16), (30, 1040, 0, 44, 44), (44, 1096, R_(-4), 84, 62), (*GARDEN, 128, 56), (52, 1184, 0, 46, 16), (-46, 1150, 0, 60, 30), (217, 700, 0, 0, 0)]


def plain(x, y):
    """level ground that belongs to the city"""
    sd = T.shore(x, y)[0]; return (T._np(x, y) < 2) | (T._lg(x, y) < 46) | ((x > 296) & (y > 740) & (hz(x, y) < 12))


def city_ground(x, y):
    sd = T.shore(x, y)[0]; n = fbm(np.asarray(x) / 14, np.asarray(y) / 14, 4, 131)
    return np.clip(sm(14, -6, T._np(x, y) + 6 * n) * (np.hypot(x, y) < 1300) * sm(8, 13, sd) + sm(40, 30, T._lg(x, y) + 6 * n) * sm(5, 7, T._lg(x, y)), 0, 1) * (hz(x, y) < 11) * (1 - lawn(x, y))


LAWNS = [(292, 860, R_(58), 64, 25), (44, 1096, R_(-4), 42, 31), (217, 640, 0, 34, 9), (262, 770, R_(-35), 26, 9), (174, 742, R_(60), 24, 8), (30, 1040, 0, 22, 20), (150, 1048, 0, 38, 38), (2, 172, 0, 30, 34), (-34, 262, 0, 16, 12)]
def lawn(x, y):
    m = 0 * np.asarray(x, float)
    for cx, cy, a, w, d in LAWNS: dx, dy = x - cx, y - cy; u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a); m = np.maximum(m, sm(3, -1, np.maximum(np.abs(u) - w, np.abs(v) - d) + 3 * fbm(np.asarray(x) / 9, np.asarray(y) / 9, 3, 132)))
    return m


def dirt(x, y):
    n = fbm(np.asarray(x) / 11, np.asarray(y) / 11, 4, 133); m = sm(5, .5, T.L.road(x, y) + 1.5 * n) * (T._np(x, y) > 4) * (T._lg(x, y) > 40)
    for cx, cy, r in ((-62, 498, 24), (98, 505, 21), (-118, 508, 20), (2, 172, 30), (-34, 262, 16), (128, 492, 9), (66, 418, 9)): m = np.maximum(m, sm(r + 4, r - 5, np.hypot(x - cx, y - cy) + 7 * n) * sm(-.25, .1, n))
    return np.maximum(m, .8 * sm(84, 60, np.hypot(x - T.FAV2[0], y - T.FAV2[1]) + 8 * n))


def lamps():
    """street lamps of the new roads (x, y, z, arm heading)"""
    P = []
    for R in T.ROADS:
        if R["n"] in ("serra", "mirante"): continue
        q = K.resample(K.road_line(T.L, R), 27)[1:-1]; n = K.side_of(q); off = R["w"] + .9
        for i, (a, b) in enumerate(zip(q, n)): s_ = 1 if i % 2 else -1; P.append((a[0] + b[0] * off * s_, a[1] + b[1] * off * s_, a[2] - .1, math.atan2(-b[1] * s_, -b[0] * s_)))
    return P


def membrane():
    """stadium roof cloth: tone 0 at the rim, 1 at the inner edge; dust and water marks that run down to the gutter"""
    m, n = A.material("br_membrane"); co = n("TexCoord").outputs["Object"]; t, r = n.attr("tone").outputs[2], n.attr("rnd").outputs[2]; st = n.noise(n("CombineXYZ", X=n.m("MULTIPLY", n.attr("u").outputs[2], 7.0), Y=n.m("MULTIPLY", t, 5.0)).outputs[0], .55, 6, .7).outputs[0]
    c = n.mix(n.m("MULTIPLY", n.rng(st, .44, .70), n.rng(t, .9, .0, .15, .85)), n.mix(r, (.50, .49, .455), (.41, .405, .385)), (.17, .155, .13)); c = n.mix(n.rng(n.noise(co, .25, 6, .7).outputs[0], .52, .70, 0, .4), c, (.22, .205, .175)); se = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", n.m("MULTIPLY", t, 6.0)), .5)); c = n.mix(n.rng(se, .485, .495, 0, .6), c, (.16, .155, .15)); p = n("BsdfPrincipled", Base_Color=c, Roughness=.6); n.put(p, "Transmission Weight", .0); A.out(n, p); return m


def mural_mat():
    """wall paint: the picture, sun-bleached, with rain streaks and a little of the plaster showing"""
    m, n = A.material("br_mural"); im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tex", "a3_murals.png"), check_existing=True); t = n("TexImage", Vector=n("CombineXYZ", X=n.attr("tone").outputs[2], Y=n.attr("u").outputs[2]).outputs[0]); t.image = im; t.extension = "EXTEND"; co = n("TexCoord").outputs["Object"]
    c = n.mix(.10, t.outputs[0], (.55, .52, .47)); st = n.rng(n.noise(n("Mapping", Vector=co, Scale=(1.2, 1.2, .06)).outputs[0], 1.0, 5, .65).outputs[0], .50, .72, 1.0, .72); c = n.mix(1.0, c, n("CombineColor", Red=st, Green=st, Blue=st).outputs[0], "MULTIPLY"); c = n.mix(n.rng(n.noise(co, 1.6, 6, .75).outputs[0], .64, .69, 0, .8), c, (.50, .47, .42)); A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.72)); return m


def mats():
    if "m" not in _c:
        S = MT.simple
        _c["m"] = [M[k] for k in ("wall", "glass", "frame", "railg", "awning", "ac", "conc", "metal", "plant", "tank", "fabric")] + [bpy.data.materials["br_turf"], S("br_fwhite", (.55, .535, .49), .6, noise=.5), A.glow_material("br_flamp", CC, [(1, .74, .42), (1, .84, .62)], 60.0, .12),
            S("br_tileroof", (.36, .13, .07), .85, noise=.6, var=[(.38, .13, .065), (.30, .11, .06), (.42, .17, .09), (.26, .10, .06)]), S("br_fstone", (.30, .285, .265), .85, noise=.7), S("br_gold", (.80, .50, .10), .28, .85, noise=.2), S("br_fpaint", (.5, .5, .5), .5, noise=.35, var=[(.60, .04, .03), (.70, .48, .04), (.03, .22, .50), (.04, .38, .16), (.66, .20, .36), (.70, .69, .64), (.62, .26, .03), (.05, .42, .46), (.30, .08, .40), (.58, .50, .34)]),
            S("br_fdark", (.03, .03, .032), .5, noise=.3), S("br_redsoil", (.24, .10, .05), .95, noise=.7), S("br_fsand", (.52, .43, .31), .95, noise=.4), membrane(), mural_mat(), A.glow_material("br_fwarm", CC, [(1, .52, .19), (1, .60, .26)], 15.0, .10), S("br_hullwhite", (.66, .66, .64), .30, noise=.10), MT.stained_glass()]
    return _c["m"]


# ------------------------------------------------------------------ light town buildings, joined to quarters
def mural(k, s, x0, x1, y0, y1, a0, a1, z0, z1, i):
    """one of the eight paintings of countries/br/src/paint_murals.py on wall s of a block, a0..a1 along the wall; tone and u carry the place in the picture"""
    w = a1 - a0; h = min(z1 - z0, 2 * w); z1 = z0 + h; o = .035; P = {0: ((x0 + a0, y0 - o), (x0 + a1, y0 - o)), 1: ((x1 - a0, y1 + o), (x1 - a1, y1 + o)), 2: ((x0 - o, y1 - a0), (x0 - o, y1 - a1)), 3: ((x1 + o, y0 + a0), (x1 + o, y0 + a1))}[s]; c, r = i % 4, 1 - i // 4; f = h / (2 * w); lo = .5 * (1 - f) if i % 8 != 5 else .35 * (1 - f)
    k.add([(*P[0], z0), (*P[1], z0), (*P[1], z1), (*P[0], z1)], [[0, 1, 2, 3]], MURAL, tone=np.array([c + .003, c + .997, c + .997, c + .003]) / 4, u=np.array([r + lo + .002, r + lo + .002, r + lo + f - .002, r + lo + f - .002]) / 2)


def house_block(k, g, x0, x1, y0, y1, fl, style=None, shop=True):
    """light building in the frame of k. Every flat is its own: balcony rails, glazed-in balconies, washing, plants, chairs, shutters, awnings, air conditioners; shops below, a lived-in roof"""
    tone = g.random() * .999; t2 = (tone + g.uniform(.2, .8)) % .999; W, D = x1 - x0, y1 - y0; fh = g.uniform(2.95, 3.3); g0 = 4.0; H = g0 + fl * fh; st = style or g.choice(["varanda", "varanda", "varanda", "punched", "bands", "grid", "office"]); B = k.box; r = g.random; u_ = g.uniform
    B(x0 + .15, x1 - .15, y0 + .15, y1 - .15, .05, g0, CONC, 0, r()); B(x0, x1, y0, y1, g0 - .1, H, WALL, tone, r()); B(x0 - .12, x1 + .12, y0 - .12, y1 + .12, g0 - .35, g0 - .1, CONC, 0, .6)
    def side(s, u0, u1, w0, w1, z0, z1, m, t=0., q=.5):
        if s == 0: B(x0 + u0, x0 + u1, y0 - w1, y0 - w0, z0, z1, m, t, q)
        elif s == 1: B(x1 - u1, x1 - u0, y1 + w0, y1 + w1, z0, z1, m, t, q)
        elif s == 2: B(x0 - w1, x0 - w0, y1 - u1, y1 - u0, z0, z1, m, t, q)
        else: B(x1 + w0, x1 + w1, y0 + u0, y0 + u1, z0, z1, m, t, q)
    def ac(s, u, z): side(s, u, u + .74, .03, .45, z, z + .42, AC_, 0, r()); side(s, u + .3, u + .36, .0, .02, z - u_(.6, 1.8), z, DARK, 0, .5)
    def window(s, u, w, z, h=1.35):
        side(s, u - w / 2, u + w / 2, -.05, .03, z, z + h, GLASS, r() * .95, r()); side(s, u - w / 2 - .1, u + w / 2 + .1, 0, .15, z - .10, z, CONC, 0, .7); side(s, u - w / 2 - .07, u - w / 2, 0, .06, z, z + h, FRAME, 0, .3); side(s, u + w / 2, u + w / 2 + .07, 0, .06, z, z + h, FRAME, 0, .3); side(s, u - .03, u + .03, .02, .06, z, z + h, FRAME, 0, .3); side(s, u - w / 2 - .07, u + w / 2 + .07, 0, .08, z + h, z + h + .08, FRAME, 0, .3); q = r()
        if q < .28: side(s, u - w / 2, u + w / 2, .03, .07, z + h * u_(.2, .75), z + h, FRAME if r() < .7 else FABRIC, 0, r())
        elif q < .40: [side(s, *sorted((u + d_ * w / 2, u + d_ * (w / 2 + w * .48))), .06, .10, z, z + h, FABRIC, 0, tone) for d_ in (-1, 1)]
        elif q < .50: side(s, u - w / 2 - .15, u + w / 2 + .15, .03, .75, z + h + .02, z + h + .07, AWNING, 0, r())
        if r() < .30: ac(s, u - w * .4, z - .58)
        elif r() < .18: side(s, u - w * .4, u + w * .3, .05, .32, z - .02, z + u_(.15, .4), PLANT, 0, r())
        elif r() < .10: side(s, u - w * .4, u + w * u_(0, .4), .16, .19, z - .75, z - .02, FABRIC, 0, r())
    rail = g.choice(["wall", "bars", "glass", "half", "wall"]); blind = int(g.integers(2, 4)) if r() < .55 else -1; dish = lambda s, u, z: (side(s, u, u + .55, .35, .42, z, z + .55, WHITE, 0, .5), side(s, u + .24, u + .30, .0, .36, z + .22, z + .28, METAL))
    for s in range(4):
        ln = W if s < 2 else D; nb = max(1, int(ln / (3.1 if st != "office" else 1.9))); bw = ln / nb; bal = st == "varanda" and s < 2
        for u in (0, ln - .3): side(s, u, u + .3, 0, .08, g0, H, WALL if st != "office" else METAL, t2, .5)
        if s == blind:                                                                       # party wall: bathroom windows, pipes, now and then a painted wall
            if r() < .62: _c["mural"] = _c.get("mural", 0) + 1; w_ = min(ln * .80, H * .62); a_ = (ln - w_) * u_(.2, .8); mural(k, s, x0, x1, y0, y1, a_, a_ + w_, max(g0 + fh * .3, H - fh * .7 - 2 * w_), H - fh * .5, (_c["mural"] * 3) % 8); continue
            for u in (ln * .3, ln * .7):
                side(s, u + .9, u + 1.02, .0, .12, g0, H, METAL, 0, .5)
                for f in range(fl): side(s, u, u + .7, -.03, .04, g0 + f * fh + 1.4, g0 + f * fh + 2.1, GLASS, r() * .95, r()); (r() < .15) and ac(s, u + 1.3, g0 + f * fh + .9)
            continue
        side(s, ln * .5 + bw * .5 - .06, ln * .5 + bw * .5 + .06, 0, .13, g0, H, METAL, 0, .5)
        for f in range(fl):
            z = g0 + f * fh
            if st == "office":
                mech = f == fl // 2 and fl > 8; side(s, .3, ln - .3, .0, .14, z - .12, z + .12, METAL if f % 2 else CONC, 0, .4)
                for b in range(nb): side(s, b * bw + .05, (b + 1) * bw - .05, -.05, .04, z + .15, z + fh - .15, METAL if mech else GLASS, r() * .95, r() if r() < .5 else .5); side(s, b * bw - .04, b * bw + .04, 0, .22, z - .1, z + fh, METAL, 0, .3); (r() < .22 and not mech) and side(s, b * bw + .1, (b + 1) * bw - .1, .04, .06, z + fh * u_(.35, .8), z + fh - .2, WHITE, 0, r())
                continue
            if st == "bands":
                side(s, 0, ln, 0, .42, z - .15, z + .88, WALL, t2, .5); side(s, 0, ln, 0, .5, z + .88, z + .96, CONC, 0, .6)
                for b in range(nb):
                    a, own = b * bw, r(); side(s, a + .05, a + bw - .05, -.05, .03, z + .96, z + fh - .3, GLASS, r() * .95, r()); [side(s, a + q * bw / 3 - .03, a + q * bw / 3 + .03, .0, .08, z + .96, z + fh - .3, FRAME, 0, .3) for q in range(3)]
                    if own < .30: side(s, a + .08, a + bw - .08, .03, .07, z + fh - .3 - u_(.3, 1.3), z + fh - .3, FRAME if r() < .6 else FABRIC, 0, r())
                    elif own < .42: side(s, a + .05, a + bw - .05, .03, u_(.8, 1.3), z + fh - .36, z + fh - .30, AWNING, 0, r())
                    if r() < .34: side(s, a + .4, a + 1.15, .42, .86, z + .30, z + .72, AC_, 0, r())
                    elif r() < .25: side(s, a + .3, a + bw * .7, .14, .44, z + .96, z + 1.1 + .35 * r(), PLANT, 0, r())
                    elif r() < .12: side(s, a + .3, a + bw * .6, .50, .53, z + .25, z + .95, FABRIC, 0, r())
                continue
            if st == "grid":
                side(s, 0, ln, 0, .7, z - .1, z + .08, CONC, 0, .5)
                for b in range(nb):
                    a = b * bw; side(s, a - .07, a + .07, 0, .7, z, z + fh, WALL, t2, .5); side(s, a + .12, a + bw - .12, -.05, .03, z + .3, z + fh - .3, GLASS, r() * .95, r()); side(s, a + bw / 2 - .03, a + bw / 2 + .03, 0, .07, z + .3, z + fh - .3, FRAME, 0, .3)
                    if r() < .45: [side(s, a + .07, a + bw - .07, .45, .68, q, q + .04, CONC, 0, .6) for q in np.arange(z + 1.3, z + fh - .15, .30)]
                    elif r() < .3: ac(s, a + .4, z + .35)
                    elif r() < .3: side(s, a + .3, a + bw * .6, .3, .65, z + .08, z + .5 + .6 * r(), PLANT, 0, r())
                continue
            if not bal:
                for b in range(nb): (r() > .07) and window(s, (b + .5) * bw, bw * u_(.40, .55), z + .95)
                continue
            side(s, .1, ln - .1, 0, 1.35, z - .04, z + .13, CONC if r() < .2 else WALL, t2, .5)
            for b in range(nb):
                a, own = b * bw + (.1 if b == 0 else 0), r(); e = (b + 1) * bw - (.1 if b == nb - 1 else 0); m_ = (a + e) / 2
                if rail == "wall" or (rail == "half" and b % 2): side(s, a, e, 1.25, 1.35, z + .13, z + 1.02, WALL, tone if b % 2 else t2, own)
                elif rail == "glass": side(s, a + .04, e - .04, 1.30, 1.33, z + .18, z + .98, RAILG, 0, own); side(s, a, e, 1.27, 1.34, z + .98, z + 1.05, FRAME, 0, .3)
                else: side(s, a, e, 1.29, 1.34, z + .98, z + 1.04, METAL, 0, own); side(s, a, e, 1.29, 1.34, z + .22, z + .27, METAL, 0, own); [side(s, q, q + .03, 1.30, 1.33, z + .13, z + 1.0, METAL, 0, .5) for q in np.arange(a + .1, e, .30)]
                if b % 2 == 0 or own < .2: side(s, a - .07, a + .07, 0, 1.33, z, z + fh, WALL, tone, .5)
                if own < .24:                                                                # balcony glazed in by its owner
                    n_ = int(g.integers(3, 6)); w = (e - a) / n_; [(side(s, a + i * w + .03, a + (i + 1) * w - .03, 1.24, 1.28, z + 1.04, z + fh - .12, GLASS, r() * .95, r()), side(s, a + i * w - .025, a + i * w + .025, 1.22, 1.32, z + 1.0, z + fh - .05, FRAME, 0, own)) for i in range(n_)]
                    continue
                side(s, a + .28, e - .28, -.05, .03, z + .13, z + 2.4, GLASS, r() * .95, r()); side(s, m_ - .03, m_ + .03, .02, .07, z + .13, z + 2.4, FRAME, 0, own); side(s, a + .2, e - .2, 0, .08, z + 2.4, z + 2.48, FRAME, 0, own); q = r()
                if q < .20: side(s, a + .1, e - .1, .9, 1.45 + r() * .5, z + 2.45, z + 2.51, AWNING, 0, r())
                elif q < .34: side(s, a + .15, e - .15, 1.18, 1.21, z + fh - u_(.6, 1.7), z + fh - .1, FABRIC, 0, r())              # bamboo or canvas blind
                if r() < .34: c = a + .2 + r() * (bw - 1.2); side(s, c, c + u_(.5, .9), .95, 1.42 if rail == "bars" else 1.22, z + (.13 if r() < .4 else .95), z + 1.12 + .55 * r(), PLANT, 0, r())
                if r() < .24: c = a + .2 + r() * (bw - 1.6); side(s, c, c + u_(.5, 1.2), 1.36, 1.39, z + .3, z + 1.06, FABRIC, 0, r())
                if r() < .34: c = a + .3 + r() * (bw - 1.4); side(s, c, c + .5, .5, 1.0, z + .13, z + .55, FRAME, 0, r()); side(s, c, c + .5, .45, .52, z + .55, z + .98, FABRIC, 0, r())
                if r() < .32: side(s, a + .12, a + .88, .04, .42, z + 2.52, z + 2.88, AC_, 0, r())
                if r() < .07: dish(s, e - .8, z + 1.1)
        if shop:
            for b in range(max(1, int(ln / 3.6))):
                bs = ln / max(1, int(ln / 3.6)); u = (b + .5) * bs; q = r(); side(s, u - bs * .5 - .12, u - bs * .5 + .12, 0, .16, .05, g0 - .35, CONC if b % 2 else WALL, tone, .5)
                if q < .62:
                    side(s, u - bs * .42, u + bs * .42, -.2, .0, .45, 2.9, GLASS, .97 if r() < .5 else r() * .9, r()); side(s, u - .03, u + .03, 0, .05, .3, 2.9, FRAME, 0, .4); side(s, u - bs * .44, u + bs * .44, 0, .14, 2.95, 3.6, [PAINT, FABRIC, WHITE][g.integers(3)], 0, r()); side(s, u - bs * .3, u + bs * u_(0, .3), .14, .17, 3.12, 3.42, WHITE if r() < .6 else PAINT, 0, r())
                    if r() < .5: side(s, u - bs * .42, u + bs * .42, .05, u_(1.2, 2.0), 2.82, 2.90, AWNING if r() < .5 else FABRIC, 0, r())
                    if r() < .3: side(s, u + bs * .1, u + bs * .17, .14, .9, 3.0, 3.9, PAINT, 0, r())
                    if r() < .4: [side(s, u + v, u + v + .55, .9, 1.45, .05, .5 + .35 * r(), [FABRIC, PLANT, PAINT, FRAME][g.integers(4)], 0, r()) for v in np.arange(-bs * .38, bs * .25, .85)]
                elif q < .82: side(s, u - bs * .42, u + bs * .42, -.02, .05, .05, 3.0, METAL, 0, r()); (r() < .6) and side(s, u - bs * .3, u + bs * .25, .05, .06, .5, 1.9, PAINT, 0, r()); side(s, u - bs * .44, u + bs * .44, 0, .2, 3.0, 3.4, METAL, 0, r())
                else: side(s, u - 1, u + 1, -.02, .04, .05, 2.9, GLASS, r() * .95, r()); side(s, u - 1.3, u + 1.3, 0, 1.2, 2.95, 3.12, CONC, 0, r()); [side(s, u + v, u + v + .55, .3, .9, .05, u_(.9, 1.6), PLANT, 0, r()) for v in (-1.9, 1.35)]
    # the roof: parapet, lift house with ladder, a flat on top, big water tanks on stilts, fans, ducts, solar panels, pool, washing, aerials
    for q in ((x0, x1, y0, y0 + .2), (x0, x1, y1 - .2, y1), (x0, x0 + .2, y0, y1), (x1 - .2, x1, y0, y1)): B(*q, H, H + .95, WALL, tone, .5)
    for q in ((x0 - .06, x1 + .06, y0 - .06, y0 + .26), (x0 - .06, x1 + .06, y1 - .26, y1 + .06), (x0 - .06, x0 + .26, y0, y1), (x1 - .26, x1 + .06, y0, y1)): B(*q, H + .95, H + 1.03, CONC, 0, .5)
    B(x0 + .2, x1 - .2, y0 + .2, y1 - .2, H, H + .03, [CONC, TILE, METAL, CONC][g.integers(4)], 0, r()); px, py = u_(x0 + 1, max(x0 + 1.1, x1 - 6)), u_(y0 + 1, max(y0 + 1.1, y1 - 6)); h = u_(2.6, 3.6); lx, ly = min(5.2, W * .45), min(4.4, D * .45); B(px, px + lx, py, py + ly, H, H + h, WALL, t2, r()); B(px - .2, px + lx + .2, py - .2, py + ly + .2, H + h, H + h + .15, CONC, 0, r()); B(px + .6, px + 1.5, py - .04, py, H + .1, H + 2.1, METAL, 0, r()); B(px + 2.2, px + 3.2, py - .04, py, H + 1.2, H + 2.0, GLASS, r() * .95, r()); [B(px + lx + .05, px + lx + .1, py + .5 + q, py + .55 + q, H, H + h + .8, METAL) for q in (0, .45)]
    for q in range(int(g.integers(1, 4))): a, b = px + .3 + q * 1.5, py + .5; B(a, a + 1.25, b, b + 1.25, H + h + .5, H + h + 1.7, TANK, 0, r()); [B(a + d_, a + d_ + .1, b + .5, b + .6, H + h + .1, H + h + .5, METAL) for d_ in (.1, 1.05)]
    if W > 11 and D > 9 and r() < .6: a, b = x0 + 1.4, x0 + W * .55; c, e = y1 - min(6.5, D * .4), y1 - 1.6; B(a, b, c, e, H, H + 2.8, WALL if r() < .5 else FABRIC, tone, r()); B(a - .8, b + .3, c - 1.6, e + .2, H + 2.8, H + 2.95, CONC, 0, .5); [B(q, q + 1.5, c - .05, c, H + .15, H + 2.3, GLASS, r() * .95, r()) for q in np.arange(a + .4, b - 1.4, 1.9)]; [B(q, q + .8, c - 2.6, c - 2.0, H, H + u_(.6, 1.5), PLANT, 0, r()) for q in np.arange(a, b - .5, 1.3)]
    for _ in range(int(W * D / 26) + 2):
        a, b = u_(x0 + .6, x1 - 2.2), u_(y0 + .6, y1 - 2.0); q = r()
        if q < .35: B(a, a + .95, b, b + .5, H + .12, H + .95, AC_, 0, r()); B(a - .02, a + .97, b + .1, b + .4, H, H + .12, CONC)
        elif q < .47: c = u_(2, 5); B(a, min(a + c, x1 - .4), b, b + .45, H + .3, H + .7, METAL, 0, r())
        elif q < .58: [B(a + i * 1.1, a + i * 1.1 + 1.0, b, b + 1.6, H + .35, H + .42, GLASS, .3, .3) for i in range(2)]
        elif q < .70: c = min(3.4, x1 - .4 - a); [B(d_, d_ + .05, b, b + .05, H, H + 1.9, METAL) for d_ in (a, a + c)]; d_ = a + .1; [B(a + i * .62, a + i * .62 + u_(.35, .58), b + .01, b + .04, H + u_(.8, 1.2), H + 1.86, FABRIC, 0, r()) for i in range(int(c / .62))]
        elif q < .80: B(a, a + .7, b, b + .7, H, H + u_(.7, 1.7), PLANT, 0, r())
        elif q < .90: B(a, a + 1.3, b, b + 1.3, H + .35, H + 1.6, TANK, 0, r())
        else: B(a, a + 1.8, b, b + .6, H + .1, H + .4, FABRIC, 0, r()); B(a, a + 1.9, b + 1, b + 1.1, H + 2.1, H + 2.16, AWNING, 0, r())
    if r() < .30 and W > 13: a, b = x1 - 7.0, y0 + 1.4; B(a, a + 5.6, b, b + 3.0, H, H + .5, WHITE); B(a + .25, a + 5.35, b + .25, b + 2.75, H + .46, H + .52, LAMP if False else GLASS, .3, .93); [B(a + i * 1.1, a + i * 1.1 + .6, b + 3.3, b + 5.0, H + .2, H + .3, FABRIC, 0, r()) for i in range(5)]
    for _ in range(int(g.integers(1, 5))): a, b, c = u_(x0 + 1, x1 - 1), u_(y0 + 1, y1 - 1), u_(2.5, 7); B(a - .03, a + .03, b - .03, b + .03, H, H + c, METAL); [B(a - d_, a + d_, b - .015, b + .015, H + c - .3 - i * .35, H + c - .27 - i * .35, METAL) for i, d_ in enumerate((.35, .5, .65))]
    if fl > 11: a, b = px + lx / 2, py + ly / 2; [B(a + i * .4 - .04, a + i * .4 + .04, b - .04, b + .04, H + h, H + h + 9, METAL) for i in (-1, 1)]; [B(a - .4, a + .4, b - .03, b + .03, H + h + q, H + h + q + .06, METAL) for q in np.arange(1, 9, 1.0)]; B(a - .16, a + .16, b - .16, b + .16, H + h + 9, H + h + 9.3, LAMP, 0, .1)
    return H


def sobrado(k, g, x0, x1, y0, y1, fl):
    """old two-storey town house: bright front, tall shuttered doors, stucco bands, tiled roof"""
    B = k.box; q = g.random(); q2 = g.random(); H = .4 + fl * 4.0; W = x1 - x0; B(x0, x1, y0, y1, 0, H, PAINT, 0, q); n = max(2, int(W / 2.0)); bw = W / n
    for ys, sd in ((y0, -1), (y1, 1)):
        a = lambda d0, d1: (ys + d0, ys + d1) if sd > 0 else (ys - d1, ys - d0)
        for f in range(fl):
            z = .4 + f * 4.0; B(x0 - .05, x1 + .05, *a(0, .14), z - .16, z + .06, WHITE)
            for i in range(n):
                u = x0 + (i + .5) * bw; B(u - .62, u + .62, *a(0, .06), z + .06, z + 2.95, WHITE); B(u - .46, u + .46, *a(.06, .10), z + .10, z + 2.75, GLASS if g.random() < .4 else PAINT, g.random(), q2 if g.random() < .8 else g.random())
                if f: B(u - .75, u + .75, *a(0, .6), z - .02, z + .08, WHITE); B(u - .75, u + .75, *a(.56, .60), z + .08, z + .95, DARK)
        B(x0 - .1, x1 + .1, *a(0, .3), H - .3, H + .05, WHITE)
    k.at_save = (k.o, k.c, k.s); k.gable(y0, y1, 0, 0, 0, 0, WALL, TILE) if False else None; ym = (y0 + y1) / 2; h = (y1 - y0) * .22
    for ys, s_ in ((y0 - .5, 1), (y1 + .5, -1)): v = [(x0 - .1, ys, H), (x1 + .1, ys, H), (x1 + .1, ym, H + h), (x0 - .1, ym, H + h)]; k.add(v if s_ > 0 else v[::-1], [[0, 1, 2, 3]], TILE, tone=0, rnd=q2)
    for xs, f in ((x0, [[0, 2, 1]]), (x1, [[0, 1, 2]])): k.add([(xs, y0, H), (xs, y1, H), (xs, ym, H + h)], f, PAINT, rnd=q)
    return H


PLAN = [("mid", 46, 32)] * 3 + [("mid", 34, 26)] * 3 + [("mid", 24, 20)] * 3 + [("mid", 30, 15)] * 3 + [("mid", 17, 16)] * 4 + [("old", 36, 24)] * 2 + [("old", 24, 20)] * 2 + [("old", 30, 13)] * 2 + [("old", 14, 13)] * 2 + [("tower", 26, 26), ("tower", 20, 19), ("tower", 17, 16), ("tower", 17, 16), ("tower", 24, 15), ("tower", 16, 15)] + [("park", 26, 22), ("park", 18, 16)] + [("villa", 14, 13)] * 5


def villa(k, g, i):
    """house on a slope: deep footing, terrace with pool, veranda, tiled hip roof, garden wall"""
    B = k.box; q = g.random(); B(-7, 7, -6.5, 6.5, -9, .15, STONE, 0, q); w, d, n = g.uniform(4, 5), 3.4, int(g.choice([1, 2, 2, 3])); y0 = -.6; H = .2 + 3.1 * n; B(-w, w, y0, y0 + 2 * d - .6, .15, H, PAINT if i % 2 else WHITE, 0, q)
    for f in range(n):
        z = .2 + f * 3.1
        for x in np.arange(-w + 1.1, w - .6, 2.1): B(x - .6, x + .6, y0 - .06, y0, z + (.1 if f == 0 else .8), z + 2.4, GLASS, g.random() * .999, g.random()); B(x - .6, x + .6, y0 + 2 * d - .6, y0 + 2 * d - .54, z + .9, z + 2.4, GLASS, g.random() * .999, g.random())
        for sd in (-1, 1): B(*sorted((sd * w, sd * (w + .06))), y0 + 1.5, y0 + 2.7, z + .9, z + 2.4, GLASS, g.random() * .999, g.random())
        B(-w - .1, w + .1, y0 - 1.6, y0, z - .14, z, CONC); B(-w - .1, w + .1, y0 - 1.6, y0 - 1.54, z, z + .9, RAILG if f else CONC)
    for x in (-w, 0, w): B(x - .12, x + .12, y0 - 1.6, y0 - 1.36, .15, H, WHITE)
    a, b, c_, e = -w - .7, w + .7, y0 - 2.2, y0 + 2 * d; h = 2.0; V = np.array([(a, c_, H), (b, c_, H), (b, e, H), (a, e, H), (a + 2.8, (c_ + e) / 2, H + h), (b - 2.8, (c_ + e) / 2, H + h)]); k.add(V, [[0, 1, 5, 4], [2, 3, 4, 5], [3, 2, 1, 0]], TILE, rnd=q); k.add(V, [[1, 2, 5], [3, 0, 4]], TILE, rnd=q)
    if g.random() < .7: B(-5.6, .2, -5.9, -3.2, .15, .30, WHITE); B(-5.3, -.1, -5.6, -3.5, .28, .32, GLASS, .3, .3)
    for x in (-6.9, 6.8): B(x, x + .12, -6.4, 6.4, .15, 1.6, WHITE)
    B(-6.9, 6.9, -6.45, -6.33, .15, .9, RAILG); B(3.2, 4.4, 4.2, 5.4, H + .3, H + 1.6, TANK); B(2, 6, -5.6, -3.0, .16, .20, LAWN); [B(x, x + .9, 5.4, 6.2, .15, g.uniform(.8, 1.7), PLANT, 0, g.random()) for x in np.arange(-6, 5.5, 1.1)]


def quarters():
    """collection of joined city quarters; spec: (W, D, kind, tree spots, car spots)"""
    c = bpy.data.collections.new("br_src_quarter"); c.use_fake_user = True; g = np.random.default_rng(61); spec = []
    for i, (kind, W, D) in enumerate(PLAN):
        k = K.Kit(); B = k.box; w, d = W / 2, D / 2; B(-w, w, -d, d, -4.0, .16, CONC, 0, g.random()); B(-w + .3, w - .3, -d + .3, d - .3, .16, .18, STONE if kind != "park" else LAWN, 0, .5); tr, top = [], .18
        if kind == "mid":
            m = 2.6 if D > 18 else 1.7; nx = max(1, round((W - 2 * m) / 13)); xs = np.linspace(-w + m, w - m, nx + 1); two = D > 28
            for j in range(nx):
                for (a, b) in (((-d + m, -d + m + 11.4), (d - m - 11.4, d - m)) if two else ((-d + m, d - m),)): gp = g.uniform(0, .9); house_block(k, g, xs[j] + .1, xs[j + 1] - .1 - gp, a + g.uniform(0, .5), b - g.uniform(0, .5), int(g.integers(4, 15 if W > 30 else 11)))
            if two: B(-w + m, w - m, -.9, .9, .18, .24, LAWN)
        elif kind == "old":
            m = 2.2 if D > 16 else 1.5; x = -w + m
            while x < w - m - 4.5: a = min(g.uniform(5.5, 9), w - m - x); two = D > 22; [sobrado(k, g, x, x + a - .05, *q, int(g.choice([2, 2, 3, 2, 3]))) for q in (((-d + m, -.9), (.9, d - m)) if two else ((-d + m, d - m),))]; x += a
        elif kind == "tower":
            n = [15, 19, 23, 27, 17][i % 5]; p_, q_ = w - 1.6, d - 1.6; z_ = .78 if W > 19 else .93; house_block(k, g, -p_, p_, -q_, q_, 3, "office"); st = ["office", "grid", "bands", "varanda", "grid"][i % 5]; k2o = k.o; k.o = (0, 0, 13.6 - 4.0 + .2); house_block(k, g, -p_ * z_, p_ * z_, -q_ * z_, q_ * z_, n, st, False); k.o = k2o; H = 14 + n * 3.1; B(-3.5, 3.5, -3.5, 3.5, H, H + 5, CONC); B(-.12, .12, -.12, .12, H + 5, H + 17, METAL); B(-.3, .3, -.3, .3, H + 16.6, H + 17.2, LAMP, 0, .9)
        elif kind == "villa": villa(k, g, i)
        else:
            for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)): B(*(sorted((a * 2, a * w)) if a else (-1.1, 1.1)), *(sorted((b * 2, b * d)) if b else (-1.1, 1.1)), .18, .21, SAND_)
            k.lathe([(3.2, .1), (3.2, .75), (2.8, .75), (2.8, .3)], STONE, seg=24); k.lathe([(.5, .2), (.35, 1.6), (1.3, 1.9), (1.25, 2.0), (.2, 1.95), (.15, 3.0), (0, 3.1)], WHITE, seg=16); k.lathe([(2.8, .60), (0, .62)], GLASS, seg=24, tone=.3)
            for q in range(8): a = q * math.pi / 4 + .39; ox, oy = 5.4 * math.cos(a), 5.4 * math.sin(a); B(ox - .8, ox + .8, oy - .25, oy + .25, .5, .58, FRAME, 0, .3); B(ox - .8, ox + .8, oy + .2, oy + .26, .58, 1.0, FRAME, 0, .3)
            tr += [(a * (w - 4), b * (d - 4)) for a in (-1, -.35, .35, 1) for b in (-1, 1)]
        for a in (() if kind == "villa" else np.arange(-w + 4, w - 3, 7.5)):                                                                # pavement: bins, signs, stands, planters
            for b in (-d + 1.0, d - 1.0):
                q = g.random()
                if q < .30: tr.append((a, b))
                elif q < .42: B(a - 1.1, a + 1.1, b - .6, b + .6, .18, 2.5, PAINT, 0, g.random()); B(a - 1.6, a + 1.6, b - 1.0, b + 1.0, 2.5, 2.62, METAL)
                elif q < .55: B(a - .25, a + .25, b - .2, b + .2, .18, 1.1, PAINT, 0, .62)
                elif q < .68: B(a - .03, a + .03, b - .03, b + .03, .18, 2.9, METAL); B(a - .4, a + .4, b - .04, b + .04, 2.2, 2.9, PAINT, 0, g.random())
                elif q < .78: B(a - .9, a + .9, b - .35, b + .35, .18, .6, STONE); B(a - .8, a + .8, b - .3, b + .3, .6, 1.0, PLANT, 0, g.random())
                else: B(a - .09, a + .09, b - .09, b + .09, .18, 8.5, STONE); B(a - .9, a + .9, b - .06, b + .06, 7.9, 8.05, FRAME, 0, .3); B(a + .15, a + .7, b - .25, b + .25, 6.4, 7.3, METAL)
        k.build(f"br_quarter_{i:02d}", mats(), c); spec.append((W, D, kind, tr))
    print("[br] quarter tris", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in c.objects)); return c, spec


def ok_city(x, y):
    e = T.edge_dist(x, y); return (T.shore(x, y)[0] > 13) & (e > 9) & (np.hypot(x, y) < 1193) & (SL(x, y) < .34) & (hz(x, y) < 11) & (T.L.road(x, y) > .9) & (T._lg(x, y) > 9) & plain(x, y) & (np.hypot(x - T.FAV2[0], y - T.FAV2[1]) > 72)


def ok_hill(x, y):
    m = (T.shore(x, y)[0] > 16) & (T.edge_dist(x, y) > 9) & (np.hypot(x, y) < 1190) & (SL(x, y) < .72) & (T.L.road(x, y) > .9) & (T.L.river(x, y) > 9) & (T._lg(x, y) > 13) & (y > 380) & (np.hypot(x - T.FAV2[0], y - T.FAV2[1]) > 78) & (np.hypot(x - T.FAVELA[0], y - T.FAVELA[1]) > 96) & (np.hypot(x - 85, y - 806) > 95)
    for a, b, r in ((-62, 498, 27), (98, 505, 23), (-118, 508, 24), (66, 418, 10), (128, 492, 12), (-158, 541, 17), (30, 1040, 26)): m &= np.hypot(x - a, y - b) > r
    m &= cog_d(x, y) > 10; return m & ~((T.shore(x, y)[0] < 150) & (y > 548) & (y < 906) & (x < 0))


def plan_city():
    """where every quarter and villa stands; runs before the forest is planted, so the trees keep clear"""
    rng = np.random.default_rng(515); spec = PLAN; taken = list(KEEP); out = []; ix = lambda k: [i for i, s in enumerate(spec) if s[0] == k]; big, old, tow, prk, vil = (ix(k) for k in ("mid", "old", "tower", "park", "villa"))
    def kinds(x, y):
        """old town round the arches, towers in the centre, blocks elsewhere; large plots first"""
        lapa = math.exp(-((x - 70) / 46)**2 - ((y - 1000) / 60)**2); cen = math.exp(-((x - 165) / 85)**4 - ((y - 1072) / 60)**4); q = rng.random()
        if 78 < x < 335 and min(abs(y - 1080 - .139 * (x - 150)), abs(y - 1004 - .139 * (x - 150))) < 15: L_ = [int(i) for i in rng.permutation(prk + prk + old)]; return L_          # two long gaps in the line of the evening sun: squares and low old houses, light reaches the ground
        a = old if q < .85 * lapa else tow if q < .85 * lapa + .62 * cen else prk + big if q > .90 else big; L_ = [int(i) for i in rng.permutation(a)]; L_.sort(key=lambda i: -spec[i][1] * spec[i][2] + rng.uniform(0, 260)); return L_ + ([i for i in big if spec[i][1] < 31] if a is not big else [])
    def put(x, y, a, i): k, W, D = spec[i]; taken.append((x, y, a, W, D)); u, v = np.meshgrid(np.linspace(-W / 2, W / 2, 4), np.linspace(-D / 2, D / 2, 4)); z = float(hz(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)).max()) + .02; out.append((x, y, z, a, i))
    def along(R, choose, ok, gap):
        q = K.resample(K.road_line(T.L, R), 4.0); n = K.side_of(q); t = np.arctan2(*np.gradient(q[:, :2], axis=0).T[::-1])
        for sd in (1, -1):
            for j in range(len(q)):
                for i in choose(q[j, 0], q[j, 1]):
                    k, W, D = spec[i]; off = R["w"] + gap + D / 2; x, y = q[j, :2] + n[j] * off * sd; a = t[j] + (math.pi if sd > 0 else 0)
                    if K.fits(x, y, a, W, D, taken, ok): put(x, y, a, i); break
    for R in sorted(T.ROADS, key=lambda r: -r["w"]):
        if R["n"] not in ("serra", "mirante"): along(R, kinds, ok_city, 1.7)
    N_ = 9000; X, Y = rng.uniform(-160, 440, N_), rng.uniform(560, 1193, N_); k = ok_city(X, Y); X, Y = X[k], Y[k]          # the ground between, lined up with the nearest neighbour
    for x, y in zip(X, Y):
        nb = min(taken[len(KEEP):], key=lambda q: math.hypot(x - q[0], y - q[1])) if len(taken) > len(KEEP) else (0, 0, 0)
        for i in kinds(x, y):
            k, W, D = spec[i]
            if K.fits(x, y, nb[2], W + 2.4, D + 2.4, taken, ok_city, 4): put(x, y, nb[2], i); break
    for R in T.ROADS: along(R, lambda x, y: [int(rng.choice(vil))] if rng.random() < .62 else [], ok_hill, 2.2)          # villas up the hillside roads, second row behind them
    for R in T.ROADS:
        if R["n"] in ("sul", "norte", "teresa", "mirante"): along(R, lambda x, y: [int(rng.choice(vil))] if rng.random() < .55 else [], ok_hill, 20.0)
    d = np.full(HR.z.shape, 60.0); X, Y, *_ = raster_grid(st=1.5)
    for x, y, a, W, D in taken[len(KEEP):]: m = (np.abs(X - x) < 60) & (np.abs(Y - y) < 60); u, v = (X[m] - x) * math.cos(a) + (Y[m] - y) * math.sin(a), -(X[m] - x) * math.sin(a) + (Y[m] - y) * math.cos(a); d[m] = np.minimum(d[m], np.maximum(np.abs(u) - W / 2, np.abs(v) - D / 2))
    globals()["PLOT"] = Raster(d, HR.x0, HR.y0, 1.5); _c["out"], _c["taken"] = out, taken; print("[br] planned plots", {k: sum(spec[o[4]][0] == k for o in out) for k in ("mid", "old", "tower", "park", "villa")}); return out


def city(rng):
    c, spec = quarters(); out, taken = _c["out"], _c["taken"]
    P = np.array(out); A.scatter("br_city", MAIN, c, P[:, :3], P[:, 3], np.ones(len(P)), P[:, 4].astype(int)); _c["city"] = P; print("[br] city quarters", len(P))
    tr = [(x + a * math.cos(an) - b * math.sin(an), y + a * math.sin(an) + b * math.cos(an), z + .15) for x, y, z, an, i in out for a, b in spec[int(i)][3]]; tr = np.array(tr); A.scatter("br_city_trees", MAIN, can["WS_TROPTREE"], tr, rng.uniform(0, 6.28, len(tr)), rng.uniform(.26, .42, len(tr)), rng.integers(0, 7, len(tr))); print("[br] street trees", len(tr))
    pc = []                                                                                 # parked cars along the kerbs of the quarters
    for x, y, z, an, i in out:
        W, D, kd = spec[int(i)][:3]
        for sd in (() if kd == "villa" else (-1, 1)):
            for a in np.arange(-W / 2 + 3, W / 2 - 2, 5.4):
                b = sd * (D / 2 + 1.15); p = (x + a * math.cos(an) - b * math.sin(an), y + a * math.sin(an) + b * math.cos(an))
                if rng.random() < .62: pc.append((*p, an + math.pi / 2 + (math.pi if sd > 0 else 0)))
    pc = np.array(pc); k = (T.L.road(pc[:, 0], pc[:, 1]) > .2) & (T.shore(pc[:, 0], pc[:, 1])[0] > 12); pc = pc[k]; k = [i for i in range(len(pc)) if K.fits(*pc[i], 1.6, 4, [q for q in taken if math.hypot(q[0] - pc[i][0], q[1] - pc[i][1]) < 40], lambda a, b: np.ones(np.shape(a), bool), 2)]; pc = pc[k]; A.scatter("br_parked", MAIN, cars, np.c_[pc[:, :2], hz(pc[:, 0], pc[:, 1]) + .03], pc[:, 2], np.ones(len(pc)), rng.integers(0, 6, len(pc))); print("[br] parked cars", len(pc))
    n = 0
    for j in [q for q in rng.permutation(len(out)) if spec[int(out[q][4])][2] != "villa"][:80]:                                                 # people on the pavements and in the squares
        x, y, z, an, i = out[j]; W, D, kd, _ = spec[int(i)]
        if kd == "park": grp("plaza", (x, y, z + .2), math.degrees(-an), kind="br", lod=2, coll=MAIN, seed=int(j)); n += 1
        elif W > 15: b = -D / 2 + 1.5; grp("street", (x - b * math.sin(an), y + b * math.cos(an), z + .18), 90 - math.degrees(an), kind="br", lod=2, coll=MAIN, seed=int(j), scale=min(.95, max(.5, W / 38)), fit=lambda x, y: hz(x, y) + .18); n += 1
    print("[br] street groups", n)


# ------------------------------------------------------------------ Lapa, steps, cathedral, Gloria
def lapa(rng):
    k = K.Kit(); y0, y1 = 957.0, 1084.0; zb = 2.6; zt = 20.0; k.at((70, y0, 0), math.pi / 2); L_ = y1 - y0; k.arcade(0, L_, -1.5, 1.5, zb, 11.6, 30, 8.6, WHITE, .30); k.box(0, L_, -1.75, 1.75, 11.3, 11.75, WHITE); k.arcade(0, L_, -1.35, 1.35, 11.7, zt - .6, 30, 15.4, WHITE, .32); k.box(0, L_, -1.8, 1.8, zt - .75, zt - .15, WHITE)
    for sd in (-1, 1): k.box(-26, L_ + 14, sd * 1.72 - .06, sd * 1.72 + .06, zt - .15, zt + .75, WHITE); k.box(-26, L_ + 14, sd * .55 - .05, sd * .55 + .05, zt - .12, zt + .02, METAL)
    k.box(L_ - 1, L_ + 16, -4.5, 4.5, 2, zt - .15, WALL, .2); k.box(L_ + 2, L_ + 15, -4.2, 4.2, zt - .15, zt + 4.2, WALL, .6); k.box(L_ + 1.6, L_ + 15.4, -5, 5, zt + 4.2, zt + 4.5, TILE)          # tram station
    # steps: 125 tiled risers between two house rows
    n = 62; a0, a1 = np.array([61.5, 968.0]), np.array([66.0, 940.0]); d = a1 - a0; ln = np.linalg.norm(d); an = math.atan2(d[1], d[0]); k.at((a0[0], a0[1], 0), an); z0, z1 = h1(*a0), h1(*a1) + .1
    for i in range(n):
        x = ln * i / n; z = z0 + (z1 - z0) * (i + 1) / n; k.box(x, x + ln / n + .02, -2.4, 2.4, z - 2.5, z - .02, STONE); k.box(x - .02, x, -2.4, 2.4, z - (z1 - z0) / n - .02, z, PAINT, 0, [.15, .15, .35, .25, .15, .75][i % 6]); k.box(x - .03, x + ln / n, -2.4, 2.4, z - .03, z, PAINT if i % 9 == 0 else STONE, 0, .15)
        for sd in (-1, 1): k.box(x, x + ln / n + .02, sd * 2.75 - .35, sd * 2.75 + .35, z - 2.5, z + .55, PAINT, 0, .05)
        for sd in (-1, 1):
            for q in range(2): u = rng.uniform(x, x + ln / n - .2); k.box(u, u + .22, sd * 2.4 - .012, sd * 2.4 + .012, z + .08 + q * .22, z + .28 + q * .22, PAINT, 0, rng.random())
    for sd in (-1, 1):
        x = .5
        while x < ln - 5: w = rng.uniform(5, 7.5); z = z0 + (z1 - z0) * x / ln; k.o = (a0[0], a0[1], z - .6); sobrado(k, rng, x, x + w, *((3.2, 10.5) if sd > 0 else (-10.5, -3.2)), 2); x += w + .1
    # cathedral: ribbed concrete cone, four glass strips up to a cross of light
    k.at((*CATH, h1(*CATH) + .1)); t = np.linspace(0, 1, 21); pr = [(32 - 21.5 * q**1.15, 45 * q) for q in t]; k.lathe([(37, -.6), (37, .25), (32, .25)], STONE, seg=48); k.lathe([(32, -.5), *pr, (10, 45.6), (0, 45.6)], CONC, seg=64, tone=0, rnd=.35)
    for i in range(64):
        a = i / 64 * 2 * math.pi; q8 = (i % 16) in (0, 1, 15)
        k.at((*CATH, h1(*CATH) + .1), a)
        for j in range(20):
            (r0, za), (r1, zb_) = pr[j], pr[j + 1]
            if q8: v = np.array([(r0 + .25, -1.55, za), (r0 + .25, 1.55, za), (r1 + .25, 1.55 * r1 / r0, zb_), (r1 + .25, -1.55 * r1 / r0, zb_)]); (k.add(v, [[0, 1, 2, 3]], STAINED, tone=np.array([za, za, zb_, zb_]) / 50, rnd=i / 64 + .01, u=np.array([-1.55, 1.55, 1.55 * r1 / r0, -1.55 * r1 / r0])) if i % 16 == 0 else None)
            else: v = np.array([(r0 - .4, -.28, za), (r0 + 1.0, -.28, za), (r0 + 1.0, .28, za), (r0 - .4, .28, za), (r1 - .4, -.22, zb_), (r1 + .9, -.22, zb_), (r1 + .9, .22, zb_), (r1 - .4, .22, zb_)]); k.add(v, K._BF[2:], CONC, rnd=.6); k.box(r1 + .1, r1 + .75, -1.0 * r1 / 32 * 1.5, 1.0 * r1 / 32 * 1.5, zb_ - .35, zb_, CONC, 0, .4)
    k.at((*CATH, h1(*CATH) + .1)); [k.box(*q, 45.6, 46.4, GLASS, .97, .2) for q in ((-10, 10, -1.5, 1.5), (-1.5, 1.5, -10, 10))]; k.box(24, 28, 22, 26, 0, 26, CONC); k.box(25.4, 26.6, 23.4, 24.6, 26, 33, CONC)
    # Gloria: white octagonal church with a tower on its hill
    z = h1(30, 1040); k.at((30, 1040, z), R_(40)); k.box(-9, 9, -13, 13, -4, .3, STONE); k.lathe([(6, 0), (6, 8), (6.4, 8), (6.4, 8.4), (0, 11.5)], WHITE, (0, 3), 8, math.pi / 8, 2 * math.pi + math.pi / 8); k.box(-2.4, 2.4, -7.2, -2.6, 0, 14, WHITE); k.box(-2.7, 2.7, -7.5, -2.3, 13.7, 14.1, STONE); k.lathe([(2.6, 14.1), (2.4, 15.4), (1.5, 17), (.3, 18), (.05, 20.5)], WHITE, (0, -4.9), 16, smooth=True)
    for q in range(8): a = q * math.pi / 4; k.at((30 + 3 * math.sin(-R_(40)), 1040 + 3 * math.cos(R_(40)), z), R_(40) + a); k.box(5.45, 5.75, -.6, .6, 2.6, 5.4, GLASS, .9, .3); k.box(5.45, 5.65, -.95, .95, 2.3, 5.8, STONE)
    k.at((30, 1040, z), R_(40)); k.box(-1.0, 1.0, -7.26, -7.15, .3, 3.6, FRAME, 0, .3); k.box(-.7, .7, -7.26, -7.15, 9.6, 12.2, DARK)
    for i in range(22): a = i / 22 * 2 * math.pi; k.box(9 * math.cos(a) * 1.0 - .2, 9 * math.cos(a) + .2, 13 * math.sin(a) - .2, 13 * math.sin(a) + .2, .3, 1.3, WHITE)
    k.build("br_lapa", mats(), MAIN)
    # the yellow tram on the arches: open benches, passengers, one going each way
    t = K.Kit(); t.box(-1.05, 1.05, -4.0, 4.0, .45, .75, DARK); t.box(-1.15, 1.15, -4.3, 4.3, .75, 1.0, PAINT, 0, .15); t.box(-1.25, 1.25, -4.4, 4.4, 2.75, 2.95, PAINT, 0, .15); t.box(-.9, .9, -4.2, 4.2, 2.95, 3.1, WHITE)
    for y in (-4.25, 4.15): t.box(-1.15, 1.15, y, y + .1, 1.0, 1.75, PAINT, 0, .15); t.box(-.3, .3, y - .03, y + .13, 1.15, 1.45, LAMP)
    for y in np.arange(-3.6, 3.9, .9):
        for x in (-1.1, 1.1): t.box(x - .04, x + .04, y - .04, y + .04, 1, 2.75, PAINT, 0, .15)
        t.box(-1, 1, y - .2, y + .2, 1.35, 1.42, FRAME, 0, .3); t.box(-1, 1, y - .24, y - .2, 1.42, 1.9, FRAME, 0, .3)
        for x in (-.7, 0, .7):
            if rng.random() < .85: q = rng.random(); t.lathe([(.0, 1.42), (.20, 1.45), (.22, 1.75), (.17, 1.98), (.06, 2.03)], FABRIC, (x, y), 8, smooth=True, rnd=q); v, f = A.sphere(8, 6); t.add(v * [.10, .11, .13] + [x, y, 2.18], f, FRAME, True, rnd=.55)
    for y in (-2.2, 2.2):
        for x in (-.55, .55): t.at((x, y, .32), 0); t.lathe([(0, -.3), (.3, -.3), (.3, .3), (0, .3)], METAL, seg=12)
    ts = bpy.data.collections.new("br_src_tram"); ts.use_fake_user = True; t.build("br_tram", mats(), ts)
    for i, (sd, f0) in enumerate(((-1, 1), (1, 620))):
        e = bpy.data.objects.new(f"br_tram_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = ts; MAIN.objects.link(e)
        for f in range(1, 1802, 30): u = ((f - 1 + f0) / 900) % 2; u = 2 - u if u > 1 else u; e.location = (70, y0 - 14 + (L_ + 14) * u, zt); e.keyframe_insert("location", frame=f)
        for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            for q in fc.keyframe_points: q.interpolation = "LINEAR"
        if i == 0: break
    f = lambda x, y: h1(x, y) + .04
    for nm, p, hd, s in (("market", (84, 1006), 0, 1), ("plaza", (56, 1022), 0, 2), ("market", (57, 994), 90, 3), ("cafe", (85, 1040), 0, 4), ("plaza", (150, 1006), 0, 5), ("queue", (112, 1046), 90, 6), ("audience", (61.6, 973), 170, 7), ("plaza", (86, 1070), 0, 8)): grp(nm, (*p, f(*p)), hd, kind="br", lod=2, coll=MAIN, seed=s)
    P = [(a0[0] + d[0] * q + rng.uniform(-1.8, 1.8), a0[1] + d[1] * q, z0 + (z1 - z0) * (int(q * n) + 1) / n) for q in rng.uniform(.03, .95, 26)]; pp.crowd(P, [(-d[0], -d[1])] * 26, "br", 9, "stand", 2, MAIN, name="br_ppl_steps")


# ------------------------------------------------------------------ Maracana
def maracana(rng):
    cx, cy = MARA; z = h1(cx, cy) + .05; k = K.Kit(); k.at((cx, cy, z)); ell = lambda a, b, t: (a * math.cos(t), b * math.sin(t)); N_ = 96; t = np.linspace(0, 2 * math.pi, N_ + 1)
    ring = lambda prof, mat, smooth=False, tone=0., rnd=.5, seg=None: k.add(np.stack([np.stack([np.cos(t) * a, np.sin(t) * b, 0 * t + zz], 1) for a, b, zz in prof]), _quads(len(prof), N_ + 1), mat, smooth, tone, rnd)
    ring([(33.5, 23.5, .05), (0, 0, .06)], LAWN); k.box(-31, 31, -20.5, 20.5, .05, .09, LAWN, 0, .8)
    for i in range(8): k.box(-31 + i * 7.75, -31 + i * 7.75 + 3.87, -20.5, 20.5, .09, .10, LAWN, 0, .2)
    for q in ((-30.5, 30.5, -20, -19.85), (-30.5, 30.5, 19.85, 20), (-30.5, -30.35, -20, 20), (30.35, 30.5, -20, 20), (-.08, .08, -20, 20), (-30.5, -22, -9, -8.85), (-30.5, -22, 8.85, 9), (-22, -21.85, -9, 9), (22, 30.5, -9, -8.85), (22, 30.5, 8.85, 9), (21.85, 22, -9, 9)): k.box(*q, .10, .115, WHITE)
    a = np.linspace(0, 2 * math.pi, 41); k.add(np.stack([np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a + .115], 1) for r in (5.6, 5.45)]), _quads(2, 41), WHITE)
    for sx in (-1, 1):
        x = sx * 30.5
        for y in (-3.66, 3.66): k.box(x - .06, x + .06, y - .06, y + .06, .1, 2.5, WHITE)
        k.box(x - .06, x + .06, -3.7, 3.7, 2.4, 2.52, WHITE)
    tiers = 26; prof = []
    for i in range(tiers): r = i / tiers; prof += [(36 + 22 * r, 26 + 22 * r, 1.0 + 12.6 * r), (36 + 22 * r, 26 + 22 * r, 1.0 + 12.6 * (r + 1 / tiers))]          # stepped stand
    ring([(35.6, 25.6, 0), (35.6, 25.6, 1.7), (35.9, 25.9, 1.7), (35.9, 25.9, 1.0)], WHITE); ring(prof[::1] + [(58.2, 48.2, 13.6)], CONC, rnd=.4)
    k.at((cx, cy, z)); ring([(58.2, 48.2, 13.6), (58.2, 48.2, 14.8), (60, 50, 14.8), (60, 50, 0)][::-1], CONC)
    # the roof of 2014: sixty bays of white membrane that sag between radial cables, an outer steel ring, a double inner tension ring, lights on the inner edge, rain stains towards the gutter
    prof_ = lambda v: (64 - 27 * v, 54 - 27 * v, 17.4 + 2.9 * math.sin(math.pi * min(v * 1.12, 1)) - .3 * v); nv, nu = 11, 8
    for i in range(60):
        V = []; U_ = np.tile(i + np.linspace(.012, .988, nu), nv); q0, q1 = i / 60 * 2 * math.pi, (i + 1) / 60 * 2 * math.pi
        for v in np.linspace(0, 1, nv):
            a_, b_, zz = prof_(v)
            for w in np.linspace(.012, .988, nu): q = q0 + (q1 - q0) * w; V.append((a_ * math.cos(q), b_ * math.sin(q), zz - .95 * math.sin(math.pi * w) * math.sin(math.pi * min(1, v * .85 + .12))))
        rib = np.repeat(np.linspace(0, 1, nv), nu); k.add(np.array(V), _quads(nv, nu), MEMB, True, rib, float(rng.random()), U_); k.add(np.array(V) - [0, 0, .06], _quads(nv, nu)[:, ::-1], MEMB, True, rib, .5, U_)
        P_ = np.array([(prof_(v)[0] * math.cos(q0), prof_(v)[1] * math.sin(q0), prof_(v)[2] + .10) for v in np.linspace(-.01, 1.01, 9)]); k.tube(P_, .13, METAL, 6); lo = P_.copy(); lo[:, 2] -= 2.6 * np.sin(np.linspace(0, math.pi, 9)) + .2; k.tube(lo, .06, METAL, 5); [k.tube([P_[n_], lo[n_]], .04, METAL, 4) for n_ in range(1, 8)]
        qm = (q0 + q1) / 2; w_ = np.array([(prof_(v)[0] * math.cos(qm), prof_(v)[1] * math.sin(qm), prof_(v)[2] - .82) for v in (.93, .99)]); k.tube(w_, .22, LAMP if i % 2 else METAL, 6, rnd=.9)
    te_ = np.linspace(0, 2 * math.pi, 121); el = lambda v, dz: np.array([(prof_(v)[0] * math.cos(q), prof_(v)[1] * math.sin(q), prof_(v)[2] + dz) for q in te_]); k.tube(el(-.015, 0), .42, METAL, 8); k.tube(el(1.01, .15), .20, METAL, 7); k.tube(el(1.01, -1.1), .16, METAL, 7); k.tube(el(.5, .16), .07, METAL, 5); k.tube(el(.78, .16), .07, METAL, 5)
    for i in range(0, 120, 2): q = te_[i]; k.tube([(prof_(1.01)[0] * math.cos(q), prof_(1.01)[1] * math.sin(q), prof_(1.01)[2] + d_) for d_ in (.15, -1.1)], .05, METAL, 4)
    for i in range(0, 60, 3): q = (i + .5) / 60 * 2 * math.pi; k.at((cx + 62.6 * math.cos(q), cy + 52.6 * math.sin(q), z + 17.9), math.atan2(math.sin(q) / 50, math.cos(q) / 60)); k.box(-.9, .5, -.7, .7, 0, .8, AC_, 0, rng.random()); k.box(-1.9, -.9, -.2, .2, .2, .5, METAL)
    k.at((cx, cy, z))
    for i in range(60):                                                                      # the sixty concrete ribs that carry the ring, V columns
        q = i / 60 * 2 * math.pi; x, y = 60 * math.cos(q), 50 * math.sin(q); nn = math.atan2(math.sin(q) / 50, math.cos(q) / 60); k.at((cx + x, cy + y, z), nn); k.add(np.array([(0, -.35, 0), (3.6, -.35, 0), (3.6, .35, 0), (0, .35, 0), (-.5, -.35, 17.4), (3.8, -.35, 17.0), (3.8, .35, 17.0), (-.5, .35, 17.4)]), K._BF, WHITE, rnd=.4)
        k.box(.05, .15, -2.4, 2.4, 1.0, 4.2, GLASS, .97 if i % 3 else .4, (i * .37) % 1); k.box(.0, .2, -2.9, 2.9, 5.6, 6.6, PAINT, 0, .35 if i % 2 else .15); k.box(0, .2, -2.6, 2.6, 8.0, 10.4, GLASS, (i * .61) % 1, .3)
        k.box(-20.9, -20.6, -.05, .05, 14, 18.1, METAL) if False else None
    k.at((cx, cy, z)); k.box(-9, 9, -52.6, -50, 0, 12, WHITE); k.box(-7, 7, -53, -52.5, .5, 9, GLASS, .97, .1)
    for sx in (-1, 1): k.box(sx * 40 - 5, sx * 40 + 5, -.4, .4, 13.2, 17.4, DARK); k.box(sx * 40 - 4.7, sx * 40 + 4.7, -.45 - .05, .45 + .05, 13.5, 17.1, LAMP, 0, .9)
    k.build("br_maracana", mats(), MAIN); P, H = [], []                                          # full stands: 10-seat modules row on row
    for i in range(6):
        r = (i * 3.55 + .35) / 22; a_, b_ = 36 + 22 * r, 26 + 22 * r; per = math.pi * (3 * (a_ + b_) - math.sqrt((3 * a_ + b_) * (a_ + 3 * b_))); n = int(per / 5.5); th = np.linspace(0, 2 * math.pi, 721); s = np.r_[0, np.cumsum(np.hypot(np.diff(np.cos(th) * a_), np.diff(np.sin(th) * b_)))]; q = np.interp(np.arange(n) * per / n, s, th)
        for v in q: P.append((cx + a_ * math.cos(v), cy + b_ * math.sin(v), z + 1.55 + 12.6 * r)); H.append((-math.cos(v) / a_, -math.sin(v) / b_))
    pp.groups("tribune", P, H, "br", 2, MAIN, 5, "br_maracana_crowd"); print("[br] stand modules", len(P), "x 40 people"); grp("match", (cx, cy, z + .1), 90, kind="br", lod=2, coll=MAIN, seed=2)
    A.dots("br_maracana_lights", CC, MAIN, [(cx + 39.5 * math.cos(q), cy + 29.5 * math.sin(q), z + 18.0) for q in np.linspace(0, 6.283, 61)[:-1]], .26, (.92, .96, 1), 110.0)
    for nm, p, s in (("queue", (318, 972), 21), ("market", (268, 1030), 22), ("plaza", (300, 974), 23), ("queue", (372, 1064), 24)): grp(nm, (*p, h1(*p) + .04), 0 if s % 2 else 90, kind="br", lod=2, coll=MAIN, seed=s)


# ------------------------------------------------------------------ Sambadrome
def feather(k, base, d, ln, w, mat, rnd, up=(0, 0, 1)):
    d = A.nrm(np.array(d, float)); s = A.nrm(np.cross(d, up)); u = np.linspace(0, 1, 7); wd = w * np.array([.15, .55, .85, 1, .95, .7, .05]); c = np.array(base) + d * (u * ln)[:, None] - np.array([0, 0, 1]) * (u**2 * ln * .18)[:, None]; k.add(np.stack([c - s * wd[:, None], c + s * wd[:, None]], 1), _quads(7, 2), mat, True, rnd=rnd)


def samba(rng):
    cx, cy, an = SAMBA; z = max(h1(cx + a * math.cos(an), cy + a * math.sin(an)) for a in range(-80, 81, 20)) + .05; k = K.Kit(); k.at((cx, cy, z), an); L_ = 82.0; k.box(-L_, L_, -7, 7, -3, .12, WHITE, 0, .2); k.box(-L_, L_, -16.8, 16.8, -3, .05, STONE)
    P, H = [], []
    for sd in (-1, 1):
        for b in range(6):                                                                 # stands in blocks with gaps, boxes below
            x0 = -L_ + 6 + b * 25.5; x1 = x0 + 22.4; s = lambda a, c: (sd * a, sd * c) if sd > 0 else (sd * c, sd * a)
            for i in range(9): k.box(x0, x1, *s(8.4 + i * .9, 9.3 + i * .9), 0 if i < 1 else 2.6 + (i - 1) * .55 - .8, 3.0 + i * .55, CONC, 0, .35)
            k.box(x0, x1, *s(8.0, 8.4), .1, 2.9, WHITE); k.box(x0, x1, *s(7.95, 8.0), 1.0, 2.5, PAINT, 0, (b * .3 + .05) % 1); k.box(x0, x1, *s(16.4, 16.8), 0, 9.6, WHITE)
            for q in np.arange(x0 + 1.5, x1, 4.8): k.box(q, q + .5, *s(9.6, 16.4), 0, 5.2, CONC)
            k.box(x0, x1, *s(12.6, 16.9), 10.6, 10.8, WHITE); [k.box(q, q + .25, *s(16.3, 16.6), 7, 10.6, METAL) for q in (x0, (x0 + x1) / 2, x1 - .25)]
            for q in range(4):
                for r in range(2): u = x0 + 2.8 + q * 5.6; v = sd * (9.2 + r * 3.5); p = k.w(np.array([[u, v, 3.0 + r * 1.95]]))[0]; P.append(tuple(p)); H.append((math.sin(an) * sd, -math.cos(an) * sd))
        for q in np.arange(-L_ + 4, L_, 12.75): k.box(q - .12, q + .12, sd * 17.2 - .12, sd * 17.2 + .12, 0, 15, METAL); k.box(q - 1.3, q + 1.3, sd * 16.9 - .15, sd * 16.9 + .15, 14.6, 15.4, LAMP, 0, .8)
    pp.groups("tribune", P, H, "br", 2, MAIN, 6, "br_samba_crowd"); t = np.linspace(-1, 1, 41)                       # the arch at the end of the avenue
    for sd in (-1, 1): q = np.stack([0 * t + L_ + 3, sd * (4.6 + 4.6 * t), 17 * (1 - np.abs(t)**2.2) + .2], 1); k.tube(q, .85, WHITE, 10)
    k.tube([(L_ + 3, 0, 1), (L_ + 3.2, 0, 11), (L_ + 5, 0, 17), (L_ + 8, 0, 19)], [.5, .45, .35, .15], WHITE, 8); k.build("br_sambadrome", mats(), MAIN); src = []
    for i in range(4):                                                                     # floats: skirts, terraces, a giant figure, feathers, dancers on the steps
        f = K.Kit(); g = np.random.default_rng(80 + i); h = [.05, .25, .62, .45][i]; h2 = [.15, .75, .15, .85][i]; f.box(-3.4, 3.4, -7, 7, .25, 2.2, PAINT, 0, h); f.box(-2.9, 2.9, -6.0, 6.2, 2.2, 3.4, PAINT, 0, h2); f.box(-2.2, 2.2, -2.0, 5.4, 3.4, 4.8, GOLD); f.box(-3.5, 3.5, -7.1, 7.1, 2.1, 2.3, GOLD); f.box(-3.45, 3.45, -7.05, 7.05, .25, .5, GOLD)
        for y in np.arange(-6.6, 6.9, .8):
            for sd in (-1, 1): v, q = A.sphere(8, 6); f.add(v * .20 + [sd * 3.5, y, 2.5], q, LAMP, True, rnd=.7); f.box(sd * 3.42 - .03, sd * 3.42 + .03, y, y + .4, .6, 2.0, GOLD if int(y * 10) % 3 else PAINT, 0, h2)
        for j in range(26): a = j / 26 * math.pi; feather(f, (3.0 * math.cos(a), 5.0, 4.8), (math.cos(a), .35, math.sin(a) + .15), g.uniform(3.4, 4.6), .42, PAINT, (h + .1 * (j % 3)) % 1, (0, 1, .1))
        v, q = A.sphere(22, 14)
        if i == 0:                                                                       # macaw
            f.add(v * [1.3, 1.7, 2.1] + [0, 1.4, 6.6], q, PAINT, True, rnd=.05); f.add(v * [.95, 1.1, 1.0] + [0, .2, 9.1], q, PAINT, True, rnd=.05); f.add(v * [.55, .9, .55] + [0, -.7, 9.0], q, DARK, True); [f.add(v * [.18, .22, .22] + [sd * .75, -.25, 9.4], q, WHITE, True) for sd in (-1, 1)]
            for sd in (-1, 1):
                for j in range(15): a = -.5 + j * .1; feather(f, (sd * 1.1, 1.5, 7.6 - j * .10), (sd * 1.0, .35 - .06 * j, .75 - .10 * j), 4.6 - .09 * j, .36, PAINT, [.05, .15, .25][min(2, j // 5)], (0, 1, 0))
        elif i == 1:                                                                     # sun
            for r_, y_, m_, c_ in ((2.1, 1.5, GOLD, .5), (1.75, 1.25, PAINT, .15), (1.45, 1.05, GOLD, .5), (1.0, .9, PAINT, .05), (.62, .75, GOLD, .5)): f.tube([(0, y_, 8.0), (0, y_ - .22, 8.0)], r_, m_, 40, rnd=c_)          # gilded medallion set with glass
            for r_, n_, c_ in ((1.92, 28, .65), (1.60, 22, .25), (1.22, 16, .75), (.80, 11, .45)): [f.add(v * .10 + [r_ * math.cos(a), .95 if r_ < 1.5 else 1.2, 8.0 + r_ * math.sin(a)], q, LAMP if j_ % 2 else PAINT, True, rnd=c_) for j_, a in enumerate(np.linspace(0, 6.283, n_ + 1)[:-1])]
            for j in range(20): a = j / 20 * 2 * math.pi; feather(f, (1.7 * math.cos(a), 1.5, 8.0 + 1.7 * math.sin(a)), (math.cos(a), 0, math.sin(a)), 2.2 if j % 2 else 3.0, .40, GOLD if j % 2 else PAINT, .65, (0, 1, 0))
        elif i == 2:                                                                     # a tower of tropical flowers, leaves and fruit
            for z_, r_, n_ in ((5.4, 2.1, 6), (7.0, 1.5, 5), (8.6, .9, 4), (10.0, .05, 1)):
                for j in range(n_):
                    a = j / n_ * 6.283 + z_; ct = np.array((r_ * math.cos(a), 1.4 + r_ * math.sin(a), z_)); nn = A.nrm(np.array([[math.cos(a) * r_, math.sin(a) * r_ - .5, .7 + (n_ == 1) * 2]]))[0]; e1 = A.nrm(np.cross(nn, [0, 0, 1.0])[None])[0]; e2 = np.cross(nn, e1); cc_ = [.05, .65, .15, .85][(j + n_) % 4]
                    for h_ in range(9): b = h_ / 9 * 6.283; d_ = e1 * math.cos(b) + e2 * math.sin(b) + nn * .45; feather(f, ct, d_, 1.25, .34, PAINT, cc_, tuple(nn))
                    f.add(v * [.26, .26, .26] + ct + nn * .25, q, GOLD, True); [feather(f, ct - nn * .2, e1 * math.cos(b) + e2 * math.sin(b), 1.7, .30, PAINT, .35, tuple(nn)) for b in (.4, 1.9, 3.5, 5.0)]
        else:                                                                            # crown and globes
            f.lathe([(2.2, 4.8), (1.6, 6.2), (2.5, 8.0), (2.3, 8.0), (1.4, 6.3)], GOLD, (0, 1.5), 20, smooth=True); [f.add(v * .42 + [2.4 * math.cos(a), 1.5 + 2.4 * math.sin(a), 8.4], q, PAINT, True, rnd=(j * .2) % 1) for j, a in enumerate(np.linspace(0, 6.283, 11)[:-1])]; f.add(v * 1.1 + [0, 1.5, 9.2], q, LAMP, True, rnd=.8)
        col = bpy.data.collections.new(f"br_src_float_{i}"); col.use_fake_user = True; f.build(f"br_float_{i}", mats(), col); D_ = [(sx, y, 2.2) for sx in (-3.1, 3.1) for y in (-4.5, -1.5, 1.5, 4.5)] + [(sx, -4.4, 3.4) for sx in (-2, 0, 2)] + [(sx, 3.0, 4.8) for sx in (-1.8, 1.8)]; pp.crowd(D_, [(-math.sin(q), -1) for q in range(len(D_))], "br", 90 + i, "dance" if "dance" in pp.kinds()["br"] else "wave", 2, col, name=f"br_ppl_float_{i}"); src.append(col)
    for i in range(4):                                                                     # the parade crawls along the avenue once per film
        e = bpy.data.objects.new(f"br_floatrun_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = src[i]; MAIN.objects.link(e); s0 = -58 + i * 34
        for f, q in ((1, s0), (1801, s0 + 14)): p = k.w(np.array([[q, 0, .12]]))[0]; e.location = p; e.keyframe_insert("location", frame=f)
        e.rotation_euler = (0, 0, an + math.pi / 2); [setattr(q, "interpolation", "LINEAR") for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves for q in fc.keyframe_points]
        for u in (-10, 10):
            p = k.w(np.array([[s0 + 7 + u * 1.55, 0, .13]]))[0]
            try: grp("dance", tuple(p), math.degrees(-an) + 90, kind="br", lod=2, coll=MAIN, seed=30 + i * 3 + (u > 0), scale=1.0)
            except Exception as ex: print("[br] no dance module", ex); pp.crowd([tuple(k.w(np.array([[s0 + 7 + u * 1.55 + a, b, .13]]))[0]) for a in (-3, -1, 1, 3) for b in (-4.5, -2.2, 0, 2.2, 4.5)], None, "br", 30 + i, "cheer", 2, MAIN, name=f"br_ppl_wing_{i}_{u > 0}")
    A.dots("br_samba_lights", CC, MAIN, [tuple(k.w(np.array([[q, sd * 7.2, .5]]))[0]) for q in np.arange(-L_, L_, 4) for sd in (-1, 1)], .13, [(1, .5, .2), (1, .2, .5), (.3, .6, 1), (.4, 1, .4)], 80.0)


# ------------------------------------------------------------------ second favela, one instance per house so each stands on its slope
def favela2(rng):
    c = bpy.data.collections.new("br_src_shack"); c.use_fake_user = True; g = np.random.default_rng(66); fm = list(CITY_M); fm[0] = bpy.data.materials["br_favela_wall"]; fm[10] = bpy.data.materials["br_favela_paint"]
    for i in range(18): ac = A.Acc(["tone", "rnd", "u"]); W, D = g.uniform(4.6, 7.2), g.uniform(4.4, 6.6); C.shack(ac, g, (-W / 2, D / 2), 0, W, D, int([1, 2, 2, 3, 2, 3, 4, 2, 1][i % 9]), 0); ac.build(f"br_shack_{i:02d}", fm, c)
    P = []; fx, fy, fh = T.FAV2
    for a in np.arange(-90, 91, 6.3):
        for b in np.arange(-90, 91, 6.0):
            x, y = fx + a + g.normal(0, .8), fy + b + g.normal(0, .8); h = h1(x, y); r = math.hypot(a, b)
            if h < 7 or r > 84 or T.L.road(np.array([x]), np.array([y]))[0] < 3.4 or T.edge_dist(x, y) < 20 or g.random() < .08: continue
            dx, dy = h1(x + 1.5, y) - h1(x - 1.5, y), h1(x, y + 1.5) - h1(x, y - 1.5); P.append((x, y, h - .3, math.atan2(-dy, -dx) + math.pi / 2 + g.normal(0, .13), int(g.integers(18))))
    P = np.array(P); A.scatter("br_favela2", MAIN, c, P[:, :3], P[:, 3], g.uniform(.94, 1.08, len(P)), P[:, 4].astype(int)); print("[br] second favela", len(P), "houses")
    A.dots("br_favela2_bulbs", CC, MAIN, [(x + g.uniform(-3, 3), y + g.uniform(-3, 3), z + g.uniform(1.5, 8)) for x, y, z, *_ in P for _ in range(2)], .085, [(1, .66, .30), (1, .78, .50), (.80, .92, 1)], 75.0)
    k = K.Kit(); w = P[g.permutation(len(P))[:120]]                                          # a web of cables, a chapel, a water tower, a painted court
    for i in range(0, 118, 2):
        a, b = w[i], w[np.argsort(np.hypot(w[:, 0] - w[i, 0], w[:, 1] - w[i, 1]))[2]]; q = np.linspace(0, 1, 9)[:, None]; p = np.r_[a[:2], a[2] + 7.5] + (np.r_[b[:2], b[2] + 7.5] - np.r_[a[:2], a[2] + 7.5]) * q; p[:, 2] -= (4 * q * (1 - q) * .9).ravel(); k.tube(p, .03, DARK, 3); k.at((a[0], a[1], a[2])); k.box(-.08, .08, -.08, .08, 0, 7.8, STONE); k.at()
    x, y = fx - 4, fy + 6; z = h1(x, y); k.at((x, y, z), .4); k.box(-3, 3, -5, 5, -3, 5, PAINT, 0, .15); k.gable(-3, 3, -5, 5, 5, 2.4, PAINT, TILE, rnd=.15); k.box(-.8, .8, -6.4, -5, 0, 9, WHITE); k.box(-.08, .08, -5.8, -5.6, 9, 11, WHITE); k.box(-.6, .6, -5.8, -5.6, 10.1, 10.25, WHITE); k.build("br_favela2_bits", mats(), MAIN)
    n = 60; j = g.permutation(len(P))[:n]; pp.crowd([(P[i, 0] + 3.6 * math.sin(P[i, 3]), P[i, 1] - 3.6 * math.cos(P[i, 3]), h1(P[i, 0] + 3.6 * math.sin(P[i, 3]), P[i, 1] - 3.6 * math.cos(P[i, 3]))) for i in j], None, "br", 67, {"stand": 3, "talk": 3}, 2, MAIN, name="br_ppl_fav2")


# ------------------------------------------------------------------ lagoon, garden, pitches, marina, ship, wheel
def lagoon(rng):
    lz = T.LAGOA_Z; X, Y = np.meshgrid(np.arange(155, 280, 2.0), np.arange(622, 796, 2.0), indexing="ij"); X = np.minimum(X, Y * math.tan(math.radians(22.5)) - .4); q = _quads(*X.shape, True); g_ = T._lg(X, Y); q = q[(g_.ravel()[q] < 3.2).any(1) & (np.ptp(X.ravel()[q], 1) > .02)]; wedge._mesh("br_lagoonwater", np.stack([X, Y, 0 * X + lz - .15], -1).reshape(-1, 3), q, MAIN, WT.sea("br_lagoonwater", deep=(.010, .040, .040), shallow=(.05, .13, .10), clear=2.2, chop=.35, foam=.1), attrs={"depth": np.clip(-g_ * .22, .05, 4), "foam": 0 * X})
    k = K.Kit(); sh = K.Kit()                                                              # rowing eight: hull, crew, oars
    t = np.linspace(-1, 1, 25); v = np.stack([np.stack([np.cos(a) * .30 * (1 - np.abs(t)**2.5) + 0 * t, t * 7.5, np.sin(a) * .24 * (1 - np.abs(t)**4) + .10], 1) for a in np.linspace(math.pi, 2 * math.pi, 9)]); sh.add(v, _quads(9, 25, True), WHITE, True)
    for i in range(8):
        y = -4.2 + i * 1.15; f = .3 if i % 2 else .9; vv, ff = A.sphere(8, 6); sh.add(vv * [.21, .16, .34] + [0, y, .62], ff, PAINT, True, rnd=.05); sh.add(vv * [.10, .11, .13] + [0, y + .05, 1.10], ff, FRAME, True, rnd=.55); sd = 1 if i % 2 else -1; sh.tube([(0, y - .15, .78), (sd * .9, y - .35, .55), (sd * 3.3, y - .7, .06)], .03, WHITE, 4); sh.box(*sorted((sd * 2.9, sd * 3.5)), y - .80, y - .55, .0, .06, PAINT, 0, .05); sh.tube([(0, y, .8), (sd * .25, y - .35, .7)], .05, FRAME, 5, rnd=.55)
    sc = bpy.data.collections.new("br_src_eight"); sc.use_fake_user = True; sh.build("br_eight", mats(), sc)
    sw = K.Kit(); vv, ff = A.sphere(14, 9); sw.add(vv * [.95, 1.5, .55] + [0, 0, .25], ff, WHITE, True); sw.tube([(0, -1.3, .4), (0, -1.65, 1.2), (0, -1.35, 1.95), (0, -1.6, 2.1)], [.22, .15, .13, .12], WHITE, 8); sw.box(-.07, .07, -1.95, -1.65, 2.02, 2.14, PAINT, 0, .65); sw.box(-.8, .8, -.3, .9, 1.75, 1.82, FABRIC, 0, .2); [sw.box(x - .03, x + .03, y - .03, y + .03, .5, 1.75, METAL) for x in (-.75, .75) for y in (-.25, .85)]; [sw.add(vv * [.2, .16, .34] + [x, .3, .95], ff, FABRIC, True, rnd=.4 + x) or sw.add(vv * [.1, .11, .13] + [x, .28, 1.42], ff, FRAME, True, rnd=.55) for x in (-.35, .35)]
    ss = bpy.data.collections.new("br_src_swan"); ss.use_fake_user = True; sw.build("br_swanboat", mats(), ss)
    for i, (src, r, c_, ph) in enumerate(((sc, (22, 52), (214, 700), 0), (sc, (15, 42), (222, 706), 9), (sc, (26, 58), (216, 706), 14), (ss, (12, 9), (196, 676), 3), (ss, (10, 12), (240, 750), 8), (ss, (9, 9), (226, 658), 15), (ss, (8, 12), (188, 722), 20))):
        e = bpy.data.objects.new(f"br_lagoa_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = src; MAIN.objects.link(e); e.location = (0, 0, lz - .12); a = (np.arange(12) + ph / 2) / 12 * 6.283 * (1 if i % 2 else -1); K.keyed_loop(e, [(c_[0] + r[0] * math.cos(q), c_[1] + r[1] * math.sin(q)) for q in a])
    A.scatter("br_swans_moored", MAIN, ss, [(176.5 + i * .3, 688 + 3 * i, lz - .12) for i in range(9)], np.full(9, 1.6), np.ones(9))
    k.at((222, 744, lz)); k.lathe([(5.5, -.4), (5.5, .5), (0, .5)], WHITE, seg=24)                    # the floating Christmas tree of lights
    P = [(222 + 4.6 * (1 - h) * math.cos(a), 744 + 4.6 * (1 - h) * math.sin(a), lz + 1 + 24 * h) for h in np.linspace(0, .97, 26) for a in np.arange(0, 6.28, .5 / max(.18, 1 - h)) + h * 9]; A.dots("br_xmastree", CC, MAIN, P, .12, [(1, .8, .4), (1, .2, .12), (.3, 1, .4), (.4, .6, 1)], 70.0); [k.tube([(4.6 * math.cos(a), 4.6 * math.sin(a), .5), (0, 0, 26)], .06, WHITE, 5) for a in np.linspace(0, 6.283, 13)[:-1]]; k.lathe([(.9, 25.4), (.2, 26.2), (.9, 27)], LAMP, seg=5)
    L_ = np.roll(T.LAGOA, 3, 0); s = K.arclen(np.r_[L_, L_[:1]]); ring = np.r_[L_, L_[:1]]; ctr = T.LAGOA.mean(0)
    for i, u in enumerate(np.arange(.04, 1, .092)):                                          # jetties, kiosks with thatch, deck chairs
        p = np.array([np.interp(u * s[-1], s, ring[:, 0]), np.interp(u * s[-1], s, ring[:, 1])]); d = A.nrm(ctr - p); an = math.atan2(d[1], d[0]); k.at((*p, lz + .55), an); k.box(-6, 9, -1.1, 1.1, -.12, 0, FRAME, 0, .3)
        for q in np.arange(-5, 9.1, 2.8): [k.box(q - .1, q + .1, sd - .1, sd + .1, -2.5, .5, FRAME, 0, .3) for sd in (-1.0, 1.0)]
        if i % 2: k.box(4, 9, -4, 4, -.12, 0, FRAME, 0, .3); k.lathe([(4.2, 3.0), (.1, 5.2)], SOIL if i % 4 == 1 else TILE, (6.5, 0), 14); [k.box(6.5 + a - .07, 6.5 + a + .07, b - .07, b + .07, 0, 3.2, FRAME, 0, .3) for a, b in ((-2, -3), (2, -3), (-2, 3), (2, 3))]; k.box(5.6, 7.4, -1.2, 1.2, 0, 1.1, PAINT, 0, .3 * i % 1); grp("cafe", (*(p + d * 6.5), lz + .57), 30 * i, kind="br", lod=2, coll=MAIN, seed=i, scale=.62)
    k.build("br_lagoonside", mats(), MAIN); R = next(r for r in T.ROADS if r["n"] == "lagoa"); q = K.road_line(T.L, R); n = K.side_of(q); sg = 1 if T._lg(*(q[:1, :2] + n[:1] * 7).T)[0] < T._lg(*(q[:1, :2] - n[:1] * 7).T)[0] else -1; pa = q[:, :2] + n * 6.6 * sg; pa = np.c_[pa, hz(pa[:, 0], pa[:, 1]) + .10]          # cycle path between road and water, joggers and walkers
    ac = A.Acc(["s", "w", "hw", "lamp"]); a = np.array([-1.4, 0, 1.4]); ac.add(np.dstack([pa[:, None, :2] + n[:, None] * a[None, :, None], np.repeat(np.maximum(pa[:, 2:], lz + .7), 3, 1)]), _quads(len(pa), 3, False), 0, s=np.repeat(K.arclen(pa), 3), w=np.tile(a, len(pa)), hw=1.4, lamp=.4); ac.build("br_cyclepath", [K.road_material("br_cyclepath", "asphalt", CC, dash=(.7, .5, .05))], MAIN)
    W_ = [np.c_[pa[i:i + 26, :2], np.maximum(pa[i:i + 26, 2], lz + .7)].tolist() for i in range(0, len(pa) - 26, 8)]; pp.walkers(W_, "br", 101, "run", 2, MAIN, name="br_ppl_lagoa_run"); pp.walkers(W_, "br", 102, "walk", 2, MAIN, many=2, name="br_ppl_lagoa_walk")
    u = np.arange(0, len(pa), 4); w = pa[u] + np.c_[n[u] * sg * 3.0, 0 * u]; ok = T._lg(w[:, 0], w[:, 1]) > 4.5; w = w[ok]; A.scatter("br_lagoa_palms", MAIN, pal["WS_PALM_COCO_LOD"], np.c_[w[:, :2], hz(w[:, 0], w[:, 1]) - .1], rng.uniform(0, 6.28, len(w)), rng.uniform(.7, 1.05, len(w)), rng.integers(0, 3, len(w)))


def royal_palm(i, coll, leaf, bark, green):
    g = np.random.default_rng(300 + i); ac = A.Acc(["rnd", "age"]); H = [21, 24, 19][i]; z = np.linspace(-.5, H, 16); v, f, *_ = A.tube(np.c_[.02 * np.sin(z / 5 + i) * z, 0 * z, z], np.interp(z, [-.5, 0, 1, 6, 12, H], [.62, .52, .40, .34, .38, .24]), 12); ac.add(v, f, 1); v, f, *_ = A.tube([(0, 0, H - .1), (0, 0, H + 1), (0, 0, H + 2.3)], [.25, .23, .10], 10); ac.add(v, f, 2)
    for j in range(17):
        a = j * 2.399; el = np.interp(j, [0, 6, 16], [1.2, .7, -.25]) + g.normal(0, .06); ln = g.uniform(3.6, 4.4); t = np.linspace(0, 1, 9); r = t * ln * np.cos(el * (1 - t * .5)); zz = H + 2.0 + t * ln * np.sin(el) - t**2.2 * 2.3; c = np.stack([np.cos(a) * r, np.sin(a) * r, zz], 1); v, f, *_ = A.tube(c, np.linspace(.055, .012, 9), 4); ac.add(v, f, 2, age=0)
        m = 34; u = np.repeat(np.linspace(.10, .99, m), 2); sd = np.tile([1, -1], m); b = np.stack([np.interp(u, t, c[:, q]) for q in range(3)], 1); tg = A.nrm(np.stack([np.interp(u, t, np.gradient(c[:, q])) for q in range(3)], 1)); s = np.array([-math.sin(a), math.cos(a), 0]); d = A.nrm(s[None] * sd[:, None] + tg * .45 + [0, 0, -.35] + g.normal(0, .10, (2 * m, 3))); L_ = .95 * np.sin(np.pi * np.clip(u * .86 + .10, 0, 1))**.6 * g.uniform(.85, 1.1, 2 * m); v, f = A.leaves(b, d, np.cross(d, tg) * sd[:, None], L_, np.full(2 * m, .075), droop=.3); ac.add(v, f, 0, rnd=np.repeat(g.uniform(.2, .8, 2 * m), 4) if len(v) == 8 * m else .5, age=0)
    return ac.build(f"br_royalpalm_{i}", [leaf, bark, green], coll)


def garden(rng):
    c = bpy.data.collections.new("br_src_royal"); c.use_fake_user = True; lf = A.leaf_material("br_royalleaf", [(0, (.030, .075, .014)), (.5, (.050, .11, .020)), (1, (.085, .15, .030))], trans=.35); bk, gr = MT.simple("br_royalbark", (.40, .37, .32), .85, noise=.5), MT.simple("br_royalshaft", (.10, .19, .05), .5, noise=.3)
    for i in range(3): royal_palm(i, c, lf, bk, gr)
    a = np.array([262., 815.]); b = np.array([318., 905.]); d = b - a; L_ = np.linalg.norm(d); u = d / L_; n = np.array([-u[1], u[0]]); s = np.arange(0, L_ + .1, 6.6); P = np.concatenate([a + u * s[:, None] + n * q for q in (-5.2, 5.2)]); A.scatter("br_royal_avenue", MAIN, c, np.c_[P, hz(P[:, 0], P[:, 1]) - .05], rng.uniform(0, 6.28, len(P)), rng.uniform(.93, 1.08, len(P)), rng.integers(0, 3, len(P)))
    k = K.Kit(); m = (a + b) / 2; an = math.atan2(d[1], d[0]); z = h1(*m); k.at((*m, z), an); k.box(-L_ / 2 - 3, L_ / 2 + 3, -3, 3, -1, .06, SAND_); k.box(-3, 3, -22, 22, -1, .07, SAND_); k.lathe([(6, -.5), (6, .7), (5.5, .7), (5.5, .3)], STONE, seg=32); k.lathe([(5.5, .5), (0, .55)], GLASS, seg=32, tone=.3); k.lathe([(.8, .3), (.5, 2.2), (2.4, 2.7), (2.3, 2.9), (.4, 2.8), (.3, 4.4), (1.2, 4.7), (1.1, 4.85), (.15, 4.8), (.1, 5.8), (0, 5.9)], WHITE, seg=20)
    for sx in (-1, 1):                                                                    # clipped hedges and beds
        for sy in (-1, 1):
            for i in range(3): x0, y0 = sx * (9 + i * 13), sy * 13; k.box(*sorted((x0, x0 + sx * 10)), *sorted((y0 - 4.5, y0 + 4.5)), -.5, .45, PLANT, 0, .3); k.box(*sorted((x0 + sx * .8, x0 + sx * 9.2)), *sorted((y0 - 3.7, y0 + 3.7)), -.5, .75, PAINT if i != 1 else LAWN, 0, [.05, .3, .45][i]); k.lathe([(1.2, .7), (1.0, 2.0), (0, 2.6)], PLANT, (x0 + sx * 5, y0), 10)
    k.lathe([(9, -1), (9, .3), (8.5, .3), (8.5, 0)], STONE, (-38, -15), 28); k.lathe([(8.5, .08), (0, .1)], GLASS, (-38, -15), 28, tone=.3)
    for i in range(15): q, r = i * 2.4, 1.6 + 1.6 * math.sqrt(i); k.lathe([(1.15, .12), (1.2, .22), (1.1, .16), (0, .15)], PLANT, (-38 + r * math.cos(q), -15 + r * math.sin(q)), 14, rnd=.1 + .05 * i)          # giant lily pads
    k.at((*(m + n * 21 - u * 2), z), an); k.box(-9, 9, -4, 4, -1, .4, STONE); [k.lathe([(.35, .4), (.3, 5)], WHITE, (x, y), 10) for x in np.arange(-8.4, 8.5, 2.8) for y in (-3.4, 3.4)]; k.box(-9.3, 9.3, -4.3, 4.3, 5, 5.7, WHITE); k.box(-8, 8, -2.6, 2.6, .4, 5, PAINT, 0, .15); k.box(-7, 7, -2.65, 2.65, 1.2, 4.2, GLASS, .9, .3); k.build("br_garden", mats(), MAIN)
    X, Y = rng.uniform(-60, 60, 160), rng.uniform(-24, 24, 160); w = m + u * X[:, None] + n * Y[:, None]; ok = (np.abs(Y) > 19) | (np.abs(X) > 50) & (np.abs(Y) > 8); i = K.poisson(w[:, 0], w[:, 1], 7.5, ok, 34); A.scatter("br_garden_trees", MAIN, can["WS_TROPTREE"], np.c_[w[i], hz(w[i, 0], w[i, 1]) - .2], rng.uniform(0, 6.28, len(i)), rng.uniform(.4, .8, len(i)), rng.integers(0, 7, len(i)))
    for j, (q, nm) in enumerate(((-30, "street"), (0, "plaza"), (24, "street"), (42, "audience"))): p = m + u * q + n * (7.5 if nm == "plaza" else 0); grp(nm, (*p, h1(*p) + .08), math.degrees(-an) + 90, kind="br", lod=2, coll=MAIN, seed=110 + j, scale=.8)


def containers(k, g):
    """freight containers on the pier: ribbed sides, doors with bars, some stacked"""
    for i, x in enumerate(np.arange(38, 126, 7.0)):
        for lv in range(1 + (i % 4 == 1)):
            z = 2.62 * lv; c = [.25, .05, .65, .55, .35, .75, .05, .25][int(g.integers(8))]; x0 = x + .5 * lv; k.box(x0, x0 + 6.0, -3.6, -1.2, z + .02, z + 2.58, PAINT, 0, c)
            for q in np.arange(x0 + .22, x0 + 5.9, .31):
                for y0, y1 in ((-3.65, -3.6), (-1.2, -1.15)): k.box(q, q + .15, y0, y1, z + .18, z + 2.42, PAINT, 0, c)
            for a, b, y0, y1, z0, z1 in ((0, 6, -3.68, -3.6, 0, .16), (0, 6, -3.68, -3.6, 2.44, 2.6), (0, 6, -1.2, -1.12, 0, .16), (0, 6, -1.2, -1.12, 2.44, 2.6), (5.98, 6.06, -3.6, -1.2, 0, .14), (5.98, 6.06, -3.6, -1.2, 2.44, 2.6), (5.98, 6.05, -2.43, -2.37, .1, 2.5)): k.box(x0 + a, x0 + b, y0, y1, z + z0, z + z1, PAINT, 0, c)
            for y in (-3.2, -2.75, -2.05, -1.6): k.box(x0 + 6.02, x0 + 6.07, y - .025, y + .025, z + .1, z + 2.5, METAL)


def waterfront(rng):
    k = K.Kit(); cx, cy, an = 44, 1096, R_(-4)                                              # Flamengo park: six small pitches in use, floodlit
    for i in range(3):
        for j in range(2):
            o = K.Kit().at((cx, cy, 0), an).w(np.array([[-27 + i * 27, -15 + j * 30, 0]]))[0]; z = h1(o[0], o[1]) + .08; k.at((o[0], o[1], z), an + math.pi / 2); k.box(-13.5, 13.5, -10.5, 10.5, -1, .03, LAWN if (i + j) % 3 else SAND_, 0, .4)
            for q in ((-12.6, 12.6, -9.6, -9.5), (-12.6, 12.6, 9.5, 9.6), (-12.6, -12.5, -9.6, 9.6), (12.5, 12.6, -9.6, 9.6), (-.05, .05, -9.6, 9.6), (-12.6, -8.5, -5, -4.9), (-12.6, -8.5, 4.9, 5), (-8.6, -8.5, -5, 5), (8.5, 12.6, -5, -4.9), (8.5, 12.6, 4.9, 5), (8.5, 8.6, -5, 5)): k.box(*q, .03, .045, WHITE)
            for x in (-12.6, 12.6): [k.box(x - .05, x + .05, y - .05, y + .05, 0, 2.2, WHITE) for y in (-2, 2)]; k.box(x - .05, x + .05, -2.05, 2.05, 2.15, 2.25, WHITE)
            for x in (-13.2, 13.2):
                for y in (-10.2, 10.2): k.box(x - .09, x + .09, y - .09, y + .09, 0, 11, METAL); k.box(x - .8, x + .8, y - .15, y + .15, 10.7, 11.2, LAMP, 0, .9)
            for x in np.arange(-13.4, 13.5, 2.4): [k.box(x - .03, x + .03, y - .03, y + .03, 0, 3.2, METAL) for y in (-10.4, 10.4)]
            [k.box(-13.4, 13.4, y - .02, y + .02, zz, zz + .04, METAL) for y in (-10.4, 10.4) for zz in (1.1, 2.1, 3.15)]; grp("match", (o[0], o[1], z + .05), 0, kind="br", lod=2, coll=MAIN, seed=40 + i + 3 * j, scale=.56)
    # cruise pier and ship
    k.at((-20, 1163, 2.4), math.pi); k.box(-18, 132, -4.5, 4.5, -1.0, 0, CONC); [k.box(x - .5, x + .5, y - .5, y + .5, h1(-20 - x, 1163 - y) - 2.4 - 1.5, -1, CONC, 0, .3) for x in range(-12, 132, 8) for y in (-3.6, 3.6)]; k.box(-14, 34, -4, 3, 0, 7, WALL, .3); [k.box(x, x + 3.2, 3.0, 3.1, 1, 6, GLASS, .97 if x % 3 else .5, .2) for x in range(-13, 33, 4)]; k.box(-15, 35, -4.4, 4.4, 7, 7.5, WHITE); containers(k, rng); [k.box(x - .15, x + .15, 4.1, 4.4, 0, .7, DARK) for x in range(-10, 130, 7)]
    s = K.Kit(); ln = 118.0; t = np.linspace(0, 1, 41); hw = 8.2 * np.interp(t, [0, .05, .2, .72, .90, 1], [.80, .92, 1, 1, .62, .02]); zs = [-5.0, -2, .4, 3.2, 6.5, 8.4]; fl = [.30, .72, .90, .97, 1.0, 1.04]; Yq = ln * (t - .5)
    for sd in (-1, 1): V = np.stack([np.stack([sd * hw * f * (1 if zz > 0 else np.interp(t, [0, .1, .8, 1], [.5, 1, 1, .5])), Yq + 5.0 * np.clip((t - .86) / .14, 0, 1)**1.5 * np.clip(zz / 8.4, -.3, 1), 0 * t + zz + .9 * np.clip((t - .8) / .2, 0, 1)**2 * (zz > 5)], 1) for zz, f in zip(zs, fl)]); q = _quads(len(zs), 41, sd < 0); b = np.arange(len(q)) // 40; [s.add(V, q[b == r], HULL if r > 1 else PAINT, True, rnd=.25 if r > 1 else .05) for r in range(len(zs) - 1)]
    V = np.stack([np.stack([-hw * 1.04, Yq, 0 * t + 8.35], 1), np.stack([hw * 1.04, Yq, 0 * t + 8.35], 1)]); s.add(V, _quads(2, 41, True), FRAME, rnd=.3); s.add(np.array([(-6.6, -ln / 2, -5), (6.6, -ln / 2, -5), (6.8, -ln / 2, 8.4), (-6.8, -ln / 2, 8.4)]), [[0, 1, 2, 3]], HULL)
    for yy in np.arange(-ln / 2 + 6, ln / 2 - 16, 3.1):                                       # portholes, a blue line along the hull
        for sd in (-1, 1): w_ = float(np.interp(yy, Yq, hw)); [s.box(*sorted((sd * w_ * f_, sd * (w_ * f_ + .05))), yy, yy + .7, z_, z_ + .7, GLASS, .3, rng.random()) for z_, f_ in ((3.6, .995), (5.5, 1.0))]; s.box(*sorted((sd * w_, sd * (w_ + .07))), yy - .1, yy + 3.0, 7.0, 7.35, PAINT, 0, .25)
    for dk in range(8):
        y0, y1, w = -ln / 2 + 5 + dk * 1.0, ln / 2 - 24 - dk * 2.6, 8.0 - (.0 if dk < 6 else 1.4); z = 8.4 + dk * 2.85; s.box(-w + 1.3, w - 1.3, y0, y1, z, z + 2.85, HULL, 0, .3); s.box(-w, w, y0 - .8, y1 + 1.2, z + 2.68, z + 2.85, HULL, 0, .3)
        for sd in (-1, 1):
            s.box(*sorted((sd * (w - .06), sd * w)), y0, y1, z, z + 1.0, RAILG if dk % 3 else HULL, 0, .5)
            for y in np.arange(y0 + .4, y1 - 2.2, 2.7): s.box(*sorted((sd * (w - 1.32), sd * (w - 1.22))), y, y + 1.9, z + .15, z + 2.3, GLASS, rng.random() * .999, rng.random()); s.box(*sorted((sd * (w - 1.3), sd * w)), y + 2.25, y + 2.35, z, z + 2.68, HULL, 0, .3)
        s.box(-w + 1.6, w - 1.6, y1, y1 + .12, z + .6, z + 2.3, GLASS, .4, .1)
    for y in np.arange(-34, 26, 8.6):
        for sd in (-1, 1): vv, ff = A.sphere(12, 7); s.add(vv * [1.15, 3.4, 1.1] + [sd * 8.7, y, 10.1], ff, PAINT, True, rnd=.62); s.box(*sorted((sd * 7.8, sd * 9.0)), y - 3, y - 2.8, 9, 12.4, HULL); s.box(*sorted((sd * 7.8, sd * 9.0)), y + 2.8, y + 3, 9, 12.4, HULL)
    z = 8.4 + 8 * 2.85; s.lathe([(4.6, z), (3.6, z + 6.8), (2.6, z + 7.6), (0, z + 7.6)], PAINT, (0, -30), 24, rnd=.25, sx=.7, sy=1.25); [s.lathe([(.35, z + 7), (.35, z + 9.4)], DARK, (x, -30), 8) for x in (-.9, 0, .9)]; s.box(-3.6, 3.6, -8, 8, z + .02, z + .10, GLASS, .3); s.box(-4.4, 4.4, -8.8, 8.8, z, z + .06, FRAME, 0, .3); [s.box(sd * 5.6 - .35, sd * 5.6 + .35, y, y + 1.7, z + .2, z + .32, FABRIC, 0, .1) for sd in (-1, 1) for y in np.arange(-20, 18, 1.5)]; s.tube([(0, 24, z), (0, 24.6, z + 9)], .22, HULL, 6); [s.box(-2.2 + i * .3, 2.2 - i * .3, 24, 24.3, z + 4 + i * 1.8, z + 4.15 + i * 1.8, HULL) for i in range(3)]; vv, ff = A.sphere(12, 8); [s.add(vv * 1.1 + [x, y, z + 1.3], ff, HULL, True) for x, y in ((-3, 20), (3, 20), (0, -38))]
    for i in range(46): y = -ln / 2 + 8 + i * (ln - 40) / 46; zz = z + 7.5 - abs(y + 5) * .10; s.box(-.06, .06, y - .06, y + .06, zz, zz + .12, LAMP, 0, .7)
    sc = bpy.data.collections.new("br_src_cruiser"); sc.use_fake_user = True; s.build("br_cruiseship", mats(), sc); K.empties("br_ship", MAIN, sc, [(-92, 1149.5, 0, math.pi / 2)]); s = None
    # marina: pontoons with yachts
    bo = A.link_lib("shared/boats.blend", ["boat_sloop", "boat_cruiser", "boat_express", "boat_superyacht", "boat_speed", "boat_lugger"]); IT = {n: [] for n in bo}
    for j, (x, y, a) in enumerate(((-52, 1098, R_(140)), (-70, 1084, R_(125)), (-94, 1072, R_(110)))):
        k.at((x, y, .7), a); k.box(-6, 34, -1.0, 1.0, -.5, 0, FRAME, 0, .3)
        for q in np.arange(1, 33, 5.0):
            for sd in (-1, 1): k.box(q - .3, q + .3, *sorted((sd, sd * 8)), -.4, -.02, FRAME, 0, .3); p = k.w(np.array([[q + 2.5, sd * 6.0, 0]]))[0]; nm = ["boat_sloop", "boat_cruiser", "boat_sloop", "boat_express", "boat_speed", "boat_lugger"][rng.integers(6)]; (IT[nm].append((p[0], p[1], 0, a + (0 if sd > 0 else math.pi))) if T.shore(np.array([p[0]]), np.array([p[1]]))[0][0] < -4 and rng.random() < .85 else None)
        k.box(33.6, 34, -.1, .1, 0, 3.4, METAL); k.box(33.5, 34.1, -.2, .2, 3.4, 3.8, LAMP)
    IT["boat_superyacht"] += [(-118, 1108, 0, 1.0)]
    for nm, q in IT.items():
        src = bpy.data.collections.new("br_src_" + nm); src.use_fake_user = True; e = bpy.data.objects.new("br_mar_" + nm, None); e.instance_type = "COLLECTION"; e.instance_collection = bo[nm]; src.objects.link(e); q = np.array(q); (A.scatter("br_marina_" + nm, MAIN, src, q[:, :3], q[:, 3], np.ones(len(q))) if len(q) else None)
    # ferris wheel on the rim promenade
    wx, wy = 52, 1183.0; z = h1(wx, wy); a0 = RIM(wx, wy); k.at((wx, wy, z), a0)
    for sd in (-1, 1): [k.tube([(x, sd * 4.2, -1), (0, sd * 1.4, 25)], .45, WHITE, 8) for x in (-9, 9)]
    k.box(-13, 13, -5, 5, -3, .4, STONE); w = K.Kit(); a = np.linspace(0, 2 * math.pi, 65)
    for y in (-1.1, 1.1): w.tube(np.stack([np.cos(a) * 22, 0 * a + y, np.sin(a) * 22], 1), .20, WHITE, 6); w.tube(np.stack([np.cos(a) * 20.4, 0 * a + y, np.sin(a) * 20.4], 1), .12, WHITE, 5)
    for i in range(32): q = i / 32 * 6.283; w.tube([(0, -.9 if i % 2 else .9, 0), (22 * math.cos(q), 1.1 if i % 2 else -1.1, 22 * math.sin(q))], .05, METAL, 4); w.tube([(22 * math.cos(q), -1.1, 22 * math.sin(q)), (22 * math.cos(q), 1.1, 22 * math.sin(q))], .08, WHITE, 4); w.box(22 * math.cos(q) - .15, 22 * math.cos(q) + .15, -1.4, -1.1, 22 * math.sin(q) - .15, 22 * math.sin(q) + .15, LAMP, 0, .9); w.box(22 * math.cos(q) - .15, 22 * math.cos(q) + .15, 1.1, 1.4, 22 * math.sin(q) - .15, 22 * math.sin(q) + .15, LAMP, 0, .9)
    w.lathe([(1.2, -1.6), (1.2, 1.6)], STONE, seg=16); wo = w.build("br_wheel", mats(), MAIN); wo.location = (wx, wy, z + 25); wo.rotation_mode = "YXZ"
    for f, q in ((1, 0), (1801, 2 * math.pi)): wo.rotation_euler = (0, q, a0); wo.keyframe_insert("rotation_euler", frame=f)
    g_ = K.Kit(); g_.lathe([(.6, -2.6), (1.15, -2.3), (1.25, -1.5), (1.25, -.6), (.8, -.1), (0, 0)], GLASS, seg=14, tone=.6, smooth=True); g_.lathe([(1.0, -2.75), (1.2, -2.2)], PAINT, seg=14, rnd=.05); go = g_.build("br_wheel_cabins_src", mats(), None); gs = bpy.data.collections.new("br_src_wheelcabin"); gs.use_fake_user = True; gs.objects.link(go)
    for i in range(16):
        e = bpy.data.objects.new(f"br_wcab_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = gs; MAIN.objects.link(e)
        for f in range(1, 1802, 60): q = i / 16 * 6.283 - (f - 1) / 1800 * 6.283; e.location = (wx + 23 * math.cos(q) * math.cos(a0), wy + 23 * math.cos(q) * math.sin(a0), z + 25 + 23 * math.sin(q)); e.keyframe_insert("location", frame=f)
    k.build("br_waterfront", mats(), MAIN); [grp(nm, (*p, h1(*p) + .05), hd, kind="br", lod=2, coll=MAIN, seed=s_) for nm, p, hd, s_ in (("queue", (40, 1174), 90, 121), ("plaza", (70, 1180), 0, 122), ("market", (24, 1158), 80, 123), ("street", (-8, 1126), 10, 124), ("plaza", (-24, 1160), 0, 125))]


# ------------------------------------------------------------------ jungle: falls, clearings, look-outs, islands
def jungle(rng):
    sp = importlib.util.spec_from_file_location("ismats", os.path.join(ROOT, "countries/is/mats.py")); im = importlib.util.module_from_spec(sp); sp.loader.exec_module(im); fm = im.falling_water("br_fall"); rm = WT.river("br_river", color=(.035, .055, .030), shallow=(.12, .13, .07), speed=2.0, clear=.6, chop=.8, foam=1.0)
    K.river_ribbon("br_junglewater", T.L, T.RIVER[0], MAIN, rm, T.edge_dist); K.fall("br_junglefall", MAIN, fm, (8.6, 354.1), (3, 356), 35.5, 8.0, 5.6, 3, 6, 14)
    n = 340; a, r = rng.uniform(0, 6.28, n), 5 + 15 * rng.random(n)**.7; x, y = 2 + r * np.cos(a), 357 + r * np.sin(a) * .9; k = (hz(x, y) < 20); s = np.clip(rng.lognormal(-.1, .6, n), .3, 2.8); src = bpy.data.collections.new("br_src_junglerock"); src.use_fake_user = True; nr = A.scan_rocks(["rock_moss_set_01", "rock_moss_set_02", "boulder_01"], src, MT.jungle_rock(), 3500, "br_jrock"); A.scatter("br_junglerocks", MAIN, src, np.c_[x, y, hz(x, y) - s * .25][k], a[k], s[k], rng.integers(0, nr, k.sum()), rng.normal(0, .3, (k.sum(), 2)))
    P = np.array(T.RIVER[0]["p"], float); q = K.resample(chaikin(P[:, :2], 2), 3.0); n_ = K.side_of(q); u = rng.uniform(-1, 1, (len(q), 3)); w = np.concatenate([q[:, :2] + n_ * (np.sign(u[:, [j]]) * (4 + 3 * np.abs(u[:, [j]]))) for j in range(3)]); k = (T.shore(w[:, 0], w[:, 1])[0] > 3) & (np.hypot(w[:, 0] - 6, w[:, 1] - 355) > 6); w = w[k]; s = np.clip(rng.lognormal(-.5, .6, len(w)), .2, 1.8); A.scatter("br_riverrocks", MAIN, src, np.c_[w, hz(w[:, 0], w[:, 1]) - s * .2], rng.uniform(0, 6.28, len(w)), s, rng.integers(0, nr, len(w)))
    k = K.Kit()
    def hut(x, y, an, w=5., d=7., kind=0): z = max(h1(x + a, y + b) for a in (-2, 2) for b in (-3, 3)) + .5; k.at((x, y, z), an); k.box(-w / 2 - .6, w / 2 + .6, -d / 2 - 1.6, d / 2 + .3, -.15, 0, FRAME, 0, .3); [k.box(a - .1, a + .1, b - .1, b + .1, -3, 0, FRAME, 0, .3) for a in (-w / 2, 0, w / 2) for b in (-d / 2 - 1.4, 0, d / 2)]; k.box(-w / 2, w / 2, -d / 2, d / 2, 0, 2.7, PAINT if kind else FRAME, 0, (x * .13) % 1 if kind else .3); k.gable(-w / 2, w / 2, -d / 2 - 1.5, d / 2, 2.7, 1.9, FRAME, TILE if kind == 2 else SOIL, .5, rnd=.3); k.box(-.45, .45, -d / 2 - .05, -d / 2, 0, 2.1, DARK); [k.box(a - .45, a + .45, -d / 2 - .06, -d / 2, .9, 1.9, GLASS, .9, .3) for a in (-w * .3, w * .3)]; [k.box(sd * w / 2 - .05, sd * w / 2 + .05, -.6, .6, .9, 1.9, GLASS, .9, .2) for sd in (-1, 1)]; k.box(-w / 2 - .5, -w / 2 - .42, -d / 2 - 1.5, -d / 2 - 1.42, 0, 2.6, FRAME, 0, .3); k.box(w / 2 + .42, w / 2 + .5, -d / 2 - 1.5, -d / 2 - 1.42, 0, 2.6, FRAME, 0, .3)
    for x, y, a in ((-74, 500, .3), (-66, 490, .9), (-52, 492, 2.2), (-48, 504, 2.9), (-60, 509, 3.4), (-78, 508, -.4)): hut(x, y, a)
    for x, y, a in ((-128, 512, .4), (-118, 517, .2), (-108, 512, -.3), (-126, 500, .9), (-112, 500, 2.8)): hut(x, y, a, 5.5, 6.5, 1)
    # fazenda at the tip: big house with veranda, barn, corral, cattle, sugar cane and maize in rows
    x, y = 8, 186; z = max(h1(x + a, y + b) for a in (-8, 8) for b in (-6, 6)); k.at((x, y, z), .15); k.box(-10, 10, -6, 6, -3, .5, STONE); k.box(-8, 8, -4, 4, .5, 4.2, WHITE); [k.box(a - .55, a + .55, -4.05, -3.98, .5 if abs(a) < 1 else 1.3, 3.2, PAINT, 0, .25) for a in np.arange(-6.6, 6.7, 2.2)]; [k.box(a - .55, a + .55, 3.98, 4.05, 1.3, 3.2, PAINT, 0, .25) for a in np.arange(-6.6, 6.7, 2.2)]; [k.box(a - .1, a + .1, b - .1, b + .1, .5, 3.6, WHITE) for a in np.arange(-9.6, 9.7, 2.74) for b in (-5.7, 5.7)]
    V = np.array([(-10.6, -6.6, 3.5), (10.6, -6.6, 3.5), (10.6, 6.6, 3.5), (-10.6, 6.6, 3.5), (-6, 0, 7.4), (6, 0, 7.4)]); k.add(V, [[0, 1, 5, 4], [2, 3, 4, 5]], TILE); k.add(V, [[1, 2, 5], [3, 0, 4]], TILE); hut(-16, 176, 1.2, 7, 11, 2); fa = K.Kit(); K.fence(fa.a, [(-6, 158), (14, 156), (17, 170), (-5, 172), (-6, 158)], hz, 1.3, 2.4, FRAME, 3, .13, True); fa.build("br_corral", mats(), MAIN)
    cw = K.Kit(); vv, ff = A.sphere(12, 8); cw.add(vv * [.36, .85, .42] + [0, 0, 1.05], ff, WHITE, True, rnd=.3); cw.add(vv * [.22, .28, .26] + [0, .42, 1.50], ff, WHITE, True, rnd=.3); cw.add(vv * [.18, .30, .2] + [0, 1.12, 1.22], ff, WHITE, True, rnd=.5); cw.tube([(0, .75, 1.25), (0, 1.0, 1.3)], .19, WHITE, 8); [cw.tube([(sx * .2, sy * .58, .95), (sx * .2, sy * .60, .45), (sx * .2, sy * .56, 0)], [.13, .075, .06], WHITE, 6) for sx in (-1, 1) for sy in (-1, 1)]; [cw.tube([(sx * .10, 1.05, 1.36), (sx * .30, 1.0, 1.52), (sx * .34, .95, 1.75)], [.04, .03, .01], DARK, 5) for sx in (-1, 1)]; [cw.add(vv * [.13, .05, .07] + [sx * .28, 1.0, 1.28], ff, WHITE, True) for sx in (-1, 1)]; cw.tube([(0, -.82, 1.2), (0, -.95, .9), (0, -.93, .5)], .025, WHITE, 4)
    hides = [MT.simple(f"br_zebu_{i}", c_, .85, noise=.6) for i, c_ in enumerate(((.34, .31, .26), (.24, .225, .205), (.21, .12, .065), (.40, .35, .27), (.13, .085, .055)))]; cs = bpy.data.collections.new("br_src_zebu"); cs.use_fake_user = True; ob_ = cw.build("br_zebu", mats(), cs); ob_ = ob_ or cs.objects[0]
    for i in range(1, 5): o_ = ob_.copy(); o_.data = ob_.data.copy(); o_.name = f"br_zebu{i}"; cs.objects.link(o_); o_.data.materials[WHITE] = hides[i]
    ob_.data.materials[WHITE] = hides[0]; cw = None; n = 60; x, y = np.r_[rng.uniform(-4, 15, 26), rng.uniform(-22, 20, 40), rng.uniform(-46, -22, 24)], np.r_[rng.uniform(159, 170, 26), rng.uniform(130, 154, 40), rng.uniform(254, 270, 24)]; ok = (T.edge_dist(x, y) > 5) & (T.L.road(x, y) > 3); i = K.poisson(x, y, 2.3, ok); A.scatter("br_cattle", MAIN, cs, np.c_[x[i], y[i], hz(x[i], y[i])], rng.uniform(0, 6.28, len(i)), rng.uniform(.8, 1.05, len(i)), rng.integers(0, 5, len(i))); print("[br] cattle", len(i))
    crop = K.Kit(("rnd", "tone", "u")); lf = A.leaf_material("br_cropleaf", [(0, (.05, .12, .02)), (.5, (.09, .17, .035)), (1, (.16, .22, .06))], trans=.35)                     # rows: maize, coffee, bananas
    for i in range(60): p0 = np.array([rng.uniform(-.25, .25), (i % 30) * .28 - 4.2, 0]) + [(i // 30) * 1.1 - .55, 0, 0]; m = 9; a = rng.uniform(0, 6.28, m); zz = np.linspace(.2, 1.7, m); v, f = A.leaves(p0 + np.stack([0 * a, 0 * a, zz], 1), A.nrm(np.stack([np.cos(a), np.sin(a), 0 * a + .9], 1)), np.stack([-np.cos(a), -np.sin(a), 0 * a + .8], 1), np.full(m, .75), np.full(m, .08), droop=.6); crop.a.add(v, f, 0, rnd=rng.random())
    crs = bpy.data.collections.new("br_src_crop"); crs.use_fake_user = True; crop.build("br_crop_a", [lf], crs); co = K.Kit(("rnd", "tone", "u")); m = 1500; b = rng.integers(0, 6, m); d = A.nrm(rng.normal(0, 1, (m, 3)) + [0, 0, .3]); v, f = A.leaves(np.stack([rng.normal(0, .1, m), b * 1.6 - 4.0, np.full(m, .75)], 1) + d * [.62, .62, .70] * rng.uniform(.75, 1, (m, 1)), d, A.nrm(d + rng.normal(0, .5, (m, 3))), np.full(m, .22), np.full(m, .10)); co.a.add(v, f, 0, rnd=np.repeat(rng.uniform(0, .45, m), 4) if len(v) == 4 * m else .3); co.build("br_crop_b", [lf], crs)
    P = []; [P.append((x, y, h1(x, y) - .05, .25, 0)) for x in np.arange(-18, 24, 2.3) for y in np.arange(200, 224, 8.6) if T.edge_dist(x, y) > 6 and T.L.road(np.array([x]), np.array([y]))[0] > 2]; [P.append((98 + u * math.cos(-.26) - v * math.sin(-.26), 505 + u * math.sin(-.26) + v * math.cos(-.26), 0, -.26, 1)) for u in np.arange(-19, 20, 2.5) for v in (-9.8, 0, 9.8)]; P = [(a, b, h1(a, b) - .05, c_, e) for a, b, _, c_, e in P]; P = np.array(P); A.scatter("br_crops", MAIN, crs, P[:, :3], P[:, 3], np.ones(len(P)), P[:, 4].astype(int)); hut(116, 498, 1.0, 5, 7, 2)
    bn = K.Kit(("rnd", "tone", "u"))                                                        # banana plants
    for i in range(3): r0 = np.array([[0, 0, 0], [.7, .3, 0], [-.4, .7, 0]][i]); bn.tube([r0, r0 + [0, 0, 1.6], r0 + [0, 0, 2.3]], [.14, .11, .06], 1, 7); a = np.arange(8) * 2.4 + i; v, f = A.leaves(np.tile(r0 + [0, 0, 2.2], (8, 1)), A.nrm(np.stack([np.cos(a), np.sin(a), 0 * a + 1.0], 1)), A.nrm(np.stack([-np.cos(a), -np.sin(a), 0 * a + .9], 1)), np.full(8, 2.1), np.full(8, .42), droop=.55); bn.a.add(v, f, 0, rnd=.6 + .1 * i)
    bs = bpy.data.collections.new("br_src_banana"); bs.use_fake_user = True; bn.build("br_banana", [lf, MT.simple("br_bananastem", (.14, .17, .06), .7, noise=.5)], bs); n = 900; x, y = rng.uniform(-150, 140, n), rng.uniform(140, 560, n); dd = np.min([np.abs(np.hypot(x - a, y - b) - r) for a, b, r in ((-62, 498, 27), (-118, 508, 23), (2, 172, 34), (98, 505, 22), (-34, 262, 17), (66, 418, 12))], 0); ok = (dd < 4) & (T.L.road(x, y) > 2.5) & (T.edge_dist(x, y) > 5) & (T.shore(x, y)[0] > 9); i = K.poisson(x, y, 2.4, ok, 130); A.scatter("br_bananas", MAIN, bs, np.c_[x[i], y[i], hz(x[i], y[i]) - .1], rng.uniform(0, 6.28, len(i)), rng.uniform(.8, 1.35, len(i)))
    # Vista Chinesa: bamboo-look pavilion on its look-out, hang-glider ramp, fort
    x, y = 66, 418; z = h1(x, y); k.at((x, y, z)); k.lathe([(5.2, -3), (5.2, .5), (0, .5)], STONE, seg=8)
    for i in range(8): a = i * math.pi / 4 + math.pi / 8; k.lathe([(.18, .5), (.18, 4.4)], PAINT, (4.2 * math.cos(a), 4.2 * math.sin(a)), 8, rnd=.15)
    k.lathe([(6.2, 4.9), (4.4, 5.0), (3.0, 6.2), (2.6, 7.0)], TILE, seg=8, a0=math.pi / 8, a1=2 * math.pi + math.pi / 8); k.lathe([(2.4, 6.8), (2.4, 7.8), (3.4, 7.7), (1.6, 8.8), (.2, 10.2), (.05, 11.4)], TILE, seg=8, a0=math.pi / 8, a1=2 * math.pi + math.pi / 8); [k.box(5.0 * math.cos(a) - .06, 5.0 * math.cos(a) + .06, 5.0 * math.sin(a) - .06, 5.0 * math.sin(a) + .06, .5, 1.5, WHITE) for a in np.linspace(0, 6.283, 41)]
    x, y = 131, 497; z = h1(x, y); k.at((x, y, z), R_(55)); v = np.array([(-3, -4, .6), (3, -4, .6), (3, 9, -1.2), (-3, 9, -1.2)]); k.add(np.r_[v, v - [0, 0, .25]], K._BF[[0, 2, 3, 4, 5]] if False else [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], FRAME, rnd=.3); [k.box(a - .1, a + .1, b - .1, b + .1, -8, .3 - .14 * (b + 4), FRAME, 0, .3) for a in (-2.6, 2.6) for b in (-3, 1, 5, 8.4)]; hut(120, 487, .6, 5, 7, 1); gl_ = bpy.data.collections.get("br_src_glider"); (K.empties("br_glider_ready", MAIN, gl_, [(127, 491, h1(127, 491) + 2.0, R_(55)), (118, 494, h1(118, 494) + 2.0, 1.9), (131, 484, h1(131, 484) + 2.0, .2)]) if gl_ else None)
    x, y = -158, 541; z = max(h1(x + a, y + b) for a in (-8, 8) for b in (-8, 8)) + .3; k.at((x, y, z), .5)                                        # the small white fort with its guns
    for r0, r1, h_, m_ in ((13, 12.4, 3.2, WHITE), (7.2, 7.0, 6.0, WHITE)): k.lathe([(r0 + .8, -8), (r1 + .3, h_), (r1 - .5, h_), (r1 - .5, h_ - 1.0), (0, h_ - 1.0)], m_, seg=6 if r0 > 10 else 18)
    k.lathe([(1.5, 5), (1.5, 9), (1.8, 9.1), (.1, 10.6)], WHITE, (3, 2), 12); [k.lathe([(1.0, 1.5), (1.0, 4.4), (.1, 5.6)], WHITE, (12.6 * math.cos(a), 12.6 * math.sin(a)), 10) for a in np.arange(6) * math.pi / 3]; k.tube([(0, 0, 5), (0, 0, 14)], .07, WHITE, 5); k.box(0, 3.0, -.03, .03, 11.8, 13.8, PAINT, 0, .35)
    for i in range(12): a = i * .52 + .2; c_, s_ = math.cos(a), math.sin(a); k.tube([(10.2 * c_, 10.2 * s_, 2.7), (12.9 * c_, 12.9 * s_, 3.0)], [.26, .16], DARK, 8)
    k.build("br_jungleplaces", mats(), MAIN)
    pp.crowd([(x_, y_, h1(x_, y_)) for x_, y_ in [(-64 + rng.normal(0, 9), 499 + rng.normal(0, 5)) for _ in range(16)] + [(-118 + rng.normal(0, 8), 507 + rng.normal(0, 5)) for _ in range(16)] + [(4 + rng.normal(0, 10), 176 + rng.normal(0, 5)) for _ in range(10)] + [(98 + rng.normal(0, 9), 505 + rng.normal(0, 6)) for _ in range(8)] + [(126 + rng.normal(0, 3), 491 + rng.normal(0, 3)) for _ in range(7)]], None, "br", 131, {"stand": 3, "talk": 3}, 2, MAIN, name="br_ppl_clearings"); pp.crowd([(66 + 4.4 * math.cos(a), 418 + 4.4 * math.sin(a), h1(66, 418) + .5) for a in rng.uniform(0, 6.28, 9)], None, "br", 132, {"photo": 3, "stand": 1}, 2, MAIN, name="br_ppl_vista")
    bo = A.link_lib("shared/boats.blend", ["boat_skiff", "boat_rowing_wood", "boat_rowing_green", "boat_fisher_blue"]); X, Y = rng.uniform(-200, -140, 500), rng.uniform(552, 600, 500); sd = T.shore(X, Y)[0]; i = K.poisson(X, Y, 5.0, (sd > 14) & (sd < 36), 14); nm = ["boat_rowing_wood", "boat_rowing_green", "boat_skiff"]; [K.empties("br_colony_" + nm[j], MAIN, bo[nm[j]], [(X[q], Y[q], h1(X[q], Y[q]) + .25, 1.3 + rng.normal(0, .3)) for q in i[j::3]]) for j in range(3)]


ISLES = [(-333, 903, 17, 12, 1), (-368, 1018, 25, 17, 2), (-352, 1090, 19, 9, 3), (-251, 1091, 23, 13, 4), (-306, 958, 9, 5, 5), (-330, 862, 8, 4, 6)]
def isle_h(x, y, cx, cy, R, H, s): r = np.hypot(x - cx, y - cy); th = np.arctan2(y - cy, x - cx); q = r / (R * (1 + .28 * fbm(np.cos(th) * 1.4 + s, np.sin(th) * 1.4, 4, 140 + s))); return np.where(q < 1, (H + 3) * (1 - q**2.3)**.75 - 3, -3 - (q - 1) * 34) + (1.5 * fbm(x / 7, y / 7, 5, 150 + s, ridged=True) + .5 * fbm(x / 2, y / 2, 4, 160 + s)) * np.clip(1.4 - q * .7, 0, 1)
def islands(rng):
    m, n = A.material("br_islerock"); co = n("TexCoord").outputs["Object"]; c, h, r, _ = MT.granite(n, co, .7); nz, z = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2], n("SeparateXYZ", Vector=co).outputs[2]; ns = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(co, .3, 6, .7).outputs[0], .5), 1.0); c = n.mix(n.m("MULTIPLY", n.rng(n.m("ADD", nz, ns), .72, .86), n.rng(n.m("ADD", z, n.m("MULTIPLY", ns, 4)), 2.4, 4)), c, n.mix(1.0, tex2(n, "forest_floor", co, 3.5), (.6, .7, .4), "MULTIPLY")); wt = n.rng(n.m("ADD", z, n.m("MULTIPLY", ns, 2.5)), 2.6, 1.0); c = n.mix(wt, c, n.mix(1.0, c, (.30, .29, .27), "MULTIPLY")); c = n.mix(n.m("MULTIPLY", n.rng(z, .9, .3), .7), c, (.035, .040, .014)); A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(wt, r, .3), Normal=n("Bump", Strength=1.0, Distance=.5, Height=h).outputs[0]))
    P, Q, B = [], [], []
    for cx, cy, R, H, s in ISLES:
        t, q = np.meshgrid(np.linspace(0, 2 * math.pi, 97), np.r_[np.linspace(0, 1.2, 34), 1.5, 2.1], indexing="ij"); x, y = cx + np.cos(t) * q * R, cy + np.sin(t) * q * R; z = isle_h(x, y, cx, cy, R, H, s); z[-1] = z[0]; qk = _quads(97, 36); qk = qk[((z > hz(x, y) - 1.6) & (np.hypot(x, y) < 1194) & (T.edge_dist(x, y) > 2)).ravel()[qk].any(1) & ((np.hypot(x, y) < 1197) & (T.edge_dist(x, y) > .8)).ravel()[qk].all(1)]; uq, iv = np.unique(qk.ravel(), return_inverse=True); wedge._mesh(f"br_isle_{s}", np.stack([x, y, z], -1).reshape(-1, 3)[uq], iv.reshape(-1, 4), MAIN, m); k = int(R * R * .55); a, r = rng.uniform(0, 6.28, k), R * .92 * np.sqrt(rng.random(k)); x, y = cx + r * np.cos(a), cy + r * np.sin(a); z = isle_h(x, y, cx, cy, R, H, s); sl = np.hypot(isle_h(x + .7, y, cx, cy, R, H, s) - z, isle_h(x, y + .7, cx, cy, R, H, s) - z) / .7
        ok = (z > 3.2) & (sl < 1.1); i = K.poisson(x, y, 2.4, ok); Q += [(x[j], y[j], z[j] - .4) for j in i]; i = K.poisson(x, y, 6.5, ok, int(R / 1.6)); P += [(x[j], y[j], z[j] - .3) for j in i]; ok = (z > .8) & (z < 6) & (sl < 1.4); i = K.poisson(x, y, 1.5, ok, 40); B += [(x[j], y[j], z[j]) for j in i]
    P, Q = np.array(P), np.array(Q); A.scatter("br_isle_scrub", MAIN, can["WS_JUNGLE_FLOOR"], Q, rng.uniform(0, 6.28, len(Q)), rng.uniform(.4, .9, len(Q)), rng.integers(0, 4, len(Q))); A.scatter("br_isle_trees", MAIN, can["WS_TROPTREE"], P, rng.uniform(0, 6.28, len(P)), rng.uniform(.28, .5, len(P)), rng.integers(0, 7, len(P))); k = rng.random(len(P)) < .7; A.scatter("br_isle_palms", MAIN, pal["WS_PALM_COCO_LOD"], P[k] + [1.5, 1, -.2], rng.uniform(0, 6.28, k.sum()), rng.uniform(.6, 1.0, k.sum()), rng.integers(0, 3, k.sum()))
    b = K.Kit(); vv, ff = A.sphere(8, 6); b.add(vv * [.13, .30, .13] + [0, 0, .28], ff, DARK, True); b.add(vv * [.07, .10, .07] + [0, .27, .50], ff, WHITE, True); b.tube([(0, .30, .50), (0, .52, .44)], [.03, .01], GOLD, 4); [b.box(x - .012, x + .012, -.01, .01, 0, .2, GOLD) for x in (-.05, .05)]; bs = bpy.data.collections.new("br_src_frigate"); bs.use_fake_user = True; b.build("br_seabird", mats(), bs); B = np.array(B); A.scatter("br_seabirds", MAIN, bs, B, rng.uniform(0, 6.28, len(B)), rng.uniform(1.2, 1.7, len(B))); print("[br] sea birds", len(B))
    k = K.Kit(); cx, cy, R, H, s = ISLES[3]; z = float(isle_h(np.array([cx + 2.]), np.array([cy + 1.]), *ISLES[3])[0]); k.at((cx + 2, cy + 1, z)); k.lathe([(2.0, -3), (1.9, 0), (1.35, 10), (2.0, 10.1), (2.0, 10.4)], WHITE, seg=20); k.lathe([(1.0, 10.4), (1.0, 12.2)], GLASS, seg=14, tone=.9); k.lathe([(.45, 10.8), (.45, 11.8)], LAMP, seg=8, rnd=.9); k.lathe([(1.4, 12.2), (.1, 13.4)], PAINT, seg=14, rnd=.05); k.at((cx - 6, cy + 3, z - 1.2), .5); k.box(-3, 3, -2.2, 2.2, -3, 2.8, WHITE); k.gable(-3, 3, -2.2, 2.2, 2.8, 1.3, WHITE, TILE); k.build("br_islelight", mats(), MAIN)


# ------------------------------------------------------------------ roads and traffic
def network(rng):
    ed = lambda x, y: (T.edge_dist(x, y) > .4) & (np.hypot(x, y) > 61.5) & (np.hypot(x, y) < 1199); minor = ("serra", "mirante"); K.roads(CC, T.L, MAIN, lambda R: 1 if R["n"] in minor else 0, [K.road_material("br_road", "asphalt", CC, dash=(.68, .52, .08)), K.road_material("br_dirtroad", "dirt", CC)], lampf, ed)
    print("[br] bridges", [(b[0], b[1].round(), b[2].round()) for b in K.bridges(CC, T.L, MAIN, [M["conc"], MT.simple("br_bridgerail", (.55, .55, .53), .5, noise=.4)], lambda x, y: T.L.river(x, y) < 6.0)]); a = K.Kit(); K.lamp_posts(a.a, lamps(), 8.0, METAL, LAMP, 2.0)
    for R in T.ROADS:                                                                       # kerbed pavements beside the town roads
        if R["n"] in minor: continue
        q = K.road_line(T.L, R); n = K.side_of(q); hw = R["w"]; f = _quads(len(q), 4, False)
        for sd in (-1, 1): ww = np.array([hw, hw + .02, hw + 1.5, hw + 1.52]) * sd; zz = np.array([-.05, .19, .19, -.6]); P = np.dstack([q[:, None, :2] + n[:, None] * ww[None, :, None], q[:, 2:3] + zz[None]]); ok = (ed(P[..., 0], P[..., 1]) & (T._lg(P[..., 0], P[..., 1]) > 3.4)).ravel(); a.a.add(P.reshape(-1, 3), (f if sd > 0 else f[:, ::-1])[ok[f].all(1)], STONE, smooth=False, rnd=.5)
    a.build("br_roadside", mats(), MAIN); tot = 0
    for nm, k, lp in (("norte", 74, 2), ("lagoa", 44, 3), ("centro", 58, 2), ("porto", 50, 2), ("sul", 34, 3), ("vargas", 12, 6), ("teresa", 16, 2), ("serra", 9, 1), ("mirante", 5, 2)):
        R = next(r for r in T.ROADS if r["n"] == nm); q = K.road_line(T.L, R); ok_ = (T.edge_dist(q[:, 0], q[:, 1]) > (8.5 if nm == "lagoa" else 5.0)) & (np.hypot(q[:, 0], q[:, 1]) < 1195.5); e_ = np.flatnonzero(np.diff(np.r_[0, ok_.astype(int), 0])); j_ = np.argmax(e_[1::2] - e_[::2]); q = q[e_[2 * j_]:e_[2 * j_ + 1]]; L_ = K.arclen(q)[-1]; s0 = (np.arange(k) + rng.uniform(.15, .85, k)) * L_ / k; dr = np.where(np.arange(k) % 2, 1, -1) * lp; hw = R["w"]; lane = np.where(np.arange(k) % 4 < 2, .30, .72) if hw > 4 else np.full(k, .5); of = hw * lane * np.sign(dr); ty = np.where(rng.random(k) < (.22 if hw > 4 else .05), 6 + rng.integers(0, 3, k), np.where(rng.random(k) < .30, 9 + rng.integers(0, 2, k), rng.integers(0, 6, k))); A.traffic(f"br_tr_{nm}", MAIN, cars, q + [0, 0, .07], s0, dr, of, ty); A.traffic(f"br_trl_{nm}", MAIN, ls_, q + [0, 0, .07], s0, dr, of, ((ty > 5) & (ty < 9)).astype(int)); tot += k
    print("[br] vehicles on the new roads", tot)


def vista_zone(x, y, pad=0.0):
    """open slope below Christ: the eclipse in the fold is seen along the line (96, 908, 88) - (85, 806, 157), nothing tall may stand there"""
    p, q = np.array((97.5, 924.0)), np.array((85.0, 800.0)); d = q - p; t = np.clip(((np.asarray(x, float) - p[0]) * d[0] + (np.asarray(y, float) - p[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(x - p[0] - t * d[0], y - p[1] - t * d[1]) < 20 + 8 * t + pad * .45


def no_forest(x, y, pad=0.0):
    """True where the fill needs open ground"""
    m = (PLOT(x, y) < 1.0 + pad * .45) | (T.L.road(x, y) < 3.4 + pad * .75) | (T.L.river(x, y) < 1.5 + pad * .5) | (T._lg(x, y) < 24 + pad * .4) | (T._np(x, y) < 5 + pad * .3) | ((x > 296) & (y > 740) & (hz(x, y) < 10)) | (np.hypot(x - T.FAV2[0], y - T.FAV2[1]) < 74 + pad * .5) | (cog_d(x, y) < 2.6 + pad * .45) | (np.hypot(x - T.CORC[0], y - T.CORC[1]) < 15 + pad * .9)
    for a, b, r in ((-62, 498, 25), (98, 505, 21), (-118, 508, 22), (2, 172, 31), (-34, 262, 16), (66, 418, 7), (128, 492, 9), (3, 357, 9), (30, 1040, 22), (-158, 541, 14), (70, 934, 12), (4, 142, 18), (162, 848, 13)): m |= np.hypot(x - a, y - b) < r + pad * .6
    cx, cy, a, w, d = 292, 860, R_(58), 64, 26; u, v = (x - cx) * math.cos(a) + (y - cy) * math.sin(a), -(x - cx) * math.sin(a) + (y - cy) * math.cos(a); return m | ((np.abs(u) < w + pad * .5) & (np.abs(v) < d + pad * .5))


def bloom(rng):
    """giants above the canopy, flowering ipe and quaresmeira, silver cecropias, mist in the valleys"""
    src = bpy.data.collections.new("br_src_bloom"); src.use_fake_user = True; T_ = [o for o in can["WS_TROPTREE"].all_objects if o.type == "MESH"]; cols = [((.72, .44, .02), (.80, .58, .05)), ((.36, .05, .40), (.50, .12, .52)), ((.62, .16, .30), (.74, .34, .44)), ((.62, .13, .02), (.72, .24, .04)), ((.30, .36, .30), (.42, .47, .40)), ((.60, .56, .46), (.74, .72, .62))]
    for i, (a, b) in enumerate(cols):
        o = T_[[0, 2, 4, 1, 5, 3][i] % len(T_)]; me = o.data.copy(); lf = A.leaf_material(f"br_bloom_{i}", [(0, tuple(v * .55 for v in a)), (.35, a), (.8, b), (1, (.07, .13, .03))], trans=.35)
        for j, m in enumerate(me.materials): (me.materials.__setitem__(j, lf) if m and any(q in m.name.lower() for q in ("leaf", "leaves", "foli", "crown")) else None)
        e = bpy.data.objects.new(f"br_bloom_{i}", me); src.objects.link(e)
    print("[br] tree materials", [m.name for m in T_[0].data.materials if m]); N_ = 9000; x, y = rng.uniform(-420, 420, N_), rng.uniform(95, 1190, N_); f = forest_mask(x, y, 7); w = rng.random(N_) < .25 + .9 * sm(.0, .35, fbm(x / 55, y / 55, 4, 171)); i = K.poisson(x, y, 15, f & w, 330); typ = (fbm(x[i] / 40, y[i] / 40, 3, 172) * 9 + rng.uniform(0, 3, len(i))).astype(int) % 6
    A.scatter("br_bloomtrees", MAIN, src, np.c_[x[i], y[i], hz(x[i], y[i]) + 1.0], rng.uniform(0, 6.28, len(i)), rng.uniform(.85, 1.25, len(i)), typ); print("[br] flowering trees", len(i)); x, y = rng.uniform(-420, 420, 5000), rng.uniform(110, 1190, 5000); f = forest_mask(x, y, 12); j = K.poisson(x, y, 27, f, 170); s = rng.uniform(1.35, 1.9, len(j)); A.scatter("br_giants", MAIN, can["WS_TROPTREE"], np.c_[x[j], y[j], hz(x[j], y[j]) - .5], rng.uniform(0, 6.28, len(j)), np.stack([s * .95, s * .95, s], 1), rng.integers(0, 7, len(j))); print("[br] giants", len(j))
    X, Y = rng.uniform(-300, 330, 3000), rng.uniform(150, 900, 3000); f = forest_mask(X, Y, 6); low = hz(X, Y) < np.mean([hz(X + a, Y + b) for a, b in ((35, 0), (-35, 0), (0, 35), (0, -35))], 0) - 1.5; i = K.poisson(X, Y, 26, f & low, 46); K.steam("br_mist", MAIN, np.c_[X[i], Y[i], hz(X[i], Y[i]) + 9], 34, 15, 9, .30, (.90, .92, .93), .02, lean=.6)


COG_ = np.array([(122, 986), (126, 968), (140, 948), (151, 922), (140, 898), (118, 884), (102, 868), (108, 850), (118, 836), (108, 824), (98, 819)], float)
_cog = []
def cog():
    """cog railway up Corcovado: x, y, z of the rails, metre by metre"""
    if not _cog:
        q = K.resample(K.chaikin(COG_, 3), 1.0)[:, :2]; g = hz(q[:, 0], q[:, 1]) + .7; z = g.copy(); w = np.hanning(33); w /= w.sum()
        for _ in range(6): z = np.maximum(np.convolve(np.pad(z, 16, "edge"), w, "valid"), g)
        w = np.hanning(9); w /= w.sum(); z = np.convolve(np.pad(z, 4, "edge"), w, "valid") + .15; _cog.append(np.c_[q, z])
    return _cog[0]
def cog_d(x, y): q = cog()[::3]; x, y = np.asarray(x, float), np.asarray(y, float); return np.min([np.hypot(x - a, y - b) for a, b, _ in q], 0)


def night_point(nm, p, watt, col=(1, .66, .34), size=.25):
    l = bpy.data.lights.new(nm, "POINT"); l.color = col; l.shadow_soft_size = size; l.energy = 0; o = bpy.data.objects.new(nm, l); MAIN.objects.link(o); o.location = p
    d = l.driver_add("energy").driver; d.type = "SCRIPTED"; a = d.variables.new(); a.name = "n"; a.type = "SINGLE_PROP"; a.targets[0].id = bpy.data.objects["br_NIGHT"]; a.targets[0].data_path = '["night"]'; d.expression = f"n * {watt}"


def corcovado(rng):
    """the old red cog train through the forest up to the statue, its two stations, lamps along the line and under the trees, viewing decks, cafe and souvenir stalls"""
    q = cog(); n = K.side_of(q); L_ = len(q); k = K.Kit(); up = np.array([0, 0, 1.0]); off = lambda d, h: np.c_[q[:, :2] + n * d, q[:, 2] + h]
    for d in (-.5, .5): k.tube(off(d, .12)[::2], .07, METAL, 5)
    k.tube(off(0, .10)[::2], .09, DARK, 5)
    for d in (-.95, .95): k.tube(off(d, -.22)[::2], .16, DARK, 5)
    for i in range(0, L_ - 1, 1): a = math.atan2(n[i][1], n[i][0]); k.at(q[i], a); k.box(-1.25, 1.25, -.13, .13, -.12, .05, FRAME, 0, .62)
    for i in range(3, L_ - 2, 6):
        a = math.atan2(n[i][1], n[i][0]); g = float(hz(*q[i, :2])); h = q[i, 2] - g; k.at(q[i], a)
        if h > 1.0:
            for d in (-1, 1): k.tube([(d * .9, 0, -.3), (d * (1.0 + h * .12), 0, -h - .6)], .17, DARK, 6)
            for z in np.arange(-1.2, -h, -3.2): k.box(-1.1 - z * -.12, 1.1 + z * -.12, -.06, .06, z - .1, z + .1, DARK)
        else: k.box(-1.5, 1.5, -.5, .5, -1.6, -.2, STONE)
    k.at()                                                                                 # back to world axes: the handrail is given in metres of the slice
    for d in (1.75,):
        k.tube(off(d, 1.0)[::3], .035, METAL, 4); k.tube(off(d, .5)[::3], .025, METAL, 4)
        for i in range(0, L_, 3): k.at(q[i], math.atan2(n[i][1], n[i][0])); k.box(d - .04, d + .04, -.04, .04, -.5, 1.05, METAL); k.box(1.2, 1.8, -1.6, 1.6, -.12, -.02, FRAME, 0, .3)
    lamps_ = []
    for j, i in enumerate(range(8, L_ - 4, 13)): sd = 1 if j % 2 else -1; k.at(q[i], math.atan2(n[i][1], n[i][0]) + (0 if sd > 0 else math.pi)); k.box(1.95, 2.07, -.06, .06, -2.5, 4.4, DARK); k.box(1.3, 2.05, -.04, .04, 4.3, 4.4, DARK); k.box(1.22, 1.48, -.10, .10, 4.06, 4.3, WARM, 0, .3); lamps_.append(k.w(np.array([[1.35, 0, 3.8]]))[0])
    # stations
    def station(i, side, W, nm):
        a = math.atan2(n[i][1], n[i][0]); k.at(q[i], a); s = side; X = lambda u, v: sorted((s * u, s * v)); k.box(*X(1.6, 6.2), -W, W, -5, .75, STONE, 0, .4); k.box(*X(3.6, 6.0), -W + 2, W - 2, .75, 4.2, WALL, 0, .22); [k.box(*X(3.5, 3.62), y - .7, y + .7, .9, 3.2, GLASS, .98, rng.random()) for y in np.arange(-W + 3.2, W - 2.6, 2.4)]; k.box(*X(.9, 6.6), -W, W, 4.2, 4.45, FRAME, 0, .62); [k.box(*X(1.75, 1.9), y - .08, y + .08, .75, 4.2, WHITE) for y in np.arange(-W + .5, W, 3.0)]; [k.box(*X(2.2, 2.5), y - .5, y + .5, 4.0, 4.12, LAMP, 0, .5) for y in np.arange(-W + 1.5, W, 3.0)]; [k.box(*X(2.7, 3.2), y - .9, y + .9, 1.15, 1.25, FRAME, 0, .3) for y in np.arange(-W + 3, W - 2, 4.0)]; k.box(*X(3.4, 3.6), -2.2, 2.2, 3.4, 4.0, WHITE)
        v = [(*k.w(np.array([[s * .8, -W - .3, 4.45]]))[0],)]; return k.w(np.array([[s * 2.4, y, .78] for y in np.linspace(-W + 1, W - 1, 11)], float)), a
    P0, a0 = station(9, 1, 8, "low"); P1, a1 = station(L_ - 9, -1, 7, "top")
    k.build("br_cog_line", mats(), MAIN); pp.crowd([tuple(p) for p in np.r_[P0, P1]], None, "br", 811, {"stand": 4, "talk": 3, "photo": 2}, 1, MAIN, name="br_ppl_cog")
    # trains: two red cars, one going up, one coming down
    t = K.Kit(); B = t.box
    for c0 in (-12.4, .3):
        c1 = c0 + 12.1; B(-1.3, 1.3, c0, c1, .55, .8, DARK); B(-1.35, 1.35, c0, c1, .8, 1.75, PAINT, 0, .02); B(-1.36, 1.36, c0 + .05, c1 - .05, 1.62, 1.75, PAINT, 0, .16); B(-1.35, 1.35, c0, c1, 2.95, 3.12, PAINT, 0, .02); B(-1.4, 1.4, c0 - .1, c1 + .1, 3.12, 3.28, WHITE); B(-.9, .9, c0 + 1, c1 - 1, 3.28, 3.5, WHITE); B(-1.0, 1.0, c0 + .4, c1 - .4, 2.98, 3.05, LAMP, 0, .7)
        for y in np.linspace(c0 + .05, c1 - .15, 9): [B(x - .05, x + .05, y, y + .12, 1.75, 2.95, PAINT, 0, .02) for x in (-1.3, 1.3)]
        for y in (c0, c1 - .08): B(-1.3, 1.3, y, y + .08, 1.75, 2.95, GLASS, .5, .2)
        for y in np.arange(c0 + 1.2, c1 - .8, 1.45):
            for x in (-.85, -.35, .4, .9):
                if rng.random() < .72: v, f = A.sphere(7, 5); t.add(v * [.21, .16, .38] + [x, y, 1.72], f, FABRIC, True, rnd=rng.random()); t.add(v * [.10, .11, .14] + [x, y, 2.30], f, SOIL if rng.random() < .5 else SAND_, True)
        [t.tube([(x, y - .01, .42), (x + .12, y - .01, .42)], .36, DARK, 10) for x in (-.6, .5) for y in (c0 + 2, c0 + 4, c1 - 4, c1 - 2)]
    [B(x - .16, x + .16, 12.4, 12.5, 1.1, 1.4, LAMP, 0, .9) for x in (-.8, .8)]; [B(x - .16, x + .16, -12.5, -12.4, 1.1, 1.4, LAMP, 0, .3) for x in (-.8, .8)]
    sc = bpy.data.collections.new("br_src_cogtrain"); sc.use_fake_user = True; t.build("br_cogtrain", mats(), sc)
    from mathutils import Matrix, Vector
    s = K.arclen(q); at = lambda v: np.array([np.interp(v, s, q[:, j]) for j in range(3)]); a_, b_ = 21.0, s[-1] - 20.0
    for nm, f0 in (("br_cog_a", 0.0), ("br_cog_b", 1.0)):
        e = bpy.data.objects.new(nm, None); e.instance_type = "COLLECTION"; e.instance_collection = sc; MAIN.objects.link(e); e.rotation_mode = "QUATERNION"; last = None
        for f in range(1, 1802, 20):
            u = (f - 1) / 1800 * 2 + f0; u = abs((u % 2) - 1); u = a_ + (b_ - a_) * float(sm(0.03, .97, u)); d = Vector(at(u + 7) - at(u - 7)).normalized(); x = d.cross(Vector((0, 0, 1))).normalized(); m = Matrix((x, d, x.cross(d))).transposed(); r = m.to_quaternion(); r = -r if last and r.dot(last) < 0 else r; last = r; e.location = (at(u + 7) + at(u - 7)) / 2 + np.array([0, 0, .1]); e.rotation_quaternion = r; e.keyframe_insert("location", frame=f); e.keyframe_insert("rotation_quaternion", frame=f)
        for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    # light under the trees at night: along the line, the road, the villas, round the terrace
    for i, p in enumerate(lamps_[::2]): night_point(f"br_cog_lamp_{i}", p, 3200 if math.hypot(p[0] - CX, p[1] - CY) > 48 else 700)
    for i, (rr, aa, col) in enumerate(((34, 2.2, (.62, .82, 1)), (36, 2.9, (.70, 1, .62)), (40, 3.6, (1, .80, .52)), (52, 2.6, (.70, 1, .62)), (56, 3.2, (.62, .82, 1)), (44, 1.4, (1, .80, .52)), (44, 4.6, (.70, 1, .62)), (46, 5.6, (.62, .82, 1)))):          # the forest round the statue is lit too, softly, from masts in the trees
        x, y = CX + rr * math.cos(aa), CY + rr * math.sin(aa); z = float(hz(x, y)); fo_ = A.night_lamp(f"br_forest_lamp_{i}", CC, MAIN, (x + 9 * math.cos(aa), y + 9 * math.sin(aa), z + 24), (CX + rr * .55 * math.cos(aa), CY + rr * .55 * math.sin(aa), float(hz(CX + rr * .55 * math.cos(aa), CY + rr * .55 * math.sin(aa))) + 6), 15000, col, 125, 1.2); fo_.data.animation_data.drivers[0].driver.expression += " * min(1, max(0, (abs(frame - 1531.5) - 24) / 10))"          # off during the eclipse
    R = next(r for r in T.ROADS if r["n"] == "teresa"); r_ = K.resample(K.road_line(T.L, R), 34)[2:]; [night_point(f"br_wood_lamp_{i}", (p[0] + 2.5, p[1] + 2.5, p[2] + 6.5), 2300, (1, .70, .40)) for i, p in enumerate(r_[:9])]
    d = K.Kit(); ps = []
    for i in range(14):                                                                     # lamps, benches, telescopes on the terrace
        a = i / 14 * 6.283 + .2; x, y = CX + 10.3 * math.cos(a), CY + 10.3 * math.sin(a); d.at((x, y, CZ + .1), a); d.box(-.05, .05, -.05, .05, 0, 3.2, DARK); vv, ff = A.sphere(10, 7); d.add(vv * .15 + [0, 0, 3.4], ff, WARM, True, rnd=.8); (i % 3 == 0) and [d.box(.3, .42, -.06, .06, 0, 1.3, METAL), d.tube([(.1, 0, 1.3), (.7, 0, 1.45)], .09, TANK, 8, rnd=.2)]; ps.append((x, y, CZ + 3.4))
    for j, (a, w) in enumerate(((3.4, 5.5), (4.6, 4.0), (5.6, 5.0))):                       # cafe and souvenir decks hanging on the slope
        x, y = CX + 17.5 * math.cos(a), CY + 17.5 * math.sin(a); d.at((x, y, CZ - 4.2), a - math.pi / 2); d.box(-w, w, -3.6, 3.4, -.3, 0, FRAME, 0, .62); [d.box(u - .15, u + .15, v - .15, v + .15, -14, -.3, CONC) for u in (-w + .3, w - .3) for v in (-3.3, 0, 3.1)]; d.box(-w, w, -3.6, -.6, 0, 2.9, WHITE); d.box(-w + .3, w - .3, -.6, -.52, .5, 2.4, GLASS, .98, .2); d.box(-w - .3, w + .3, -3.9, 1.2, 2.9, 3.1, PAINT, 0, .32 + .15 * j)
        [d.box(u - .1, u + .1, 1.0, 1.1, 2.5, 2.8, WARM, 0, .4) for u in np.arange(-w + .5, w, 1.4)]; [d.box(u - .03, u + .03, 3.3, 3.36, 0, 1.05, METAL) for u in np.arange(-w, w + .1, .9)]; d.box(-w, w, 3.28, 3.38, 1.0, 1.08, METAL); [d.lathe([(.4, .70), (.4, .74), (0, .74)], WHITE, (u, 2.1), 10) for u in np.arange(-w + 1, w - .5, 1.7)]
        W = d.w(np.array([[u, v, .02] for u in np.arange(-w + .8, w - .4, 1.5) for v in (.7, 2.7)], float)); pp.crowd([tuple(p) for p in W], None, "br", 820 + j, {"stand": 4, "talk": 3, "photo": 2}, 1, MAIN, name=f"br_ppl_deck{j}"); night_point(f"br_deck_lamp_{j}", d.w(np.array([[0, 2.2, 2.6]]))[0], 900)
    d.build("br_terrace_lamps", mats(), MAIN); [night_point(f"br_terr_lamp_{i}", p, 500, (1, .82, .58)) for i, p in enumerate(ps[::4])]; print("[br] cog railway", L_, "m, lights", len(lamps_[::2]) + 9 + 3 + 4)


def in_keep(x, y, pad=1.0):
    """inside a plot that belongs to a big building or a pitch"""
    m = np.zeros(np.shape(x), bool)
    for kx, ky, a, w, d in KEEP:
        if (kx, ky) in (MARA, CATH, (30, 1040), (217, 700)): continue
        u, v = (x - kx) * math.cos(a) + (y - ky) * math.sin(a), -(x - kx) * math.sin(a) + (y - ky) * math.cos(a); m |= (np.abs(u) < w / 2 + pad) & (np.abs(v) < d / 2 + pad)
    return m | (((x - MARA[0]) / 65)**2 + ((y - MARA[1]) / 54)**2 < 1) | (np.hypot(x - CATH[0], y - CATH[1]) < 31) | (np.hypot(x - 30, y - 1040) < 19) | (T._lg(x, y) < 1.5)


def street_props():
    c = bpy.data.collections.new("br_src_streetprops"); c.use_fake_user = True; g = np.random.default_rng(77)
    def P(i, f): k = K.Kit(); f(k, k.box); k.build(f"br_sprop_{i:02d}", mats(), c)
    def kiosk(k, B, q=.1): B(-1.6, 1.6, -1.2, 1.2, 0, .12, CONC); B(-1.5, 1.5, -1.1, 1.1, .1, 1.05, PAINT, 0, q); B(-1.5, 1.5, 1.0, 1.1, 1.0, 2.5, PAINT, 0, q); [B(x - .05, x + .05, y - .05, y + .05, 1, 2.5, METAL) for x in (-1.45, 1.45) for y in (-1.05, 1.05)]; B(-2.0, 2.0, -1.7, 1.5, 2.5, 2.7, PAINT, 0, q + .12); B(-1.3, 1.3, .8, 1.0, 1.1, 2.3, FABRIC, 0, .8); [B(x, x + .3, -.9, -.6, 1.05, 1.3, PAINT, 0, abs(x * 3.7) % 1) for x in np.arange(-1.3, 1.2, .36)]; B(-1.6, 1.6, -1.72, -1.68, 2.35, 2.85, PAINT, 0, .62)
    def stop(k, B): B(-2.4, 2.4, .5, .6, .2, 2.4, RAILG); B(-2.6, 2.6, -.9, .8, 2.4, 2.55, METAL); [B(x - .05, x + .05, .5, .6, 0, 2.4, METAL) for x in (-2.4, 0, 2.4)]; B(-1.8, 1.0, .1, .45, .45, .52, FRAME, 0, .3); B(2.5, 2.6, -.8, .6, .3, 2.3, PAINT, 0, .3); B(-3.1, -3.0, -.1, .1, 0, 2.9, METAL); B(-3.35, -2.75, -.05, .05, 2.4, 2.9, PAINT, 0, .22)
    def bench(k, B): B(-1, 1, -.25, .25, .42, .50, FRAME, 0, .3); B(-1, 1, .22, .28, .5, .95, FRAME, 0, .3); [B(x - .06, x + .06, -.2, .25, 0, .42, CONC) for x in (-.8, .8)]; B(1.5, 1.9, -.2, .2, 0, .95, PAINT, 0, .62); B(-2.6, -1.5, -.5, .5, 0, .5, STONE); B(-2.5, -1.6, -.4, .4, .5, 1.1, PLANT, 0, .3)
    def bed(k, B): B(-3, 3, -1.4, 1.4, 0, .35, STONE); B(-2.8, 2.8, -1.2, 1.2, .35, .42, SOIL); [k.add(*ball_((g.uniform(-2.5, 2.5), g.uniform(-1, 1), .5), g.uniform(.2, .5)), PLANT if g.random() < .6 else PAINT, True, rnd=[.05, .16, .45][g.integers(3)]) for _ in range(26)]
    def ball_(c, r): v, f = A.sphere(7, 5); return v * [r, r, r * .8] + np.array(c), f
    def cart(k, B): B(-.9, .9, -.45, .45, .5, 1.15, PAINT, 0, g.random()); k.lathe([(.04, 1.1), (.04, 2.5), (1.4, 2.35), (0, 2.8)], FABRIC, (0, 0), 10, rnd=.3); [k.tube([(x, y, .28), (x, y + .06, .28)], .28, DARK, 10) for x in (-.6, .6) for y in (-.5, .45)]; [B(x, x + .2, -.3, .3, 1.15, 1.35, PAINT, 0, g.random()) for x in np.arange(-.8, .7, .3)]
    def tables(k, B):
        for x, y in ((-2, -1), (0, 1), (2, -.6)):
            k.lathe([(.45, .72), (.45, .76), (0, .76)], WHITE, (x, y), 10); B(x - .03, x + .03, y - .03, y + .03, 0, .72, METAL); [B(x + a - .2, x + a + .2, y + b - .2, y + b + .2, .42, .47, PAINT, 0, .12) for a, b in ((-.8, 0), (.8, 0), (0, .8))]; [B(x + a * 1.22 - .03, x + a * 1.22 + .03, y - .2, y + .2, .47, .9, PAINT, 0, .12) for a in (-.8, .8)]
            k.lathe([(1.5, 2.1), (0, 2.7)], FABRIC, (x, y), 8, rnd=(x + 3) / 7); B(x - .03, x + .03, y - .03, y + .03, .7, 2.6, METAL)
    def pole(k, B): B(-.09, .09, -.09, .09, 0, 9, STONE); B(-1, 1, -.06, .06, 8.2, 8.35, FRAME, 0, .3); B(.2, .8, -.3, .3, 6.6, 7.6, METAL); B(-.05, .05, -1.6, 0, 7.2, 7.3, METAL); B(-.15, .15, -1.9, -1.4, 7.1, 7.2, LAMP, 0, .5); B(-.4, .4, .1, .16, 2.4, 3.3, PAINT, 0, .3)
    def sign(k, B): B(-.12, .12, -.12, .12, 0, 5.4, METAL); B(-2.4, 2.4, -.1, .1, 4.2, 6.8, PAINT, 0, .22); B(-2.2, 2.2, -.13, -.1, 4.4, 6.6, FABRIC, 0, .5); B(-2.4, 2.4, -.5, -.4, 6.9, 7, LAMP, 0, .9)
    def statue(k, B): B(-1.6, 1.6, -1.6, 1.6, 0, .4, STONE); B(-1.1, 1.1, -1.1, 1.1, .4, 2.6, STONE, 0, .8); k.tube([(-.2, 0, 2.6), (-.15, 0, 3.6)], .16, TANK, 7, rnd=.2); k.tube([(.2, 0, 2.6), (.15, 0, 3.6)], .16, TANK, 7, rnd=.2); k.tube([(0, 0, 3.5), (0, 0, 4.4)], .30, TANK, 8, rnd=.2); k.tube([(.1, 0, 4.2), (.9, -.2, 4.9)], .10, TANK, 6, rnd=.2); v, f = A.sphere(8, 6); k.add(v * .2 + [0, 0, 4.75], f, TANK, True, rnd=.2)
    for i, f in enumerate((kiosk, lambda k, B: kiosk(k, B, .32), lambda k, B: kiosk(k, B, .62), stop, bench, bed, cart, tables, pole, sign, statue, bed, bench, cart, tables)): P(i, f)
    return c


def infill(rng):
    """what stands between the buildings: trees, palms, parked cars, kiosks, tables, benches, poles, people"""
    N_ = 60000; X, Y = rng.uniform(-60, 440, N_), rng.uniform(600, 1192, N_); ok = (city_ground(X, Y) > .5) | ((lawn(X, Y) > .5) & (np.hypot(X - 150, Y - 1048) > 30)); ok &= (PLOT(X, Y) > 1.3) & (T.L.road(X, Y) > 2.2) & (T.shore(X, Y)[0] > 9) & (T.edge_dist(X, Y) > 7.5) & (np.hypot(X, Y) < 1186) & ~in_keep(X, Y, .6) & (np.abs(X - 70) > 3.2) & (SL(X, Y) < .5) & (np.hypot(X - T.FAV2[0], Y - T.FAV2[1]) > 74) & (np.hypot(X - 52, Y - 1183) > 17)
    X, Y = X[ok], Y[ok]; Z = hz(X, Y); pl = PLOT(X, Y); i = K.poisson(X, Y, 5.4, pl > 2.4); r = rng.random(len(i)); g_ = fbm(X[i] / 30, Y[i] / 30, 3, 231); tr = i[(r < .46 + .5 * g_)] if isinstance(i, np.ndarray) else np.array(i)[r < .46 + .5 * g_]; ot = np.setdiff1d(np.array(i), tr)
    A.scatter("br_infill_trees", MAIN, can["WS_TROPTREE"], np.c_[X[tr], Y[tr], Z[tr] - .1], rng.uniform(0, 6.28, len(tr)), rng.uniform(.26, .46, len(tr)) * np.clip(pl[tr] / 6, .7, 1.25), rng.integers(0, 7, len(tr))); r = rng.random(len(ot)); pm, cr, pr = ot[r < .22], ot[(r > .22) & (r < .50)], ot[r > .50]
    A.scatter("br_infill_palms", MAIN, pal["WS_PALM_COCO_LOD"], np.c_[X[pm], Y[pm], Z[pm] - .05], rng.uniform(0, 6.28, len(pm)), rng.uniform(.6, 1.0, len(pm)), rng.integers(0, 3, len(pm))); pa = np.array([min(_c["taken"][len(KEEP):], key=lambda q: math.hypot(X[j] - q[0], Y[j] - q[1]))[2] for j in np.r_[cr, pr]]); ca, pa = pa[:len(cr)], pa[len(cr):]
    A.scatter("br_infill_cars", MAIN, cars, np.c_[X[cr], Y[cr], Z[cr] + .03], ca + rng.choice([0, math.pi], len(cr)), np.ones(len(cr)), np.where(rng.random(len(cr)) < .25, 9, rng.integers(0, 6, len(cr)))); A.scatter("br_infill_props", MAIN, street_props(), np.c_[X[pr], Y[pr], Z[pr] + .01], pa + rng.integers(0, 4, len(pr)) * math.pi / 2, np.ones(len(pr)), rng.integers(0, 15, len(pr)))
    n = 0
    for j in K.poisson(X, Y, 24, pl > 3.0, 60): a = min(_c["taken"][len(KEEP):], key=lambda q: math.hypot(X[j] - q[0], Y[j] - q[1]))[2]; grp(["street", "market", "plaza", "street"][n % 4], (X[j], Y[j], Z[j] + .02), 90 - math.degrees(a), kind="br", lod=2, coll=MAIN, seed=900 + n, scale=.8, fit=lambda x, y: hz(x, y) + .02); n += 1
    print("[br] infill: trees", len(tr), "palms", len(pm), "cars", len(cr), "props", len(pr), "groups", n)


def edges(rng):
    """green strips along the cut, promenade with balustrade on the rim"""
    N_ = 26000; r, sd = rng.uniform(75, 1192, N_), rng.choice([-1, 1], N_); e = rng.uniform(1.3, 10, N_); a = sd * (H_ - e / r); X, Y = r * np.sin(a), r * np.cos(a); ok = (T.shore(X, Y)[0] > 7) & (T.L.road(X, Y) > 1.6) & (T.L.river(X, Y) > 2) & (T._lg(X, Y) > 5) & (PLOT(X, Y) > 1) & (hz(X, Y) < 40); X, Y, e = X[ok], Y[ok], e[ok]; i = np.array(K.poisson(X, Y, 1.9)); A.scatter("br_edge_scrub", MAIN, can["WS_JUNGLE_FLOOR"], np.c_[X[i], Y[i], hz(X[i], Y[i]) - .25], rng.uniform(0, 6.28, len(i)), np.clip(e[i] * .13, .22, .85) * rng.uniform(.7, 1.1, len(i)), rng.integers(0, 4, len(i))); j = np.array(K.poisson(X, Y, 6.5, e > 5.5)); A.scatter("br_edge_trees", MAIN, can["WS_TROPTREE"], np.c_[X[j], Y[j], hz(X[j], Y[j]) - .2], rng.uniform(0, 6.28, len(j)), rng.uniform(.16, .24, len(j)) * np.clip(e[j] / 7, .8, 1.3), rng.integers(0, 7, len(j))); print("[br] edge plants", len(i), len(j))
    s = np.arange(-30, 452, 1.5); an = s / 1200; k = K.Kit(); f = _quads(len(s), 2, False)
    for r0, r1, m, z in ((1187.4, 1195.6, STONE, .16), (1195.6, 1196.2, WHITE, .30), (1186.9, 1187.4, CONC, .22)):
        P = np.stack([np.stack([q * np.sin(an), q * np.cos(an), hz(1190 * np.sin(an), 1190 * np.cos(an)) + z], 1) for q in (r0, r1)], 1); k.a.add(P.reshape(-1, 3), f[:, ::-1], m, smooth=False, rnd=.7)
        for q, fl in ((r0, 1), (r1, 0)): B_ = np.stack([np.stack([q * np.sin(an), q * np.cos(an), hz(1190 * np.sin(an), 1190 * np.cos(an)) + zz], 1) for zz in (z - .9, z)], 1); k.a.add(B_.reshape(-1, 3), f if fl else f[:, ::-1], m, smooth=False, rnd=.7)
    for t in s: x, y = 1195.9 * math.sin(t / 1200), 1195.9 * math.cos(t / 1200); k.at((x, y, h1(1190 * math.sin(t / 1200), 1190 * math.cos(t / 1200)) + .28), -t / 1200); k.box(-.78, .78, -.12, .12, .80, .94, WHITE); [k.box(q - .06, q + .06, -.07, .07, 0, .80, WHITE) for q in (-.6, -.2, .2, .6)]; (int(t / 1.5) % 6 == 0) and k.box(-.2, .2, -.2, .2, 0, 1.15, WHITE)
    lp, bn = [], []
    for t in np.arange(-24, 448, 12.0):
        a = t / 1200; x, y = 1194.4 * math.sin(a), 1194.4 * math.cos(a); z = h1(x, y) + .16; k.at((x, y, z), -a); k.box(-.07, .07, -.07, .07, 0, 5.2, DARK); k.box(-.9, .9, -.05, .05, 5.0, 5.1, DARK); [k.box(q - .2, q + .2, -.2, .2, 4.6, 5.0, LAMP, 0, .4) for q in (-.8, .8)]; b = (t + 6) / 1200; bn.append((1193.6 * math.sin(b), 1193.6 * math.cos(b), h1(1190 * math.sin(b), 1190 * math.cos(b)) + .16, -b)); lp.append((1188.4 * math.sin(b), 1188.4 * math.cos(b), h1(1190 * math.sin(b), 1190 * math.cos(b)) + .1))
    k.build("br_rim_promenade", mats(), MAIN); lp, bn = np.array(lp), np.array(bn); q = np.arange(len(lp)); A.scatter("br_rim_palms", MAIN, pal["WS_PALM_COCO_LOD"], lp, q * 2.4, .62 + .12 * np.sin(q * 1.7), q % 3); A.scatter("br_rim_props", MAIN, bpy.data.collections["br_src_streetprops"], bn[:, :3], bn[:, 3] + math.pi * (q % 2), np.ones(len(bn)), np.array([4, 5, 0, 12, 7, 4, 1, 6, 12, 2])[q % 10])
    for w, t in enumerate(np.arange(-8, 430, 44.0)): a = (t + 20) / 1200; grp("street", (1191.6 * math.sin(a), 1191.6 * math.cos(a), h1(1190 * math.sin(a), 1190 * math.cos(a)) + .18), 90 + math.degrees(a), kind="br", lod=2, coll=MAIN, seed=1300 + w, fit=lambda x, y: hz(x, y) + .17)


def vista(rng):
    """the open slope below the statue: a broad flight of steps between low walls with lamps, landings, benches, flowering shrubs, people on their way up"""
    p, q = np.array((97.0, 916.0)), np.array((87.0, 819.5)); L_ = float(np.hypot(*(q - p))); n = int(L_ / .42); t = np.linspace(0, 1, n); c = p + (q - p) * t[:, None] + np.c_[1.5 * np.sin(t * 9), 0 * t]; g = hz(c[:, 0], c[:, 1]); w = np.hanning(31); w /= w.sum(); z = np.convolve(np.pad(g, 15, "edge"), w, "valid"); z = np.maximum(z, np.convolve(np.pad(g, 4, "edge"), np.ones(9) / 9, "valid")) + .22; z = np.maximum.accumulate(z); an = math.atan2(*(q - p)[::-1]); k = K.Kit(); W_ = 2.3; lm, ps = [], []
    for i in range(n - 1):
        land = (i % 52) < 7; k.at((*c[i], z[i]), an); k.box(-.05, .47, -W_ - (.9 if land else 0), W_ + (.9 if land else 0), -2.2, 0, STONE, 0, .55); k.box(-.05, .0, -W_, W_, -.03, .015, WHITE)
        for sd in (-1, 1): k.box(-.05, .47, *sorted((sd * W_, sd * (W_ + .32))), -1.6, .0 if land else .62, STONE if i % 13 else WHITE, 0, .4)
        if i % 13 == 4:
            for sd in (-1, 1): y = sd * (W_ + .16); k.box(-.06, .06, y - .06, y + .06, .5, 1.9, DARK); v, f = A.sphere(9, 6); k.add(v * .13 + [0, y, 2.05], f, WARM, True, rnd=.75)
        if i % 52 == 3: [k.box(-.9, .9, *sorted((sd * (W_ + .5), sd * (W_ + .95))), .42, .50, FRAME, 0, .3) for sd in (-1, 1)]; lm.append(k.w(np.array([[0, 0, 3.2]]))[0])
        if rng.random() < .30: [ps.append(tuple(k.w(np.array([[.2, rng.uniform(-W_ + .3, W_ - .3), .01]]))[0])) for _ in range(rng.integers(1, 3))]
    k.build("br_vista_steps", mats(), MAIN); pp.crowd(ps, [(q - p) / L_ if rng.random() < .7 else (p - q) / L_ for _ in ps], "br", 860, {"stand": 3, "walk": 3, "photo": 3, "wave": 1, "talk": 1}, 1, MAIN, name="br_ppl_vista"); [night_point(f"br_vista_lamp_{i}", l, 520, (1, .74, .45)) for i, l in enumerate(lm)]
    x, y = rng.uniform(55, 130, 9000), rng.uniform(800, 930, 9000); ok = vista_zone(x, y, 6) & (np.hypot(x - T.CORC[0], y - T.CORC[1]) > 14) & (cog_d(x, y) > 2.6) & (SL(x, y) < 1.7); sc_ = np.abs((x - p[0]) * (q - p)[1] - (y - p[1]) * (q - p)[0]) / L_; ok &= (sc_ > 4.2) | (y > 918); i = K.poisson(x, y, 1.9, ok); i = np.array(i); s_ = np.clip(rng.normal(.36, .09, len(i)), .2, .6); A.scatter("br_vista_shrubs", MAIN, can["WS_JUNGLE_FLOOR"], np.c_[x[i], y[i], hz(x[i], y[i]) - .25], rng.uniform(0, 6.28, len(i)), s_, rng.integers(0, 4, len(i)))
    f = K.Kit(); vv, ff = A.sphere(7, 5)                                                     # agapanthus and hydrangea tufts
    for h in range(3): f2 = K.Kit(); [f2.add(vv * rng.uniform(.10, .19) + [rng.normal(0, .5), rng.normal(0, .5), rng.uniform(.45, .9)], ff, PAINT, True, rnd=[.45, .85, .25][h]) for _ in range(26)]; f2.box(-.6, .6, -.6, .6, 0, .55, PLANT, 0, .4); c_ = bpy.data.collections.get("br_src_tufts") or bpy.data.collections.new("br_src_tufts"); c_.use_fake_user = True; f2.build(f"br_tuft_{h}", mats(), c_)
    j = rng.choice(len(x), 1500, False); j = j[ok[j] & (sc_[j] < 9)][:150]; A.scatter("br_vista_flowers", MAIN, bpy.data.collections["br_src_tufts"], np.c_[x[j], y[j], hz(x[j], y[j]) - .1], rng.uniform(0, 6.28, len(j)), rng.uniform(.7, 1.3, len(j)), rng.integers(0, 3, len(j)))
    for nm in ("br_vultures", "br_macaws"):                                                  # no birds in front of the core
        e = bpy.data.objects.get(nm)
        if e: [(setattr(e, "hide_render", h), e.keyframe_insert("hide_render", frame=f_)) for f_, h in ((1, False), (1508, True), (1548, False))]
    print("[br] steps to the statue", n, "people", len(ps), "shrubs", len(i))


def fauna(rng):
    """capybaras and egrets round the lagoon, gulls and pelicans on the shore, dogs in the streets, horses and goats at the farm, monkeys on the forest edge, more flocks in the air"""
    H_ = MT.simple("br_hide", (.3, .2, .1), .85, noise=.5, var=[(.17, .095, .045), (.24, .14, .07), (.36, .31, .23), (.045, .038, .034), (.30, .27, .23), (.42, .36, .27)]); ms = [H_, MT.simple("br_plume", (.60, .59, .55), .7, noise=.3), MT.simple("br_beak", (.55, .30, .04), .5), MT.simple("br_feather", (.14, .135, .13), .8, noise=.4)]; vv, ff = A.sphere(10, 7); src = bpy.data.collections.new("br_src_fauna"); src.use_fake_user = True
    def beast(nm, L, h, r, head, leg, q, ears=.05, tail=.3, neck=.25):
        k = K.Kit(); up = h - r * .9; k.add(vv * [r * .92, L * .5, r] + [0, 0, up], ff, 0, True, rnd=q); k.add(vv * [r * .80, L * .28, r * .92] + [0, -L * .28, up], ff, 0, True, rnd=q); k.tube([(0, L * .34, up + r * .2), (0, L * .5 + neck * .4, up + r * .3 + neck)], [r * .55, r * .42], 0, 8, rnd=q); hy, hz_ = L * .5 + neck * .4 + head * .35, up + r * .3 + neck; k.add(vv * [head * .32, head * .62, head * .36] + [0, hy, hz_], ff, 0, True, rnd=q)
        for sx in (-1, 1): k.add(vv * [ears * .5, ears * .4, ears] + [sx * head * .24, hy - head * .25, hz_ + head * .38], ff, 0, True, rnd=q); [k.tube([(sx * r * .55, sy * L * .34, up), (sx * r * .58, sy * L * .36, up * .5), (sx * r * .55, sy * L * .34, 0)], [leg * 1.6, leg, leg * .8], 0, 6, rnd=q) for sy in (-1, 1)]
        if tail: k.tube([(0, -L * .52, up + r * .4), (0, -L * .52 - tail * .6, up + r * .3), (0, -L * .52 - tail * .7, up - tail * .5)], [leg * .7, leg * .5, leg * .4], 0, 5, rnd=q)
        k.build("br_f_" + nm, ms, src)
    def bird(nm, h, b, m, long=0.0):
        k = K.Kit(); up = h * .62; k.add(vv * [b * .42, b, b * .46] + [0, 0, up], ff, m, True, rnd=.4); k.tube([(0, b * .7, up + b * .2), (0, b * (.9 + long), up + b * .8), (0, b * (.85 + long * .4), h)], [b * .22, b * .14, b * .15], m, 6); k.add(vv * [b * .18, b * .24, b * .18] + [0, b * (.95 + long * .4), h], ff, m, True); k.tube([(0, b * (1.1 + long * .4), h), (0, b * (1.6 + long * .7), h - b * .12)], [b * .07, b * .02], 2, 5); [k.tube([(x, 0, up), (x, .02, 0)], b * .045, 2, 4) for x in (-b * .15, b * .15)]; k.add(vv * [b * .30, b * .5, b * .14] + [0, -b * .8, up + b * .05], ff, 3 if m == 1 and not long else m, True); k.build("br_f_" + nm, ms, src)
    beast("a_capy", 1.05, .62, .27, .34, .05, .02, .04, 0, .10); beast("b_capylie", 1.05, .36, .27, .34, .05, .2, .04, 0, .10); beast("c_dog1", .62, .55, .13, .22, .025, .2, .07, .28, .14); beast("d_dog2", .55, .48, .12, .20, .024, .55, .06, .25, .12); beast("e_horse", 1.55, 1.55, .33, .52, .06, .02, .10, .7, .55); beast("f_horse2", 1.5, 1.5, .32, .50, .06, .55, .10, .7, .10); beast("g_goat", .8, .78, .20, .24, .03, .72, .08, .10, .22); beast("h_monkey", .32, .34, .08, .13, .02, .55, .04, .45, .06); bird("i_egret", .95, .26, 1, .5); bird("j_gull", .42, .20, 1); bird("k_urubu", .60, .26, 3); bird("l_pelican", .80, .32, 1, .25)
    P = []; g = rng; ok = lambda x, y, r=2.2: T.L.road(np.array([x]), np.array([y]))[0] > r
    def put(n, f, kinds, s0=.85, s1=1.15, dz=0.0, test=None):
        c = 0
        for _ in range(n * 6):
            x, y = f()
            if c >= n or (test and not test(x, y)): continue
            P.append((x, y, h1(x, y) + dz, g.uniform(0, 6.28), g.uniform(s0, s1), kinds[g.integers(len(kinds))])); c += 1
    lg = np.vstack([T.LAGOA, T.LAGOA[:1]]); lc = lg.mean(0)
    def shore(a, b):
        def f(): i = g.integers(len(lg) - 1); p = lg[i] + (lg[i + 1] - lg[i]) * g.random(); d = (p - lc) / np.hypot(*(p - lc)); return tuple(p + d * g.uniform(a, b))
        return f
    put(46, shore(1.5, 7), [0, 0, 0, 1, 1], .7, 1.15, 0, ok); put(34, shore(-.5, 2.0), [8], .85, 1.1, -.1)
    def beach(): s = g.uniform(6, C.S_END - 12); return C.street(s, -g.uniform(20, 46))
    put(20, lambda: tuple(float(v) for v in beach()), [2, 3], .8, 1.2); put(64, lambda: tuple(float(v) for v in C.street(g.uniform(4, C.S_END - 4), -g.uniform(44, 53))), [9], .9, 1.2)
    put(26, lambda: (g.uniform(-14, 16), g.uniform(128, 168)), [4, 5, 6, 6, 6], .9, 1.1, 0, lambda x, y: ok(x, y) and T.edge_dist(np.array([x]), np.array([y]))[0] > 5); put(16, lambda: (T.FAV2[0] + g.normal(0, 26), T.FAV2[1] + g.normal(0, 26)), [2, 3], .8, 1.1, 0, ok)
    put(22, lambda: (g.uniform(40, 340), g.uniform(960, 1180)), [2, 3], .8, 1.2, 0, lambda x, y: 2.2 < T.L.road(np.array([x]), np.array([y]))[0] < 6)
    for a, b, r in ((-118, 508, 17), (-62, 498, 18)): put(12, lambda: (a + g.uniform(-r, r), b + g.uniform(-r, r)), [2, 3, 6, 10], .8, 1.1)
    for a, b, r in ((-333, 903, 12), (-368, 1018, 10), (-352, 1090, 9), (-251, 1091, 9), (-306, 958, 8), (-330, 862, 8)): put(9, lambda: (a + g.normal(0, r * .6), b + g.normal(0, r * .6)), [9, 9, 11, 10], .9, 1.2, 0, lambda x, y: h1(x, y) > .4)
    P = np.array(P); A.scatter("br_fauna", MAIN, src, P[:, :3], P[:, 3], P[:, 4], P[:, 5].astype(int)); fl = A.link_lib("shared/birds.blend", ["FLOCK_EGRETS", "FLOCK_GULLS", "FLOCK_MACAWS", "FLOCK_VULTURES"])
    for i, (nm, p, a) in enumerate((("EGRETS", (212, 700, 12), .3), ("EGRETS", (-40, 520, 34), 1.9), ("GULLS", (-292, 930, 10), .8), ("GULLS", (60, 1086, 14), 2.2), ("GULLS", (-150, 560, 8), 3.0), ("MACAWS", (20, 380, 58), .7), ("MACAWS", (112, 560, 60), 2.6), ("VULTURES", (240, 1010, 40), 1.4))): e = bpy.data.objects.new(f"br_flock_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = fl["FLOCK_" + nm]; e.location = p; e.rotation_euler[2] = a; MAIN.objects.link(e)
    print("[br] animals on the ground", len(P))


def urca(rng):
    """the bare rock of Sugarloaf: climbers on their ropes, bolts, tufts of bromeliads and grass on the ledges, a hiking trail with people at the foot"""
    k = K.Kit(); pp_ = []; vv, ff = A.sphere(8, 6); sl = lambda x, y: float(np.hypot(h1(x + .6, y) - h1(x - .6, y), h1(x, y + .6) - h1(x, y - .6)) / 1.2)
    for cx, cy, ax in ((-140, 1060, -2.4), (-150, 1046, -2.8), (-128, 1072, 2.0), (-86, 1064, .9), (-150, 1020, 3.0), (-176, 1082, -2.7), (-174, 1062, 3.0), (-168, 1044, -2.9), (-160, 1098, 2.2)):
        d = np.array((math.cos(ax), math.sin(ax))); L_ = [np.array((cx, cy)) + d * t for t in np.arange(-14, 26, .8)]; q = np.array([(p[0], p[1], h1(*p) + .12) for p in L_]); s_ = np.array([sl(*p) for p in L_]); on = np.flatnonzero(s_ > .7)
        if len(on) < 6: continue
        q = q[on[0]:on[-1] + 1]; k.tube(q, .035, PAINT, 5, rnd=rng.random()); [k.add(vv * .09 + p, ff, METAL, True) for p in q[::5]]
        for j in np.linspace(1, len(q) - 2, 5).astype(int):                                    # a climber: legs, body, helmet, arms, on the rope
            p = q[j]; up = A.nrm((q[min(j + 1, len(q) - 1)] - q[j - 1])[None])[0]; up = up * np.sign(up[2] or 1); n_ = A.nrm(np.cross(np.cross(up, [0, 0, 1.0]) + 1e-6, up)[None])[0]; n_ = n_ if n_ @ np.array([d[0], d[1], .3]) > 0 else -n_; sd = np.cross(up, n_); c_ = rng.random(); P_ = lambda a, b, c: p + sd * a + n_ * b + up * c
            k.tube([P_(0, .28, .2), P_(0, .34, .75)], [.13, .16], FABRIC, 7, rnd=c_); k.add(vv * .13 + P_(0, .36, 1.0), ff, PAINT, True, rnd=rng.random()); [k.tube([P_(a * .1, .28, .2), P_(a * .28, .32, -.15), P_(a * .22, .04, -.55)], [.09, .07, .05], DARK, 6) for a in (-1, 1)]; [k.tube([P_(a * .16, .32, .7), P_(a * .30, .25, 1.0), P_(a * .22, .03, 1.25 + .2 * a)], [.06, .05, .04], SOIL if c_ < .5 else SAND_, 6) for a in (-1, 1)]
    k.build("br_climbers", mats(), MAIN); x, y = rng.uniform(-225, -60, 12000), rng.uniform(985, 1125, 12000); z = hz(x, y); s_ = np.hypot(hz(x + .8, y) - z, hz(x, y + .8) - z) / .8; ok = (z > 5) & (s_ < 1.5) & (T.edge_dist(x, y) > 5) & (fbm(x / 9, y / 9, 4, 611) > -.05); i = K.poisson(x, y, 3.4, ok, 420); A.scatter("br_ledge_plants", MAIN, can["WS_JUNGLE_FLOOR"], np.c_[x[i], y[i], z[i] - .25], rng.uniform(0, 6.28, len(i)), rng.uniform(.22, .55, len(i)), rng.integers(0, 4, len(i))); print("[br] ledge plants", len(i))


def grp(nm, pos, hd=0., kind="br", lod=2, coll=None, seed=0, scale=1., fit=None):
    """crowd module; where the ground is nearly a plane the shared mesh is tilted onto it, only on rough ground does it get a mesh of its own (each of those costs 20k triangles). None beside the cut or on broken ground."""
    if T.edge_dist(pos[0], pos[1]) < 11 or math.hypot(pos[0], pos[1]) > 1188: return None
    if fit is None: return pp.group(nm, pos, hd, kind=kind, lod=lod, coll=coll, seed=seed, scale=scale)
    import mathutils
    W, L = dict(street=(1.7, 20), market=(4.2, 7), plaza=(8, 8), queue=(3, 9), audience=(4.5, 2)).get(nm, (6, 6)); r = pp._rot(hd); c, s_ = math.cos(r) * scale, math.sin(r) * scale; a, b = np.meshgrid(np.linspace(-W, W, 4), np.linspace(-L, L, 11)); a, b = a.ravel(), b.ravel(); x, y = a * c - b * s_, a * s_ + b * c
    z = np.array([float(np.ravel(fit(pos[0] + u, pos[1] + v))[0]) for u, v in zip(x, y)]); M = np.c_[x, y, np.ones(len(x))]; q = np.linalg.lstsq(M, z, rcond=None)[0]; e = np.abs(M @ q - z).max(); _c["grp"] = _c.get("grp", np.zeros(2)); flat = e < .30 and np.hypot(q[0], q[1]) < .15; _c["grp"] += (flat, not flat)
    if e > 1.3: return None
    if not flat: return pp.group(nm, pos, hd, kind=kind, lod=lod, coll=coll, seed=seed, scale=scale, fit=fit)
    o = pp.group(nm, (pos[0], pos[1], q[2]), hd, kind=kind, lod=lod, coll=coll, seed=seed, scale=scale); up = mathutils.Vector((-q[0], -q[1], 1)).normalized(); o.rotation_euler = (mathutils.Vector((0, 0, 1)).rotation_difference(up).to_matrix() @ mathutils.Matrix.Rotation(r, 3, "Z")).to_euler(); return o


def cable_tower():
    """the tall station of the cable car in the favela gets paint, pictures, stairs, a cafe deck, banners and aerials"""
    if "tower" not in _c: return
    k = K.Kit(("rnd", "tone", "u")); (o, an), g = _c["tower"], np.random.default_rng(404); an += math.pi; k.at(o, an); B = lambda a, b, *q: k.box(-b, -a, *q); tb = lambda P, *q: k.tube([(-x, y, z) for x, y, z in P], *q)          # the station is drawn with x to the other side
    for j, a in enumerate((.5, 3.5, 6.5, 9.5)):
        for s in (2, 3): mural(k, s, -8, 4, .5, 13.5, a, a + 2.5, -13.8, -9.1, (3 * j + s) % 8)
        for s in (0, 1): mural(k, s, -8, 4, .5, 13.5, a - .2, a + 2.3, -13.8, -9.1, (3 * j + 4 * s + 1) % 8) if a < 9 else None
    for i, z in enumerate(np.arange(-50, -14, 4.0)):                                         # the lift shaft in coloured bands, a stair that climbs round it
        for x0, x1, y0, y1 in ((-.46, 3.06, 4.54, 4.60), (-.46, 3.06, 8.40, 8.46), (-.46, -.40, 4.54, 8.46), (3.0, 3.06, 4.54, 8.46)): B(x0, x1, y0, y1, z, z + 1.9, PAINT, 0, (i * .37) % 1)
        s = 1 if i % 2 else -1; B(3.1, 5.6, 6.5 + s * 3.0 - .7, 6.5 + s * 3.0 + .7, z + 3.7, z + 3.85, STONE)
        for q in range(12): y = 6.5 - s * 2.3 + s * q * .42; B(3.4, 5.2, y - .22, y + .22, z + .1 + q * .31, z + .18 + q * .31, STONE)
        for x in (3.35, 5.25): tb([(x, 6.5 - s * 2.5, z + 1.2), (x, 6.5 + s * 2.5, z + 4.9)], .045, METAL, 5)
    B(-6.4, 10.4, -1.6, 15.6, -14.35, -14.05, STONE); [tb([(a, c, -13.1), (b, d, -13.1)], .05, METAL, 5) for a, b, c, d in ((-6.3, 10.3, -1.5, -1.5), (-6.3, 10.3, 15.5, 15.5), (-6.3, -6.3, -1.5, 15.5), (10.3, 10.3, -1.5, 15.5))]
    for x, y in [(a, c) for a in np.arange(-6.3, 10.4, 1.66) for c in (-1.5, 15.5)] + [(a, c) for a in (-6.3, 10.3) for c in np.arange(-1.5, 15.6, 1.7)]: B(x - .03, x + .03, y - .03, y + .03, -14.05, -13.1, METAL)
    for x, y in ((-5.4, 2), (-5.4, 7), (-5.4, 12), (9.3, 3), (9.3, 10)): B(x - .04, x + .04, y - .04, y + .04, -14.05, -11.9, METAL); B(x - .9, x + .9, y - .9, y + .9, -11.95, -11.88, FABRIC, 0, g.random())
    for i, a in enumerate(np.linspace(-2.6, 5.6, 5)): B(a, a + 1.1, .98, 1.04, -30.5, -23.0, FABRIC, 0, i * .21); B(a, a + 1.1, 12.96, 13.02, -39.5, -32.0, FABRIC, 0, i * .27 + .1)          # long banners
    for x, y, h in ((-3, 2, 5.5), (7, 12, 7), (3, 7, 3.4)): tb([(x, y, 2.0), (x, y, 2.0 + h)], .05, METAL, 5); B(x - .7, x + .7, y - .02, y + .02, 1.6 + h, 1.66 + h, METAL)
    [B(x, x + 1.5, y, y + 1.5, 2.1, 3.7, TANK) for x, y in ((-3, 9), (-1, 9), (4, 2))]
    k.at(); k.build("br_cabletower_life", mats(), MAIN); c, s = math.cos(an), math.sin(an); W_ = [(o[0] + x * c - y * s, o[1] + x * s + y * c, o[2] - 14.03) for x, y in [(5.5, 1 + 1.6 * i) for i in range(8)] + [(-9.4, .6 + 1.7 * i) for i in range(8)]]; pp.crowd(W_, None, "br", 405, {"stand": 2, "photo": 2, "wave": 1}, 2, MAIN, name="br_ppl_tower")


def gaps(rng):
    """the last patches with nothing in them: a chapel on the hillside above the lagoon, sailing boats and divers under Sugarloaf"""
    k = K.Kit(); cx, cy = min(((x, y) for x in np.arange(156, 170, 4.) for y in np.arange(842, 854, 4.)), key=lambda p: np.ptp([h1(p[0] + a, p[1] + b) for a in (-6, 6) for b in (-7, 7)]) + .1 * math.hypot(p[0] - 162, p[1] - 848)); z = max(h1(cx + a, cy + b) for a in (-5, 5) for b in (-6, 6)) + .15; k.at((cx, cy, z), math.radians(-70)) if hasattr(k, "at") else None
    O = (0, 0, 0) if hasattr(k, "at") else (cx, cy, z); B = lambda a, b, c, d, e, f, m, r=.5: k.box(O[0] + a, O[0] + b, O[1] + c, O[1] + d, O[2] + e, O[2] + f, m, 0, r)
    gt = [B(-7.5 - 2.6 * i, 7.5 + 2.6 * i, -9 - 2.6 * i, 8 + 2.6 * i, -4.2 * (i + 1) - (5 if i == 1 else 1), -4.2 * i, STONE, .13 * i) for i in range(2)]; ga = np.array([(sx * (7.5 + 2.6 * i + 1.3) if ax else q * (7.5 + 2.6 * i), sx * (8.5 + 2.6 * i + 1.3) - .5 if not ax else q * (8.5 + 2.6 * i), -4.2 * (i + 1)) for i in range(1) for ax in (0, 1) for sx in (-1, 1) for q in np.arange(-.9, 1, .22)]); gw = k.w(ga); gk = gw[:, 2] > hz(gw[:, 0], gw[:, 1]) - .3; A.scatter("br_terraceplants", MAIN, can["WS_JUNGLE_FLOOR"], gw[gk], rng.uniform(0, 6.28, gk.sum()), rng.uniform(.5, .95, gk.sum()), rng.integers(0, len(can["WS_JUNGLE_FLOOR"].objects), gk.sum())); B(-3.2, 3.2, -4, 6, 0, 5.2, WHITE); [B(-3.5 + i * .5, 3.5 - i * .5, -4.3, 6.3, 5.2 + i * .42, 5.62 + i * .42, TILE, .1 * i) for i in range(7)]; B(-1.5, 1.5, -5.6, -3.2, 0, 9.5, WHITE); B(-1.7, 1.7, -5.8, -3.0, 9.5, 9.8, STONE); [B(-1.35 + i * .3, 1.35 - i * .3, -5.45 + i * .3, -3.35 - i * .3, 9.8 + i * .5, 10.3 + i * .5, TILE) for i in range(4)]; B(-.07, .07, -4.5, -4.36, 11.8, 13.4, GOLD); B(-.42, .42, -4.5, -4.36, 12.7, 12.84, GOLD)
    B(-.7, .7, -5.66, -5.58, 0, 2.6, DARK); B(-.9, .9, -5.63, -5.6, 2.6, 2.8, STONE); B(-.5, .5, -5.66, -5.6, 7.2, 8.9, DARK); [B(sd * 3.2 - .05, sd * 3.2 + .05, y, y + .9, 1.6, 3.8, GLASS, .3) for sd in (-1, 1) for y in (-2, .8, 3.6)]; [B(a, a + .25, -9, 8, 0, .9, WHITE) for a in (-7.5, 7.25)]; B(-7.5, 7.5, 7.75, 8, 0, .9, WHITE); [B(a, b, -9, -8.75, 0, .9, WHITE) for a, b in ((-7.5, -1.4), (1.4, 7.5))]; [B(-1.4, 1.4, -9 - .4 * (i + 1), -9 - .4 * i, -9, -.2 * (i + 1), STONE) for i in range(9)]; [B(sd * 5.6 - .8, sd * 5.6 + .8, y, y + .5, 0, .45, STONE) for sd in (-1, 1) for y in (-6, -1, 4)]
    k.build("br_chapel", mats(), MAIN); grp("plaza", (cx - 4.6, cy - 5.4, z + .02), 20, coll=MAIN, seed=77, scale=.42); bo = A.link_lib("shared/boats.blend", ["boat_sloop", "boat_speed", "boat_skiff", "boat_rowing_wood"])
    cable_tower()
    # the two bare shoulders of Sugarloaf and the granite slab below the chapel: bromeliads and shrubs in the cracks, rope parties
    X = []
    for a, b in ((-260, 980), (-200, 960), (-228, 1004), (-244, 958), (160, 800)): q = 24 * np.sqrt(rng.random(90)); t = rng.uniform(0, 6.28, 90); x, y = a + q * np.cos(t), b + q * np.sin(t); f = fbm(x / 9, y / 9, 4, 977); k_ = (f > -.05) & (hz(x, y) > 12); X.append(np.c_[x, y][k_])
    X = np.concatenate(X); A.scatter("br_shoulderplants", MAIN, can["WS_JUNGLE_FLOOR"], np.c_[X, hz(X[:, 0], X[:, 1]) - .15], rng.uniform(0, 6.28, len(X)), rng.uniform(.5, 1.3, len(X)), rng.integers(0, len(can["WS_JUNGLE_FLOOR"].objects), len(X)))
    r = K.Kit()
    for a, b, dx, dy in ((-262, 984, .6, -.8), (-203, 957, -.3, -.95), (162, 793, -.62, .78), (170, 799, -.55, .83)): L_ = [(a + dx * t, b + dy * t, h1(a + dx * t, b + dy * t) + .18) for t in np.arange(0, 22, 2.0)]; r.tube(L_, .035, PAINT, 5, rnd=.15); pp.crowd([L_[i] for i in (1, 4, 7, 9)], None, "br", 978 + int(a), "wave", 1, MAIN, name=f"br_ppl_rope_{abs(a)}")
    r.build("br_ropes", mats(), MAIN); print("[br] gaps: chapel", (round(cx), round(cy), round(z)), "ledge plants", len(X))


def everything(ctx):
    init(ctx); rng = np.random.default_rng(505); bad = []; only = [a[5:] for a in sys.argv if a.startswith("only=")]
    for nm, f in (("city", city), ("lapa", lapa), ("maracana", maracana), ("samba", samba), ("favela2", favela2), ("lagoon", lagoon), ("garden", garden), ("waterfront", waterfront), ("jungle", jungle), ("islands", islands), ("network", network), ("corcovado", corcovado), ("vista", vista), ("bloom", bloom), ("fauna", fauna), ("urca", urca), ("gaps", gaps), ("infill", infill), ("edges", edges)):
        if only and nm not in only: continue
        try: f(rng)
        except Exception: bad.append(nm); traceback.print_exc()
        lap("fill: " + nm)
    if bad: print("[br] FAILED PLACES:", bad, flush=True)
    return bad
