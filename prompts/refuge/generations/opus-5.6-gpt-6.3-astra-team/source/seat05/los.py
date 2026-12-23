import bpy, sys, math
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat05/tests/m/my_master.blend")
import refuge_common as rc, light
light.build_light(bpy.context.scene)
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; cam = bpy.data.objects["CAM_main"]
def cast(a, b, skip=("MIST", "DROP", "SPLASH", "BEAD")):
    dg = bpy.context.evaluated_depsgraph_get(); a = Vector(a); d = Vector(b) - a; L = d.length; d.normalize(); o = a.copy(); left = L
    for _ in range(30):
        h = s.ray_cast(dg, o, d, distance=left)
        if not h[0]: return None
        if h[4].name.startswith(skip): st = (h[1] - o).length + 1e-4; o = h[1] + d * 1e-4; left -= st; continue
        return h[4].name, round((h[1] - a).length / L, 2)
def los(fr, pairs):
    s.frame_set(fr); bpy.context.view_layer.update()
    for n, t in pairs:
        p = bpy.data.objects[n].matrix_world.translation
        print("LOS f%d %s -> %s: %s" % (fr, n, tuple(round(x, 3) for x in t), cast(p, t)))
los(1, [("MACRO_rim_R", (-.17, -.02, .948)), ("MACRO_rim_L", (-.17, -.02, .946)), ("WATER_drop", (-.17, -.02, .945)), ("WATER_warm", (-.17, -.02, .945)), ("MACRO_wall", (-.10, .29, .90))])
los(35, [("MACRO_hit", (-.165, -.02, .815)), ("WATER_splash", (-.16, -.02, .82)), ("MACRO_text", (-.15, -.052, .745)), ("MACRO_text", (-.12, -.052, .70))])
los(600, [("KEY_chest", (0, 0, .74)), ("KEY_chest", (-.075, -.04, .76)), ("KEY_chest", (.08, .015, .76)), ("WALL_graze", (.16, .27, .76)), ("AMBER_light", (-.075, -.04, .76)), ("AMBER_light", (.08, .015, .76))])
s.frame_set(1); C = cam.matrix_world.translation
print("BG f1 through a grid: what is behind the drop")
M = cam.matrix_world; 
for v in (0.92, 0.75, 0.5, 0.25, 0.08):
    row = []
    for u in (0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95):
        x = (u - .5) * 36 / 50; y = (v - .5) * 36 / 50 * 9 / 16; d = (M.to_3x3() @ Vector((x, y, -1))).normalized(); h = cast(C, C + d * 40); row.append("%s@%.2f" % (h[0][:14], h[1] * 40) if h else "SKY")
    print("BG %.2f" % v, row)
ob = bpy.data.objects.get("MIST_bokeh")
if ob:
    for i in range(0, len(ob.data.vertices), 140):
        p = ob.data.vertices[i].co; q = w2c(s, cam, p); h = cast(C, p); print("BOKEH", i // 140, "screen", round(q.x, 2), round(q.y, 2), "blocked by" if h else "clear", h or "")
q = w2c(s, cam, rc.BOLT_TIP); print("TIP screen", round(q.x, 2), round(q.y, 2))
for fr in (317, 345, 366, 380, 396, 430, 486, 600):
    s.frame_set(fr); c = cam.matrix_world.translation; q = w2c(s, cam, c + light.TO_GOLD * 50); print("GLOW f%d screen" % fr, round(q.x, 2), round(q.y, 2), "z", round(q.z))
