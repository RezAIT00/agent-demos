"""exit join: what stands between the lens and the exit drop? Rays through a 21x27 grid of the picture, f396-420"""
import bpy, sys
from mathutils import Vector
sys.path.insert(0, r"{{FOLDER}}\worlds\insideout"); sys.path.insert(0, r"{{FOLDER}}\shared")
import io_cam as C
s = bpy.context.scene; cam = s.camera; out = {}
hid = [o for o in bpy.data.objects if o.name.startswith("PORTAL")]
for o in hid: o.hide_viewport = True
for f in range(396, 421, 2):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); m = cam.matrix_world; p = m.translation.copy(); c = Vector(C.blob(f)); fr = cam.data.view_frame(scene=s); hits = {}; n = 0
    for i in range(21):
        for j in range(27):
            q = fr[2].lerp(fr[1], i/20).lerp(fr[3].lerp(fr[0], i/20), j/26); d = (m.to_3x3() @ q).normalized(); oc = p-c; b = oc.dot(d); h = b*b-(oc.dot(oc)-C.BLOB_R**2)
            if h < 0: continue
            t = -b-h**.5; t = t if t > 0 else -b+h**.5; n += 1; r = s.ray_cast(dg, p, d, distance=max(t, .01))
            if r[0]: hits[r[4].name] = hits.get(r[4].name, 0)+1
    print("JOIN", f, "rays on drop", n, "blocked by", hits)
