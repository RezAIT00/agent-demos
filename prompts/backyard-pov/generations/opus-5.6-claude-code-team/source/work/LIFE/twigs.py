"""nearest thin twigs to my leaves, stalk length of the loose leaves, and HORIZON's wire under the bird -> twigs.json"""
import bpy, sys, os, json, numpy as np; from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(R + "/publish/TREES.blend", link=True) as (a, d): d.objects = ["TREES_hero_wood"]
with bpy.data.libraries.load(R + "/publish/TREES_leaves.blend", link=True) as (a, e): e.objects = [n for n in a.objects if "loose" in n]
W = d.objects[0]; n = len(W.data.vertices); v = np.zeros(n * 3); W.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); r = np.zeros(n, np.float32); W.data.attributes["rad"].data.foreach_get("value", r); T = v[r < .0045]; OUT = {}
for k, p in dict(leaf_first=(-3.717, 9.61, 2.711), leaf_g1=(-2.6, 10.6, 6.2), leaf_g2=(-4.6, 9.0, 6.6), leaf_g3=(-3.2, 9.4, 6.4), leaf_gaze=(-2.1, 9.6, 4.55)).items(): q = np.linalg.norm(T - np.array(p), axis=1); i = q.argmin(); OUT[k] = T[i].round(4).tolist(); print("TWIG", k, OUT[k], "distance %.3f m" % q[i])
for o in e.objects: c = np.array([x.co[:] for x in o.data.vertices]); print("LEAF", o.name, "min", c.min(0).round(4), "max", c.max(0).round(4)); OUT.setdefault("stalk", []).append(float(-c[:, 1].min()))
json.dump(OUT, open(R + "/work/LIFE/twigs.json", "w"))
with bpy.data.libraries.load(R + "/publish/HORIZON.blend", link=True) as (a, h): h.collections = ["HORIZON"]
best = None
for o in h.collections[0].all_objects:
    if o.type != "MESH" or not any(k in o.name.lower() for k in ("wire", "cable", "util", "line", "pole")): continue
    c = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", c); M = np.array(o.matrix_world); c = c.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; m = (abs(c[:, 0] - .4) < 1.2) & (abs(c[:, 1] - 17.94) < .15) & (abs(c[:, 2] - 5.35) < .35)
    if m.any():
        q = c[m]; A = np.c_[q[:, 0], np.ones(len(q))]; top = np.polyfit(q[:, 0], q[:, 2], 1); print("WIRE", o.name, m.sum(), "centre z at x=0.4: %.4f, y %.4f, half height %.4f" % (np.polyval(top, .4), np.polyval(np.polyfit(q[:, 0], q[:, 1], 1), .4), (q[:, 2] - np.polyval(top, q[:, 0])).max()))
