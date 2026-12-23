"""Viaduct, slab track, catenary, station and a 16-car shinkansen."""
from common import *
T_ = L.TRACK; ARC = np.r_[0, np.cumsum(np.linalg.norm(np.diff(T_[:, :2], axis=0), axis=1))]; ZR = L.RAIL_Z
def at(s): p = np.stack([np.interp(s, ARC, T_[:, k]) for k in (0, 1)], -1); q = np.stack([np.interp(np.asarray(s) + 1, ARC, T_[:, k]) for k in (0, 1)], -1) - np.stack([np.interp(np.asarray(s) - 1, ARC, T_[:, k]) for k in (0, 1)], -1); q /= np.linalg.norm(q, axis=-1, keepdims=True); return p, q
def sweep(b, prof, s, mt, closed=True, smooth=False, off=0.):
    """prof: list of (lateral right, z)"""
    p, d = at(s); n = np.stack([d[:, 1], -d[:, 0]], 1); pr = np.array(prof + ([prof[0]] if closed else []), float); P = np.stack([np.concatenate([p + n * (a + off), np.full((len(s), 1), z)], 1) for a, z in pr], 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; b.grid(P, mt, np.stack(np.broadcast_arrays(np.asarray(s)[:, None], l[None]), -1), smooth=smooth)
def m_concrete():
    g = mat("jp_concrete"); p = g.pos(); t = g.tex("concrete_wall_008", p, 5.2, box=True); n = g.noise(p, .35, 6, .6); s = g.noise(p * (1., 1., .06), 1.5, 5, .62).ss(.50, .72); c = g.mix(g.hsv(t["col"], .5, .5, 1.15), (.40, .385, .355), .35); c = g.mix(c, (.12, .11, .095), s * .55); c = g.mix(c, (.085, .10, .05), (n * .8 + s * .3).ss(.62, .78) * .5); u = g.uv(); jx = (u.x / 2.5).frac(); jn = jx.lt(.010) + jx.gt(.990); c = g.mix(c, (.10, .095, .085), jn.min(1.) * .75)
    th = ((((u.x / 1.25).frac() - .5).abs()).lt(.018)) * ((((u.y / .9).frac() - .5).abs()).lt(.026)); c = g.mix(c, (.07, .065, .06), th * .8)                       # formwork joints, tie holes
    run = g.noise(g.xyz(u.x * 2.6, u.y * .16, 3.), 1., 5, .68).ss(.50, .70); c = g.mix(c, (.075, .070, .060), run * .62); run2 = g.noise(g.xyz(u.x * 7., u.y * .30, 9.), 1., 4, .6).ss(.58, .70); c = g.mix(c, (.52, .50, .46), run2 * .30)
    bay = ((u.x / 25.).frac() - .5).abs(); c = g.mix(c, (.055, .055, .050), bay.ss(.478, .499) * g.noise(g.xyz(u.x * 3., u.y * .4, 1.), 1., 4, .6).ss(.35, .6) * .75); rs = g.noise(p, .22, 3, .5).ss(.60, .68) * run; c = g.mix(c, (.20, .095, .045), rs * .5); tone = g.noise(g.xyz(g.math("FLOOR", u.x / 25.) * 7.3, 0, 0), 1., 1, .5); c = g.hsv(c, .5, 1., g.map(tone, .3, .7, .86, 1.10))
    return g.out(g.bsdf(c, .86, g.bump((1 - jn.min(1.)) * .6 + (1 - th), .008, .9, g.nmap(t["nor"], 1.))))
def m_train():
    """white body with blue bands, window strip and doors drawn from the car's own coordinates (y along, z up)"""
    g = mat("jp_train"); o = g.obj(); y, z = o.y, o.z; k = g.attr("nose"); nx = g.nrm(); side = (o.x.abs()).gt(1.45); ff = g.math("PINGPONG", y + .52, .52) ; w = ff.lt(.30) * z.gt(1.72) * z.lt(2.36) * (y.abs()).lt(9.6); door = ((y.abs() - 11.05).abs()).lt(.42) * z.gt(.95) * z.lt(2.95); dw = ((y.abs() - 11.05).abs()).lt(.17) * z.gt(1.75) * z.lt(2.45); gap = ((((y.abs() - 11.05).abs()) - .42).abs()).lt(.018) * z.gt(.95) * z.lt(2.95)
    blue = z.gt(1.22) * z.lt(1.44) + z.gt(1.12) * z.lt(1.165); c = g.mix((.80, .81, .82), (.012, .045, .24), blue * (1 - k)); c = g.mix(c, (.012, .045, .24), k.gt(.01) * (z - 1.33 - (k * .0)).abs().lt(.11)); low = z.ln(.95, .55); c = g.mix(c, (.33, .34, .36), low.gt(.5)); c = g.mix(c, (.02, .02, .022), gap); dirt = g.noise(o * (1., .15, 1.), 2.2, 5, .6).ss(.45, .75) * z.ln(1.6, .4); c = g.mix(c, (.30, .27, .23), dirt * .35)
    glass = (w * (1 - k.gt(.01)) + dw * (1 - k.gt(.01)) + g.attr("shield")).min(1.); c = g.mix(c, (.012, .014, .018), glass); lit = g.shader("Emission", Color=(1., .86, .62, 1), Strength=w * (1 - k.gt(.01)) * g.night(.28, 7.)); return g.out(g.adds(g.bsdf(c, g.mixf(.24, .05, glass), None, Coat_Weight=.6, Coat_Roughness=.06), lit))
def section(n=44):
    """body cross-section, half width 1.68, height .35..3.65"""
    a = np.linspace(0, 2 * np.pi, n + 1); x = 1.68 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .42; z = 2.0 + 1.65 * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .55; x = x * np.interp(z, [.35, 1., 1.8, 2.8, 3.65], [.93, .99, 1., .955, .80]); return x, z
def car(b, nose):
    x, z = section(); y = np.linspace(-12.35, 12.35, 26) if not nose else np.r_[np.linspace(-12.35, 1.6, 12), 1.6 + 10.75 * np.linspace(0, 1, 34)[1:] ** .92]; P, K, S_ = [], [], []
    for yy in y:
        t = np.clip((yy - 1.6) / 10.75, 0, 1) if nose else 0.; wd = (1 - .10 * t ** 1.4 - .86 * t ** 7) if nose else 1.; top = np.interp(t, [0, .18, .34, .46, .58, .72, .86, .95, 1.], [3.65, 3.62, 3.40, 2.92, 2.42, 2.05, 1.68, 1.36, 1.02]) if nose else 3.65; bot = .35 + .35 * t ** 6; f = (z - .35) / 3.3; zz = bot + (top - bot) * f; sh = 1 - .42 * t * np.clip((f - .45) / .55, 0, 1) ** 1.2; X = x * wd * sh; P.append(np.stack([X, np.full(len(x), yy), zz], 1)); K.append(np.full(len(x), t)); S_.append(((np.abs(X) < .98 * (1 - .25 * abs(t - .40) * 4)) & (t > .285) & (t < .485) & (f > .82)).astype(float))
    n0 = b.n; b.grid(np.array(P), 0, smooth=True, flip=True); k, s = np.concatenate(K), np.concatenate(S_)
    for e in ((0,) if nose else (0, -1)): b.add(np.r_[P[e], [[0, y[e], 2.]]], tris=np.stack([np.arange(44), np.arange(1, 45), np.full(44, 45)], 1), mat=1); k = np.r_[k, np.zeros(46)]; s = np.r_[s, np.zeros(46)]
    n1 = b.n; b.box((0, 0, .42), (2.7, 23.6 if not nose else 18, .5), 1, bev=.05)
    for yb in (-8.75, 8.75 if not nose else 6.2):
        b.box((0, yb, .45), (2.5, 3.3, .35), 1, bev=.05); [b.cyl((sx * .80, yb + q, .43), (sx * .70, yb + q, .43), .43, .43, 20, 2) for sx in (-1, 1) for q in (-1.25, 1.25)]
    if not nose: b.box((0, 0, 3.72), (1.9, 7., .16), 0, bev=.06)
    if nose: [b.box((sx * .62, 11.55, 1.17), (.34, .35, .10), 3, bev=.03) for sx in (-1, 1)]
    return np.r_[k, np.zeros(b.n - n1)], np.r_[s, np.zeros(b.n - n1)]
def fittings(M, s, ps, dark, galv):
    """what a real viaduct carries on its outside: hand rails, joints, drain pipes, cable ducts, glass screens, boxes, a maintenance stair, number plates"""
    b = Build(); mt = [galv, dark, flat("jp_viacable", (.05, .05, .055), .6), None, flat("jp_viawhite", (.70, .70, .67), .5), flat("jp_viablue", (.05, .14, .34), .5), flat("jp_viarust", (.22, .10, .05), .85)]
    g = mat("jp_viascreen"); gl = g.shader("BsdfGlossy", Color=(.9, .95, 1., 1), Roughness=.08); mt[3] = g.out(g.mixs(g.shader("BsdfTransparent", Color=(.80, .90, .90, 1)), gl, .16)); S0, S1 = float(s[0]), float(s[-1])
    fr = lambda q: (lambda p, d: rotz(math.atan2(-d[0], d[1]), (p[0], p[1], 0)))(*at(q))
    for sg in (-1, 1):
        for z, r in ((ZR + 1.55, .030), (ZR + 1.98, .035)): p, d = at(s); n = np.stack([d[:, 1], -d[:, 0]], 1); b.tube(np.c_[p + n * sg * 5.72, np.full(len(s), z)], r, 6, 0)
        for q in np.arange(S0, S1, 2.5): b.box((sg * 5.72, 0, ZR + 1.58), (.05, .07, .84), 0, M=fr(q))
        for k, (o, z, r, m) in enumerate(((5.90, ZR - .30, .07, 1), (5.92, ZR - .12, .045, 2), (5.90, ZR + .06, .035, 0))): p, d = at(s); n = np.stack([d[:, 1], -d[:, 0]], 1); b.tube(np.c_[p + n * sg * o, np.full(len(s), z) + .02 * np.sin(s * .9 + k)], r, 6, m)
        for q in np.arange(S0, S1, 5.): b.box((sg * 5.88, 0, ZR - .12), (.10, .06, .62), 0, M=fr(q))
        for q in ps:                                                                                                        # open joint with a rubber lip, drain pipe down the pier, plate with the pier's number
            Mk = fr(q); b.box((sg * 5.845, 0, ZR + .16), (.03, .10, 1.98), 1, M=Mk); b.box((sg * 5.3, 0, ZR - .84), (1.3, .10, .10), 1, M=Mk); zg = float(L.height(*[np.array([v]) for v in Mk[:2, 3]])[0])
            if zg < ZR - 5.2: b.tube((Mk @ np.array([(sg * 5.2, .6, ZR - .8, 1), (sg * 5.1, .6, ZR - 1.7, 1), (sg * 3.5, .95, ZR - 2.9, 1), (sg * 1.62, .95, ZR - 4.4, 1), (sg * 1.62, .95, zg + .1, 1.)]).T).T[:, :3], .085, 8, 4 if int(q) % 3 else 6); [b.box((sg * 1.60, .95, z), (.12, .26, .06), 0, M=Mk) for z in np.arange(zg + 1.2, ZR - 4.6, 1.8)]; b.box((sg * 1.515, 0, zg + 2.3), (.03, .62, .42), 5, M=Mk); [b.box((sg * 1.535, u_, zg + 2.3), (.02, .07, .24), 4, M=Mk) for u_ in (-.16, 0, .16)]
        for q in np.arange(S0 + 9, S1 - 9, 37.): Mk = fr(q); b.box((sg * 6.02, 0, ZR + .30), (.36, .80, 1.05), 4, bev=.03, M=Mk); b.box((sg * 6.02, 1.1, ZR + .12), (.30, .5, .62), 0, bev=.02, M=Mk); b.box((sg * 6.21, 0, ZR + .45), (.02, .34, .22), 5, M=Mk)
        for a0, a1 in ((.18, .27), (.52, .60), (.80, .88)):                                                                  # clear noise screens
            for q in np.arange(S0 + (S1 - S0) * a0, S0 + (S1 - S0) * a1, 2.5): Mk = fr(q + 1.25); b.box((sg * 5.72, 0, ZR + 2.02), (.03, 2.38, 1.62), 3, M=Mk); b.box((sg * 5.72, 1.25, ZR + 2.04), (.12, .12, 1.80), 0, M=Mk)
    q = ps[int(np.argmin(np.abs(at(ps)[0][:, 1] - 652)))]; Mk = fr(q + 5); zg = float(L.height(*[np.array([v]) for v in Mk[:2, 3]])[0]); n = int((ZR - zg) / .21)                 # maintenance stair in two flights
    for i in range(n): f = i // (n // 3 + 1); k = i % (n // 3 + 1); y = (k if f % 2 == 0 else n // 3 - k) * .26; b.box((-6.5 - .95 * (f % 2), y, zg + .21 * (i + 1)), (.85, .27, .03), 0, M=Mk)
    [b.cyl((x, y, zg - .3), (x, y, ZR + 1.1), .06, .06, 7, 0, M=Mk) for x in (-6.0, -7.95) for y in (-.4, n // 3 * .26 + .4)]; [b.tube((Mk @ np.array([(x, -.4, z, 1), (x, n // 3 * .26 + .4, z, 1.)]).T).T[:, :3], .03, 6, 0) for x in (-6.0, -7.95) for z in np.arange(zg + 1., ZR + 1.2, 1.05)]
    b.out("jp_viafittings", mt, M)
def build(C):
    M = C["MAIN"]; con = m_concrete(); steel = flat("jp_steel", (.33, .34, .35), .45, Metallic=.7); dark = flat("jp_black", (.03, .03, .032), .6); rail = flat("jp_rail", (.38, .36, .34), .25, Metallic=1.); galv = flat("jp_galv", (.42, .43, .43), .5, Metallic=.6); s = np.arange(6, ARC[-1] - 4, 4.); b = Build()
    sweep(b, [(-5.7, ZR - .55), (-5.7, ZR - .85), (-3.1, ZR - 1.15), (-2.5, ZR - 2.75), (2.5, ZR - 2.75), (3.1, ZR - 1.15), (5.7, ZR - .85), (5.7, ZR - .55)], s, 0)
    for sg in (-1, 1): sweep(b, [(sg * 5.72 - .12, ZR - .8), (sg * 5.72 - .12, ZR + 1.05), (sg * 5.72 + .12, ZR + 1.05), (sg * 5.72 + .12, ZR - .8)], s, 0); sweep(b, [(sg * 5.72 - .16, ZR + 1.05), (sg * 5.72 - .16, ZR + 1.17), (sg * 5.72 + .16, ZR + 1.17), (sg * 5.72 + .16, ZR + 1.05)], s, 0)
    for tr in (-2.15, 2.15): sweep(b, [(tr - 1.35, ZR - .55), (tr - 1.35, ZR - .20), (tr + 1.35, ZR - .20), (tr + 1.35, ZR - .55)], s, 0); [sweep(b, [(tr + r - .036, ZR - .2), (tr + r - .036, ZR), (tr + r + .036, ZR), (tr + r + .036, ZR - .2)], s, 1) for r in (-.7175, .7175)]
    y0 = float(np.interp(593.8, T_[:, 1], ARC)); ps = np.r_[np.arange(y0 - 12.5, 10, -25)[::-1], np.arange(y0 + 12.5, ARC[-1] - 40, 25)]
    for q in ps:
        p, d = at(q); a = math.atan2(-d[0], d[1]); Mk = rotz(a, (p[0], p[1], 0)); zg = float(L.height(np.array([p[0]]), np.array([p[1]]))[0])
        if zg > ZR - 5.2: continue
        b.box((0, 0, (ZR - 4.0 + zg - 1.) / 2), (3.0, 2.1, ZR - 4.0 - zg + 1.), 0, bev=.22, M=Mk); v = np.array([(-1.5, ZR - 4.7), (-3.4, ZR - 3.35), (-3.4, ZR - 2.95), (3.4, ZR - 2.95), (3.4, ZR - 3.35), (1.5, ZR - 4.7)]); P = np.array([[(x, y, z) for x, z in v] for y in (-1.05, 1.05)]); b.grid(np.concatenate([P, P[:, :1]], 1), 0, smooth=False, M=Mk, flip=True); [b.add(P[i], quads=[[0, 1, 2, 5], [2, 3, 4, 5]], mat=0, M=Mk) for i in (0, 1)]; [b.box((x, 0, ZR - 2.86), (.8, .8, .2), 2, M=Mk) for x in (-1.6, 1.6)]
    b.out("jp_viaduct", [con, rail, dark], M); fittings(M, s, ps, dark, galv); b = Build(); m = ps; H_ = ZR + 7.4; prev = None
    for q in m:
        p, d = at(q); a = math.atan2(-d[0], d[1]); Mk = rotz(a, (p[0], p[1], 0))
        for sg in (-1, 1):
            b.cyl((sg * 5.35, 0, ZR - .5), (sg * 5.35, 0, H_), .17, .14, 10, 0, M=Mk); b.cyl((sg * 5.35, 0, H_ - .5), (sg * 2.0, 0, H_ - .95), .035, .035, 6, 0, M=Mk); b.cyl((sg * 5.35, 0, H_ - 1.9), (sg * 2.0, 0, H_ - .95), .03, .03, 6, 0, M=Mk); b.cyl((sg * 5.35, 0, H_ - 1.9), (sg * 2.4, 0, ZR + 5.05), .025, .025, 6, 0, M=Mk); b.cyl((sg * 5.35, 0, H_ - .5), (sg * 4.6, 0, H_ - .6), .07, .07, 8, 1, M=Mk)
        if prev is not None:
            for sg in (-1, 1):
                for z0, sag, r, of in ((H_ - .95, 1.15, .011, 2.15), (ZR + 5.0, 0., .010, 2.15), (H_ + .05, .7, .014, 5.35)): t = np.linspace(0, 1, 14); pp, dd = at(prev + (q - prev) * t); n = np.stack([dd[:, 1], -dd[:, 0]], 1); b.tube(np.c_[pp + n * (sg * of), z0 - sag * 4 * t * (1 - t)], r, 4, 2)
                for t in np.linspace(.08, .92, 9): pp, dd = at(prev + (q - prev) * t); n = np.array([dd[1], -dd[0]]); e = pp + n * sg * 2.15; b.cyl((*e, ZR + 5.0), (*e, H_ - .95 - 1.15 * 4 * t * (1 - t)), .006, .006, 4, 2)
        prev = q
    b.out("jp_catenary", [galv, flat("jp_insulator", (.45, .42, .38), .3), dark], M)
    # station: two platforms with canopies between y = 455 and 545
    b = Build(); sa, sb = float(np.interp(452, T_[:, 1], ARC)), float(np.interp(548, T_[:, 1], ARC)); ss_ = np.arange(sa, sb, 3.)
    for sg in (-1, 1):
        sweep(b, [(sg * 4.0, ZR - .5), (sg * 4.0, ZR + 1.15), (sg * 9.6, ZR + 1.15), (sg * 9.6, ZR - .9), (sg * 5.7, ZR - 1.2)], ss_, 0); sweep(b, [(sg * 4.25, ZR + 1.155), (sg * 4.25, ZR + 1.165), (sg * 4.6, ZR + 1.165), (sg * 4.6, ZR + 1.155)], ss_, 3); sweep(b, [(sg * 9.45, ZR + 1.15), (sg * 9.45, ZR + 2.5), (sg * 9.6, ZR + 2.5), (sg * 9.6, ZR + 1.15)], ss_, 1); sweep(b, [(sg * 3.4, ZR + 5.0), (sg * 3.4, ZR + 5.15), (sg * 9.9, ZR + 4.55), (sg * 9.9, ZR + 4.4)], ss_, 1)
        for q in np.arange(sa + 4, sb - 2, 8.): p, d = at(q); Mk = rotz(math.atan2(-d[0], d[1]), (p[0], p[1], 0)); b.box((sg * 7.6, 0, ZR + 2.9), (.22, .22, 3.5), 2, bev=.02, M=Mk); b.box((sg * 6.6, 0, ZR + 4.52), (6.2, .16, .26), 2, M=Mk); b.box((sg * 7.6, 2.6, ZR + 1.6), (.5, 1.9, .08), 4, bev=.02, M=Mk); b.box((sg * 7.6, 0, ZR - 3.4 - 1.5), (.7, .7, 9.4), 0, bev=.05, M=Mk); b.box((sg * 6.4, -1.5, ZR + 3.85), (.12, 1.8, .5), 5 if int(q) % 3 else 4, bev=.02, M=Mk)
    sg = mat("jp_sign_lit"); sg.out(sg.shader("Emission", Color=(.85, .92, 1., 1), Strength=sg.night(2.2, 16.))); b.out("jp_station", [con, flat("jp_panel", (.55, .57, .58), .4), steel, flat("jp_yellow", (.62, .42, .04), .7), flat("jp_seat", (.06, .16, .33), .4), sg.m], M)
    # train
    hl = mat("jp_headlight"); hl.out(hl.shader("Emission", Color=(1., .93, .8, 1), Strength=hl.night(40., 220.))); mats = [m_train(), dark, steel, hl.m]; me = []
    for nose in (False, True): b = Build(); k, s_ = car(b, nose); o = b.out("jp_car_" + ("nose" if nose else "mid"), mats, None, attrs=dict(nose=k, shield=s_)); me.append(o.data); bpy.data.objects.remove(o)
    v = 2.5; S = ARC[-1]; s593 = float(np.interp(594, T_[:, 1], ARC)); e = bpy.data.objects.new("jp_train", None); M.objects.link(e)
    for k in range(16):
        o = bpy.data.objects.new(f"jp_train_car{k:02d}", me[1 if k in (0, 15) else 0]); M.objects.link(o); flip = math.pi if k == 15 else 0.; prevr = None
        def key(f, s): p, d = at(np.clip(s, 14, S - 14)); n = np.array([d[1], -d[0]]); o.location = (*(p - n * 2.15), ZR); o.rotation_euler = (0, 0, math.atan2(-d[0], d[1]) + flip); o.keyframe_insert("location", frame=f); o.keyframe_insert("rotation_euler", frame=f)
        for rep in range(-1, 4):
            f0 = 203 + 600 * rep; a0, a1 = f0 - (s593 - 25 * k - 0) / v + (0), 0; fs = f0 + (14 - s593 + 25 * k) / v; fe = f0 + (S - 14 - s593 + 25 * k) / v                                            # car k reaches the crossing at f0 + 10 k frames
            if fs - 1 >= -200: key(round(fs) - 1, S if False else 14)
            [key(round(f), s593 + v * (round(f) - f0) - 25 * k) for f in np.arange(fs, fe, 8)]; key(round(fe), S - 14); key(round(fe) + 40, S - 14)
        for fc in (o.animation_data.action.fcurves if hasattr(o.animation_data.action, "fcurves") else [f for l in o.animation_data.action.layers for st in l.strips for bg in st.channelbags for f in bg.fcurves]): 
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
