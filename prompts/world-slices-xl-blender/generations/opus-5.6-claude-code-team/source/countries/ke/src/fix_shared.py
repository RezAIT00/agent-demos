"""slice-space patterns in shared files of agent 5: blender -b --python fix_shared.py -- file.blend ...   (keeps one copy of the old file in countries/ke/cache/shared_before_space)"""
import sys, os, shutil; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]
import bpy; from a5 import fix_space, P
bk = P("countries/ke/cache/shared_before_space"); os.makedirs(bk, exist_ok=True)
for f in sys.argv[sys.argv.index("--")+1:]:
    p = P("shared", f); bpy.ops.wm.open_mainfile(filepath=p, load_ui=False); print("FILE", f, end=" "); k = fix_space()
    if not k: continue
    q = os.path.join(bk, f); os.path.exists(q) or shutil.copy2(p, q); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_mainfile(filepath=p, compress=True, relative_remap=False); print("SAVED", f, os.path.getsize(p)//1024, "kB, before", os.path.getsize(q)//1024)
