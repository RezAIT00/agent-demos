import bpy, sys
from bpy_extras.object_utils import world_to_camera_view as w2c
from mathutils import Vector
s = bpy.context.scene; f = int(sys.argv[sys.argv.index("--") + 1]); s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); n = {}
for o in s.objects:
    if o.type not in ('MESH', 'CURVES'): continue
    p = o.name.split("_")[0]; c = [w2c(s, s.camera, o.matrix_world @ Vector(b)) for b in o.bound_box]; seen = max(q.x for q in c) > 0 and min(q.x for q in c) < 1 and max(q.y for q in c) > 0 and min(q.y for q in c) < 1 and max(q.z for q in c) > 0
    r = n.setdefault(p, [0, 0, 0]); r[0] += 1; r[1] += o.hide_render; r[2] += seen and not o.hide_render
print("INVIEW", bpy.data.filepath[-14:], "f", f, "cam", [round(x, 2) for x in s.camera.matrix_world.translation], "lens", round(s.camera.data.lens), {k: f"{v[0]} objs, {v[1]} hidden, {v[2]} in frame" for k, v in sorted(n.items()) if k in ("MASK", "KABUTO", "HAIR", "BODY", "POSE", "CUI", "SLEEVES", "CLOTH")})
