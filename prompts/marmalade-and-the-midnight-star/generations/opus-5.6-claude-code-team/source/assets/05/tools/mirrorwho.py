"""What is mirrored at a pixel of the snow globe?   python tools/bl.py --label 05seen assets/05/tools/mirrorwho.py -- SH150B 3104:828:305,3087:653:175
frame:x:y at 1920 x 804. Follows the ray to the outer and to the inner side of the glass and says what the mirrored ray meets."""
import sys

import bpy
from mathutils import Vector

from core import assets, world as W

shot = sys.argv[1]
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
scene = bpy.context.scene
glass = bpy.data.objects["PRP_snowglobe_glass"]
for part in sys.argv[2].split(","):
    f, x, y = (int(v) for v in part.split(":"))
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    cam = scene.camera.evaluated_get(dg)
    k = cam.data.sensor_width / cam.data.lens
    M = cam.matrix_world
    eye = M.translation.copy()
    aspect = scene.render.resolution_y / scene.render.resolution_x
    d = (M.to_3x3() @ Vector(((x / 1920 - 0.5) * k, (0.5 - y / 804) * k * aspect, -1))).normalized()
    c, R = glass.evaluated_get(dg).matrix_world @ (sum((Vector(v) for v in glass.bound_box), Vector()) / 8), W.GLOBE_RADIUS
    b = d.dot(eye - c)
    disc = b * b - ((eye - c).length_squared - R * R)
    print(f"[film] f{f} pixel {x},{y}: globe {[round(v, 3) for v in c]}, eye {[round(v, 3) for v in eye]}, hits the glass: {disc > 0}")
    if disc <= 0:
        continue
    for name, t in (("outer side", -b - disc ** 0.5), ("inner side", -b + disc ** 0.5)):
        p = eye + d * t
        n = (p - c).normalized()
        r = d - 2 * d.dot(n) * n
        o, left = p + r * 0.002, []
        for _ in range(6):
            hit, q, nr, i, ob, _m = scene.ray_cast(dg, o, r)
            if not hit:
                left.append("nothing")
                break
            m = ob.data.materials[ob.data.polygons[i].material_index].name if ob.type == "MESH" and ob.data.materials and i < len(ob.data.polygons) else "-"
            left.append(f"{ob.name} [{m}] at {[round(v, 2) for v in q]}")
            if ob.name.startswith(("PRP_snowglobe_glass", "FX_")) or "glass" in ob.name:
                o = q + r * 0.002
                continue
            break
        print(f"[film]   {name}: " + " > ".join(left))
