"""how much of each wing is under the body skin, per frame: blender -b --factory-startup -noaudio x.blend --python seat03/wingin.py -- A|B f0 f1 step"""
import sys; sys.dont_write_bytecode = True
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
w, f0, f1, st = sys.argv[sys.argv.index("--") + 1:][:4]; s = bpy.context.scene; out = []
def ev(o, dg):
    e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co); M = np.array(e.matrix_world)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; po = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return co, po
f = float(f0)
while f <= float(f1):
    s.frame_set(int(f), subframe=f - int(f)); dg = bpy.context.evaluated_depsgraph_get(); co, po = ev(bpy.data.objects["BIRD_%s_body" % w], dg); T = BVHTree.FromPolygons(co.tolist(), po); r = [f]
    for sd in "LR":
        v, _ = ev(bpy.data.objects["BIRD_%s_wing.%s" % (w, sd)], dg); v = v[::max(1, len(v) // 2500)]; deep = 0; n = 0
        for p in v:
            h = T.find_nearest(Vector(p), .03)
            if h[0] is None: continue
            d = (Vector(p) - h[0]).dot(h[1])
            if d < -.0015: n += 1; deep = max(deep, -d * 1000)
        r += [round(100 * n / len(v), 1), round(deep, 1)]
    out.append(r); f += float(st)
base = out[-1]; print("WINGIN", w, "rest (last frame) L %.1f%% R %.1f%%" % (base[1], base[3])); print("  worst L", max(out, key=lambda r: r[1]), " worst R", max(out, key=lambda r: r[3])); print("  ", [(r[0], r[1], r[3]) for r in out])
