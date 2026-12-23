"""What does Cycles have to read again in every frame? Lists what Blender reports as changed between two frames in MAIN + FAR (NEAR and CUT off), with the number of instances behind it, node trees with Scene Time or with meshes made in nodes, and meshes whose triangle count changes.
python tools/ws.py cpu -- blender -b countries/is/is.blend --python shared/a3_moving.py -- [frame, default 1300]"""
import bpy, sys, os, collections, time
a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; f = int(a[0]) if a else 1300; cc = os.path.basename(bpy.data.filepath)[:2]; sc = bpy.context.scene; vl = bpy.context.view_layer
def lay(l):
    yield l
    for c in l.children: yield from lay(c)
for l in lay(vl.layer_collection):
    if l.name in (cc + "_NEAR", cc + "_CUT"): l.exclude = True
sc.frame_set(f); vl.update(); dg = bpy.context.evaluated_depsgraph_get()
def trees(t, seen):
    if t is None or t.name_full in seen: return
    seen[t.name_full] = t
    for n in t.nodes:
        if n.type == "GROUP": trees(n.node_tree, seen)
tri, inst, par = {}, collections.Counter(), collections.Counter()
def count():
    r = {}
    for o in vl.objects:
        if o.type == "MESH" and any(m.type == "NODES" for m in o.modifiers):
            try: r[o.name] = len(o.evaluated_get(dg).data.polygons)
            except Exception: pass
    return r
t0 = count()
for i in dg.object_instances:
    inst[i.object.original.name] += 1
    if i.is_instance and i.parent: par[i.parent.original.name] += 1
# frame change: collect the updates
U = []
def grab(scene, d): U[:] = [(u.id.original.name, type(u.id).__name__, u.is_updated_geometry, u.is_updated_transform, u.is_updated_shading) for u in d.updates]          # the list only exists inside the handler
bpy.app.handlers.frame_change_post.append(grab); sc.frame_set(f + 1); bpy.app.handlers.frame_change_post.remove(grab); dg = bpy.context.evaluated_depsgraph_get(); t1 = count(); s = time.time(); sc.frame_set(f + 2); print("MOV", cc, "scene update", round(time.time() - s, 2), "s,", len(vl.objects), "objects,", sum(inst.values()), "instances")
O = {o.name: o for o in bpy.data.objects}; geo = [u for u in U if u[1] == "Object" and u[2]]; trf = [u for u in U if u[1] == "Object" and u[3] and not u[2]]
print("MOV geometry read again:", len(geo), "objects; moved only:", len(trf), "objects"); rows = []
for nm, *_ in geo:
    o = O.get(nm); g = {}
    if o:
        for m in o.modifiers:
            if m.type == "NODES": trees(m.node_group, g)
    st = [k for k, t in g.items() if any(n.bl_idname == "GeometryNodeInputSceneTime" for n in t.nodes)]; pr = [k for k, t in g.items() if any(n.bl_idname.startswith("GeometryNodeMesh") and n.bl_idname[16:] in ("Cube", "Cylinder", "Cone", "IcoSphere", "UVSphere", "Grid", "Circle", "Line") for n in t.nodes)]
    try: np_ = len(o.evaluated_get(dg).data.polygons)
    except Exception: np_ = 0
    rows.append((par[nm] + inst[nm] * max(np_, 1) / 1e4, nm, par[nm], inst[nm], np_, "LIB" if o and o.library else "", "scene time" if st else "", "mesh in nodes" if pr else "", "keyed" if o and o.animation_data and (o.animation_data.action or o.animation_data.drivers) else "", [m.type for m in o.modifiers][:3] if o else ""))
for r in sorted(rows, reverse=True)[:90]: print("MOV  %-34s scatters %6d  instances %6d  faces %8d " % r[1:5], *[x for x in r[5:] if x])
print("MOV moved only:", sorted(((inst[u[0]] + par[u[0]], u[0]) for u in trf), reverse=True)[:40])
print("MOV triangle count changes:", {k: (v, t1.get(k)) for k, v in t0.items() if t1.get(k) != v}); T = collections.Counter(t for *_, t, _, _, _ in [(u[1], u[0], 0, 0) for u in U]); print("MOV updated ids:", T)
allg = [(o.name, k) for o in vl.objects for m in o.modifiers if m.type == "NODES" for k in (lambda g: (trees(m.node_group, g), [q for q, t in g.items() if any(n.bl_idname in ("GeometryNodeMeshIcoSphere", "GeometryNodeMeshUVSphere", "GeometryNodeMeshCylinder", "GeometryNodeMeshCube", "GeometryNodeMeshCone", "GeometryNodeMeshCircle") for n in t.nodes)])[1])({})]; print("MOV meshes made in nodes:", len(allg), allg[:30])
