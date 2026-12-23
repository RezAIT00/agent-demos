"""Night life in Japan's quiet corners: fireflies over the stream, paper lanterns and soft light under the cherries, road studs on the mountain roads, lamps at the farm, in the tea and along the forest edge."""
from common import *
from stagekit import *
def build(C):
    M_ = C["MAIN"]; rng = np.random.default_rng(702); H = lambda x, y: L.height(np.asarray(x, float), np.asarray(y, float)); h1 = lambda x, y: float(H(x, y)); dc = lambda x, y: np.reshape(L.dcam(np.ravel(x), np.ravel(y))[0], np.shape(x)); warm = (1., .62, .28); px, py = L.PAGODA
    mt = [glow("jp_nl_paper", (1., .52, .36), .55, 13.), flat("jp_nl_dark", (.05, .042, .035), .6), glow("jp_nl_amber", (1., .45, .08), .15, 9.), flat("jp_nl_wood", (.15, .09, .05), .8), glow("jp_nl_bulb", (1., .68, .34), .25, 36.)]; PA, DK, AM, WD, BU = range(5); b = Build()
    # paper lanterns on a cord between posts: two rings under the cherries round the pagoda
    for R, n in ((27., 26), (41., 38)):
        a = np.linspace(0, 2 * np.pi, n + 1); X, Y = px + R * np.cos(a), py + R * .86 * np.sin(a); Z = H(X, Y)
        for i in range(n):
            if min(dc(X[i:i + 2], Y[i:i + 2])) < 7 or abs(Z[i + 1] - Z[i]) > 2.4 or min(edge(X[i:i + 2], Y[i:i + 2])) < 4 or min(Z[i:i + 2]) < L.LAKE_Z + .4: continue
            p, q = np.array([X[i], Y[i], Z[i] + 2.7]), np.array([X[i + 1], Y[i + 1], Z[i + 1] + 2.7]); t = np.linspace(0, 1, 7); P = p + (q - p) * t[:, None]; P[:, 2] -= .5 * 4 * t * (1 - t) * .7; b.tube(P, .010, 3, DK); b.cyl((p[0], p[1], Z[i] - .4), (p[0], p[1], Z[i] + 2.75), .045, .035, 7, WD)
            for c in P[1:-1]: x, y, z = c; [b.cyl((x, y, z - z1), (x, y, z - z0), r0, r1, 9, m_) for z1, z0, r0, r1, m_ in ((.10, .05, .075, .075, DK), (.24, .10, .16, .11, PA), (.38, .24, .11, .16, PA), (.43, .38, .075, .075, DK))]
    k = 0
    for a in np.linspace(.3, 6.4, 8):
        x, y = px + 34 * math.cos(a), py + 29 * math.sin(a)
        if dc(np.array([x]), np.array([y]))[0] < 9 or float(edge(x, y)) < 8 or h1(x, y) < L.LAKE_Z + .4: continue
        lamp(f"jp_nl_cherry{k}", M_, (x, y, h1(x, y) + .5), 7500, (1., .66, .62), (x + 4 * math.cos(a), y + 4 * math.sin(a), h1(x, y) + 7), 120, .5); k += 1
    # road studs
    n = 0
    for Rd in L.ROADS:
        p = np.asarray(Rd["p"], float); a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        for t in np.arange(6, a[-1] - 4, 10.):
            c = np.array([np.interp(t, a, p[:, j]) for j in (0, 1)]); e = np.array([np.interp(t + 1, a, p[:, j]) for j in (0, 1)]) - c; e /= np.linalg.norm(e) + 1e-9
            for s in (-1, 1):
                x, y = c + s * np.array([-e[1], e[0]]) * (Rd["hw"] + .5)
                if float(edge(x, y)) < 1.5 or np.hypot(x, y) > 1188 or dc(np.array([x]), np.array([y]))[0] < 5: continue
                z = h1(x, y); b.cyl((x, y, z - .3), (x, y, z + .78), .055, .055, 7, DK); b.box((x, y, z + .66), (.13, .13, .14), AM); n += 1
    # farm, tea and forest edge: small lamps on poles, thicker near houses
    Q = poisson(rng, 700, (-420, 330, 420, 900), 26., lambda x, y: (edge(x, y) > 6) & (dc(x, y) > 22) & (H(x, y) > L.LAKE_Z + 1.) & (H(x, y) < 75) & (np.hypot(x - px, y - py) > 52) & ~((x > L.PADDY_BOX[0] - 4) & (x < L.PADDY_BOX[2] + 4) & (y > L.PADDY_BOX[1] - 4) & (y < L.PADDY_BOX[3] + 4)), 60)[:210]
    for x, y in Q: z = h1(x, y); b.cyl((x, y, z - .4), (x, y, z + 4.4), .07, .05, 7, WD); b.tube([(x, y, z + 4.2), (x + .5, y, z + 4.45), (x + .95, y, z + 4.4)], .022, 5, DK); b.cyl((x + .95, y, z + 4.16), (x + .95, y, z + 4.26), .07, .07, 7, BU); b.cyl((x + .95, y, z + 4.26), (x + .95, y, z + 4.42), .24, .05, 10, DK)
    n_, fx, fy, hx, hy, fa, *_ = next(p for p in L.PADS if p[0] == "farm"); [lamp(f"jp_nl_farm{i}", M_, (fx + s * (hx + 1), fy - hy * .4, h1(fx + s * (hx + 1), fy - hy * .4) + 4.6), 5200, warm, (fx, fy, h1(fx, fy) + 1.), 120, .4) for i, s in enumerate((-1, 1))]
    b.out("jp_nightlife", mt, M_); pools("jp_nl_pools", M_, Q + (.95, 0), 6., H, (1., .58, .26), .55)
    # fireflies: tiny lights that swell and fade, over the stream, the lake shore and the wet field edges
    b = Build(); P = []; s = np.asarray(L.OUTLET, float); cx, cy, rx, ry = L.LAKE
    for _ in range(9000):
        u = rng.random()
        if u < .40: c = s[rng.integers(len(s))] + rng.normal(0, 7.5, 2)
        elif u < .80: a = rng.random() * 6.283; k = 1.06 + abs(rng.normal(0, .22)); c = np.array([cx + rx * k * math.cos(a), cy + ry * k * math.sin(a)])
        else: a = rng.random() * 6.283; k = rng.uniform(46, 62); c = np.array([px + k * math.cos(a), py + k * .8 * math.sin(a)])
        P.append(c)
    P = np.array(P); P = P[(edge(*P.T) > 1.) & (dc(*P.T) > 5.)][:3400]; z = np.maximum(H(*P.T), L.LAKE_Z) + .3 + rng.gamma(2., .55, len(P)); o = np.array([(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); T3 = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]
    for (x, y), w in zip(P, z): b.add(o * rng.uniform(.028, .05) + (x, y, w), tris=T3, mat=0, rnd=rng.random())
    g = mat("jp_firefly"); r = g.attr("rnd"); f = g.n("ShaderNodeValue"); d = f.outputs[0].driver_add("default_value").driver; d.type = "SCRIPTED"; d.expression = "frame/30"; T_ = S(g, f.outputs[0]); pulse = ((T_ * (.9 + (r * 7.) .frac() * .8) + r * 43.).sin() * .5 + .5) ** 5.
    g.out(g.adds(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), g.shader("Emission", Color=(.52, 1., .16, 1), Strength=pulse * g.night(0., 60.)))); g.m.cycles.emission_sampling = "NONE"; q = b.out("jp_fireflies", [g.m], M_); q.visible_shadow = q.visible_diffuse = False
    print("[jp] night life: cherry lamps", k, "road studs", n, "poles", len(Q), "fireflies", len(P))
