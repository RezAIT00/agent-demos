"""Japan's big finds: basalt columns with a boat cave (entry face), a bullet train tunnel over a lava tube (exit face), the magma chamber under Fuji (rim)."""
from common import *
import deepmap as D, deepkit as K, facebuild
from stagekit import glow
RK = ("rock_face_03", "dark_rock_02", .30, .13)
def mats(side):
    fl = lambda n, c, r=.8, **k: flat("jp_deep_" + n, c, r, **k)
    def rough(n, a, b_, sc, ro=.9, bump=.05): g = mat("jp_deep_" + n); p = g.pos(); q = g.noise(p, sc, 6, .65); c = g.mix(a, b_, (q + g.attr("rnd") * .3 - .15).ss(.36, .64)); return g.out(g.bsdf(c, ro, g.bump(q, bump, .9)))
    tops = np.load(L.H + "/assets/face_tops.npz")["trim"].max() + 4; box = (-474., 474., float(max(14, tops)), -150.) if side == "rim" else (60., 1200., 14., -446.)
    d = dict(rock=facebuild.material("jp", side, RK, box, .8, False), stone=rough("stone", (.17, .165, .15), (.34, .32, .29), 1.6), wood=rough("wood", (.12, .07, .035), (.24, .15, .08), 2.4), iron=fl("iron", (.12, .11, .10), .45, Metallic=.8), dark=fl("dark", (.012, .011, .010), 1.), red=fl("lacquer", (.42, .03, .02), .25), lamp=glow("jp_deep_lamp", (1., .70, .38), 18., 34.))
    if side == "in":
        g = mat("jp_deep_basalt"); p = g.pos(); r = g.attr("rnd"); A = g.tex("dark_rock_02", p, 5.2, box=True); n, n2, n3 = g.noise(p, .35, 6, .65), g.noise(p * (1., 1., .10), .9, 5, .6), g.noise(p, 3.5, 5, .65); c = g.mix((.050, .052, .058), (.150, .148, .150), r * .7 + n * .3); c = g.mix(c, g.hsv(A["col"], .5, .4, 1.9), .45, "OVERLAY"); c = g.mix(c, (.20, .115, .055), n2.ss(.56, .70) * .65); c = g.mix(c, (.30, .295, .27), n3.ss(.60, .72) * .5); wet = (p.z.ln(-118., -127.) * n2.ss(.3, .6)).min(1.); c = g.mix(c, (.045, .075, .025), (g.nrm().z.ss(.35, .8) + p.z.ln(-120., -126.) * .5).min(1.) * n.ss(.42, .56) * .85)
        d["basalt"] = g.out(g.bsdf(c, g.mixf(.82, .28, wet), g.bump(n * .5 + n3 * .3, .10, .9, g.nmap(A["nor"], 1.2)))); g = mat("jp_deep_gorge"); p = g.pos(); n = g.noise(p, .7, 4, .55); n2 = g.noise(p, .16, 4, .6); d["water"] = g.out(g.adds(g.bsdf(g.mix((.004, .030, .030), (.012, .075, .068), n2.ss(.35, .7)), .04, g.bump(n + g.noise(p, 2.4, 3, .5) * .35, .05, .5), Specular_IOR_Level=.6), g.shader("Emission", Color=(.02, .30, .30, 1), Strength=n2.ss(.48, .74) * .07))); d["blue"] = fl("boatblue", (.05, .16, .34), .5); d["white"] = fl("boatwhite", (.72, .70, .66), .5)
    if side == "out":
        g = mat("jp_deep_lining"); p = g.pos(); u = g.uv(); n, n2 = g.noise(p, .4, 6, .62), g.noise(p * (1., 1., .08), 1.3, 5, .6); jx, jz = (((u.x / 1.6).frac() - .5).abs()).gt(.485), (((u.y / 1.9 + (u.x / 1.6 - (u.x / 1.6).frac()) * .5).frac() - .5).abs()).gt(.487); c = g.mix((.42, .41, .385), (.56, .55, .52), n); c = g.mix(c, (.20, .185, .16), n2.ss(.54, .72) * .7); c = g.mix(c, (.10, .098, .092), jx.max(jz)); d["lining"] = g.out(g.bsdf(c, .8, g.bump(n * .3 - jx.max(jz) * .5, .05, .7)))
        d.update(conc=rough("concrete", (.36, .355, .34), (.50, .49, .47), .8, .85, .01), ice=None, tube=glow("jp_deep_led", (.86, .95, 1.), 16., 30.), yellow=fl("yellow", (.72, .46, .04), .5), green=glow("jp_deep_exit", (.06, .9, .35), 5., 9.), lava=rough("lavarock", (.035, .032, .032), (.115, .10, .092), 1.3, .75, .09), blue=fl("suit", (.75, .22, .03), .6))
        g = mat("jp_deep_ice"); p = g.pos(); n, m_ = g.noise(p, .7, 6, .6), g.noise(p, .12, 4, .55); c = g.mix((.20, .33, .40), (.56, .68, .73), n); d["ice"] = g.out(g.adds(g.bsdf(c, .10, g.bump(n, .04, .6), Subsurface_Weight=.0, Specular_IOR_Level=.6), g.shader("Emission", Color=(.12, .50, .85, 1), Strength=m_.ss(.38, .66) * .55)))
    if side == "rim":
        # lava: floating dark plates with glowing seams, slowly turning over
        g = mat("jp_deep_lava"); p = g.pos(); fv = g.n("ShaderNodeValue"); drive(fv.outputs[0], "default_value", "frame*0.0034906585"); T_ = S(g, fv.outputs[0]); q = p + g.xyz(T_.sin() * 2.4, T_.cos() * 2.4, 0); wq = q + (g.noise(q, .22, 4, .6, color=True) - (.5, .5, .5)) * 3.2; e1, e2 = g.voro(wq * (1., 1., 0.), .26, "DISTANCE_TO_EDGE"), g.voro(wq * (1., 1., 0.) + (7., 3., 0.), .85, "DISTANCE_TO_EDGE"); n = g.noise(q, .8, 6, .65); open_ = g.noise(q, .085, 3, .5).ss(.58, .70); ht = (e1.ss(.085, .0) + e2.ss(.05, .0) * .45 + open_ * n.ss(.35, .62) * .9).min(1.)
        d["lava"] = g.out(g.adds(g.bsdf(g.mix((.030, .024, .022), (.085, .070, .062), n), .75, g.bump(n - ht * .5, .20, .9)), g.shader("Emission", Color=g.ramp(ht, [(.02, (.35, .012, .0)), (.35, (1., .10, .006)), (.8, (1., .36, .05)), (1., (1., .42, .08))]), Strength=ht ** 1.7 * 1.7)))
        # the melt on the cut: slow swirls, floating crystals and blocks, a black chilled margin and skin
        g = mat("jp_deep_melt"); p, u = g.pos(), g.uv(); w = (g.noise(p, .055, 3, .5, color=True) - (.5, .5, .5)) * 26.; n, n2, n3 = g.noise(p + w, .085, 6, .62), g.noise(p + w * .6, .55, 6, .66), g.noise(p, 1.7, 5, .65); blk = g.voro(p + (g.noise(p, .5, 3, .5, color=True) - (.5, .5, .5)) * 2.2, .42, "DISTANCE_TO_EDGE").ss(.10, .22) * g.sep(g.voro(p, .42, out="Color"))[0].gt(.80); edge_ = (u.x + (n2 - .5) * .32 + (n3 - .5) * .10).ss(.03, .62); skin = (u.y + (n2 - .5) * .10).ss(.0, .10); heat = (edge_ * (.42 + (n - .33) * 1.9) * (.55 + n2 * .75) * (skin * .7 + .3) * (1 - blk * .72)).max(0.).min(1.)
        d["melt"] = g.out(g.adds(g.bsdf(g.mix((.020, .016, .015), (.075, .045, .034), n3), .7, g.bump(n2 * .5 + n3 * .3 - blk * .3, .18, .9)), g.shader("Emission", Color=g.ramp(heat, [(.0, (.10, .003, .0)), (.22, (.55, .022, .001)), (.5, (1., .13, .010)), (.78, (1., .32, .035)), (1., (1., .52, .11))]), Strength=heat ** 1.45 * 1.35)))
        # rock near the lava: black crust, red hot low down, soot and sulphur higher up
        g = mat("jp_deep_crust"); p = g.pos(); n, n2, n3 = g.noise(p, .30, 6, .65), g.noise(p, 1.6, 5, .65), g.noise(p, .13, 7, .62, 1.2); A = g.tex("dark_rock_02", p, 6.5, box=True); c = g.mix((.030, .026, .025), (.115, .080, .062), n); c = g.mix(c, g.hsv(A["col"], .5, .5, 1.7), .45, "OVERLAY"); c = g.mix(c, (.38, .27, .07), (n2.ss(.60, .70) * p.z.ss(50., 56.) * .7)); h = (p.z + (n - .5) * 5.).ln(48.6, 45.2).min(1.); seam = (1 - ((n3 - .5).abs() * 26).min(1.)) ** 3 * p.z.ln(66., 47.)
        d["crust"] = g.out(g.adds(g.bsdf(c, .85, g.bump(n * .6 + n2 * .3, .22, .95, g.nmap(A["nor"], 1.3))), g.shader("Emission", Color=g.ramp(h, [(.0, (1., .07, .004)), (1., (1., .26, .03))]), Strength=h * h * 1.2 * n2.ss(.36, .56))))
        g = mat("jp_deep_vein"); p, u = g.pos(), g.uv(); n, n2 = g.noise(p, .75, 6, .65), g.noise(p, 2.6, 5, .65); k = (n * .75 + n2 * .45 - u.y * .30).ss(.42, .70); d["vein"] = g.out(g.adds(g.bsdf((.035, .026, .023), .8, g.bump(n, .16, .9)), g.shader("Emission", Color=g.ramp(k, [(.0, (.45, .015, .0)), (.5, (1., .12, .008)), (1., (1., .30, .035))]), Strength=k ** 1.8 * 1.7 * u.y.ln(1.02, .15))))
    return d
def lamps(d, P, e, drop=.5, mm="lamp", col=(1., .70, .38)):
    for x, y, z in P: d.tube([(x, y, z + drop), (x, y, z)], .02, "iron", 4); d.box((x, y, z - .14), (.30, .30, .30), mm); d.lamp((x, y, z - .5), e, col)
def basalt(C, f):
    d = K.Deep(f, mats("in")); r = np.random.default_rng(81); cave = lambda x, z: np.maximum(np.abs(x - D.CX) - D.CW, z - D.carch(x))
    d.cavity((-84, 84, -129, -66), lambda x, z, q: 7.4 + 24. * np.sqrt(np.clip(-cave(x, z) / 9., 0, 1)), .7, amp=.5, flare=.4, seed=17)
    n = 0; W = 2.12
    def column(x0, y0, zb, zt, R, seed, back=False):
        """one jointed column: prism blocks with worn joints, five to seven sides, fanning out downwards; only sides that can be seen"""
        g = np.random.default_rng(seed); k = int(g.choice([5, 6, 6, 6, 7])); a = np.arange(k) / k * 2 * np.pi + g.uniform(0, 6) + g.normal(0, .09, k); rr = R * (1 + g.normal(0, .06, k)); hs = []; z = zt
        while z > zb: h = g.uniform(1.1, 3.0); hs.append((max(z - h, zb), z)); z -= h
        cx = lambda z: x0 * (1 + .16 * np.clip((-72 - z) / 58, 0, 1) ** 1.6) + .25 * np.sin(z / 9. + x0 * .12); V, Q, m = [], [], 0; keep = [i for i in range(k) if math.sin((a[i] + a[(i + 1) % k] + (2 * np.pi if i == k - 1 else 0)) / 2) < (.35 if not back else .75)]
        for zl, zu in hs:
            s = 1 + g.normal(0, .022); ox, oy = g.normal(0, .05, 2); j = .09; Z = [zl, zl + j, zu - j, zu]; F_ = [.93, 1., 1., .93]
            for zz, ff_ in zip(Z, F_): V.append(np.c_[cx(zz) + ox + rr * s * ff_ * np.cos(a), y0 + oy + rr * s * ff_ * np.sin(a), np.full(k, zz)])
            for q in range(3): Q += [(m + q * k + i, m + q * k + (i + 1) % k, m + (q + 1) * k + (i + 1) % k, m + (q + 1) * k + i) for i in keep]
            m += 4 * k
        T = []; zl, zu = hs[-1][0], hs[0][1]
        for zz, up, base in ((zu, 1, 3 * k), (zl, -1, m - 4 * k)): V.append(np.array([[cx(zz), y0, zz + up * g.uniform(0, .25)]])); T += [(base + i, base + (i + 1) % k, m) if up > 0 else (base + (i + 1) % k, base + i, m) for i in range(k)]; m += 1
        d.b.add(np.vstack(V), tris=T, quads=Q, mat=d.m["basalt"], rnd=g.random())
    for j in range(3):                                                                                                   # the wall
        for i in range(-41, 42):
            x = i * W + (j % 2) * W / 2 + r.normal(0, .10); y = 1.45 + j * 1.84 + .7 * fbm(np.array([x / 9.]), np.array([j * 1.]), 3, 29)[0]
            if abs(x) > 86: continue
            zt = float(D.ctop(x)) + r.uniform(-.6, 1.6) + 1.5; inside = abs(x - D.CX) < D.CW - .6; zb = float(D.carch(x)) + r.uniform(-1.8, 2.6) if inside else D.CB - 1.5
            if j == 0 and r.random() < .16: zt -= r.uniform(4, 26)                                                       # broken off, the row behind shows
            if zt - zb > 2: column(x, y, zb, zt, 1.24, 1000 + n); n += 1
            if j == 0 and inside is False and r.random() < .5: d.box((x + r.normal(0, 1), .9 + r.uniform(0, .6), D.CB + .9), (1.6, 1.4, 1.5), "basalt", r.random() * 3, bev=.12)
    for j in range(3, 14):                                                                                              # roof and sides of the cave
        for i in range(-14, 15):
            x = D.CX + i * W + (j % 2) * W / 2; y = 1.45 + j * 1.84; u = abs(x - D.CX) / (D.CW + 1.5)
            if u > 1.16: continue
            zc = float(D.carch(x)) - (j - 2) * r.uniform(.4, .9) + r.uniform(-1.4, 1.6); zb = D.CB - 1. if u > .93 - .012 * j else max(zc, D.CB + 2.); column(x, y, zb, min(zb + 7. if zb > D.CB else float(D.carch(x)) + 9, float(D.ctop(x))), 1.24, 5000 + n, True); n += 1
    m = 0
    for j in range(0, 12):                                                                                              # stepping stones: broken columns rising from the water to both walls
        for i in range(-13, 14):
            x = D.CX + i * W + (j % 2) * W / 2; y = 1.45 + j * 1.84; u = abs(x - D.CX) / D.CW; h = (u - .52) * 9.5 + r.normal(0, .5) + 1.2 * fbm(np.array([x / 4.]), np.array([y / 4.]), 3, 31)[0]
            if .5 < u < .97 and h > .25: column(x, y, D.CB - 1.5, D.CB + h, 1.22, 9000 + m, True); m += 1; h < 2.6 and r.random() < .10 and d.man(x, y, D.CB + h + .05)
    WL = D.CB + 1.35; d.water(WL, "water", (.5, 30.)); print("[jp] basalt columns", n, "stones", m)
    for x, y, a, c in ((-14, 5.5, .3, "blue"), (-3, 9.5, -.4, "white"), (4, 4.2, .1, "blue"), (-9, 16., .9, "white")):   # rowing boats
        t, s = np.linspace(-1, 1, 13), np.linspace(-1.4, 1.4, 7); hw = .72 * np.clip(1 - np.abs(np.where(t < 0, t * .82, t)) ** 2.8, 0, 1) ** .6 + .03; P = np.stack([np.stack([np.full(7, 2.1 * q), w * np.sin(s), .62 - .62 * np.cos(s) + .25 * max(q, 0) ** 3], 1) for q, w in zip(t, hw)]); ca, sa = math.cos(a), math.sin(a); P = np.stack([x + P[..., 0] * ca - P[..., 1] * sa, y + P[..., 0] * sa + P[..., 1] * ca, WL - .22 + P[..., 2]], -1); d.b.grid(P, d.m[c], smooth=False); d.man(x - .5 * ca, y - .5 * sa, WL + .08, math.degrees(a) + 90); d.man(x + .7 * ca, y + .7 * sa, WL + .08, math.degrees(a) - 90); d.box((x + 1.7 * ca, y + 1.7 * sa, WL + .85), (.2, .2, .28), "lamp")
        [d.tube([(x, y, WL + .5), (x - s_ * 1.8 * sa, y + s_ * 1.8 * ca, WL)], .03, "wood", 4) for s_ in (-1, 1)]
    X, Y, Z = D.CX, 21.5, WL - .1; d.box((X, Y + 1, Z + .5), (9., 6., 1.6), "stone", bev=.2); [d.cyl((X + s * 2.1, Y - 1.4, Z + 1.2), (X + s * 1.95, Y - 1.4, Z + 6.2), .25, .22, "red", 14) for s in (-1, 1)]; d.box((X, Y - 1.4, Z + 6.4), (6.4, .5, .42), "red", bev=.05); d.box((X, Y - 1.4, Z + 6.75), (7., .62, .26), "dark", bev=.05); d.box((X, Y - 1.4, Z + 5.2), (4.7, .3, .32), "red"); d.box((X, Y + 2., Z + 2.6), (3., 2.4, 2.6), "wood", bev=.05); d.box((X, Y + 2., Z + 4.2), (4.2, 3.6, .35), "dark", bev=.1); [d.box((X + s * 3.4, Y - 1.2, Z + 2.1), (.6, .6, 1.7), "stone", bev=.08) for s in (-1, 1)]; [d.box((X + s * 3.4, Y - 1.2, Z + 3.1), (.42, .42, .42), "lamp") for s in (-1, 1)]
    [d.lamp(p, e, c, 1.2) for p, e, c in (((X, 19., Z + 9.), 4200, (1., .74, .46)), ((X - 14, 9., Z + 5.), 2600, (1., .72, .42)), ((X + 13, 9., Z + 5.), 2600, (1., .72, .42)), ((X, 8., Z + 1.2), 900, (.40, .92, .86)), ((X, 15., Z + 24.), 2600, (.62, .85, 1.)))]
    return d.out("jp_deep_basalt", C["MAIN"], "jp", {"stand": 3, "talk": 2}, 81)
def tunnel(C, f):
    d = K.Deep(f, mats("out")); r = np.random.default_rng(82); P_ = D.tunnel_parts
    def dep(x, z, q):
        p = P_(x, z); a = lambda k, v: np.where(p[k] < .1, v, 0) * ss(.25, -.35, p[k]); return np.maximum.reduce([a("tunnel", 10.6), a("shaft", 5.), a("hole", 3.), 32. * np.sqrt(np.clip(-p["tube"] / 8.5, 0, 1)), 13. * np.sqrt(np.clip(-p["side"] / 3.5, 0, 1)), 16. * np.sqrt(np.clip(-p["low"] / 3.8, 0, 1)), 0 * x + 1.2])
    d.cavity((-84, 84, -116, -4), dep, .6, amp=.30, flare=.4, seed=19)
    # ---- running tunnel: ring segments, slab track, walkway, cables, lights
    z0 = -50.6; t = np.linspace(-.18 * np.pi, .62 * np.pi, 22); X = np.linspace(-81.5, 81.5, 103); yc, zc, R = 5.4, -46.6, 5.0; Y, Z = yc + R * np.cos(t), zc + R * .98 * np.sin(t); al = np.r_[0, np.cumsum(np.hypot(np.diff(Y), np.diff(Z)))]
    d.b.grid(np.stack(np.broadcast_arrays(X[:, None], Y[None], Z[None]), -1), d.m["lining"], np.stack(np.broadcast_arrays(X[:, None], al[None]), -1), smooth=False, flip=True)
    B = lambda c, s, m_, **k: d.box(c, s, m_, **k); B((0, 5.2, z0 + .35), (163, 9.4, .9), "conc"); B((0, 9.3, z0 + 1.3), (163, 1.3, 1.2), "conc"); B((0, 1.35, z0 + 1.0), (163, 1.1, .7), "conc"); [B((0, y + o, z0 + .92), (163, .09, .17), "iron") for y in (3.9, 7.3) for o in (-.72, .72)]; [B((x, y, z0 + .84), (.5, 2.3, .10), "stone") for x in np.arange(-80, 81, 2.4) for y in (3.9, 7.3)]
    [d.tube([(x, 9.95, z0 + 2.6 + .28 * k + .05 * math.sin(x * .7)) for x in np.arange(-81, 81.5, 1.5)], .05, m_, 5) for k, m_ in enumerate(("dark", "dark", "yellow", "iron", "dark"))]; [B((x, 9.9, z0 + 3.1), (.1, .3, 1.7), "iron") for x in np.arange(-80, 81, 5.)]; [d.tube([(x, y, z0 + 6.9 + .16 * math.cos(x / 12.5 * np.pi)) for x in np.arange(-81, 81.5, 2.5)], .02, "iron", 4) for y in (3.9, 7.3)]; [d.tube([(x, y, z0 + 6.4) for x in (-81, 81)], .02, "iron", 4) for y in (3.9, 7.3)]; [B((x, 5.6, z0 + 7.8), (.14, 5.4, .14), "iron") or [B((x, y, z0 + 7.2), (.10, .10, 1.2), "iron") for y in (3.9, 7.3)] for x in np.arange(-75, 76, 12.5)]
    [B((x, 9.6, z0 + 5.6), (3.2, .16, .16), "tube") for x in np.arange(-78, 79, 6.5)]; [d.lamp((x, 7.6, z0 + 6.4), 950, (.88, .95, 1.), .9) for x in np.arange(-66, 67, 22.)]; [B((x, 10.1, z0 + 3.2), (.9, .12, .42), "green") for x in (-58, -8, 42)]; [d.tube([(x, .95, z0 + 1.35 + h) for x in (-81, 81)], .035, "yellow", 5) for h in (.55, 1.05)]; [B((x, .95, z0 + 1.85), (.06, .06, 1.1), "yellow") for x in np.arange(-80, 81, 2.5)]; [d.man(x, 1.4, z0 + 1.36) for x in (-61, -59.4, -27, 21, 22.6, 24, 66)]
    # ---- ventilation shaft with stairs, fan, pipes
    for k, z in enumerate(np.arange(-41, -7, 3.1)): s = 1 if k % 2 else -1; B((-36.3, 4.2, z), (5.0, 1.1, .12), "iron"); a_ = [(-36.3 - s * 1.9, 3.1, z), (-36.3 + s * 1.9, 3.1, z + 3.1)]; [B((a_[0][0] + (a_[1][0] - a_[0][0]) * (i + .5) / 11, 3.1, z + 3.1 * (i + .5) / 11), (.42, .95, .06), "iron") for i in range(11)]; d.tube([(p[0], 2.6, p[2] + 1.) for p in a_], .03, "yellow", 5); B((-36.3 + s * 2.2, 4.8, z + 2.), (.16, .16, .9), "tube")
    [d.tube([(x, 4.9, z) for z in (-42, -6)], w, m_, 9) for x, w, m_ in ((-38.4, .28, "iron"), (-37.8, .18, "yellow"), (-34.4, .22, "stone"))]; [d.lamp((-36.3, 2.4, z), 330, (.88, .95, 1.)) for z in (-36, -25, -13)]; [d.man(-36.3 + s, 4.1, z + .06) for s, z in ((.6, -34.8), (-.8, -22.4), (.2, -13.1))]
    # ---- survey hole: ladder and ropes from the walkway into the lava tube
    [B((11.5 + k * .3, 1.9, -67.), (.07, .07, 36.), "iron") for k in (-1, 1)]; [B((11.5, 1.9, z), (.6, .05, .05), "iron") for z in np.arange(-84.5, -50, .45)]; d.tube([(12.1, 1.5, z) for z in (-50, -101)], .025, "yellow", 4); [d.lamp((11.5, 1.3, z), 160, (.88, .95, 1.)) for z in (-58, -72)]; [B((10.7, 2.4, z), (.18, .18, .5), "tube") for z in (-55, -62, -69, -76)]
    # ---- lava tube: benches of old flow levels, frozen drips, ice pillars on a floor of ice, walkway, explorers
    d.drips(150, r, (-26, 44), (1.8, 24), "lava", (.4, 2.6), .08); d.rocks(46, r, (-28, 46), (1.6, 22), "lava", (.6, 2.6))
    for y0, zb in ((1.0, -97.2), (1.2, -94.6), (1.5, -91.8)):
        for s in (-1, 1): xs = np.linspace(8 + s * 25, 8 + s * 40, 22); xs = [x for x in xs if d.at(x, zb) > 1.6]; len(xs) > 3 and d.tube([(x, min(d.at(x, zb), 9.) - .2 + .15 * math.sin(x * 2), zb + .15 * math.sin(x)) for x in xs], .42, "lava", 7)
    zi = -101.6; d.water(zi, "ice", (.6, 30.)); d.drips(70, r, (-18, 34), (2.5, 22), "ice", (1.2, 6.5), 1.)
    for _ in range(64):
        x, y = r.uniform(-18, 33), r.uniform(2.4, 20); q = d.floor(x, y)
        if q is None: continue
        h, t = .5 + 6.5 * r.random() ** 3.2, np.linspace(0, 1, 13); d.tube(np.c_[x + .1 * np.sin(t * 7), 0 * t + y, zi - .2 + h * t], np.maximum((.20 + .10 * h) * (.35 + .65 * (1 - t) ** 1.8) * (1 - t ** 8) * (1 + .20 * np.sin(t * 17 + x) + .1 * np.sin(t * 41 + y)), .03), "ice", 11)
    xs = np.arange(-22, 40, .55); wy = lambda x: 5.4 + 1.6 * math.sin(x / 8.); [B((x, wy(x), zi + .75), (.48, 1.9, .10), "wood", rz=.2 * math.cos(x / 8.)) for x in xs]; [d.tube([(x, wy(x) + s * .9, zi + 1.75) for x in xs[::3]], .04, "wood", 5) for s in (-1, 1)]; [B((x, wy(x) + s * .9, zi + 1.2), (.09, .09, 1.2), "wood") for x in xs[::5] for s in (-1, 1)]; [d.man(x, wy(x), zi + .82) for x in (-17, -13.4, -12.2, -4, 2.6, 3.8, 9.4, 17, 18.2, 24, 31)]
    [d.lamp(p, e, c, 1.) for p, e, c in (((-12, 7, -90.5), 3600, (1., .74, .44)), ((9, 10, -87.), 4600, (.70, .88, 1.)), ((29, 7, -90.5), 3600, (1., .74, .44)), ((8, 20, -96.), 4200, (.34, .72, 1.)), ((-52, 3.4, -85), 1100, (1., .70, .40)), ((58, 4., -99.6), 1500, (.40, .78, 1.)))]; d.drips(24, r, (-62, -42), (1.4, 8), "lava", (.4, 1.6), .3); d.drips(30, r, (44, 70), (1.4, 10), "ice", (.6, 3.), 1.); [d.man(x, 2.6, d.floor(x, 2.6)) for x in (-55, -50, 54, 61) if d.floor(x, 2.6) is not None]
    [lamps(d, [(x, wy(x) + 1.6, zi + 3.4)], 260, 2.) for x in (-19, 0, 21, 36)]
    # ---- the train: eight cars, runs through every 360 frames, waits behind the rock in between
    import rail; steel, dark = flat("jp_deep_steel", (.42, .42, .43), .3, Metallic=1.), d.mats["dark"]; tm = rail.m_train(); hl = mat("jp_headlight"); hl.out(hl.shader("Emission", Color=(1., .93, .8, 1), Strength=hl.night(40., 220.))); me = []
    for nose in (False, True): b = Build(); k, s_ = rail.car(b, nose); o = b.out("jp_deepcar_" + ("nose" if nose else "mid"), [tm, dark, steel, hl.m], None, attrs=dict(nose=k, shield=s_)); me.append(o.data); bpy.data.objects.remove(o)
    e = bpy.data.objects.new("jp_deep_train", None); C["MAIN"].objects.link(e); M = d.M.copy(); M[:3, 3] = d.world((0, 3.9, z0 + .66)); u = M[:3, 0]; Rz = math.atan2(-u[0], u[1])
    for k in range(8): o = bpy.data.objects.new(f"jp_deep_train_car{k}", me[1 if k in (0, 7) else 0]); C["MAIN"].objects.link(o); o.parent = e; o.location = (0, -25. * k, 0); o.rotation_euler = (0, 0, math.pi if k == 7 else 0)
    e.rotation_euler = (0, 0, Rz); run = "min(2.5*((frame+40)%360)-98,310)"
    for i in range(2): dv = e.driver_add("location", i).driver; dv.type = "SCRIPTED"; dv.expression = f"{M[i, 3]:.5f}+({u[i]:.6f})*{run}"
    e.location[2] = M[2, 3]; return d.out("jp_deep_tunnel", C["MAIN"], "jp", {"stand": 3, "talk": 2}, 82)
def magma(C, f):
    d = K.Deep(f, mats("rim")); r = np.random.default_rng(83)
    def dep(x, z, q): p = D.magma_parts(x, z); return np.maximum.reduce([24. * np.sqrt(np.clip(-p["room"] / 9., 0, 1)), 2.6 * ss(.1, -.5, p["vein"]), 1.1 * ss(.2, -.7, p["flow"])])
    d.cavity((-80, 78, -62, 66), dep, .7, "crust", amp=.9, flare=.5, seed=23, collar=3.2); d.water(D.LK, "lava", (1.1, 26.), .8)
    for P, w in D.VEINS:                                                                                                  # molten rock standing in the cracks
        q = spline(np.array([(x, 0, z) for x, z in P], float), 400)[:, [0, 2]]; q = q[D.magma_parts(*q.T)["room"] > -.9]; q = q[np.linspace(0, len(q) - 1, 46).astype(int)]; t = np.linspace(0, 1, 46); ww = w * (1 - .85 * t) * 1.05; tx = np.gradient(q, axis=0); tx /= np.linalg.norm(tx, axis=1, keepdims=True); nn = np.stack([-tx[:, 1], tx[:, 0]], 1); a = np.linspace(-1, 1, 7); d.b.grid(np.stack([q[:, None, 0] + nn[:, None, 0] * a * ww[:, None], np.broadcast_to(1.5 + .25 * np.sin(t * 40)[:, None] + .5 * a[None] ** 2, (46, 7)), q[:, None, 1] + nn[:, None, 1] * a * ww[:, None]], -1), d.m["vein"], np.stack(np.broadcast_arrays(a[None], t[:, None]), -1), smooth=False); d.b.grid(np.stack([q[:, None, 0] + nn[:, None, 0] * a * ww[:, None], np.broadcast_to(1.52 + .25 * np.sin(t * 40)[:, None] + .5 * a[None] ** 2, (46, 7)), q[:, None, 1] + nn[:, None, 1] * a * ww[:, None]], -1), d.m["vein"], np.stack(np.broadcast_arrays(a[None], t[:, None]), -1), smooth=False, flip=True)
    # ---- the melt, cut open below its lake: hot in the middle, chilled black at the walls, with sunken blocks
    xs, zs = np.arange(-64, 64.1, .6), np.r_[np.arange(-27, D.LK - .3, .5), D.LK]; X, Z = np.meshgrid(xs, zs, indexing="ij"); R_ = D.magma_parts(X, Z)["room"]; Y = 1.15 + .22 * fbm(X / 5., Z / 4., 4, 48) + .10 * fbm(X / 1.1, Z / .9, 3, 49); k = np.arange(X.size).reshape(X.shape); Q = np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1).reshape(-1, 4); Q = Q[(R_.ravel()[Q] < 1.2).all(1)]
    d.b.add(np.stack([X, Y, Z], -1).reshape(-1, 3), quads=Q, mat=d.m["melt"], uv=np.stack([np.clip(-R_ / 7., 0, 1), (D.LK - Z) / 16.], -1).reshape(-1, 2), smooth=True)
    q = spline(np.array([(x, 0, z) for x, z in D.FLOW], float), 400)[:, [0, 2]]; q = q[D.magma_parts(*q.T)["room"] > -.5]; q = q[np.linspace(0, len(q) - 1, 90).astype(int)]; t = np.linspace(0, 1, 90); ww = np.interp(t, [0, .1, .8, 1], [2.1, 1.8, .9, .3]) * (1 + .12 * np.sin(t * 31)); a = np.linspace(-1, 1, 9); d.b.grid(np.stack([q[:, None, 0] + a[None] * ww[:, None], 1.05 + .3 * a[None] ** 2 + .12 * fbm(np.broadcast_to(a[None] * 2, (90, 9)), np.broadcast_to(t[:, None] * 26, (90, 9)), 4, 47), np.broadcast_to(q[:, None, 1], (90, 9))], -1), d.m["vein"], np.stack(np.broadcast_arrays(a[None], t[:, None] * .6), -1), smooth=False)
    d.drips(150, r, (-46, 46), (1.5, 18), "crust", (.5, 4.4), 0.)
    for _ in range(120): x, y = r.uniform(-48, 48), r.uniform(1.6, 17); d.at(x, D.LK + .5) > y + 1 and d.box((x, y, D.LK + .05), (r.uniform(.8, 3.), r.uniform(.8, 2.4), r.uniform(.3, .9)), "crust", r.random() * 3, bev=.15)      # rafts of cooled crust
    [d.lamp(p, e, c, 1.6) for p, e, c in (((-36, 8., D.LK + 2.6), 5200, (1., .30, .06)), ((36, 8., D.LK + 2.6), 5200, (1., .30, .06)), ((-12, 7., D.LK + 2.6), 4200, (1., .30, .06)), ((2, 11., D.LK + 2.8), 5600, (1., .36, .08)), ((14, 7., D.LK + 2.6), 4200, (1., .30, .06)), ((6.4, -1.4, -26), 1500, (1., .28, .05)), ((0., -9., -13.), 5200, (1., .28, .05)), ((-20, -5.5, 3), 5200, (1., .28, .05)), ((20, -5.5, 3), 5200, (1., .28, .05)), ((0, -6., 15), 4200, (1., .30, .06)))]
    return d.out("jp_deep_magma", C["MAIN"], "jp", None, 83)
def build(C): F = {f["kind"]: f for f in D.DEEP}; basalt(C, F["basalt"]); tunnel(C, F["tunnel"]); magma(C, F["magma"])
