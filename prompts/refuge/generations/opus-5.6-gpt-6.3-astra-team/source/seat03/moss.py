"""birds against seat 4's moss, no rendering: blender -b --factory-startup -noaudio seat03/out/birds.blend --python seat03/moss.py -- f0 f1 step"""
import sys, time
sys.dont_write_bytecode = True
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
f0, f1, st = map(int, sys.argv[sys.argv.index("--") + 1:][:3]); t0 = time.time(); s = bpy.context.scene
P = r"{{FOLDER}}/seat04/out/growth.blend"
with bpy.data.libraries.load(P, link=False) as (a, b): b.objects = [n for n in a.objects if n.startswith("MOSS_")]
moss = [o for o in b.objects if o]
for o in moss: s.collection.objects.link(o)
rigs = {w: bpy.data.objects["BIRD_%s_rig" % w] for w in "AB"}
parts = {w: [o for o in rigs[w].children_recursive if o.type == "MESH" and not any(k in o.name for k in ("contours", "iris", "cornea", "orbital", "eyelids", "catchlight", "nares", "legs", "toe", "tarsi", "claws"))] for w in "AB"}
def ev(o, dg):
    e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co)
    M = np.array(e.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; polys = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return co, polys
tips = {}; tot = 0; worst = {}
for f in range(f0, f1 + 1, st):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); pts = []; own = []
    for i in dg.object_instances:
        if not i.is_instance or not i.parent or not i.parent.original.name.startswith("MOSS_"): continue
        M = np.array(i.matrix_world)
        if np.linalg.norm(M[:3, 3] - np.array((0, -.02, .72))) > .3 or i.object.type != "MESH": continue
        k = i.object.data.name
        if k not in tips:
            v = np.array([q.co[:] for q in i.object.data.vertices]); tips[k] = v[::max(1, len(v) // 40)]
        w = tips[k] @ M[:3, :3].T + M[:3, 3]; pts.append(w); own += [i.parent.original.name] * len(w)
    if not pts: print("NO MOSS NEAR", f); continue
    pts = np.concatenate(pts); tot = max(tot, len(pts))
    for w in "AB":
        if parts[w][0].hide_viewport: continue
        for o in parts[w]:
            co, po = ev(o, dg); lo, hi = co.min(0) - .002, co.max(0) + .002; sel = np.nonzero(((pts > lo) & (pts < hi)).all(1))[0]
            if not len(sel): continue
            T = BVHTree.FromPolygons(co.tolist(), po); n = 0
            for j in sel:
                p = Vector(pts[j]); h = T.find_nearest(p, .004)
                if h[0] is not None and h[3] < .0008: n += 1
            if n: worst.setdefault((w, o.name.split("_", 2)[-1], own[sel[0]]), []).append((f, n))
for k, v in worst.items(): print("MOSS HIT", k, len(v), "frames, worst", max(v, key=lambda q: q[1]), v[:8])
print("MOSS points near", tot, "objects", [o.name for o in moss], "s %.1f" % (time.time() - t0))
