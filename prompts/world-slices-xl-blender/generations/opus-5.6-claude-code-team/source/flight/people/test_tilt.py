"""People, crowd modules, walkers and marches inside an instanced wedge that tilts and turns: does every vertex follow the wedge exactly? blender -b --factory-startup --python flight/people/test_tilt.py"""
import bpy, sys, os, math, numpy as np
from mathutils import Matrix, Vector
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [os.path.join(ROOT, "lib"), os.path.join(ROOT, "shared")]
import wscommon as ws, people as pp
ws.fresh(); sc = bpy.context.scene; c = bpy.data.collections.new("WEDGE_t"); g = lambda x, y: .1 * x
pp.crowd([(5 * i, 700, 0) for i in range(8)], [0] * 8, "ke", 1, {"stand": 1, "talk": 1}, coll=c); pp.walkers([[(0, 710, 0), (40, 720, 0)]], "in", 2, coll=c, many=4, ground=g); pp.group("market", (0, 760, 2), 30, kind="in", lod=1, coll=c); pp.groups("tribune", [(6 * i, 800, 0) for i in range(4)], [0] * 4, kind="br", lod=2, coll=c); pp.march([(0, 820, 0), (60, 840, 5)], n=20, kind="in", coll=c, at_frame=1450); pp.place("eg_thobe", "ride", (10, 680, 2), 45, 0, c)
e = bpy.data.objects.new("rig", None); e.instance_type = "COLLECTION"; e.instance_collection = c; sc.collection.objects.link(e)
def grab(M, f):
    e.matrix_world = M; sc.frame_set(f); bpy.context.view_layer.update(); d = bpy.context.evaluated_depsgraph_get(); out = []
    for i in d.object_instances:
        if i.object.type == "MESH" and len(i.object.data.polygons): v = np.empty(len(i.object.data.vertices) * 3, np.float32); i.object.data.vertices.foreach_get("co", v); m = np.array(i.matrix_world); out.append((i.object.name, v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]))
    return out
bad = 0; n = 0
for f, th, ph in ((1420, 20, 0), (1450, 80, 40), (1470, 100, 120), (1500, 100, 180)):
    M = Matrix.Rotation(math.radians(45), 4, "Z") @ Matrix.Translation((0, 500, -300)) @ Matrix.Rotation(math.radians(th), 4, "X") @ Matrix.Rotation(math.radians(ph), 4, "Z") @ Matrix.Translation((0, -700, 0)); a, b = grab(Matrix.Identity(4), f), grab(M, f); R = np.array(M)
    for (na, va), (nb, vb) in zip(sorted(a, key=lambda q: (q[0], *q[1][0])), sorted(b, key=lambda q: (q[0], *(np.linalg.inv(R) @ np.r_[q[1][0], 1])[:3]))): x = np.abs(va @ R[:3, :3].T + R[:3, 3] - vb).max(); n += 1; bad = max(bad, float(x)) if na == nb else 99
print("TILT", n, "instances checked, worst difference from the wedge", round(bad, 4), "m")
