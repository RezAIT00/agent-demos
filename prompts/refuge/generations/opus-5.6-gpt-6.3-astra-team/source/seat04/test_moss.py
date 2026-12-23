import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import moss, time, importlib
frames = [int(a) for a in sys.argv[sys.argv.index("--") + 1].split(",")]
s = rc.reset(); ext = rc.collection("EXT")
H = {n: moss.standin_hose(n, p, r, ext) for n, p, r in (("HOSE_main", rc.HOSE_MAIN, rc.HOSE_MAIN_R), ("HOSE_orange", rc.HOSE_ORANGE, rc.HOSE_ORANGE_R), ("CABLE_black", rc.CABLE_BLACK, rc.CABLE_BLACK_R))}
H["HOSE_orange"].data.materials.clear(); H["HOSE_orange"].data.materials.append(rc.placeholder_material("X_orange", (0.35, 0.10, 0.015)))
t = time.time(); col = rc.collection("GROWTH"); moss.build_moss(col, H); print("BUILD", time.time() - t)
if "nor" in sys.argv: s.frame_set(108); bpy.ops.wm.save_as_mainfile(filepath=r"{{FOLDER}}/seat04/tests/moss_test.blend"); sys.exit(0)
rc.test_light(s, 0); bg = next(n for n in s.world.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[1].default_value = 0.12
sun = bpy.data.objects["SUN_test"]; sun.rotation_euler = [math.radians(a) for a in (55, 0, 150)]; sun.data.energy = 3.5
rc.preview_setup(s, 32, 50)
for f in frames:
    t = time.time(); s.frame_set(f); print("EVAL", f, round(time.time() - t, 3)); rc.beat_camera(s, f); cd = s.camera.data; cd.dof.use_dof = False
    rc.render_still(s, r"{{FOLDER}}/seat04/tests/moss_%03d.png" % f)
