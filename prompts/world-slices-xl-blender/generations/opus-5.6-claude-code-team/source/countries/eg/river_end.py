"""The Nile in section where the two slices cut it: a wall of green water with shoals, crocodiles, weeds, and what the river has swallowed (statues, sphinxes, jars, a boat).
Light under water is faked in the materials (emission that follows the normal, the depth and eg_NIGHT), so it needs no lamps and makes no noise."""
from common import *
from mkit import *
import a4finds as AF
from facefinds import back
SPAN = dict(out=(642., 724.), **{"in": (444., 532.)}); CH, SH = math.cos(HALF), math.sin(HALF); Z0 = L.RIV_Z
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1.]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1.]])
def murk(g, p): t = g.map(p.z, -8.8, Z0, 0., 1.); return g.mix((.017, .031, .021), (.165, .178, .083), t ** 1.5), t
def uw(name, a, b_, sc=1.5, gloss=0.):
    """surface under water: colour a..b by noise, light from above with moving caustics, lost in the green after some metres; above the waterline an ordinary wet surface"""
    g = mat("eg_uw_" + name); p = g.pos(); f = g.n("ShaderNodeValue"); drive(f.outputs[0], "default_value", "frame/30"); T_ = S(g, f.outputs[0]); mk, t = murk(g, p); n = g.noise(p, sc, 5, .65); c = g.mix(a, b_, (n * .8 + g.attr("rnd") * .4 - .1).ss(.35, .65)); d = p.y * SH - p.x.abs() * CH; far = 1. - g.math("EXPONENT", d.max(0.) * -.13)
    q = p + g.xyz(T_ * .25, T_ * .11, T_ * .16); cs = (1. - (g.noise(q, 1.1, 2, .5) - .5).abs() * 9.).max(0.); up = g.nrm().z; li = (up.max(0.) * .85 + .30 + gloss * (up + .2).max(0.) ** 6.) * (t * 1.15 + .30) * (cs * up.max(0.) * t * 1.1 + 1.)
    em = g.shader("Emission", Color=g.mix(g.hsv(c, .5, .95, li), mk, far), Strength=g.night(1.15, .10)); m = g.out(g.mixs(em, g.bsdf(c, .35), p.z.gt(Z0 + .01))); m.cycles.emission_sampling = "NONE"; return m
def pane(name="eg_uw_pane"):
    """the cut itself: clear green water with slanting light shafts, silt and a sharp reflection"""
    g = mat(name); p = g.pos(); u = g.uv(); f = g.n("ShaderNodeValue"); drive(f.outputs[0], "default_value", "frame/30"); T_ = S(g, f.outputs[0]); mk, t = murk(g, p); s = u.x + u.y * .55; ray = g.noise(g.xyz(s * .33, T_ * .10, 0), 1., 3, .55).ss(.48, .74) * g.noise(g.xyz(s * 1.7, T_ * .16, 4.), 1., 2, .5).ss(.3, .7) * t ** 1.4
    silt = g.noise(u + g.xyz(T_ * .05, 0, 0), 5.5, 2, .5).ss(.70, .76) * .5; e = g.shader("Emission", Color=g.mix(mk, (.56, .60, .34), ray * .45), Strength=(ray * .75 + silt * .3 + .26) * g.night(1.15, .10)); b = g.adds(g.shader("BsdfTransparent", Color=(.86, .885, .75, 1)), e)
    nor = g.bump(g.noise(u, .9, 3, .5), .05, .25); fr = g.n("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.333; g.put(fr.inputs["Normal"], nor); m = g.out(g.mixs(b, g.shader("BsdfAnisotropic", Color=(1, 1, 1, 1), Roughness=.05, Normal=nor), S(g, fr.outputs[0]))); m.cycles.emission_sampling = "NONE"; return m
SIL, DRK, CRO, WEE, GRA, CLA, WOO, SAN, STN = range(9)
def fish(b, M, l, mt, rnd, slim=1., ph=0.):
    """one fish, nose towards +x"""
    u = np.linspace(0, 1, 13); a = np.linspace(0, 2 * np.pi, 11); h = np.interp(u, [0, .06, .2, .4, .62, .82, .9, 1], [.012, .075, .145, .165, .125, .052, .040, .042]) * slim; w = np.interp(u, [0, .06, .2, .4, .62, .82, 1], [.012, .05, .078, .08, .055, .022, .006]); sw = .055 * np.sin(u * 5.2 + ph) * u
    P = np.stack([(.5 - u)[:, None] * np.ones(11), sw[:, None] + w[:, None] * np.cos(a), h[:, None] * np.sin(a)], -1) * l; b.grid(P, mt, M=M, rnd=rnd, flip=True); y = lambda q: .055 * math.sin(q * 5.2 + ph) * q
    F = [[(-.46, y(.96), .02), (-.68, y(1.15), .17 * slim + .02), (-.60, y(1.05), 0), (-.68, y(1.15), -.17 * slim - .02), (-.46, y(.96), -.02)], [(.20, y(.3), .14 * slim), (.10, y(.4), .25 * slim), (-.16, y(.66), .20 * slim), (-.24, y(.74), .09 * slim)], [(.06, y(.44), -.15 * slim), (-.04, y(.54), -.25 * slim), (-.10, y(.6), -.13 * slim)], [(-.14, y(.64), -.11 * slim), (-.24, y(.74), -.20 * slim), (-.27, y(.77), -.07 * slim)]]
    for f in F: v = np.array(f) * l; k = len(v); b.add(np.vstack([v, v + [0, .004, 0]]), tris=[(0, i, i + 1) for i in range(1, k - 1)] + [(k, k + i + 1, k + i) for i in range(1, k - 1)], mat=mt, M=M, rnd=rnd)
def croc(b, M, l, rng):
    """Nile crocodile, nose towards +x, back at z = 0"""
    t = np.linspace(0, 1, 27); r = np.interp(t, [0, .03, .10, .16, .20, .26, .34, .46, .56, .66, .8, .92, 1], [.012, .022, .026, .046, .048, .046, .075, .088, .072, .048, .030, .014, .003]) * l; y = .06 * l * np.sin((t - .55).clip(0) * 11); a = np.linspace(0, 2 * np.pi, 13); fl = np.interp(t, [0, .16, .3, .6, .75, 1], [.55, .75, .78, .8, 1.3, 1.9]); wd = np.interp(t, [0, .6, .75, 1], [1.1, 1.1, .7, .45])
    zc = -np.interp(t, [0, .16, .3, .6, 1], [.030, .036, .062, .066, .035]) * l; P = np.stack([((.45 - t) * l)[:, None] * np.ones(13), y[:, None] + (r * wd)[:, None] * np.cos(a), zc[:, None] + (r * fl)[:, None] * np.sin(a)], -1); b.grid(P, CRO, M=M, flip=True, rnd=.3)
    for i in range(7, 26):
        for s in ((-1, -.35, .35, 1) if i < 17 else (0,)): k = r[i] * (1. if i < 17 else 1.4); boxes(b, [((.45 - t[i]) * l, y[i] + s * r[i] * wd[i] * .72, zc[i] + r[i] * fl[i] * (1 - .28 * s * s) + .01 * l)], (.026 * l, .010 * l, .022 * l + k * .10), CRO, M, .2)
    for s in (-1, 1):
        lathe(b, [(.0, .012 * l), (.011 * l, .008 * l), (.013 * l, 0)], 7, CRO, M @ T((.45 - .165) * l, s * .026 * l, zc[4] + .034 * l))
        for x, k in ((.45 - .31, 1.), (.45 - .60, 1.15)): b.tube([(x * l, s * .06 * l, -.075 * l), ((x - .03) * l, s * .13 * l * k, -.10 * l), ((x + .01) * l, s * .17 * l * k, -.15 * l), ((x + .05) * l, s * .18 * l * k, -.158 * l)], np.array([.030, .024, .015, .020]) * l * k, 7, CRO, M=M, rnd=.35)
def build(C):
    mt = [uw("silver", (.30, .31, .22), (.15, .19, .12), 3., 1.3), uw("darkfish", (.10, .10, .06), (.26, .22, .12), 4., .8), uw("croc", (.075, .07, .03), (.19, .17, .08), 5., .3), uw("weed", (.05, .15, .03), (.14, .26, .05), 2.), uw("granite", (.36, .19, .14), (.24, .22, .13), 2.6), uw("jars", (.46, .23, .11), (.30, .25, .15), 3.), uw("wreck", (.15, .10, .055), (.23, .19, .10), 2.), uw("bed", (.34, .27, .15), (.20, .18, .09), .7), uw("stone", (.50, .43, .28), (.28, .29, .16), 1.7)]; pn = pane(); ST = np.load(L.H + "/assets/statues.npz"); n = 0
    for side, (r0, r1) in SPAN.items():
        col = C["CUT"] if side == "in" else C["MAIN"]; rng = np.random.default_rng(611 if side == "in" else 612); sx = -1. if side == "in" else 1.; W = lambda r, y, z=0.: back(np.asarray(r, float), np.asarray(z, float), np.asarray(y, float), side); hb = lambda r, y: (lambda q: L.height(q[..., 0], q[..., 1]))(W(r, y, 0 * np.asarray(r, float)))
        R, Y = np.meshgrid(np.arange(r0, r1 + .1, .8), np.r_[.04, .3, .8, 1.6, 2.6, 4., 6., 8., 10., 12.], indexing="ij"); Z = np.minimum(hb(R, Y) + .10, Z0 - .02); b = Build(); b.grid(W(R, Y, Z), SAN, np.stack([R, Y], -1), flip=side == "in")
        rr = R[:, 0]; q = np.linspace(0, 1, 9); zb = np.minimum(hb(rr, np.full(len(rr), 12.)), Z0 - .02); b.grid(W(rr[:, None] * np.ones(9), np.full((len(rr), 9), 12.), zb[:, None] + (Z0 - .02 - zb[:, None]) * q), SAN, None, flip=side == "in")
        zf = np.minimum(hb(rr, np.full(len(rr), .3)) - .25, Z0 - .02); k = np.flatnonzero(zf < Z0 - .05); s_ = slice(k[0], k[-1] + 1); pb = Build(); G = np.stack(np.broadcast_arrays(rr[s_, None], zf[s_, None] + (Z0 - .015 - zf[s_, None]) * q), -1); pb.grid(W(G[..., 0], np.full(G.shape[:2], .05), G[..., 1]), 0, G, flip=side != "in"); o = pb.out(f"eg_riverwall_{side}", [pn], col); o.visible_shadow = o.visible_diffuse = False
        rc = float(rr[s_][np.argmin(zf[s_])]); lo = rr[s_][0], rr[s_][-1]; F = lambda r, y, z, a=0.: AF.frame(side, r, z) @ T(0, y, 0, a); bed = lambda r, y: float(hb(np.array([r]), np.array([y]))[0]) + .08
        # ---- what lies on the bed
        def statue(k_, r, y, s, M2, dz=0.): v = ST[k_ + "_v"]; b.add(v * s, tris=ST[k_ + "_t"][:, ::-1], mat=GRA, M=F(r, y, bed(r, y) + dz) @ M2, smooth=True)
        statue("seated", rc + 7, 4.6, .50, T(0, 0, 0, .5) @ rx(-.42), -.7); statue("standing", rc - 10, 3.0, .52, T(0, 0, 0, .25) @ ry(1.42), .55); statue("standing", rc + 19, 5.0, .46, T(0, 0, 0, -.4) @ rx(.30), -.9); [statue("avenue", rc + d, y, 1.05, T(0, 0, 0, a) @ rx(.10), -.35) for d, y, a in ((-3.5, 2.6, .5), (-19, 4.8, -.7), (14, 2.3, 2.4))]
        for _ in range(15): r = rc + rng.uniform(-24, 24); y = rng.uniform(1.2, 7); l = rng.uniform(.7, 1.8); a = rng.uniform(0, 3); M = F(r, y, bed(r, y) + .35, a); b.cyl((-l / 2, 0, 0), (l / 2, 0, 0), .62, .60, 16, STN, M=M, rnd=rng.random()) if rng.random() < .6 else b.box((0, 0, 0), (l * 1.2, .9, .8), STN, .2, bev=.05, M=M @ rx(rng.normal(0, .2)), rnd=rng.random())
        for _ in range(46): r = rc + rng.normal(1.5, 9.); y = rng.uniform(.8, 5); AF.pot(b, F(r, 0, bed(r, y) - .08), 0, 0, rng.uniform(.7, 1.35), CLA, y, rng.choice([0., 1.45, -1.4, .5]), rng.random())
        r = rc - 22.; M = F(r, 4.6, bed(r, 4.6) + .15, .18) @ rx(.34); t = np.linspace(-1, 1, 27); hw = 1.7 * np.clip(1 - np.abs(t) ** 2.6, 0, 1) ** .8 + .05; kk = 2.0 * np.abs(t) ** 4; s = np.linspace(-1.3, 1.3, 9)
        for i in range(0, 27, 1): b.tube(np.stack([np.full(9, 5.6 * t[i]), hw[i] * np.sin(s), kk[i] + 1.5 - 1.5 * np.cos(s)], 1), .06, 5, WOO, M=M, rnd=.4)
        for j in range(9):
            if j in (2, 6): continue
            m_ = 27 if j in (4, 3, 5) else int(rng.integers(12, 25)); b.tube(np.stack([5.6 * t[:m_], hw[:m_] * np.sin(s[j]) * 1.03, kk[:m_] + 1.5 - 1.53 * np.cos(s[j])], 1), .11, 4, WOO, M=M, rnd=rng.random())
        b.tube([(.4, 0, .1), (.9, .5, 2.4), (1.2, .8, 4.1)], [.12, .10, .08], 7, WOO, M=M)
        for _ in range(120):
            r = rng.uniform(*lo); y = .5 + 7 * rng.random() ** 1.3; z = bed(r, y); H_ = min(Z0 + .1 - z, rng.uniform(.8, 4.))
            if H_ < .5: continue
            for _ in range(int(rng.integers(4, 8))): q_ = np.linspace(0, 1, 7); ph = rng.uniform(0, 6); a_ = rng.uniform(.1, .4) * H_; o_ = rng.normal(0, .28, 2); hh = H_ * rng.uniform(.6, 1.); b.tube(np.stack([o_[0] + a_ * q_ ** 1.6 + .10 * np.sin(q_ * 6 + ph), o_[1] + .1 * np.sin(q_ * 5 + ph), hh * q_], 1), np.interp(q_, [0, .5, 1], [.030, .045, .006]), 4, WEE, M=F(r, y, z), rnd=rng.random())
        croc(b, F(rc - 13.5 * sx, 1.7, Z0 + .07, .22), 4.9, rng); croc(b, F(rc + 15 * sx, 5.2, -5.1, 2.7) @ ry(.12), 4.1, rng); b.out(f"eg_riverbed_{side}", mt, col)
        # ---- shoals drift past the glass
        d = W(1., 0.) - W(0., 0.)
        for i, (dr, y, z, m, l, kind, v, spread) in enumerate(((-16, 2.2, -4.0, 34, .62, SIL, .16, (5.5, 1.0, .9)), (12, 1.6, -3.3, 26, .5, SIL, -.13, (4.5, .8, .6)), (1, 3.4, -5.6, 11, 1.5, SIL, .09, (6.5, 1.3, .9)), (-6, 1.3, -6.6, 6, 1.25, DRK, -.05, (7., .5, .35)), (22, 4.2, -4.4, 24, .7, SIL, .12, (4., 1.2, .8)), (4, 1.1, -2.6, 3, 1.9, SIL, -.10, (8., .3, .4)))):
            fb = Build(); dirn = 1. if v > 0 else -1.; face = 0. if dirn * sx > 0 else math.pi
            for _ in range(m): x, yy, zz = rng.normal(0, 1, 3) * spread; zz = min(max(z + zz, bed(rc + dr, y) + .5), Z0 - .35 * l - .15); fish(fb, AF.frame(side, 0., zz) @ T(sx * x, max(y + yy, .45 + .1 * l), 0, face + rng.normal(0, .14)), l * rng.uniform(.75, 1.25), kind, rng.random(), .8 if kind == DRK else 1.12, rng.uniform(0, 6)); n += 1
            o = fb.out(f"eg_shoal_{side}{i}", mt, col); r = rc + dr
            for ax in (0, 1): dd = o.driver_add("location", ax).driver; dd.type = "SCRIPTED"; dd.expression = f"{d[ax] * r:.3f}+{d[ax] * v / 30:.7f}*(frame-400)"
    print("[eg] fish", n)
