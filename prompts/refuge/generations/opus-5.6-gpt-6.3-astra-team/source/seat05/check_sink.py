"""no render: are crown and film fully under the rubber on their last frame?"""
import bpy, sys
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/seat05/tests/m/my_master.blend")
import drop, math
from mathutils.bvhtree import BVHTree
s = bpy.context.scene; drop.build_drop(s); dg = bpy.context.evaluated_depsgraph_get()
tube = drop.Tube(None)
for n, frames in (("SPLASH_crown", (38, 42, 44, 45)), ("SPLASH_film", (56, 66, 70, 73)), ("DROP_main", (33, 34, 35, 36, 37, 38, 85))):
    for f in frames:
        s.frame_set(f); h = bpy.data.objects["HOSE_main"].evaluated_get(dg); me = h.data; M = h.matrix_world
        bvh = BVHTree.FromPolygons([M @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); out = 0; mx = -9; cnt = 0
        vs = bpy.data.objects[n].evaluated_get(dg).data.vertices
        for v in list(vs)[(drop.N_TOP + drop.N_THR) * drop.SEG if n == "DROP_main" else 0:]:
            c, t, nn = tube.frame(v.co); hit = bvh.ray_cast(c + nn * .055, -nn, .055); cnt += 1
            if hit[0]:
                d = ((v.co - c).length - (hit[0] - c).length) * 1000; mx = max(mx, d); out += d > 0.03
        print("SINK", n, f, "verts above rubber", out, "of", cnt, "highest mm", round(mx, 2))
