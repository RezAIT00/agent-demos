"""numbers without rendering: blender -b --factory-startup -noaudio seat03/out/birds.blend --python seat03/check.py -- [f0 f1 step]"""
import sys, json, time
sys.dont_write_bytecode = True
sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, numpy as np, refuge_common as rc
from mathutils import Matrix, Vector
from mathutils.geometry import interpolate_bezier
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--") + 1:]; f0, f1, st = (int(a[0]), int(a[1]), int(a[2])) if a else (489, 720, 3)
t0 = time.time(); s = bpy.context.scene
CJ = {k["f"]: k for k in json.load(open(rc.ROOT + "/seat01/out/camera.json"))["frames"]}
def line(name, pts, r):
    o = rc.tube("chk_" + name, pts, r); bp = o.data.splines[0].bezier_points; bpy.context.view_layer.update(); out = []
    for p, q in zip(bp, bp[1:]): out += interpolate_bezier(p.co, p.handle_right, q.handle_left, q.co, 24)
    out = np.array([v[:] for v in out]); bpy.data.objects.remove(o); return out
H = {"main": (line("m", rc.HOSE_MAIN, .03), rc.HOSE_MAIN_R + .004), "orange": (line("o", rc.HOSE_ORANGE, .01), rc.HOSE_ORANGE_R + .001), "cable": (line("c", rc.CABLE_BLACK, .01), rc.CABLE_BLACK_R + .001)}
rigs = {w: bpy.data.objects["BIRD_%s_rig" % w] for w in "AB"}
every = {w: [o for o in rigs[w].children_recursive if o.type == "MESH"] for w in "AB"}
parts = {w: [o for o in every[w] if not any(k in o.name for k in ("contours", "iris", "cornea", "orbital", "eyelids", "catchlight", "nares"))] for w in "AB"}      # body shell stands for its contour feathers
nest = bpy.data.objects["NEST"]; hits = {}
def ev(o, dg):
    e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co)
    M = np.array(e.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; polys = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return co, polys
def scr(p, f):
    k = CJ[f]; q = Matrix(k["matrix"]).inverted() @ Vector(p); w = k["lens"] / 36.0
    return (0.5 + q.x / -q.z * w, 0.5 + q.y / -q.z * w * 16 / 9) if q.z < 0 else (9, 9)
for f in range(f0, f1 + 1, st):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); B = {}
    for w in "AB":
        if parts[w][0].hide_viewport: continue
        allv = []; allp = []; base = 0
        for o in parts[w]:
            co, po = ev(o, dg)
            for hn, (cl, r) in H.items():
                if any(k in o.name for k in ("legs", "tarsi", "claws")): continue
                sub = co[::max(1, len(co) // 1500)]; d = np.sqrt(((sub[:, None] - cl[None]) ** 2).sum(-1)).min(1); pen = (r - d.min()) * 1000
                if pen > 0: hits.setdefault((w, o.name.split("_")[-1], hn), []).append((f, round(float(pen), 1)))
            if not any(k in o.name for k in ("legs", "toe", "tarsi", "claws")):
                allv.append(co); allp += [tuple(i + base for i in p) for p in po]; base += len(co)
        B[w] = BVHTree.FromPolygons(np.concatenate(allv).tolist(), allp)
    if len(B) == 2:
        n = len(B["A"].overlap(B["B"]));
        if n: hits.setdefault(("A", "B", "overlap"), []).append((f, n))
    if f >= 688:
        lx, ly = scr(rc.AMBER_POS, f); near = {}
        for w in B:
            pts = np.concatenate([ev(o, dg)[0] for o in parts[w]]); q = np.array(Matrix(CJ[f]["matrix"]).inverted()); pc = pts @ q[:3, :3].T + q[:3, 3]; k_ = CJ[f]["lens"] / 36
            u = .5 + pc[:, 0] / -pc[:, 2] * k_; v = .5 + pc[:, 1] / -pc[:, 2] * k_ * 16 / 9; near[w] = round(float(np.sqrt((u - lx) ** 2 + ((v - ly) * 9 / 16) ** 2).min()), 3)
        print("LAMP", f, "screen x%.2f y%.2f" % (lx, ly), "gap to birds (picture widths)", near)
    co, po = ev(nest, dg)
    if len(po) < 400000:
        nb = BVHTree.FromPolygons(co.tolist(), po)
        for w in B:
            n = len(B[w].overlap(nb))
            if n: hits.setdefault((w, "nest", "overlap"), []).append((f, n))
    tail = []
    for w in B:
        p = rigs[w].matrix_world @ rigs[w].pose.bones["body"].head; x, y = scr(p, f)
        if f <= 506 or 555 <= f <= 572: tail.append("%s x%.2f y%.2f" % (w, x, y))
    if tail: print("SCREEN", f, tail)
for k, v in sorted(hits.items()): print("HIT", k, len(v), v[:14])
if f1 == 720:
    ts = []
    for f in range(700, 705):
        t1 = time.time(); s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); n = 0
        for o in every["A"] + every["B"] + [nest, bpy.data.objects["TUFT"]]: n += len(o.evaluated_get(dg).data.vertices)
        ts.append(time.time() - t1)
    print("EVAL s/frame", round(sorted(ts)[2], 3), "verts", n)
print("CHECK s", round(time.time() - t0, 1))
