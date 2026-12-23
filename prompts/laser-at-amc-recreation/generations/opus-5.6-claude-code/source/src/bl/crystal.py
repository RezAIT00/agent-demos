"""Crystal flower, film frames 572-634: thick glass petals around a white-hot core that crumble into shards.  Seen from above."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import tracks
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 160
reset(); S = setup(SP, bounces=14, trans=14, scale=SC, thresh=.025, clamp=5., transp=False); cam = camera(fstop=.11, focus=9.6); rng = np.random.RandomState(5); F0, F1 = 572, 634
# world: soft boxes for the glass to pick up; camera rays see the navy backdrop
w = world(); t = w.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); N = NT('dummy'); N.t = t
co = t.nodes.new('ShaderNodeTexCoord'); q = N.sep(co.outputs['Generated']); d = lambda v, s_: N.m2('POWER', N.m2('MAXIMUM', N.n('VectorMath', out='Value', props=dict(operation='DOT_PRODUCT'), i0=co.outputs['Generated'], i1=tuple(np.array(v) / np.linalg.norm(v))), 0.), s_)
env = None
for v, s_, c in (((-.8, -.6, -.35), 14., (.10, .45, 2.2)), ((-.3, -.5, .9), 22., (2.4, .55, .75)), ((.9, -.3, .4), 14., (1.2, .10, .42)), ((.5, -.7, -.7), 20., (1.3, .20, .40)), ((.1, -1., .15), 90., (3.0, 2.2, 2.5)), ((-.55, -.8, .3), 160., (3.2, 2.6, 3.)), ((.6, -.8, .2), 160., (3.4, 2.4, 2.5)), ((-.9, .1, .5), 24., (.30, .14, 1.1))):
    e = N.mix(d(v, s_), (0, 0, 0), c); env = e if env is None else N.mix(1., env, e, 'ADD')
lp = t.nodes.new('ShaderNodeLightPath'); win = t.nodes.new('ShaderNodeTexCoord'); wx = N.sep(win.outputs['Window']); navy = N.mix(N.map(wx[0], 0., .42), N.mix(N.map(wx[1], 0., 1.), (.0015, .046, .185), (.0010, .020, .092)), (.0020, .0016, .0085)); st = N.mix(lp.outputs['Is Camera Ray'], env, navy); t.links.new(st, bg.inputs[0]); bg.inputs[1].default_value = 1.
root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root)
for f in range(F0 - 1, F1 + 2):
    x, y, r = tracks.core(f); root.location = at(x, y); root.scale = [float(r / 115) ** .55] * 3; root.rotation_euler = (0, math.radians((f - F0) * .10), 0)
    for p in ('location', 'scale', 'rotation_euler'): root.keyframe_insert(p, frame=f)
def glass(name, tint, em, rough=.03, ior=1.46, wr=.30, ridge=True):
    m = NT(name); geo = m.n('TexCoord', out='Object'); r_ = m.attr('rad'); nz = m.noise(geo, 3.2, 6., .62, .8); vz = m.n('TexVoronoi', out='Distance', props=dict(feature='DISTANCE_TO_EDGE'), Vector=geo, Scale=4.5); fz = m.noise(geo, 14., 3., .6)
    va = m.attr('va'); sv = m.n('CombineXYZ', X=m.mul(va, 5.5), Y=m.mul(r_, .9), Z=m.attr('sd')); st = m.noise(sv, 1.6, 3., .62); s2 = m.noise(sv, 5.5, 2., .6)                 # ridges that run out along each petal
    hh = m.add(m.add(m.mul(st, 1.7), m.mul(s2, .45)), m.add(m.mul(nz, .35), m.mul(vz, .22))) if ridge else m.add(nz, m.add(m.mul(vz, .8), m.mul(fz, .15)))
    b = m.t.nodes.new('ShaderNodeBsdfPrincipled'); I = lambda k: next(x for x in b.inputs if x.name == k); col = m.mix(m.map(st if ridge else nz, .32, .68), tuple(c * .55 for c in tint) if ridge else tint, tuple(min(1, c * 1.25 + .05) for c in tint)); m.set(I('Base Color'), col); m.set(I('Roughness'), rough); m.set(I('IOR'), ior); m.set(I('Transmission Weight'), 1.); m.set(I('Normal'), m.bump(hh, wr, .10))
    if hasattr(I('Coat Weight'), 'default_value'): m.set(I('Coat Weight'), .3)
    g = m.mul(m.pow(m.map(r_, .15, 1., 1., 0., smooth=False), 2.0), m.map(nz, .30, .72, .12, 1.4)); g = m.mul(g, m.map(st, .35, .65, .25, 1.5)) if ridge else g; return m.done(m.adds(b.outputs[0], m.emis(em, m.mul(g, .15))))
G = [glass('mag', (.92, .035, .17), (1., .02, .12)), glass('red', (.85, .012, .055), (1., .01, .05)), glass('vio', (.50, .07, .55), (.60, .02, .40)), glass('blu', (.22, .42, 1.), (.06, .10, .8)), glass('pnk', (1., .36, .46), (1., .08, .20))]
def fbm(p, seed, oc=4, sc=1.):
    r = np.random.RandomState(seed); o = 0; a = 1.
    for i in range(oc):
        k = r.normal(0, 1, (5, 3)) * sc * 2.1 ** i; ph = r.rand(5) * 6.283; o = o + a * np.sin(p @ k.T + ph).sum(-1) / 5; a *= .55
    return o
def cellular(p, seed, sc):
    """distance-to-edge style facets: nearest of random planes gives cut-crystal flats"""
    r = np.random.RandomState(seed); C = r.uniform(-1.6, 1.6, (260, 3)) * [2.6, .5, 2.6]; d = np.linalg.norm(p[..., None, :] - C / sc * 1., axis=-1); i = d.argmin(-1); nrm = r.normal(0, 1, (260, 3)); nrm /= np.linalg.norm(nrm, axis=1)[:, None]; return ((p - C[i] / sc) * nrm[i]).sum(-1)
def petal(ang, L, W, lift, mat, seed, tilt=0.):
    """closed, lobed glass petal in the x-z plane (y towards the camera is negative); shape keys: whole -> crumbled"""
    n, k = 70, 44; u = np.linspace(0, 1, n); v = np.linspace(-1, 1, k); U, V = np.meshgrid(u, v, indexing='ij'); r = np.random.RandomState(seed); wd = W * (.24 + .76 * np.sin(np.pi * np.clip(U * .78 + .05, 0, 1)) ** .8) * np.sqrt(np.clip(1 - np.clip((U - .80) / .20, 0, 1) ** 2.4, 0, 1)); wd *= 1 + .05 * np.sin(U * 17 + seed)
    X = .95 + U * L; Z = V * wd; H = -lift * np.sin(U * np.pi * .8) - .20 * (V ** 2) * wd + .09 * np.sin(V * 7 + seed) * U + .16 * np.sin(U * 9 + V * 3 + seed); th = .035 + .22 * np.sqrt(np.clip(1 - V ** 2, 0, 1)) * (.35 + .65 * np.sin(np.pi * np.clip(U, 0, 1)) ** .5) * np.sqrt(np.clip(1 - np.clip((U - .8) / .2, 0, 1) ** 2, .02, 1))
    c, s_ = math.cos(ang), math.sin(ang); P = []
    for sg in (-1, 1): P.append(np.stack([X * c - Z * s_, H + sg * th * .5 + tilt * U, X * s_ + Z * c], -1))
    a = np.concatenate([P[0], P[1][:, ::-1]], 1)                       # tube-like loop around the petal
    K = a.shape[1]; idx = np.arange(n * K).reshape(n, K); Fc = np.stack([idx[:-1], np.roll(idx[:-1], -1, 1), np.roll(idx[1:], -1, 1), idx[1:]], -1).reshape(-1, 4); V0 = a.reshape(-1, 3); rad = np.repeat(u, K); va = np.tile(np.r_[v, v[::-1]], n)
    d0 = np.array([c, 0, s_]); nn = np.stack([fbm(V0, seed + q, 5, 1.6) for q in range(3)], -1); edge = smooth_(.25, 1., rad)[:, None]; cr = cellular(V0, seed, 1.) ; crum = V0 + nn * (.05 + .20 * edge) + (cr * .55)[:, None] * np.array([.25, 1., .25]) * (.35 + edge) + d0 * edge * (.18 + .30 * fbm(V0, seed + 9, 3, 2.4)[:, None]); base = V0 + nn * .035 * (.4 + edge)
    o = mesh('petal', base, np.r_[Fc, [np.r_[idx[-1]][::-1]]] if False else Fc, mat, None, attrs=dict(rad=rad, va=va, sd=np.full(len(rad), seed * 3.7))); o.parent = root; o.shape_key_add(name='b'); sk = o.shape_key_add(name='c'); sk.data.foreach_set('co', crum.astype('f4').ravel())
    for f, vv in ((572, .0), (580, .10), (590, .26), (606, .46), (636, .85)): sk.slider_max = 2.; sk.value = vv; sk.keyframe_insert('value', frame=f)
    return o
def smooth_(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
D = math.radians; PET = [(167, 2.85, .80, .5, 0), (199, 2.75, .82, .3, 1), (228, 2.8, .88, .5, 3), (262, 2.9, .84, .3, 0), (296, 2.9, .88, .5, 1), (330, 3.1, .92, .3, 0), (2, 3.2, .90, .5, 1), (33, 3.25, .86, .3, 2), (66, 3.0, .92, .5, 0), (101, 2.9, .90, .3, 1), (135, 2.75, .80, .5, 0)]
for i, (a, L, W, l, g) in enumerate(PET): petal(D(a), L, W, l * .55, G[g], 10 + i, tilt=-.35 if i % 2 else .1)
for i in range(7): petal(D(i * 51.4 + 20), rng.uniform(1.9, 2.4), .50, .2, G[[0, 1, 4, 2][i % 4]], 60 + i, tilt=.55)
# ---- shards: elongated, faceted crystals that break off and drift outwards
def crystal(r, L, R):
    k = r.randint(5, 8); a = np.sort(r.rand(k) * .6 + np.arange(k)) / k * 6.283; rr = R * r.uniform(.7, 1.15, k); V = [(-L * .5 * r.uniform(.8, 1.1), r.uniform(-.2, .2) * R, r.uniform(-.2, .2) * R)]
    for x, m in ((-.32, .85), (.24, 1.)): V += [(x * L * r.uniform(.85, 1.15), rr[j] * m * math.cos(a[j]), rr[j] * m * math.sin(a[j])) for j in range(k)]
    V.append((L * .5 * r.uniform(.8, 1.2), r.uniform(-.3, .3) * R, r.uniform(-.3, .3) * R)); F = [(0, 1 + (j + 1) % k, 1 + j) for j in range(k)] + [(1 + j, 1 + (j + 1) % k, 1 + k + (j + 1) % k, 1 + k + j) for j in range(k)] + [(1 + k + j, 1 + k + (j + 1) % k, 1 + 2 * k) for j in range(k)]; return V, F
SG = [glass('sm', (1., .30, .55), (1., .05, .25), .015, 1.52, .04, False), glass('sv', (.62, .40, 1.), (.5, .05, .9), .015, 1.52, .04, False), glass('sr', (1., .16, .26), (1., .03, .06), .015, 1.52, .04, False), glass('sc', (1., .82, .92), (1., .3, .5), .01, 1.55, .03, False), glass('sb', (.40, .55, 1.), (.1, .1, .9), .015, 1.52, .04, False)]
for i in range(620):
    r = np.random.RandomState(900 + i); big = i < 34; L = r.uniform(.30, .62) if big else r.uniform(.06, .26) * (1.6 if r.rand() < .15 else 1); V, F = crystal(r, L, L * r.uniform(.16, .34)); a = r.rand() * 6.283; r0 = r.uniform(1.5, 2.8) if big else r.uniform(2.3, 4.5) ; left = math.cos(a) < -.3
    o = mesh('sh', V, F, SG[(4 if r.rand() < .5 else 1) if left and r.rand() < .6 else r.randint(0, 4)], smooth=False, attrs=dict(rad=np.full(len(V), min(r0 / 3.4, .95)))); o.parent = root; t0 = r.uniform(572, 606); sp = r.uniform(.006, .022) * (1.4 if big else 1); y0 = r.uniform(-1.5, -.2) if big else r.uniform(-1.1, .7); ax = r.normal(0, 1, 3); ax /= np.linalg.norm(ax); s0 = r.uniform(-.07, .07); q0 = Quaternion((r.normal(), r.normal(), r.normal(), r.normal())).normalized(); al = Vector((math.cos(a), 0, math.sin(a))).to_track_quat('X', 'Z')
    if r.rand() < .55: q0 = al
    o.rotation_mode = 'QUATERNION'; drift = r.normal(0, .003, 3)
    for f in range(F0 - 2, F1 + 3, 4):
        g = max(f - t0, 0); rr = r0 + sp * g * (1 + .4 * math.exp(-g / 8)) * 1.0 - .55 * (1 - min(1, max(0, (f - t0 + 6) / 10))); o.location = (rr * math.cos(a) + drift[0] * g, y0 + drift[1] * g, rr * math.sin(a) + drift[2] * g); o.rotation_quaternion = Quaternion(tuple(ax), s0 * (f - F0)) @ q0; k = smooth_(t0 - 6, t0 + 4, f) if not big else smooth_(t0 - 8, t0 + 6, f); o.scale = [max(float(k), .001)] * 3
        for p in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p, frame=f)
# ---- the core: light source for all the glass
cm = NT('core'); cv = cm.val('s'); cm.done(cm.emis((1., .80, .90), cv)); cm.anim('s', [(572, 11.), (580, 5.), (604, 6.5), (620, 8.), (634, 9.)])
V, F, uv = grid(np.array([[(1.02 * math.sin(a) * math.cos(b), .25 + .55 * math.cos(a), 1.02 * math.sin(a) * math.sin(b)) for b in np.linspace(0, 6.2832, 48)] for a in np.linspace(0, math.pi, 24)])); o = mesh('core', V, F, cm.m, uv); o.parent = root
for n_, p, e, c, s_ in (('k1', at(-150, 620, -6), 420, (.12, .38, 1.), 2.2), ('k2', at(620, -260, -5), 520, (1., .10, .34), 3.), ('k3', at(1350, 200, -5), 380, (.62, .12, 1.), 2.5), ('k4', at(1000, 640, -6), 260, (1., .16, .30), 2.5)): light(n_, p, tuple(at(740, 280)), e, c, s_)
finish('crystal', FR, SC, SP)
