"""How near does anything that flies in SH130 come to my houses? Reads the assembled shot (build/shots/SH130.blend) and takes the real, posed meshes: sleigh, runners, Juniper with legs and antlers, everybody on board, tails.
    python tools/bl.py assets/05/tools/clear130.py -- 2590 2630"""
import sys
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from core import assets
f0, f1 = int(sys.argv[1]), int(sys.argv[2])
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / "SH130.blend"), load_ui=False)
sc = bpy.context.scene


def verts(o, m):
    v = np.empty(len(o.data.vertices) * 3, "f")
    o.data.vertices.foreach_get("co", v)
    M = np.array(m)
    return v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]


mine = ("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_bakery", "ENV_gate", "ENV_clocktower")
trees, best = None, {}
for f in range(f0, f1 + 1):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    if trees is None:
        V, T, n = [], [], 0
        for i in dg.object_instances:
            o = i.object
            if o.type == "MESH" and (o.name.startswith(mine) or (i.parent and i.parent.name.startswith(mine))):
                me = o.data
                me.calc_loop_triangles()
                t = np.empty(len(me.loop_triangles) * 3, "i")
                me.loop_triangles.foreach_get("vertices", t)
                v = verts(o, i.matrix_world)
                if len(v) and v[:, 2].max() > 3 and np.abs(v[:, 0] - 27).min() < 25:
                    V.append(v), T.append(t.reshape(-1, 3) + n)
                    n += len(v)
        V, T = np.concatenate(V), np.concatenate(T)
        trees = BVHTree.FromPolygons(V.tolist(), T.tolist())
        print(f"[film] houses: {len(T)} triangles")
    for o in dg.objects:
        if o.type != "MESH" or o.name.startswith(("ENV_", "FX_", "SKY")) or not len(o.data.vertices):
            continue
        v = verts(o, o.matrix_world)
        c = v.mean(0)
        if c[2] < 4 or np.abs(v - c).max() > 12:
            continue
        for p in v[:: max(1, len(v) // 700)]:
            d = trees.find_nearest(p.tolist(), 4.0)[3]
            if d is not None and d < best.get(o.name, (9, 0, None))[0]:
                best[o.name] = (round(d, 2), f, [round(float(q), 1) for q in p])
for k, v in sorted(best.items(), key=lambda q: q[1][0])[:14]:
    print(f"[film] {v[0]:.2f} m  f{v[1]}  {k}  at {v[2]}")
print(f"[film] objects compared: {len(best)}")
