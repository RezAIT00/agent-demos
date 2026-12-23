"""no render: lights (energy, colour, place, linking) and every driven value in the world and the S5 node groups. args: out.json frames [ranges a-b allowed]"""
import bpy, sys, json
a = sys.argv[sys.argv.index("--") + 1:]; s = bpy.context.scene; R = {}; F = []
for x in a[1].split(","): F += list(range(int(x.split("-")[0]), int(x.split("-")[1]) + 1)) if "-" in x else [int(x)]
for f in F:
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for o in s.objects:
        if o.type != "LIGHT" or o.hide_render: continue
        e = o.evaluated_get(dg); d = e.data; ll = o.light_linking.receiver_collection
        if abs(d.energy) > 1e-9: R["%d %s" % (f, o.name)] = [round(d.energy, 6), [round(c, 5) for c in d.color], [round(x, 4) for row in e.matrix_world for x in row], ll.name if ll else None]
    trees = [("world", s.world.evaluated_get(dg).node_tree)] + [(g.name, g.evaluated_get(dg)) for g in bpy.data.node_groups if g.name.startswith("S5_")]
    for nm, t in trees:
        vals = {}
        for n in t.nodes:
            if n.type == "VALUE": vals.setdefault(n.label or "value", []).append(round(n.outputs[0].default_value, 6))
        for k, v in vals.items(): R["%d node %s %s" % (f, nm, k)] = sorted(v)
json.dump(R, open(a[0], "w")); print("S5D", len(F), "frames", len(R), "values")
