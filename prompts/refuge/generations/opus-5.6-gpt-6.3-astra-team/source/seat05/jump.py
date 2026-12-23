import bpy, json
s = bpy.context.scene
for f in (698, 700, 701, 702, 703, 705, 720):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    L = {o.name: round(o.evaluated_get(dg).data.energy, 3) for o in s.objects if o.type == "LIGHT" and not o.evaluated_get(dg).hide_render and abs(o.evaluated_get(dg).data.energy) > 1e-6}
    print("J", f, L)
    for n in ("BIRD_B_body", "BIRD_A_body"):
        e = bpy.data.objects[n].evaluated_get(dg); me = e.to_mesh(); v = [e.matrix_world @ x.co for x in me.vertices]; print("J   ", n, [round(min(p[k] for p in v), 3) for k in range(3)], [round(max(p[k] for p in v), 3) for k in range(3)]); e.to_mesh_clear()
for n in ("BURST_fill", "BURST_key", "AMBER_rim", "AMBER_nest", "AMBER_light", "KEY_chest"):
    o = bpy.data.objects[n]; l = o.light_linking; print("J link", n, l.receiver_collection and (l.receiver_collection.name, len(l.receiver_collection.objects)), l.blocker_collection and l.blocker_collection.name)
for o in bpy.data.objects:
    if o.name.startswith("MIST_") and o.animation_data: print("J mist", o.name, [(d.data_path, d.driver.expression, d.driver.is_valid, [(v.name, v.targets[0].id and v.targets[0].id.name, v.targets[0].data_path) for v in d.driver.variables]) for d in o.animation_data.drivers])
