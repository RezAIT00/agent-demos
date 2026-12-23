"""no render: what stands between the hat, box, arm and the rim sun, and is the sun really pointing where I think"""
import bpy, sys
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
from mathutils import Vector
s = bpy.context.scene; s.frame_set(380); dg = bpy.context.evaluated_depsgraph_get(); cam = bpy.data.objects["CAM_main"]
for n in ("SUN_rim", "SUN_gold"):
    o = bpy.data.objects[n].evaluated_get(dg); to = (o.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized(); print("HR", n, "to light", [round(c, 2) for c in to], "energy", round(o.data.energy, 2), "color", [round(c, 2) for c in o.data.color], "use_shadow", o.data.use_shadow, "hidden", o.hide_render)
    C = cam.matrix_world.translation; M = cam.matrix_world.to_3x3()
    for u, v in ((.43, .885), (.405, .86), (.30, .70), (.255, .69), (.245, .60), (.25, .38), (.235, .30), (.70, .60)):
        d = (M @ Vector(((u - .5) * .72, (v - .5) * .405, -1))).normalized(); h = s.ray_cast(dg, C + d * .5, d, distance=60)
        if h[0]:
            nn = h[2] if h[2].dot(d) < 0 else -h[2]; b = s.ray_cast(dg, h[1] + nn * .003, to, distance=60); print("HR   screen", u, v, h[4].name[:22], "cos", round(nn.dot(to), 2), "shade by", b[4].name if b[0] else "-", round((b[1] - h[1]).length, 2) if b[0] else "")
