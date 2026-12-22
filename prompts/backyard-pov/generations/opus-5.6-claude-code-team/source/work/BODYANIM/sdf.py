"""Distance fields of the REAL armrests and lever, read from publish/, so the hands are solved on what is really there. -> work/BODYANIM/sdf.npz
  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/BODYANIM/sdf.py          run again when LIVING rebuilds the chair or DOOR the lever"""
import bpy, sys, os, time, math, json, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [os.path.join(ROOT, "core"), os.path.join(ROOT, "work", "LIVING")]
import plan
from mathutils.bvhtree import BVHTree
from mathutils import Vector
t0 = time.time(); out = {}; sc = bpy.context.scene
for a in ("LIVING", "DOOR"):
    with bpy.data.libraries.load(os.path.join(ROOT, "publish", a + ".blend"), link=True) as (s, d): d.collections = [a] if a in s.collections else s.collections[:1]
    sc.collection.children.link(d.collections[0])
def tris(names, f, frame=None):
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); V, T, n = [], [], 0
    for it in dg.object_instances:
        o = it.object
        if o.type != "MESH" or o.original.name not in names: continue
        me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); M = np.array(it.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); V.append(v); T.append(t.reshape(-1, 3) + n); n += len(v)
        print("SDF mesh", o.original.name, len(v), "frame", f, "bounds", v.min(0).round(3), v.max(0).round(3))
    return np.concatenate(V), np.concatenate(T)
def field(V, T, lo, hi, h):
    b = BVHTree.FromPolygons(V.tolist(), T.tolist()); ax = [np.arange(l, u + h / 2, h) for l, u in zip(lo, hi)]; G = np.empty([len(a) for a in ax], np.float32)
    for i, x in enumerate(ax[0]):
        for k, y in enumerate(ax[1]):
            for m, z in enumerate(ax[2]):
                p = Vector((x, y, z)); q, n, _, d = b.find_nearest(p); G[i, k, m] = d if (p - q).dot(n) >= 0 else -d
    return G
c8, s8 = math.cos(math.radians(8)), math.sin(math.radians(8))
def chair_local(v): d = v - np.array([plan.CH["x"], plan.CH["y"], 0]); return np.stack([d[:, 0] * c8 + d[:, 1] * s8, -d[:, 0] * s8 + d[:, 1] * c8, d[:, 2]], 1)
for s, (l0, l1) in dict(R=(.235, .475), L=(-.475, -.235)).items():
    V, T = tris({"LIVING_chair_arm_" + s}, 20); V = chair_local(V); lo, hi, h = (l0, .03, .50), (l1, .40, .69), .005; G = field(V, T, lo, hi, h); out["arm_" + s] = G; V2, T2 = tris({"LIVING_chair_arm_" + s}, 112); out["armP_" + s] = field(chair_local(V2), T2, lo, hi, h); out["armP_" + s + "_lo"] = np.array(lo); out["armP_" + s + "_h"] = h; print("SDF dent between f20 and f112, mm", round(1000 * float(np.abs(V[:, 2] - chair_local(V2)[:, 2]).max()), 1)); out["arm_" + s + "_lo"] = np.array(lo); out["arm_" + s + "_h"] = h
    top = [round(float(np.interp(0, G[int((l - l0) / h), int((f - .03) / h)], np.arange(lo[2], hi[2] + h / 2, h))), 4) for l, f in (((.350 if s == "R" else -.343), .10), ((.350 if s == "R" else -.343), .18), ((.350 if s == "R" else -.343), .27))]; print("SDF arm", s, "top at F .10 .18 .27:", top, "plan says", [round(float(plan.arm_top((.350 if s == "R" else -.343), f)), 4) for f in (.10, .18, .27)], round(time.time() - t0, 1), flush=True)
D = np.array(json.load(open(os.path.join(ROOT, "core", "door.json")))["data"]); print("SDF lever objs", [o.name for o in bpy.data.objects if "lever" in o.name.lower()])
V, T = tris({"DOOR_lever_in"}, 20); g = D[19]; V = V - g[2:5]; lo, hi, h = (-.075, -.022, -.030), (.075, .046, .030), .002; out["lever"] = field(V, T, lo, hi, h); out["lever_lo"] = np.array(lo); out["lever_h"] = h
np.savez_compressed(os.path.join(ROOT, "work", "BODYANIM", "sdf.npz"), **out); print("SDF done", round(time.time() - t0, 1))
