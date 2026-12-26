import bpy
g = bpy.data.objects["PORTAL_drop_421"].modifiers["birth"].node_group
for n in g.nodes:
    if n.type in ("SWITCH", "SET_POSITION", "GROUP_INPUT", "GROUP_OUTPUT"): print("SW", n.type, getattr(n, "input_type", ""), [(i, s.name, s.type, s.enabled, s.is_linked) for i, s in enumerate(n.inputs)], [(s.name, s.type, s.enabled, s.is_linked) for s in n.outputs])
for l in g.links: print("SW link", l.from_node.type, l.from_socket.name, "->", l.to_node.type, l.to_socket.name, l.is_valid)
