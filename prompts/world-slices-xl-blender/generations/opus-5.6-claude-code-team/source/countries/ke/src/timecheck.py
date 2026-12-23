"""what costs time in every film frame: meshes whose triangle count changes, node trees with Scene Time in MAIN and FAR, meshes made inside nodes.  blender -b x.blend --python timecheck.py -- cc f0,f1,..."""
import bpy, sys, time, re
cc, fs = sys.argv[sys.argv.index("--")+1:][:2]; fs = [int(v) for v in fs.split(",")]; T0 = time.time(); sc = bpy.context.scene
PRIM = ("GeometryNodeMeshIcoSphere", "GeometryNodeMeshUVSphere", "GeometryNodeMeshCylinder", "GeometryNodeMeshCone", "GeometryNodeMeshCube", "GeometryNodeMeshGrid", "GeometryNodeMeshCircle", "GeometryNodeMeshLine")
def scan(t, seen):
    r = set()
    if t is None or t.name in seen: return r
    seen.add(t.name)
    for n in t.nodes:
        if n.bl_idname == "GeometryNodeInputSceneTime": r.add("time")
        if n.bl_idname in PRIM: r.add("prim")
        if n.bl_idname == "GeometryNodeSelfObject": r.add("self")
        if n.bl_idname in ("GeometryNodeDeleteGeometry", "GeometryNodeSeparateGeometry"): r.add("delete")
        if n.bl_idname in ("GeometryNodeCollectionInfo",):
            c = n.inputs["Collection"].default_value
            if c: r.add("src:" + c.name)
        if getattr(n, "node_tree", None): r |= scan(n.node_tree, seen)
    return r
def flags(o):
    r = set()
    for m in o.modifiers:
        if m.type == "NODES": r |= scan(m.node_group, set())
        else: r.add(m.type)
    if o.data is not None and getattr(o.data, "shape_keys", None): r.add("shape keys" + ("*" if o.data.shape_keys.animation_data else ""))
    return r
where = {}
for part in ("MAIN", "FAR", "NEAR", "CUT", "NIGHT"):
    c = bpy.data.collections.get(f"{cc}_{part}") or bpy.data.collections.get(cc if part == "MAIN" else "?")
    if c:
        for o in c.all_objects: where.setdefault(o.name, part)
print("parts", {p: sum(v == p for v in where.values()) for p in set(where.values())}); rows = {}
for n, p in where.items():
    o = bpy.data.objects[n]; f = flags(o)
    if o.instance_type == "COLLECTION" and o.instance_collection:
        for q in o.instance_collection.all_objects:
            g = flags(q); f |= {"in:" + v for v in g if v in ("time", "prim", "self") or v.startswith("shape")}
    f2 = set()
    for v in f:
        if v.startswith("src:"):
            for q in bpy.data.collections[v[4:]].all_objects: f2 |= {"src " + w for w in flags(q) if w in ("time", "prim")}
        else: f2.add(v)
    if f2 & {"time", "prim", "self", "in:time", "in:prim", "in:self", "src time", "src prim", "ARMATURE", "shape keys*"}: rows.setdefault((p, tuple(sorted(f2))), []).append(n)
for (p, f), v in sorted(rows.items()): print("TIME", p, f, len(v), sorted({(lambda q: q + " x%d" % sum(re.sub(r"[_.]?\d+(?=_|$|\.)", "#", w) == q for w in v))(re.sub(r"[_.]?\d+(?=_|$|\.)", "#", w)) for w in v}))
cnt = {}; want = [n for n in where if bpy.data.objects[n].modifiers and bpy.data.objects[n].type in ("MESH", "CURVE")]
for f in fs:
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for n in want:
        o = bpy.data.objects[n].evaluated_get(dg)
        try: me = o.data; k = len(me.polygons) if hasattr(me, "polygons") else -1; l = len(me.loops) if hasattr(me, "loops") else -1; cnt.setdefault(n, []).append((k, l))
        except Exception as e: cnt.setdefault(n, []).append(str(e)[:30])
    if f == fs[0]: big = sorted(((sum(len(p_.vertices) - 2 for p_ in bpy.data.objects[n].evaluated_get(dg).data.polygons), n) for n, q in cnt.items() if isinstance(q[0], tuple) and q[0][0] > 20000 and any("time" in f_ or "self" in f_ for f_ in flags(bpy.data.objects[n]))), reverse=True)[:20]; print("BIG animated meshes (tris)", big)
    ic = {}
    for i in dg.object_instances:
        if i.is_instance and i.parent: ic[i.parent.name] = ic.get(i.parent.name, 0) + 1
    for n in set(ic) & set(where): cnt.setdefault("I " + n, []).append(ic[n])
    print("frame", f, round(time.time()-T0, 1), "s", flush=True)
bad = {n: v for n, v in cnt.items() if len(set(v)) > 1 or len(v) != len(fs)}
print("CHANGING", len(bad)); [print("  ", n, where.get(n.replace("I ", "")), v) for n, v in bad.items()]
