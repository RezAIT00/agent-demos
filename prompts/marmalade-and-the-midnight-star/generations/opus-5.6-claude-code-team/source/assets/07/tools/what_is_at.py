"""Which objects are seen at given pixels (1920x804) of a frame. args: frame x,y x,y ..."""
import bpy, sys
from mathutils import Vector
f = int(sys.argv[1]); sc = bpy.context.scene; sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); cam = sc.camera.evaluated_get(dg); m = cam.matrix_world
fr = [m @ v for v in cam.data.view_frame(scene=sc)]           # tr, br, bl, tl
eye = m.translation
for a in sys.argv[2:]:
    x, y = (float(q) for q in a.split(","))
    u, v = x / 1920, y / 804
    p = fr[3].lerp(fr[0], u).lerp(fr[2].lerp(fr[1], u), v); d = (p - eye).normalized(); o = eye.copy(); seen = []
    for _ in range(4):
        ok, loc, n, i, ob, mw = sc.ray_cast(dg, o, d)
        if not ok: break
        me = ob.evaluated_get(dg).data
        mat = me.materials[me.polygons[i].material_index].name if ob.type == "MESH" and len(me.materials) and i < len(me.polygons) else "?"
        par = ob.parent.name if ob.parent else "-"
        seen.append(f"{ob.name}/{mat} (parent {par}, coll {[c.name for c in ob.users_collection][:2]}) at {tuple(round(q,2) for q in loc)}")
        o = loc + d * 0.02
    print("[film]", a, " | ".join(seen))
