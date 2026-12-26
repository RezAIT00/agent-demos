"""what floats inside the first 1.15 m in front of the lens at 950-972, where the entry burst stands"""
import bpy, sys, numpy as np
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
s = bpy.context.scene
for f in range(950, 973, 2):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); R = np.linalg.inv(np.array(s.camera.matrix_world)); hit = {}
    for it in dg.object_instances:
        o = (it.parent if it.is_instance else it.object).original
        if o.hide_render or not o.name.startswith(("FR_near", "FR_streak", "FR_fall", "FR_hoop", "FR_bridge", "FR_wire")): continue
        if it.is_instance: P = np.array(it.matrix_world)[None, :3, 3]
        elif it.object.type == "MESH" and len(it.object.data.vertices): v = np.empty(len(it.object.data.vertices)*3); it.object.data.vertices.foreach_get("co", v); P = v.reshape(-1, 3)@np.array(it.matrix_world)[:3, :3].T+np.array(it.matrix_world)[:3, 3]
        else: continue
        q = np.c_[P, np.ones(len(P))]@R.T; d = np.linalg.norm(q[:, :3], axis=1); n = int(((q[:, 2] < 0) & (d < 1.15)).sum())
        if n: hit[o.name] = hit.get(o.name, 0)+n
    print("FRONT", f, hit or "free")
