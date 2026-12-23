"""far wing: faces crossing the tail, stand-off of its rear half from body/tail, speed of its tip in the chest frame. -- A|B f0 f1 step"""
import bpy, sys, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
w, f0, f1, st = sys.argv[sys.argv.index("--") + 1:][:4]; s = bpy.context.scene; far, near = ("R", "L") if w == "B" else ("L", "R"); r = bpy.data.objects["BIRD_%s_rig" % w]; out = []; tip = []
def ev(n, dg):
    e = bpy.data.objects["BIRD_%s_%s" % (w, n)].evaluated_get(dg); me = e.to_mesh(); c = [e.matrix_world @ v.co for v in me.vertices]; p = [tuple(q.vertices) for q in me.polygons]; e.to_mesh_clear(); return c, p
for f in range(int(f0), int(f1) + 1, int(st)):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); tl, tp = ev("tail", dg); T = BVHTree.FromPolygons(tl, tp); b, bp = ev("body", dg); B = BVHTree.FromPolygons(b, bp); row = [f]
    Mi = (r.matrix_world @ r.pose.bones["body"].matrix).inverted()
    for sd in (far, near):
        v, p = ev("wing." + sd, dg); ov = T.overlap(BVHTree.FromPolygons(v, p)); deep = 0
        loc = [Mi @ x for x in v]; xs = sorted(q.x for q in loc); lo = xs[int(len(xs) * .45)]; rear = [x for x, q in zip(v, loc) if q.x < lo][::6]
        row += [len({b_ for _, b_ in ov}), round(1000 * sum(min(B.find_nearest(x)[3], T.find_nearest(x)[3]) for x in rear) / len(rear), 1)]
        if sd == far: k = min(range(len(loc)), key=lambda i: loc[i].x) if not tip else ki; ki = k; tip.append(loc[k].copy())
    out.append(row)
t = np.array([x[:] for x in tip]) * 1000; sp = np.linalg.norm(np.diff(t, axis=0), axis=1) / int(st)
print("FT", w, "frame, far wing faces in tail, far stand-off mm, near faces in tail, near stand-off mm:", out if len(out) < 16 else out[::max(1, len(out) // 12)])
print("FT", w, "worst far in tail", max(out, key=lambda q: q[1])[:2], "worst near", max(out, key=lambda q: q[3])[::3], "| tip speed mm/f max", round(sp.max(), 1), "at f", int(f0) + int(st) * int(sp.argmax()), [round(x, 1) for x in sp[:24]] if int(st) == 1 else "")
