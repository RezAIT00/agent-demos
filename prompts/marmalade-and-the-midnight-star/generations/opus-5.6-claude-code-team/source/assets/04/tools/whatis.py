"""What is it that I see there? Shoots a ray through pixels of a shot and lists every surface behind them, the nearest first.
    python tools/bl.py --label 04ray assets/04/tools/whatis.py -- SH070 1345 393,250 370,240 [size=960x402]      pixels counted from the top left of a picture of that size
Hair, smoke and refraction are not in it, only surfaces."""
import sys

import bpy
from mathutils import Vector

from core import assets

shot, frame, *px = sys.argv[1:]
W, H = next((tuple(int(v) for v in p[5:].split("x")) for p in px if p.startswith("size=")), (960, 402))
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"))
sc = bpy.context.scene
sc.frame_set(int(frame))
cam, dg = sc.camera, bpy.context.evaluated_depsgraph_get()
c = [cam.matrix_world @ v for v in cam.data.view_frame(scene=sc)]                # top right, bottom right, bottom left, top left
o = cam.matrix_world.translation
for p in px:
    if p.startswith("size="):
        continue
    x, y = (float(v) for v in p.split(","))
    u, v = x / W, y / H
    q = c[3].lerp(c[0], u).lerp(c[2].lerp(c[1], u), v)
    d, at = (q - o).normalized(), o.copy()
    print(f"[ray] pixel {p}")
    for _ in range(7):
        ok, loc, nr, i, ob, mx = sc.ray_cast(dg, at, d)
        if not ok:
            break
        me = ob.evaluated_get(dg).data
        m = me.materials[me.polygons[i].material_index] if me.materials else None
        a = me.attributes.get("tint")
        t = ""
        if a and a.domain == "POINT":
            t = " tint " + ",".join(f"{sum(a.data[k].color[j] for k in me.polygons[i].vertices) / len(me.polygons[i].vertices):.2f}" for j in range(3))
        print(f"[ray]   {(loc - o).length:7.3f} m  {ob.name:28s} {m.name if m else '-':28s} {'front' if nr.dot(d) < 0 else 'BACK'}{t}")
        at = loc + d * 0.0004
