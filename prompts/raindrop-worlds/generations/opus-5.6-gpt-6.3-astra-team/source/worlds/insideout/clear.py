"""lens clearance: shortest distance from the lens to any real surface along the whole path, from the built file (evaluated geometry + instances)"""
import bpy, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
s = bpy.context.scene; cam = s.camera; bv = {}; A_ = sys.argv[sys.argv.index("--")+1:]; step = int(A_[0]); off = int(A_[1]) if len(A_) > 1 else 0; bad = []
SK = ("PORTAL", "IO_splash", "IO_leap", "IO_neck", "IO_beads", "IO_sun")
a0 = int(A_[2]) if len(A_) > 2 else 91
for f in range(a0+off, 421, step):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); p = cam.matrix_world.translation.copy(); best = (9e9, ""); rad = {}
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH": continue
        k = o.data.name; m = i.matrix_world
        if o.name not in rad: rad[o.name] = max(Vector(c).length for c in o.bound_box)
        if (m.translation-p).length-rad[o.name]*max(m.col[j].xyz.length for j in range(3))*1.001 > min(best[0], 4.): continue      # exact early way out: the bounding sphere is already too far away
        if o.name.startswith(SK) or (i.parent and i.parent.name.startswith(SK)): continue
        if not i.is_instance and o.original.hide_render: continue
        m = i.matrix_world.copy()
        if abs(m.determinant()) < 1e-9: continue
        bb = [m @ Vector(c) for c in o.bound_box]; lo = Vector(map(min, zip(*bb))); hi = Vector(map(max, zip(*bb))); d = Vector([max(lo[j]-p[j], 0, p[j]-hi[j]) for j in range(3)]).length
        if d > min(best[0], 4.): continue
        me = o.data; co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", co); k = (k, hash(co.tobytes()))      # the real shape of this frame: things that swim or ripple are measured anew
        if k not in bv: bv[k] = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(q.vertices) for q in me.polygons])
        h = bv[k].find_nearest(m.inverted() @ p)
        if h[0] is not None:
            e = (m @ h[0]-p).length
            if e < best[0]: best = (e, o.name)
    if best[0] < 2.2: bad.append((f, round(best[0], 2), best[1]))
print("CLEAR", bad)
