"""in the assembled master: does every hose moss object match the live hose, and does it sit on it? (no GPU)"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat04/tests/m.blend"); s = bpy.context.scene
for f in (86, 108, 600):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); acc = {}
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name.startswith(("MOSS_main", "MOSS_crack", "MOSS_orange", "MOSS_cable")): acc.setdefault(i.parent.name, []).append(i.matrix_world.translation.copy())
    for n, P in sorted(acc.items()):
        md = bpy.data.objects[n].modifiers[0]; q = {i.name: getattr(md.properties.inputs, i.identifier) for i in md.node_group.interface.items_tree if i.in_out == "INPUT" and i.name != "Geometry"}
        h = q["Hose"].value; e = h.evaluated_get(dg); bv = BVHTree.FromObject(h, dg); d = [bv.find_nearest(h.matrix_world.inverted() @ p)[3] for p in P[::7]]
        print("BIND f%d %-20s hose %s ext=%s verts %d==%d %s  distance mm median %.1f max %.1f" % (f, n, h.name, bool(h.get("refuge_ext")), len(e.data.vertices), q["Verts"].value, len(e.data.vertices) == q["Verts"].value, np.median(d) * 1e3, max(d) * 1e3))
