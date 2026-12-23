"""runs a2lib.lighten on a shared .blend of agent 2 and saves it in place: blender -b --factory-startup --python shared/gen/lighten.py -- shared/x.blend [more]"""
import sys, os; H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [R + "/shared", R + "/lib"]
import bpy, shutil, a2lib
for f in sys.argv[sys.argv.index("--") + 1:]:
    p = os.path.join(R, f); b = f"{H}/cache/before_{os.path.basename(f)}"; os.path.exists(b) or shutil.copy2(p, b)
    bpy.ops.wm.open_mainfile(filepath=p, load_ui=False); bpy.context.preferences.filepaths.save_version = 0
    n = a2lib.lighten(bpy.data.materials); bpy.ops.wm.save_mainfile(compress=True); left = [m.name for m in bpy.data.materials if m.node_tree and any(x.type == "NORMAL_MAP" for x in m.node_tree.nodes)]
    print("LIGHTEN", f, n, "of", len(bpy.data.materials), "materials changed, normal maps left:", left, f"{os.path.getsize(p) / 1e6:.0f} MB, was {os.path.getsize(b) / 1e6:.0f}", flush=True)
