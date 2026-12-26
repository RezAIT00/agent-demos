"""nearest static surface to the lens on every frame inside the beads. blender -b file.blend --python check_clear.py"""
import bpy, sys, os, numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ds_path as P
p = P.path(); obs = []
for o in bpy.data.collections["DS_inside"].all_objects:
    if o.type != "MESH" or o.modifiers or "dome" in o.name or "aur_" in o.name or not len(o.data.polygons): continue
    bb = np.array([o.matrix_world @ Vector(c) for c in o.bound_box]); obs.append((o, bb.min(0), bb.max(0), o.matrix_world.inverted(), o.matrix_world.to_scale()[0]))
rows = []
a_, b_ = map(int, (sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "731-908").split("-"))
for f in range(a_, b_+1):
    e = p["pos"][f-646]; best = (9., "-")
    for o, lo, hi, Mi, s in obs:
        if np.linalg.norm(np.maximum(0, np.maximum(lo-e, e-hi))) > best[0]: continue
        ok, q, n, i = o.closest_point_on_mesh(Mi @ Vector(e), distance=best[0]/s)
        if ok: d = (Mi @ Vector(e)-q).length*s; best = min(best, (d, o.name), key=lambda t: t[0])
    rows.append((f, *best))
bad = [r for r in rows if r[1] < .8]; print("CLEAR objects", len(obs), "frames", len(rows), "closest", sorted(rows, key=lambda r: r[1])[:12]); print("CLEAR under 0.8:", len(bad)); print("CLEAR nothing within 9 m:", [r[0] for r in rows if r[2] == "-"])
