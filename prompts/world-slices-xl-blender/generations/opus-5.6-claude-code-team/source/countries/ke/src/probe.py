"""blender -b au.blend --python probe.py : what lies along camera rays at f1185, and what stands between the podium and the sun at f1140"""
import bpy, sys, math, numpy as np
from mathutils import Matrix, Vector
R = r"{{FOLDER}}"; sc = bpy.context.scene; c = np.load(R + r"\countries\au\assets\cam.npy")
def view(f):
    q = c[int(np.argmin(np.abs(c[:, 0]-f)))]; sc.frame_set(int(f)); d = (Vector(q[4:7]) - Vector(q[1:4])).to_track_quat("-Z", "Y").to_matrix(); m = d @ Matrix.Rotation(math.radians(-q[8]), 3, "Z"); return Vector(q[1:4]), m, float(q[7])
def ray(p, m, l, u, v): return (m @ Vector(((u-.5)*36/l, (.5-v)*36*9/16/l, -1))).normalized()
for l in bpy.data.collections:
    if l.name[2:] == "_FAR" and l.library is None: l.hide_viewport = True
def walk(o, d, n=14, far=900):
    out = []; dg = bpy.context.evaluated_depsgraph_get(); p = o.copy(); s = 0
    for _ in range(n):
        ok, loc, no, i, ob, mw = sc.ray_cast(dg, p, d)
        if not ok or (loc-o).length > far: break
        s = (loc-o).length; out.append(f"{ob.name}@{s:.1f}(z{loc.z:.1f})"); p = loc + d*.02
    return out
p, m, l = view(1185); print("CAM1185", [round(x, 1) for x in p], "look", [round(x, 2) for x in (m @ Vector((0, 0, -1)))])
for u, v in ((.1, .04), (.1, .16), (.5, .21), (.85, .27), (.5, .4)): print("RAY", u, v, walk(p, ray(p, m, l, u, v)))
sys.stdout.flush(); p, m, l = view(1140); az, el = math.radians(300), math.radians(28); sun = Vector((math.sin(az)*math.cos(el), math.cos(az)*math.cos(el), math.sin(el))); cnt = {}
for u in np.linspace(.30, .85, 23):
    for v in np.linspace(.55, .95, 17):
        dg = bpy.context.evaluated_depsgraph_get(); ok, loc, no, i, ob, mw = sc.ray_cast(dg, p, ray(p, m, l, u, v))
        if not ok: continue
        ok2, l2, _, _, o2, _ = sc.ray_cast(dg, loc + sun*.3 + no*.05, sun)
        if ok2: k = (ob.name, o2.name, round((l2-loc).length, -1)); cnt[k] = cnt.get(k, 0) + 1
for k, n in sorted(cnt.items(), key=lambda q: -q[1])[:18]: print("SHADE", n, k)
