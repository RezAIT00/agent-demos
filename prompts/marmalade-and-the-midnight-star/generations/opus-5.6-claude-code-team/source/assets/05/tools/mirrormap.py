"""What does a whole piece of the snow globe mirror?   python tools/bl.py --label 05seen assets/05/tools/mirrormap.py -- SH150B 3104 588 180 1068 430 3
Region x0 y0 x1 y1 and step at 1920 x 804. For every point: what the outer and the inner side of the glass mirror, and what stands behind the glass (the first two things on the straight way).
Writes build/tmp05/mirrormap_<shot>_<frame>.json; draw it with build/tmp05/mirrordraw.py. No picture is rendered."""
import json
import sys

import bpy
from mathutils import Vector

from core import assets, world as W

shot, f, x0, y0, x1, y1, st = sys.argv[1], *(int(v) for v in sys.argv[2:8])
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
scene = bpy.context.scene
scene.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get()
glass, cam = bpy.data.objects["PRP_snowglobe_glass"], scene.camera.evaluated_get(dg)
M, k, asp = cam.matrix_world.copy(), cam.data.sensor_width / cam.data.lens, scene.render.resolution_y / scene.render.resolution_x
eye, B = M.translation.copy(), M.to_3x3()
c, R = glass.evaluated_get(dg).matrix_world @ (sum((Vector(v) for v in glass.bound_box), Vector()) / 8), W.GLOBE_RADIUS
names, rows = {}, []


def follow(o, r, most, skip):
    out = []
    for _ in range(14):
        hit, q, nr, i, ob, _m = scene.ray_cast(dg, o, r)
        if not hit:
            break
        m = ob.data.materials[ob.data.polygons[i].material_index].name if ob.type == "MESH" and ob.data.materials and i < len(ob.data.polygons) else "-"
        if not ob.name.startswith(skip):
            out.append([names.setdefault(f"{ob.name} [{m}]", len(names)), *[round(v, 3) for v in q]])
            if len(out) == most:
                break
        o = q + r * 0.0005
    return out


for y in range(y0, y1, st):
    for x in range(x0, x1, st):
        d = (B @ Vector(((x / 1920 - 0.5) * k, (0.5 - y / 804) * k * asp, -1))).normalized()
        b = d.dot(eye - c)
        disc = b * b - ((eye - c).length_squared - R * R)
        if disc <= 0:
            continue
        row = [x, y]
        for t in (-b - disc ** 0.5, -b + disc ** 0.5):
            p = eye + d * t
            n = (p - c).normalized()
            r = d - 2 * d.dot(n) * n
            row.append(follow(p + r * 0.002, r, 2, "PRP_snowglobe_glass"))
        row.append(follow(eye + d * (-b - disc ** 0.5 - 0.002), d, 2, "PRP_snowglobe_glass"))
        rows.append(row)
print(f"[film] {len(rows)} points, seen things: {list(names)[:40]}")
(assets.ROOT / "build" / "tmp05" / f"mirrormap_{shot}_{f}.json").write_text(json.dumps(dict(names=list(names), rows=rows)))
