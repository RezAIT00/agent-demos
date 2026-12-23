import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; cam = bpy.data.objects["CAM_main"]
for f in (556, 558, 560, 562, 563, 566, 575, 690, 707, 720):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    print("W", f, "cam", [round(x, 2) for x in cam.matrix_world.translation])
    for b in ("BIRD_A_", "BIRD_B_"):
        P = []
        for o in s.objects:
            if o.type == "MESH" and o.name.startswith(b) and not o.hide_render:
                e = o.evaluated_get(dg); P += [e.matrix_world @ Vector(c) for c in e.bound_box]
        if P:
            q = [w2c(s, cam, p) for p in P]
            print("W  ", b, "lo", [round(min(p[k] for p in P), 2) for k in range(3)], "hi", [round(max(p[k] for p in P), 2) for k in range(3)], "uv", [round(x, 2) for x in (min(p.x for p in q), max(p.x for p in q), min(p.y for p in q), max(p.y for p in q))])
print("W birds", sorted({o.name for o in s.objects if o.name.startswith("BIRD_")})[:40])
for m in bpy.data.materials:
    if "eather" in m.name.lower() or "bird" in m.name.lower(): print("W mat", m.name)
