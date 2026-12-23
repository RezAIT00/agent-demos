"""Night garden, film frames 494-572: glowing red flower, stained-glass butterfly, blossoms full of string lights.  blender -b --factory-startup -P src/bl/garden.py -- frames [scale] [samples]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import wingpose as wp
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 128
reset(); S = setup(SP, bounces=10, trans=8, scale=SC, thresh=.03, clamp=6.); world((.010, .004, .008), 1.); cam = camera(fstop=.078)
rng = np.random.RandomState(7)
EN = [(480, .0), (500, .02), (510, .08), (516, .18), (522, .40), (530, .72), (545, 1.0), (554, 1.15), (560, 1.5), (566, 2.4), (571, 3.2)]      # garden energy
HOT = [(480, 0.), (510, .03), (530, .06), (548, .12), (552, .5), (556, 2.2), (560, 4.), (564, 6.), (571, 9.)]                              # flower heart
def cameraat(f):
    t = np.clip((f - 494) / 70., 0, 1); dx = .10 * t; k = np.clip((f - 561) / 13., 0, 1) ** 2.0; eye = np.array([dx, -10 + .35 * t, .0]); tgt = eye + [0, 10, 0]; e2_ = np.array([C[0] - .6, -4.0, C[2] + 3.0]); t2 = np.array([C[0] - .55, 0, C[2] + .15]); return eye * (1 - k) + e2_ * k, tgt * (1 - k) + t2 * k
def scr(p, y, f):
    """world point that sits on screen pixel p (1204 frame) at rest depth y, seen by the moving camera of frame f"""
    e_, t_ = cameraat(f); v = np.array(at(p[0], p[1], y)) - [0, -10, 0]; F_ = (t_ - e_) / np.linalg.norm(t_ - e_); R_ = np.cross(F_, [0, 0, 1.]); R_ /= np.linalg.norm(R_); return e_ + R_ * v[0] + F_ * v[1] + np.cross(R_, F_) * v[2]
def petal(C, T, w, bow=.35, cup=.25, tip=.5, seed=0, twist=0., n=(72, 26), rip=.02):
    """petal from C to T (Vectors); w half-width; bow lifts the middle towards camera/up; returns verts grid"""
    C, T = np.array(C), np.array(T); r = np.random.RandomState(seed); d = T - C; L = np.linalg.norm(d); d /= L; view = np.array([0, -1., .25]); view /= np.linalg.norm(view); sd = np.cross(d, view); sd /= np.linalg.norm(sd) + 1e-9; nm = np.cross(sd, d); c, s_ = math.cos(twist), math.sin(twist); sd, nm = sd * c + nm * s_, nm * c - sd * s_
    u = np.linspace(0, 1, n[0]); v = np.linspace(-1, 1, n[1]); U, V = np.meshgrid(u, v, indexing='ij'); wd = w * np.clip(np.sin(np.pi * np.clip(U, 0, 1) ** (1.0 / (1 + tip))) ** .62 * (.45 + .55 * U ** .7) + .10 * (1 - U), 0, 9) * np.where(U > .999, 0, 1)
    end = np.sqrt(np.clip(1 - np.clip((U - .82) / .18, 0, 1) ** 2, 0, 1)); wd = w * (.30 + .70 * np.clip(U / .55, 0, 1) ** .8) * end; ph = r.rand(5) * 6.28
    h = bow * L * np.sin(np.pi * U) + cup * wd * (V ** 2) * 1.4 - .08 * L * U ** 3 + rip * L * np.sin(V * 9 + ph[0] + U * 3) * U * .5 + rip * L * .6 * np.sin(U * 11 + ph[1] + V * 2) + .010 * L * np.sin(V * 26 + ph[2]) * np.clip(U * 3, 0, 1) - .035 * w * np.exp(-(V / .10) ** 2)
    edge = 1 + .035 * np.sin(U * 23 + ph[3]) * np.abs(V) ** 3
    return C + d * (U * L)[..., None] + sd * (V * wd * edge)[..., None] + nm * h[..., None]
def petalmat(name, base, deep, glow, line, gain=1., hot=0., rough=.32, trans=.5):
    m = NT(name); uv = m.uv(); q = m.sep(uv); en = m.val('en'); ho = m.val('hot'); u, v = q[0], q[1]; rid = m.n('ObjectInfo', out='Random')
    st = m.noise(m.comb(m.add(m.mul(u, 2.6), m.mul(rid, 9.)), m.mul(v, 26.), rid), 1., 5., .62, .4); sp = m.noise(m.comb(m.mul(u, 17.), m.mul(v, 30.), rid), 1., 3., .55, .9)
    stripe = m.map(st, .42, .66); cell = m.map(m.m2('ABSOLUTE', m.sub(sp, .5)), .010, .045, 1., 0.); eg = m.m2('ABSOLUTE', m.mul(m.sub(v, .5), 2.)); rim = m.mul(m.map(eg, .86, .97), m.map(eg, .97, 1., 1., .3)); mid = m.map(eg, 0., .05, 1., 0.); inner = m.map(u, .0, .62, 1., 0.)
    blot = m.noise(m.comb(m.add(m.mul(u, 2.2), m.mul(rid, 5.)), m.mul(v, 2.4), m.mul(rid, 3.)), 1., 3., .55, 1.2); shade = m.map(blot, .36, .60, .10, 1.); foot = m.map(u, .05, .55, 1., .0); col = m.mix(m.mul(stripe, shade), deep, base); bs = m.t.nodes.new('ShaderNodeBsdfPrincipled'); I = lambda k: next(x for x in bs.inputs if x.name == k)
    m.set(I('Base Color'), col); m.set(I('Roughness'), rough); m.set(I('Coat Weight'), .35); m.set(I('Coat Roughness'), .14); m.set(I('Normal'), m.bump(m.add(m.mul(st, .7), m.mul(sp, .25)), .35, .03)); m.set(I('Sheen Weight'), .0)
    tr = m.n('BsdfTranslucent', Color=m.mix(.5, base, glow)); body = m.mixs(trans, bs.outputs[0], tr)
    tipz = m.map(u, .45, .95); e = m.add(m.mul(m.pow(stripe, 1.6), .22), m.add(m.mul(rim, 1.5), m.add(m.mul(m.mul(cell, m.add(.35, m.mul(tipz, .75))), m.map(st, .3, .7, .10, 1.)), m.mul(mid, .06)))); e = m.mul(e, m.map(shade, .3, 1., .35, 1.15)); e = m.mul(e, m.add(.16, m.mul(en, 1.0))); e = m.add(e, m.mul(m.pow(inner, 2.4), m.mul(en, 1.1))); e = m.mul(e, gain)
    body0 = m.emis(m.mix(stripe, (.22, .0, .008), m.mix(foot, (.95, .008, .020), (1., .10, .006))), m.mul(m.mul(m.add(.05, m.mul(en, .22)), m.pow(shade, 1.5)), 1. if name == 'petal' else .25)); ec = m.mix(m.map(m.mul(inner, m.add(.45, m.mul(en, .4))), .0, .75), line, glow); em = m.emis(ec, m.add(e, m.mul(m.mul(m.pow(inner, 3.), ho), hot))); return m, m.done(m.adds(m.adds(body, body0), em))
FLP = [(petalmat('petal', (.70, .0010, .020), (.16, .0, .010), (1., .13, .012), (1., .17, .075), .62, .26, .20, .55))]
[x[0].anim('en', [(f, v * .8) for f, v in EN]) or x[0].anim('hot', HOT) for x in FLP]; pm = FLP[0][1]
C = np.array(at(898, 392, 0.)); T = [(868,212,1.0,.74,.16),(955,250,1.6,.42,.2),(1062,192,1.0,.50,.22),(1142,262,.6,.42,.15),(1098,356,.1,.30,.10),(1160,412,-.2,.36,.1),(1120,470,-.8,.34,.12),(985,462,-1.1,.44,.30),(905,466,-1.3,.42,.32),(782,470,-1.0,.44,.25),(640,468,-.3,.36,.12),(700,330,1.0,.42,.2),(778,250,1.5,.5,.25)]
root = bpy.data.objects.new('flower', None); bpy.context.collection.objects.link(root); root.location = C
def child(o, r=root): o.parent = r; o.matrix_parent_inverse = Matrix.Translation(r.location).inverted(); return o
for i, (x, y, d, w, bow) in enumerate(T):
    if i in (7, 8, 9): w *= .92
    p = np.array(at(x, y, d)); V, F, uv = grid(petal(C + (p - C) * .10, p, w * .74, bow * .45, .35, seed=i, twist=rng.uniform(-.25, .25))); child(mesh(f'p{i}', V, F, pm, uv))
    a = rng.uniform(-.22, .22); q = p - C
    if i not in (2, 5): continue
    q = p - C; qq = C + np.array([q[0] * math.cos(a) - q[2] * math.sin(a), q[1] + .35, q[0] * math.sin(a) + q[2] * math.cos(a)]) * rng.uniform(.80, .97); V, F, uv = grid(petal(C + (qq - C) * .10 + [0, .2, -.1], qq, w * .70, bow * .3, .3, seed=i + 40)); child(mesh(f'q{i}', V, F, pm, uv))
# sepals and stem below
g, gm = petalmat('leaf', (.05, .10, .015), (.01, .03, .004), (.55, .30, .01), (.30, .12, .01), .25); g.anim('en', EN); g.anim('hot', HOT)
ax = np.array([-.16, -.40, .90]); ax /= np.linalg.norm(ax); e1 = np.cross(ax, [0, 1, 0]); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1)
0 and child(tubes('stem', [C + np.array([0, .4, -.2]) + np.outer(np.linspace(0, 1, 20), [.3, .6, -2.4])], .09, gm))
# heart: hundreds of anthers + filaments with lit tips
y = NT('yel'); hv = y.val('en'); hh = y.val('hot'); hp = y.sep(y.n('TexCoord', out='Object')); rn = y.noise(y.n('TexCoord', out='Object'), 14., 2.); ycol = y.mix(y.map(rn, .35, .65), (1., .50, .003), (1., .86, .030)); y.done(y.adds(y.n('BsdfTranslucent', Color=(.9, .5, .03)), y.emis(ycol, y.add(y.mul(y.add(.10, y.mul(hv, .75)), y.map(rn, .3, .7, .4, 1.3)), y.mul(hh, .9))))); y.anim('en', EN); y.anim('hot', HOT)
P, R = [], []
for i in range(1500):
    r = math.sqrt(rng.rand()) * .60; a = rng.rand() * 6.283; b = C + (e1 * math.cos(a) + e2 * math.sin(a)) * r + ax * (.34 * (1 - (r / .62) ** 2)); out = ax + (e1 * math.cos(a) + e2 * math.sin(a)) * (r * 1.3 + rng.uniform(-.2, .2)); out /= np.linalg.norm(out); l = rng.uniform(.10, .24) * (1 + .7 * r); k = np.linspace(0, 1, 6)[:, None]; P.append(b + out * l * k + e1 * .03 * np.sin(k * 3 + a)); R.append(np.array([.010, .009, .008, .010, .021, .012]))
child(tubes('anthers', P, R, y.m, 2)); V, F, uv = grid(np.array([[C + (e1 * math.cos(a) + e2 * math.sin(a)) * r + ax * (.30 * (1 - (r / .62) ** 2)) for a in np.linspace(0, 2 * math.pi, 48)] for r in np.linspace(0, .61, 16)])); child(mesh('disc', V, F, y.m, uv))
fl = NT('fil'); fe = fl.val('en'); fl.done(fl.emis((1., .42, .16), fl.add(.55, fl.mul(fe, 1.5)))); fl.anim('en', EN)
bl = NT('bulb'); be = bl.val('en'); bl.done(bl.emis((1., .40, .06), bl.add(.3, bl.mul(be, 26.)))); bl.anim('en', [(f, v) for f, v in EN if f < 556] + [(571, 1.2)])
B = []       # (pos, radius)
P, R = [], []
for i in range(20):
    a = rng.rand() * 6.283; lean = rng.uniform(.2, 1.9); o = e1 * math.cos(a) + e2 * math.sin(a); L = rng.uniform(.45, 1.45); k = np.linspace(0, 1, 34)[:, None]; b = C + o * .35 + ax * .2; path = b + ax * L * np.sin(k * 1.9) * .95 + o * lean * L * .75 * k ** 1.7 + np.cross(ax, o) * rng.uniform(-.5, .5) * k ** 2; P.append(path); R.append(np.linspace(.0042, .0024, 34)); B.append((path[-1], rng.uniform(.020, .034)))
for i in range(4):  # looping whiskers
    th = np.linspace(-.4, 4.4, 60)[:, None]; c0 = C + ax * .55 + e1 * rng.uniform(.1, .5) + np.array([.35, -.1, .25]); rr = rng.uniform(.35, .62); q1 = np.array([1, .2, rng.uniform(-.2, .2)]); q2 = np.array([rng.uniform(-.2, .2), .3, 1.]); P.append(c0 + rr * (np.cos(th) * q1 + np.sin(th) * q2)); R.append(np.full(60, .0042))
child(tubes('filaments', P, R, fl.m, 2))
def bulbs(B, name, mat, par=None):
    import bmesh; bm = bmesh.new()
    for p, r in B: bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(Vector(p)))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); me.materials.append(mat); bpy.context.collection.objects.link(o); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return child(o, par) if par else o
bulbs(B, 'bulbs', bl.m, root)
# ---- butterfly: four stained-glass wings, each an affine sheet pinned to measured screen points (board units: px = 440 + X * .7097, 60 + Y * .7097)
HB = np.array([535., 445.]); BX = dict(ff=(160, 208, 550, 455), fh=(198, 405, 550, 582), nf=(360, 128, 550, 455), nh=(322, 328, 550, 566)); A0 = {'f': ((168., 235.), (310., 574.)), 'n': ((405., 138.), (335., 550.))}
GP = {486: ((535,445),(185,235),(318,566),(415,142),(350,545)), 512: ((553,458),(203,245),(320,563),(443,147),(388,535)), 520: ((548,459),(199,243),(324,561),(452,138),(372,533)), 530: ((540,450),(187,232),(318,564),(422,132),(348,547)), 540: ((535,445),(168,235),(310,574),(405,138),(335,550)), 548: ((522,436),(156,230),(300,568),(407,126),(327,552)), 556: ((510,425),(145,222),(290,562),(410,115),(320,552)),
      558: ((502,420),(141,212),(288,564),(396,110),(308,553)), 560: ((495,412),(138,193),(285,562),(365,106),(290,552)), 562: ((515,400),(165,155),(262,545),(280,108),(290,556)), 563: ((520,394),(186,140),(240,525),(238,112),(290,556)), 564: ((560,300),(300,20),(330,400),(420,-10),(360,400)), 566: ((735,130),(370,-110),(410,310),(590,-210),(495,255)), 568: ((945,0),(590,-310),(565,155),(805,-410),(650,85)), 571: ((1350,-295),(1000,-650),(975,-155),(1210,-705),(1055,-210)), 575: ((1800,-600),(1400,-1000),(1375,-455),(1600,-1005),(1455,-510))}
GP.update({f: tuple(((x - 440) / .7097, (y - 60) / .7097) for x, y in (v[0], v[1], v[4], v[5], v[8])) for f, v in wp.FLY.items() if 486 <= f <= 510})      # while the hologram hands over, both butterflies share one pose
_g = wp.Pchip(sorted(GP), np.array([np.ravel(GP[k]) for k in sorted(GP)], float))
def wingmat(k):
    m = NT('wing_' + k); uv = m.uv(); im = bpy.data.images.load(f'{ROOT}/assets/gen/gwing_{k}.png'); ax_ = bpy.data.images.load(f'{ROOT}/assets/gen/gwing_{k}_aux.png'); ax_.colorspace_settings.name = 'Non-Color'
    t = m.t.nodes.new('ShaderNodeTexImage'); t.image = im; t.extension = 'CLIP'; m.set(t.inputs[0], uv); a = m.t.nodes.new('ShaderNodeTexImage'); a.image = ax_; m.set(a.inputs[0], uv); q = m.sep(a.outputs[0]); en = m.val('en'); col = t.outputs[0]
    b = m.t.nodes.new('ShaderNodeBsdfPrincipled'); I = lambda k: next(x for x in b.inputs if x.name == k); m.set(I('Base Color'), m.mix(m.map(q[2], .0, .8), (.02, .0, .01), col)); m.set(I('Roughness'), .20); m.set(I('Coat Weight'), .45); m.set(I('Coat Roughness'), .05); m.set(I('Normal'), m.bump(m.add(q[2], m.mul(q[0], .06)), .8, .030)); m.set(I('Specular IOR Level'), .5)
    body = m.mixs(.55, b.outputs[0], m.n('BsdfTranslucent', Color=col)); ho = m.val('holo'); m.anim('holo', [(490, 1.), (512, .50), (520, .28), (530, .10), (541, 0.)]); em = m.adds(m.emis(col, m.mul(m.mul(en, m.sub(1., m.mul(ho, .45))), m.add(m.mul(q[2], 1.05), m.mul(q[1], .9)))), m.emis((.08, .95, .72), m.mul(ho, m.add(m.mul(q[1], 1.1), m.add(.05, m.mul(m.sub(1., q[2]), .30)))))); m.anim('en', [(494, .50), (512, .55), (524, .42), (545, .36), (554, .26), (561, .10), (566, .3)])
    return m.done(m.mixs(m.mul(m.map(t.outputs[1], .4, .6), m.sub(1., m.mul(ho, .30))), m.n('BsdfTransparent'), m.adds(body, em)))
W = {}
for k, (x0, y0, x1, y1) in BX.items():
    n = 60; U, V = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); X = (x0 + U * (x1 - x0) - HB[0]) / 400.; Y = (HB[1] - (y1 - V * (y1 - y0))) / 400.; r = np.hypot(X, Y); an = np.arctan2(Y, X); Z = .05 * np.sin(r * 3.) + .010 * np.sin(an * 16) * np.clip(r * 1.6, 0, 1)
    V_, F_, uv_ = grid(np.stack([X, Y, Z], -1)); W[k] = mesh('w_' + k, V_, F_, wingmat(k), np.stack([U.ravel(), V.ravel()], -1))
BK = []; pxl = lambda q: (440 + q[0] * .7097, 60 + q[1] * .7097)
for s_, off in (('f', 2), ('n', 6)):
    inv = np.linalg.inv(np.stack([(np.array(p) - HB) * [1, -1] / 400. for p in A0[s_]], 1)); KV = {'f': [], 'h': []}
    for f in np.arange(486, 574, .5):
        q = _g(f).reshape(5, 2); y0 = -.62; H0 = scr(pxl(q[0]), y0, f); dep = (.55, .30) if s_ == 'f' else (-.45, -.28); ex = float(np.clip((f - 562) / 3, 0, 1)); pts = [scr(pxl(q[off // 2 + i]), y0 + dep[i], f) - H0 for i in (0, 1)]; X = np.stack(pts, 1) @ inv; a, b = X[:, 0], X[:, 1]; nn = np.cross(a, b); nn = nn / np.linalg.norm(nn) * np.linalg.norm(a) * .8; nn = nn if nn[1] < 0 else -nn
        KV['f'].append((f, a, b, nn, H0 + [0, 0 if s_ == 'n' else .10, 0])); KV['h'].append((f, a, b, nn, H0 + [0, -.05 if s_ == 'n' else .14, 0]))
        if s_ == 'n': BK.append((f, H0 + [.10, .02, -.06]))
    for w_ in 'fh': affine(f'aff_{s_}{w_}', [W[s_ + w_]], KV[w_])
bk = NT('body'); bnz = bk.noise(bk.n('TexCoord', out='Object'), 30., 4.); bs = bk.t.nodes.new('ShaderNodeBsdfPrincipled'); bs.inputs['Base Color'].default_value = (.16, .15, .03, 1); bs.inputs['Roughness'].default_value = .5; bk.set(bs.inputs['Normal'], bk.bump(bnz, .8, .02)); bk.done(bk.adds(bs.outputs[0], bk.emis(bk.mix(bk.map(bnz, .35, .65), (.10, .30, .05), (.9, .55, .10)), bk.add(.12, bk.mul(bk.pow(bk.facing(.4), 2.), .55)))))
P, R = [], []; hd_ = np.array([.86, -.25, -.12]); hd_ /= np.linalg.norm(hd_); k = np.linspace(0, 1, 20)[:, None]
P += [hd_ * (.05 + .30 * k) - [0, 0, .02], -hd_ * .02 - hd_ * .95 * k - np.array([0, 0, .20]) * k ** 1.5, hd_ * (.34 + .15 * k)]; R += [.105 * np.sin(np.pi * np.clip(k[:, 0] * .9 + .08, 0, 1)) ** .6, .085 * np.sin(np.pi * np.clip(k[:, 0] * .85 + .13, 0, 1)) ** .7, .070 * np.sin(np.pi * np.clip(k[:, 0], .06, .94)) ** .5]
for s_ in (-1, 1):
    P.append(hd_ * .45 + np.array([.55, s_ * .18, .40]) * k + np.array([.12, 0, -.10]) * k ** 2); R.append(np.r_[np.full(17, .009), .016, .022, .016])
    for j in range(3): a0 = hd_ * (.10 + .12 * j); P.append(np.array([a0 + [0, s_ * .04, -.06], a0 + [.10 - .08 * j, s_ * .16, -.16], a0 + [.16 - .12 * j, s_ * .20, -.36], a0 + [.22 - .12 * j, s_ * .20, -.42]])); R.append(np.array([.016, .012, .009, .007]))
BODY = tubes('bodyo', P, R, bk.m, 4); BODY.scale = (.70, .70, .70)

for f, H0 in BK: BODY.location = H0; BODY.keyframe_insert('location', frame=f)
# ---- neighbours: blossoms with string lights
def blossom(ctr, tips, mats, y_, seed, nf=16, fl=(1.2, 2.2), bulb=(.05, .08), up=(0, -.1, 1.)):
    c = np.array(at(*ctr, y_)); r = np.random.RandomState(seed)
    for i, (x, yy, dy, w, mi) in enumerate(tips): p = np.array(at(x, yy, y_ + dy)); V, F, uv = grid(petal(c + (p - c) * .05, p, w, .18, .5, seed=seed + i, twist=r.uniform(-.3, .3))); mesh('n', V, F, mats[mi], uv)
    P, R, B = [], [], []; u = np.array(up, float); u /= np.linalg.norm(u)
    for i in range(nf):
        a = r.rand() * 6.283; L = r.uniform(*fl); k = np.linspace(0, 1, 24)[:, None]; o = np.array([math.cos(a), .7 * math.sin(a), .0]); pth = c + u * .3 + u * L * np.sin(k * 1.7) + o * L * r.uniform(.25, .95) * k ** 1.5 - np.array([0, 0, .35 * L]) * k ** 4; P.append(pth); R.append(np.full(24, .010)); B.append((pth[-1], r.uniform(*bulb)))
        for q in r.uniform(.4, .95, 2): B.append((pth[int(q * 23)], r.uniform(*bulb) * .7))
    tubes('nf', P, R, gold.m, 2); bulbs(B, 'nb', bulb2.m); return c
gold = NT('gold'); gv = gold.val('en'); gold.done(gold.emis((1., .42, .06), gold.mul(gv, 1.6))); gold.anim('en', EN[:-3] + [(571, 1.2)])
bulb2 = NT('bulb2'); bv = bulb2.val('en'); bulb2.done(bulb2.emis((1., .44, .08), bulb2.mul(bv, 24.))); bulb2.anim('en', EN[:-3] + [(571, 1.2)])
def pmat(*a, **k): m, r = petalmat(*a, **k); m.anim('en', EN); m.anim('hot', HOT); return r
pink = pmat('pink', (.85, .02, .30), (.45, .0, .16), (1., .22, .30), (1., .12, .35), .28); red = pmat('red2', (.55, .003, .02), (.16, .0, .01), (1., .16, .02), (1., .05, .02), .30); white = pmat('white', (1., .60, .55), (.95, .38, .30), (1., .62, .38), (1., .55, .40), 4.5); dark = pmat('dark', (.20, .0, .03), (.05, .0, .01), (.5, .05, .02), (.4, .02, .02), .15); viol = pmat('viol', (.30, .02, .55), (.10, .0, .30), (.6, .1, .6), (.5, .05, .8), .25)
glow = NT('glow'); gg = glow.val('en'); gn = glow.noise(glow.n('TexCoord', out='Object'), 6., 4.); glow.done(glow.emis(glow.mix(glow.map(gn, .3, .7), (1., .34, .05), (1., .70, .36)), glow.mul(gg, glow.map(gn, .3, .75, .5, 3.6)))); glow.anim('en', EN[:-3] + [(571, 1.3)])
def bulbous(ctr, y_, r, sq=1.3, n=9):
    c = np.array(at(*ctr, y_)); t = np.linspace(0, 1, 40)[:, None]; V, F, uv = grid(np.array([[c + [r * .72 * math.sin(a) * math.cos(b), r * .72 * math.sin(a) * math.sin(b), r * sq * .72 * math.cos(a)] for b in np.linspace(0, 6.283, 40)] for a in np.linspace(0, math.pi, 24)])); mesh('gl', V, F, glow.m, uv)
    tubes('cage', [c + np.c_[r * np.sin(t * math.pi) * math.cos(b), r * np.sin(t * math.pi) * math.sin(b), -r * sq * np.cos(t * math.pi) * 1.1] for b in np.linspace(0, math.pi * 2, n)], .014, gold.m, 2)
blossom((140, 575), [(82,332,.3,.50,0),(28,420,-.4,.55,0),(108,428,-1.9,.62,0),(280,446,-1.5,.36,0),(-20,400,.4,.5,4),(250,400,.8,.34,3),(20,500,-1.6,.60,4),(205,520,-2.0,.5,0)], [pink, red, white, dark, viol], -1.2, 11, 15, (1.1, 2.1), (.030, .050)); bulbous((165, 415), -1.5, .52)
blossom((495, 520), [(378,415,.3,.30,1),(552,395,-.5,.24,1),(590,425,-.7,.24,1),(490,450,-1.0,.30,3),(420,500,-.8,.4,3),(580,500,-.9,.36,1),(438,392,.7,.24,1)], [pink, red, white, dark, viol], .6, 23, 17, (1.2, 2.0), (.034, .055)); bulbous((492, 432), .2, .38, 1.2)
for x, y_, s_, d in ((330, 296, .9, 6.5),):
    k = 3 if x == 330 else 2; blossom((x, y_), [(x + s_ * (74 - 16 * (j % 2)) * math.cos(a), y_ - s_ * (40 - 12 * (j % 2)) * max(math.sin(a), -.35) + 6, .7 * math.sin(a * 2 + j), .26 * s_, k) for j, a in enumerate(np.linspace(-.35, 3.5, 11))], [pink, red, white, dark, viol], d, x, 9 if k == 2 else 3, (.8, 1.4), (.10, .15))
blossom((1215, 420), [(1180,470,-.2,.5,2),(1230,350,.4,.4,2)], [pink, red, white, dark, viol], 2.4, 5, 16, (1.2, 2.8), (.07, .11)); blossom((1240, 560), [(1170,500,-.4,.6,2)], [pink, red, white, dark, viol], 1.4, 6, 12, (1., 1.7), (.06, .09))
B = [(np.array(at(x, y_, d)), r) for x, y_, d, r in ((1085, 305, 2.2, .10), (1140, 312, 2.4, .115), (1192, 185, 3., .10), (970, 420, -.8, .05), (165, 205, 1.0, .06), (90, 312, .8, .055), (390, 320, .8, .055), (5, 400, .5, .05), (305, 500, -.6, .05), (570, 480, -.6, .05), (1180, 300, 4, .08), (1130, 505, 2., .09))]; bulbs(B, 'loose', bulb2.m)
P = [np.array([at(20, 430, .5), at(30, 330, .6), at(75, 250, .8), at(165, 205, 1.)])]; 
# soft leaves in the back: dark silhouettes catching green light
lf = NT('fern'); lf.done(lf.adds(lf.n('BsdfDiffuse', Color=(.012, .022, .004)), lf.n('BsdfTranslucent', Color=(.04, .08, .004))))
# ---- lights
def lkey(o, kv): key(o.data, 'energy', kv)
heart = light('heart', tuple(C + ax * 1.1), None, 1, (1., .42, .12), .35, 'POINT'); lkey(heart, [(f, 13 * v) for f, v in EN if f < 554] + [(554, 34), (560, 80), (571, 200)])
top = light('top', at(700, -160, -1.5), tuple(C), 1, (1., .30, .24), 2.6); lkey(top, [(490, 90), (512, 170), (524, 130), (571, 110)])
cy = light('cyan', at(300, 60, -5.), tuple(at(700, 330)), 1, (.10, .75, 1.), 3.5); lkey(cy, [(490, 260), (512, 230), (526, 110), (571, 90)])
mg = light('mag', at(1250, 60, -3.), tuple(C), 1, (1., .05, .35), 3.); lkey(mg, [(490, 80), (512, 90), (530, 70), (571, 120)])
wm = light('warmback', at(500, 520, 5.), tuple(at(500, 300, 0)), 1, (1., .38, .06), 6.); lkey(wm, [(490, 0), (512, 30), (530, 260), (571, 260)])
# ---- camera: slow drift, then the dive into the flower
for f in np.arange(486, 575, .5):
    e_, t_ = cameraat(f); cam.location = e_; cam.rotation_mode = 'QUATERNION'; q = (Vector(t_) - Vector(e_)).to_track_quat('-Z', 'Y'); cam.rotation_quaternion = q; cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_quaternion', frame=f); cam.data.dof.focus_distance = (Vector(C) - Vector(e_)).length - .25; cam.data.dof.keyframe_insert('focus_distance', frame=f)
finish('garden', FR, SC, SP)
