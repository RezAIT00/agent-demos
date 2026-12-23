import bpy
for n in ("AMBER_rim", "AMBER_crest", "AMBER_nest", "BURST_fill", "SUN_rim"):
    o = bpy.data.objects[n]; l = o.light_linking
    for w, c in (("recv", l.receiver_collection), ("block", l.blocker_collection)):
        if c: print("N", n, w, c.name, "users", c.users, "nest in it:", [x.name for x in c.objects if "NEST" in x.name.upper()], "states", {x.light_linking.link_state for x in c.collection_objects}, "children", len(c.children))
o = [x for x in bpy.data.collections["NEST"].all_objects]; print("N NEST objects", [(x.name, x.type, x.hide_render, x.parent and x.parent.name, x.instance_type) for x in o][:12], len(o))
s = bpy.context.scene; s.frame_set(720); dg = bpy.context.evaluated_depsgraph_get(); print("N instances nest-like", sum(1 for i in dg.object_instances if "nest" in i.object.name.lower() or "straw" in i.object.name.lower()), sorted({i.object.name for i in dg.object_instances if i.object.name.lower().startswith(("nest", "straw", "twig"))})[:10])
print("N layer", [c.name for c in s.view_layers[0].layer_collection.children])
