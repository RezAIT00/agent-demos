import bpy, os, numpy as np; from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
with bpy.data.libraries.load(R + "/publish/HORIZON.blend", link=True) as (a, h): h.collections = ["HORIZON"]
sc.collection.children.link(h.collections[0]); sc.frame_set(1); dg = bpy.context.evaluated_depsgraph_get(); r = []
for y in np.arange(17.80, 18.08, .004):
    t, p, n, i, o, m = sc.ray_cast(dg, Vector((.4, y, 6.4)), Vector((0, 0, -1)), distance=2.2)
    if t: r.append((round(p.z, 4), round(float(y), 3), o.name))
print("TOP OF WIRE", sorted(r, reverse=True)[:5])
