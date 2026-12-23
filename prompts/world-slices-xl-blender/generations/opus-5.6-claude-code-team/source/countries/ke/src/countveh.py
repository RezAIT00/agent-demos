"""how many vehicles and boats a country really holds: points of the traffic and parking scatters plus single ones"""
import bpy, sys, re
cc = sys.argv[-1]; tot = {}; rx = re.compile(r"traffic|cars\d|_cars|parked|berth|boat|ferry|train|truck|matatu|bus|lorr|plane|canoe|tug|container|cruise|yacht|LITE_|vehicle", re.I); no = re.compile(r"wake|lights|_still|table|shadow|deep|house", re.I)
for part in ("MAIN", "NEAR"):
    for o in bpy.data.collections[f"{cc}_{part}"].all_objects:
        src = " ".join(n.inputs["Collection"].default_value.name for m in o.modifiers if m.type == "NODES" and m.node_group for n in m.node_group.nodes if n.bl_idname == "GeometryNodeCollectionInfo" and n.inputs["Collection"].default_value) if o.type == "MESH" else (o.instance_collection.name if o.instance_collection else "")
        for m in o.modifiers:
            if m.type == "NODES" and m.node_group and "FLOW" in m.node_group.name:
                for it in m.node_group.interface.items_tree:
                    if it.name == "Source": src += " " + getattr(m.properties.inputs, it.identifier).value.name
        if (rx.search(o.name) or rx.search(src)) and not no.search(o.name): n = len(o.data.vertices) if o.type == "MESH" and o.modifiers and not len(o.data.polygons) else 1; k = re.sub(r"\d+", "#", o.name); tot[k] = tot.get(k, 0) + n
print("VEHICLES", cc, sum(tot.values()), tot)
