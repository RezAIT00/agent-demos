import bpy, sys, numpy as np, time
from mathutils.kdtree import KDTree
R = r"{{FOLDER}}/"; which = sys.argv[sys.argv.index("--") + 1]; t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=R + "seat03/out/" + which); s = bpy.context.scene
names = [o.name for o in s.objects if o.type == "MESH"]; ctrl = bpy.data.objects.get("NEST_ctrl")
print("CLEAR", which, "meshes", len(names), names[:14], "NEST_ctrl", None if ctrl is None else tuple(round(v, 4) for v in ctrl.matrix_world.translation))
with bpy.data.libraries.load(R + "seat04/out/nest_fine.blend") as (a, b): b.meshes = [m for m in a.meshes if "NEST_fine" in m]
me = b.meshes[0]; P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
kd = KDTree(len(P)); [kd.insert(p, i) for i, p in enumerate(P)]; kd.balance()
from mathutils import Matrix
worst = []
for f in range(540, 721, 6):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); M = ctrl.evaluated_get(dg).matrix_world.copy() if ctrl else Matrix.Translation((0, 0, .615)); I = np.array(M.inverted())
    near = {}
    for n in names:
        o = bpy.data.objects[n]
        if o.hide_render or n.startswith("NEST"): continue
        e = o.evaluated_get(dg); m = e.to_mesh()
        if m is None or not len(m.vertices): continue
        V = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", V); W = np.array(e.matrix_world); A = I @ W; V = V.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]; e.to_mesh_clear()
        k = (np.abs(V[:, 0]) < .13) & (np.abs(V[:, 1]) < .13) & (V[:, 2] < .115); V = V[k]
        if len(V) > 4000: V = V[:: len(V) // 4000 + 1]
        if len(V): near[n] = min(kd.find(v)[2] for v in V) * 1000
    if near: n = min(near, key=near.get); worst.append((round(near[n], 2), f, n))
worst.sort(); print("CLEAR", which, "closest mm:", worst[:6], "frames", len(worst), "%.0fs" % (time.time() - t0))
