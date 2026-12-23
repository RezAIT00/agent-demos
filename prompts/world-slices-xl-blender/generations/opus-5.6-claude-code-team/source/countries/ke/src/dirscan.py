"""lists every material that uses a direction or a coordinate in world or camera space that tools/spacecheck.py doesn't look at"""
import bpy
out = {}
def walk(t, m, seen):
    for n in t.nodes:
        if n.type == "GROUP" and n.node_tree and n.node_tree.name not in seen: seen.add(n.node_tree.name); walk(n.node_tree, m, seen)
        S = {"NEW_GEOMETRY": ("Incoming",), "TEX_COORD": ("Reflection", "Window", "Camera")}.get(n.type, ())
        for s in S:
            for l in n.outputs[s].links:
                if l.to_node.type != "VECT_TRANSFORM": out.setdefault(m, []).append(f"{s}>{l.to_node.type}")
        if n.type == "OBJECT_INFO" and n.outputs["Location"].is_linked: out.setdefault(m, []).append("ObjectLocation")
for m in bpy.data.materials:
    if m.node_tree: walk(m.node_tree, m.name, set())
print("DIRSCAN", bpy.path.basename(bpy.data.filepath), len(bpy.data.materials), "materials,", len(out), "found:", out)
