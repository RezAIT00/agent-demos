"""Does anything that rides on the leaf cut into anything that stays? BVH overlap per frame, against every published area near the arc. No GPU.
python tools/q.py cpu -- blender -b -Y --factory-startup --python work/DOOR/swing.py -- [door.blend]"""
import bpy, os, sys; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from mathutils.bvhtree import BVHTree
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; own = {}; me_door = sys.argv[-1] if sys.argv[-1].endswith(".blend") else "publish/DOOR.blend"
for a in ("DOOR", "SHELL", "EXTERIOR", "PROPS", "KITCHEN", "BODY"):
    p = os.path.join(ROOT, me_door if a == "DOOR" else f"publish/{a}.blend")
    if not os.path.exists(p): continue
    with bpy.data.libraries.load(p, link=True) as (s, d): d.collections = [a] if a in s.collections else []
    if d.collections: sc.collection.children.link(d.collections[0]); [own.__setitem__(o.name_full, a) for o in d.collections[0].all_objects]
def bvh(o, dg):
    e = o.evaluated_get(dg); m = e.to_mesh(); M = e.matrix_world.copy(); v = [M @ x.co for x in m.vertices]; f = [tuple(p.vertices) for p in m.polygons]; e.to_mesh_clear(); return BVHTree.FromPolygons(v, f) if f else None
def rides(o):
    while o: 
        if o.name.startswith("DOOR_PIVOT_leaf"): return True
        o = o.parent
sc.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); C = Vector((.4575, -.1665, 0)); stay = {}
for o in sc.objects:
    if o.type != "MESH" or rides(o) or own.get(o.name_full) == "BODY": continue
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo = [min(b[i] for b in bb) for i in range(3)]; hi = [max(b[i] for b in bb) for i in range(3)]
    if lo[0] > 1.5 or hi[0] < -.6 or lo[1] > .1 or hi[1] < -1.2 or lo[2] > 2.1: continue
    stay[o.name] = (own.get(o.name_full, "?"), bvh(o, dg))
print("static neighbours", len(stay)); seen = {}
for f in [1, 330, 335, 338, 339, 340, 341, 342, 343, 344, 345, 347, 350, 355, 360, 366, 372, 380, 388, 390, 400, 860, 1290, 1520]:
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for o in sc.objects:
        if o.type == "MESH" and rides(o):
            b = bvh(o, dg)
            for n, (a, s) in stay.items():
                if s and b:
                    k = b.overlap(s)
                    if k: seen.setdefault((o.name, a, n), []).append((f, len(k)))
for k, v in sorted(seen.items()): print("TOUCH", *k, v)
