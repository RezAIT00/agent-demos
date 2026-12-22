"""Publishes work/LIVING/LIVING.blend exactly as it is (nothing rebuilt, the work file is only read): save under a temp name in publish/ so relative texture paths fit, then swap."""
import bpy, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); src, dst = os.path.join(R, "work", "LIVING", "LIVING.blend"), os.path.join(R, "publish", "LIVING.blend"); tmp = dst.replace(".blend", ".tmp.blend"); m0 = os.path.getmtime(src)
bpy.ops.wm.open_mainfile(filepath=src); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=tmp, relative_remap=True, compress=True)
bad = [i.filepath for i in bpy.data.images if i.source == "FILE" and i.users and not os.path.isfile(bpy.path.abspath(i.filepath))]; top = [c.name for c in bpy.context.scene.collection.children]
print("PUBLISH images", len(bpy.data.images), "missing", bad, "top", top, "objects", len(bpy.data.collections["LIVING"].all_objects), "example", next(i.filepath for i in bpy.data.images if i.source == "FILE"))
if bad or top != ["LIVING"] or os.path.getmtime(src) != m0: os.remove(tmp); raise SystemExit("not published")
os.replace(tmp, dst); print("PUBLISHED", os.path.getsize(dst))
