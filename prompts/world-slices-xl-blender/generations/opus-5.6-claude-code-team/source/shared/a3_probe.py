"""Quick structure check: builds the raw slab of is or br and shoots an overview + top view. ... -- cc"""
import sys, os
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")]
import numpy as np, bpy, importlib.util
import wscommon as ws, wedge, a3lib as A
cc = sys.argv[sys.argv.index("--") + 1]
sys.path.insert(0, os.path.join(ws.ROOT, "countries", cc))
import terrain as T
cols = ws.fresh(cc)
m, n = A.material("clay")
g = n("NewGeometry"); sp = n("SeparateXYZ", Vector=n("TexCoord").outputs["Object"])
sl = n("SeparateXYZ", Vector=g.outputs["Normal"])
c = n.mix(n.rng(sl.outputs[2], .55, .8), (.25, .22, .2), n.ramp(n.rng(sp.outputs[2], -50, 170), [(0, (.01, .05, .12)), (.225, (.05, .25, .3)), (.232, (.5, .42, .3)), (.26, (.12, .2, .05)), (1, (.3, .35, .2))]))
A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.9))
P = wedge.build_wedge(cc, T.height, r=wedge.axis(60, 1200, 2.0), u=wedge.axis(-1, 1, 1 / 300), coll=cols["MAIN"], mats={"terrain": m})
if cc == "is":
    r, u = np.meshgrid(np.arange(880, 1200, 1.2), np.linspace(-1, 1, 500), indexing="ij")
    x, y = r * np.sin(u * ws.HALF), r * np.cos(u * ws.HALF)
    z, mm, *_ = T.glacier_top(x, y)
    q = wedge._quads(len(r), 500, True)
    q = q[(mm.ravel()[q] > 0).all(1)]
    im, k = A.material("ice"); A.out(k, k("BsdfPrincipled", Base_Color=(.6, .75, .85, 1)))
    wedge._mesh("ice", np.stack([x, y, z], -1).reshape(-1, 3), q, cols["MAIN"], im)
sm, k = A.material("sea"); A.out(k, k("BsdfPrincipled", Base_Color=(.01, .05, .08, 1), Roughness=.1, Alpha=.8))
me = bpy.data.meshes.new("sea"); t = ws.HALF; rr = 1195
a = np.linspace(-t, 0.6 * t, 30)
me.from_pydata([(0, 200, 0)] + [(rr * np.sin(v), rr * np.cos(v), 0) for v in a], [], [tuple(range(len(a) + 1))[::-1]]); me.materials.append(sm)
cols["MAIN"].objects.link(bpy.data.objects.new("sea", me))
sc = bpy.context.scene
ws.gpu(sc, 32, (1280, 720)); ws.look(sc)
o = os.path.join(ws.ROOT, "countries", cc, "stills")
views = [((-520, 60, 420), (0, 760, 20), 30), ((-10, 640, 1700), (-9, 641, 0), 50), ((-250, 655, 6), (-60, 730, 45), 20)] if cc == "is" else [((-560, 160, 420), (0, 800, 20), 30), ((-10, 640, 1700), (-9, 641, 0), 50), ((-215, 690, 5), (20, 800, 80), 18)]
for i, (a, b, l) in enumerate(views):
    sc.camera = ws.camera("c", a, b, l); sc.render.filepath = f"{o}/probe{i}.png"; bpy.ops.render.render(write_still=True)
