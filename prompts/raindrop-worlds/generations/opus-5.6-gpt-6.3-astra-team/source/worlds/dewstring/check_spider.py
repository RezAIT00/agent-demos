import bpy, sys, os, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ds_path as P
p = P.path(); s = bpy.context.scene
for m in bpy.data.objects:                                                    # only the spider matters here
    if m.modifiers: 
        for q in m.modifiers: q.show_viewport = False
obs = [o for o in bpy.data.objects if o.name.startswith("DS_leg_") or o.name == "DS_spider"]
import mathutils
tr = {o.name: mathutils.kdtree.KDTree(len(o.data.vertices)//7+1) for o in obs}; tip = {}
for o in obs:
    a = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", a); a = a.reshape(-1, 3)[::7]
    for i, v in enumerate(a): tr[o.name].insert(v, i)
    tr[o.name].balance()
for f in range(906, 946, 2):
    s.frame_set(f); e = p["pos"][f-646]; R = p["rot"][f-646]; L = p["lens"][f-646]; best = (1e9, "")
    def sc(X): q = (np.array(X)-e)@R; return "%.2f,%.2f d%.0f" % (.5+q[0]/-q[2]*L/36*1.25, .5-q[1]/-q[2]*L/36, -q[2])
    for o in obs:
        k = o.matrix_world.to_scale()[0]; q, i, d = tr[o.name].find(o.matrix_world.inverted() @ Vector(e)); best = min(best, (d*k, o.name))
    print("SPI", f, "nearest %.1f %s" % best, "| root/body", sc(np.array(bpy.data.objects["DS_spider"].location)+np.array([5, -28, 15])))
