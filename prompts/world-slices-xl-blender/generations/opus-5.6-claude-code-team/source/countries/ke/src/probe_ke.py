"""blender -b ke.blend --python probe_ke.py : terrain against tea fields, what the white blob in w_deepin is, what stands in front of the mosque"""
import bpy, sys, math, numpy as np
from mathutils import Vector
sys.path.insert(0, r"{{FOLDER}}\countries\ke\src"); sc = bpy.context.scene
for l in bpy.data.collections:
    if l.name[2:] in ("_NEAR", "_CUT") and l.library is None: l.hide_viewport = True
sc.frame_set(1300); dg = bpy.context.evaluated_depsgraph_get()
def cam(p, t, lens, u, v):
    q = (Vector(t)-Vector(p)).to_track_quat("-Z", "Y"); return Vector(p), (q @ Vector(((u-.5)*36/lens, (.5-v)*36*9/16/lens, -1))).normalized()
def walk(o, d, n=5):
    out, p = [], o.copy()
    for _ in range(n):
        ok, loc, no, i, ob, mw = sc.ray_cast(dg, p, d)
        if not ok: break
        out.append(f"{ob.name}@{(loc-o).length:.0f}({loc.x:.0f},{loc.y:.0f},{loc.z:.1f}) {ob.data.materials[ob.data.polygons[i].material_index] if ob.type=='MESH' and len(ob.data.materials) and i < len(ob.data.polygons) else ''}"); p = loc + d*.05
    return out
for u, v in ((.02, .92), (.05, .95), (.45, .43)): print("DEEPIN", u, v, walk(*cam((-620, 620, -60), (-200, 640, -150), 22, u, v)))
for u, v in ((.65, .84), (.71, .82), (.66, .80)): print("MOSQUE", u, v, walk(*cam((-40, 190, 55), (52, 300, 4), 28, u, v), 3))
for u, v in ((.20, .50), (.30, .34), (.40, .45), (.12, .78), (.32, .53)): print("TEA", u, v, walk(*cam((110, 985, 48), (220, 1100, 14), 28, u, v), 4))
t, f = bpy.data.objects["ke_terrain"], bpy.data.objects["ke_tea_fields"]; V = np.zeros(len(f.data.vertices)*3, np.float32); f.data.vertices.foreach_get("co", V); V = V.reshape(-1, 3); b = np.zeros(len(V), np.float32); f.data.attributes["body"].data.foreach_get("value", b); g = np.random.default_rng(1); D = []
for i in g.integers(0, len(V), 3000):
    if b[i] < .9: continue
    ok, loc, *_ = t.ray_cast(Vector((float(V[i][0]), float(V[i][1]), 200)), Vector((0, 0, -1)))
    if ok: D.append((V[i][2]-loc.z, V[i][0], V[i][1]))
D = np.array(D); print("TEA over terrain", len(D), np.percentile(D[:, 0], [2, 10, 25, 50, 75, 90]).round(2), "body share", round(float((b > .5).mean()), 2))
