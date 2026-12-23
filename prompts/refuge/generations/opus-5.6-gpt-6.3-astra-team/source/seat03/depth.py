"""how far apart in depth are the two heads, and how near does B come to the lens. blender -b out/birds.blend --python seat03/depth.py"""
import sys, json, bpy, numpy as np
from mathutils import Matrix, Vector
R = "{{FOLDER}}/"; s = bpy.context.scene
CJ = {k["f"]: k for k in json.load(open(R + "seat01/out/camera.json"))["frames"]}
rig = {w: bpy.data.objects["BIRD_%s_rig" % w] for w in "AB"}
def eyes(w):
    pb = rig[w].pose.bones; M = rig[w].matrix_world; names = [n for n in ("eye.L", "eye.R") if n in pb] or ["head"]; return [M @ pb[n].head for n in names]
print("eye bones", [b.name for b in rig["A"].pose.bones if "eye" in b.name.lower()])
for f in (582, 600, 618, 627, 640, 655, 666, 675, 688, 700, 710, 720):
    s.frame_set(f); bpy.context.view_layer.update(); V = Matrix(CJ[f]["matrix"]).inverted()
    d = {w: min(-(V @ p).z for p in eyes(w)) for w in "AB"}; print("DEPTH %d A %.3f B %.3f gap %.0f mm" % (f, d["A"], d["B"], 1000 * (d["B"] - d["A"])))
ms = [o for o in rig["B"].children_recursive if o.type == "MESH"]; out = []
for f in (555, 556, 556.5, 557, 557.5, 558, 559, 560, 561):
    s.frame_set(int(f), subframe=f % 1); dg = bpy.context.evaluated_depsgraph_get(); a, b = CJ[int(f)]["matrix"], CJ[min(720, int(f) + 1)]["matrix"]; c = Matrix(a).translation.lerp(Matrix(b).translation, f % 1); m = 9
    for o in ms:
        e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices)
        if n:
            co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co); W = np.array(e.matrix_world); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; m = min(m, float(np.linalg.norm(co - np.array(c[:]), axis=1).min()))
        e.to_mesh_clear()
    out.append("%.1f: %.0f cm" % (f, m * 100) if m > .2 else "%.1f: %.1f cm" % (f, m * 100))
print("LENS", out)
