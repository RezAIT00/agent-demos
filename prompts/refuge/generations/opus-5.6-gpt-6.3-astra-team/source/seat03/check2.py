"""second look of the birds against the first, numbers only. blender -b <file> --python seat03/check2.py -- <tag> pose|touch|blink|skin [f0 f1 step]
writes tests/b2/<tag>_<mode>*.npz/json; tests/b2/compare.py puts them side by side"""
import sys, re, json, bpy, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--") + 1:]; tag, mode = a[:2]; O = "{{FOLDER}}/seat03/tests/b2/"; s = bpy.context.scene
base = lambda n: re.sub(r"(\.\d{3,})+$", "", n); rig = {w: bpy.data.objects["BIRD_%s_rig" % w] for w in "AB"}
kids = {w: {base(o.name)[7:]: o for o in rig[w].children_recursive if o.type == "MESH"} for w in "AB"}
def ev(o, dg, faces=True):
    e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); c = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", c); M = np.array(e.matrix_world); c = c.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    me.calc_loop_triangles(); t = np.empty(3 * len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get("vertices", t); e.to_mesh_clear(); return c, t.reshape(-1, 3)
def join(L):
    C, F, n = [], [], 0
    for c, t in L: C.append(c); F.append(t + n); n += len(c)
    return np.concatenate(C), np.concatenate(F)
bvh = lambda c, t: BVHTree.FromPolygons(c.tolist(), t.tolist())
if mode == "pose":
    D = {}
    def curves(o, idb):
        ad = getattr(idb, "animation_data", None)
        if not ad or not ad.action: return
        for l in ad.action.layers:
            for st in l.strips:
                for bag in st.channelbags:
                    if bag.slot != ad.action_slot: continue
                    for f in bag.fcurves:
                        k = np.empty(2 * len(f.keyframe_points)); f.keyframe_points.foreach_get("co", k); D["K|%s|%s|%d" % (base(o.name), f.data_path, f.array_index)] = k
    for o in bpy.data.collections["BIRDS"].all_objects: curves(o, o); curves(o, getattr(o.data, "shape_keys", None)) if o.data else None
    for i in range(2 * (720 - 486) + 1):
        f = 486 + i / 2; s.frame_set(int(f), subframe=f % 1)
        for w in "AB": D["P|%s|%g" % (w, f)] = np.array([rig[w].matrix_world @ b.matrix for b in rig[w].pose.bones], np.float32)
        D["P|T|%g" % f] = np.array([bpy.data.objects["TUFT"].matrix_world, bpy.data.objects["NEST_ctrl"].matrix_world], np.float32)
    D["bones"] = np.array([w + "." + b.name for w in "AB" for b in rig[w].pose.bones]); np.savez(O + tag + "_pose.npz", **D); print("C2 pose", len(D))
if mode == "touch":
    R = {}
    for f in list(range(616, 628)):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); T = bvh(*ev(bpy.data.objects["TUFT"], dg)); R["bill %d" % f] = [round(1000 * min(T.find_nearest(Vector(v))[3] for v in ev(kids[w]["bill"], dg)[0]), 2) for w in "AB"]
    for f in (510, 530, 556, 578, 600, 621, 640, 655, 666, 690, 712, 720):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); N = bvh(*ev(bpy.data.objects["NEST"], dg)); R["feet %d" % f] = []
        for w in "AB":
            if w == "B" and f < 575: continue
            c = ev(kids[w]["claws"], dg)[0]; L = (np.linalg.inv(np.array(rig[w].matrix_world @ rig[w].pose.bones["root"].matrix)) @ np.c_[c, np.ones(len(c))].T)[1]
            R["feet %d" % f] += [round(1000 * min(N.find_nearest(Vector(v))[3] for v in c[q][::3]), 2) for q in (L > 0, L < 0)]
    json.dump(R, open(O + tag + "_touch.json", "w")); print("C2 touch ok")
if mode == "blink":
    R = {}; CJ = {k["f"]: k for k in json.load(open("{{FOLDER}}/seat01/out/camera.json"))["frames"]}
    for w in "AB":
        bl = []
        for i in range(2 * (720 - (510 if w == "A" else 575))):
            f = (510 if w == "A" else 575) + i / 2; s.frame_set(int(f), subframe=f % 1); bl.append((rig[w].pose.bones["root"]["blink"], f))
        shut = [f for v, f in bl if v > .995]; pick = [("shut", f) for f in shut[::max(1, len(shut) // 6)][:7]] + [("open", f) for v, f in bl if v < .005][5::60][:3]; names = kids[w]; R[w] = {"names": sorted(names)}
        lid = [n for n in names if "lid" in n]; eye = [n for n in names if any(k in n for k in ("iris", "cornea", "pupil", "eyeball", "globe", "sclera")) and n not in lid]; other = [n for n in names if n not in lid + eye and "catch" not in n and "wing" not in n and "tail" not in n]
        for kind, f in pick:
            s.frame_set(int(f), subframe=f % 1); dg = bpy.context.evaluated_depsgraph_get(); E = join([ev(names[n], dg) for n in eye]); X = join([ev(names[n], dg) for n in lid + other]); BE, BX = bvh(*E), bvh(*X)
            H = rig[w].matrix_world @ rig[w].pose.bones["head"].matrix; Hi = np.array(H.inverted()); y = (Hi[:3, :3] @ E[0].T + Hi[:3, 3:4])[1]; cam = Matrix(CJ[int(f)]["matrix"]).translation; row = []
            for q, sg in ((y > 0, 1), (y < 0, -1)):
                pts = E[0][q]; n = bad = 0; deep = 0
                for dx, dz in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6), (.5, .5), (-.5, -.5)):
                    d = (H.to_3x3() @ Vector((dx, sg, dz))).normalized()
                    for p in pts[::max(1, len(pts) // 260)]:
                        p = Vector(p); o = p + d * .03; e = BE.ray_cast(o, -d, .06); x = BX.ray_cast(o, -d, .06)
                        if e[0] is None: continue
                        n += 1
                        if x[0] is None or e[3] < x[3] - 1e-5: bad += 1; deep = max(deep, 1000 * ((x[3] if x[0] else e[3]) - e[3]))
                row += [round(100 * bad / max(n, 1), 1), round(deep, 2)]
            R[w]["%s %g" % (kind, f)] = row
        r = [np.ptp(ev(names[n], dg)[0][:1], 0) for n in eye[:1]]
        for n in eye + lid + [k for k in names if "ring" in k]:
            c = ev(names[n], dg)[0]; c = (Hi[:3, :3] @ c.T + Hi[:3, 3:4]).T; c = c[c[:, 1] > 0]; R[w]["size " + n] = [round(1000 * float(v), 2) for v in np.ptp(c, 0)]
    json.dump(R, open(O + tag + "_blink.json", "w")); print("C2 blink ok")
if mode == "skin":
    f0, f1, st = [int(v) for v in a[2:5]]; D = {}
    for f in range(f0, f1 + 1, st):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for w in "AB":
            if w == "B" and f < 557: continue
            for n, o in kids[w].items():
                c, t = ev(o, dg); D["V|%s|%s|%d" % (w, n, f)] = c; D["F|%s|%s" % (w, n)] = t
            D["H|%s|%d" % (w, f)] = np.array(rig[w].matrix_world @ rig[w].pose.bones["head"].matrix, np.float32)
    np.savez(O + tag + "_skin_%d.npz" % f0, **D); print("C2 skin", f0, len(D))
