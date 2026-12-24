"""What is at this place of the picture?   python tools/bl.py assets/05/tools/pick05.py -- SH140 2940 0.12,0.30 0.05,0.45      (x from the left, y from the top, 0..1)
Prints distance, object, instanced part, material and the world position, and the camera."""
import sys

import bpy
from mathutils import Vector

from core import assets
shot, frame = sys.argv[1], int(sys.argv[2])
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
s = bpy.context.scene
s.frame_set(frame)
dg = bpy.context.evaluated_depsgraph_get()
cam = s.camera
fr = [cam.matrix_world @ v for v in cam.data.view_frame(scene=s)]             # top right, bottom right, bottom left, top left
o = cam.matrix_world.translation
print(f"[film] camera {[round(v, 2) for v in o]}, looks {[round(v, 3) for v in (cam.matrix_world.to_quaternion() @ Vector((0, 0, -1)))]}, lens {cam.data.lens:.0f}")
for q in sys.argv[3:]:
    x, y = map(float, q.split(","))
    p = fr[3].lerp(fr[0], x).lerp(fr[2].lerp(fr[1], x), y)
    d, start, gone = (p - o).normalized(), o.copy(), 0.0
    for _ in range(8):
        hit, loc, n, i, ob, m = s.ray_cast(dg, start, d)
        if not hit:
            print(f"[film] {q}: sky")
            break
        gone = (loc - o).length
        me = ob.data
        mat = me.materials[me.polygons[i].material_index].name if ob.type == "MESH" and me.materials and i < len(me.polygons) else "-"
        if any(k in ob.name for k in ("snowfall", "flake", "FX_", "glow", "fog", "steam", "smoke")):
            start = loc + d * 0.01
            continue
        print(f"[film] {q}: {gone:.2f} m, {ob.name} ({me.name}), {mat}, at {[round(v, 2) for v in loc]}")
        break
