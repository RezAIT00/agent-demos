"""size of every growth tree when it first appears, and biggest jump of its bounding box between frames"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/out/growth.blend"); s = bpy.context.scene; last = {}; first = {}; jump = {}
trees = [o.name for o in bpy.data.objects if o.name.startswith("BIRCH")]
for f in range(196, 322):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); top = {}
    for i in dg.object_instances:
        n = i.parent.name if i.is_instance and i.parent else i.object.name
        if n not in trees: continue
        if i.is_instance: z = i.matrix_world.translation.z; b = (i.matrix_world.translation.xy - i.parent.matrix_world.translation.xy).length + 0.3 * i.matrix_world.to_scale().x
        else:
            me = i.object.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
            if not len(v): continue
            z = i.matrix_world.translation.z + v[:, 2].max(); b = float(np.abs(v[:, :2]).max())
        z -= bpy.data.objects[n].location.z; t = top.setdefault(n, [0, 0]); t[0] = max(t[0], z); t[1] = max(t[1], b)
    for n, t in top.items():
        first.setdefault(n, (f, round(t[0], 3), round(t[1], 3)))
        if n in last:
            d = max(abs(t[0] - last[n][0]), abs(t[1] - last[n][1]))
            if d > jump.get(n, (0, 0))[0]: jump[n] = (round(d, 3), f)
    for n in last:
        if n not in top: print("FIRST VANISHED", n, f)
    last = top
for n in sorted(first): print("FIRST", n, first[n], "max jump", jump.get(n), "end", [round(q, 2) for q in last[n]])
