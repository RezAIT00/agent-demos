"""Night in Japan: lanterns under the pagoda's eaves, lamp posts round the lake and the onsen, climbers' lights up Fuji, a few real floodlights. All driven by jp_NIGHT."""
from common import *
from stagekit import *
def post(b, x, y, z, h=1.7, r=.17):
    b.cyl((x, y, z - .3), (x, y, z + h), .045, .04, 8, 1); b.cyl((x, y, z + h), (x, y, z + h + .42), r, r, 8, 0); b.cyl((x, y, z + h + .42), (x, y, z + h + .60), r * 1.55, .03, 8, 1); b.cyl((x, y, z + h - .05), (x, y, z + h), r * 1.2, r * 1.2, 8, 1)
def build(C):
    M_ = C["MAIN"]; rng = np.random.default_rng(31); warm = (1., .62, .28); dark = flat("jp_lampdark", (.05, .042, .035), .6); H = lambda x, y: L.height(np.asarray(x, float), np.asarray(y, float))
    # ---- pagoda: rows of lanterns under every roof
    b = Build(); M0 = rotz(math.radians(-8), (*L.PAGODA, L.PAG_Z - .55)); z = 1.44
    for h, e, rs in zip([3.5, 2.15, 2.0, 1.88, 1.78], [7.0, 6.5, 6.05, 5.62, 5.25], [2.05, 1.95, 1.9, 1.85, 3.0]):
        ze = z + h + 1.18
        for k in range(4):
            for q in np.linspace(-.72, .72, 5): x, y = q * e, -(e - 1.0); b.cyl((x, y, ze - .92), (x, y, ze - .50), .15, .15, 10, 0, M=M0 @ rotz(k * math.pi / 2)); b.cyl((x, y, ze - .50), (x, y, ze - .1), .015, .015, 4, 1, M=M0 @ rotz(k * math.pi / 2))
        z += h + 1.18 + rs + .05
    b.out("jp_pagoda_lanterns", [glow("jp_eavelamp", (1., .55, .22), .8, 22.), dark], M_)
    px, py = L.PAGODA
    for i, a in enumerate((205, 335, 95)): q = math.radians(a); x, y = px + 21 * math.cos(q), py + 21 * math.sin(q); lamp(f"jp_flood_pagoda{i}", M_, (x, y, float(H(x, y)) + 1.2), 42000, (1., .60, .30), (px, py, L.PAG_Z + 17), 74, .5)
    for i, s in enumerate((-1, 1)): lamp(f"jp_flood_torii{i}", M_, (201 + 13 * s, 649.5 + 2 * s, L.LAKE_Z + .9), 9000, (1., .50, .22), (201, 649.5, L.LAKE_Z + 7), 80, .3)
    # ---- posts round the lake, the onsen and along the stream
    b = Build(); P = []; cx, cy, rx, ry = L.LAKE
    for t in np.linspace(0, 2 * np.pi, 34, endpoint=False):
        for r in np.arange(.9, 1.4, .01):
            x, y = cx + rx * r * math.cos(t), cy + ry * r * math.sin(t)
            if float(H(x, y)) > L.LAKE_Z + .35: break
        d, zc = L.dcam([x], [y])
        if polydist(np.array([x]), np.array([y]), L.OUTLET)[0][0] < 7 or float(edge(x, y)) < 4 or d[0] < 5: continue
        P.append((x, y))
    P += [(122 + 9.6 * math.cos(t), 668 + 7.4 * math.sin(t)) for t in np.arange(.4, 6.2, .95)]; P = np.array(P); [post(b, x, y, float(H(x, y))) for x, y in P]
    b.out("jp_lampposts", [glow("jp_postlamp", (1., .66, .32), .6, 30.), dark], M_); pools("jp_postpools", M_, P, 4.2, H, (1., .62, .30), .55)
    # ---- paddies: thousands of small lamps along the banks, as at the Shiroyone terraces; colour changes from field to field
    b = Build(); n = 0
    for c in L.CELLS:
        q = c["q"]; tone = rng.random()
        for i in range(4):
            p, e = q[i], q[(i + 1) % 4]; l = np.hypot(*(e - p)); t = np.arange(1.3, l, 2.7) / l; P = p + (e - p) * t[:, None]; P = P[(L.dcam(*P.T)[0] > 45) & (edge(*P.T) > 1.5)]
            for x, y in P[(i % 2)::1]: b.cyl((x, y, c["z"] + .25), (x, y, c["z"] + .62), .11, .08, 5, 0, rnd=tone); n += 1
    g = mat("jp_bundlamp"); r = g.attr("rnd"); o = b.out("jp_bundlamps", [g.out(g.adds(g.bsdf((.5, .48, .42), .5), g.shader("Emission", Color=g.ramp(r, [(0, (1., .50, .14)), (.45, (1., .60, .24)), (.70, (1., .34, .36)), (.86, (.45, .80, .32)), (1., (.45, .80, .32))], "CONSTANT"), Strength=g.night(0., 13.))))], M_); g.m.cycles.emission_sampling = "NONE"; print("[jp] bank lamps", n)
    # ---- climbers and huts up the south slope of Fuji
    b = Build(); n = 150; r = np.linspace(318, 30, n); sw = np.arcsin(np.sin(np.linspace(0, 11 * np.pi, n))) / (np.pi / 2); a = math.radians(188) + sw * np.interp(r, [30, 318], [.05, .13]); x, y = L.FUJI[0] + r * np.sin(a), L.FUJI[1] + r * np.cos(a) / 1.17; h = H(x, y); [(b.cyl((u, v, w - .3), (u, v, w + .95), .05, .05, 5, 2), b.cyl((u, v, w + .95), (u, v, w + 1.2), .13, .10, 6, 0)) for u, v, w in zip(x + rng.normal(0, .5, n), y, h)]
    b.out("jp_fujitrail", [glow("jp_headtorch", (1., .86, .62), 0., 26.), dark, flat("jp_hutwood", (.16, .10, .06), .8), glow("jp_hutwin", (1., .66, .34), .3, 14.)], M_)
