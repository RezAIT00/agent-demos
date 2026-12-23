"""Materials and building parts shared by Japan's fill parts (castle, villages, mountain, land)."""
from common import *
from mkit import *
from stagekit import glow, pools, lamp
import town, pagoda, people as pp
from town import *
from fill_town import mats2, NR_, NB, NG, NP, NY, TB, TD, GB, SCR, ASP, WLN, YEL, GRS, TRK, SBR
ISH, THA, GRV, EAR, VIN, WTR, VRM, GLD, BRZ, PNK, LEA, SAND, WWH, CAB, MOS, PAN, RUS, BLU = range(38, 56)
I = np.eye(4)
def fillmats():
    m = mats2(); fl = lambda n, c, r=.6, **k: flat("jp_" + n, c, r, **k)
    g = mat("jp_ishigaki"); u = g.uv(); v = u * (.95, 1.25, 1.) + g.noise(u, .6, 2, .5, color=True) * .35; e = g.voro(v, 1., "DISTANCE_TO_EDGE"); c = g.voro(v, 1., out="Color"); k = g.sep(c)[0]; p = g.pos(); n = g.noise(p, 1.6, 6, .62); col = g.ramp(k, [(0, (.12, .115, .10)), (.35, (.21, .195, .17)), (.65, (.30, .285, .25)), (1., (.17, .175, .165))]); col = g.mix(col, (.028, .026, .022), e.ss(.07, .015)); col = g.mix(col, (.075, .09, .035), n.ss(.55, .70) * .6); m.append(g.out(g.bsdf(col, .92, g.bump(e.ss(0., .16) + n * .3, .12, .9))))
    g = mat("jp_thatch"); p = g.pos(); u = g.uv(); n = g.noise(u * (14., .8, 1.), 1., 5, .6); q = g.noise(p, .7, 5, .6); c = g.mix((.13, .105, .070), (.30, .25, .17), n); c = g.mix(c, (.075, .095, .035), q.ss(.52, .68) * .7); m.append(g.out(g.bsdf(c, .95, g.bump(n, .05, .8))))
    g = mat("jp_rakedgravel"); p = g.pos(); c = g.mix((.50, .48, .44), (.64, .62, .57), g.noise(p, 38., 3, .7)); m.append(g.out(g.bsdf(c, .95, g.bump(g.noise(p, 60., 3, .7), .006, .7))))
    g = mat("jp_earthrow"); p = g.pos(); t = g.tex("brown_mud_02", p, 2.6); c = g.mix(g.mix(t["col"], (.62, .50, .38), 1., "MULTIPLY"), (.055, .038, .024), g.noise(p, 1.9, 5, .6).ss(.4, .7) * .5); m.append(g.out(g.bsdf(c, .95, g.nmap(t["nor"], 1.4))))
    g = mat("jp_vinyl"); p = g.pos(); n = g.noise(p, 1.3, 4, .6); c = g.mix((.62, .66, .66), (.74, .76, .74), n); m.append(g.out(g.adds(g.mixs(g.bsdf(c, .22), g.mixs(g.shader("BsdfTranslucent", Color=(.7, .75, .7, 1)), g.shader("BsdfTransparent", Color=(.86, .9, .88, 1)), .35), .55), g.shader("Emission", Color=(1., .55, .75, 1), Strength=g.night(0., 1.6)))))
    import terrain; m.append(terrain.m_paddy_water())
    g = mat("jp_vermilion2"); p = g.pos(); c = g.mix((.46, .060, .022), (.58, .115, .040), g.attr("rnd")); c = g.mix(c, (.30, .10, .06), g.noise(p, 2., 5, .6).ss(.6, .75) * .5); m.append(g.out(g.bsdf(c, .5)))
    m += [fl("gold", (.82, .52, .14), .28, Metallic=1.), fl("bronze", (.12, .17, .13), .5, Metallic=.6)]
    def leafy(n, a, b_, sc=2.4, tr=0.):
        g = mat("jp_" + n); p = g.pos(); q = g.noise(p, sc, 6, .7); w = g.noise(p, .25, 3, .5); r = g.attr("rnd"); c = g.mix(a, b_, (q * .7 + r * .3).ss(.3, .7)); c = g.hsv(c, g.map(w, .3, .7, .485, .515), 1., g.map(w, .3, .7, .8, 1.25)); return g.out(g.bsdf(c, .8, g.bump(q, .10, .9)))
    m += [leafy("shibazakura", (.62, .16, .36), (.80, .42, .60), 3.), leafy("teahedge", (.020, .050, .009), (.125, .215, .032), 6.5), fl("sandlot", (.40, .31, .22), .95), fl("shipwhite", (.72, .73, .72), .35), leafy("cabbage", (.10, .19, .07), (.30, .42, .17), 5.), leafy("moss", (.05, .085, .015), (.13, .19, .035), 4.)]
    g = mat("jp_solarpanel"); u = g.uv(); ln = ((u.x / .33).frac()).lt(.05) + ((u.y / .33).frac()).lt(.05); c = g.mix((.010, .018, .050), (.20, .21, .23), ln.min(1.)); m.append(g.out(g.bsdf(c, .12)))
    m += [fl("rust", (.20, .085, .040), .85), fl("tarpblue", (.03, .16, .46), .6)]
    return m
def hz(x, y): return float(L.wide(x, y))
def irimoya(b, w, d, ze, over, M, rise, mat=TIL, k=.52, lift=.4, gable=PLA, ribs=.45, gold=False):
    """hip-and-gable roof, ridge along x"""
    D = d / 2 + over; W = w / 2 + over; r1 = rise * .42; hip(b, w, d, ze, r1, over, mat, M, k, lift); tx, ty = W - D * (1 - k), D * k; roof(b, 2 * tx - .5, 2 * ty, ze + r1 - .12, rise * .58, .32, mat, M, None, ribs, .10, .16, gable); z = ze + rise
    boxes(b, [(0, 0, z + .28)], (2 * tx + .2, .34, .42), mat, M)
    for s in (-1, 1): boxes(b, [(s * tx, 0, z + .5)], (.30, .5, .9), GLD if gold else mat, M); gold and b.tube(np.array([(s * tx, 0, z + .8), (s * (tx + .1), 0, z + 1.2), (s * (tx - .25), 0, z + 1.75), (s * (tx - .1), 0, z + 2.15)]), [.28, .24, .16, .05], 7, GLD, M=M)
    return z + .5
def battered(b, w, d, z0, z1, off, M, mat=ISH, n=7, pw=1.7):
    """stone base: footprint w x d at the top z1, spreading by off at the foot z0"""
    t = np.linspace(0, 1, n); o = off * (1 - t) ** pw; h = z1 - z0
    for k in range(4):
        A, B_ = (w / 2, d / 2) if k % 2 == 0 else (d / 2, w / 2); s = np.linspace(-1, 1, 9); P = np.stack([np.stack([s * (A + q), np.full(9, -(B_ + q)), np.full(9, z0 + h * u)], 1) for q, u in zip(o, t)]); b.grid(P, mat, np.stack(np.broadcast_arrays(s[None] * A + k * 7.3, (t * h)[:, None]), -1), M=M @ rotz(k * math.pi / 2), smooth=False, flip=True)
    boxes(b, [(0, 0, z1 - .06)], (w, d, .12), mat, M)
def wallrun(b, P, h=1.9, th=.45, base=.6, col=PLA, z=None):
    """white wall with a tiled cap along points (n,2), steps with the ground"""
    P = np.asarray(P, float)
    for p, q in zip(P[:-1], P[1:]):
        n = max(1, int(np.hypot(*(q - p)) / 4.)); t = (np.arange(n) + .5) / n; c = p + (q - p) * t[:, None]; l = np.hypot(*(q - p)) / n; a = math.atan2(*(q - p)[::-1]); zz = np.array([min(hz(*(u - (q - p) / n / 2)), hz(*(u + (q - p) / n / 2))) for u in c]) if z is None else np.full(n, z)
        for dz, sz, m in ((base / 2 - .5, (l + .02, th + .16, base + 1.), ISH if col == PLA else STO), (base + (h - base) / 2, (l + .02, th, h - base), col), (h + .06, (l + .04, th + .75, .10), TIL), (h + .20, (l + .04, th + .25, .22), TIL)): boxes(b, np.c_[c, zz + dz], sz, m, rz=a)
def rockat(b, rng, c, r, mat=ISH, flat_=.7):
    """one lumpy stone"""
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 11), np.linspace(.0, np.pi, 7), indexing="ij"); s = rng.integers(0, 999); k = 1 + .32 * fbm(np.cos(u) * np.sin(v) * 1.4 + s, np.sin(u) * np.sin(v) * 1.4 + np.cos(v), 3, 5); X = np.stack([k * np.cos(u) * np.sin(v), k * np.sin(u) * np.sin(v), k * np.cos(v) * flat_], -1) * r; X[-1] = X[0]; b.grid(X + np.array(c), mat, X[..., :2], flip=False, smooth=True)
def lhouse(b, rng, M, w=8., d=7.5, two=None, wall=None, thatch=False, shop=False, lit=None):
    """light house for the middle distance, about 700 triangles, still with gutters, units, aerial and washing"""
    two = rng.random() < .65 if two is None else two; wall = int(rng.choice([PLA, WOD, SID, PLA])) if wall is None else wall; h = 5.4 if two else 3.1; boxes(b, [(0, 0, .1)], (w + .15, d + .15, .9), CON, M); boxes(b, [(0, 0, .5 + h / 2 - .2)], (w, d, h - .4), wall, M, rng.random()); a = rng.random() < .3 and not thatch
    for f in range(2 if two else 1):
        z = 1.65 + 2.75 * f
        for k, (ww, dd) in enumerate(((w, d), (d, w), (w, d), (d, w))): Mk = M @ rotz(k * math.pi / 2); n = max(1, int(ww / 2.9)); X = (np.arange(n) - (n - 1) / 2) * ww / n; Pq = grid3(X, -dd / 2 - .02, z); m = rng.random(len(Pq)) < (.95 if k == 0 else .55); boxes(b, Pq[m], (1.55, .08, 1.15), ALU if wall != WOD else LWD, Mk); boxes(b, Pq[m] - [0, .05, 0], (1.38, .03, .98), WIN, Mk, rng.random(m.sum()) if lit is None else lit)
    if shop: boxes(b, [(0, -d / 2 - .07, 1.35)], (w * .8, .10, 2.2), SHP, M, rng.random()); boxes(b, [(0, -d / 2 - .55, 2.62)], (w * .85, 1.1, .08), int(rng.choice([NOR, RED, 19])), M); signq(b, (0, -d / 2 - .20, 3.0), 3.2, .8, int(rng.integers(0, 32)), M)
    elif two: hip(b, w, d + .3, h * .5 + .1, .5, .75, TIL if not thatch else THA, M, 1 - 1.1 / (d / 2 + .75), .05, 3)
    boxes(b, [(-w * .28, -d / 2 - .06, 1.3)], (1., .1, 2.05), WOD, M); boxes(b, [(-w * .28, -d / 2 - .5, .25)], (1.4, .9, .3), STO, M)
    if thatch: roof(b, w + .4, d, h - .3, d * .62, .8, THA, M, WOD, None, .04, .55, wall)
    else: roof(b, d if a else w, w if a else d, h - .15, (w if a else d) * .27, .7, TIL if rng.random() < .75 else int(rng.choice([NOR, RUS, DRK])), M @ rotz(math.pi / 2) if a else M, None, .62, .06, .14, wall)
    boxes(b, [(w * .3, -d / 2 - .3, .55), (-w / 2 - .3, d * .2, .55)], [(.8, .3, .6), (.32, .8, .6)], WHI, M); x = -w * .2; zt = h + d * .27; b.cyl((x, .2, zt - .4), (x, .2, zt + 1.7), .03, .03, 4, ALU, M=M); boxes(b, [(x, .2, zt + 1.5), (x, .2, zt + 1.2)], [(1.1, .03, .03), (.8, .03, .03)], ALU, M)
    if rng.random() < .6: n = 6; X = w * .1 + np.arange(n) * .48; boxes(b, np.c_[X, np.full(n, -d / 2 - 1.1), np.full(n, 1.6)], np.c_[np.full(n, .38), np.full(n, .03), rng.uniform(.5, 1., n)], rng.choice([LAU, NOR, RED, LAU, YEL], n), M); b.cyl((w * .1 - .4, -d / 2 - 1.1, 2.1), (w * .1 + 2.9, -d / 2 - 1.1, 2.1), .02, .02, 4, ALU, M=M); [b.cyl((w * .1 + q, -d / 2 - 1.1, 0), (w * .1 + q, -d / 2 - 1.1, 2.1), .025, .025, 4, ALU, M=M) for q in (-.4, 2.9)]
    return h + d * .27
def lod_pair(C): return dict(near=C["NEAR"], far=C["FAR"] if "FAR" in C else C["MAIN"])
