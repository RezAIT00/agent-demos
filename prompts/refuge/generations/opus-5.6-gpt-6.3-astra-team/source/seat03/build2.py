"""SEAT 03 integrator for seat 9's second look: bird2.blend + nest + tuft + the locked animation -> seat03/out/birds2.blend (collection BIRDS)
blender -b --factory-startup -noaudio --python seat03/build2.py -- [bird=path] [out=path]
Wing floors, foot heights and the nest trim come from locked.json (measured on the first bird), so every pose and the nest are the same as in birds.blend.
Writes nothing else: not birds.blend, not curves.json.   'lock' measures locked.json from the first bird."""
import sys, os, time, math
sys.dont_write_bytecode = True
sys.path.insert(0, r"{{FOLDER}}/common"); sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy, refuge_common as rc
from mathutils import Vector, Matrix
import animate_birds as ab
HERE = rc.ROOT + "/seat03"; S9 = rc.ROOT + "/seat09/out/"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
opt = dict(a.split("=", 1) for a in args if "=" in a); LOCK = HERE + "/tests/b2/locked.json"; lock = "lock" in args
import json
LK = {} if lock else json.load(open(LOCK))


def pick(*names):
    for n in names:
        if os.path.exists(S9 + n): return S9 + n


def load(blend, names):
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        have = [n for n in names if n in src.collections]; dst.collections = have
    print("LOAD", os.path.basename(blend), have)
    return {c.name.split(".")[0]: c for c in dst.collections if c}


def clear_eyes():
    """feathers next to the eye do not fluff, so the ruffle never covers it. Works on the freshly loaded meshes only."""
    import numpy as np
    for w in "AB":
        ir = bpy.data.objects.get("BIRD_%s_iris" % w)
        if not ir: continue
        v = np.array([x.co[:] for x in ir.data.vertices]); eyes = [v[v[:, 1] > 0].mean(0), v[v[:, 1] < 0].mean(0)]
        for n in ("contours", "body", "fuzz"):
            o = bpy.data.objects.get("BIRD_%s_%s" % (w, n)); sk = o.data.shape_keys if o else None
            if not sk or "Fluff" not in sk.key_blocks: continue
            m = len(o.data.vertices); b = np.empty(3 * m, np.float32); sk.key_blocks[0].data.foreach_get("co", b); b = b.reshape(-1, 3); k = np.empty(3 * m, np.float32); sk.key_blocks["Fluff"].data.foreach_get("co", k); k = k.reshape(-1, 3)
            d = np.min([np.linalg.norm(b - e, axis=1) for e in eyes], axis=0); u = np.clip((d - .0055) / .0075, 0, 1); u = u * u * (3 - 2 * u)
            sk.key_blocks["Fluff"].data.foreach_set("co", (b + (k - b) * u[:, None]).astype(np.float32).ravel())


def trim_nest(B, limit=598000):
    """keeps the file under 600k triangles: removes nest twigs that no film camera can see, only as many as needed"""
    import json, bmesh, numpy as np
    from mathutils.bvhtree import BVHTree
    over = rc.tris(B) - limit if lock else LK["over"]
    if over <= 0: return
    o = bpy.data.objects["NEST"]; me = o.data; n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co); M = np.array(o.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    ed = np.empty(2 * len(me.edges), np.int32); me.edges.foreach_get("vertices", ed); ed = ed.reshape(-1, 2); lab = np.arange(n)
    while True:
        old = lab.copy(); np.minimum.at(lab, ed[:, 0], old[ed[:, 1]]); np.minimum.at(lab, ed[:, 1], old[ed[:, 0]]); lab = lab[lab]
        if (lab == old).all(): break
    T = BVHTree.FromPolygons(co.tolist(), [tuple(p.vertices) for p in me.polygons]); CJ = {k["f"]: k for k in json.load(open(rc.ROOT + "/seat01/out/camera.json"))["frames"]}
    cams = [Vector((CJ[f]["matrix"][0][3], CJ[f]["matrix"][1][3], CJ[f]["matrix"][2][3])) for f in (340, 380, 430, 470, 486, 505, 530, 556, 580, 610, 640, 670, 700, 720) if f in CJ]
    tri = {}
    for p in me.polygons: tri[lab[p.vertices[0]]] = tri.get(lab[p.vertices[0]], 0) + len(p.vertices) - 2
    order = np.argsort(lab, kind="stable"); cut = np.flatnonzero(np.diff(lab[order])) + 1; hidden = []
    for isl in np.split(order, cut):
        seen = False
        for i in isl[::max(1, len(isl) // 24)]:
            v = Vector(co[i])
            for c in cams:
                d = (c - v).normalized()
                if T.ray_cast(v + d * .0012, d, 3.0)[0] is None: seen = True; break
            if seen: break
        if not seen: hidden.append((tri[lab[isl[0]]], isl))
    hidden.sort(key=lambda h: -h[0]); kill = []; gone = 0
    for t, isl in hidden:
        if gone >= over: break
        kill += isl.tolist(); gone += t
    def shape():
        bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); q = np.empty(3 * len(m.vertices), np.float32); m.vertices.foreach_get("co", q); e.to_mesh_clear(); return q.reshape(-1, 3)
    before = shape(); keep = np.ones(n, bool); keep[kill] = False; new = np.cumsum(keep) - 1; full = me.copy()
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context="VERTS"); bm.to_mesh(me); bm.free()
    at = me.attributes.get("loom_index")                              # x = number of the twig's root vertex, used by the weave nodes: renumber
    if at:
        q = np.empty(3 * len(me.vertices), np.float32); at.data.foreach_get("vector", q); q = q.reshape(-1, 3); r = q[:, 0].round().astype(int); assert keep[r].all(); q[:, 0] = new[r]; at.data.foreach_set("vector", q.ravel())
    me.update(); after = shape(); ok = len(before) == n and len(after) == keep.sum() and float(np.abs(before[keep] - after).max()) < 1e-5
    if not ok: o.data = full
    print("TRIM over by", over, "| twigs", len(cut) + 1, "never seen", len(hidden), "with", sum(h[0] for h in hidden), "tris | removed", gone if ok else "NOTHING, the rest moved: full nest kept")


def main():
    t0 = time.time()
    s = rc.reset("REFUGE birds"); B = rc.collection("BIRDS")
    birds = S9 + "bird.blend" if lock else opt.get("bird", S9 + "bird2.blend"); assert os.path.exists(birds), birds
    got = load(birds, ["BIRD_A", "BIRD_B"])
    nestf = pick("nest.blend")
    if nestf: got.update(load(nestf, ["NEST", "TUFT"]))
    for c in got.values(): B.children.link(c)
    rc.fix_duplicates()
    nc = bpy.data.objects.get("NEST_ctrl")
    if nc is None:
        nc = bpy.data.objects.new("NEST_ctrl", None); B.objects.link(nc); nc.location = rc.NEST_BASE
        rc.drive(nc, "location", "nest_dip", "%.6f-0.012*v" % rc.NEST_BASE.z, 2); nc["rest_loc"] = tuple(rc.NEST_BASE)
    if "rest_loc" not in nc.keys():
        z = {f: 0 for f in (1,)}; s.frame_set(1); bpy.context.view_layer.update(); nc["rest_loc"] = tuple(nc.matrix_world.translation)
        print("NEST_ctrl rest", tuple(nc["rest_loc"]), "children", [c.name for c in nc.children])
    if not bpy.data.objects.get("NEST"):
        import bmesh
        me = bpy.data.meshes.new("S3_nestproxy"); bm = bmesh.new(); n, m = 48, 14
        prof = [(0.0, .620), (.045, .624), (.078, .645), (.095, .675), (.097, .694), (.086, .703), (.075, .697), (.068, .675), (.045, .655), (0.0, .648)]
        rows = [[bm.verts.new((r_ * math.cos(2 * math.pi * i / n), r_ * math.sin(2 * math.pi * i / n), z - 0.0)) for i in range(n)] if r_ > 0 else [bm.verts.new((0, 0, z))] for r_, z in prof]
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                j = (i + 1) % n
                if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
                elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
                else: bm.faces.new((a[i], a[j], b[j], b[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new("NEST", me); B.objects.link(o); me.materials.append(rc.placeholder_material("X_straw", (0.45, 0.34, 0.17)))
        o.parent = nc; o.matrix_parent_inverse = Matrix.Translation(-Vector(nc["rest_loc"]))
        ab.hide_before([o], 289)
    if not bpy.data.objects.get("TUFT"):
        import random
        me = bpy.data.meshes.new("S3_tuftproxy"); v = []; f = []; r_ = random.Random(3)
        for k in range(26):
            a = r_.uniform(0, 6.28); sp = r_.uniform(.2, 1); L = r_.uniform(.012, .026); d = Vector((math.cos(a) * sp, math.sin(a) * sp, -1)).normalized(); q = d.orthogonal().normalized() * .0006; i = len(v)
            v += [Vector((0, 0, .001)) - q, Vector((0, 0, .001)) + q, d * L + q, d * L - q]; f.append((i, i + 1, i + 2, i + 3))
        me.from_pydata(v, [], f); o = bpy.data.objects.new("TUFT", me); B.objects.link(o); me.materials.append(rc.placeholder_material("X_tuft", (0.6, 0.55, 0.35)))
        o.shape_key_add(name="Basis")
    clear_eyes()
    ground = ab.foot_ground(bpy.data.objects["NEST"]) if hasattr(ab, "foot_ground") else None
    t1 = time.time()
    if lock:
        tables = {w: ab.wing_table(bpy.data.objects["BIRD_%s_rig" % w], w) for w in "AB"}
        LK.update(over=rc.tris(B) - 598000, tables={w: [list(q) for q in t] for w, t in tables.items()}); json.dump(LK, open(LOCK, "w")); print("LOCKED", LK); return
    tables = {w: tuple(t) for w, t in LK["tables"].items()}
    res = ab.animate(nest_ctrl=nc, ground=ground, tables=tables, export=False)
    if ground: print("GROUND mm", {k[0] + k[1] + str(int(k[2][2])): round(v * 1000, 1) for k, v in ground.cache.items() if k[2][:2] == (0, 0) and k[2][2] in (0, 5, 7, 24)})
    ab.animate_tuft(res, bpy.data.objects["TUFT"], nc)
    ab.finish(res, nc, B)
    s.frame_set(600); trim_nest(B)
    print("ANIM s", round(time.time() - t1, 1))
    out = opt.get("out", HERE + "/out/birds2.blend"); assert os.path.basename(out) != "birds.blend"
    tmp = os.path.join(os.path.dirname(out), "." + os.path.basename(out).replace(".blend", ".new.blend"))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, check_existing=False); os.replace(tmp, out)
    print("S3 saved", out, "tris", rc.tris(B), "in", round(time.time() - t0, 1), "s")


main()
