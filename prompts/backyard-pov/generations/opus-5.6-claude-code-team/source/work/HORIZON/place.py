# executed inside build.py: WHAT stands WHERE. world metres. S face looks toward -Y (toward his yard for the houses behind).
def std_win(n, L_, z, w, h, rng, kind="dh", **o): return [(L_ * (i + .5) / n + rng.uniform(-.35, .35), z, w * rng.choice((1, 1, .8)), h, kind, dict(o)) for i in range(n)]
def paint(wallc, roofc, kind, trim=(.62, .61, .57), frame=None, shut=(.05, .06, .06), moss=0, brick="brick", gut=None, tag="", dirt=.35, streak=.35):
    f = Mat("trim_" + tag, trim, .5, .4); f.set("Base Color", f.mul((*trim, 1), f.gray(f.ramp(f.noise(1.4, 5, f.pos(1, 1, .3)), .35, .75, 1.04, .72))))
    return dict(wall=siding("wall_" + tag, wallc, dirt), roof=roofm("roof_" + tag, roofc, kind, moss, streak), trim=f.done(), soffit=Mat("soffit_" + tag, tuple(c * .92 for c in trim), .7, .2).done(), frame=Mat("frame_" + tag, frame or (.64, .64, .62), .4, .45).done(), shutter=Mat("shut_" + tag, shut, .55, .4).done(), gutter=Mat("gut_" + tag, gut or trim, .45, .45).done(), brick=MT[brick])
HOUSES = []
def add(tag, x, y, rz, cfg, pal, seed):
    me = from_mb("house_" + tag, B.house(cfg, seed), paint(tag=tag, **pal)); put(me, C_H, "HORIZON_house_" + tag, Matrix.Translation((x, y, gz(x, y) + cfg.get("lift", 0))) @ Matrix.Rotation(math.radians(rz), 4, "Z")); HOUSES.append((x, y)); return me
r = random.Random(3)
# C2, straight behind: two-storey garrison colonial, old warm-grey clapboard, weathered 3-tab roof, lean-to family room
def x_c2(m, g, i):
    B.flue(m, 1.9, 1.3, 6.9, .8); B.pipe(m, -2.6, -1.2, 6.92, .32); B.pipe(m, -3.3, -2.3, 6.35, .28); B.dish(m, 5.55, -4.15, 5.35, -2.3); B.turtle(m, 0.2, -1.0, 7.03, .5, 1); B.turtle(m, 4.1, -1.0, 7.03, .5, 1); B.pipe(m, 3.2, -5.4, 2.98, .25); m.box(-1.02, -.86, -4.0, -3.9, 2.25, 2.5, "metal")
add("C2", 3.4, 36.2, -3.0, dict(blocks=[dict(rect=(-5.8, 5.8, -3.9, 3.9), ze=5.55, roof=("gable", .52, "x"), style="lap", win=dict(S=[(1.55, 3.62, .92, 1.28, "dh", {}), (4.0, 3.62, .92, 1.28, "dh", {}), (6.25, 4.02, .62, .80, "dh", dict(inside="blind")), (9.0, 3.62, 1.62, 1.28, "sl", {}), (2.4, .52, 1.82, 2.03, "door", dict(inside="dark"))], E=[(2.2, 3.62, .9, 1.25), (5.7, 3.62, .9, 1.25), (4, 1.2, .9, 1.25)], W=[(2.4, 3.62, .9, 1.25), (5.2, 1.2, .9, 1.25)], N=[(2, 3.6, .9, 1.25), (6, 3.6, .9, 1.25), (9.5, 3.6, .9, 1.25)])),
    dict(rect=(.9, 5.5, -7.4, -3.9), ze=2.50, roof=("shed", .17), style="lap", skip="N", win=dict(S=[(1.25, 1.25, .95, 1.15, "dh", {}), (3.3, 1.25, 1.5, 1.15, "sl", {})], W=[(1.7, 1.25, .9, 1.15)]))], extra=x_c2), dict(wallc=(.40, .375, .315), roofc=(.165, .155, .15), kind="b", moss=.25, streak=.5), 21)
# C3, behind his shed: brick ranch, hipped brown roof, TV aerial nobody took down
def x_c3(m, g, i): B.chimney(m, -2.4, .9, 3.9, 5.75, .95, .62, g); B.aerial(m, 3.6, .4, 4.75, 2.2); B.pipe(m, 1.2, -1.6, 4.2, .3); B.pipe(m, 4.3, -2.0, 4.0, .3); B.turtle(m, -.4, -1.3, 4.3, .4, 1); B.flue(m, 5.1, 1.2, 4.3)
add("C3", 19.2, 37.4, 4.5, dict(blocks=[dict(rect=(-7.6, 7.6, -4.5, 4.5), ze=2.85, roof=("hip", .43), style="brick", win=dict(S=[(1.8, 1.0, 1.3, 1.1, "sl", {}), (5.1, 1.45, .7, .7, "sl", {}), (8.2, .45, 1.82, 2.0, "door", {}), (12.2, 1.0, 1.5, 1.1, "sl", {})], W=[(3, 1, 1.2, 1.1, "sl", {})], E=[(5, 1, 1.2, 1.1, "sl", {})]))], extra=x_c3), dict(wallc=(.4, .3, .2), roofc=(.17, .115, .08), kind="a", brick="brick2", trim=(.50, .46, .38), streak=.3), 22)
# C1, behind left, mostly behind trees: gable end toward us, stucco and boards, tall chimney
def x_c1(m, g, i): B.chimney(m, 4.95, 1.0, -.2, 9.1, 1.25, .62, g); B.pipe(m, -1.6, -2.0, 7.35, .3); B.pipe(m, -2.2, 1.5, 7.0, .3)
add("C1", -20.0, 36.0, 7, dict(blocks=[dict(rect=(-4.6, 4.6, -5.6, 5.6), ze=5.5, roof=("gable", .62, "y"), style=dict(S="stucco", W="stucco", E="stucco", N="stucco"), win=dict(S=[(2.1, 3.5, 1.0, 1.35, "dh", dict(grid=True)), (6.9, 3.5, 1.0, 1.35, "dh", dict(grid=True)), (4.6, 6.05, .7, .95, "dh", {}), (2.4, 1.0, 1.8, 1.4, "sl", {})], E=[(3, 3.5, .9, 1.2)], W=[(3, 3.5, .9, 1.2), (7, 3.5, .9, 1.2)]))], extra=x_c1), dict(wallc=(.4, .3, .2), roofc=(.085, .085, .092), kind="a", trim=(.13, .085, .055), frame=(.60, .59, .55), streak=.25), 23)
# B, next door on the right: two storeys of tired pale aluminium siding, sunlit; sunroom, solar panels, satellite dish
def x_b(m, g, i):
    p = .46; k = math.hypot(1, p); q, e = 1 / k, p / k; y = 3.9; zt = 5.4 + .10 + p * (5.0 - y) + .01; B.pv(m, (3.1, y, zt), (-1, 0, 0), (0, -q, e), (0, e, q), 5, 2); B.pv(m, (-2.35, y - .0, zt), (-1, 0, 0), (0, -q, e), (0, e, q), 2, 1)
    B.flue(m, 4.6, 1.9, 6.95); B.pipe(m, -4.6, 1.6, 7.05, .35); B.pipe(m, 4.1, 3.0, 6.45, .3); B.dish(m, -6.0, 5.2, 5.25, 2.6); B.turtle(m, -.2, 1.0, 7.35, .4, 1); m.box(4.55, 5.35, 5.02, 5.6, 1.55, 2.0, "pvc"); m.tube([(-6.28, 3.6, .4), (-6.28, 3.6, 5.2)], .02, "pvc", 5)
add("B", 19.6, 6.8, 88.3, dict(blocks=[dict(rect=(-6.2, 6.2, -5.0, 5.0), ze=5.4, roof=("gable", .46, "x"), style="alum", win=dict(N=[(1.7, 3.5, .92, 1.3, "dh", dict(shut=1)), (4.5, 3.5, .92, 1.3, "dh", dict(shut=1)), (6.9, 3.95, .6, .85, "dh", dict(inside="blind")), (10.3, 3.5, 1.65, 1.3, "sl", {}), (2.0, 1.0, 1.4, 1.2, "sl", {}), (11.2, 1.25, .9, 1.0, "dh", {})], W=[(2.6, 3.5, .92, 1.3, "dh", {}), (7.6, 3.5, .92, 1.3, "dh", {}), (3.2, 1.2, .9, 1.25, "dh", {})], S=std_win(4, 12.4, 3.5, .9, 1.3, r))),
    dict(rect=(-1.6, 3.2, 5.0, 8.4), ze=2.55, roof=("gable", .36, "y", .35), style="alum", skip="S", down=False, win=dict(N=[(.95, .85, 1.25, 1.45, "sl", dict(inside="dark")), (2.4, .85, 1.25, 1.45, "sl", dict(inside="dark")), (3.85, .85, 1.25, 1.45, "sl", dict(inside="half"))], W=[(.9, .85, 1.25, 1.45, "sl", {}), (2.4, .85, 1.25, 1.45, "sl", {})]))], extra=x_b), dict(wallc=(.50, .52, .455), roofc=(.125, .10, .085), kind="a", shut=(.045, .075, .06), streak=.4, dirt=.42), 24)
# A, next door on the left: low brick ranch, gable toward the side yard, chimney
def x_a(m, g, i): B.chimney(m, 1.8, -.4, 3.9, 6.2, .95, .62, g); B.pipe(m, 4.2, 1.2, 4.35, .3); B.flue(m, -1.6, 1.4, 4.3); B.turtle(m, 3.0, 1.1, 4.45, .4, 1)
add("A", -17.6, -6.8, 1.2, dict(blocks=[dict(rect=(-6.4, 6.4, -4.4, 4.4), ze=2.95, roof=("gable", .42, "x"), style=dict(E="brick", W="wide", S="brick", N="brick"), win=dict(N=[(2.2, 1, 1.5, 1.2, "sl", {}), (6, .45, 1.8, 2.0, "door", {}), (10.2, 1, 1.3, 1.1, "sl", {})], E=[(3, 1.1, 1.0, 1.1, "dh", {}), (6.4, 1.1, .7, .9, "dh", {})]))], extra=x_a), dict(wallc=(.34, .33, .28), roofc=(.21, .195, .18), kind="b", moss=.3, streak=.55), 25)
# the rest of the block and the next streets, from a parameter roll
def roll(tag, x, y, rz, seed, two=None):
    g = random.Random(seed); two = (g.random() < .6) if two is None else two; w, d = g.uniform(10.5, 14.5), g.uniform(7.6, 9.6); ze = 5.5 if two else 2.85; st = g.choice(["lap", "alum", "wide", "brick", "stucco"]); pit = g.uniform(.38, .62); W = {}
    for k in "SNEW":
        l = w if k in "SN" else d; n = max(1, int(l / 3)); W[k] = std_win(n, l, 1.0, .95, 1.25, g) + (std_win(n, l, 3.55, .95, 1.25, g) if two else [])
    def ex(m, q, i):
        B.pipe(m, w * .2, -d * .2, i[0]["zr"] - pit * d * .2 + .05, .3); B.flue(m, -w * .3, d * .12, i[0]["zr"] - pit * d * .12 + .05)
        if q.random() < .6: B.chimney(m, w * g.uniform(-.35, .35), d * .1, ze + .4, i[0]["zr"] + .75, .9, .6, q)
    rf = ("hip", pit) if g.random() < .3 else ("gable", pit, "x" if g.random() < .72 else "y"); bl = [dict(rect=(-w / 2, w / 2, -d / 2, d / 2), ze=ze, roof=rf, style=st, win=W)]
    if g.random() < .6: q = g.uniform(3.5, 5); s = g.choice((-1, 1)); bl.append(dict(rect=(min(s * w / 2, s * (w / 2 + q)), max(s * w / 2, s * (w / 2 + q)), -d / 2 + .8, d / 2 - 1.2), ze=2.6, roof=("gable", pit * .9, "x"), style=st if st != "brick" else "wide", win={}))
    c = g.choice([(.44, .43, .38), (.17, .22, .27), (.36, .28, .19), (.55, .54, .51), (.22, .25, .19), (.42, .36, .22), (.27, .12, .09)]); ro = g.choice([(.10, .10, .105), (.19, .18, .17), (.16, .11, .08), (.13, .09, .075), (.12, .13, .12)])
    add(tag, x, y, rz, dict(blocks=bl, extra=ex), dict(wallc=c, roofc=ro, kind=g.choice("ab"), brick=g.choice(("brick", "brick2")), moss=g.choice((0, .2)), trim=g.choice([(.62, .61, .57), (.55, .52, .44), (.2, .16, .13)])), seed)
for a in (("B4", 19.0, -9.5, 2, 81, False), ("B2", 37.5, -5.5, 1, 32), ("A2", -34.5, -7.5, -2, 34), ("C4", 36.0, 38.5, -3, 43), ("C0", -37.5, 37.0, 3, 45), ("D1", -29, 66.5, 178, 51), ("D2", -11.5, 69, 181, 52), ("D3", 7.0, 66.0, 184, 58), ("D4", 25.0, 68.5, 179, 54), ("D5", 43.5, 67, 176, 55), ("E1", -24, -38, 2, 61), ("E2", -4, -40, -1, 62), ("E3", 15, -37.5, 3, 63), ("B3", 52, -6, 2, 71), ("C5", 53, 36, 0, 72)): roll(*a)
lap('houses')
# ------------------------------------------------------------------ trees. (species, x, y, scale)
T = [("spruce", -9.0, 27.6, .70), ("locust", -15.8, 21.8, .80), ("oak", -23.5, 27.0, .92), ("maple", -6.5, 47.0, 1.02), ("birch", -12.2, 30.5, .82), ("young", -2.1, 23.6, .72), ("pear", 10.7, 30.2, .84), ("plum", 11.6, 21.9, .90), ("maple", 27.0, 25.5, 1.02), ("birch", 17.8, 21.6, .86),
     ("oak", 28.5, 9.5, 1.05), ("young", 10.6, 13.0, .80), ("spruce", 33.5, 18.0, .90), ("snag", 24.2, 16.0, .92), ("pear", 27.2, -3.0, .95), ("locust", 13.4, -3.6, .62), ("maple", -5.2, -14.2, .93), ("oak", 9.8, -17.0, .98), ("oak", 1.0, -33.0, 1.05), ("spruce", 23.5, -16, .9), ("birch", -12.0, -13.6, .95),
     ("maple", -18.0, 8.2, .82), ("oak", -25.5, 11.0, .88), ("oak", -28.5, 5.0, 1.0), ("young", -12.4, 2.6, .8), ("plum", -10.9, 20.4, .78), ("locust", 13.0, 47.5, .95), ("oak", 29.5, 47.0, .95), ("spruce", -27, 44, 1.0), ("snag", -33, 24, 1.0), ("maple", 41, 27, 1.0), ("spruce", 41, 9, 1.05), ("pear", -3.6, 56.5, 1.0), ("maple", 19, 57, .95), ("birch", 8.2, 57.5, 1.0)]
for n, x, y, s in T: plant(n, x, y, s)
y = 9.6; k = 0                                                  # overgrown arborvitae row behind the left fence, one missing
while y < 16.2:
    if k != 4: plant(f"arbor{(k * 2 + k // 3) % 3}", -9.35 + rnd.uniform(-.22, .22), y, rnd.uniform(.70, 1.06), tilt=.07)
    y += rnd.uniform(.70, 1.12); k += 1
for n, x, y, s in (("plum", 10.2, 4.6, .52), ("young", 9.6, 17.9, .36), ("arbor1", 9.35, 9.4, .74), ("arbor0", 9.5, 10.3, .66)): plant(n, x, y, s)
H_ = dict(maple=14.3, oak=12.5, locust=11.8, birch=11.4, pear=10.5, plum=5.6, young=8.1, snag=10.9, spruce=15.3, pine=17.5, arbor0=3.5, arbor1=3.1, arbor2=3.8)
for e in C_T.objects:                                           # LIGHT's rule: nothing above 28 deg between 10 and 55 deg left of +Y, seen from the house wall .. y = 9
    n = e.instance_collection.name.replace("HORIZON_tree_", ""); w = 0
    for px in np.linspace(-6, 6, 9):
        for py in (0, 3, 6, 9):
            dx, dy = e.location.x - px, e.location.y - py; az = math.degrees(math.atan2(-dx, dy))
            if 10 < az < 55: w = max(w, math.degrees(math.atan2(H_[n] * e.scale.z + e.location.z - 1.5, math.hypot(dx, dy))))
    if w > 27: print(f"SUN CHECK {e.name}: top at {w:.1f} deg")
lap('near trees'); m_, n_ = 0, 0; far = random.Random(11); pts = [(o.location.x, o.location.y) for o in C_T.objects] + [(a, b) for a, b in HOUSES]
GR = {}; [GR.setdefault((int(p // 9), int(q // 9)), []).append((p, q)) for p, q in pts]
for i in range(9000):
    R = 40 + 210 * far.random() ** .8; a = far.uniform(0, 6.2832); x, y = R * math.cos(a), R * math.sin(a) + 8
    if 48.5 < y < 53 or -23 < y < -14 or (abs(x) < 26 and -26 < y < 46) or abs(y - 100) < 4 or abs(x - 70) < 4: continue
    md = 6.5 if R < 100 else 9; cx, cy = int(x // 9), int(y // 9)
    if any((x - p) ** 2 + (y - q) ** 2 < md * md for i_ in (-1, 0, 1) for j_ in (-1, 0, 1) for p, q in GR.get((cx + i_, cy + j_), ())) or any((x - p) ** 2 + (y - q) ** 2 < 81 for p, q in HOUSES): continue
    n = far.choices(("maple", "oak", "spruce", "pine", "locust", "birch", "pear", "snag"), (6, 6, 2.2, 2, 2, 1, 1, .5))[0]; s = far.uniform(.72, 1.18); GR.setdefault((cx, cy), []).append((x, y)); o = put(LOD[n], C_F, f"HORIZON_far{n_}", Matrix.Translation((x, y, gz(x, y) - .1)) @ Matrix.Rotation(far.uniform(0, 6.28), 4, "Z") @ Matrix.Diagonal((s, s, s * far.uniform(.9, 1.1), 1))); n_ += 1
print("far trees", n_); lap("far")
# ------------------------------------------------------------------ ground, streets, hill
def gridmesh(name, f, nu, nv, mat, col=C_F):
    v = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; q = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; return put(mesh(name, v, q, np.zeros((0, 3), "i4"), [mat], 0, 0), col, "HORIZON_" + name)
xs = [-300, -200, -130, -90, -65, -45, -30, -22, -16, -12, -8.12, -3, 3, 8.12, 12, 16, 22, 30, 45, 65, 90, 130, 200, 300]; ys = [-300, -200, -130, -90, -60, -40, -28, -20, -14, -9.3, -4, 2, 8, 13, 17.12, 22, 28, 36, 46, 58, 75, 100, 140, 200, 300]
v = [(x, y, gz(x, y) - (.35 if (-8.2 < x < 8.2 and -9.4 < y < 17.2) else 0)) for y in ys for x in xs]; nx = len(xs); q = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(len(ys) - 1) for i in range(nx - 1) if not (-8.2 < xs[i] and xs[i + 1] < 8.2 and -9.4 < ys[j] and ys[j + 1] < 17.2)]
put(mesh("ground", v, q, np.zeros((0, 3), "i4"), [MT["ground"]], 0, 0), C_F, "HORIZON_ground")
for nme, y0, y1 in (("street_front", -22, -14.5), ("street_rear", 48.7, 53)): gridmesh(nme, lambda u, w, y0=y0, y1=y1: (-200 + 400 * u, y0 + (y1 - y0) * w, gz(-200 + 400 * u, y0 + (y1 - y0) * w) + .06), 80, 2, MT["asphalt"])
nr = np.random.default_rng(4); hp = nr.uniform(0, 6.28, 12); lump = nr.random((1501, 14))
def hill(u, w):
    a = 6.2832 * u; R = 520 + 900 * w; h = 26 + 15 * math.sin(a * 2 + hp[0]) + 10 * math.sin(a * 5 + hp[1]) + 5 * math.sin(a * 11 + hp[2]) + 2.5 * math.sin(a * 23 + hp[3]); h = max(6, h) * ss(0, .75, w) * 1.55 - 6 * (1 - w); k = int(round(u * 1500)) % 1500; return (R * math.cos(a), R * math.sin(a), h + 7 * lump[k, int(round(w * 13))] * ss(0, .1, w))
gridmesh("hill", hill, 1500, 13, MT["woods"])
lap('ground')
# ------------------------------------------------------------------ poles and wires
def pole(tag, x, y, h, arm=True, can=False, lamp=None, rot=0.0, lean=(0, 0)):
    m = B.MB(); z = gz(x, y); n = 9; prev = None
    for i in range(n): m.cyl(lean[0] * i, lean[1] * i, -1.0 + (h + 1) * i / n, -1.0 + (h + 1) * (i + 1) / n, .155 - .055 * i / n, "pole", 12, .155 - .055 * (i + 1) / n)
    T_ = np.array([lean[0] * (n - 1), lean[1] * (n - 1)]); att = {}
    if arm:
        m.box(T_[0] - 1.22, T_[0] + 1.22, T_[1] - .20, T_[1] - .10, h - .55, h - .43, "pole"); [m.tube([(T_[0] + s * .72, T_[1] - .15, h - .56), (T_[0], T_[1] - .13, h - 1.25)], .013, "metal", 4) for s in (-1, 1)]
        for k, s in (("p1", -1.12), ("p2", .45), ("p3", 1.12)): m.cyl(T_[0] + s, T_[1] - .15, h - .43, h - .33, .016, "metal", 6); m.cyl(T_[0] + s, T_[1] - .15, h - .33, h - .22, .045, "insul", 8, .03); att[k] = (T_[0] + s, T_[1] - .15, h - .20)
    for k, zz, off in (("neu", h - 2.6, -.17), ("sec", h - 2.95, -.17), ("cab1", 6.0, .19), ("cab2", 5.65, .19)): m.box(T_[0] - .03, T_[0] + .03, min(off, 0) + T_[1], max(off, 0) + T_[1], zz - .03, zz + .03, "metal"); m.cyl(T_[0], T_[1] + off, zz - .05, zz + .05, .035, "insul" if k in ("neu", "sec") else "cable", 8); att[k] = (T_[0], T_[1] + off, zz)
    if can: m.cyl(T_[0] + .02, T_[1] - .46, h - 2.25, h - 1.42, .235, "can", 16); m.cyl(T_[0] + .02, T_[1] - .46, h - 1.42, h - 1.36, .25, "can", 16, .20); m.cyl(T_[0] - .06, T_[1] - .5, h - 1.36, h - 1.12, .035, "insul", 8, .022); m.tube([(T_[0] - .06, T_[1] - .5, h - 1.1), (T_[0] - .3, T_[1] - .3, h - .8), (T_[0] - 1.12, T_[1] - .15, h - .22)], .006, "wire", 4); [m.tube([(T_[0] + .1 * s, T_[1] - .66, h - 1.75), (T_[0] + .22 * s, T_[1] - .72, h - 2.2), (T_[0] + .05 * s, T_[1] - .2, h - 2.9)], .010, "cable", 5) for s in (-1, 1)]; m.box(T_[0] - .07, T_[0] + .11, T_[1] - .24, T_[1] - .08, h - 2.05, h - 1.62, "metal")
    m.tube([(.165, 0, -.2), (.15, 0, 2.6)], .022, "pvc", 6); m.box(T_[0] + .10, T_[0] + .22, T_[1] + .05, T_[1] + .5, 5.32, 5.50, "cable")
    if lamp: a, zl, l = lamp; d = np.array([math.cos(a), math.sin(a)]); p = lambda s, z_: (T_[0] + d[0] * s, T_[1] + d[1] * s, z_); m.tube([p(.08, zl - .5), p(.5, zl - .12), p(l * .7, zl + .08), p(l, zl + .1)], .03, "metal", 7); c = p(l + .28, zl + .07); m.cyl(c[0], c[1], zl + .02, zl + .16, .17, "metal", 10, .10); m.cyl(c[0], c[1], zl - .06, zl + .02, .10, "white", 10, .16)
    put(from_mb("pole_" + tag, m), C_W, "HORIZON_pole_" + tag, Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z")); c, s = math.cos(rot), math.sin(rot); return {k: np.array([x + a[0] * c - a[1] * s, y + a[0] * s + a[1] * c, z + a[2]]) for k, a in att.items()}
def wire(tag, P, Q, sag, rad, mat="wire", sway=0.0, hz=.5, n=36, twist=None):
    P, Q = np.array(P, float), np.array(Q, float); D = Q - P; W_ = np.linalg.norm(D); X = D / W_; Y = np.cross([0, 0, 1.], X); Y /= np.linalg.norm(Y); Z = np.cross(X, Y); m = B.MB(); m.tube([(W_ * u, 0, -4 * sag * u * (1 - u)) for u in np.linspace(0, 1, n + 1)], rad, mat, 5)
    if twist: [m.tube([(W_ * u, twist[1] * math.cos(u * W_ / 1.9 * 6.28 + a + 1.7 * math.sin(u * W_ * .8)), -4 * sag * u * (1 - u) + twist[1] * math.sin(u * W_ / 1.9 * 6.28 + a + 1.7 * math.sin(u * W_ * .8))) for u in np.linspace(0, 1, int(W_ / .16))], twist[0], mat, 4) for a in (0, 3.14)]
    b = bpy.data.objects.new(f"HORIZON_span_{tag}", None); b.empty_display_size = .1; C_W.objects.link(b); b.matrix_world = Matrix(((X[0], Y[0], Z[0], P[0]), (X[1], Y[1], Z[1], P[1]), (X[2], Y[2], Z[2], P[2]), (0, 0, 0, 1))); o = bpy.data.objects.new("HORIZON_wire_" + tag, from_mb("wire_" + tag, m)); C_W.objects.link(o); o.parent = b
    if sway:
        fr = np.arange(1, L.FRAMES + 4, 3); t = (fr - 1) / 30; c = (P + Q) / 2; s = np.asarray(wind.heavy(t, float(c[0]), float(c[1]), .6)); a = np.radians(sway * (2.2 * s ** 1.6 + s * (np.sin(6.2832 * hz * t + c[0]) * .6 + .3 * np.sin(6.2832 * hz * 1.7 * t + 2)))); ac = bpy.data.actions.new("HORIZON_w_" + tag); sl = ac.slots.new(id_type="OBJECT", name="sway"); cb = ac.layers.new("L").strips.new(type="KEYFRAME").channelbag(sl, ensure=True); fc = cb.fcurves.new("rotation_euler", index=0); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set("co", np.stack([fr, a], 1).astype("f4").ravel()); fc.update(); o.animation_data_create(); o.animation_data.action = ac; o.animation_data.action_slot = sl
P1 = pole("R1", 8.75, 17.78, 10.3, can=True, rot=math.pi / 2 + .03, lean=(.006, -.004)); P2 = pole("R2", -26.5, 18.4, 10.0, rot=math.pi / 2, lean=(-.01, .003)); P3 = pole("R3", 43.0, 17.2, 10.6, rot=math.pi / 2 - .04); P4 = pole("R4", -62, 18.6, 10.2, rot=math.pi / 2); P5 = pole("R5", 79, 17, 10.2, rot=math.pi / 2)
F1 = pole("F1", -14.2, -13.6, 10.2, rot=math.pi / 2 - .05, lamp=(-.9, 8.0, 1.9), lean=(.008, .002)); F2 = pole("F2", 25.5, -13.4, 10.6, rot=math.pi / 2, can=True); F3 = pole("F3", -52, -13.8, 10, rot=math.pi / 2)
SPAN = {}
for g, (a, b) in dict(a=(P2, P1), b=(P1, P3), c=(P4, P2), d=(P3, P5), e=(F1, F2), f=(F3, F1)).items():
    for k, sg, rr, mt, sw in (("p1", .62, .0055, "wire", 1.5), ("p2", .66, .0055, "wire", 1.7), ("p3", .60, .0055, "wire", 1.4), ("neu", .72, .007, "wire", 1.2), ("sec", .78, .013, "cable", .9), ("cab1", .55, .013, "cable", 0), ("cab2", .82, .018, "cable", 0)): wire(g + "_" + k, a[k], b[k], sg * (np.linalg.norm(a[k] - b[k]) / 35) ** 2, rr, mt, sw, twist=(.0025, .02) if k == "cab2" and g in "ab" else None)
wire("drop_his", P1["sec"], (6.20, .16, 3.82), .34, .0055, "cable", 1.6, .62, twist=(.0048, .0065)); wire("phone_his", P1["cab1"], (7.05, .52, 2.80), .30, .0045, "cable", 1.9, .7)
wire("drop_c2", P1["sec"], (8.9, 32.2, 5.75), .4, .009, "cable", 1.2); wire("phone_c2", P1["cab1"], (8.7, 32.0, 5.1), .5, .0045, "cable", 1.4); wire("drop_c3", P1["sec"], (12.0, 33.4, 3.5), .4, .009, "cable", 1.2); wire("drop_b", P1["sec"], (14.55, 12.9, 5.25), .25, .009, "cable", 1.2)
print("BIRD WIRE cab1 span a:", P2["cab1"].round(3), P1["cab1"].round(3), "sag", round(.55 * (np.linalg.norm(P2["cab1"] - P1["cab1"]) / 35) ** 2, 3))
m = B.MB(); m.cyl(0, 0, -.5, 7.6, .09, "metal", 10, .055); m.tube([(0, 0, 7.5), (0, -.5, 8.2), (0, -1.5, 8.55), (0, -2.1, 8.55)], .032, "metal", 7); m.box(-.14, .14, -2.75, -2.05, 8.47, 8.62, "metal"); m.box(-.11, .11, -2.68, -2.3, 8.42, 8.47, "white"); put(from_mb("lamp", m), C_W, "HORIZON_streetlamp", Matrix.Translation((11.6, 54.0, gz(11.6, 54))))
lap('wires')
# ------------------------------------------------------------------ things that stick up next door
m = B.MB(); R, zt = 1.83, 2.72; N_ = 8                           # trampoline with a safety net
for i in range(N_):
    a = 6.2832 * i / N_ + .2; c, s = math.cos(a), math.sin(a); j = rnd.uniform(-.03, .03); m.tube([(R * c, R * s, 0), (R * 1.02 * c, R * 1.02 * s, .88)], .022, "metal", 6); m.tube([(R * 1.05 * c, R * 1.05 * s, .55), (R * 1.05 * c, R * 1.05 * s, zt - .25), (R * 1.0 * c + j, R * 1.0 * s, zt)], .034, "foam", 7); m.cyl(R * 1.0 * c + j, R * 1.0 * s, zt, zt + .05, .036, "cable", 7)
ring = [(6.2832 * i / 48) for i in range(49)]; zz = lambda i: zt - .05 - .13 * abs(math.sin((ring[i] - .2) * N_ / 2)) ** .8; rr_ = lambda i: R * (.985 - .05 * abs(math.sin((ring[i] - .2) * N_ / 2)))
for i in range(48): p, q_ = i, i + 1; m.poly([(R * .97 * math.cos(ring[p]), R * .97 * math.sin(ring[p]), .9), (R * .97 * math.cos(ring[q_]), R * .97 * math.sin(ring[q_]), .9), (rr_(q_) * math.cos(ring[q_]), rr_(q_) * math.sin(ring[q_]), zz(q_)), (rr_(p) * math.cos(ring[p]), rr_(p) * math.sin(ring[p]), zz(p))], "net")
m.tube([(rr_(i) * math.cos(ring[i]), rr_(i) * math.sin(ring[i]), zz(i)) for i in range(49)], .010, "cable", 4); [m.poly([(R * math.cos(ring[i]), R * math.sin(ring[i]), .9), (R * math.cos(ring[i + 1]), R * math.sin(ring[i + 1]), .9), (0, 0, .87)], "cable") for i in range(48)]
nt = Mat("net", (.012, .012, .014), .9, .1); tr = nt.n("ShaderNodeBsdfTransparent"); mx = nt.n("ShaderNodeMixShader", {0: .30}); nt.K.new(tr.outputs[0], mx.inputs[1]); nt.K.new(nt.p.outputs[0], mx.inputs[2]); nt.sh = mx.outputs[0]; MT["net"] = nt.done(); put(from_mb("trampoline", m), C_H, "HORIZON_trampoline", Matrix.Translation((13.0, 16.4, gz(13.0, 16.4))))
m = B.MB(); n = 8; top = (0, 0, 2.62)                            # faded market umbrella on B's patio
for i in range(n):
    a, b = 6.2832 * i / n, 6.2832 * (i + 1) / n; p = lambda q_, r_, z_: (r_ * math.cos(q_), r_ * math.sin(q_), z_); c = (a + b) / 2; m.poly([p(a, .75, 2.36), p(c, .70, 2.32), top], "canvas"); m.poly([p(c, .70, 2.32), p(b, .75, 2.36), top], "canvas"); m.poly([p(a, 1.45, 2.05), p(c, 1.34, 1.99), p(c, .70, 2.32), p(a, .75, 2.36)], "canvas"); m.poly([p(c, 1.34, 1.99), p(b, 1.45, 2.05), p(b, .75, 2.36), p(c, .70, 2.32)], "canvas"); m.poly([p(a, 1.46, 1.90), p(c, 1.35, 1.85), p(c, 1.34, 1.99), p(a, 1.45, 2.05)], "canvas"); m.poly([p(c, 1.35, 1.85), p(b, 1.46, 1.90), p(b, 1.45, 2.05), p(c, 1.34, 1.99)], "canvas")
m.cyl(0, 0, 0, 2.7, .02, "cedar", 8); put(from_mb("umbrella", m), C_H, "HORIZON_umbrella", Matrix.Translation((11.6, 2.9, gz(11.6, 2.9) + .12)) @ Matrix.Rotation(.06, 4, "X"))
m = B.MB()                                                       # climbing frame with a green canopy, two gardens on
for x, y in ((-.7, -.7), (.7, -.7), (.7, .7), (-.7, .7)): m.box(x - .045, x + .045, y - .045, y + .045, -.1, 2.55, "cedar")
for a, b in (((-.85, -.8, 2.5), (-.85, 0, 3.15)), ((-.85, 0, 3.15), (-.85, .8, 2.5))): m.poly([a, (1 * .85, a[1], a[2]), (.85, b[1], b[2]), b], "green")
m.box(-.75, .75, -.75, .75, 1.45, 1.5, "cedar"); m.tube([(.7, 0, 2.3), (3.6, 0, 2.3)], .06, "cedar", 6); m.tube([(3.6, 0, 2.3), (3.9, .9, 0)], .045, "cedar", 6); m.tube([(3.6, 0, 2.3), (3.9, -.9, 0)], .045, "cedar", 6); put(from_mb("playset", m), C_H, "HORIZON_playset", Matrix.Translation((14.2, 26.5, gz(14, 26))) @ Matrix.Rotation(.5, 4, "Z"))
add("shed", 14.6, 20.6, 3, dict(blocks=[dict(rect=(-1.5, 1.5, -1.2, 1.2), base=.1, ze=2.0, roof=("gable", .55, "x", .15), style="wide", down=False, win={})], lift=.05), dict(wallc=(.26, .13, .09), roofc=(.10, .10, .105), kind="b", moss=.45, trim=(.5, .48, .42)), 27); add("shed2", -16.5, 12.2, -4, dict(blocks=[dict(rect=(-1.6, 1.6, -1.4, 1.4), base=.1, ze=2.05, roof=("gable", .4, "y", .15), style="wide", down=False, win={})]), dict(wallc=(.30, .33, .33), roofc=(.17, .11, .08), kind="a"), 28)

# rough unmown grass in the first metre behind the right fence: seen through the gap beside the gate
MT["leaf_weed"] = leafm("weed", (.060, .066, .024), (.090, .100, .030), .35, .22); gr = np.random.default_rng(12); TU = []
for k in range(4):
    n = 46; a = gr.uniform(0, 6.283, n); l = gr.uniform(.08, .26, n) * (1 + .25 * k); b = np.stack([gr.normal(0, .05, n), gr.normal(0, .05, n), np.full(n, -.03)], 1); d = np.stack([np.cos(a), np.sin(a), 0 * a], 1); w = np.stack([-np.sin(a), np.cos(a), 0 * a], 1) * .0032; up = np.array([0, 0, 1.]); mid = b + up * (l * .62)[:, None] + d * (l * .22)[:, None]; tip = b + up * (l * .92)[:, None] + d * (l * .62)[:, None]
    v = np.stack([b - w, b + w, mid + w * .8, mid - w * .8, tip], 1).reshape(-1, 3); i = np.arange(n)[:, None] * 5; TU.append(mesh(f"tuft{k}", v, i + [0, 1, 2, 3], i + [3, 2, 4], [MT["leaf_weed"]], 0, 0))
for i in range(520): x = 8.22 + 1.5 * gr.random() ** 1.5; y = gr.uniform(-1.5, 9.5); put(TU[i % 4], C_F, f"HORIZON_tuft_{i}", Matrix.Translation((x, y, gz(x, y) - .02)) @ Matrix.Rotation(gr.uniform(0, 6.28), 4, "Z") @ Matrix.Scale(gr.uniform(.7, 1.35), 4))
