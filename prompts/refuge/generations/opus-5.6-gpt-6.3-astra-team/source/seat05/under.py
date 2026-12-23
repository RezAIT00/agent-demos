import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; s.frame_set(47); dg = bpy.context.evaluated_depsgraph_get(); cam = bpy.data.objects["CAM_main"]
C = cam.matrix_world.translation; M = cam.matrix_world.to_3x3()
for u, v in ((.468, .80), (.468, .77), (.466, .74), (.47, .83)):
    d = (M @ Vector(((u - .5) * .72, (v - .5) * .405, -1))).normalized(); o = C.copy(); hits = []
    for _ in range(8):
        h = s.ray_cast(dg, o, d, distance=5)
        if not h[0]: break
        hits.append((h[4].name, [round(c, 3) for c in h[1]])); o = h[1] + d * 1e-4
    print("UN", u, v, hits)
for o in bpy.data.collections["DROP"].objects:
    p = o.evaluated_get(dg).matrix_world.translation; q = w2c(s, cam, p)
    if o.name.startswith(("SPLASH_", "BEADS")) and .42 < q.x < .5 and .7 < q.y < .9 and o.scale.x > 1e-6: print("UN near", o.name, round(q.x, 2), round(q.y, 2), round(q.z, 3), [round(x * 1000, 2) for x in o.scale])
