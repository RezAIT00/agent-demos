"""blender -b seat03/out/birds.blend --python eyes.py : writes out/eyes.json, world position of the camera-side eye of both birds' eyes per frame (camera.py focuses on them)"""
import bpy, json, os
from mathutils import Vector
s = bpy.context.scene; out = {"A": {}, "B": {}}
obs = {b: next(x for x in bpy.data.objects if x.type == "MESH" and x.name.startswith("BIRD_%s" % b) and "eye" in x.name.lower()) for b in "AB"}
for f in range(486, 721):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for b, o in obs.items():
        e = o.evaluated_get(dg)
        if len(e.data.vertices): q = sorted((e.matrix_world @ x.co for x in e.data.vertices), key=lambda c: c.y); q = q[:max(1, len(q) // 3)]; v = sum(q, Vector()) / len(q); out[b][f] = [round(x, 5) for x in v]
fn = r"{{FOLDER}}/seat01/out/eyes.json"; json.dump(out, open(fn + ".tmp", "w")); os.replace(fn + ".tmp", fn); print("EYES", len(out["A"]), len(out["B"]), out["A"][690], out["B"][690])
