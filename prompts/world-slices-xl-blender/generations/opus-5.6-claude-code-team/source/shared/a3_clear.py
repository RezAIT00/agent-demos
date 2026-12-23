"""Clearance of the country camera (<cc>_cam in the .blend, local space) to everything, moving things included, at their own frame.
python tools/ws.py cpu -- blender -b countries/br/br.blend --python shared/a3_clear.py -- f0 f1 step      prints per frame: distance, object; and ray hits between frames"""
import bpy, sys, os, time, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")); import wscommon as ws
from mathutils import Vector; from mathutils.bvhtree import BVHTree
f0, f1, st = (int(v) for v in sys.argv[sys.argv.index("--") + 1:][:3]); cc = os.path.basename(bpy.data.filepath)[:2]; sc = bpy.context.scene; ws.low_priority(); t0 = time.time()
cam = bpy.data.objects[cc + "_cam"]; sph, trees, out, hit = {}, {}, [], []; SKIP = ("spray", "steam", "shaft", "snow_marine", "rainbow", "_line", "WS_")
def geo(me):
    k = me.name_full
    if k not in sph:
        c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", c); c = c.reshape(-1, 3); sph[k] = ((c.min(0) + c.max(0)) / 2, float(np.linalg.norm(np.ptp(c, 0)) / 2)) if len(c) else (np.zeros(3), -1)
    return sph[k]
FC = [c for c in cam.animation_data.action.layers[0].strips[0].channelbags[0].fcurves if c.data_path == 'location']
for f in range(f0, f1 + 1, st):
    p1 = Vector([c.evaluate(f + st - 1) for c in sorted(FC, key=lambda c: c.array_index)]); sc.frame_set(f); p = cam.matrix_world.translation.copy(); pn = np.array(p); dg = bpy.context.evaluated_depsgraph_get(); best = (12., "-")
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH" or any(s in o.name for s in SKIP): continue
        me = o.data; mw = i.matrix_world; t = mw.translation
        big = len(me.polygons) > 60000 or not i.is_instance
        if not big and (abs(t.x - p.x) > 40 or abs(t.y - p.y) > 40): continue
        c, r = geo(me)
        if r <= 0: continue
        s = max(mw.to_scale()); m = np.array(mw); d = np.linalg.norm(m[:3, :3] @ c + m[:3, 3] - pn) - r * abs(s)
        if d > best[0]: continue
        k = me.name_full + (str(f) if not i.is_instance and o.modifiers else "")
        if k not in trees:
            v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); inv = np.array(mw.inverted()); q = inv[:3, :3] @ pn + inv[:3, 3]
            me.calc_loop_triangles(); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tr); tr = tr.reshape(-1, 3)
            if len(tr) > 40000 and not i.is_instance:                                   # big fixed meshes: only the part near the path
                k = me.name_full + str(f); tr = tr[(np.abs(v[tr].mean(1) - q) < 25).all(1)]
                if not len(tr): continue
            trees[k] = BVHTree.FromPolygons(v.tolist(), tr.tolist())
        q = mw.inverted() @ p; h = trees[k].find_nearest(q)
        if h[0] is not None:
            dd = ((mw @ h[0]) - p).length
            if dd < best[0]: best = (dd, o.name)
            q1 = mw.inverted() @ p1; v_ = q1 - q; r_ = trees[k].ray_cast(q, v_.normalized(), v_.length)
            if r_[0] is not None: hit.append((f, o.name))
    trees = {k: v for k, v in trees.items() if not k.endswith(str(f))}
    out.append((f, round(best[0], 1), best[1])); print(f"CL f{f} {best[0]:.2f} {best[1]}", flush=True)
print("CLEARMIN", sorted(out, key=lambda v: v[1])[:12]); print("PASSES THROUGH", sorted(set(hit))[:20], f"{time.time() - t0:.0f}s")
