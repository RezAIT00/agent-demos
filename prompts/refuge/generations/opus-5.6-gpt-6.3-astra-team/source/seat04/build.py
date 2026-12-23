"""Builds seat04/out/growth.blend (collection GROWTH). Re-run whenever seat 2 changes the hose topology:  run.sh build.py"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import moss, trees, time, os
t0 = time.time(); s = rc.reset(); s.frame_set(1)
CAV = r"{{FOLDER}}/seat02/out/cavity.blend"; names = ["HOSE_main", "HOSE_orange", "CABLE_black"]
ext = rc.collection("EXT"); H = {}
if os.path.exists(CAV):
    H = moss.load_ext(CAV, names)
    for n, o in list(H.items()):
        ext.objects.link(o); o.data.materials.clear(); o.parent = None if o.parent is None else o.parent
    print("REAL HOSES", {n: len(o.data.vertices) for n, o in H.items()})
for n, p, r in (("HOSE_main", rc.HOSE_MAIN, rc.HOSE_MAIN_R), ("HOSE_orange", rc.HOSE_ORANGE, rc.HOSE_ORANGE_R), ("CABLE_black", rc.CABLE_BLACK, rc.CABLE_BLACK_R)):
    if n not in H: H[n] = moss.standin_hose(n, p, r, ext); print("STAND-IN", n)
rc.fix_duplicates(); s.frame_set(1); bpy.context.view_layer.update()
import extras
col = rc.collection("GROWTH"); ng, srcs = moss.build_moss(col, H); print("moss", round(time.time() - t0, 1)); trees.build_trees(col, extras.height_fn(trees.heap_z), extras.ground_fn()); print("trees", round(time.time() - t0, 1)); extras.build_extras(col, ng, srcs)
for o in col.all_objects:                                # wood only sways a pixel or two: no deform motion steps, saves sync time
    if o.name.startswith("BIRCH"):
        try: o.cycles.use_deform_motion = False
        except Exception as e: print("no deform flag", e); break
for f in (45, 108, 258, 317, 380, 600):
    t = time.time(); s.frame_set(f); print("EVAL", f, round(time.time() - t, 3))
s.frame_set(1); bpy.ops.outliner.orphans_purge(do_recursive=True)
out = r"{{FOLDER}}/seat04/out/growth.blend"; tmp = out.replace("growth", "growth_tmp")
bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); os.replace(tmp, out); print("SAVED", out, round(os.path.getsize(out) / 1e6, 1), "MB", round(time.time() - t0, 1), "s")
