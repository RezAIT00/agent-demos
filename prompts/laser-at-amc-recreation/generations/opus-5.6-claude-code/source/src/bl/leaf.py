"""Leaf macro, film frames 706-849.  Shape, colour and the bed of blossoms come from src/leaf_geo.py (assets/gen/leaf.npz, leaf_skin.exr, leaf_bed.exr).
The blade carries its painted light; grain, veins and wet sheens are procedural.  Drops are domes that show the leaf upside down, as a water lens does, with a window reflection.
The camera dives at the big drop at 788-793 and eases back out (lens shot)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from wingpose import Pchip
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 200
reset(); S = setup(SP, bounces=2, trans=2, scale=SC, thresh=.01, clamp=0., transp=False); W_ = world((.0008, .003, .0015), 1.); cam = camera(fstop=.09)
G = np.load(ROOT + '/assets/gen/leaf.npz'); P = G['P'].astype(float); NS, NT_ = P.shape[0], P.shape[1]
def scr(a): return np.stack([(a[..., 0] - 602) / 100 * (a[..., 2] + 10) / 10, a[..., 2], (252 - a[..., 1]) / 100 * (a[..., 2] + 10) / 10], -1)
def img(p): i = bpy.data.images.load(ROOT + '/assets/gen/' + p); i.colorspace_settings.name = 'Linear Rec.709'; return i
def only(m, sh): return m.done(sh)
cN = scr(P)
def on(xu, yu):
    d = (P[..., 0] - xu) ** 2 + (P[..., 1] - yu) ** 2; i, j = np.unravel_index(np.argmin(d), d.shape); i = np.clip(i, 6, NS - 7); j = np.clip(j, 6, NT_ - 7); a = cN[i + 6, j] - cN[i - 6, j]; b = cN[i, j + 6] - cN[i, j - 6]; n = np.cross(a, b); n /= np.linalg.norm(n); return cN[i, j], (n if n[1] < 0 else -n)
def empty(n): o = bpy.data.objects.new(n, None); bpy.context.collection.objects.link(o); return o
SHE = [empty('sheen%d' % i) for i in range(5)]; RSH = empty('rollshade')
# ---- blade
m = NT('leaf'); u = m.uv(); q = m.sep(u); co = m.n('TexCoord', out='Object'); t = m.m2('ABSOLUTE', m.sub(m.mul(q[1], 2.), 1.))
def shift(v, d): return m.n('VectorMath', props=dict(operation='ADD'), i0=v, i1=d)
rel = lambda sc, dt, r, d: m.sub(m.noise(shift(co, (-d, 0, d)), sc, dt, r), m.noise(shift(co, (d, 0, -d)), sc, dt, r))                # relief lit from the upper left
fine, mid = rel(95., 2., .55, .0035), rel(30., 3., .55, .010); cell = m.n('TexVoronoi', out='Distance', Vector=co, Scale=64.); soft = m.noise(co, 5., 3., .5)
vs = m.add(m.mul(q[0], 5.41), m.mul(t, -.40)); fr = m.sub(m.m2('FRACT', m.mul(vs, 2.6)), .5); vein = m.mul(m.map(m.m2('ABSOLUTE', fr), 0., .055, 1., 0.), m.mul(m.map(t, .03, .30, 0., 1.), m.map(t, .97, .55, .15, 1.))); vlit = m.mul(m.map(m.m2('ABSOLUTE', m.sub(fr, .075)), 0., .07, 1., 0.), m.map(t, .97, .5, .1, 1.))
net = m.n('TexVoronoi', out='Distance', props=dict(feature='DISTANCE_TO_EDGE'), Vector=co, Scale=15.); netl = m.map(net, 0., .07, 1., 0.)
gk = m.attr('gk'); g = m.add(1., m.mul(gk, m.add(m.add(m.mul(fine, 2.3), m.mul(mid, 1.1)), m.mul(m.sub(.42, cell), .55)))); g = m.mul(g, m.add(.93, m.mul(soft, .14))); g = m.mul(g, m.sub(1., m.mul(vein, .13))); g = m.mul(g, m.add(1., m.mul(vlit, .08))); g = m.mul(g, m.sub(1., m.mul(netl, .045)))
def near(o, p=1.):
    x = m.t.nodes.new('ShaderNodeTexCoord'); x.object = o; return m.pow(m.map(m.n('VectorMath', out='Value', props=dict(operation='LENGTH'), i0=x.outputs['Object']), 0., 1., 1., 0.), p)
g = m.mul(g, m.sub(1., m.mul(m.map(near(RSH), .0, .35), .55))); E_ = m.n('CombineColor', Red=m.attr('er'), Green=m.attr('eg'), Blue=m.attr('eb')); sh = m.emis(E_, m.mul(g, 1.))
gn = m.m2('MAXIMUM', m.add(m.add(m.mul(fine, 7.), m.mul(mid, 3.)), .72), 0.)                                                         # wet sheens break up on the grain
for o, c0, k0, c1, k1 in zip(SHE, ((.030, .300, .175), (.025, .260, .150), (.030, .290, .180), (.035, .42, .12), (.03, .42, .17)), (.50, .50, .52, .9, .8), ((.30, .66, .47), (.42, .78, .56), (.32, .75, .55), (.12, .75, .42), (.12, .70, .45)), (.42, .50, .42, .35, .30)):
    a = near(o); sh = m.adds(sh, m.emis(c0, m.mul(m.mul(m.pow(a, 1.2), m.map(gn, .1, 1.6, .35, 1.6)), k0)), m.emis(c1, m.mul(m.mul(m.pow(a, 5.), m.map(gn, .25, 1.5, .15, 1.7)), k1)))
LM = m.done(sh); V, F, uv = grid(cN); c_ = G['col'] * G['sh'][..., None] + G['ca']; gkv = np.where(G['up'], np.interp(P[..., 0], (230, 330, 640, 900, 1090), (.55, 1., .95, .6, .5)), np.interp(P[..., 0], (280, 420, 640, 860, 1090), (.35, .55, .75, .6, .45))) * np.clip(G['de'] / 7., .15, 1)
lf = mesh('leaf', V, F, LM, uv, attrs=dict(er=c_[..., 0].ravel(), eg=c_[..., 1].ravel(), eb=c_[..., 2].ravel(), gk=gkv.ravel()))
# ---- stems: straight and slim, lit from the left
def stem(p, r0, r1, lit, dark, y=.3):
    m = NT('stem'); n = m.sep(m.n('NewGeometry', out='Normal')); k = m.map(m.add(m.mul(n[0], -1.), m.mul(m.sub(m.noise(m.n('TexCoord', out='Object'), 26., 3., .6), .5), .25)), -.10, .55); m.done(m.emis(m.mix(k, dark, lit), 1.)); s = np.linspace(0, 1, 40)[:, None]; C = np.array([(*p0, y) for p0 in p]); C = np.array([[np.interp(v, np.linspace(0, 1, len(C)), C[:, k]) for k in range(3)] for v in s[:, 0]]); tubes('stem', [scr(C)], [np.linspace(r0, r1, 40)], m.m, 6)
stem([(273.5, 455), (277.5, 474), (283, 545)], .034, .026, (.42, .36, .03), (.10, .12, .01), -.08); stem([(976, 256), (992.5, 545)], .058, .070, (.60, .40, .035), (.018, .055, .008), .0); stem([(1003, 330), (1029, 545)], .040, .048, (.23, .145, .04), (.022, .028, .009), .9); stem([(1105, 250), (1112, 290), (1126, 345), (1150, 545)], .042, .052, (.33, .185, .06), (.035, .03, .010), 1.2)
# ---- companions, a little out of focus
def kn(P, S_, n): c = Pchip(S_, np.asarray(P, float)); return np.array([c(t) for t in np.linspace(0, 1, n)])
def surface(UP, MD, LO, SS, NS, NT_, bulge=.16, *_):
    U, M_, L_ = [kn(c, SS, NS) for c in (UP, MD, LO)]; t = np.linspace(-1, 1, 2 * NT_ + 1); a = np.abs(t); e = a ** .92; P = np.where((t < 0)[None, :, None], M_[:, None] * (1 - e)[None, :, None] + U[:, None] * e[None, :, None], M_[:, None] * (1 - e)[None, :, None] + L_[:, None] * e[None, :, None]); s = np.linspace(0, 1, NS)[:, None]; P[..., 2] -= bulge * np.sin(np.clip(s, 0, 1) * math.pi) ** .5 * np.sin(np.pi * a[None]); return P, U, M_, L_
m = NT('dark'); u = m.uv(); q = m.sep(u); co = m.n('TexCoord', out='Object'); t = m.sub(m.mul(q[1], 2.), 1.); at_ = m.m2('ABSOLUTE', t); vs = m.sub(m.mul(q[0], 9.), m.mul(at_, 1.1)); vein = m.map(m.m2('ABSOLUTE', m.sub(m.m2('FRACT', vs), .5)), 0., .07, 1., 0.); n1 = m.noise(co, 1.1, 3., .5); n2 = m.noise(co, 7., 4., .6); k = m.mul(m.map(n1, .30, .72, .35, 1.7), m.add(.72, m.mul(n2, .55))); k = m.mul(k, m.add(1., m.mul(vein, .30))); k = m.mul(k, m.map(at_, 0., .05, .5, 1.)); c = m.mix(m.map(n1, .5, .8), (.0035, .030, .0075), (.007, .070, .022)); c = m.mix(m.map(m.add(t, m.mul(m.sub(n2, .5), .25)), .02, -.22), c, (.030, .058, .018)); wet = m.mul(m.map(m.noise(co, 3.2, 4., .62), .60, .74), m.map(t, .0, .2)); edge = m.map(at_, .965, 1., 0., 1.)
D = m.done(m.adds(m.emis(c, k), m.emis((.02, .20, .15), m.mul(wet, .55)), m.emis((.10, .16, .045), m.mul(m.mul(edge, m.map(t, .1, -.1, .25, 1.)), .55))))
K2 = [0, .15, .35, .6, .85, 1.]
for UU, MM, LL, y in ((((800, 364), (850, 330), (930, 316), (1030, 322), (1130, 345), (1215, 380)), ((800, 364), (860, 358), (950, 356), (1050, 366), (1140, 378), (1215, 380)), ((800, 364), (850, 395), (930, 440), (1040, 478), (1140, 460), (1215, 380)), 1.4), (((1078, 236), (1095, 212), (1140, 198), (1200, 196), (1270, 206), (1320, 230)), ((1078, 236), (1110, 236), (1160, 238), (1210, 238), (1270, 236), (1320, 230)), ((1078, 236), (1100, 262), (1150, 280), (1210, 282), (1270, 266), (1320, 230)), 1.6), (((-140, 420), (-80, 380), (-10, 372), (60, 392), (110, 430), (150, 480)), ((-140, 420), (-90, 420), (-20, 425), (50, 440), (100, 460), (150, 480)), ((-140, 420), (-100, 470), (-30, 500), (50, 505), (110, 500), (150, 480)), 5.)):
    f3 = lambda c: [(a, b, y) for a, b in c]; p_, *_r = surface(f3(UU), f3(MM), f3(LL), K2, 120, 40, .12, 1, 0.); v_, f_, u_ = grid(scr(p_)); mesh('dl', v_, f_, D, u_)
# ---- bed of blossoms far behind, painted and already out of focus
m = NT('bed'); tx = m.t.nodes.new('ShaderNodeTexImage'); tx.image = img('leaf_bed.exr'); tx.extension = 'EXTEND'; m.set(tx.inputs[0], m.uv()); m.done(m.emis(tx.outputs[0], .66)); q = [at(x, y, 60.) for x, y in ((-400, -260), (1600, -260), (1600, 780), (-400, 780))]; mesh('bed', q, [(0, 1, 2, 3)], m.m, np.array([(0, 1), (1, 1), (1, 0), (0, 0)], float), smooth=False)
# ---- water
def water(kind):
    """seen through the drop: the leaf and its surroundings upside down; dark refracting rim with a thin bright line; window reflection and one hard glint"""
    m = NT('water%d' % kind); oi = m.t.nodes.new('ShaderNodeObjectInfo'); r = m.n('SeparateColor', out='Red', Color=oi.outputs['Color']); sd = oi.outputs['Random']; L_ = m.sep(oi.outputs['Location']); d = m.sep(m.n('VectorMath', props=dict(operation='SUBTRACT'), i0=m.n('NewGeometry', out='Position'), i1=oi.outputs['Location'])); px, pz = m.m2('DIVIDE', d[0], r), m.m2('DIVIDE', m.sub(m.m2('DIVIDE', d[2], r), .06), .60)
    fc = m.facing(.5); R2 = m.m2('MINIMUM', m.add(m.mul(px, px), m.mul(pz, pz)), 1.); k = m.add(.030, m.mul(m.mul(R2, R2), .30)); dv = m.add(L_[1], 10.); cu = m.add(.5, m.m2('DIVIDE', L_[0], m.mul(dv, 1.204))); cv = m.add(.508, m.m2('DIVIDE', L_[2], m.mul(dv, .512)))
    tx = m.t.nodes.new('ShaderNodeTexImage'); tx.image = SK; tx.extension = 'EXTEND'; m.set(tx.inputs[0], m.n('CombineXYZ', X=m.sub(cu, m.mul(px, k)), Y=m.sub(cv, m.mul(pz, m.mul(k, 2.35))))); inside = tx.outputs[0]
    p3 = m.n('CombineXYZ', X=px, Y=pz, Z=m.mul(sd, 9.)); w1 = m.noise(p3, 1.7, 3., .55); ca_ = m.n('TexVoronoi', out='Distance', props=dict(feature='DISTANCE_TO_EDGE'), Vector=m.n('CombineXYZ', X=m.add(m.mul(px, 1.), m.mul(w1, 1.2)), Y=m.add(m.mul(pz, .8), m.mul(w1, .7)), Z=sd), Scale=2.1); lines = m.map(ca_, .0, .085, 1., 0.)
    right = m.map(m.add(px, m.mul(m.sub(w1, .5), .5)), .02, .42); body = m.mix(m.mul(right, .78 if kind == 0 else .4), inside, (.018, .030, .006)); body = m.mix(m.mul(m.mul(lines, right), .55), body, (.22, .40, .05)); low = m.mul(m.map(pz, -.15, -.75), m.map(m.m2('ABSOLUTE', m.sub(px, .12)), .75, .25)); body = m.mix(m.mul(low, .50), body, (.55, .80, .10))
    rim = m.map(fc, .52, .80); body = m.mix(m.mul(rim, .88), body, (.010, .022, .004)); line = m.mul(m.map(fc, .80, .93), m.map(m.noise(p3, 1.3, 2., .5), .36, .62, .35, 1.25)); body = m.mix(m.m2('MINIMUM', line, 1.), body, (.62, .82, .17))
    def quad(cx, cz, a, b, ro, e0, e1): x, z = m.sub(px, cx), m.sub(pz, cz); u_ = m.m2('DIVIDE', m.add(m.mul(x, math.cos(ro)), m.mul(z, math.sin(ro))), a); v_ = m.m2('DIVIDE', m.sub(m.mul(z, math.cos(ro)), m.mul(x, math.sin(ro))), b); return m.map(m.pow(m.add(m.pow(m.m2('ABSOLUTE', u_), 3.), m.pow(m.m2('ABSOLUTE', v_), 3.)), .3333), e1, e0)
    h = quad(-.38, .02, .34, .56, -.30, .72, 1.08) if kind == 0 else quad(-.16, -.02, .66, .66, -.1, .62, 1.10); hot = quad(-.36, .04, .24, .40, -.30, .4, 1.1) if kind == 0 else quad(-.14, .0, .46, .44, 0., .3, 1.1); body = m.mix(m.mul(h, .93), body, m.mix(hot, (.92, .72, .16), (1.06, .82, .62)))
    gl = quad(.34, .46, .060, .085, .5, .5, 1.); arc = quad(.52, -.42, .20, .05, .85, .4, 1.1); return m.done(m.adds(m.emis(body, 1.), m.emis((1., 1., .92), m.mul(gl, 2.4)), m.emis((.8, 1., .6), m.mul(arc, .55))))
SK = img('leaf_skin.exr'); WT = [water(0), water(1)]
def drop(xu, yu, r_, hh=.72, kind=0, seed=0):
    """a dome standing on the blade, leaning up the picture"""
    q = np.random.RandomState(int(seed)); th = np.linspace(0, math.pi, 72)[:, None]; ph = np.linspace(0, 2 * math.pi, 145)[None]; w = 1 + .035 * np.sin(2 * ph + q.rand() * 6) + .022 * np.sin(3 * ph + q.rand() * 6); c = np.cos(th); X = np.stack([np.sin(th) * np.cos(ph) * w, np.sin(th) * np.sin(ph) * w, np.where(c > 0, c * hh, c * .30) * np.ones_like(ph)], -1) * r_; v_, f_, _ = grid(X); o = mesh('drop', v_, f_, WT[int(kind)]); p, n = on(xu, yu); o.location = p + n * r_ * .12; o.color = (r_, 0, 0, 1)
    z = (Vector(n) * .52 + Vector((0, 0, .85))).normalized(); x = Vector((1, 0, .10)); x = (x - z * x.dot(z)).normalized(); o.rotation_euler = Matrix((x, z.cross(x), z)).transposed().to_euler(); return o
big = None
for x, y, r_, h, kd, sd in G['drops']: o = drop(x, y * .9864, r_ / 100, h, kd, sd); big = big or o
RR = .185; roll = drop(388, 229, RR, .74, 0, 21); rx = Pchip([700, 762, 772, 780, 784, 788, 789.2, 790.5, 794], np.array([(388, 229), (384, 232), (376, 243), (358, 277), (345, 310), (336, 374), (333, 398), (333, 455), (333, 640)], float)); RSH.rotation_euler = (0, 0, 0)
for f in np.arange(704, 796, .5):
    x, y = rx(f)
    if f <= 789: p, n = on(x, y); roll.location = p + n * RR * .12; RSH.scale = (RR * 1.75, 3., RR * 1.05)
    else: roll.location = at(x, y, -.55); RSH.scale = (.001, 3., .001)
    RSH.location = roll.location + Vector((.10 * RR, 0, -.32 * RR)); st = 0 if f < 770 else min((f - 770) / 16., 1.) * .22; roll.scale = (1 - st * .5, 1 - st * .3, 1 + st)
    for o in (roll, RSH): o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
bpy.context.view_layer.update()
# wet sheens wander slowly over the blade
for q, kv in zip(SHE, (((700, 556, 326, 1.15, .70), (730, 568, 324, 1.20, .75), (756, 636, 288, 1.65, .92), (780, 632, 298, 1.6, .9), (787, 632, 298, 1.5, .9), (794, 624, 241, 1.0, .45), (828, 610, 226, 1.4, .5), (850, 600, 226, 1.5, .55)), ((700, 862, 208, .36, .26), (730, 868, 206, .40, .28), (756, 846, 214, .70, .26), (780, 846, 216, .70, .26), (787, 846, 216, .7, .26), (794, 838, 181, .72, .2), (850, 836, 186, .7, .2)), ((700, 414, 346, .42, .28), (756, 420, 344, .50, .32), (850, 420, 340, .5, .3)), ((700, 930, 84, .10, .06), (735, 940, 84, .14, .08), (756, 982, 92, .34, .20), (850, 985, 92, .36, .20)), ((700, 1036, 160, .30, .20), (756, 1044, 142, .46, .24), (850, 1044, 142, .44, .24)))):
    for f, x, y, sx, sy in kv: p, n = on(x, y); q.location = p; q.scale = (sx, 9., sy); q.rotation_euler = (0, -.30, 0); q.keyframe_insert('location', frame=f); q.keyframe_insert('scale', frame=f)
# ---- camera: slow drift, dive at the drop, ease back
bp = np.array(on(698, 144)[0]) + np.array([0, -.02, 0])
KC = ((700, .985, 700, 145, 0.), (730, 1., 698, 146, 0.), (756, 1.002, 692, 147, .001), (780, 1.02, 688, 144, .0), (786, 1.045, 687, 142, .0), (788, 1.08, 687, 138, .0), (790, 1.17, 690, 131, .0), (791.5, 1.6, 716, 126, 0.), (793, 2.25, 742, 120, 0.), (796, 1.85, 730, 142, 0.), (800, 1.52, 697, 168, 0.), (808, 1.36, 674, 190, 0.), (818, 1.27, 640, 222, 0.), (832, 1.2, 588, 250, 0.), (850, 1.15, 560, 262, 0.)); CP = Pchip([k[0] for k in KC], np.array([k[1:] for k in KC], float))
for f in np.arange(702, 850, .5):
    sc, px, py, ro = CP(f); D_ = (bp[1] + 10.) / sc; ox, oz = (px - 602) / 1000 * D_, (252 - py) / 1000 * D_; c, s_ = math.cos(ro), math.sin(ro); off = np.array([ox * c - oz * s_, 0, ox * s_ + oz * c]); cam.location = (bp[0] - off[0], bp[1] - D_, bp[2] - off[2]); cam.rotation_mode = 'XYZ'; cam.rotation_euler = (math.pi / 2, -ro, 0); cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f); cam.data.dof.focus_distance = D_ - .25; cam.data.dof.keyframe_insert('focus_distance', frame=f)
cam.data.dof.aperture_fstop = .125
finish('leaf', FR, SC, SP)
