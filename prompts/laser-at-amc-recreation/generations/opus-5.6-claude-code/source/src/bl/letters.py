"""Title lockup in glass, film frames 922-1056. Outlines from assets/gen/glyphs.json (reference pixels at frame 1012)."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from wingpose import Pchip
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 200
reset(); S = setup(SP, bounces=16, trans=16, scale=SC, thresh=.015, clamp=10.); world((0, 0, 0), 0.); cam = camera()
J = json.load(open(ROOT + '/assets/gen/glyphs.json'))
def glass(name, tint, ior=1.45, spread=.03, em=None, body=None, clear=.62):
    m = NT(name); co = m.n('TexCoord', out='Object'); geo = m.t.nodes.new('ShaderNodeNewGeometry'); fr = m.n('Fresnel', IOR=ior); R = None
    for i, k in enumerate(((1, 0, 0), (0, 1, 0), (0, 0, 1))): g = m.n('BsdfRefraction', Color=tuple(p * q for p, q in zip(k, tint)), Roughness=0., IOR=ior + spread * (i - 1)); R = g if R is None else m.adds(R, g)
    s = m.mixs(fr, R, m.n('BsdfAnisotropic', Color=(1, 1, 1), Roughness=.02))
    s = m.mixs(clear, s, m.n('BsdfTransparent', Color=(.93, .96, 1.)))
    if body: v = m.val('body', 0.); s = m.adds(s, m.emis(body, v))
    return m, s
def letter(key_, mats, ext, bev, res=3):
    c = bpy.data.curves.new(key_, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = ext; c.bevel_depth = bev; c.bevel_resolution = res; c.offset = -bev * .9; P = [np.array(q) for q in J[key_]]; ctr = np.array([(min(q[:, 0].min() for q in P) + max(q[:, 0].max() for q in P)) / 2, (min(q[:, 1].min() for q in P) + max(q[:, 1].max() for q in P)) / 2])
    for q in P:
        s = c.splines.new('POLY'); s.points.add(len(q) - 1); v = np.c_[(q[:, 0] - ctr[0]) / 100, -(q[:, 1] - ctr[1]) / 100, np.zeros(len(q)), np.ones(len(q))]; s.points.foreach_set('co', v.ravel().astype('f4')); s.use_cyclic_u = True
    t = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(t); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); o = bpy.data.objects.new(key_, me); bpy.context.collection.objects.link(o); me.materials.clear(); [me.materials.append(m) for m in mats]
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: nz = f.normal.z; f.material_index = 1 if .12 < nz < .93 else 2 if -.93 < nz < -.12 else 0; f.smooth = False
    bm.to_mesh(me); bm.free(); return o, ctr
# edge light: thin bevel strip, colour drifts along the letter (cream, pink, blue, green), brighter where it faces the sun
def edgemat(name, cols, gain, dim=1., anim=None):
    m = NT(name); g = m.t.nodes.new('ShaderNodeNewGeometry'); w = g.outputs['Position']; n = m.noise(w, .55, 2., .5, .8); fine = m.noise(w, 5., 3., .6); hue = m.ramp(m.map(n, .30, .70, 0., 1., False), *cols); d = m.n('VectorMath', out='Value', props=dict(operation='DOT_PRODUCT'), i0=g.outputs['Normal'], i1=(-.62, -.25, .74)); face = m.map(d, -.5, .9, .35, 1.15); v = m.val('g', gain)
    if anim: m.anim('g', anim)
    e = m.emis(hue, m.mul(m.mul(m.mul(face, m.map(fine, .3, .7, .65, 1.2)), v), dim)); return m.done(m.adds(e, m.n('BsdfAnisotropic', Color=(.5, .5, .5), Roughness=.12)))
CC = ((0., (.08, .28, 1.)), (.20, (.30, .90, 1.)), (.38, (1., .92, .78)), (.58, (1., .74, .60)), (.76, (1., .25, .38)), (1., (.40, .30, 1.)))
gm, gs = glass('glass', (.97, .98, 1.)); GL = gm.done(gs); ga = ((922, 2.6), (950, 2.2), (975, 2.0), (1012, 1.9), (1040, 1.0), (1056, .25)); E1 = edgemat('ed', CC, .8, 1., ga); E2 = edgemat('ed2', CC, .8, .5, ga)
rm, rs = glass('red', (1., .006, .05), 1.45, .01, body=(.92, .001, .045), clear=.15); rm.anim('body', ((922, .05), (956, .06), (970, .14), (985, .28), (1000, .62), (1010, .85), (1030, .80), (1044, .30), (1056, .05))); RG = rm.done(rs); RC = ((0., (1., .05, .10)), (.5, (1., .32, .28)), (1., (1., .12, .20))); ra = ((922, 1.0), (956, 1.0), (985, 1.1), (1012, 1.3), (1040, .7), (1056, .15)); R1 = edgemat('rd', RC, .8, 1., ra); R2 = edgemat('rd2', RC, .8, .3, ra)
root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root)
#      scale vs frame 1012, screen offset at the frame centre
RT = Pchip([922, 934, 940, 946, 952, 956, 960, 970, 984, 1000, 1012, 1040, 1056], np.array([(1.32, 0, 38), (1.31, 0, 37), (1.29, 0, 36), (1.265, 0, 35), (1.222, 0, 33), (1.198, 0, 30), (1.178, 2, 26), (1.105, 4, 10), (1.058, 2, 5), (1.024, 0, 1), (1., 0, 0), (.976, -3, 2), (.965, -4, 3)], float))
# extra slide per letter while they arrive (measured: S as unit, L comes from the left), turn and depth stretch
SL = Pchip([920, 932, 936, 940, 942, 946, 950, 952, 956, 962, 970, 980, 990], np.array([(520, -230), (318, -140), (272, -106), (227, -67), (197, -50), (155, -23), (111, -2), (92, 5), (66, 8), (36, 6), (17, 2), (7, 0), (0, 0)], float)); MUL = dict(L=0, bar=0, S=1., E=1.32, R=1.62, A1=.82, T1=.9, a=.98, m=1.3, c=1.62)
ORD = dict(L=0, bar=0, S=1, E=2, R=3, A1=1.6, T1=1.9, a=2.4, m=3., c=3.6)
for k in J:
    red = k in ('a', 'm', 'c', 'A1', 'T1'); sm = k in ('A1', 'T1'); o, ctr = letter(k, (RG, R1, R2) if red else (GL, E1, E2), .035 if sm else .10 if red else .085, .012 if sm else .032 if red else .026, 2 if sm else 4); o.rotation_mode = 'XYZ'; i = ORD[k]
    for f in np.arange(921, 1057.5, .5 if False else 1.):
        sc, ox, oy = RT(f); dy = 10. * (1 / sc - 1); px, py = (ctr[0] - 602) * sc + 602 + ox, (ctr[1] - 252) * sc + 252 + oy
        s_, l_ = SL(min(f, 990.)); px += l_ if k == 'L' else s_ * MUL[k]; late = np.clip((966 - f) / 40., 0, 1)
        o.location = at(px, py, dy); rz = .62 * late ** 1.25 + .5 * np.clip((934 - f) / 10., 0, 1); o.rotation_euler = (math.pi / 2 + .05 * late, 0, rz + .16 * np.clip((f - 958) / 60, 0, 1) - .16)
        z_ = 1 + (3. if red else 8.5) * np.clip((960 - f) / 30., 0, 1) ** 1.35; o.scale = (1, 1, z_)
        if k == 'bar': g = np.clip((f - 962) / 14., .001, 1); o.scale = (g, 1, 1)
        for p in ('location', 'rotation_euler', 'scale'): o.keyframe_insert(p, frame=f)
# what the glass sees: the limb behind it (plate from the GL shot) and soft strips around it
pl = ROOT + '/work/earth_plate.png'
if os.path.exists(pl):
    m = NT('plate'); im = bpy.data.images.load(pl); im.colorspace_settings.name = 'sRGB'; tx = m.t.nodes.new('ShaderNodeTexImage'); tx.image = im; m.t.links.new(m.uv(), tx.inputs[0]); m.done(m.emis(tx.outputs[0], 1.25)); y = 5.; k = (y + 10) / 10; w, h = 12.04 * k * 1.25, 5.04 * k * 1.25; q = mesh('plate', [(-w / 2, y, -h / 2 + .3), (w / 2, y, -h / 2 + .3), (w / 2, y, h / 2 + .3), (-w / 2, y, h / 2 + .3)], [(0, 1, 2, 3)], m.m, [(0, 0), (1, 0), (1, 1), (0, 1)], smooth=False); q.visible_camera = False; q.visible_shadow = False
T = at(620, 230)
for loc, sz, c, s_ in (((-3, 4, 6), (7, .5), (1., .82, .62), 7.), ((5, 2, 6), (6, .35), (.25, .9, 1.), 6.), ((-8, -2, 2), (.5, 5), (1., .75, .6), 5.), ((8, -2, 1), (.5, 6), (.12, .25, 1.), 8.), ((0, -4, -6), (9, .5), (1., .25, .30), 4.), ((-3, -8, 8), (5, .25), (1., .95, .9), 4.), ((4, -8, -8), (3, .3), (.2, .25, 1.), 6.), ((3, 6, -5), (6, .8), (.6, .06, .3), 4.)): card(loc, T, sz, c, s_ * .8)
finish('letters', FR, SC, SP)
