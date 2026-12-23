"""Read only: nodes and links of materials, visibility and bounds of objects in one country's file.
blender -b countries/au/au.blend --python flight/mat_read.py -- mat=au_sea_cut ob=au_cut_in,au_cut_in_cover,au_aq_in_body"""
import bpy, sys
from mathutils import Vector
A = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:])
for n in A.get("ob", "").split(","):
    o = bpy.data.objects.get(n)
    if not o: print("OB", n, "none"); continue
    b = [o.matrix_world @ Vector(c) for c in o.bound_box]; print("OB", n, "render off" if o.hide_render else "render on", "camera", o.visible_camera, "shadow", o.visible_shadow, "in", [c.name for c in o.users_collection], "min", [round(min(v[i] for v in b), 1) for i in range(3)], "max", [round(max(v[i] for v in b), 1) for i in range(3)], "mats", [m.name if m else None for m in o.data.materials][:8], "anim", bool(o.animation_data))
for n in A.get("mat", "").split(","):
    m = bpy.data.materials.get(n); print("MAT", n, m and m.surface_render_method)
    if not m: continue
    for d in m.node_tree.nodes:
        v = [f"{s.name}={tuple(round(x, 3) for x in s.default_value) if hasattr(s.default_value, '__len__') and not isinstance(s.default_value, str) else (round(s.default_value, 3) if isinstance(s.default_value, float) else s.default_value)}" for s in d.inputs if not s.is_linked and hasattr(s, "default_value")]
        print("  ", d.name, "|", "; ".join(v)[:420])
    for l in m.node_tree.links: print("   ->", l.from_node.name, l.from_socket.name, "=>", l.to_node.name, l.to_socket.name)
