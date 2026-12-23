"""Convert downloaded glb models: join, decimate, shrink textures to 1K jpg, normalise. ... -- out.blend jobs.json"""
import sys, os, json
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")]
import bpy, numpy as np, wscommon as ws
from mathutils import Matrix, Vector
out, jobs = sys.argv[sys.argv.index("--") + 1:][:2]
jobs = json.load(open(jobs))
ws.fresh()
texdir = os.path.join(ws.ROOT, os.path.dirname(os.path.dirname(out)), "tex")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ws.ROOT, out))
for j in jobs:
    before = set(bpy.data.objects); acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ws.ROOT, j["glb"]))
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == "MESH" and len(o.data.polygons) > 0 and not any(k in o.name for k in j.get("drop", []))]
    print("IN", j["name"], [(o.name, o.type, len(o.data.polygons) if o.type == "MESH" else 0) for o in new][:14], [a.name for a in bpy.data.actions if a not in acts])
    for m in {s.material for o in ms for s in o.material_slots if s.material}:
        for nd in m.node_tree.nodes if m.use_nodes else []:
            if nd.type == "TEX_IMAGE" and nd.image and not nd.image.name.startswith("a3_"):
                im = nd.image; cap = j.get("tex", 1024)
                w, h = im.size
                if w > cap or h > cap: im.scale(max(1, int(w * cap / max(w, h))), max(1, int(h * cap / max(w, h))))
                nm = f"a3_{j['name']}_{len([i for i in bpy.data.images if i.name.startswith('a3_' + j['name'])])}"
                im.name = nm
                p = os.path.join(texdir, nm + ".png")
                im.filepath_raw = p; im.file_format = "PNG"; im.save()
                if im.packed_file: im.unpack(method="REMOVE")
                im.filepath = p; im.source = "FILE"; im.reload()
    c = bpy.data.collections.new(j["name"]); bpy.context.scene.collection.children.link(c); c.use_fake_user = True
    bpy.context.view_layer.update()
    if j.get("rig"):                                       # keep armature and action
        for o in new:
            for q in list(o.users_collection): q.objects.unlink(o)
            c.objects.link(o)
        for a in bpy.data.actions:
            if a not in acts: a.use_fake_user = True; print("ACTION", a.name, a.frame_range[:])
        lo = np.min([[(o.matrix_world @ Vector(b))[k] for k in range(3)] for o in ms for b in o.bound_box], 0); hi = np.max([[(o.matrix_world @ Vector(b))[k] for k in range(3)] for o in ms for b in o.bound_box], 0)
        print("BBOX", j["name"], lo, hi); continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms:
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > j["tris"]:
        d = ob.modifiers.new("d", "DECIMATE"); d.ratio = j["tris"] / n
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); me.transform(ob.matrix_world)
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    if j.get("rot"):
        R = np.array(Matrix.Rotation(np.radians(j["rot"][0]), 3, "X")) ; R = np.array(Matrix.Rotation(np.radians(j["rot"][1]), 3, "Y")) @ R; R = np.array(Matrix.Rotation(np.radians(j["rot"][2]), 3, "Z")) @ R
        v = v @ R.T
    lo, hi = v.min(0), v.max(0)
    s = j["size"] / max(hi - lo)
    v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] if j.get("foot", 1) else (lo[2] + hi[2]) / 2]) * s
    me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); me.update()
    o2 = bpy.data.objects.new(j["name"], me); me.name = j["name"]; c.objects.link(o2)
    print("OUT", j["name"], n, "->", len(me.polygons), "size", (hi - lo) * s, [m.name for m in me.materials])
    for o in [o for o in bpy.data.objects if o not in before and o is not o2]: bpy.data.objects.remove(o)
bpy.data.orphans_purge(do_recursive=True)
ws.save(out)
