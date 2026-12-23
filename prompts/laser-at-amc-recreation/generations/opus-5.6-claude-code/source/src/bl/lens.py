"""Projector head, film frames 58-140. Laid out in reference pixels at frame 100; the camera drifts right and tilts up into the whip."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from wingpose import Pchip
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 200
reset(); S = setup(SP, bounces=10, trans=10, scale=SC, thresh=.015, clamp=10.); world((.0006, .0008, .0010), 1.); cam = camera(fstop=.11); r = np.random.RandomState(3)
W = lambda x, y, d=0.: np.array(at(x, y, d))
def metal(name, base=(.030, .031, .034), rough=.30, bump=.10, metallic=1., brushed=0., scr=.4):
    m = NT(name); co = m.n('TexCoord', out='Object'); g = m.noise(m.n('Mapping', Vector=co, Scale=(1.5, 1.5, 38.)) if brushed else co, 18., 4., .65); dirt = m.noise(co, 2.4, 6., .65); s_ = m.noise(m.n('Mapping', Vector=co, Rotation=(0, .5, 0), Scale=(1., 1., 60.)), 3., 2., .5); h = m.add(m.mul(g, .5), m.mul(m.map(s_, .66, .72), scr)); nm = m.bump(h, bump, .02); b = m.mix(m.map(dirt, .35, .7), base, tuple(c * 1.9 for c in base)); return m.done(m.n('BsdfPrincipled', Base_Color=b, Metallic=metallic, Roughness=m.map(m.add(m.mul(dirt, .7), m.mul(g, .3)), .3, .7, rough * .75, rough * 1.35), Normal=nm))
BODY = metal('body', (.010, .0105, .012), .34, .14, .9); FIN = metal('fin', (.42, .41, .40), .30, .06, 1., 1.); STEEL = metal('steel', (.42, .43, .45), .15, .04, 1., 1., .2); DARK = metal('dark', (.010, .010, .012), .42, .1, .8)
def plate(P, y0, y1, mat, bev=.03, seg=3):
    P = [W(x, y, 0.) for x, y in P]; n = len(P); V = [(p[0], y0, p[2]) for p in P] + [(p[0], y1, p[2]) for p in P]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]; o = mesh('plate', V, F, mat, smooth=False); import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'ANGLE'
    return o
up = plate([(565, 22), (1300, 52), (1310, 424), (492, 424), (489, 410), (497, 385), (502, 345)], 0., 1.4, BODY, .035); lo = plate([(487, 432), (1310, 432), (1320, 640), (450, 640)], .03, 1.4, BODY, .03)
cut = bpy.data.objects.new('cut', None)
bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=1.93, depth=6., location=tuple(W(990, 300, .2)), rotation=(math.pi / 2, 0, 0)); cy = bpy.context.object; cy.hide_render = True; cy.display_type = 'WIRE'
for o in (up, lo): b = o.modifiers.new('hole', 'BOOLEAN'); b.object = cy; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; o.modifiers.move(len(o.modifiers) - 1, 0)
def lathe(prof, c, axis, mat, n=160, name='lathe', sq=1.):
    """profile [(along axis, radius)] around an axis through c"""
    ax = np.array(axis, float); ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 0, 1.]); u /= np.linalg.norm(u); v = np.cross(u, ax); th = np.linspace(0, 2 * math.pi, n + 1)[None, :, None]; a = np.array([p[0] for p in prof])[:, None, None]; R = np.array([p[1] for p in prof])[:, None, None]; P = np.array(c) + ax * a + (u * np.cos(th) + v * np.sin(th) * sq) * R; V_, F_, uv = grid(P); return mesh(name, V_, F_, mat, uv)
fr = (0, 1, 0); C0 = W(990, 300, 0.)
# bezel and stepped dish behind the glass
lathe([(-.06, 1.93), (-.075, 1.90), (-.06, 1.87), (.10, 1.86), (.12, 1.80), (.50, 1.72), (.52, 1.62), (.95, 1.40), (1.05, .4), (1.05, 0.)], C0, fr, DARK); lathe([(-.09, 1.945), (-.105, 1.93), (-.09, 1.915), (-.06, 1.93)], C0, fr, STEEL)
# cooling fins: long rounded ribs that run into the round recess
for i in range(11):
    yr = 122 + i * 25.5; xr = 990 - math.sqrt(max(190. ** 2 - (yr - 300) ** 2, 0.)) - 3; xr = min(xr, 872) if i else 905; xl = 596 - i * 9.5; yl = yr - .20 * (xr - xl); R = .075
    a, b = W(xl, yl, -.02), W(xr, yr, -.02); d = b - a; L = np.linalg.norm(d); d /= L; n_ = np.cross(d, [0, 1, 0]); th = np.linspace(-math.pi * .5, math.pi * .5, 15); t = np.r_[0, .012, np.linspace(.03, .97, 24), .988, 1.]; pr = np.r_[.0, .75, np.ones(24), .75, 0.]; P = a + d * (t[:, None, None] * L) + (n_ * np.sin(th)[None, :, None] * R * 1.15 + np.array([0, -1., 0]) * np.cos(th)[None, :, None] * R * 1.5) * pr[:, None, None]; V_, F_, uv = grid(P); mesh('fin', V_, F_, FIN, uv)
# barrel: stack of knurled rings, axis almost across the frame
ax = np.array([-1., -.42, -.10]); ax /= np.linalg.norm(ax)
def ring_at(x, y, d): return W(x, y, d)
bc = ring_at(905, 306, -.55); prof = [(-.6, .70), (-.2, .70)]; z = -.2
for i in range(7): prof += [(z + .012, .70), (z + .03, .735 - i * .022), (z + .085, .735 - i * .022), (z + .10, .67 - i * .022), (z + .125, .67 - i * .022)]; z += .125
prof += [(z + .01, .50), (z + .10, .485), (z + .12, .44), (z + .11, .36), (z - .1, .34), (z - .1, 0.)]; lathe(prof, bc, ax, STEEL, 200)
# glass element: thick lens
glass = NT('lens'); fg = glass.fresnel(1.5); glass.done(glass.mixs(glass.map(fg, .02, .5, .10, 1., False), glass.mixs(.55, glass.n('BsdfTransparent', Color=(.86, .95, .92)), glass.n('BsdfGlass', Color=(.9, 1., .96), Roughness=0., IOR=1.18)), glass.n('BsdfAnisotropic', Color=(1, 1, 1), Roughness=.03)))
th = np.linspace(0, math.pi, 60)[:, None]; ph = np.linspace(0, 2 * math.pi, 121)[None]; X = np.stack([np.sin(th) * np.cos(ph) * .74, np.cos(th) * np.ones_like(ph) * .62, np.sin(th) * np.sin(ph) * 1.17], -1); V_, F_, _ = grid(X); el = mesh('elem', V_, F_, glass.m); el.location = W(988, 302, -.75)
lathe([(-.02, 1.19), (-.035, 1.21), (0., 1.225), (.03, 1.21), (.02, 1.19)], (0, 0, 0), fr, STEEL).name = 'hoop'
hp = bpy.data.objects['hoop']; hp.scale = (.635, 1, 1); hp.location = W(988, 302, -.62)
# right side: polished collar, thin concentric hoops, threaded shaft
sx = np.array([1., -.25, .02]); lathe([(0, .15), (.0, .38), (.03, .43), (.10, .44), (.13, .40), (.20, .39), (.22, .46), (.34, .47), (.36, .40), (.50, .38), (.52, .30), (.60, .30)], W(1112, 304, -.35), sx, STEEL, 180)
for k, (cx, R, sq) in enumerate(((1048, 1.75, .40), (1062, 1.60, .38), (1036, 1.42, .30))): o = lathe([(-.02, R + .012), (-.03, R), (-.02, R - .012), (.02, R - .012), (.03, R), (.02, R + .012), (-.02, R + .012)], (0, 0, 0), fr, STEEL, 200); o.scale = (sq, 1, 1); o.location = W(cx, 292, -.25 + .1 * k)
for k in range(20): x = 1172 + k * 13.; R = .60 * math.exp(-k * .015); o = lathe([(-.022, R * .82), (-.012, R), (.012, R), (.022, R * .82)], W(x, 303 - k * .3, -.3), np.array([1., -.25, .22]), STEEL, 140)
lathe([(0, .46), (3.2, .44)], W(1168, 303, -.3), sx, DARK)
lathe([(-.02, .10), (0., .30), (.02, .31), (.03, .28)], W(1088, 292, -.62), sx, STEEL)
# handle, peg, ledge, screws, vents, switches, engraving
TB = metal('tb', (.16, .20, .20), .22, .03, 1.); cv = [(974, 112), (978, 86), (985, 58), (998, 38), (1020, 29), (1060, 28), (1160, 31), (1330, 38)]; tubes('handle', [np.array([W(x, y, -.35) for x, y in cv])], [.062], TB, 6)
led = plate([(640, 25), (1000, 44), (1000, 50), (872, 56), (700, 42)], -.16, .3, TB, .03); tubes('peg', [np.array([W(690, 26, -.1), W(692, 0, -.1), W(697, -14, -.1)])], [.030], STEEL, 4); plate([(655, 13), (725, 17), (752, 29), (640, 24)], -.2, .2, TB, .012)
for x, y in ((585, 48), (572, 100), (512, 398), (1180, 82), (1185, 400), (505, 460), (1190, 470), (640, 405)): lathe([(-.03, 0.), (-.03, .035), (-.012, .05), (.02, .052)], W(x, y, 0.), fr, STEEL, 40)
for i in range(3): c = W(530 + i * 31, 340 + i * 8, 0.); plate([(521 + i * 31, 322 + i * 8), (539 + i * 31, 325 + i * 8), (537 + i * 31, 338 + i * 8), (519 + i * 31, 336 + i * 8)], -.10, .02, DARK, .012); tubes('sw', [np.array([W(529 + i * 31, 334 + i * 8, -.1), W(525 + i * 31, 356 + i * 8, -.22)])], [.055], STEEL, 5)
for i in range(6):
    for j in range(3): lathe([(-.008, .055), (-.022, .046), (-.008, .036), (.03, .034)], W(514 + i * 11.2 - j * 2, 376 + i * 1.5 + j * 11, 0.), fr, FIN, 28)
eng = NT('eng'); eng.done(eng.n('BsdfPrincipled', Base_Color=(.22, .21, .20), Roughness=.4))
for i in range(30): row = r.randint(0, 4); x = 690 + r.uniform(0, 74) + row * 4; y = 432 + row * 13 + (x - 690) * .22; plate([(x, y), (x + r.uniform(1.5, 6), y + .8), (x + r.uniform(1.5, 6), y + 3.4), (x, y + 2.8)], -.006, .01, eng.m, 0)
for i in range(14): a = W(r.uniform(520, 760), r.uniform(60, 420), -.012); b_ = a + np.array([r.uniform(.3, 2.2), 0, -r.uniform(.05, .5)]); tubes('scr', [np.array([a, (a + b_) / 2 + [0, 0, .01], b_])], [.0025], STEEL, 1)
cb = [np.array([W(1204, 470, -.4), W(1100, 520, -.5), W(980, 560, -.4)])]; tubes('cab', cb, [.07], DARK, 5)
# light: the fan itself rakes across the ribs; cool key from upper right; warm kick; teal wash on the control panel for the last beats
co = [(58, (.35, 1., .95)), (70, (1., .55, .75)), (90, (1., .62, .74)), (104, (1., .84, .72)), (124, (1., .90, .70)), (140, (1., .88, .72))]
fan = light('fan', W(1010, 296, -2.2), W(620, 230, 0.), 420, (1, 1, 1), .5, spread=2.4); fan2 = light('fan2', W(880, 250, -1.0), W(560, 210, 0.), 70, (1, 1, 1), .35, spread=2.6); inn = light('inn', W(985, 300, .55), W(990, 300, -4), 60, (1, 1, 1), .7)
for l in (fan, fan2, inn):
    e0 = l.data.energy
    for f, c in co: l.data.color = c; l.data.keyframe_insert('color', frame=f)
    for f, k in ((58, 0.), (62, .4), (64, 3.), (70, 1.6), (80, 1.), (124, 1.1), (140, 1.3)): l.data.energy = e0 * k; l.data.keyframe_insert('energy', frame=f)
light('top', W(900, -260, -2.5), W(900, 40, 0.), 170, (.55, 1., .92), 1.4); light('strip', W(760, -160, .4), W(760, 40, -.1), 60, (1., .95, .80), .8); light('rk', W(1500, 40, -4.), W(1120, 300, -.3), 190, (.60, .95, 1.), .8); light('rk2', W(1330, 620, -3.5), W(1100, 330, -.3), 120, (1., .82, .66), .6); light('low', W(700, 720, -2.5), W(900, 480, 0.), 26, (1., .80, .70), .8); light('edge', W(330, 200, -.4), W(560, 230, .2), 30, (1., .7, .85), 1.)
tl = light('teal', W(690, 330, -1.5), W(610, 400, 0.), 60, (.10, 1., .80), .5, spread=2.2); [(setattr(tl.data, 'energy', 95 * k), tl.data.keyframe_insert('energy', frame=f)) for f, k in ((58, 0.), (124, 0.), (127, 1.), (140, 1.2))]
card(tuple(W(700, -500, -7)), tuple(W(900, 250, 0)), (7, 1.2), (.7, 1., .95), 1.6, .5); card(tuple(W(1700, 250, -5)), tuple(W(1100, 300, 0)), (1., 5), (1., .9, .8), 2.2, .4)
#       x shift, y shift of the body corner (reference px), scale
KC = Pchip([58, 66, 72, 80, 90, 100, 110, 118, 124, 127, 130, 134, 138, 141], np.array([(74, 6, .955), (66, 5, .962), (58, 4, .97), (42, 3, .98), (18, 1, .99), (0, 0, 1.), (-20, -4, 1.004), (-33, -8, 1.008), (-42, -8, 1.01), (-46, 8, 1.012), (-49, 78, 1.012), (-52, 370, 1.012), (-54, 1100, 1.01), (-54, 1700, 1.01)], float))
for f in np.arange(56, 141, .5):
    dx, dy, sc = KC(f); D = 10. / sc; cam.location = (-(dx) / 1000 * D, -D, dy / 1000 * D); cam.rotation_euler = (math.pi / 2, 0, math.radians(-.0)); cam.keyframe_insert('location', frame=f); cam.data.dof.focus_distance = D - .35; cam.data.dof.keyframe_insert('focus_distance', frame=f)
finish('lens', FR, SC, SP)
