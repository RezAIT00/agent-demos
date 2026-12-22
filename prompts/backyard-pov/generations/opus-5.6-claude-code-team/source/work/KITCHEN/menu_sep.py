# v4 = v3 with the lunch menu picture pointed at lunch_sep.jpg, nothing else touched
import bpy, sys, os
out = os.path.abspath(sys.argv[-1]); before = {i.name: i.filepath for i in bpy.data.images}; objs = sorted(o.name for o in bpy.data.objects)
h = [i for i in bpy.data.images if os.path.basename(i.filepath.replace("\\", "/")) == "lunch.jpg"]; assert len(h) == 1, h
h[0].filepath = h[0].filepath.replace("lunch.jpg", "lunch_sep.jpg"); h[0].reload(); assert tuple(h[0].size) == (800, 600) and h[0].users > 0
ch = {k: (v, bpy.data.images[k].filepath) for k, v in before.items() if bpy.data.images[k].filepath != v}; assert len(ch) == 1 and objs == sorted(o.name for o in bpy.data.objects)
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=out, compress=True, relative_remap=True)
print("CHANGED", ch, "objects", len(objs), "packed", [i.name for i in bpy.data.images if i.packed_file], "missing", [i.name for i in bpy.data.images if i.source == "FILE" and not os.path.exists(bpy.path.abspath(i.filepath))])
