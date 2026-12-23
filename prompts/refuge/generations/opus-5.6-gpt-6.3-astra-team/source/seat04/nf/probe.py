import bpy, sys, numpy as np
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/master/master_C2.blend"); s = bpy.context.scene
for o in bpy.data.objects:
    if o.name.startswith(("NEST", "TUFT")) or "nest" in o.name.lower():
        print("P", o.name, o.type, "loc", [round(x, 4) for x in o.location], "sc", tuple(o.scale), "parent", o.parent and o.parent.name, "cols", [c.name for c in o.users_collection], "hide", o.hide_render, "mods", [(m.name, m.type, m.node_group.name if m.type == "NODES" and m.node_group else "") for m in o.modifiers], "sk", bool(getattr(o.data, "shape_keys", None)), "cons", [c.type for c in o.constraints], "keys", [(k, o[k]) for k in o.keys()][:8])
        ad = o.animation_data
        if ad:
            for d in ad.drivers: print("P   driver", d.data_path, d.array_index, d.driver.expression, [(v.targets[0].id and v.targets[0].id.name, v.targets[0].data_path) for v in d.driver.variables])
            if ad.action: print("P   action", ad.action.name)
        if o.type == "MESH":
            me = o.data; print("P   verts", len(me.vertices), "polys", len(me.polygons), "attrs", [(a.name, a.domain, a.data_type) for a in me.attributes], "mats", [m and m.name for m in me.materials])
dg = bpy.context.evaluated_depsgraph_get()
for f in (500, 531, 572, 620, 716):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for n in ("NEST", "NEST_ctrl", "BIRD_A_rig", "BIRD_B_rig"):
        o = bpy.data.objects.get(n)
        if o:
            e = o.evaluated_get(dg); print("P f%d %s" % (f, n), [round(x, 5) for x in e.matrix_world.translation], [round(x, 4) for x in e.matrix_world.to_euler()])
            if o.type == "MESH": v = np.empty(len(e.data.vertices) * 3, np.float32); e.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); print("P    n", len(v), v.min(0).round(4), v.max(0).round(4))
print("P cols", [(c.name, len(c.objects)) for c in bpy.data.collections if "nest" in c.name.lower() or "BIRD" in c.name])
