"""Night in Egypt: lamps along both banks, the village street and the causeways, camp fires with tents, floodlights on the pyramids and the Sphinx. All driven by eg_NIGHT."""
from common import *
from stagekit import *
def build(C):
    M_ = C["MAIN"]; rng = np.random.default_rng(41); dark = flat("eg_lampdark", (.06, .052, .045), .6); H = lambda x, y: L.height(np.asarray(x, float), np.asarray(y, float)); s = L.RIVER; arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]
    CAM = np.array([k[1:4] for k in __import__("shot").POS], float); q = np.linspace(0, len(CAM) - 1, 400); CP = np.stack([np.interp(q, np.arange(len(CAM)), CAM[:, k]) for k in range(3)], 1); far = lambda x, y: np.hypot(CP[:, 0] - x, CP[:, 1] - y).min()
    # ---- street lamps: both banks and the village street
    b = Build(); P = []
    def lampost(x, y, a, h=6.2): z = float(H(x, y)); u, v = math.cos(a), math.sin(a); b.cyl((x, y, z - .5), (x, y, z + h), .075, .05, 8, 1); b.tube(np.array([(x, y, z + h - .1), (x + u * .5, y + v * .5, z + h + .25), (x + u * 1.5, y + v * 1.5, z + h + .3)]), .04, 6, 1); b.box((x + u * 1.6, y + v * 1.6, z + h + .27), (.62, .28, .12), 1, rz=a, bev=.02); b.box((x + u * 1.6, y + v * 1.6, z + h + .19), (.50, .20, .06), 0, rz=a); P.append((x + u * 1.6, y + v * 1.6))
    for side, step in ((1, 24.), (-1, 27.)):
        for t in np.arange(12, arc[-1] - 8, step):
            p = np.array([np.interp(t, arc, s[:, k]) for k in (0, 1)]); d = np.array([np.interp(t + 1, arc, s[:, k]) for k in (0, 1)]) - p; d /= np.linalg.norm(d); n = np.array([-d[1], d[0]]) * side
            for w in np.arange(34, 60, 1.):
                c = p + n * w
                if float(L.river_d(np.array([c[0]]), np.array([c[1]]))[0][0]) > 7.5: break
            if float(edge(*c)) < 10 or far(*c) < 9: continue
            lampost(*c, math.atan2(-n[1], -n[0]))
    vx, vy, vr, vs = L.VILLAGE
    for t in np.arange(-vr * .85, vr * .86, 17.): lampost(vx + t, vy + .12 * t + 3 + 1.7, -math.pi / 2, 5.2)
    b.out("eg_streetlamps", [glow("eg_sodium", (1., .56, .18), .3, 70.), dark], M_); pools("eg_streetpools", M_, np.array(P), 8.5, H, (1., .52, .20), .50)
    # ---- low lights along the causeways and round the great pyramid
    b = Build(); Q = []
    for c in L.CAUSE:
        d = c[1] - c[0]; l_ = np.linalg.norm(d); d /= l_; n = np.array([-d[1], d[0]]); Q += [c[0] + d * t + n * g for t in np.arange(0, l_, 8.) for g in (-6.2, 6.2)]
    kx, ky, kb = L.KHUFU[:3]; Q += [(kx + t, ky - kb / 2 - 9) for t in np.arange(-kb / 2 - 9, kb / 2 + 10, 11.)] + [(kx - kb / 2 - 9, ky + t) for t in np.arange(-kb / 2 + 2, kb / 2, 11.)]
    for x, y in Q: z = float(H(x, y)); b.cyl((x, y, z - .3), (x, y, z + .75), .09, .09, 8, 1); b.cyl((x, y, z + .75), (x, y, z + 1.0), .12, .12, 8, 0)
    b.out("eg_bollards", [glow("eg_bollardlamp", (1., .74, .42), .3, 40.), dark], M_)
    # ---- desert camps: black goat-hair tents, a fire with real light
    g = mat("eg_campfire"); u = g.uv(); f = g.n("ShaderNodeValue"); d = f.outputs[0].driver_add("default_value").driver; d.type = "SCRIPTED"; d.expression = "frame/30"; T = S(g, f.outputs[0]); n = g.noise(g.xyz(u.x * 3., u.y * 1.6 - T * 1.9, g.attr("rnd") * 40), 1.6, 4, .6); a = (n + (1 - u.y) * .42 - .06).ss(.46, .66) * (1 - (u.x * 2 - 1).abs() ** 2.5)
    col = g.ramp(u.y, [(0, (1., .62, .22)), (.45, (1., .30, .055)), (1, (.75, .09, .012))]); g.out(g.mixs(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), g.shader("Emission", Color=col, Strength=g.night(7., 55.)), a)); fire = g.m
    tent = flat("eg_goathair", (.045, .035, .028), .95); wood = flat("eg_firewood", (.05, .032, .02), .9); rug = flat("eg_camprug", (.34, .06, .04), .95); stone = flat("eg_campstone", (.20, .16, .12), .9); b = Build(); F = []
    for i, (x, y) in enumerate(((-205, 752), (-148, 792), (-60, 742), (262, 764), (-232, 842), (6, 798))):
        for _ in range(40):
            if min(np.max(np.abs(np.array([x, y]) - np.array(p[:2]))) - p[2] / 2 for p in L.PYR) > 14 and far(x, y) > 14 and float(edge(x, y)) > 16: break
            y += 4.
        z = float(H(x, y)); F.append((x, y, z)); M = rotz(rng.random() * 6.28, (x, y, z))
        for k in range(9): a_ = k * .698; b.cyl((.62 * math.cos(a_), .62 * math.sin(a_), -.05), (.62 * math.cos(a_), .62 * math.sin(a_), .16), .15, .10, 7, 4, M=M)
        for k in range(6): a_ = k * 1.047; b.cyl((.5 * math.cos(a_), .5 * math.sin(a_), .04), (.05 * math.cos(a_ + .4), .05 * math.sin(a_ + .4), .55), .05, .04, 6, 2, M=M)
        for k in range(4): a_ = k * .785 + .2; c_, s_ = math.cos(a_), math.sin(a_); q, t = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(0, 1, 7), indexing="ij"); b.grid(np.stack([q * .62 * c_, q * .62 * s_, .10 + 1.75 * t], -1), 0, np.stack([q * .5 + .5, t], -1), M=M, rnd=rng.random())
        for tx, a_ in ((6.8, 0.), (6.4, 2.2)):
            Mt = M @ rotz(a_) ; X, Y = Mt[:3, 3][:2] + (Mt[:3, :3] @ [tx, 0, 0])[:2]; Mt = Mt @ rotz(math.pi / 2, (tx, 0, float(H(X, Y)) - z)); q, t = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(-1, 1, 11), indexing="ij"); zz = 2.35 * (1 - .75 * np.abs(t) ** 1.25) - .28 * np.sin((q + 1) * np.pi * 1.5) ** 2 - .55 * np.abs(q) ** 4; b.grid(np.stack([q * 3.9, t * 2.3 + .4, np.maximum(zz, .1)], -1), 1, M=Mt); b.box((0, .2, .06), (6.2, 3.4, .06), 3, M=Mt); [b.cyl((q_, 2.1, -.2), (q_, 2.1, 1.0), .035, .03, 6, 2, M=Mt) for q_ in (-3.4, 0, 3.4)]
    b.out("eg_camps", [fire, tent, wood, rug, stone], M_)
    for i, (x, y, z) in enumerate(F): lamp(f"eg_fire{i}", M_, (x, y, z + 1.1), 5200, (1., .46, .15), soft=.5, day=60.)
    # ---- floodlights
    def flood(nm, x, y, tgt, e, ang, col): lamp("eg_flood_" + nm, M_, (x, y, float(H(x, y)) + 1.6), e, col, tgt, ang, 1.2)
    gold = (1., .62, .28); flood("khufu_s", 140, 726, (158, 850, 62), 9e5, 82, gold); flood("khufu_w", 8, 868, (100, 896, 60), 7e5, 84, gold); kx, ky, kb, kh, _, kz = L.KHAFRE; flood("khafre", kx + 10, ky - kb / 2 - 62, (kx, ky - 25, kz + 68), 8e5, 88, (1., .70, .40)); kx, ky, kb, kh, _, kz = L.MENK; flood("menkaure", kx + 30, ky - kb / 2 - 38, (kx + 8, ky - 15, kz + 28), 2.2e5, 88, gold)
    sx, sy, sa = L.SPHINX; d = np.array([math.sin(sa), math.cos(sa)]); n = np.array([d[1], -d[0]]); f_ = np.array([sx, sy]) - d * 22 
    for i, (o, t, e) in enumerate(((f_ + n * 9, 4, 42000), (f_ - n * 9, 4, 42000), (np.array([sx, sy]) + d * 22 - n * 30, 22, 38000))): p = np.array([sx, sy]) + d * t; flood(f"sphinx{i}", *o, (*p, 15.), e, 78, (1., .76, .46))
