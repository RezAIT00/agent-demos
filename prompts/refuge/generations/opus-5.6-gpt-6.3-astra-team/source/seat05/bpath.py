import bpy, sys
from bpy_extras.object_utils import world_to_camera_view as w2c
s = bpy.context.scene; cam = bpy.data.objects["CAM_main"]
C = bpy.data.collections["BIRDS"]; print("BP", [(o.name, o.type, o.parent and o.parent.name) for o in C.all_objects if "B" in o.name][:40])
rig = bpy.data.objects["BIRD_B_rig"]
for f in (552, 555, 557, 559, 561, 563, 565, 567, 569, 570, 574, 580):
    s.frame_set(f); r = rig.evaluated_get(bpy.context.evaluated_depsgraph_get()); p = r.matrix_world @ r.pose.bones["body"].head
    q = w2c(s, cam, p); print("BP", f, [round(c, 3) for c in p], "screen", round(q.x, 2), round(q.y, 2), "dist", round(q.z, 2))
print("BP cam", [round(c, 3) for c in cam.matrix_world.translation])
