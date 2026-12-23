"""every evaluated point of bird A, bird B, nest and tuft over a frame range -> npz (reads only). blender -b <file> --python seat03/samebirds.py -- out.npz f0 f1 [step]"""
import sys, re, bpy, numpy as np
a = sys.argv[sys.argv.index("--") + 1:]; s = bpy.context.scene; f0, f1 = int(a[1]), int(a[2]); st = int(a[3]) if len(a) > 3 else 1; D = {}
base = lambda n: re.sub(r"(\.\d{3,})+$", "", n)
obs = sorted([o for o in bpy.data.collections["BIRDS"].all_objects if o.type == "MESH"], key=lambda o: o.name)
for f in range(f0, f1 + 1, st):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for o in obs:
        e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co); W = np.array(e.matrix_world)
        D["%s|%d" % (base(o.name), f)] = (co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]).astype(np.float32); D["vis|%s|%d" % (base(o.name), f)] = np.array([o.hide_render, o.hide_viewport]); e.to_mesh_clear()
np.savez(a[0], **D); print("SAME dumped", len(obs), "meshes", f0, f1)
