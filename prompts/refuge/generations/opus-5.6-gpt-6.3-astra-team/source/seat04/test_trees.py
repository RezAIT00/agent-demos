import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import trees, time
a = sys.argv[sys.argv.index("--") + 1:]; frames = [int(q) for q in a[0].split(",")]
s = rc.reset(); rc.standins(); t = time.time(); col = rc.collection("GROWTH"); trees.build_trees(col); print("BUILD", time.time() - t)
for f in (150, 215, 258, 300, 317, 380, 381, 600):
    t = time.time(); s.frame_set(f); print("EVAL", f, round(time.time() - t, 3))
if "nor" in a: print("TRIS wood", rc.tris(col)); bpy.ops.wm.save_as_mainfile(filepath=r"{{FOLDER}}/seat04/tests/trees_test.blend"); sys.exit(0)
rc.preview_setup(s, 24, 40)
for f in frames:
    s.frame_set(f); rc.test_light(s, 0 if f < 300 else 2)
    if f < 300: sun = bpy.data.objects["SUN_test"]; sun.rotation_euler = [math.radians(x) for x in (60, 0, 155)]; sun.data.energy = 4
    rc.beat_camera(s, f); t = time.time(); rc.render_still(s, r"{{FOLDER}}/seat04/tests/tree_%03d.png" % f); print("RENDER", f, round(time.time() - t, 1))
