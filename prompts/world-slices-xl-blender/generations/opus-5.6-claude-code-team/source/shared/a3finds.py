"""Things buried in the cut faces, built with a3kit.Kit in the frame of a3faces.Face (x right, y into the rock, z up, metres).
import a3finds as D;  m = D.mats(cc);  k, d = F.pocket(...);  D.geode(k, hw, hh, d, 1); k.build(name, m, CUT)"""
import math, numpy as np
import a3lib as A
from a3geo import fbm
NAMES = "bone wood iron gold amethyst spar clay lamp conc white paint glass dark ice water fabric soil stone magma shell basalt tile leaf lit emerald paraiba topaz rose".split()
B_ = {n: i for i, n in enumerate(NAMES)}
BONE, WOOD, IRON, GOLD, AMETH, SPAR, CLAY, LAMP, CONC, WHITE, PAINT, GLASS, DARK, ICE, WATER, FABRIC, SOIL, STONE, MAGMA, SHELL, BASALT, TILE, LEAF, LIT, EMERALD, PARAIBA, TOPAZ, ROSE = range(28)
_m = {}


def mats(cc):
    if cc in _m: return _m[cc]
    def S(nm, col, rough=.7, metal=0.0, noise=.5, var=None, trans=0.0, em=0.0, sss=0.0):
        m, n = A.material(f"{cc}_find_{nm}"); co = n("TexCoord").outputs["Object"]; c = n("RGB").outputs[0]; c.default_value = (*col, 1)
        if var: c = n.ramp(n.attr("rnd").outputs[2], [(i / len(var), v) for i, v in enumerate(var)], "CONSTANT")
        base = c
        if noise: q = n.noise(co, 2.3, 6, .7).outputs[0]; c = n.mix(n.rng(q, .42, .68, 0, noise), c, n.mix(1.0, c, (.34, .29, .24), "MULTIPLY"))
        p = n("BsdfPrincipled", Base_Color=c, Roughness=rough, Metallic=metal)
        if noise: n.put(p, "Normal", n("Bump", Strength=.5, Distance=.05, Height=n.noise(co, 6.0, 5, .7).outputs[0]).outputs[0])
        if trans: n.put(p, "Transmission Weight", trans); n.put(p, "IOR", 1.45)
        if em: n.put(p, "Emission Color", base); n.put(p, "Emission Strength", em); m.cycles.emission_sampling = "NONE"
        A.out(n, p); return m
    def cr_(nm, base, c1, c2):
        """translucent crystal: pale root, deep colour in the point, clear faces"""
        m, n = A.material(f"{cc}_find_{nm}"); t, r = n.attr("tone").outputs[2], n.attr("rnd").outputs[2]; c = n.mix(n.rng(t, .05, .70), base, n.mix(r, c1, c2)); p = n("BsdfPrincipled", Base_Color=c, Roughness=.05); n.put(p, "Transmission Weight", .55); n.put(p, "IOR", 1.55); n.put(p, "Coat Weight", .6); n.put(p, "Coat Roughness", .02); A.out(n, p); return m
    L = dict(bone=S("bone", (.60, .52, .38), .75, noise=.7), wood=S("wood", (.17, .10, .055), .85, noise=.8, var=[(.17, .10, .055), (.12, .075, .045), (.23, .145, .08), (.15, .11, .075)]), iron=S("iron", (.13, .07, .045), .7, .45, .8), gold=S("gold", (.95, .62, .17), .25, 1.0, .25),
        amethyst=cr_("amethyst", (.62, .52, .70), (.085, .016, .20), (.20, .05, .40)), emerald=cr_("emerald", (.30, .42, .34), (.008, .17, .060), (.020, .30, .11)), paraiba=cr_("paraiba", (.42, .62, .62), (.010, .30, .36), (.03, .48, .50)), topaz=cr_("topaz", (.62, .48, .30), (.55, .17, .015), (.72, .34, .05)), rose=cr_("rose", (.66, .52, .50), (.56, .20, .24), (.70, .36, .38)), spar=cr_("spar", (.52, .50, .46), (.70, .76, .78), (.86, .82, .70)), clay=S("clay", (.42, .17, .085), .8, noise=.6, var=[(.42, .17, .085), (.50, .24, .13), (.30, .12, .07), (.58, .40, .27)]),
        lamp=S("lamp", (1, .50, .16), .4, 0, 0, None, 0, 11.0), conc=S("conc", (.36, .35, .33), .9, noise=.6), white=S("white", (.72, .71, .68), .55, noise=.35), paint=S("paint", (.5, .5, .5), .5, 0, .35, [(.55, .04, .03), (.80, .30, .02), (.03, .20, .46), (.05, .34, .16), (.72, .52, .08), (.68, .67, .62), (.38, .06, .22), (.06, .40, .44)]),
        glass=S("glass", (.03, .04, .05), .08, 0, 0), dark=S("dark", (.018, .017, .017), .8, 0, 0), ice=S("ice", (.42, .72, .86), .12, 0, .2, [(.42, .72, .86), (.62, .84, .92), (.24, .55, .78), (.75, .90, .95)], .35, .05), water=S("water", (.02, .07, .075), .04, 0, 0), fabric=S("fabric", (.4, .1, .05), .95, 0, .4, [(.42, .07, .05), (.09, .16, .30), (.48, .36, .18), (.12, .22, .12), (.40, .38, .34)]),
        soil=S("soil", (.075, .050, .034), .95, noise=.7), stone=S("stone", (.23, .22, .205), .9, noise=.75, var=[(.23, .22, .205), (.17, .165, .16), (.29, .27, .245), (.20, .185, .165)]), magma=S("magma", (1, .22, .02), .5, 0, 0, [(1, .22, .02), (1, .36, .05), (.9, .12, .01)], 0, 6.0), shell=S("shell", (.72, .64, .52), .5, noise=.4, var=[(.74, .67, .56), (.58, .47, .36), (.80, .76, .70), (.62, .42, .32)]), basalt=S("basalt", (.055, .053, .052), .75, noise=.6), tile=S("tile", (.70, .74, .74), .15, noise=.2, var=[(.74, .77, .76), (.10, .28, .46), (.74, .77, .76), (.74, .77, .76)]), leaf=S("leaf", (.05, .12, .03), .7, noise=.5), lit=S("lit", (1, .86, .62), .4, 0, 0, [(1, .84, .58), (1, .93, .78), (1, .78, .48), (.12, .10, .08)], 0, 2.6))
    _m[cc] = [L[n] for n in NAMES]; return _m[cc]


def ell(k, c, r, mat, rnd=.5, nu=10, nv=7, rot=0.0):
    """ellipsoid; rot turns it in the plane of the face"""
    v, f = A.sphere(nu, nv); v = v * np.asarray(r, float); c_, s_ = math.cos(rot), math.sin(rot); v = np.stack([v[:, 0] * c_ - v[:, 2] * s_, v[:, 1], v[:, 0] * s_ + v[:, 2] * c_], 1); k.add(v + np.asarray(c, float), f, mat, True, rnd=rnd)


def arc(p0, p1, bulge, n=8):
    t = np.linspace(0, 1, n)[:, None]; return np.asarray(p0, float) * (1 - t) + np.asarray(p1, float) * t + np.asarray(bulge, float) * 4 * t * (1 - t)


def skeleton(k, x0, z0, y, L, kind="whale", seed=0, mat=BONE):
    """side view lying in the wall: skull at the right end; whale, horse, sloth (giant ground sloth), croc, man"""
    g = np.random.default_rng(seed); P = dict(whale=(.24, .070, .19, .34, 26, 0), horse=(.13, .040, .24, .30, 18, .42), sloth=(.15, .060, .30, .36, 20, .40), croc=(.20, .040, .10, .45, 30, .12), man=(.12, .022, .13, .22, 14, .50))[kind]; sk, th, dep, tl, nv, leg = P; r = th * L * .36
    t = np.linspace(0, 1, 30); hump = dict(whale=.02, horse=.02, sloth=.12, croc=.01, man=.0)[kind]; up = dict(whale=.0, horse=.20, sloth=.06, croc=.0, man=.0)[kind]
    sx = lambda q: x0 + q * L * (1 - sk); sz = lambda q: z0 + dep * L * (.55 + hump * 2 * math.sin(math.pi * q)) - (max(.35 - q, 0) / .35)**2 * dep * L * .35 + max(q - .82, 0) / .18 * up * L; a_ = []
    for i, q in enumerate(np.linspace(0, 1, nv)): s = r * (.35 + .65 * math.sin(math.pi * min(q * .85 + .12, 1))); ell(k, (sx(q), y, sz(q)), (L * .30 / nv, s, s), mat, .5, 7, 5); a_.append(s); k.tube([(sx(q), y, sz(q)), (sx(q) - .4 * s, y, sz(q) + s * 2.3)], s * .22, mat, 5)
    r0, r1 = tl, .84
    for q in np.linspace(r0, r1, 13 if kind != "man" else 10):
        h = dep * L * (.55 + .45 * math.sin(math.pi * (q - r0) / (r1 - r0) * .9 + .3)); w = h * .42
        for sd in (-1, 1): p0 = (sx(q), y, sz(q)); p1 = (sx(q) - .12 * h, y + sd * w * .5, sz(q) - h * g.uniform(.86, 1.0)); k.tube(arc(p0, p1, (-.04 * h, sd * w, .12 * h)), max(r * .20, L * .0035), mat, 5)
    xs, zs = sx(1.0), sz(1.0); S_ = sk * L
    if kind == "whale":
        ell(k, (xs + S_ * .16, y, zs), (S_ * .22, S_ * .20, S_ * .17), mat); k.tube(arc((xs + S_ * .2, y, zs + .02 * L), (xs + S_, y, zs - .045 * L), (0, 0, .03 * L)), S_ * .055, mat, 7)
        for sd in (-1, 1): k.tube(arc((xs + S_ * .05, y + sd * S_ * .15, zs - S_ * .16), (xs + S_ * .98, y, zs - .085 * L), (0, sd * S_ * .20, -.03 * L)), S_ * .036, mat, 6)
        for sd in (-1, 1): p = np.array([(sx(.80), y + sd * S_ * .2, sz(.8) - .10 * L), (sx(.72), y + sd * S_ * .32, sz(.8) - .17 * L)]); k.tube(p, r * .5, mat, 6); [k.tube([p[1], p[1] + np.array([-(.06 + .02 * j) * L * .6, sd * .02 * L, -.012 * L * (j - 1.5)])], r * .16, mat, 5) for j in range(4)]
    else:
        ell(k, (xs + S_ * .30, y, zs), (S_ * .30, S_ * .20, S_ * .24), mat, rot=-.2)
        if kind != "man": k.tube([(xs + S_ * .35, y, zs - S_ * .02), (xs + S_ * .98, y, zs - S_ * .22)], S_ * .13, mat, 8); k.tube([(xs + S_ * .15, y, zs - S_ * .22), (xs + S_ * .90, y, zs - S_ * .42)], S_ * .055, mat, 6)
        ell(k, (xs + S_ * .42, y - S_ * .17, zs + S_ * .04), (S_ * .07, S_ * .05, S_ * .07), DARK, .5, 7, 5)
        for q, bend in ((tl - .02, 1), (.80, -1)):
            for sd in (-1, 1):
                a = np.array((sx(q), y + sd * dep * L * .18, sz(q) - r)); ln = leg * L * (1 if kind != "sloth" or bend > 0 else .9); b = a + [bend * ln * .24, sd * .02 * L, -ln * .46]; c = b + [-bend * ln * .30 + g.normal(0, .02) * L, 0, -ln * .44]; d = c + [ln * .20, 0, -.03 * ln]
                if kind == "man": b = a + [-ln * .46 if q < .5 else -ln * .28, 0, -ln * .10]; c = b + [-ln * .44 if q < .5 else ln * .24, 0, -ln * .06]; d = c + [-ln * .10, 0, .02]
                for u, v, w in ((a, b, .55), (b, c, .42), (c, d, .36)): k.tube([u, v], r * w, mat, 6)
                for u in (b, c): ell(k, u, (r * .62,) * 3, mat, .5, 6, 4)


def crystal(k, p, d, ln, r, mat, rnd):
    d = np.asarray(d, float); d /= np.linalg.norm(d); a = np.cross(d, (0, 0, 1.0) if abs(d[2]) < .9 else (1.0, 0, 0)); a /= np.linalg.norm(a); b = np.cross(d, a); t = np.arange(6) * math.pi / 3; c = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b; p = np.asarray(p, float); V = np.r_[p + c * r, p + d * ln * .72 + c * r * .92, [p + d * ln]]; q = np.arange(6); w = (q + 1) % 6
    k.add(V, np.stack([q, w, w + 6, q + 6], 1), mat, False, rnd=rnd); k.add(V, np.stack([q + 6, w + 6, 0 * q + 12], 1), mat, False, rnd=rnd)


def lump(seed):
    """radius factor of an uneven, potato-like outline as a function of the angle"""
    g = np.random.default_rng(seed + 900); A_, f_ = g.uniform(-1, 1, 5) * (.13, .10, .07, .045, .03), g.uniform(0, 6.28, 5)
    return lambda a: 1 + sum(c * np.cos((i + 2) * a + p) for i, (c, p) in enumerate(zip(A_, f_))) + .035 * fbm(np.cos(a) * 2.6 + seed, np.sin(a) * 2.6, 4, seed + 50)


def geode(k, hw, hh, deep, seed=1, mat=AMETH, n=3200, size=1.0):
    """a druse in an uneven pocket: patchy rough rind, thin agate bands of changing width, then thousands of small sharp crystals standing on the wall. Use geode_shape(hw, hh, seed) for the hollow"""
    g = np.random.default_rng(seed); V, F, R, T, c0 = [], [], [], [], 0; t = np.arange(6) * math.pi / 3; q = np.arange(6); w = (q + 1) % 6; m_ = min(hw, hh * .5); f1 = np.stack([q, w, w + 6, q + 6], 1); f2 = np.stack([q + 6, w + 6, 0 * q + 12, 0 * q + 12], 1); L_ = lump(seed); C_ = g.normal(0, 1, (14, 3)); C_ /= np.linalg.norm(C_, axis=1)[:, None]
    for _ in range(n):
        a, b = g.uniform(0, 2 * math.pi), math.acos(g.uniform(.0, 1)); e = np.array((math.cos(a) * math.sin(b), math.cos(b), math.sin(a) * math.sin(b))); r_ = float(L_(a)) * (1 + .10 * math.sin(3.1 * e[0] * 2 + seed) * math.sin(4.3 * e[2] + 1)); p = e * (hw * .95 * r_, deep * .92, hh * .49 * r_) + (0, .15, hh * .5); d = -e / np.array((hw, deep, hh * .5)); d /= np.linalg.norm(d); j = int(np.argmax(C_ @ e)); d = d * .8 + C_[j] * -.45 + g.normal(0, .17, 3); d /= np.linalg.norm(d); l = size * m_ * .105 * math.exp(g.normal(0, .40)) * (.7 + .8 * ((j * 7) % 5) / 4) * (2.1 if g.random() < .03 else 1); r = l * g.uniform(.17, .29)
        x = np.cross(d, (0, 0, 1.0) if abs(d[2]) < .9 else (1.0, 0, 0)); x /= np.linalg.norm(x); y = np.cross(d, x); c = np.cos(t + .3)[:, None] * x + np.sin(t + .3)[:, None] * y; V.append(np.r_[p - d * l * .25 + c * r, p + d * l * .62 + c * r * .95, [p + d * l + c[0] * r * .3]]); F += [f1 + c0, f2 + c0]; R.append(np.full(13, g.random())); T.append(np.r_[np.zeros(6), np.full(6, .75), 1]); c0 += 13
    V, F = np.concatenate(V), np.concatenate(F); tri = F[:, 2] == F[:, 3]; k.add(V, F[~tri], mat, False, tone=np.concatenate(T), rnd=np.concatenate(R)); k.add(V, F[tri][:, :3], mat, False, tone=np.concatenate(T), rnd=np.concatenate(R))
    N = 360; a = np.linspace(0, 2 * math.pi, N + 1); ang = lambda f, sd: fbm(np.cos(a) * f + sd, np.sin(a) * f, 4, seed + 51); wd = np.clip(.75 + 1.5 * ang(1.7, 3), .10, 2.0); prof = [(.20, .50, STONE), (.13, -.02, STONE), (.080, -.10, BASALT), (.050, -.06, SHELL), (.032, -.02, SPAR), (.014, .02, SHELL), (-.010, .10, SPAR), (-.06, .60, SPAR)]
    P = []
    for i, (o, y, _) in enumerate(prof): rr = L_(a) + o * wd * m_ / hw * 1.4 + .012 * ang(9, i) + (.05 * ang(5, 20) if i < 2 else 0); P.append(np.stack([hw * np.cos(a) * rr, y + .16 * ang(7, i + 5), hh * .5 + hh * .5 * np.sin(a) * (L_(a) + o * wd * m_ / (hh * .5) * 1.0 + .012 * ang(9, i) + (.05 * ang(5, 20) if i < 2 else 0))], 1))
    for i in range(len(prof) - 1): p = np.concatenate([P[i], P[i + 1]]); p[N] = p[0]; p[2 * N + 1] = p[N + 1]; j = np.arange(N); k.add(p, np.stack([j, j + N + 1, j + N + 2, j + 1], 1), prof[i + 1][2], True, rnd=.2 + .1 * i)


def geode_shape(hw, hh, seed=1):
    L_ = lump(seed); m_ = min(hw, hh * .5)
    def q(X, Z): a = np.arctan2((Z - hh * .5) / (hh * .5), X / hw); return 1 + (np.hypot(X / hw, (Z - hh * .5) / (hh * .5)) / L_(a) - 1.02) * m_ * .8
    return q


def box_r(k, c, s, mat, rot=0.0, rnd=.5):
    """box turned in the plane of the face; c centre, s sizes"""
    x, y, z = (np.array(s) / 2); v = np.array([(a, b, d) for a in (-x, x) for b in (-y, y) for d in (-z, z)]); c_, s_ = math.cos(rot), math.sin(rot); v = np.stack([v[:, 0] * c_ - v[:, 2] * s_, v[:, 1], v[:, 0] * s_ + v[:, 2] * c_], 1) + np.asarray(c, float); k.add(v, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], mat, False, rnd=rnd)


def lantern(k, x, y, z, s=.16): k.box(x - s, x + s, y - s, y + s, z, z + 2 * s, LAMP); k.box(x - s * 1.2, x + s * 1.2, y - s * 1.2, y + s * 1.2, z + 2 * s, z + 2.4 * s, IRON); k.box(x - .015, x + .015, y - .015, y + .015, z + 2.4 * s, z + 2.4 * s + .5, IRON)


def rubble(k, x0, x1, y0, y1, n, s0, s1, seed=0, mat=STONE, z=0.0):
    g = np.random.default_rng(seed)
    for _ in range(n): s = g.uniform(s0, s1); ell(k, (g.uniform(x0, x1), g.uniform(y0, y1), z + s * .3), (s, s * g.uniform(.6, 1), s * g.uniform(.45, .8)), mat, g.random(), 7, 4, g.uniform(0, 3))


def chest(k, x, y, z, s=1.0, coins=60, seed=0, metal=GOLD):
    g = np.random.default_rng(seed); w, d, h = 1.1 * s, .65 * s, .6 * s; k.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h, WOOD, 0, .4)
    for a in (-.42, 0, .42): k.box(x + a * w - .04 * s, x + a * w + .04 * s, y - d / 2 - .02, y + d / 2 + .02, z, z + h + .01, IRON)
    t = np.linspace(0, math.pi, 7); P = np.stack([np.stack([np.full(7, x + a), y + d / 2 + d * .5 * np.cos(t) * .9 + .1 * s, z + h + .25 * s + .5 * d * np.sin(t) + .15 * s], 1) for a in (-w / 2, w / 2)]); k.add(P.reshape(-1, 3), np.stack([np.arange(6), np.arange(6) + 1, np.arange(6) + 8, np.arange(6) + 7], 1), WOOD); ell(k, (x, y, z + h), (w * .44, d * .40, .20 * s), metal, .5, 12, 6)
    for _ in range(coins): a, r = g.uniform(0, 6.28), abs(g.normal(0, 1.0)) * s; v, f = A.sphere(6, 3); k.add(v * np.array([.07, .07, .02]) * s + [x + r * math.cos(a), min(y - .35 * s + r * math.sin(a) * .5, y + .4), z + .03 + (.62 * s if r < .3 * s else 0)], f, metal, rnd=g.random())


def urn(k, x, y, s, mat=CLAY, rnd=.5, z=0.0):
    z0 = k.o[2]; k.o = (k.o[0], k.o[1], z0 + z); k.lathe([(.18 * s, 0), (.42 * s, .25 * s), (.50 * s, .55 * s), (.40 * s, .85 * s), (.24 * s, 1.0 * s), (.27 * s, 1.10 * s), (.20 * s, 1.08 * s), (.17 * s, .95 * s)], mat, (x, y), 16, smooth=True, rnd=rnd); k.lathe([(.505 * s, .50 * s), (.515 * s, .56 * s), (.505 * s, .62 * s)], WHITE, (x, y), 16, rnd=.3); k.o = (k.o[0], k.o[1], z0)


def train(k, x0, n, y, L=19.0, col=.15, z=0.0, seed=0):
    """metro cars standing along x, lit inside, sliding doors open towards the viewer"""
    g = np.random.default_rng(seed); w, h = 2.8, 3.3
    for i in range(n):
        a, b = x0 + i * (L + .7), x0 + i * (L + .7) + L; B = k.box; B(a, b, y, y + w, z + .75, z + 1.0, IRON); B(a, b, y + w - .08, y + w, z + 1.0, z + h, WHITE); B(a, b, y, y + w, z + h, z + h + .25, WHITE); B(a, a + .1, y, y + w, z + 1, z + h, WHITE); B(b - .1, b, y, y + w, z + 1, z + h, WHITE); B(a + .1, b - .1, y + .3, y + w - .3, z + h - .06, z + h - .01, LIT, 0, .3); B(a + .3, b - .3, y + w - .6, y + w - .1, z + 1.0, z + 1.5, PAINT, 0, .3); B(a + .2, b - .2, y + w - .10, y + w - .07, z + 1.75, z + 2.7, GLASS); m = 4; bw = L / m
        for j in range(m):
            u0, u1 = a + j * bw, a + (j + 1) * bw; dr = 1.5; c = (u0 + u1) / 2
            for p, q in ((u0, c - dr / 2), (c + dr / 2, u1)): B(p, q, y, y + .07, z + 1.0, z + 1.75, WHITE); B(p, q, y - .01, y + .06, z + 1.42, z + 1.70, PAINT, 0, col); B(p, q, y, y + .07, z + 2.75, z + h, WHITE); B(p, p + .12, y, y + .07, z + 1.7, z + 2.8, WHITE); B(q - .12, q, y, y + .07, z + 1.7, z + 2.8, WHITE)
            for t in g.uniform(u0 + .3, u1 - .3, 3): ell(k, (t, y + 1.5, z + 1.75), (.24, .16, .62), FABRIC, g.random(), 7, 5); ell(k, (t, y + 1.5, z + 2.55), (.12, .13, .15), CLAY, g.random(), 7, 5)
        for t in (a + 3, b - 3): B(t - 1.6, t + 1.6, y + .3, y + w - .3, z + .15, z + .75, DARK)


def hull(k, x0, x1, y, h, wd, seed=0, planks=.75, tilt=.10, cargo=True):
    """a wooden ship cut open lengthwise: keel, stem and stern post, the far side with ribs and curved planking, hold, deck, stern castle, masts, guns, barrels. Bow to the right, leaning by tilt"""
    g = np.random.default_rng(seed); L = x1 - x0; ct, st = math.cos(tilt), math.sin(tilt); xm = (x0 + x1) / 2
    def R(p): p = np.atleast_2d(np.asarray(p, float)); return np.stack([xm + (p[:, 0] - xm) * ct - p[:, 2] * st, p[:, 1], (p[:, 0] - xm) * st + p[:, 2] * ct + abs(st) * L * .30], 1)
    def tb(p, r, m=WOOD, seg=6, rnd=None): k.tube(R(p), r, m, seg, rnd=g.random() if rnd is None else rnd)
    def bx(a0, a1, b0, b1, c0, c1, m=WOOD, rnd=None): v = np.array([(a, b, c) for a in (a0, a1) for b in (b0, b1) for c in (c0, c1)]); k.add(R(v), [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], m, False, rnd=g.random() if rnd is None else rnd)
    X = lambda t: x0 + t * L; W = lambda t: wd * np.clip(1 - np.clip((np.asarray(t, float) - .55) / .45, 0, 1)**2.2 * .97 - np.clip((.25 - np.asarray(t, float)) / .25, 0, 1)**2 * .35, .03, 1); sheer = lambda t: h * (.80 + .34 * np.clip((np.asarray(t, float) - .45) / .55, 0, 1)**2 + .42 * np.clip((.45 - np.asarray(t, float)) / .45, 0, 1)**1.6); keel = lambda t: h * (.52 * np.clip((np.asarray(t, float) - .86) / .14, 0, 1)**2 + .10 * np.clip((.10 - np.asarray(t, float)) / .10, 0, 1))
    def sec(t, a): t, a = np.broadcast_arrays(np.asarray(t, float), np.asarray(a, float)); z = keel(t) + (sheer(t) - keel(t)) * (1 - np.cos(a * math.pi / 2)**1.25); return np.stack([X(t), y + W(t) * np.sin(a * math.pi / 2)**.72, z], -1)
    n = 60; T_ = np.linspace(0, 1, n); S_ = 17
    for i in range(S_):                                                                     # strakes with thickness, one whole hole torn into the side
        a0, a1 = i / S_, (i + .955) / S_; o, u = sec(T_, a0), sec(T_, a1); keep = ~((np.hypot((T_ - .34) / .085, (i / S_ - .52) / .24) + .35 * fbm(T_ * 13, 0 * T_ + i * .9, 3, seed + 3) < 1) | ((i > S_ - 3) & (fbm(T_ * 7, 0 * T_ + i, 3, seed + 5) > .22))); q = np.arange(n - 1); q = q[keep[:-1] & keep[1:]]
        if len(q): P = np.concatenate([o, u, o + [0, .10, 0], u + [0, .10, 0]]); f = np.stack([q, q + 1, q + 1 + n, q + n], 1); k.add(R(P), np.r_[f, np.stack([q + n, q + 1 + n, q + 1 + 3 * n, q + 3 * n], 1), f[:, ::-1] + 2 * n], WOOD, False, rnd=.12 + .25 * ((i * 7) % 4))
    for t in np.linspace(.035, .965, 34): p = sec(np.full(12, t), np.linspace(.02, g.uniform(1.0, 1.10), 12).clip(0, 1)); p[:, 1] -= .16; tb(p, .125 * h / 5, seg=5)                                   # ribs
    kp = np.stack([X(T_), 0 * T_ + y - .05, keel(T_) - .15], 1); tb(kp, .30 * h / 5, seg=8, rnd=.1); tb(kp + [0, -.02, .42], .18 * h / 5, seg=7, rnd=.3); tb([kp[-1], (X(1.035), y, sheer(1) * 1.08)], .27 * h / 5, seg=8, rnd=.1); tb([kp[0], (X(-.02), y, sheer(0) * 1.05)], .27 * h / 5, seg=8, rnd=.1); bx(X(-.075), X(-.024), y - .1, y + .1, h * .05, h * .75, rnd=.1); tb([(X(1.0), y, sheer(1)), (X(1.20), y, sheer(1) * 1.42)], .16 * h / 5, rnd=.3)
    zd = h * .60; zh = h * .10
    for t in np.linspace(.07, .90, 22): bx(X(t) - .10, X(t) + .10, y - .2, y + float(W(t)) * .93, zd - .22, zd, rnd=.2)
    for i in range(7):                                                                       # deck planks and hold floor, partly gone
        for t in np.arange(.05, .90, .11):
            if g.random() < .84: b0 = i / 7; bx(X(t), X(t + .107), y + float(W(t + .05)) * .92 * b0, y + float(W(t + .05)) * .92 * (b0 + .13), zd, zd + .07)
            if g.random() < .80 and t < .8: b0 = i / 7; bx(X(t), X(t + .107), y + float(W(t)) * .55 * b0, y + float(W(t)) * .55 * (b0 + .13), zh + .2, zh + .26)
    a, b = X(.0), X(.22); zc = float(sheer(.1)); bx(a, b, y, y + wd * .72, zc - .1, zc + .05); [bx(u - .09, u + .09, y + .02, y + .2, zd, zc) for u in np.linspace(a + .3, b, 5)]; bx(a, b, y + wd * .66, y + wd * .74, zc, zc + .95); [bx(u - .05, u + .05, y, y + .1, zc, zc + .95) for u in np.arange(a, b, .55)]; bx(a, b, y - .02, y + .12, zc + .92, zc + 1.02); bx(a - .1, a + .1, y, y + wd * .72, keel(0.0) + h * .4, zc + 1.2)
    for t, l, r in ((.40, 1.55, .24), (.70, .75, .22), (.12, 1.9, .16)): tb([(X(t), y + wd * .35, zh), (X(t) - .02 * L, y + wd * .35, h * (.9 + l * .5))], r * h / 5, seg=8, rnd=.35)
    tb([(X(.36), y + wd * .1, h * 1.45), (X(.60), y + wd * .5, h * .72)], .15 * h / 5, seg=7, rnd=.3); [tb([(X(.39), y + wd * .35, h * 1.5), (X(.39) + d_, y + wd * .8, h * .86)], .025, FABRIC, 4, .9) for d_ in np.linspace(-2.6, 2.6, 6)]
    if not cargo: return
    def barrel(cx, cy, cz, r, l=1.0): u = np.linspace(-1, 1, 7); p = np.array([(cx, cy + v * l * .5, cz) for v in u]); v, f, *_ = A.tube(p, r * (1 - .20 * u**2), 14); k.add(R(v), f, WOOD, True, rnd=g.random()); [k.tube(R([(cx, cy + e, cz), (cx, cy + e + .05, cz)]), r * .97, IRON, 14) for e in (-.36 * l, .30 * l)]
    r = .36 * h / 5; [barrel(X(t), y + .2 + .5 * l_, zh + .28 + r + l_ * r * 1.72, r, 1.0) for l_ in range(2) for t in np.arange(.44 + l_ * .012, .72 - l_ * .02, r * 2.05 / L)]
    for t in np.arange(.10, .30, .044): s = g.uniform(.5, .9) * h / 5; bx(X(t) - s / 2, X(t) + s / 2, y + .1, y + .1 + s, zh + .27, zh + .27 + s, rnd=g.random()); (g.random() < .5) and bx(X(t) - s * .4, X(t) + s * .4, y + .2, y + .2 + s * .8, zh + .27 + s, zh + .27 + s * 1.7, rnd=g.random())
    for t in np.arange(.30, .82, .105): c = np.array((X(t), y + .5, zd + .42 * h / 5)); [k.tube(R([c + np.array((e0, 0, e0 * .04)), c + np.array((e1, 0, e1 * .04))]), rr * h / 5, IRON, 10) for e0, e1, rr in ((-1.0, .1, .20), (.1, 1.15, .15), (1.1, 1.24, .19))]; bx(c[0] - .8, c[0] + .5, y + .3, y + .7, zd + .07, zd + .30, rnd=.1); [k.tube(R([(c[0] + e, y + v, zd + .22), (c[0] + e, y + v + .08, zd + .22)]), .17, WOOD, 10) for e in (-.6, .35) for v in (.18, .74)]


def cannon(k, x, y, z, s=1.0, rot=0.0): p = lambda a, b: (x + a * math.cos(rot) * s - b * math.sin(rot) * s, y, z + a * math.sin(rot) * s + b * math.cos(rot) * s); k.tube([p(-1.1, .3), p(.2, .3)], .21 * s, IRON, 9); k.tube([p(.2, .3), p(1.3, .3)], .15 * s, IRON, 9); k.tube([p(1.25, .3), p(1.38, .3)], .20 * s, IRON, 9)


def anchor(k, x, y, z, s=1.0): k.tube([(x, y, z), (x, y, z + 3 * s)], .13 * s, IRON, 7); k.tube(arc((x - 1.2 * s, y, z + .9 * s), (x + 1.2 * s, y, z + .9 * s), (0, 0, -.95 * s), 12), .13 * s, IRON, 7); k.tube([(x - .9 * s, y, z + 2.6 * s), (x + .9 * s, y, z + 2.6 * s)], .10 * s, WOOD, 7); k.tube([(x + .3 * s * math.cos(t), y, z + 3.3 * s + .3 * s * math.sin(t)) for t in np.linspace(0, 6.28, 14)], .06 * s, IRON, 5)


def ladder(k, x, y, z0, z1, w=.5, mat=IRON):
    for a in (-w / 2, w / 2): k.box(x + a - .03, x + a + .03, y - .03, y + .03, z0, z1, mat)
    for z in np.arange(z0 + .3, z1, .35): k.box(x - w / 2, x + w / 2, y - .02, y + .02, z, z + .04, mat)


def roots(k, x, y, z1, z0, spread, seed=0, r=.32, n=7, mat=WOOD):
    """tree roots going down from z1 to z0, forking and thinning"""
    g = np.random.default_rng(seed)
    def run(p, d, r_, dep):
        P = [p]; m = int(g.integers(7, 13))
        for i in range(m):
            d = d + np.array((g.normal(0, .22), 0, g.normal(-.06, .16))); d /= np.linalg.norm(d); p = p + d * spread * .13; p[1] = np.clip(p[1] + g.normal(0, .05), y - .1, y + .35)
            if p[2] < z0: break
            P.append(p.copy())
            if dep < 3 and g.random() < .34: run(p.copy(), d + np.array((g.normal(0, .8), 0, g.normal(-.1, .3))), r_ * (1 - i / m) * .7, dep + 1)
        if len(P) > 2: v, f, *_ = A.tube(np.array(P), np.linspace(r_, max(r_ * .25, .015), len(P)), 6); k.add(v, f, mat, True, rnd=g.random())
    for i in range(n): a = -math.pi / 2 + (i / max(n - 1, 1) - .5) * 2.3; run(np.array((x + (i - n / 2) * r * .5, y, z1)), np.array((math.cos(a), 0, math.sin(a))), r * g.uniform(.5, 1), 0)


def pipes(k, x0, x1, z, seed=0):
    """city pipes and cables in a trench, lengthwise"""
    g = np.random.default_rng(seed); y = -.30
    for dz, r, m, c in ((0, .55, CONC, .5), (.95, .30, IRON, .5), (1.55, .18, PAINT, .30), (1.95, .11, PAINT, .60), (2.2, .08, PAINT, .1), (2.4, .08, DARK, .5)):
        k.tube([(x0, y + r, z + dz), (x1, y + r, z + dz)], r, m, 10, rnd=c)
        for x in np.arange(x0 + 3, x1, 6.0 if r > .2 else 9.0): k.tube([(x, y + r, z + dz), (x + .35, y + r, z + dz)], r * 1.18, m, 10, rnd=c)
    for x in np.arange(x0 + 8, x1, 22.0): k.box(x, x + 2.2, -.35, 1.6, z - .8, z + 3.0, CONC); k.box(x + .3, x + 1.9, -.42, -.34, z - .3, z + 2.4, DARK); k.tube([(x + 1.1, .5, z + 3), (x + 1.1, .5, z + 4.4)], .45, CONC, 10)


def pillows(k, x0, x1, z0, z1, n, s, seed=0, mat=BASALT):
    g = np.random.default_rng(seed)
    for _ in range(n): r = s * g.uniform(.6, 1.3); ell(k, (g.uniform(x0, x1), .55 + r * .5, g.uniform(z0, z1)), (r * g.uniform(1, 1.5), r * .9, r * .72), mat, g.random(), 12, 8, g.normal(0, .25))


def logs(k, x0, x1, z, n, seed=0):
    g = np.random.default_rng(seed)
    for _ in range(n): x, l, r = g.uniform(x0, x1), g.uniform(2, 7), g.uniform(.18, .5); a = g.normal(0, .05); h = z + g.normal(0, .5); k.tube([(x - l, .35 + r, h - a * l), (x, .35 + r, h + g.normal(0, .06)), (x + l, .35 + r, h + a * l)], r, WOOD, 9, rnd=g.random()); [k.tube([(x + t * l, .35 + r, h + t * a * l), (x + t * l + g.normal(0, .5), .2 + r, h + g.choice([-1, 1]) * g.uniform(.6, 1.3))], r * .3, WOOD, 6) for t in g.uniform(-.8, .8, 2)]


def mine(k, x0, x1, h, deep, seed=0):
    g = np.random.default_rng(seed)
    for x in np.arange(x0 + .6, x1, 2.6): [k.box(x - .14, x + .14, y - .14, y + .14, 0, h * .86, WOOD, 0, g.random()) for y in (.7, deep * .62)]; k.box(x - .18, x + .18, .5, deep * .66, h * .86, h * .86 + .3, WOOD, 0, g.random())
    for y in (.95, 3.4, 5.8):
        if y < deep * .62: k.box(x0, x1, y - .06, y + .06, h * .86 + .3, h * .86 + .38, WOOD, 0, g.random())
    for y in (1.6, 2.5): k.box(x0, x1, y - .035, y + .035, .12, .24, IRON)
    for x in np.arange(x0 + .3, x1, .8): k.box(x - .1, x + .1, 1.2, 2.9, .03, .12, WOOD, 0, g.random())
    for x in (x0 + 3.5, x0 + 6.0, x1 - 5): k.box(x - .95, x + .95, 1.3, 2.8, .55, 1.45, IRON); rubble(k, x - .7, x + .7, 1.55, 2.6, 14, .16, .32, int(x * 9) % 99, STONE, 1.38); rubble(k, x - .7, x + .7, 1.55, 2.6, 6, .08, .16, int(x * 7) % 99, GOLD, 1.55); [k.lathe([(0, 0), (.27, 0), (.27, .1), (0, .1)], IRON, (x + s_, y_)) if False else ell(k, (x + s_, y_, .42), (.27, .07, .27), IRON) for s_ in (-.6, .6) for y_ in (1.6, 2.5)]
    for x in np.arange(x0 + 2, x1, 5.2): lantern(k, x, 1.3, h * .86 - .75, .13)
    p = np.array([(x, deep * .80 - .25 + .1 * math.sin(x), h * (.35 + .25 * math.sin(x * .5) + .08 * math.sin(x * 2.1))) for x in np.arange(x0 + 1, x1 - 1, .7)]); [ell(k, q, (.42, .16, g.uniform(.10, .30)), GOLD, g.random(), 7, 5, g.normal(0, .5)) for q in p]


def stairs(k, x0, z0, x1, z1, y0, y1, mat=CONC, lamps=True):
    """flight of steps from (x0, z0) up to (x1, z1) between depths y0 and y1, with landings, rails and lamps"""
    n = max(3, int(abs(z1 - z0) / .19)); xs, zs = np.linspace(x0, x1, n + 1), np.linspace(z0, z1, n + 1); [k.box(min(xs[i], xs[i + 1]), max(xs[i], xs[i + 1]), y0, y1, zs[i] - .30, zs[i + 1], mat, 0, .5) for i in range(n)]
    for y in (y0 + .08, y1 - .08): k.tube([(x0, y, z0 + 1.05), (x1, y, z1 + 1.05)], .035, IRON, 6); [k.tube([(a, y, b), (a, y, b + 1.05)], .025, IRON, 5) for a, b in zip(xs[::6], zs[::6])]
    if lamps: [k.box(a - .5, a + .5, y1 - .2, y1 - .1, b + 2.5, b + 2.6, LIT, 0, .3) for a, b in zip(xs[4::9], zs[4::9])]


def shaft(k, x, z0, z1, w=1.1, y=.5, d=1.9, seed=0):
    """timbered shaft with a ladder, a rope and a bucket"""
    g = np.random.default_rng(seed); [k.box(x + a * w - .10, x + a * w + .10, y + b * d - .1, y + b * d + .1, z0, z1, WOOD, 0, g.random()) for a in (-1, 1) for b in (0, 1)]
    for z in np.arange(z0 + .5, z1, 1.7): k.box(x - w, x + w, y - .09, y + .09, z - .09, z + .09, WOOD, 0, g.random()); k.box(x - w, x + w, y + d - .04, y + d + .04, z - .25, z + 1.3, WOOD, 0, g.random()); [k.box(x + a * w - .09, x + a * w + .09, y, y + d, z - .09, z + .09, WOOD, 0, g.random()) for a in (-1, 1)]
    ladder(k, x - w * .45, y + d * .8, z0, z1, .45, WOOD); k.tube([(x + w * .4, y + d * .5, z0 + (z1 - z0) * .35), (x + w * .4, y + d * .5, z1)], .025, FABRIC, 5); zb = z0 + (z1 - z0) * .35 - .8; k.lathe([(0, zb), (.32, zb), (.40, zb + .75), (.36, zb + .75), (.29, zb + .06), (0, zb + .06)], IRON, (x + w * .4, y + d * .5), 12)
    for z in np.arange(z0 + 3, z1, 6.0): lantern(k, x + w * .7, y + .35, z, .10)


def vein(k, pts, w=.35, seed=0, mat=SPAR, gold=0.0):
    """a crooked vein of quartz, flush with the wall: swells, pinches out, throws off side strings; gold sits in the middle of it"""
    g = np.random.default_rng(seed); p = np.array(pts, float)
    def run(p, w, sd):
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.arange(0, s[-1], .16); n = len(t)
        if n < 6: return None
        X, Z = np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]); tx, tz = np.gradient(X), np.gradient(Z); l = np.hypot(tx, tz) + 1e-9; nx, nz = -tz / l, tx / l; wob = 1.5 * w * fbm(t / 4.5, 0 * t + sd, 5, sd) + .25 * w * fbm(t / .7, 0 * t + sd, 4, sd + 1); e = np.minimum(1, np.minimum(t, s[-1] - t) / 2.5)**.7; hw = w * e * np.clip(.62 + 1.5 * fbm(t / 2.6, 0 * t + 7, 5, sd + 2), .05, 1.7); c = np.stack([X + nx * wob, Z + nz * wob], 1); O = []
        for v in np.linspace(-1, 1, 7): h = hw * (v + .10 * fbm(t / .35, 0 * t + v * 3, 3, sd + 3)); O.append(np.stack([c[:, 0] + nx * h, .10 - .26 * (1 - v * v) * e + .05 * fbm(t / .3, 0 * t + v * 9, 3, sd + 4) + (.25 if abs(v) == 1 else 0), c[:, 1] + nz * h], 1))
        P = np.stack(O, 1); i, j = np.meshgrid(np.arange(n - 1), np.arange(6), indexing="ij"); i, j = i.ravel(), j.ravel(); f = np.stack([i * 7 + j, (i + 1) * 7 + j, (i + 1) * 7 + j + 1, i * 7 + j + 1], 1); k.add(P.reshape(-1, 3), np.r_[f, f[:, ::-1]], mat, False, tone=.45 + .5 * np.clip(.5 + fbm(P[..., 0].ravel() * 1.3, P[..., 2].ravel() * 1.3, 4, sd + 5), 0, 1), rnd=g.random())
        if gold: [ell(k, (c[q, 0] + g.normal(0, .3) * hw[q], -.10, c[q, 1] + g.normal(0, .3) * hw[q]), (g.uniform(.05, .34), .07, g.uniform(.04, .16)), GOLD, g.random(), 7, 5, g.uniform(-1, 1)) for q in g.integers(0, n, int(n * gold))]
        return c, nx, nz
    r = run(p, w, seed)
    if r:
        for m in range(max(1, len(r[0]) // 45)): q = int(g.integers(4, len(r[0]) - 4)); sg = g.choice([-1, 1]); c = r[0][q]; d = np.array((r[1][q], r[2][q])) * sg + g.normal(0, .5, 2); L_ = g.uniform(2, 7) * w / .5; run(np.array([c, c + d * L_ * .5, c + d * L_ + g.normal(0, .8, 2)]), w * .32, seed + 11 + m)


def workings(k, drifts, chambers=(), seed=1, deep=6.0):
    """an old mine without a ruler: drifts = [(points, radius)] in the frame of the pocket, level ones get timber sets, rails and planks, steep ones ladders and a rope. Returns places where people can stand"""
    g = np.random.default_rng(seed); st = []
    for pts, r in drifts:
        p = np.array(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; at = lambda t: (float(np.interp(t, s, p[:, 0])), float(np.interp(t, s, p[:, 1]))); steep = abs(p[-1, 1] - p[0, 1]) > .75 * abs(p[-1, 0] - p[0, 0]); t = 1.0 + g.random()
        if steep:
            q = np.array([at(v) for v in np.arange(0, s[-1], .8)]); [k.tube([(a, 1.5 + d, b) for a, b in q], .06, WOOD, 5, rnd=.3) for d in (-.32, .32)]; [k.tube([(a, 1.18, b), (a, 1.82, b)], .04, WOOD, 4, rnd=.6) for v in np.arange(.3, s[-1], .42) for a, b in [at(v)]]; k.tube([(a + .5, 2.2, b) for a, b in q], .035, IRON, 4)
            while t < s[-1] - .8: x, z = at(t); x2, z2 = at(min(t + .4, s[-1])); a = math.atan2(z2 - z, x2 - x); nx, nz = -math.sin(a) * r * .86, math.cos(a) * r * .86; [k.tube([(x + sd * nx, .6, z + sd * nz), (x + sd * nx, 3.0, z + sd * nz)], .13, WOOD, 6, rnd=g.random()) for sd in (-1, 1)]; k.tube([(x - nx, .7, z - nz), (x + nx, .7, z + nz)], .12, WOOD, 6, rnd=g.random()); t += g.uniform(1.7, 3.0)
            continue
        fl, tp = r * .80, r * .80; n = max(2, int(s[-1] / 1.5)); q = np.array([at(v) for v in np.linspace(.2, s[-1] - .2, n + 1)])
        for (a, b), (c, d) in zip(q, q[1:]):
            L, an = math.hypot(c - a, d - b), math.atan2(d - b, c - a); m = ((a + c) / 2, (b + d) / 2); box_r(k, (m[0], deep * .45, m[1] - fl - .3), (L + .05, deep * .85, .62), SOIL, an); box_r(k, (m[0] + g.normal(0, .1), 1.75, m[1] - fl + .05), (.18, 1.3, .08), WOOD, an, g.random())
            if g.random() < .8: box_r(k, (m[0], g.uniform(1.4, 2.2), m[1] + tp + .16), (L * g.uniform(.8, 1.05), g.uniform(1.2, 2.6), .07), WOOD, an + g.normal(0, .03), g.random())
        [k.tube([(a, y, b - fl + .13) for a, b in q], .05, IRON, 5) for y in (1.35, 2.15)]
        while t < s[-1] - .5:                                                                # sets: two posts and a cap, some broken or leaning
            x, z = at(t); l_ = g.normal(0, .10)
            for y in (.75, 3.2): (y > 1 or g.random() < .86) and k.tube([(x + g.normal(0, .06), y, z - fl), (x + l_, y, z + tp * .97)], g.uniform(.11, .17), WOOD, 7, rnd=g.random())
            k.tube([(x + l_, .45, z + tp + g.normal(0, .05)), (x + l_, 3.5, z + tp + g.normal(0, .05))], g.uniform(.13, .18), WOOD, 7, rnd=g.random())
            if g.random() < .42: lantern(k, x + .35, 1.1, z + tp - .75, .12)
            t += g.uniform(1.5, 3.2)
        for _ in range(int(s[-1] * 2.2)): x, z = at(g.uniform(.3, s[-1] - .3)); e = g.uniform(.08, .34); ell(k, (x, g.uniform(.5, 1.2) if g.random() < .5 else g.uniform(2.6, 4.2), z - fl + e * .3), (e, e * .8, e * .6), STONE, g.random(), 7, 4, g.uniform(0, 3))
        if s[-1] > 9:                                                                        # an ore cart, picks and sacks
            t = g.uniform(3, s[-1] - 3); x, z = at(t); z -= fl; v = np.array([(a, b, c) for a in (-.62, .62) for b in (-.42, .42) for c in (0, 1)], float); v[:, :2] *= np.where(v[:, 2:] > .5, 1.0, .72); k.add(v * [1, 1, .62] + [x, 1.75, z + .52], [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4]], IRON, False, rnd=.4)
            [k.tube([(x + a, 1.75 + b, z + .33), (x + a, 1.83 + b, z + .33)], .21, IRON, 10) for a in (-.36, .36) for b in (-.42, .34)]; [ell(k, (x + g.uniform(-.45, .45), 1.75 + g.uniform(-.28, .28), z + 1.12 + g.uniform(0, .12)), (.17, .14, .12), GOLD if g.random() < .3 else STONE, g.random(), 7, 5) for _ in range(16)]
            st += [(at(v)[0], 2.7, at(v)[1] - fl + .04) for v in g.uniform(1, s[-1] - 1, max(2, int(s[-1] / 7)))]
    for x, z, rx, rz in chambers: rubble(k, x - rx * .8, x + rx * .8, .8, deep * .8, 40, .12, .5, seed + int(x) + 99, STONE, z - rz * .93); lantern(k, x + rx * .3, 1.2, z - rz * .7, .14); [k.tube([(x + a * rx, 1.6, z - rz * .95), (x + a * rx + .2, 1.6, z + rz * .95)], .17, WOOD, 7, rnd=.4) for a in (-.42, .1)]; st.append((x - .15 * rx, 2.6, z - rz * .86))
    return st


def cone(k, c, r, l, mat, rnd=.5, seg=8):
    """stalactite (l < 0) or stalagmite (l > 0): a wavy tapering drop, not a plain cone"""
    c = np.array(c, float); h = np.array((0, .12, .3, .55, .8, 1.0)); w = np.array((1, .72, .50, .34, .17, .03)) * r; t = np.arange(seg) * 2 * math.pi / seg; V = np.concatenate([c + np.stack([np.cos(t) * q * (1 + .12 * np.sin(3 * t + i)), np.sin(t) * q, 0 * t + l * b], 1) for i, (b, q) in enumerate(zip(h, w))]); i, j = np.meshgrid(np.arange(5), np.arange(seg), indexing="ij"); i, j = i.ravel(), j.ravel(); f = np.stack([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j], 1); k.add(V, f if l > 0 else f[:, ::-1], mat, True, rnd=rnd)
