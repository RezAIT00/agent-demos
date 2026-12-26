"""splash, step 2 (Blender): particles -> SDF grid -> surface tension -> mesh"""
import sys, os; HD = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HD)); sys.path.insert(0, r"{{FOLDER}}\shared")
if sys.platform == "win32":
    import ctypes
    k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
import ramgate; ramgate.enter(heavy=False)
from swlib import *
import cam as C, time
VX = float(os.environ.get("VX", .20)); SRC = os.environ.get("SRC", "1,5"); OUT = os.environ.get("OUT", "sdf_a"); ds_ = [np.load(HD+r"\work\src%s.npz" % k) for k in SRC.split(",")]; d = {k: np.concatenate([q[k] for q in ds_]) for k in ("P", "R")}; bpy.ops.wm.read_factory_settings(use_empty=True); P_ = d["P"]-C.W; t0 = time.time()
me = bpy.data.meshes.new("p"); me.vertices.add(len(P_)); me.vertices.foreach_set("co", P_.astype(np.float32).ravel()); attr(me, "rad", d["R"]); o = bpy.data.objects.new("p", me); bpy.context.scene.collection.objects.link(o)
t, n, gi = gn("sdf"); mp = n("GeometryNodeMeshToPoints", gi, None, None, nattr(n, "rad", False)); g = n("GeometryNodePointsToSDFGrid", out=None); print([i.name for i in g.inputs]); g.inputs["Points"]; n.put(g.inputs["Points"], mp); n.put(g.inputs["Radius"], nattr(n, "rad", False)); g.inputs["Voxel Size"].default_value = VX; s = g.outputs[0]
for ty, it in (("GeometryNodeSDFGridMean", 1), ("GeometryNodeSDFGridMeanCurvature", 9), ("GeometryNodeSDFGridLaplacian", 3)):
    q = n(ty, out=None); n.t.links.new(s, q.inputs["Grid"] if "Grid" in q.inputs else q.inputs[0])
    if "Iterations" in q.inputs: q.inputs["Iterations"].default_value = it
    print(ty, [i.name for i in q.inputs]); s = q.outputs[0]
m = n("GeometryNodeGridToMesh", out=None); print([i.name for i in m.inputs]); n.t.links.new(s, m.inputs[0]); gnout(n, m.outputs[0]); addgn(o, t)
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); N_ = len(e.vertices); v = np.empty(N_*3, np.float32); e.vertices.foreach_get("co", v); L = len(e.loops); li = np.empty(L, np.int32); e.loops.foreach_get("vertex_index", li); tot = np.empty(len(e.polygons), np.int32); e.polygons.foreach_get("loop_total", tot)
print("SDF mesh verts", N_, "polys", len(tot), "quads", (tot == 4).sum(), "%.0fs" % (time.time()-t0)); st = np.cumsum(tot)-tot; q4 = tot == 4; F4 = li[st[q4][:, None]+np.arange(4)]; F3 = li[st[tot == 3][:, None]+np.arange(3)]
np.savez(HD+r"\work\%s.npz" % OUT, v=v.reshape(-1, 3)+C.W.astype(np.float32), f4=F4, f3=F3)
