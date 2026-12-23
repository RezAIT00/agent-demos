"""no render: continuity of the drop and splash. Largest jump between frames, thrown droplet tracks on screen, evaluation time"""
import bpy, sys, time
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat05/tests/m/my_master.blend")
import drop
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; drop.build_drop(s); cam = bpy.data.objects["CAM_main"]; dg = bpy.context.evaluated_depsgraph_get()
names = ["DROP_main", "SPLASH_film", "SPLASH_crown"]; prev = {}
for f in range(1, 60):
    s.frame_set(f); row = []
    for n in names:
        o = bpy.data.objects[n]; me = o.evaluated_get(dg).data; co = [v.co.copy() for v in me.vertices]
        if n in prev: row.append("%s %.1f" % (n[-5:], max((a - b).length for a, b in zip(co, prev[n])) * 1000))
        prev[n] = co
    vis = 0
    for o in bpy.data.collections["DROP"].objects:
        if o.name.startswith("SPLASH_") and o.name not in names and o.scale.x > 1e-5:
            q = w2c(s, cam, o.matrix_world.translation); vis += 0 < q.x < 1 and 0 < q.y < 1
    print("CHK f%d jump mm" % f, row, "droplets on screen", vis)
t = time.time(); [s.frame_set(f) for f in range(30, 50)]; print("CHK eval whole master per frame", round((time.time() - t) / 20, 3))
