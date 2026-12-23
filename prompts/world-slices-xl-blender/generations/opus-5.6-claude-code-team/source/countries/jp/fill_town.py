"""Town centre: high-rises with neon along two shopping streets, elevated local line with station and trains, traffic, power line."""
from common import *
from mkit import *
from stagekit import glow, pools, lamp
import town, rail, people as pp
from town import *
HO = "countries/jp/handoff.json"
NR_, NB, NG, NP, NY, TB, TD, GB, SCR, ASP, WLN, YEL, GRS, TRK, SBR = range(23, 38)
def mats2():
    m = town_mats(); neon = lambda n, c: glow("jp_neon_" + n, c, .9, 22.)
    def tilew(n, a, b_): g = mat("jp_tilewall_" + n); u = g.uv(); w = g.white(g.xyz(g.math("FLOOR", u.x / .30), g.math("FLOOR", u.y / .10), g.math("FLOOR", g.attr("rnd") * 37))); c = g.mix(a, b_, w); c = g.mix(c, (.10, .09, .08), g.noise(g.pos() * (1., 1., .15), .8, 5, .6).ss(.52, .75) * .45); c = g.hsv(c, .5, 1., g.map(g.attr("rnd"), 0, 1, .75, 1.2)); return g.out(g.bsdf(c, .35))
    g = mat("jp_screen"); u = g.uv(); r = g.attr("rnd"); f = g.n("ShaderNodeValue"); drive(f.outputs[0], "default_value", "frame/90"); T_ = S(g, f.outputs[0]); k = g.white(g.xyz(r * 91., g.math("FLOOR", T_ + r * 7.), 0)); k2 = g.white(g.xyz(r * 37., g.math("FLOOR", T_ + r * 7.), 5.)); c = g.mix(g.hsv((.80, .10, .08), k, 1., .9), g.hsv((.85, .45, .10), k2, .8, 1.), (u.y * .22 + .5 + u.x * .04).ss(.2, .8)); q = g.xyz(u.x + (k - .5) * 4., u.y * 1.2, 0); d = (g.sep(q)[0] ** 2 + g.sep(q)[1] ** 2) ** .5; c = g.mix(c, (.92, .90, .85), (d - 1.35).abs().lt(.16)); c = g.mix(c, g.hsv((.1, .3, .8), k2, 1., 1.), d.lt(.95)); c = g.mix(c, (.94, .93, .9), ((u.y + 1.45).abs().lt(.22)) * ((u.x * 2.3).frac().lt(.72))); sc = g.out(g.adds(g.bsdf((.02, .02, .02), .3), g.shader("Emission", Color=c, Strength=g.night(.9, 7.))))
    g = mat("jp_asphalt2"); p = g.pos(); t = g.tex("asphalt_02", p, 3.2); u = g.uv(); ln = (u.x.abs() - .9).abs().lt(.022); dash = u.x.abs().lt(.018) * (u.y / 6.).frac().lt(.55); c = g.mix(g.hsv(t["col"], .5, .6, .8), (.15, .145, .135), g.noise(p, .5, 6, .6).ss(.45, .7) * .5); c = g.mix(c, (.66, .65, .60), (ln + dash).min(1.) * .85); asp = g.out(g.bsdf(c, .8, g.nmap(t["nor"], .8)))
    return m + [neon("red", (1., .05, .03)), neon("blue", (.06, .22, 1.)), neon("teal", (.05, 1., .65)), neon("pink", (1., .08, .45)), neon("yellow", (1., .62, .08)), tilew("beige", (.52, .45, .36), (.60, .53, .43)), tilew("dark", (.22, .13, .09), (.30, .19, .13)), flat("jp_glassblue", (.03, .05, .065), .05), sc, asp, flat("jp_whiteline", (.70, .70, .67), .7), flat("jp_schoolbusyellow", (.62, .40, .03), .4), flat("jp_ballastgreen", (.16, .15, .13), .95), flat("jp_ballast", (.20, .185, .17), .95), flat("jp_serviceblue", (.05, .16, .34), .4)]
def rooftop(b, rng, w, d, h, billboard=True):
    boxes(b, [(0, -d / 2 + .1, h + .5), (0, d / 2 - .1, h + .5), (-w / 2 + .1, 0, h + .5), (w / 2 - .1, 0, h + .5)], [(w, .2, 1.), (w, .2, 1.), (.2, d, 1.), (.2, d, 1.)], CON); n = int(rng.integers(4, 9)); boxes(b, np.c_[rng.uniform(-w * .35, w * .35, n), rng.uniform(-d * .1, d * .38, n), np.full(n, h + .55)], (1.0, .8, 1.1), WHI); boxes(b, [(w * .22, d * .22, h + 1.4)], (3.2, 3.0, 2.8), CON); b.cyl((-w * .25, d * .25, h + 1.2), (-w * .25, d * .25, h + 3.2), 1.05, 1.05, 14, ALU); [b.cyl((-w * .25 + i, d * .25 + j, h), (-w * .25 + i, d * .25 + j, h + 1.2), .06, .06, 5, ALU) for i in (-.7, .7) for j in (-.7, .7)]
    if billboard and rng.random() < .75:
        bw = w * .82; bh = min(4.6, bw * .42); y = -d / 2 + 1.0; boxes(b, grid3(np.linspace(-bw / 2, bw / 2, 5), y + .5, h + .5 + bh / 2 + .6), (.10, .10, bh + 1.4), ALU); k = int(rng.integers(0, 32)); rng.random() < .35 and boxes(b, [(0, y, h + 1.4 + bh / 2)], (bw, .2, bh), SCR) or signq(b, (0, y - .12, h + 1.4 + bh / 2), bw, bh, k, I); boxes(b, [(0, y - .16, h + 1.35), (0, y - .16, h + 1.45 + bh), (-bw / 2, y - .16, h + 1.4 + bh / 2), (bw / 2, y - .16, h + 1.4 + bh / 2)], [(bw, .10, .10), (bw, .10, .10), (.10, .10, bh), (.10, .10, bh)], int(rng.integers(NR_, NY + 1)))
    x, y = w * .3, d * .3; b.cyl((x, y, h + 2.8), (x, y, h + 6.5), .05, .03, 6, RED)
I = np.eye(4)
WALLS = [TB, PLA, TD, WHI, TB, PLA, SID, TB, WHI, TD, GB, TB]
def tower(rng, w, d, fl, style):
    b = Build(); fh = 3.15; g0 = 3.6; h = g0 + (fl - 1) * fh; W = WALLS[tower.k % 12]; tower.k += 1; b.box((0, 0, h / 2), (w, d, h), W, uvs=1.); yf = -d / 2
    # street level: glass shop front, awning, shutters, posters
    boxes(b, [(0, yf - .03, 1.55)], (w - .7, .08, 2.8), SHP, rnd=rng.random()); boxes(b, grid3(np.linspace(-w / 2 + .35, w / 2 - .35, max(3, int(w / 1.6))), yf - .10, 1.55), (.08, .10, 2.8), ALU); boxes(b, [(0, yf - .5, 3.12)], (w, 1.1, .16), int(rng.choice([RED, NOR, ALU, 19, YEL]))); k = int(rng.integers(0, 32)); signq(b, (0, yf - .16, 3.55), min(w - .6, 7.), .85, k, I); boxes(b, [(0, yf - .55, 3.02)], (w - .4, .06, .05), int(rng.integers(NR_, NY + 1)))
    for i in range(int(rng.integers(2, 5))): x = rng.uniform(-w * .42, w * .42); boxes(b, [(x, yf - 1.0, .55)], (.55, .4, 1.1), int(rng.choice([SGN, RED, WHI, YEL])))
    if style == "man":
        n = max(2, int(w / 3.4)); X = (np.arange(n) - (n - 1) / 2) * w / n; Z = g0 + fh * np.arange(fl - 1); P = grid3(X, yf - .02, Z + 1.2); boxes(b, P, (w / n - .7, .06, 2.1), WIN, None, rng.random(len(P))); boxes(b, grid3(0, yf - .65, Z + .02), (w, 1.35, .16), CON); boxes(b, grid3(0, yf - 1.28, Z + .58), (w, .07, 1.0), int(rng.choice([CON, GLA, ALU]))); boxes(b, grid3(X + w / n / 2, yf - .65, Z + 1.5), (.10, 1.3, fh - .1), W); q = grid3(X, yf - .95, Z + 1.75); q = q[rng.random(len(q)) < .5]; m = np.repeat(q, 4, 0) + np.c_[np.tile(np.arange(4) * .5 - .75, len(q)), np.zeros((len(q) * 4, 2))]; boxes(b, m, np.c_[np.full(len(m), .38), np.full(len(m), .02), rng.uniform(.5, 1., len(m))], rng.choice([LAU, NOR, RED, LAU, YEL], len(m))); q = grid3(X + .9, yf - .35, Z + .42); boxes(b, q[rng.random(len(q)) < .8], (.8, .32, .6), WHI)
    elif style == "off":
        n = max(3, int(w / 1.7)); P = grid3((np.arange(n) - (n - 1) / 2) * w / n * .97, yf - .03, g0 + fh * np.arange(fl - 1) + 1.5); boxes(b, P, (w / n - .12, .08, 1.9), WIN, None, rng.random(len(P)) * .55 + rng.random(fl - 1)[np.tile(np.arange(fl - 1), n)] * .45); boxes(b, grid3(0, yf - .08, g0 + fh * np.arange(fl)), (w + .1, .18, .35), ALU)
    else:
        n = max(2, int(w / 2.3)); P = grid3((np.arange(n) - (n - 1) / 2) * w / n * .94, yf - .03, g0 + fh * np.arange(fl - 1) + 1.55); lit = rng.random(fl - 1); boxes(b, P, (w / n - .18, .08, 1.75), WIN, None, np.clip(lit[np.tile(np.arange(fl - 1), n)] * .6 + .4 * rng.random(len(P)) + .1, 0, 1)); boxes(b, grid3(0, yf - .06, g0 + fh * np.arange(fl) - .1), (w, .14, .30), W); s = rng.choice([-1, 1]); nx = int(rng.integers(NR_, NY + 1))
        for f in range(fl - 1):                                                                                     # one sign box per floor sticking out at the corner, name bands on the wall
            z = g0 + fh * f + 1.6; Ms = rotz(math.pi / 2, (s * (w / 2 - .25), yf - .75, z)); k = int(rng.integers(0, 32)); boxes(b, [(s * (w / 2 - .25), yf - .72, z)], (.26, 1.36, 2.3 if f % 2 else 1.9), WHI); [signq(b, (0, -.15, 0), 1.2, 1.7, k, Ms @ rotz(0 if q else math.pi)) for q in (0, 1)]
            if rng.random() < .55: signq(b, (-s * w * .1, yf - .12, z + 1.45), w * .7, .62, int(rng.integers(0, 32)), I)
        boxes(b, [(s * (w / 2 - .25), yf - 1.44, g0 + fh * (fl - 1) / 2)], (.10, .08, fh * (fl - 1)), nx); rng.random() < .6 and boxes(b, [(-s * (w / 2 - .06), yf - .12, g0 + fh * (fl - 1) / 2), (0, yf - .12, h - .1)], [(.09, .09, fh * (fl - 1)), (w, .09, .09)], nx)
    # sides and back: small windows, pipes, outdoor units, fire stair
    for a, ww, dd in ((math.pi, w, d), (math.pi / 2, d, w), (-math.pi / 2, d, w)): n = max(2, int(ww / 2.5)); P = grid3((np.arange(n) - (n - 1) / 2) * ww / n, -dd / 2 - .02, g0 + fh * np.arange(fl - 1) + 1.5); P = P[rng.random(len(P)) < .92]; a == math.pi and rng.random() < .7 and signq(b, (-ww * .22, -dd / 2 - .16, h - 3.6), min(ww * .5, 6.), 2.2, int(rng.integers(0, 32)), rotz(a)); boxes(b, P, (1.1, .08, 1.0), WIN, rotz(a), rng.random(len(P))); q = P[rng.random(len(P)) < .35] - [0, .35, 1.0]; boxes(b, q, (.8, .34, .6), WHI, rotz(a)); b.cyl((ww * .42, -dd / 2 - .12, .2), (ww * .42, -dd / 2 - .12, h), .07, .07, 6, ALU, M=rotz(a))
    if fl > 4 and rng.random() < .6: Mz = rotz(math.pi, (w * .28, d / 2, 0)); boxes(b, grid3(0, -.6, g0 + fh * np.arange(fl - 1)), (2.8, 1.1, .10), ALU, Mz); [b.box((0, -.6, g0 + fh * f + fh / 2), (3.2, .5, .10), ALU, M=Mz @ np.array([[math.cos(.85), 0, -math.sin(.85), math.sin(.85) * (g0 + fh * f + fh / 2)], [0, 1, 0, 0], [math.sin(.85), 0, math.cos(.85), (1 - math.cos(.85)) * (g0 + fh * f + fh / 2)], [0, 0, 0, 1]])) for f in range(fl - 2)]
    rooftop(b, rng, w, d, h, style != "man"); return b, w, d, h
tower.k = 0
def local_line(C, mt):
    """viaduct (or ballast bed) with two tracks, piers, masts and wires, tunnel mouths at both cut faces, station, trains"""
    M_ = C["MAIN"]; P, A, Z = L.LOCAL, L.LOCAL_A, L.LOCAL_Z; b = Build(); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([-d[:, 1], d[:, 0]], 1); at = lambda s, d=d: (np.array([np.interp(s, A, P[:, k]) for k in (0, 1)]), np.array([np.interp(s, A, d[:, k]) for k in (0, 1)]), float(np.interp(s, A, Z)))
    prof = lambda pr, mt_: b.grid(np.stack([np.concatenate([P + n * o, (Z + h)[:, None]], 1) for o, h in pr], 1), mt_, smooth=False, flip=True)
    el = Z > 4.6; k0 = int(np.argmax(el)); H_ = L.wide(P[:, 0], P[:, 1]); prof([(-4.0, -.35), (4.0, -.35)], TRK); [prof([(o - .035, 0), (o + .035, 0)], ALU) for o in (-2.45, -1.38, 1.38, 2.45)]; s = np.arange(2, A[-1] - 2, .85); q = np.array([(*at(v)[0], at(v)[2]) for v in s]); aa = np.interp(s, A, np.unwrap(np.arctan2(d[:, 1], d[:, 0])))
    for o in (-1.92, 1.92): boxes(b, np.c_[q[:, 0] - np.sin(aa) * o, q[:, 1] + np.cos(aa) * o, q[:, 2] - .20], (.24, 2.2, .20), CON, rz=aa)
    P0, n0, Z0 = P, n, Z; P, n, Z = P[k0 - 2:], n[k0 - 2:], Z[k0 - 2:]; [prof([(sg * 4.0, .75), (sg * 4.25, .75), (sg * 4.25, -.9), (sg * 2.6, -1.5)][::sg], CON) for sg in (-1, 1)]; prof([(2.6, -1.5), (-2.6, -1.5)], CON); prof([(-4.0, -.36), (-4.0, .75)], CON); prof([(4.0, .75), (4.0, -.36)], CON); P, n, Z = P0, n0, Z0
    for v in np.arange(A[k0] + 6, A[-1] - 4, 12.):
        p, e, z = at(v); M = rotz(math.atan2(e[1], e[0]), (*p, 0)); g_ = float(L.wide(*p)); boxes(b, [(0, sy * 2.4, (z - 1.5 + g_ - 1) / 2) for sy in (-1, 1)], (1.1, 1.1, z - 1.5 - g_ + 1), CON, M); boxes(b, [(0, 0, z - 1.9)], (1.3, 6.8, .9), CON, M)
    pr = None
    for v in np.arange(14, A[-1] - 12, 26.):
        p, e, z = at(v); M = rotz(math.atan2(e[1], e[0]), (*p, z)); [b.cyl((0, sg * 3.85, -.6), (0, sg * 3.85, 6.6), .13, .10, 8, ALU, M=M) for sg in (-1, 1)]; boxes(b, [(0, 0, 6.2)], (.12, 7.8, .12), ALU, M); N = np.array([-e[1], e[0]])
        if pr: [cable(b, (*(pr[0] + pr[1] * o), pr[2] + zz), (*(p + N * o), z + zz), sg, .015, DRK) for o in (-1.92, 1.92) for zz, sg in ((5.9, .7), (5.05, 0.))]
        pr = (p, N, z)
    # west: tunnel under a wooded mound at the cut face; east: the line runs into the department store
    p, e, z = at(0); M = rotz(math.atan2(e[1], e[0]), (*p, z)); t = np.linspace(0, np.pi, 17); R0 = 4.5; arch = np.vstack([[[R0, -1.]], np.c_[R0 * np.cos(t), .5 + R0 * .98 * np.sin(t)], [[-R0, -1.]]]); b.grid(np.stack([np.c_[np.full(19, X), arch] for X in (-1., 17.)]), CON, M=M, flip=True); q = np.linspace(0, 1, 19); box_ = np.array([(np.clip(-7.6 * np.cos(np.pi * v) * -1.35, -7.6, 7.6), 0) for v in q]); ou = np.c_[np.clip(R0 * 2.4 * np.r_[1, np.cos(t), -1], -7.4, 7.4), np.r_[-1., np.clip(.5 + 13 * np.sin(t), -1., 7.2), -1.]]; b.grid(np.stack([np.c_[np.full(19, 17.), arch], np.c_[np.full(19, 17.), ou]]), CON, M=M, smooth=False, flip=True); boxes(b, [(16.8, 0, 7.35)], (.9, 15.4, .5), CON, M)
    X, Y = np.meshgrid(np.linspace(-1.2, 16.6, 14), np.linspace(-17, 17, 25), indexing="ij"); Zm = 8.0 * np.maximum(1 - (Y / 17) ** 2, 0) ** 1.15 * (1 + .10 * fbm(X / 5, Y / 5, 3, 5)); g_ = (np.stack([X, Y, 0 * X, 0 * X + 1], -1) @ M.T)[..., :2]; W_ = np.maximum(L.wide(g_[..., 0], g_[..., 1]) - .1, z - 1.2 + Zm); b.grid(np.concatenate([g_, W_[..., None]], -1), 52, np.stack([X, Y], -1), flip=False); MOUND = np.array([(M @ (x, y, 0, 1))[:2].tolist() + [z - 1.2 + 8.0 * (1 - (y / 17) ** 2) ** 1.15] for x in (2, 7, 12) for y in (-10, -5.5, 0, 5.5, 10) if float(edge(*(M @ (x, y, 0, 1))[:2])) > 5.]); ce = linkcol("shared/jp_trees.blend", ["TREE_cedar_B_FAR", "TREE_cedar_C_FAR"]); scatter("jp_moundtrees", group("jp_src_mound", [tinted(o, 2., .485, 1.08, "jp") for o in ce.values()]), MOUND - [0, 0, .5], None, np.random.default_rng(4).uniform(.32, .5, len(MOUND)), None, M_)
    trimwedge(b.out("jp_local_line", mt, M_))
    # department store across the line at the exit face
    b = Build(); p, e, z = at(float(np.interp(175.5, P[:, 0], A))); M = rotz(math.atan2(e[1], e[0]), (*p, 0)); g0 = float(L.wide(*p)) - .5; hb = 27.; w, d = 16., 23.; zc = z + 6.3; [boxes(b, [(0, sg * (d / 2 - 3.2), (g0 + zc) / 2)], (w, 6.4, zc - g0), WHI, M) for sg in (-1, 1)]; boxes(b, [(0, 0, (zc + hb) / 2)], (w, d, hb - zc), WHI, M); boxes(b, [(0, 0, z - 3.)], (w, 11, 4.), CON, M); boxes(b, [(7.8, 0, z + 2.)], (.3, 10.4, 9.), DRK, M)
    for sg in (-1, 1): Ms = M @ rotz(0 if sg < 0 else math.pi); boxes(b, grid3((np.arange(9) - 4) * 1.75, -d / 2 - .04, np.arange(zc + 1.6, hb - 4, 3.4)), (1.5, .08, 2.3), WIN, Ms); boxes(b, grid3((np.arange(4) - 1.5) * 3.9, -d / 2 - .05, g0 + 2.4), (3.4, .1, 3.2), SHP, Ms); boxes(b, [(0, -d / 2 - .25, hb - 1.9)], (13, .4, 3.), SCR if sg > 0 else RED, Ms); signq(b, (0, -d / 2 - .5, hb - 1.9), 9., 2.4, 9, Ms); boxes(b, [(0, -d / 2 - .3, hb - .2), (0, -d / 2 - .3, hb - 3.6)], (13.4, .14, .14), NP, Ms); boxes(b, [(0, -d / 2 - 1., g0 + 4.4)], (15, 2., .2), NR_, Ms)
    Mw = M @ rotz(-math.pi / 2); boxes(b, grid3((np.arange(7) - 3) * 3., -w / 2 - .04, np.arange(zc + 1.6, hb - 2, 3.4)), (2.3, .08, 2.2), WIN, Mw); boxes(b, [(0, -w / 2 - .3, hb - 1.4)], (16, .4, 2.4), SCR, Mw); boxes(b, [(0, -w / 2 - .1, zc + .1)], (12, .3, .5), YEL, Mw); rt = Build(); rooftop(rt, np.random.default_rng(3), w, d, hb, False); b.merge(rt, M); b.out("jp_departmentstore", mt, M_)
    # station over the road, x 95..160
    b = Build(); s0, s1 = float(np.interp(94, P[:, 0], A)), float(np.interp(162, P[:, 0], A)); sm = (s0 + s1) / 2; p, e, z = at(sm); M = rotz(math.atan2(e[1], e[0]), (*p, z)); Ls = s1 - s0
    for sg in (-1, 1):
        boxes(b, [(0, sg * 6.3, .30)], (Ls, 4.4, 1.7), CON, M); boxes(b, [(0, sg * 4.35, 1.17)], (Ls, .5, .04), YEL, M); boxes(b, [(0, sg * 8.4, 2.4)], (Ls, .12, 2.6), PLA, M); boxes(b, grid3(np.arange(-Ls / 2 + 4, Ls / 2, 8.), sg * 6.6, 3.0), (.22, .22, 3.6), ALU, M); boxes(b, [(0, sg * 6.1, 4.9)], (Ls - 4, 5.6, .22), ALU, M); boxes(b, grid3(np.arange(-Ls / 2 + 6, Ls / 2 - 2, 5.), sg * 6.1, 4.72), (2.6, .28, .10), 20, M); boxes(b, grid3(np.arange(-Ls / 2 + 9, Ls / 2, 11.), sg * 8.30, 2.6), (4.2, .06, 1.3), SGN, M); boxes(b, grid3(np.arange(-Ls / 2 + 9, Ls / 2, 11.), sg * 7.6, 1.55), (2.4, .5, .12), SBR, M)
    boxes(b, [(0, 0, -5.2)], (Ls * .62, 13.5, 6.2), TB, M); boxes(b, [(0, sg * 6.82, -5.9) for sg in (-1, 1)], (Ls * .58, .08, 3.2), SHP, M, .4); [signq(b, (x, -6.95, -3.2), 7.0, 1.3, k, M) for x, k in ((-14, 3), (0, 9), (14, 21))]; [signq(b, (x, -6.95, -3.2), 7.0, 1.3, k, M @ rotz(math.pi)) for x, k in ((-14, 5), (0, 12), (14, 27))]
    b.out("jp_local_station", mt, M_)
    # trains: six cars each way, yellow-green stripe
    cb = {}
    for nm, col, end in (("mid", 19, 0), ("end", 19, 1)):
        b = Build(); boxes(b, [(0, 0, 2.15)], (2.85, 19.4, 2.75), ALU); boxes(b, [(0, 0, 3.6)], (2.5, 19.2, .3), WHI); boxes(b, [(0, 0, 1.25)], (2.89, 19.42, .28), col); boxes(b, [(0, 0, 3.12)], (2.89, 19.42, .14), col); boxes(b, [(0, 0, .55)], (2.4, 17., .55), DRK); Y = np.linspace(-7.8, 7.8, 9); D_ = np.array([-6.5, 0, 6.5])
        for sx in (-1, 1): boxes(b, grid3(sx * 1.43, [-8.6, -4.6, -3.0, -1.9, 1.9, 3.0, 4.6, 8.6], 2.35), (.05, 1.15, .95), 56, None, np.linspace(.4, 1, 8)); boxes(b, grid3(sx * 1.435, D_, 1.95), (.04, 1.5, 2.2), 56, None, .8); boxes(b, grid3(sx * 1.45, D_, 1.95), (.04, .06, 2.2), DRK)
        boxes(b, [(0, 2.5, 3.95), (0, -4, 3.9)], [(1.8, 3.4, .4), (1.6, 2.6, .3)], ALU); boxes(b, grid3(0, [-6.6, 6.6], .45), (2.2, 2.6, .6), DRK)
        if end: boxes(b, [(0, 9.74, 2.55)], (2.5, .06, 1.35), GB); boxes(b, [(0, 9.76, 1.45)], (2.6, .05, .5), col); boxes(b, [(-.95, 9.8, 1.2), (.95, 9.8, 1.2)], (.34, .06, .2), 57); boxes(b, [(0, 9.8, 3.28)], (1.5, .05, .26), SGN)
        cb[nm] = b
    tm = mt + [glow("jp_localwin", (1., .90, .72), .5, 9.), glow("jp_localhead", (1., .95, .85), 14., 160.)]; SRC = bpy.data.collections.new("jp_src_localcar"); [cb[k].out(f"jp_localcar_{i}", tm, SRC) for i, k in enumerate(("mid", "end"))]; b = Build(); b.merge(cb["end"], rotz(math.pi)); b.out("jp_localcar_2", tm, SRC)
    import a3lib; from a3lib import traffic
    if not hasattr(a3lib, "pos"): a3lib.pos = np.zeros((6, 3), np.float32)          # traffic() reads a name it does not define since 00:58 (six carriages per line)
    line = np.c_[P, Z][5:int(np.argmin(np.abs(P[:, 0] - 175)))]; ln = float(np.linalg.norm(np.diff(line, axis=0), axis=1).sum()); k = np.arange(6)
    traffic("jp_localtrain_a", M_, SRC, line, 40. + 19.9 * k, np.full(6, 3.), np.full(6, 1.92), np.array([2, 0, 0, 0, 0, 1])); traffic("jp_localtrain_b", M_, SRC, line, 210. + 19.9 * k, np.full(6, -3.), np.full(6, -1.92), np.array([2, 0, 0, 0, 0, 1]))
def build(C):
    M_, NR = C["MAIN"], C["NEAR"]; rng = np.random.default_rng(77); import fillkit; mt = fillkit.fillmats(); hz = lambda x, y: float(L.wide(x, y))
    # ---- twelve towers
    SRC = bpy.data.collections.new("jp_src_tower"); V = []; sp = [("zak", 7.5, 11, 6), ("zak", 9.5, 11, 8), ("zak", 12, 11.5, 7), ("zak", 8.5, 10.5, 9), ("zak", 14, 12, 5), ("zak", 10.5, 11, 10), ("man", 13, 10.5, 9), ("man", 16, 11, 11), ("man", 11, 10, 7), ("off", 14, 12, 9), ("off", 11, 11, 12), ("off", 17, 12, 6)]
    for i, (st, w, d, fl) in enumerate(sp): q = np.random.default_rng(300 + i); np.random.seed(i); b, w, d, h = tower(q, w, d, fl, st); o = b.out(f"jp_tower_{i:02d}", mt, SRC); V.append((w, d, h, len(o.data.loops) - 2 * len(o.data.polygons)))
    print("tower tris", [v[3] for v in V]); R = []
    for y0, xs in ((518, 32), (488, 30)):
        for sg in (1, -1):
            x = xs + rng.uniform(0, 3); last = -1
            while x < 183:
                k = int(rng.choice(12, p=np.array([2, 2, 2, 2, 1.4, 1.6, .8, .5, .9, .8, .7, .6]) / 15.3)) if y0 == 518 else int(rng.integers(0, 12)); k = (k + 1) % 12 if k == last else k; w, d, h, _ = V[k]
                if abs(x + w / 2 - 80.5) < w / 2 + 3.6: x = 84.6 + .2 if x < 84 else x; 
                if x > 184 - w: break
                xc = x + w / 2; yc = y0 + .02 * (xc - 90) + sg * (3.9 + d / 2)
                if edge(np.array([xc + w / 2]), np.array([yc - d / 2]))[0] < 5 or (sg < 0 and y0 == 488 and yc - d / 2 < np.interp(xc, L.LOCAL[:, 0], L.LOCAL[:, 1]) + 5.2 + (4.5 if 90 < xc <= 160 else 8.2 if xc > 160 else 0)): x += 3; continue
                R.append((xc, yc, hz(xc, yc) - .05, 0. if sg > 0 else math.pi, k)); last = k; x += w + rng.uniform(.25, 1.1)
    R = np.array(R); scatter("jp_towers", SRC, R[:, :3], R[:, 3], 1., R[:, 4].astype(int), M_); print("towers", len(R))
    # ---- kerbs, pavements, street gear, neon arches over the main street
    b = Build(); s_ = np.arange(26, 186, 2.)
    for y0 in (518, 488):
        y = y0 + .02 * (s_ - 90); P = np.c_[s_, y]; z = L.wide(*P.T) + .02
        for sg in (-1, 1): Q = P + [0, sg * 3.15]; b.grid(np.stack([np.c_[Q + [0, o], z + h] for o, h in ((-.62, -.1), (-.62, .17), (.75, .17))], 1), CON, smooth=False, flip=True)
        for x in np.arange(34, 184, 15.):
            yy = y0 + .02 * (x - 90); zz = hz(x, yy); [(b.cyl((x, yy + sg * 2.8, zz), (x, yy + sg * 2.8, zz + 5.6), .06, .05, 6, ALU), boxes(b, [(x, yy + sg * 2.3, zz + 5.6)], (.28, 1.0, .12), 21)) for sg in (-1, 1)]
            if y0 == 518 and (x - 34) % 30 == 0: c = int(rng.integers(NR_, NY + 1)); t = np.linspace(0, np.pi, 15); b.tube(np.c_[np.full(15, x + 4), yy - 3.1 * np.cos(t), zz + 5.2 + 1.7 * np.sin(t)], .09, 6, c); [b.cyl((x + 4, yy + sg * 3.1, zz), (x + 4, yy + sg * 3.1, zz + 5.2), .09, .09, 8, RED) for sg in (-1, 1)]; signq(b, (0, -.05, 0), 4.6, 1.0, int(rng.integers(0, 32)), rotz(math.pi / 2, (x + 4, yy, zz + 5.5)))
        boxes(b, [(x, y0 + .02 * (x - 90) + q, hz(x, y0) + .085) for x in (28, 77.4, 84, 180) for q in np.arange(-2.2, 2.3, .9)], (2.6, .45, .02), WLN)
    b.out("jp_mainstreet", mt, M_); pools("jp_neonpools", M_, np.array([(x, y0 + .02 * (x - 90)) for y0 in (518, 488) for x in np.arange(30, 186, 9.)]), 7.5, lambda x, y: L.wide(x, y) + .05, (1., .45, .42), .55)
    local_line(C, mt)
    # ---- country and mountain roads, with traffic on them (left-hand)
    b = Build(); [ribbon(b, R_["p"], R_["hw"], np.maximum(R_["z"], L.wide(R_["p"][:, 0], R_["p"][:, 1])) + .07, ASP) for R_ in (L.grade() or L.ROADS)]
    for R_ in L.ROADS:                                                                                                   # guard rails on the mountain roads, posts elsewhere
        if R_["n"] in ("fuji", "ring"):
            d = np.gradient(R_["p"], axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([-d[:, 1], d[:, 0]], 1)
            for sg in (-1, 1): Q = R_["p"] + n * sg * (R_["hw"] + .45); z = L.wide(*Q.T); m = z > 9; b.tube(np.c_[Q, z + .62], .10, 4, ALU); boxes(b, np.c_[Q, z + .25][::2], (.10, .10, .9), ALU)
    b.out("jp_roads", mt, M_); import a4traffic as TR; MIX = dict(car_minivan=4, car_compact=3, car_hatch=2, car_sedan=1.5, car_van=1.5, truck_box=1., bus_city=.7); nveh = 0
    for R_, k in zip(L.ROADS, (26, 7, 9, 5, 34, 24)): ln = np.c_[R_["p"], np.maximum(R_["z"], L.wide(R_["p"][:, 0], R_["p"][:, 1])) + .11]; ln = ln[edge(ln[:, 0], ln[:, 1]) > 9.]; TR.road(ln, M_, MIX, f"jp_traffic_{R_['n']}", k, 10. if R_["hw"] > 2.9 else 7., off=R_["hw"] * .48, left=True, joined=True, night="jp", seed=k); nveh += k
    for si, S_ in enumerate(L.STREETS[1:5]): ln = np.c_[S_, L.wide(S_[:, 0], S_[:, 1]) + .10]; ln = ln[edge(ln[:, 0], ln[:, 1]) > 9.]; TR.road(ln, M_, MIX, f"jp_towntraffic_{si}", 9, 5.5, off=1.2, left=True, joined=True, night="jp", seed=60 + si); nveh += 9
    print("[jp] vehicles", nveh)
    # ---- power line on lattice masts across the fields and behind the town
    b = Build(); Q = np.array([(-208, 512), (-140, 497), (-66, 470), (26, 416), (150, 434), (181, 437)], float); arms = ((22, 5.2), (27, 4.4), (32, 3.6)); pr = None
    def wire(u, v):                                                                         # the slice cuts the wires clean at its faces
        n = 80 if min(float(edge(*q[:2, None])[0]) for q in (u, v)) < 9 else 16; t = np.linspace(0, 1, n)[:, None]; P = u + (v - u) * t - np.c_[0 * t, 0 * t, .19 * np.linalg.norm(u - v) * t * (1 - t)]; P = P[edge(P[:, 0], P[:, 1]) > .05]; len(P) > 2 and b.tube(P, .035, 4, DRK)
    for i, (x, y) in enumerate(Q):
        a = Q[min(i + 1, 5)] - Q[max(i - 1, 0)]; a = math.atan2(a[1], a[0]) + math.pi / 2; z = hz(x, y) - .3; M = rotz(a, (x, y, z)); e = edge(np.array([x]), np.array([y]))[0]
        if e > 3: lattice(b, 36, 5.2, .9, ALU, M @ rotz(.785 * 0), 9); [b.cyl((-q, 0, h), (q, 0, h), .10, .10, 5, ALU, M=M) for h, q in arms]; [b.cyl((sg * q, 0, h), (sg * q, 0, h - 1.4), .09, .09, 6, WHI, M=M) for h, q in arms for sg in (-1, 1)]
        T_ = [np.array([x + math.cos(a) * q * sg, y + math.sin(a) * q * sg, z + h - 1.4]) for h, q in arms for sg in (-1, 1)] + [np.array([x, y, z + 36])]
        if pr is not None: [wire(u, v) for u, v in zip(pr, T_)]
        pr = T_
    b.out("jp_pylons", mt, M_)
    # ---- people in the centre
    P, H_ = [], []
    for y0, n in ((518, 170), (488, 90)):
        x = rng.uniform(30, 184, n); sg = rng.choice([-1, 1], n); y = y0 + .02 * (x - 90) + sg * rng.uniform(2.5, 3.6, n); P += [(a, c, hz(a, c) + .19) for a, c in zip(x, y)]; H_ += list(rng.uniform(0, 360, n))
    pp.crowd(P, H_, kind="jp", seed=61, action={"stand": 2, "talk": 3, "phone": 2, "photo": 1}, lod=2, coll=M_, name="jp_crowd_town"); W = [[(x, y0 + .02 * (x - 90) + o) for x in np.linspace(30, 182, 12)] for y0 in (518, 488) for o in (-2.9, -2.2, 2.2, 2.9)]; pp.walkers(W, kind="jp", seed=62, lod=2, coll=M_, ground=lambda x, y: hz(x, y) + .12, many=14, name="jp_crowd_townwalk")
