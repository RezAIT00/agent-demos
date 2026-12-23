import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/out/growth.blend"); s = bpy.context.scene; s.frame_set(380); dg = bpy.context.evaluated_depsgraph_get(); u = {}; inst = {}
for i in dg.object_instances:
    o = i.object
    if o.type != "MESH": continue
    k = o.name if not i.is_instance else o.original.name; inst[k] = inst.get(k, 0) + 1
    if k not in u: me = o.data; me.calc_loop_triangles(); u[k] = len(me.loop_triangles)
g = {}
for k, n in u.items():
    q = k.split("_")[0] + "_" + k.split("_")[1]; a = g.setdefault(q, [0, 0, 0]); a[0] += n; a[1] += inst[k]; a[2] += n * inst[k]
for k, a in g.items(): print("TRI %-18s unique %8d  instances %7d  total %11d" % (k, *a))
print("TRI sum unique", sum(u.values()), "instances", sum(inst.values()))
