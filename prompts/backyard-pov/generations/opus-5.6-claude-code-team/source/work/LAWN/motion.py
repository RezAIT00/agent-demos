"""Motion in numbers. cpu queue: blender -b -Y --factory-startup --python work/LAWN/motion.py"""
import bpy, os, sys, time, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=H + "/test.blend"); sc = bpy.context.scene; D = np.load(H + "/scatter.npz")
P = [bpy.data.objects[n] for n in [str(q) for q in D["names"]] if "turf0" in n][:5]; bpy.data.collections["LAWN_protos"].hide_viewport = False
def co(o, dg): m = o.evaluated_get(dg).data; a = np.empty(len(m.vertices) * 3, "f4"); m.vertices.foreach_get("co", a); return a.reshape(-1, 3)
rest = [np.array([v.co for v in o.data.vertices]) for o in P]; tip = [r[:, 2] > .055 for r in rest]; prev = None
print("frame  mean tip lean mm per wind strip, then max mm/frame")
for f in (60, 61, 520, 521, 625, 626, 777, 778, 860, 861, 1000, 1001, 1212, 1213):
    t = time.time(); sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); c = [co(o, dg) for o in P]
    if prev is not None and f % 1 == 0 and prev[0] == f - 1: print(f, "lean", [round(float((a - r)[k, 0].mean() * 1000), 1) for a, r, k in zip(c, rest, tip)], "step", [round(float(np.linalg.norm(a - b, axis=1).max() * 1000), 2) for a, b in zip(c, prev[1])], f"{time.time() - t:.2f}s")
    prev = (f, c)
e = D["press"]; E1 = D["e1"][e]; k = np.argsort(-E1[:, 2])[:400]; o = bpy.data.objects["LAWN_trodden"]; j = k[0]; on, off = E1[j, :2]; print("tread of tuft", j, "on", on, "off", off, "pos", D["p"][e][j])
for f in (on - 3, on + 2, on + 6, off, off + 5, off + 15, off + 60, off + 300, off + 900):
    sc.frame_set(int(f)); dg = bpy.context.evaluated_depsgraph_get(); best = min(((i.matrix_world.translation - __import__("mathutils").Vector(D["p"][e][j].tolist())).length, i.matrix_world.copy()) for i in dg.object_instances if i.is_instance and i.parent and i.parent.original == o); m = best[1]; z = m.to_3x3() @ __import__("mathutils").Vector((0, 0, 1)); print(int(f - on), "tilt deg", round(float(np.degrees(np.arccos(np.clip(z.z / z.length, -1, 1)))), 1), "height factor", round(z.length, 2))
