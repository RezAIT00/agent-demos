"""Egypt's big finds: a royal tomb with a shaft to the water table (entry face), a spiral well over an underground lake (exit face), the gallery of the sacred bulls (rim)."""
from common import *
import deepmap as D, bigkit, deepkit as K, facebuild
from stagekit import glow
hz = lambda x, y: float(L.wide(float(x), float(y)))
RK = ("sandstone_cracks", "worn_rock_natural_01", .42, .42)
def mats(side):
    fl = lambda n, c, r=.8, **k: flat("eg_deep_" + n, c, r, **k)
    def rough(n, a, b_, sc, ro=.9, bump=.05): g = mat("eg_deep_" + n); p = g.pos(); q = g.noise(p, sc, 6, .65); c = g.mix(a, b_, (q + g.attr("rnd") * .3 - .15).ss(.36, .64)); return g.out(g.bsdf(c, ro, g.bump(q, bump, .9)))
    def mural(n, k=1.15): g = mat("eg_deep_mural_" + n); u = g.uv(); p = g.pos(); c = g.img(f"countries/eg/assets/tomb_{n}.jpg", u, ext="REPEAT"); w = g.noise(p, .55, 6, .7); c = g.mix(g.hsv(c, .5, .95, k), (.47, .35, .225), w.ss(.55, .64) * .9); return g.out(g.bsdf(c, .92, g.bump(w, .05, .8)))
    g = mat("eg_deep_stars"); u = g.uv(); f = (u * (1.3, 1.3, 1.)); vo = g.voro(f, 1., "F1", .25); st = vo.lt(.17); c = g.mix((.018, .045, .16), (.80, .58, .20), st); w = g.noise(g.pos(), .5, 6, .7); stars = g.out(g.bsdf(g.mix(c, (.42, .32, .21), w.ss(.60, .68) * .85), .8))
    g = mat("eg_deep_lake"); p = g.pos(); n = g.noise(p, .8, 4, .55); deep_ = g.out(g.adds(g.bsdf((.012, .10, .095), .035, g.bump(n, .03, .35), Specular_IOR_Level=.6), g.shader("Emission", Color=(.02, .42, .40, 1), Strength=g.noise(p, .05, 3, .5).ss(.35, .7) * .55)))
    return dict(rock=facebuild.material("eg", side, RK, (-474., 474., 14., -150.) if side == "rim" else (60., 1200., 14., -446.), 0., False), stone=rough("stone", (.46, .37, .26), (.64, .54, .40), 1.6), wood=rough("wood", (.17, .095, .045), (.34, .20, .10), 2.4), gold=fl("gold", (.86, .56, .15), .26, Metallic=1.), granite=rough("granite", (.045, .042, .042), (.12, .10, .095), 6., .35, .01), red=rough("redgranite", (.22, .10, .075), (.36, .19, .145), 6., .45, .01), clay=rough("clay", (.44, .23, .13), (.62, .38, .23), 2.6), linen=rough("linen", (.50, .40, .26), (.70, .60, .44), 9., .95, .02), blue=fl("faience", (.03, .24, .36), .3), white=fl("alabaster", (.78, .72, .60), .35), iron=fl("iron", (.12, .11, .10), .45, Metallic=.8), dark=fl("dark", (.012, .011, .010), 1.), lime=rough("lime", (.25, .175, .11), (.52, .41, .28), 1.4, .5, .07), window=glow("eg_deep_window", (1., .56, .24), 2.4, 5.), lamp=glow("eg_deep_lamp", (1., .66, .32), 18., 34.), back=mural("back"), left=mural("left"), stars=stars, lake=deep_)
def coffin(d, x, y, z, s=1., mm="gold"): d.tube([(x, y, z + q * s) for q in (0, .08, .35, .9, 1.35, 1.62, 1.74, 1.92, 2.10, 2.16)], [q * s for q in (.17, .24, .24, .31, .40, .36, .20, .24, .18, .03)], mm, 12); [d.box((x, y - .33 * s, z + q * s), (.52 * s, .12, .05), "blue") for q in (.7, .95, 1.2, 1.42)]; d.box((x, y - .22 * s, z + 1.92 * s), (.26 * s, .08, .24 * s), "blue")
def pot(d, x, y, z, s, mm="clay"): b_ = d.b; d.b = d.cut; d.tube([(x, y, z + q * s) for q in (0, .06, .3, .62, .82, .92, 1.)], [q * s for q in (.10, .17, .31, .30, .16, .13, .17)], mm, 9); d.b = b_
def ladder(d, x, y, z0, z1, w=.6):
    [d.box((x + k * w / 2, y, (z0 + z1) / 2), (.08, .08, z1 - z0), "wood") for k in (-1, 1)]; [d.box((x, y, z), (w, .06, .06), "wood") for z in np.arange(z0 + .3, z1, .42)]
def lamps(d, P, e, drop=.5):
    for x, y, z in P: d.tube([(x, y, z + drop), (x, y, z)], .02, "iron", 4); d.box((x, y, z - .14), (.30, .30, .30), "lamp"); d.lamp((x, y, z - .5), e)
def torch(d, x, y, z): d.tube([(x, y, z), (x, y - .35, z + .5)], .05, "wood", 5); d.box((x, y - .38, z + .66), (.20, .20, .34), "lamp")
def steps(d, a, b, y0, y1, mm="stone"):
    n = int(abs(b[1] - a[1]) / .42)
    for i in range(n): t = (i + .5) / n; d.box((a[0] + (b[0] - a[0]) * t, (y0 + y1) / 2, a[1] + (b[1] - a[1]) * t - .30), (abs(b[0] - a[0]) / n * 1.04, y1 - y0, .84), mm)
def tomb(C, f, ST):
    d = bigkit.Big(f, mats("in")); r = np.random.default_rng(71); SD = D.tomb_parts; DEP = dict(way=5.5, hall=13., way2=5.5, burial=17., side=7., upper=7., shaft=4.6, cell1=6., cell2=6., deep=9., door1=3.5, door2=2.5, door3=2.5)
    def dep(x, z, q):
        p = SD(x, z); o = np.zeros(np.shape(x))
        for k, v in p.items(): o = np.maximum(o, np.where(v < .1, DEP[k], 0) * ss(.25, -.35, v))
        return np.maximum(o, 1.5)
    d.cavity((-172, 138, -159, 7), dep, .5, amp=.22, flare=.25, seed=3)
    # the way down: steps, painted band, lamps, two gates
    fl = lambda x: -68 - 73.2 / 145 * (x + 25); steps(d, (-168, fl(-168)), (-26, -68), 1., 5.8); d.wall((-150, 5.7, fl(-150) + .5), (122, 0, fl(-28) - fl(-150)), (0, 0, 3.4), "back", (13, 1), (60, 5), True); fl2 = lambda x: -68 - 16 / 30 * (x - 25); steps(d, (26, -68), (55, -84), 1., 5.8); d.wall((27, 5.7, fl2(27) + .5), (27, 0, fl2(54) - fl2(27)), (0, 0, 3.6), "left", (3, 1), (14, 5), True)
    lamps(d, [(x, 3.2, fl(x) + 3.7) for x in np.arange(-158, -28, 14.5)], 750); lamps(d, [(40, 3.2, fl2(40) + 4.1)], 900)
    for x in (-118, -72): [d.box((x + k * .1, y, fl(x) + 2.2), (1., .7, 4.6), "red", bev=.05) for k, y in ((0, 1.3), (0, 5.2))]; d.box((x, 3.2, fl(x) + 4.2), (1.2, 4.6, .6), "red", bev=.05)
    [d.man(x, y, fl(x) + .15) for x in (-140, -128, -104, -96, -84, -61, -47, -39) for y in (r.uniform(1.8, 4.4),)]
    # pillared hall: painted walls, eight pillars, statues between them
    z0 = -68.; d.wall((-24.6, 12.7, z0 + .7), (49.2, 0, 0), (0, 0, 8.), "back", (5, 1), (20, 6), True); d.wall((-24.5, .9, z0 + .7), (0, 11.8, 0), (0, 0, 8.), "left", (2, 1), (8, 6), False); d.wall((24.5, .9, z0 + 5.4), (0, 11.8, 0), (0, 0, 3.3), "left", (2, .45), (8, 4), True); d.wall((-24.5, .8, -58.85), (49, 0, 0), (0, 12, 0), "stars", (49, 12), (12, 4), False); d.box((0, 7, z0 - .1), (50, 12, .4), "stone")
    for x in np.arange(-19.5, 20, 7.8):
        for y in (4., 8.8): d.box((x, y, z0 + 4.6), (1.5, 1.5, 9.2), "stone", bev=.05); d.wall((x - .72, y - .79, z0 + .9), (1.44, 0, 0), (0, 0, 7.), "left", (.24, 1), (2, 2), False); d.box((x, y, z0 + 8.6), (1.8, 1.8, .55), "blue", bev=.04); d.box((x, y, z0 + .3), (1.8, 1.8, .5), "stone", bev=.04)
    def statue(k, x, y, z, s, mm): v = ST[k + "_v"] * s; d.cut.add(v + np.array([x, y, z]), tris=ST[k + "_t"][:, ::-1], mat=d.m[mm], smooth=True)
    [statue("seated", x, 10.9, z0 + .1, .50, "granite") for x in (-15.6, 0, 15.6)]; [statue("standing", x, 2.6, z0 + .1, .46, "stone") for x in (-23., 22.4)]; lamps(d, [(x, 6.4, -59.6) for x in (-15.6, 0, 15.6)], 2600); [d.man(r.uniform(-22, 22), r.uniform(1.6, 7.4), z0 + .12) for _ in range(13)]; [pot(d, x, 11.6, z0 + .1, r.uniform(.7, 1.3)) for x in (-21, -20, -19.2, -8.6, -7.4, 7.6, 8.4, 20.2, 21.1)]
    # storeroom above the hall
    z1 = -55.5; d.wall((-9.6, 6.7, z1 + .4), (25.2, 0, 0), (0, 0, 5.2), "left", (3, 1), (8, 4), True); lamps(d, [(3, 3.2, -50.4)], 1100); [d.box((x, 5.4, z1 + .3 + q * 1.5), (5.4, 1.8, .14), "wood") for x in (-6.4, .4, 7.2, 13.) for q in range(3)]; [pot(d, x, 5.2 + r.uniform(-.3, .3), z1 + .38 + q * 1.5, r.uniform(.6, .95), str(r.choice(["clay", "clay", "white", "blue"]))) for q in range(3) for x in np.arange(-8.6, 15, .85) if r.random() < .8]; [coffin(d, x, 2.8, z1, 1., mm) for x, mm in ((-7.5, "gold"), (-5.9, "wood"), (12.6, "gold"))]; [d.man(x, 2., z1 + .05) for x in (-2., 6., 9.4)]
    # burial hall: vault of stars, golden shrine, sarcophagus, treasure
    ts = np.linspace(-.06, np.pi + .06, 46)                                                                              # ring of wedge stones that carries the vault, worn, some slipped, two gone
    for i, (t0, t1) in enumerate(zip(ts[:-1], ts[1:])):
        if i in (9, 31): continue
        tm = (t0 + t1) / 2; px, pz, tx, tz = 82.5 - 27.7 * math.cos(tm), -75. + 13.75 * math.sin(tm), 27.7 * math.sin(tm), 13.75 * math.cos(tm); l_ = math.hypot(tx, tz) * (t1 - t0); a_ = math.atan2(tz, tx) + r.normal(0, .012); c_, s_ = math.cos(a_), math.sin(a_); d.b.box((0, .72 + r.normal(0, .05), 0), (l_ * .975, 1.25, 1.95 + r.normal(0, .08)), d.m["stone"], 0, bev=.07, M=np.array([[c_, 0, -s_, px], [0, 1, 0, 0], [s_, 0, c_, pz + r.normal(0, .04)], [0, 0, 0, 1.]]), rnd=r.random())
    for x_ in (55.1, 109.9): [d.b.box((x_, .72, z_), (1.5, 1.25, 1.42), d.m["stone"], 0, bev=.07, rnd=r.random()) for z_ in np.arange(-83.2, -75.5, 1.46)]
    z2 = -84.; t = np.linspace(.04, np.pi - .04, 40); X, Y = 82.5 - 27.1 * np.cos(t), np.linspace(.9, 16.4, 9); d.b.grid(np.stack(np.broadcast_arrays(X[:, None], Y[None], (-75.2 + 13.0 * np.sin(t))[:, None]), -1), d.m["stars"], np.stack(np.broadcast_arrays((t * 24)[:, None], Y[None]), -1), smooth=True, flip=False)
    zb = np.linspace(0, 1, 7); d.b.grid(np.stack(np.broadcast_arrays(X[:, None], np.float64(16.45), (z2 + .7 + ((-75.4 + 12.8 * np.sin(t)) - z2 - .7)[:, None] * zb[None])), -1), d.m["back"], np.stack([np.repeat(((X - 55) / 9.5)[:, None], 7, 1), (z2 + .7 + ((-75.4 + 12.8 * np.sin(t)) - z2 - .7)[:, None] * zb[None] + 84) / 8.5], -1), smooth=False, flip=True)
    [d.wall((x, .9, z2 + .7), (0, 15.4, 0), (0, 0, 8.2), "left", (3, 1), (8, 5), k) for x, k in ((55.5, False),)]; d.box((68.4, 8.6, z2 - .1), (23.4, 15.6, .5), "stone"); d.box((97.6, 8.6, z2 - .1), (25, 15.6, .5), "stone")
    for k, (w, dp, h) in enumerate(((11., 6.4, 6.6), (12., 7.2, .8), (11.8, 7., .5))): d.box((67.5, 10., z2 + (3.9 if k == 0 else .5 if k == 1 else 7.3)), (w, dp, h), "gold", bev=.12)
    [d.box((67.5 + x, 6.74, z2 + 3.8), (.35, .16, 5.6), "blue") for x in np.arange(-5, 5.1, 1.25)]; [d.box((67.5, 6.76, z2 + q), (10.6, .14, .22), "blue") for q in (1.3, 3.9, 6.3)]; d.box((67.5, 9.8, z2 + 7.9), (9.4, 5.2, .8), "gold", bev=.3)
    d.box((95, 7.2, z2 + 1.5), (6.6, 3.1, 2.7), "red", bev=.1); d.box((95.8, 7.9, z2 + 3.2), (6.7, 3.1, .75), "red", .16, bev=.22); [statue("standing", x, 14.2, z2 + .1, .95, "granite") for x in (77.5, 88., 104.6)]; statue("seated", 58.8, 12.8, z2 + .1, .82, "gold"); [coffin(d, 90 + 1.35 * q, 13.6, z2 + .1, 1.25, "gold" if q % 2 else "wood") for q in range(9) if q not in (0,)]
    [pot(d, r.uniform(74, 108), r.uniform(2., 6.), z2 + .1, r.uniform(.6, 1.5), str(r.choice(["clay", "white", "gold", "blue"]))) for _ in range(34)]; [d.box((r.uniform(98, 108), r.uniform(1.8, 5), z2 + .5 + .9 * (q % 2)), (1.5, .9, .85), "gold" if q % 3 else "wood", r.normal(0, .3), bev=.05) for q in range(12)]
    for x, y in ((59.5, 4.), (63., 3.)): [d.cyl((x + k, y - 1.1, z2 + 1.), (x + k, y - .98, z2 + 1.), .92, .92, "gold", 18) for k in (0,)]; d.box((x + 1., y, z2 + 1.4), (1.7, 1.6, 1.), "gold", bev=.1); d.tube([(x + 1.8, y, z2 + 1.1), (x + 4., y, z2 + .8)], .06, "wood", 5)      # two chariots
    lamps(d, [(63, 5., -69), (74, 4.4, -65.4), (91, 4.4, -65.4), (102, 5., -69)], 5200, 1.6); [d.man(r.uniform(58, 78), r.uniform(1.6, 5.4), z2 + .16) for _ in range(9)]; [d.man(r.uniform(87, 107), r.uniform(1.6, 5.2), z2 + .16) for _ in range(9)]
    # side room full of jars
    d.wall((113.6, 6.8, z2 + .4), (23., 0, 0), (0, 0, 6.), "back", (2.4, .9), (8, 4), True); [pot(d, x + r.uniform(-.2, .2), y, z2, r.uniform(1.1, 1.7)) for x in np.arange(115, 136.5, 1.15) for y in (4.2, 5.5)]; lamps(d, [(125, 2.8, -78.1)], 1300); [d.man(x, 2.2, z2 + .05) for x in (117, 122, 131)]
    # shaft to the water table, cells beside it, the lowest room under water
    ladder(d, 81.2, 4.2, -156, -83.6); d.tube([(83, 2.2, -80), (83, 2.2, -128)], .04, "wood", 5); d.box((83, 2.2, -128.6), (1.3, 1.1, 1.1), "wood", bev=.05); [d.cyl((x, 2.2, -83.6), (82.9, 2.2, -79.6), .10, .10, "wood", 6) for x in (79.4, 86.)]; [d.box((82.5, 4.9, z), (4.4, .3, .16), "stone") for z in np.arange(-150, -85, 3.4)]; lamps(d, [(84.2, 3.6, z) for z in (-95, -108, -124, -141)], 420, .3)
    [pot(d, x, 5., -116, r.uniform(.8, 1.3)) for x in np.arange(89.5, 100.4, 1.)]; coffin(d, 95, 3.4, -116, 1.05); lamps(d, [(94, 3., -111.2)], 700); d.man(91.4, 2.4, -115.9); d.man(97.8, 2.8, -115.9); [coffin(d, x, 4.6, -137, 1.1, m_) for x, m_ in ((64, "wood"), (65.6, "gold"), (67.2, "wood"), (68.8, "wood"), (70.4, "gold"))]; lamps(d, [(70, 2.8, -131.8)], 700); d.man(74.4, 2.6, -136.9)
    d.water(-154.4, "lake", (.7, 9.)); d.box((88, 5.6, -154.2), (6.4, 3.2, 2.6), "granite", bev=.12); d.box((88.4, 5.9, -152.6), (6.5, 3.3, .7), "granite", .1, bev=.2); [d.box((x, y, -153.3), (1.1, 1.1, 7.4), "stone", bev=.06) for x in (83.4, 92.8) for y in (3.2, 8.2)]; lamps(d, [(72, 4., -150.4), (99, 4., -150.4)], 1300)
    return d.finish(C, "eg_deep_tomb", "eg", {"stand": 3, "talk": 2}, 61)
def well(C, f):
    d = bigkit.Big(f, mats("out")); r = np.random.default_rng(72)
    def dep(x, z, q): p = D.well_parts(x, z); a = lambda k, v: np.where(p[k] < .1, v, 0) * ss(.25, -.35, p[k]); lake = 24. * np.sqrt(np.clip(-p["lake"] / 9., 0, 1)); return np.maximum.reduce([a("shaft", 6.4), a("low", 6.4), a("ramp", 4.6), a("wheel", 11.), lake, 0 * x + 1.5])
    d.cavity((-52, 60, -113, 5), dep, .5, amp=.20, flare=.35, seed=9)
    # shaft: dressed courses, windows of the stair behind, bucket chain
    for z in np.arange(-86, 3, 3.7): d.box((0, 6.6, z), (5.6, .35, .22), "stone"); [d.box((x, 6.72, z + 1.7), (.95, .25, 1.5), "window" if (int(z * 3) + k) % 3 == 0 else "dark") for k, x in enumerate((-1.3, 1.3))]
    for x in (-.55, .55): d.tube([(x, 3.2, -40.5), (x, 3.2, 3.5)], .05, "wood", 5); d.tube([(x, 3.2, -112), (x, 3.2, -47)], .05, "wood", 5)
    [pot(d, x, 3.2, z, .62) for z in np.arange(-110, 3, 1.7) if not -47.5 < z < -40.5 for x in (-.55, .55)]
    # the ramp that winds round it: floor, lamps, water carriers and visitors
    for i, q in enumerate(D.TURNS):
        for s, z, ok in ((-1, q, not -53 < q < -33), (1, q + 3.7, not -56 < q + 3.7 < -33)):
            if not ok: continue
            d.box((s * 5.85, 3., z - .05), (4., 5., .3), "stone"); [d.box((s * 5.85, 1.2 + .8 * k, z + .08 + .12 * k), (3.7, .8, .16), "stone") for k in range(5)]; torch(d, s * 5.85, 5.2, z + 1.9)
            if i % 2 == (s > 0): d.lamp((s * 5.85, 3.2, z + 2.6), 120)
            if r.random() < .75: d.man(s * 5.85 + r.uniform(-.9, .9), r.uniform(1.4, 3.6), z + .35)
    [lamps(d, [(1.9, 5., z)], 240, .3) for z in (-12, -30, -62, -76)]
    # hall of the ox wheel: driving wheel lying flat, chain wheel upright, posts, jars
    z = -47.; d.box((0, 6.5, z - .1), (28, 11, .4), "stone"); d.cyl((0, 7.4, z), (0, 7.4, z + 4.6), .28, .28, "wood", 10); [d.tube([(3.1 * math.cos(a), 7.4 + 3.1 * math.sin(a), z + 2.4) for a in np.linspace(0, 6.283, 29)], .16, "wood", 6)]; [d.tube([(0, 7.4, z + 2.4), (3.1 * math.cos(a), 7.4 + 3.1 * math.sin(a), z + 2.4)], .08, "wood", 5) for a in np.arange(0, 6.2, .785)]; [d.cyl((3.1 * math.cos(a), 7.4 + 3.1 * math.sin(a), z + 2.05), (3.1 * math.cos(a), 7.4 + 3.1 * math.sin(a), z + 2.85), .07, .07, "wood", 5) for a in np.arange(0, 6.2, .3)]
    [d.tube([(1.75 * math.cos(a), 3.2 + k, z + 3.1 + 1.75 * math.sin(a)) for a in np.linspace(0, 6.283, 25)], .11, "wood", 6) for k in (-.4, .4)]; [d.cyl((1.75 * math.cos(a), 2.8, z + 3.1 + 1.75 * math.sin(a)), (1.75 * math.cos(a), 3.6, z + 3.1 + 1.75 * math.sin(a)), .07, .07, "wood", 5) for a in np.arange(0, 6.2, .35)]; d.cyl((0, 2.4, z + 3.1), (0, 6.6, z + 3.1), .14, .14, "wood", 8); d.tube([(0, 7.4, z + 1.5), (-6.2, 6., z + 1.3)], .10, "wood", 6)
    [d.box((x, 11., z + 3.4), (1.3, .9, 7.), "stone", bev=.06) for x in (-10, -5, 5, 10)]; [pot(d, x, 10.2, z + .1, r.uniform(.8, 1.3)) for x in np.arange(-12.5, 13, 1.1)]; lamps(d, [(-8, 5., -38.4), (8, 5., -38.4)], 2300, 1.); [d.man(r.uniform(-12, 12), r.uniform(1.6, 4.8), z + .12) for x in range(10)]; [d.box((x, 1.5, z + .55), (.12, .12, 1.1), "wood") for x in (-2.4, -1.2, 1.2, 2.4)]
    # the lake: dripstone, islands, a boat with lamps, landing stage under the shaft
    d.water(-109.6, "lake", (.7, 26.)); d.drips(130, r, (-42, 52), (1.6, 19), "lime", (1., 9.), .35, -109.4); d.rocks(34, r, (-42, 52), (2, 16), "stone", (.3, 1.2), -110.); d.box((0, 4., -109.1), (7., 5., .25), "wood"); [d.cyl((x, y, -111), (x, y, -108.3), .12, .12, "wood", 6) for x in (-3.2, 3.2) for y in (1.8, 6.2)]; [d.man(x, 3. + abs(x) * .5, -108.95) for x in (-2.2, 1.6, 2.8)]
    for x, y in ((-17, 6.), (24, 8.)): t = np.linspace(-1, 1, 15); hw = .85 * np.clip(1 - np.abs(t) ** 2.6, 0, 1) ** .7 + .04; s = np.linspace(-1.4, 1.4, 7); d.b.grid(np.stack([np.stack([np.full(7, x + 3.2 * q), y + w * np.sin(s), -109.75 + .75 - .75 * np.cos(s) + .5 * abs(q) ** 3], 1) for q, w in zip(t, hw)]), d.m["wood"], smooth=False); d.box((x + 2.4, y, -108.6), (.24, .24, .30), "lamp"); d.lamp((x + 2.4, y - .3, -108.2), 900); d.man(x - .7, y, -109.4, 90); d.man(x + .9, y, -109.4, 270)
    [d.lamp(p, e, c, 1.2) for p, e, c in (((-26, 9, -101), 5200, (1., .74, .46)), ((4, 12, -99), 6500, (1., .78, .52)), ((34, 9, -101), 5200, (1., .72, .42)), ((-10, 14, -108.6), 1800, (.35, .95, .90)), ((26, 14, -108.6), 1800, (.35, .95, .90)))]
    return d.finish(C, "eg_deep_well", "eg", {"stand": 3, "talk": 2}, 62)
def bulls(C, f):
    d = bigkit.Big(f, mats("rim")); r = np.random.default_rng(73); N = D.NICHE
    def dep(x, z, q): p = D.bulls_parts(x, z); a = lambda k, v: np.where(p[k] < .1, v, 0) * ss(.25, -.35, p[k]); u = np.min(np.abs(np.asarray(x)[..., None] - N), -1); nk = np.where(z < -57.6, u - 3.3, np.hypot(u, (z + 57.6) * 1.15) - 3.3); return np.maximum.reduce([a("hall", 7.) + 6.2 * ss(.25, -.35, nk) * (p["hall"] < 0), a("way", 5.), a("store", 6.5), a("door", 3.), 0 * x + 1.5])
    d.cavity((-188, 94, -64, 16), dep, .5, amp=.16, flare=.2, seed=15); z = -62.; d.box((0, 4., z - .1), (124, 7.4, .4), "stone"); fl = lambda x: 14.2 - 76.2 / 126 * (x + 186); steps(d, (-184, fl(-184)), (-61, z), .9, 5.2); lamps(d, [(x, 3., fl(x) + 3.6) for x in np.arange(-174, -64, 15)], 700); [d.man(x + r.normal(0, 1), r.uniform(1.6, 4.), fl(x) + .15) for x in (-168, -150, -141, -122, -108, -90, -83, -70)]
    for i, x in enumerate(N):
        mm = "granite" if i % 3 else "red"; d.box((x, 10.2, z + .1), (6.4, 5.8, .5), "stone"); d.box((x, 10.4, z + 1.75), (2.5, 4.3, 2.8), mm, bev=.07); o = r.uniform(-.5, .7) if i % 2 else 0; d.box((x + o * .4, 10.4 + o, z + 3.65), (2.65, 4.4, .95), mm, o * .08, bev=.16); [d.box((x, 8.2, z + q), (2.0, .06, .10), "gold") for q in (.9, 1.5, 2.1)]; [d.box((x + k, 8.2, z + 1.5), (.08, .06, 1.6), "gold") for k in (-.8, -.4, 0, .4, .8)]
        [d.box((x + k * 4.1, 6.9, z + 3.2), (1.1, .5, 6.2), "stone", bev=.05) for k in (-1, 1)]; d.wall((x + 3.75 if i < len(N) - 1 else x + 3.75, 6.6, z + 1.2), (3.3, 0, 0), (0, 0, 3.4), "left", (.5, .9), (3, 3), True); torch(d, x + 4.1, 6.4, z + 2.6)
        d.lamp((x, 7.6, z + 5.6), 900); pot(d, x - 2.6, 8.2, z + .3, r.uniform(.8, 1.2)); pot(d, x + 2.6, 8.4, z + .3, r.uniform(.7, 1.1), str(r.choice(["clay", "white", "blue"])))
    lamps(d, [(x, 3.6, -53.4) for x in np.arange(-48, 49, 19.2)], 1700, .8); [d.man(r.uniform(-58, 58), r.uniform(1.5, 5.4), z + .12) for _ in range(30)]; [d.box((x, 1.1, z + .5), (.10, .10, 1.), "wood") for x in np.arange(-60, 61, 3.)]; d.tube([(x, 1.1, z + .92 - .10 * abs(math.sin(x * np.pi / 3))) for x in np.arange(-60, 60.1, .75)], .03, "linen", 4)
    [pot(d, x, y, z, r.uniform(.8, 1.3)) for x in np.arange(68, 91, 1.05) for y in (4.6, 5.8)]; [d.box((x, 2.4, z + .5), (1.6, 1., .9), "wood", r.normal(0, .3), bev=.05) for x in (70, 74.5, 79, 88)]; lamps(d, [(79, 3., -56.2)], 1500); [d.man(x, 1.8, z + .05) for x in (72, 77, 84)]
    return d.finish(C, "eg_deep_bulls", "eg", {"stand": 3, "talk": 2}, 63)
def mats2(side="out"):
    fl = lambda n, c, r=.8, **k: flat("eg_deep_" + n, c, r, **k); m = mats(side)
    g = mat("eg_deep_tile"); u = g.uv(); p = g.pos(); j = ((u.x / 1.2).frac() - .5).abs().gt(.485).max(((u.y / .6).frac() - .5).abs().gt(.47)); w = g.white(g.xyz(g.math("FLOOR", u.x / 1.2), g.math("FLOOR", u.y / .6), 1.)); c = g.mix((.60, .555, .45), (.76, .72, .62), w * .6 + g.noise(p, .4, 4, .6) * .4); c = g.mix(c, (.16, .14, .11), j * .8); m["tile"] = g.out(g.bsdf(c, .30, g.bump(1 - j, .01, .6)))
    g = mat("eg_deep_conc"); p = g.pos(); n = g.noise(p, .9, 6, .62); c = g.mix((.34, .325, .30), (.50, .48, .44), n.ss(.35, .65)); c = g.mix(c, (.17, .15, .125), g.noise(p * (1., 1., .15), 1.1, 5, .6).ss(.56, .74) * .6); m["conc"] = g.out(g.bsdf(c, .85, g.bump(n, .03, .6)))
    g = mat("eg_deep_onyx"); p = g.pos(); n = g.noise(p, .35, 5, .6); b = ((p.z * .9 + n * 5.) .sin() * .5 + .5); c = g.mix((.50, .33, .17), (.86, .77, .60), (b * .6 + n * .55).ss(.25, .75)); m["onyx"] = g.out(g.adds(g.bsdf(c, .34, g.bump(g.noise(p, 3., 5, .6), .03, .6)), g.shader("Emission", Color=c, Strength=.05)))
    m.update(carw=fl("car_white", (.72, .73, .72), .28), carb=fl("car_blue", (.03, .16, .33), .3), carg=fl("car_door", (.42, .44, .45), .3, Metallic=.5), yellow=fl("signal_yellow", (.78, .50, .04), .5), redsign=glow("eg_deep_redsign", (1., .07, .04), 2., 6.), strip=glow("eg_deep_strip", (1., .95, .86), 16., 24.), carwin=glow("eg_deep_carwin", (1., .93, .80), 4.5, 7.)); return m
def car(d, r, x, y, z, head=0):
    """metro car, 19.2 m, z = top of the rails"""
    d.box((x, y, z + 2.1), (19.1, 2.7, 2.8), "carw", bev=.2); d.box((x, y, z + 1.0), (19.14, 2.76, .5), "carb"); d.box((x, y, z + 3.28), (19.12, 2.60, .16), "carb"); [d.box((x + k, y, z + 3.62), (3.4, 1.9, .34), "carg", bev=.1) for k in (-5.4, 5.4)]
    for k in (-7.2, -2.4, 2.4, 7.2): d.box((x + k, y, z + 1.95), (1.36, 2.80, 2.1), "carg"); [d.box((x + k + q, y, z + 2.4), (.46, 2.84, .95), "carwin") for q in (-.31, .31)]
    for k, w in ((-4.8, 2.5), (0, 2.5), (4.8, 2.5), (-8.9, .8), (8.9, .8)): d.box((x + k, y, z + 2.4), (w + .2, 2.79, 1.15), "dark"); d.box((x + k, y, z + 2.4), (w, 2.83, .95), "carwin"); [d.box((x + k + r.uniform(-.42, .42) * w, y, z + 2.18), (.40, 2.87, .50), "dark", bev=.1) for _ in range(int(w))]
    for k in (-6.6, 6.6): d.box((x + k, y, z + .55), (3.1, 2.1, .42), "dark"); [d.cyl((x + k + q, y - 1.15, z + .43), (x + k + q, y + 1.15, z + .43), .43, .43, "iron", 14) for q in (-1.05, 1.05)]
    if head: d.box((x + head * 9.62, y, z + 2.45), (.12, 2.1, 1.1), "dark"); [d.box((x + head * 9.66, y + q, z + 1.25), (.10, .34, .24), "strip") for q in (-.95, .95)]
    else: d.box((x + 9.75, y, z + 2.), (.7, 2., 2.4), "dark")
def rails(d, x0, x1, y, z): [d.box(((x0 + x1) / 2, y + q, z - .09), (x1 - x0, .09, .18), "iron") for q in (-.74, .74)]; [d.box((x, y, z - .26), (.32, 2.4, .18), "conc") for x in np.arange(x0 + .4, x1, 1.2)]
def metro(C, f):
    d = bigkit.Big(f, mats2()); r = np.random.default_rng(74); DEP = dict(hall=27., tunl=8.6, tunr=9., ticket=9., lift=8., up=6.2)
    def dep(x, z, q):
        p = D.metro_parts(x, z); o = np.zeros(np.shape(x))
        for k, v in p.items(): o = np.maximum(o, np.where(v < .1, DEP[k], 0) * ss(.25, -.35, v))
        return np.maximum(o, 1.5)
    gx = np.arange(-180., 180., 4.); gz = np.array([hz(*(d.M @ np.array([v, 1.5, 0, 1.]))[:2]) for v in gx]) - D.MZ; top = lambda x: np.interp(x, gx, gz) - .1
    d.cavity((-168, 160, -64, 25), dep, .8, amp=.12, flare=.15, seed=31, top=top); z0, zp = -61.7, -60.6
    # hall as high as a ten-storey house: night sky with gold stars on the vault, tall lotus columns as in Karnak, painted walls, island platform between two tracks, a bank of escalators at the back
    t = np.linspace(.0, np.pi, 90); X = -75.6 * np.cos(t); Zc = D.vaultz(X) - .35; Y = np.linspace(.9, 26.2, 9); zb = np.linspace(0, 1, 16)
    d.b.grid(np.stack(np.broadcast_arrays(X[:, None], Y[None], Zc[:, None]), -1), d.m["stars"], np.stack(np.broadcast_arrays(X[:, None] * .55, Y[None] * .55), -1), smooth=True, flip=False); d.b.grid(np.stack(np.broadcast_arrays(X[:, None], np.float64(26.25), -62 + (Zc + 62)[:, None] * zb[None]), -1), d.m["tile"], np.stack(np.broadcast_arrays(X[:, None], -62 + (Zc + 62)[:, None] * zb[None]), -1), smooth=False, flip=True)
    for i, x in enumerate(np.arange(-64.8, 65, 10.8)):                                                                   # back wall: painted panels three storeys high between stone pilasters, a gold band above
        h = min(15.5, float(D.vaultz(abs(x) + 5.)) + 58.6 - 2.); d.wall((x - 4.6, 26.1, -58.4), (9.2, 0, 0), (0, 0, h), "back" if i % 2 else "left", (1., h / 7.5), (3, 4), True); d.box((x - 5.4, 25.6, -62 + (h + 5.) / 2), (1.3, 1.3, h + 5.), "stone", bev=.12); d.box((x, 25.9, -58.4 + h + .6), (9.4, .5, .7), "gold")
    ts = np.linspace(0, np.pi, 74)                                                                                       # cut edge of the shell: concrete segments
    for a, b_ in zip(ts[:-1], ts[1:]): xa, xb = -76.4 * math.cos(a), -76.4 * math.cos(b_); d.tube([(xa, .75, float(-41.8 + (D.CROWN + .5) * math.sin(a))), (xb, .75, float(-41.8 + (D.CROWN + .5) * math.sin(b_)))], .85, "conc", 5)
    d.box((0, .8, -62.55), (328, 1.3, 1.1), "conc"); [d.box((x, .8, -51.6), (1.5, 1.3, 21.2), "conc", bev=.1) for x in (-76.3, 76.3)]
    d.box((0, 7.7, -61.35), (150, 6.1, 1.5), "granite", bev=.04); d.box((0, 7.7, zp + .01), (149.6, 5.3, .05), "tile"); [d.box((0, y, zp + .05), (149.6, .34, .03), "yellow") for y in (5.0, 10.4)]; d.box((0, 20.2, -61.35), (150, 11.6, 1.5), "granite", bev=.04); d.box((0, 20.2, zp + .01), (149.6, 11., .05), "tile"); d.box((0, 14.8, zp + .05), (149.6, .34, .03), "yellow")
    for x in np.arange(-64.8, 65, 10.8):                                                                                # red granite shafts, a painted lotus on each, a beam from column to column
        c = float(D.vaultz(x)) - .4
        for y, k in ((7.7, 1.), (22.6, 1.05)):
            q = min(c, -29.); R_ = 1.05 * k; d.cyl((x, y, zp), (x, y, zp + 1.1), 1.75 * k, 1.6 * k, "granite", 20); d.b.tube([(x, y, zp + 1.), (x, y, zp + 2.), (x, y, zp + 6.), (x, y, q - 4.6)], [R_ * .92, R_ * 1.12, R_ * 1.08, R_ * .90], 18, d.m["red"]); [d.cyl((x, y, q - w), (x, y, q - w + .34), R_ * 1.12, R_ * 1.12, m_, 18) for w, m_ in ((6., "gold"), (5.5, "blue"), (5., "gold"))]
            d.b.tube([(x, y, q - 4.7), (x, y, q - 4.2), (x, y, q - 2.8), (x, y, q - 1.5), (x, y, q - 1.1)], [R_ * .9, R_ * 1.25, R_ * 1.55, R_ * 2.35, R_ * 2.45], 18, d.m["stone"]); d.b.tube([(x, y, q - 3.4), (x, y, q - 2.6), (x, y, q - 1.7)], [R_ * 1.46, R_ * 1.66, R_ * 2.24], 18, d.m["blue"]); d.box((x, y, q - .5), (2.6, 2.6, 1.3), "stone", bev=.08); d.box((x, y, (q + c) / 2 + .6), (2., 2., c - q + 1.6), "stone") if c - q > .4 else None
    for x in np.arange(-59.4, 60, 10.8):
        c = float(D.vaultz(x)); zl = min(c - 6., -40.5) if abs(x) < 66 else c - 4.                                      # brass lanterns as large as a car on long rods
        for y in (7.7, 19.): d.tube([(x, y, c), (x, y, zl + 1.6)], .05, "gold", 5); d.b.tube([(x, y, zl + 1.7), (x, y, zl + 1.2), (x, y, zl + .4), (x, y, zl - .5), (x, y, zl - 1.0)], [.10, .75, 1.15, .80, .12], 12, d.m["lamp"]); [d.b.tube([(x + 1.2 * math.cos(a), y + 1.2 * math.sin(a), zl + .4) for a in np.linspace(0, 6.283, 13)], .07, 4, d.m["gold"])]
        d.box((x, 7.7, zp + .46), (2.6, .6, .12), "wood"); [d.box((x + k, 7.7, zp + .2), (.12, .5, .4), "iron") for k in (-1, 1)]; d.box((x + 3.4, 7.7, -56.6), (4.6, .16, .95), "carb"); d.box((x + 3.7, 7.7, -56.6), (3., .19, .28), "white"); d.box((x + 1.8, 7.7, -56.6), (.6, .20, .6), "redsign"); [d.tube([(x + 3.4 + k, 7.7, -56.2), (x + 3.4 + k, 7.7, -53.4)], .03, "iron", 4) for k in (-2, 2)]
    for x in (-56.7, -13.5, 29.7): d.box((x, 16.2, zp + 1.3), (3.2, 1.6, 2.5), "carb", bev=.06); d.box((x, 15.36, zp + 1.6), (2.6, .06, 1.2), "carwin"); d.box((x, 16.2, zp + 2.75), (3.8, 2.2, .16), "yellow")           # kiosks
    for y in (18.2, 20.6, 23.): steps(d, (-66, -45.), (-38.6, -61.), y - .8, y + .8, "iron"); [d.b.grid(np.array([[[-66, y + k, -45. + q], [-38.6, y + k, -61. + q]] for q in (.05, .95)]), d.m["carg"], smooth=False) for k in (-.95, .95)]; [d.man(-66 + 27.4 * (i + r.uniform(.1, .9)) / 9, y, -45. - 16. * (i + .5) / 9 + .2) for i in range(9)]
    d.box((-70.5, 20.6, -45.4), (9.4, 8.6, .6), "conc"); d.box((-74.6, 20.6, -42.6), (.4, 7., 5.), "window"); [d.man(r.uniform(-73, -67.5), r.uniform(17.5, 24), -45.) for _ in range(9)]
    d.box((-34, 4., -28.6), (7.2, .3, .5), "iron"); [d.tube([(-34 + k, y, zp), (-34 + k, y, -19.)], .13, "carg", 6) for k in (-2.1, 2.1) for y in (16.4, 19.4)]                     # glass lift from the ticket hall
    for zq in (-55.5, -39.): d.box((-34, 17.9, zq), (3.8, 2.7, 3.2), "carwin", bev=.1); d.box((-34, 17.9, zq + 1.75), (4., 2.9, .3), "carg"); d.box((-34, 17.9, zq - 1.75), (4., 2.9, .3), "carg")
    [d.lamp((x, y, z), e, (1., .74, .42), 2.2) for x, y, z, e in ((-58, 9., -47.5, 17000), (-36, 5.5, -43.5, 22000), (-12, 9., -42., 25000), (12, 5.5, -42., 25000), (36, 9., -43.5, 22000), (58, 5.5, -47.5, 17000))]; [d.lamp((x, 22., -56.), 9000, (1., .66, .34), 1.8) for x in (-43, -10, 24, 56)]
    rails(d, -165, 156, 3., z0); rails(d, -75, 75, 12.6, z0); [car(d, r, x, 12.6, z0, h) for x, h in ((-1.4, -1), (18.3, 0), (38., 0), (57.7, 1))]
    [d.man(r.uniform(-71, 71), r.uniform(5.3, 6.9) if i % 2 else r.uniform(8.5, 10.1), zp + .06) for i in range(96)]; [d.man(r.uniform(-36, 71), r.uniform(15.2, 24.5), zp + .06) for i in range(64)]
    # the train that comes in, tunnel shell, cables; at the other end the machine that is digging the line on
    [car(d, r, x, 3., z0, h) for x, h in ((-151.5, 0), (-131.8, 0), (-112.1, 0), (-92.4, 1))]; d.lamp((-81.6, 2.6, -60.2), 900, (1., .95, .86), .3)
    for a, b_, w in ((-165.6, -76.8, 48.), (76.8, 157.6, 44.)):
        c = (a + b_) / 2; xs = np.arange(a, b_, 1.6); zc_ = lambda x: -58.2 + 2.6 * math.sqrt(max(0., 1 - ((x - (-118. if a < 0 else 114.)) / w) ** 2)); d.wall((a, 8.25, -62), (b_ - a, 0, 0), (0, 0, 5.4), "conc", (1, 1), (2, 2), True); [(d.box((x + .8, .72, zc_(x + .8) + .25), (1.55, 1.2, .55), "conc", bev=.05), d.box((x, 8.18, -59.4), (.07, .1, 5.), "dark")) for x in xs]; [d.tube([(a, 7.9, z), (b_, 7.9, z)], .07, "iron", 5) for z in (-58.6, -58.9, -59.2)]; [(d.box((x, 7.9, -57.7), (.9, .14, .16), "strip"), i % 3 == 0 and d.lamp((x, 5.8, -57.6), 420, (1., .9, .74), .4)) for i, x in enumerate(np.arange(a + 6, b_ - 4, 12.))]
    d.cyl((139, 4.3, -58.95), (152, 4.3, -58.95), 2.95, 2.95, "carw", 34); [d.cyl((x, 4.3, -58.95), (x + .3, 4.3, -58.95), 3.02, 3.02, "carg", 34) for x in (139, 143, 147.4, 151.6)]; d.cyl((152, 4.3, -58.95), (154, 4.3, -58.95), 3.04, 2.7, "yellow", 34); [d.b.box((154.1, 4.3 + 1.4 * math.cos(a), -58.95 + 1.4 * math.sin(a)), (.5, .5, .5), d.m["iron"], a, bev=.08) for a in np.arange(0, 6.2, .52)]
    for x in np.arange(100, 137, 6.): [d.box((x, y, -58.9), (.22, .22, 5.2), "yellow") for y in (2., 6.4)]; d.box((x, 4.2, -56.5), (.2, 4.6, .22), "yellow")
    [d.box((118, y, z), (38, .16, .18), "yellow") for y in (2., 6.4) for z in (-60.2, -58.4, -56.5)]; d.box((118, 5.3, -58.5), (38, 1.8, .10), "iron"); [d.box((x, 5.4, -57.8), (3.4, 1.4, 1.3), m_, bev=.08) for x, m_ in ((104, "carg"), (110, "carb"), (117, "carg"), (124, "yellow"), (131, "carg"))]; d.tube([(98, 3.4, -57.), (139, 3.4, -58.)], .32, "iron", 8); [d.man(x, r.uniform(1.3, 2.6), -61.9) for x in (84, 91, 97, 103.5, 109, 121, 134)]
    # ticket hall and the escalators up to the street
    z1 = -20.; d.box((-34, 4.6, z1 - .1), (56, 8.6, .4), "tile"); d.wall((-61.6, 8.75, z1), (55.2, 0, 0), (0, 0, 6.3), "tile", (55, 6.3), (3, 3), True); d.wall((-58, 8.7, z1 + 2.2), (30, 0, 0), (0, 0, 3.), "back", (3.4, .7), (4, 3), True); [d.box((-30, y, z1 + .6), (1.8, .28, 1.), "carg", bev=.05) for y in np.arange(1.5, 8.4, 1.05)]; [d.box((-30, y, z1 + 1.14), (.3, .3, .07), "strip") for y in np.arange(1.5, 8.4, 1.05)]; d.box((-48, 7., z1 + 1.5), (7., 2.2, 2.8), "carb", bev=.06); d.box((-48, 5.86, z1 + 1.9), (6., .08, 1.1), "carwin")
    [(d.box((x, 4.4, z1 + 5.7), (6., .3, .12), "strip"), d.lamp((x, 3.8, z1 + 5.2), 2600, (1., .84, .60), 1.)) for x in (-52, -34, -16)]; [d.man(r.uniform(-59, -12), r.uniform(1.4, 5.6), z1 + .14) for _ in range(22)]
    for (xa, za, xb, zb_), n_ in ((D.UP, 30),):
        fl = lambda x: za + (zb_ - za) / (xb - xa) * (x - xa); [steps(d, (xa, za), (xb, zb_), y, y + 1.3, "iron") for y in (1.1, 2.75, 4.4)]; [d.tube([(xa, y, za + 1.), (xb, y, zb_ + 1.)], .07, "dark", 6) for y in (.95, 2.57, 4.22, 5.85)]; [d.b.grid(np.array([[[xa, y, za + q], [xb, y, zb_ + q]] for q in (.05, .92)]), d.m["carg"], smooth=False) for y in (2.57, 4.22, 5.85)]
        [d.man(xa + (xb - xa) * (i + r.uniform(.1, .9)) / n_, (1.75, 3.4, 5.05)[int(r.integers(3))], fl(xa + (xb - xa) * (i + .5) / n_) + .15) for i in range(n_) if fl(xa + (xb - xa) * (i + .5) / n_) < top(xa + (xb - xa) * (i + .5) / n_) - 3.5]; [d.lamp((x, 3.4, fl(x) + 3.7), 650, (1., .9, .76), .5) for x in np.arange(min(xa, xb) + 12, max(xa, xb) - 3, 15.) if fl(x) + 4.2 < top(x)]
    # at the street: stairs with a roof and the red M
    g = float(top(-133.)); [d.box((x, y, g + 1.5), (.2, .2, 3.), "iron") for x in (-138, -128) for y in (1.4, 6.4)]; d.box((-133, 3.9, g + 3.1), (11.4, 6., .25), "carb", bev=.05); [d.box((-133, y, g + .6), (10., .12, 1.1), "carg") for y in (1.4, 6.4)]; d.cyl((-126, 2., g - .5), (-126, 2., g + 5.), .09, .09, "iron", 8); d.box((-126, 2., g + 5.6), (1.5, .3, 1.5), "redsign", bev=.1)
    return d.finish(C, "eg_deep_metro", "eg", {"stand": 4, "talk": 2}, 64)
def cave(C, f):
    d = bigkit.Big(f, mats2()); r = np.random.default_rng(75); gx = np.arange(-70., 72., 4.); gz = np.array([hz(*(d.M @ np.array([v, 1.5, 0, 1.]))[:2]) for v in gx]); top = lambda x: np.interp(x, gx, gz) - .1
    def dep(x, z, q): p = D.cave_parts(x, z); return np.maximum.reduce([27. * np.sqrt(np.clip(-p["cave"] / 9., 0, 1)), np.where(p["shaft"] < .1, 5.6, 0) * ss(.25, -.35, p["shaft"]), 0 * x + 1.5])
    d.cavity((-58, 58, -87, 12), dep, .55, amp=.5, flare=.5, seed=33, top=top); d.water(-83.7, "lake", (.7, 28.))
    d.drips(300, r, (-48, 48), (1.4, 21), "onyx", (1.2, 12.), .8, -83.5)
    for x, y, q in ((-19, 9., 1.7), (-6, 14.5, 2.3), (9, 6.5, 1.3), (17, 15., 2.6), (30, 9.5, 1.6), (-28, 15., 1.9)):                    # columns as thick as a car
        a, b = d.ceil(x, y), d.floor(x, y)
        if a is None or a - b < 5: continue
        t = np.linspace(0, 1, 34); d.tube(np.c_[x + .3 * np.sin(t * 5 + x), 0 * t + y, a + 1.2 - (a - b + 2.2) * t], q * (.42 + .75 * np.abs(2 * t - 1) ** 2.6) * (1 + .10 * np.sin(t * 40 + x) + .06 * np.sin(t * 83)), "onyx", 18)
    for k in range(11):                                                                                                 # curtains
        x, y = r.uniform(-42, 38), r.uniform(6, 19); a = d.ceil(x, y)
        if a is None: continue
        w, h = r.uniform(4, 9), r.uniform(3, 7.5); u, v = np.meshgrid(np.linspace(0, 1, 26), np.linspace(0, 1, 7), indexing="ij"); d.b.grid(np.stack([x + (u - .5) * w, y + .45 * np.sin(u * 17 + k) * (.3 + v), a + 1. - (h + 1.) * v * (.35 + .65 * np.sin(np.clip(u * 1.05, 0, 1) * np.pi) ** .6) - .25 * np.sin(u * 17 + k) * v], -1), d.m["onyx"], smooth=True)
    d.rocks(46, r, (-48, 48), (2, 20), "onyx", (.4, 2.4))
    # boardwalk from the shaft along the water, visitors, a boat
    zw = -82.3; d.box((3, 3.4, zw), (76, 2.4, .18), "wood"); [d.cyl((x, y, -86.), (x, y, zw + 1.1), .08, .08, "iron", 6) for x in np.arange(-34, 41, 3.) for y in (2.3, 4.5)]; [d.tube([(-35, y, zw + z), (41, y, zw + z)], .035, "iron", 5) for y in (2.3, 4.5) for z in (.6, 1.08)]; [d.man(r.uniform(-33, 40), r.uniform(2.7, 4.1), zw + .1) for _ in range(26)]; [d.box((x, 4.5, zw + .5), (.22, .22, .22), "lamp") for x in np.arange(-32.5, 40, 6.)]
    [d.lamp(p, e, c, 1.3) for p, e, c in (((-24, 7, -72), 5600, (1., .80, .55)), ((-2, 9, -69), 7600, (1., .84, .62)), ((22, 8, -71), 6400, (1., .80, .55)), ((38, 7, -76), 2600, (1., .76, .48)), ((-12, 18, -82.4), 2600, (1., .62, .30)), ((12, 19, -82.4), 2600, (1., .62, .30)), ((28, 17, -82.6), 1800, (.40, .95, .90)))]
    # quarry shaft: lift cage on guides, ladder, lamps; on top the winding frame and sawn blocks
    zs = float(top(-34.)); [d.box((x, y, (zs - 80) / 2), (.18, .18, zs + 80), "iron") for x in (-36., -32.) for y in (1.6, 4.4)]; [d.box((-34, y, z), (4., .12, .12), "iron") for z in np.arange(-79, zs - 1, 4.) for y in (1.6, 4.4)]; ladder(d, -32.7, 4.9, -82, zs); d.box((-34.4, 3., -38.6), (2.6, 2.2, .15), "yellow"); d.box((-34.4, 3., -36.), (2.6, 2.2, .15), "yellow"); [d.box((-34.4 + k, 3. + q, -37.3), (.1, .1, 2.6), "yellow") for k in (-1.2, 1.2) for q in (-1., 1.)]; [d.man(x, 3., -38.5) for x in (-35., -33.9)]; d.tube([(-34.4, 3., -36.), (-34.4, 3., zs + 7.)], .04, "iron", 5); [(d.box((-36.4, 3., z), (.2, .3, .3), "lamp"), d.lamp((-35.8, 2.8, z), 300)) for z in np.arange(-70, zs - 6, 16.)]
    [d.tube([(-34.4 + k * 2.6, y, zs - .4), (-34.4 + k * .4, y, zs + 7.4)], .16, "iron", 6) for k in (-1, 1) for y in (1.5, 4.7)]; d.cyl((-34.4, 1.3, zs + 7.4), (-34.4, 4.9, zs + 7.4), .12, .12, "iron", 8); d.tube([(-34.4 + 1.1 * math.cos(a), 3., zs + 7.4 + 1.1 * math.sin(a)) for a in np.linspace(0, 6.283, 21)], .10, "iron", 6); d.tube([(-33.3, 3., zs + 7.6), (-26, 3.4, zs + .9)], .04, "iron", 5); d.box((-25, 3.6, zs + 1.4), (3.6, 3., 2.8), "carb", bev=.08)
    for i in range(12): x, y = -44.5 + 2.6 * (i % 4) - (i // 8) * .7, 3.2 + 2.6 * (i // 4); x -= 3.; d.box((x, y, hz(*(d.M @ np.array([x, y, 0, 1.]))[:2]) + .7), (2.1, 1.5, 1.5), "onyx", r.normal(0, .08), bev=.05)
    return d.finish(C, "eg_deep_cave", "eg", {"stand": 3, "talk": 2}, 65)
def build(C):
    ST = np.load(L.H + "/assets/statues.npz"); F = {f["kind"]: f for f in D.DEEP}; tomb(C, F["tomb"], ST); well(C, F["well"]); bulls(C, F["bulls"]); metro(C, F["metro"]); cave(C, F["cave"])
