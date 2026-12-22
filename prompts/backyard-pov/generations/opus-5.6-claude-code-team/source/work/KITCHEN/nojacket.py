# v3 = the published file minus the jacket, nothing else touched. blender -b -Y publish/KITCHEN.blend --python work/KITCHEN/nojacket.py -- OUT.blend   (OUT in publish/, so relative paths stay right)
import bpy, sys, os
out = os.path.abspath(sys.argv[-1]); top = bpy.data.collections["KITCHEN"]; a = {o.name for o in top.all_objects}
j = [o for o in top.all_objects if "JACKET" in o.name.upper()]; assert len(j) == 1, [o.name for o in j]; kids = [o.name for o in bpy.data.objects if o.parent == j[0]]; assert not kids, kids
bpy.data.objects.remove(j[0]); bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.context.preferences.filepaths.save_version = 0
b = {o.name for o in top.all_objects}; print("REMOVED", a - b, "ADDED", b - a, "LEFT", len(b), "missing images", [i.name for i in bpy.data.images if i.source == "FILE" and not os.path.exists(bpy.path.abspath(i.filepath))], "absolute", [i.name for i in bpy.data.images if i.source == "FILE" and not i.filepath.startswith("//")])
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True, relative_remap=True); print("SAVED", out)
