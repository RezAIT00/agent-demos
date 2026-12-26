"""exact distance from the camera path to every vertex of the thin things (wires, lanterns): blender -b x.blend --python thin.py -- a b"""
import bpy, sys, numpy as np
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
a, b = [int(v) for v in sys.argv[sys.argv.index("--")+1:][:2]]; s = bpy.context.scene; L = []
for o in s.objects:
    if o.type == "MESH" and o.name.startswith(("FR_wire", "FR_lantern")): v = np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get("co", v); L.append((o, np.c_[v.reshape(-1, 3), np.ones(len(v)//3)]))
out = {}
for f in range(a, b+1):
    s.frame_set(f); C = np.array(s.camera.matrix_world.translation); R = np.linalg.inv(np.array(s.camera.matrix_world))
    for o, v in L:
        w = v@np.array(o.matrix_world).T; d = np.linalg.norm(w[:, :3]-C, axis=1); i = int(d.argmin())
        if d[i] < 1.8: q = R@w[i]; out.setdefault(o.name, []).append((f, round(float(d[i]), 2), "front" if q[2] < 0 else "behind", [round(float(x), 1) for x in w[i][:3]]))
for k, v in out.items(): print("THIN", k, v)
print("THIN done")
