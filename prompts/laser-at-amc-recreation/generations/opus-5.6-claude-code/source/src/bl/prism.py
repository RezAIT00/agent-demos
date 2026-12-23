"""Prism storm, film frames 680-728: a stack of real glass bars and cut cubes, dark world, a few small saturated light cards.  What reads as facets is refraction and total internal reflection."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from wingpose import Pchip
A = args(); FR = frames(A[0]); SC = int(A[1]) if len(A) > 1 else 100; SP = int(A[2]) if len(A) > 2 else 160; SEED = int(os.environ.get('SEED', 4))
reset(); S = setup(SP, bounces=22, trans=22, scale=SC, thresh=.02, clamp=5.); cam = camera(fstop=.16); rng = np.random.RandomState(SEED)
# world: almost black, with slow violet and blue clouds so the glass is never empty
w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.5; no.inputs['Detail'].default_value = 2.; rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], no.inputs['Vector']); nt.links.new(no.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
e = rp.color_ramp.elements; e[0].position = .33; e[0].color = (.004, .0, .014, 1); e[1].position = .72; e[1].color = (.03, .13, 1.0, 1); m_ = e.new(.55); m_.color = (.15, .006, .52, 1); bg.inputs[1].default_value = 1.
clear = dispersive('clear', (.97, .97, 1.), 1.50, .045); blue = dispersive('blue', (.55, .78, 1.), 1.52, .045); viol = dispersive('viol', (.82, .70, 1.), 1.54, .05); smoke = dispersive('smoke', (.62, .60, .80), 1.52, .05)
cle2 = dispersive('cle2', (.97, .97, 1.), 1.30, .05); blu2 = dispersive('blu2', (.60, .80, 1.), 1.32, .05); vio2 = dispersive('vio2', (.84, .70, 1.), 1.34, .05); smo2 = dispersive('smo2', (.60, .58, .80), 1.30, .05)
E1 = edge('e1', (.75, .85, 1.), 1.6); E2 = edge('e2', (1., .75, .95), 1.8)
def P(x, y, d=0.): return np.array(at(x, y, d))
sq = lambda r, ro=0., f=1.: [(r * math.cos(ro + k * math.pi / 2) * f, r * math.sin(ro + k * math.pi / 2)) for k in range(4)][::-1]
G1 = (0,) * 8
def glass(p0, p1, sec, mat, ed=E1, **k): return bar('g', p0, p1, sec, G1, mat, ed, bevel=k.pop('bevel', .010), nseg=2, **k)
# hero bar: square section, edge towards the camera, running down to the right; its two faces show the long spectral streaks
glass(P(262, 118, -.3), P(806, 318, -.5), sq(.80, .02), clear, c0=(.75, .3), c1=(-.6, .4), seed=1)
glass(P(-90, 60, 1.6), P(330, 205, 1.4), sq(1.05, .5), viol, c0=(0, 0), c1=(.5, 0), seed=2); glass(P(790, 300, 1.2), P(1330, 470, 1.4), sq(.95, .4), smoke, c0=(.5, .2), seed=3)
# leaning blue bar on the left, seen through two faces
glass(P(262, -90, .2), P(232, 330, -.1), sq(.92, .30), blue, c1=(.35, -.5), seed=4)
# upper right: crossed bars that catch the big flare
glass(P(470, -70, .9), P(620, 230, .6), sq(.62, .2), clear, seed=5); glass(P(690, 190, .3), P(1010, -60, .7), sq(.60, .75), clear, E2, seed=6); glass(P(960, -80, 1.8), P(1130, 560, 1.5), sq(1.05, .25), smoke, seed=7); glass(P(720, -90, 2.4), P(1300, 150, 2.2), sq(.9, .6), blue, seed=8)
# the lower tier: a bar sawn into cubes and wedges, every block turned a little differently -> the kaleidoscope row
def block(c, r, mat, rot, seed, cut=.0, ed=E1):
    q = np.random.RandomState(seed); V = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float); V += q.uniform(-cut, cut, V.shape); F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    if q.rand() < .45: V[7] = V[[3, 5, 6]].mean(0) * .98; V[6] = V[6] * .9                       # a sawn-off corner
    o = mesh('blk', V * r, F, mat, smooth=False); b = o.modifiers.new('b', 'BEVEL'); b.width = .012; b.segments = 1; b.limit_method = 'ANGLE'; o.data.materials.append(ed); b.material = 1; o.location = c; o.rotation_mode = 'XYZ'; dr = q.uniform(-1, 1, 3) * .10
    for f in (676, 732): o.rotation_euler = tuple(np.array(rot) + dr * (f - 700) / 24.); o.keyframe_insert('rotation_euler', frame=f)
    return o
k = 0
for (x0, y0, x1, y1, n, r, dy) in ((-10, 318, 780, 500, 5, .74, -.6), (30, 500, 640, 610, 4, .72, -1.3), (640, 420, 1240, 560, 4, .74, .3), (900, 215, 1250, 330, 2, .80, 1.3)):
    for i in range(n):
        t = (i + .5) / n; c = P(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + rng.normal(0, 6), dy + rng.normal(0, .12)); block(c, r * rng.uniform(.82, 1.05), [cle2, cle2, blu2, vio2, smo2][rng.randint(5)], (rng.uniform(.35, 1.1), rng.uniform(-.4, .4) + .34, rng.uniform(.3, 1.1)), 40 + k, .16, [E1, E2][k % 2]); k += 1
# splinters in the air, some very close and out of focus
for i in range(70):
    near = i < 16; d = rng.uniform(-6.5, -3.) if near else rng.uniform(-2., 1.2); c = P(rng.uniform(-60, 1260), rng.uniform(-40, 540), d); r = np.exp(rng.uniform(math.log(.02), math.log(.09))) * (1.2 if near else 1.); L = r * rng.uniform(1.5, 6.); a = rng.uniform(0, 3.14); v = np.array([math.cos(a), rng.uniform(-.5, .5), math.sin(a)]); o = bar('spl', -v * L / 2, v * L / 2, [(-r, 0), (0, r * .5), (r, 0), (0, -r * .5)], G1, clear, E1, c0=(.8, .2), c1=(-.5, .4), seed=90 + i, nseg=2, bevel=0); vel = rng.normal(0, 1, 3) * (.05, .10, .05); spin = rng.uniform(-.09, .09, 3); o.rotation_mode = 'XYZ'
    for f in (676, 732): o.location = c + vel * (f - 700); o.rotation_euler = tuple(spin * (f - 700)); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
# big soft glass that sweeps past the lens while we dive in
for i, (x, y, d, R, f0) in enumerate(((1050, 260, -6.4, .85, 686), (240, 60, -6.8, .60, 688), (820, 120, -6., .45, 684), (420, 420, -6.9, .5, 685))):
    o = glass((-1.2 * R, 0, -.9 * R), (1.2 * R, 0, .9 * R), sq(R * .55, .3), [blue, clear, viol, clear][i], seed=140 + i); c = P(x, y, d); s_ = np.sign(x - 560)
    for f in (676, f0, 698): g = (f - f0) / 10.; o.location = c + np.array([s_ * .75, -1.2, -.12 * s_]) * g * (1.6 if g > 0 else .8); o.keyframe_insert('location', frame=f)
# light cards: small and hot.  (from, size, colour, strength); the colours turn from violet to cyan and pale gold during the shot
wt, cy, bl, vi, mg, rd, gn, cr = (1., .95, 1.), (.05, .75, 1.), (.02, .12, 1.), (.32, .03, 1.), (1., .02, .38), (1., .02, .06), (.05, 1., .22), (1., .90, .62)
def an(*k): return k
early, late = an((684, 1.), (703, 1.), (712, .25), (718, .05)), an((694, .0), (702, .5), (709, 1.8), (716, 2.4), (724, 1.8))
CARDS = [((2.5, 7, 5.2), (1.8, 1.6), wt, 42, None), ((-1.5, 6, 2.6), (.8, 3.6), wt, 20, None), ((-6, 5, 5), (2.8, 4.2), cy, 9, None), ((-8, 3, -1), (2.0, 5.5), bl, 12, None), ((7, 6, 3), (4.0, 1.8), cy, 10, None), ((8, 2, -3), (1.6, 4.2), bl, 12, None), ((-3, 8, -3.5), (3.6, 1.8), mg, 12, early), ((1.8, 7, -5.5), (4.6, 2.0), rd, 12, early), ((-7, -3, -5), (3.6, 2.8), rd, 10, early), ((5, -5, -6), (3.4, 2.2), mg, 10, early), ((0, -9, -7), (4.6, 1.4), wt, 11, None), ((-5, -8, 5), (1.6, 3.6), cy, 11, None), ((6, -7, 5), (3.4, 1.3), wt, 11, None), ((0, 9, .4), (6., .6), vi, 20, early), ((-9, -2, 4), (2.4, 2.4), vi, 16, early), ((3.4, 9, -.8), (.7, .7), gn, 30, None), ((9, -2, 1), (1.2, 3.8), wt, 10, None), ((-2.5, -10, 1), (1.0, 4.4), bl, 13, None), ((-1, 10, -1.6), (5., 1.6), (.55, .22, 1.), 6, early), ((3, 10, 3.), (4., 1.8), (.45, .55, 1.), 6, None), ((-9, 1, -7), (3, 2), (1., .35, .30), 11, early),
 ((4, 8, 6), (6.0, 3.6), cr, 12, late), ((1.2, 8, 3.2), (2.6, 2.6), cr, 16, late), ((-2, -9, 2), (3., 2.4), cr, 10, late), ((-6, 7, 0), (3.0, 5.0), (.10, .85, .70), 5, late), ((2, -8, 7), (6., 2.2), cr, 9, late), ((7, 5, -5), (4., 2.2), cr, 6, late), ((-3, -7, -7), (5., 2.), (.2, .9, .6), 5, late)]
for loc, sz, c, s_, a_ in CARDS: card(loc, (0, 0, 0), sz, c, s_, .5, [(f, s_ * v) for f, v in a_] if a_ else None)
D = Pchip([676, 680, 684, 687, 690, 693, 700, 712, 728], np.array([25., 20., 15.2, 12.4, 10.7, 10.2, 9.9, 9.5, 9.0])[:, None])
for f in np.arange(677, 731, 1.): d = float(D(f)[0]); cam.location = (-.35 * (f - 700) / 20., -d, .10 * (f - 700) / 20.); cam.rotation_euler = (math.pi / 2, .02 * (f - 700) / 20., .035 * (f - 700) / 20.); cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f); cam.data.dof.focus_distance = max(d - .6, 5.); cam.data.dof.keyframe_insert('focus_distance', frame=f)
finish('prism', FR, SC, SP)
