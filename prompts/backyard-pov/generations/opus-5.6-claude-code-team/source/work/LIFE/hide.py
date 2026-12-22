import bpy, os; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.open_mainfile(filepath=R + "/publish/LIFE.blend"); n0 = len(bpy.data.collections["LIFE"].all_objects); gone = [o.name for o in bpy.data.objects if o.name.startswith(("LIFE_housefly", "LIFE_jet"))]
for n in gone: bpy.data.objects.remove(bpy.data.objects[n])
bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.context.scene.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=R + "/publish/~LIFE_tmp.blend", compress=True); print("HIDE removed", gone, "objects", n0, "->", len(bpy.data.collections["LIFE"].all_objects), "images", [(i.name, i.filepath, os.path.exists(bpy.path.abspath(i.filepath))) for i in bpy.data.images if i.filepath])
