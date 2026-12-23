"""which materials of an open blend still read world space? blender -b X.blend --python shared/gen/worldspace.py
Lists links from Geometry > Position / Normal / True Normal that do not go straight into a World > Object transform, and Object Info > Location."""
import bpy
hits = {}
def walk(t, nm, seen):
    if t in seen: return
    seen.add(t)
    for l in t.links:
        f, k = l.from_node, l.from_socket.name
        if f.type == "GROUP" and f.node_tree: walk(f.node_tree, nm, seen)
        bad = (f.type == "NEW_GEOMETRY" and k in ("Position", "Normal", "True Normal")) or (f.type == "OBJECT_INFO" and k == "Location")
        if not bad: continue
        q = l.to_node
        if q.type == "VECT_TRANSFORM" and q.convert_to == "OBJECT": continue
        if q.type == "VECT_MATH" and any(i.is_linked and i.links[0].from_socket.name == "Incoming" for i in q.inputs): continue
        if q.type in ("BUMP", "NORMAL_MAP", "BSDF_PRINCIPLED", "FRESNEL", "LAYER_WEIGHT", "BSDF_TRANSLUCENT", "BSDF_DIFFUSE"): continue
        hits.setdefault(nm, set()).add(f"{f.type}.{k} -> {q.type}")
used = {}
for o in bpy.data.objects:
    for s in o.material_slots:
        if s.material: used[s.material] = used.get(s.material, 0) + 1
for m in used:
    if m.use_nodes: walk(m.node_tree, (m.library.filepath if m.library else "own") + " | " + m.name, set())
for g in bpy.data.node_groups:
    if g.type == "GEOMETRY":
        for x in g.nodes:
            if x.type in ("OBJECT_INFO", "COLLECTION_INFO") and getattr(x, "transform_space", "") == "RELATIVE": hits.setdefault("GN " + g.name, set()).add(x.type + " relative")
print("WORLDSPACE", len(hits), "of", len(used), "materials")
for k, v in sorted(hits.items()): print("WORLDSPACE ", k, sorted(v))
