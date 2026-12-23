"""blender -b --python shared/gen/lineup.py -- out.png file.blend:COLL[@x,y[,rz[,s]]] ... [--cam x,y,z --look x,y,z --lens 35 --spp 64 --res 1600x900]"""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
from a2lib import *
import wscommon as ws
a = sys.argv[sys.argv.index("--") + 1:]; opt = {}; items = []
i = 1
while i < len(a):
    if a[i].startswith("--"):
        k, _, v = a[i][2:].partition("="); 
        opt[k] = v
    else: items.append(a[i])
    i += 1
ws.fresh(); sc = bpy.context.scene; x = 0.
for it in items:
    f, _, r = it.rpartition(":"); c, _, p = r.partition("@")
    co = linkcol(f if "/" in f else "shared/" + f, [c])[c]; e = bpy.data.objects.new(c, None); e.instance_type = "COLLECTION"; e.instance_collection = co; sc.collection.objects.link(e)
    if p:
        q = [float(v) for v in p.split(",")]; e.location = (q[0], q[1], 0); e.rotation_euler[2] = q[2] if len(q) > 2 else 0; e.scale = (q[3],) * 3 if len(q) > 3 else (1,) * 3
g = mat("ground"); n = g.noise(g.pos(), .4, 8, .65); g.out(g.bsdf(g.mix((.10, .10, .045), (.20, .165, .09), n.ss(.35, .65)), .95, g.bump(n, .3)))
s = 400; mesh("ground", [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], quads=[(0, 1, 2, 3)], mats=[bpy.data.materials["ground"]], coll=sc.collection)
b = Build(); b.cyl((0, 0, 0), (0, 0, 1.45), .2, .17); b.cyl((0, 0, 1.5), (0, 0, 1.75), .11); m = b.out("man", [flat("man", (.3, .05, .04))], sc.collection)
m.location = [float(v) for v in opt.get("man", "0,-6,0").split(",")]
w, h = (int(v) for v in opt.get("res", "1600x900").split("x"))
ws.gpu(sc, int(opt.get("spp", 64)), (w, h)); ws.look(sc, az=float(opt.get("az", 285)), el=float(opt.get("el", 18)))
sc.camera = ws.camera("C", [float(v) for v in opt["cam"].split(",")], [float(v) for v in opt["look"].split(",")], float(opt.get("lens", 35)))
sc.render.filepath = os.path.join(ROOT, a[0]); import time; t = time.time(); bpy.ops.render.render(write_still=True); print(f"SHOT {time.time() - t:.1f}s")
