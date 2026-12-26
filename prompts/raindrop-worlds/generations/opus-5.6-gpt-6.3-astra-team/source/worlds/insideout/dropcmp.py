import bpy, sys, numpy as np
s = bpy.context.scene; o = bpy.data.objects["PORTAL_drop_421"]; out = []; tag = sys.argv[-1]
for f in (357, 360, 364, 367, 370, 376, 380, 388, 401, 410, 420):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); co = np.zeros(n*3, np.float32)
    if n: me.vertices.foreach_get("co", co)
    M = np.array(e.matrix_world); w = co.reshape(-1, 3)@M[:3, :3].T+M[:3, 3]; np.save("tests/dc_%s_%d.npy" % (tag, f), w); out.append("%d:n%d hid%d c%s" % (f, n, e.hide_render, w.mean(0).round(3) if n else None)); e.to_mesh_clear()
print("DC", tag, " | ".join(out), [m.name+":"+m.type for m in o.modifiers])
