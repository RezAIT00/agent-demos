"""Crystal shards on black, film frames 635-690: real glass.  Geometry, camera move and facet tilts come from src/shard_geo.py (assets/gen/shards.json);
the light room around the crystal is assets/gen/shard_env.exr.  Front faces are clear polished glass; the faces behind them split the light into colours."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 200
reset(); S = setup(SP, bounces=14, trans=14, scale=SC, thresh=.015, clamp=14.); S.cycles.glossy_bounces = 10; S.cycles.blur_glossy = 0.
G = json.load(open(ROOT + '/assets/gen/shards.json')); rng = np.random.RandomState(3)
w = world((0, 0, 0), 1.); t = w.node_tree; et = t.nodes.new('ShaderNodeTexEnvironment'); et.image = bpy.data.images.load(ROOT + '/assets/gen/shard_env.exr'); et.image.colorspace_settings.name = 'Linear Rec.709'; t.links.new(et.outputs[0], next(n for n in t.nodes if n.type == 'BACKGROUND').inputs[0]); w.cycles.sampling_method = 'NONE'
cam = camera(fstop=.06); cam.rotation_mode = 'QUATERNION'; pq = None
for f, x, y, z, *b in G['cam']:
    R, Fw, U = np.array(b).reshape(3, 3); m = Matrix(((R[0], U[0], -Fw[0]), (R[1], U[1], -Fw[1]), (R[2], U[2], -Fw[2]))); q = m.to_quaternion()
    if pq and q.dot(pq) < 0: q.negate()
    pq = q; cam.location = (x, y, z); cam.rotation_quaternion = q; cam.data.dof.focus_distance = max(-1.05 - y, 1.6); cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_quaternion', frame=f); cam.data.dof.keyframe_insert('focus_distance', frame=f)
LOBE = ((-1., (.60, 0, 0)), (-.5, (.40, .30, 0)), (0., (0, .45, .05)), (.5, (0, .25, .33)), (1., (0, 0, .62)))
def vadd(m, a, b, k=None): return m.n('VectorMath', props=dict(operation='ADD'), i0=a, i1=m.n('VectorMath', props=dict(operation='SCALE'), i0=b, Scale=k) if k is not None else b)
def noisevec(m, v, scale, detail=3., rough=.5): return m.n('VectorMath', props=dict(operation='SUBTRACT'), i0=m.n('TexNoise', out='Color', Vector=v, Scale=scale, Detail=detail, Roughness=rough), i1=(.5, .5, .5))
def flat(m):
    """the true plane of the face (attribute 'nc'; warped outlines would otherwise shade as triangles), else the surface itself"""
    Ng = m.n('NewGeometry', out='Normal'); V3 = []
    for q in ('nc0', 'nc1', 'nc2'): a = m.t.nodes.new('ShaderNodeAttribute'); a.attribute_name = q; V3.append(a.outputs['Vector'])
    def lerp(k, a, b): x = m.t.nodes.new('ShaderNodeMix'); x.data_type = 'VECTOR'; m.set(x.inputs[0], k); m.set(x.inputs[4], a); m.set(x.inputs[5], b); return x.outputs[1]
    tk = m.val('tk'); m.anim('tk', ((642, 0.), (656, 1.), (670, 2.))); v = lerp(m.m2('MINIMUM', tk, 1.), lerp(0., V3[0], V3[0]), V3[1]); v = lerp(m.m2('MAXIMUM', m.sub(tk, 1.), 0.), v, V3[2]); dot = m.n('VectorMath', out='Value', props=dict(operation='DOT_PRODUCT'), i0=v, i1=Ng); ln = m.n('VectorMath', out='Value', props=dict(operation='LENGTH'), i0=v); sg = m.m2('SIGN', dot)
    on = m.m2('GREATER_THAN', ln, .5); return vadd(m, m.n('VectorMath', props=dict(operation='SCALE'), i0=v, Scale=m.mul(sg, on)), Ng, m.sub(1., on))
def front(name, tint=(1, 1, 1), ior=1.5, wave=.02, rough=0.):
    """polished face: one refraction, one reflection, a whisper of unevenness"""
    m = NT(name); co = m.n('TexCoord', out='Object'); N = flat(m); nm = m.n('VectorMath', props=dict(operation='NORMALIZE'), i0=vadd(m, N, noisevec(m, co, 1.6, 4.), wave)); fr = m.n('Fresnel', IOR=ior, Normal=nm)
    return m.done(m.mixs(fr, m.n('BsdfRefraction', Color=tint, Roughness=rough, IOR=ior, Normal=nm), m.n('BsdfAnisotropic', Color=(1, 1, 1), Roughness=.004 + rough, Normal=nm)))
def back(name, ior=1.5, spread=.05, cell=.0, cs=2., warp=.03, ws=1.5, fine=0., stretch=(1, 1, 1), tint=(1, 1, 1), rough=0.):
    """face behind: tilted as the facet search asks (attribute 'tilt'), broken into flat cells and gentle waves, with spectral dispersion"""
    m = NT(name); co = m.n('TexCoord', out='Object'); co = m.n('VectorMath', props=dict(operation='MULTIPLY'), i0=co, i1=stretch); N = flat(m)
    if cell: wv = vadd(m, co, noisevec(m, co, cs * .9, 2.), .5 / cs); vo = m.t.nodes.new('ShaderNodeTexVoronoi'); m.set(vo.inputs['Vector'], wv); vo.inputs['Scale'].default_value = cs; N = vadd(m, N, m.n('VectorMath', props=dict(operation='SUBTRACT'), i0=vo.outputs['Color'], i1=(.5, .5, .5)), cell * 2)
    if warp: N = vadd(m, N, noisevec(m, co, ws, 3., .45), warp * 2.6)
    if fine: N = vadd(m, N, noisevec(m, co, ws * 6., 5., .62), fine * 2.6)
    nm = m.n('VectorMath', props=dict(operation='NORMALIZE'), i0=N); fr = m.n('Fresnel', IOR=ior, Normal=nm); R = None
    for k, c in LOBE: g = m.n('BsdfRefraction', Color=tuple(a * b for a, b in zip(c, tint)), Roughness=rough, IOR=ior + spread * k, Normal=nm); R = g if R is None else m.adds(R, g)
    return m.done(m.mixs(fr, R, m.n('BsdfAnisotropic', Color=(1, 1, 1), Roughness=.004 + rough, Normal=nm)))
F0 = front('f0'); FP = front('fp', (1., .90, .97), wave=.03); FI = front('fi', (1., .93, .98), wave=.09); FS = front('fs', (.92, .62, .84), wave=.05)
BK = dict(clean=back('clean', spread=.03, warp=.02, ws=.8), rain=back('rain', spread=.11, warp=.045, ws=1., cell=.04, cs=.9), cloud=back('cloud', spread=.022, cell=.05, cs=1.1, warp=.06, ws=.9, fine=.008, stretch=(1, 1, .6)), cloud2=back('cloud2', spread=.028, cell=.07, cs=1.2, warp=.06, ws=1., fine=.008), ice=back('ice', spread=.04, cell=.12, cs=1.8, warp=.08, ws=1.5, fine=.012), smoke=back('smoke', spread=.02, cell=.05, cs=1., warp=.05, ws=.9, tint=(.85, .55, .75)), rod=back('rod', cell=.07, cs=1.6, warp=.04, ws=1.4), spike=back('spike', spread=.035, cell=.04, cs=1.2, warp=.03, ws=1.), white=back('white', spread=.02, warp=.02, ws=.8), slab=back('slab', spread=.02, warp=.035, ws=.8), side=back('side', spread=.03, warp=.012, ws=.8), gem=back('gem', cell=.13, cs=2.6, warp=.08, ws=2., fine=.012, tint=(1., .62, .80)))
BEV = front('bev', (1., .95, 1.), wave=.02)
ST = {'A.win': 'clean', 'A.dark': 'clean', 'A.bri': 'cloud', 'T.win': 'slab', 'T.bri': 'cloud2', 'B.left': 'cloud', 'B.bri': 'cloud', 'C.up': 'cloud', 'C.lo': 'cloud', 'C.cap': 'clean'}
for s in G['sol']:
    V, B = np.array(s['V']), np.array(s['B']); n = len(V); F, M, T = [], [], []; E = {}; mats = [dict(smoke=FS, ice=FI).get(s['st'], FP if s['name'] in 'ABC' else F0), BK['side']]
    for fn, ix in s['F'].items():
        st = ST.get(s['name'] + '.' + fn, s['st'] if s['st'] in BK else 'clean'); mats.append(BK[st]); a = V[ix]; nz = np.cross(a[1] - a[0], a[2] - a[0]); ar = sum(np.cross(a[i] - a[0], a[i + 1] - a[0]) for i in range(1, len(a) - 1)); ix = ix if ar[1] < 0 else ix[::-1]
        F += [ix, [i + n for i in ix[::-1]]]; M += [0, len(mats) - 1]; T += [[s['nf'][fn]] * 3, s['nb'][fn]]
        for i, j in zip(ix, ix[1:] + ix[:1]): E[(i, j)] = 1
    for i, j in E:
        if (j, i) not in E: F.append([j, i, i + n, j + n]); M.append(1); T.append([(0, 0, 0)] * 3)
    mats.append(BEV); P = np.vstack([V, B]); o = mesh(s['name'], P, F, None, smooth=False)
    for q in mats: o.data.materials.append(q)
    o.data.polygons.foreach_set('material_index', M); T = np.array(T, 'f4')
    for k in range(3): a = o.data.attributes.new('nc%d' % k, 'FLOAT_VECTOR', 'FACE'); a.data.foreach_set('vector', T[:, k].ravel())
    mv = np.array(s['mv']); mv = np.concatenate([mv, mv], 1); o.shape_key_add(name='b')
    ex = [(628, 0, 1, -1), (642, 0, 1, 0), (656, 1, 1, 0), (670, 2, 1, 0), (692, 2, 1, 1)]     # carry the last move on a little past the measured frames
    for f, k, _a, e in ex:
        off = mv[k] + (0 if e == 0 else (mv[0] - mv[1]) * .5 if e < 0 else (mv[2] - mv[1]) * .8); kb = o.shape_key_add(name=str(f)); kb.data.foreach_set('co', (P + off).ravel())
        for g, *_r in ex: kb.value = float(g == f); kb.keyframe_insert('value', frame=g)
    for c in fcurves(o.data.shape_keys):
        for k in c.keyframe_points: k.interpolation = 'LINEAR'
    b = o.modifiers.new('b', 'BEVEL'); b.width = s['bev']; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .25; b.use_clamp_overlap = True; b.material = len(mats) - 1
# loose crystals: small many-sided stones, tumbling
import bmesh
for g in G['gem']:
    q = np.random.RandomState(g['k'] + 40); p = q.normal(0, 1, (15, 3)); p /= np.linalg.norm(p, axis=1)[:, None]; p *= g['r'] * q.uniform(.85, 1.1, (15, 1)) * np.array([1., .9, .8]); bm = bmesh.new(); [bm.verts.new(v) for v in p]; bmesh.ops.convex_hull(bm, input=bm.verts); me = bpy.data.meshes.new('gem'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('gem', me); bpy.context.collection.objects.link(o); me.materials.append(BK['gem']); _k = 1.8; _c = np.array(G['cam'][min(range(len(G['cam'])), key=lambda i: abs(G['cam'][i][0] - 656))][1:4]); o.location = _c + (np.array(g['p']) - _c) * _k; o.scale = (_k,) * 3; o.rotation_mode = 'XYZ'; b = o.modifiers.new('b', 'BEVEL'); b.width = g['r'] * .05; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = .2
    r0, r1 = q.uniform(0, 6, 3), q.uniform(-1, 1, 3)
    for f in (630, 694): o.rotation_euler = tuple(r0 + r1 * (f - 630) * .035); o.keyframe_insert('rotation_euler', frame=f)
finish('shards', FR, SC, SP)
