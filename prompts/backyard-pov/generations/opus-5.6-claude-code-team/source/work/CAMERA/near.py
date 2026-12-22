"""Exact closest surface to the eye, instances included.  q.py cpu -- blender ... --python work/CAMERA/near.py -- AREA[,AREA] first last step [static]
static = geometry evaluated once, all eye positions tested against it (house, furniture)."""
import bpy, sys, os, json, time, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); a = sys.argv[sys.argv.index("--") + 1:]; areas, f0, f1, st = a[0].split(","), int(a[1]), int(a[2]), int(a[3]); static = "static" in a; D = .60
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30; t0 = time.time()
for n in areas:
    with bpy.data.libraries.load(os.path.join(R, "publish", n + ".blend"), link=True) as (s, d): d.collections = [n]
    sc.collection.children.link(d.collections[0])
cam = np.array(json.load(open(os.path.join(R, "core", "camera.json")))["data"])[:, :3]; trees = {}; best = {}; tested = 0
def bvh(o):
    k = o.data.name_full if not (o.is_evaluated and o.original.data and o.original.data.shape_keys) else None
    if k and k in trees: return trees[k]
    m = o.data; m.calc_loop_triangles(); v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", v); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", t)
    b = BVHTree.FromPolygons(v.reshape(-1, 3).tolist(), t.reshape(-1, 3).tolist(), all_triangles=True) if len(t) else None
    if k: trees[k] = b
    return b
def insts(dg):
    for i in dg.object_instances:
        o = i.object
        if o.type == "MESH" and not o.hide_render and len(o.data.polygons):
            yield (i.parent.name if i.is_instance and i.parent else o.name), o, i.matrix_world.copy()
def test(frames, dg):
    global tested
    E = cam[[f - 1 for f in frames]]
    for name, o, M in insts(dg):
        bb = np.array([M @ Vector(c) for c in o.bound_box]); gap = np.linalg.norm(np.maximum(np.maximum(bb.min(0) - E, E - bb.max(0)), 0), axis=1); idx = np.flatnonzero(gap < D); tested += 1
        if not len(idx): continue
        b = bvh(o); I = M.inverted_safe()
        if b is None: continue
        for j in idx:
            p = b.find_nearest(I @ Vector(E[j]))[0]
            if p is None: continue
            r = (M @ p - Vector(E[j])).length
            if r < best.get(name, (D, 0))[0]: best[name] = (r, frames[j])
if static: sc.frame_set(f0); test(list(range(f0, f1 + 1, st)), bpy.context.evaluated_depsgraph_get())
else:
    for f in range(f0, f1 + 1, st):
        sc.frame_set(f); keep = {k: v for k, v in trees.items()}; test([f], bpy.context.evaluated_depsgraph_get())
        if time.time() - t0 > 500: print("NEAR stopped at frame", f, "- the rest is NOT TESTED"); break
print(f"NEAR {','.join(areas)} f{f0}-{f1}/{st}{' static' if static else ''}: {tested} instance tests, {time.time() - t0:.0f}s")
for k, (r, f) in sorted(best.items(), key=lambda x: x[1][0])[:12]: print(f"NEAR   {r * 100:5.1f} cm  f{f}  {k}")
if not best: print("NEAR   nothing within 60 cm")
