import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from a5 import *
sc = bpy.context.scene; ws.low_priority(); g = simple("g", (.32, .22, .1), .95); 
mesh("gr", [(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [(0, 1, 2, 3)], sc.collection, [g])
which, out = sys.argv[-2:]
x = 0
for c in list(bpy.data.collections):
    vis = c.name.startswith(which)
    for o in c.objects:
        if not vis: o.hide_render = True
        else:
            w = 9 if "far" not in c.name else 9
            o.location = (x, 0 if "far" not in c.name else 16, 0)
    if vis and "far" in c.name: x += {"a": 16, "g": 13}[which[0]]
ws.gpu(sc, 48, (1600, 700)); ws.look(sc, az=300, el=16, sky=.12)
sc.camera = ws.camera("C", (x*.42, -34, 3.0), (x*.42, 0, 5.5 if which[0] == "a" else 9), 24 if which[0] == "a" else 22)
sc.render.filepath = P(out); bpy.ops.render.render(write_still=True)
