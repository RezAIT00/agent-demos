"""no render: every light's energy, colour, place and linking at given frames, to compare two masters. args: out.json frames"""
import bpy, sys, json
a = sys.argv[sys.argv.index("--") + 1:]; s = bpy.context.scene; R = {}
for f in [int(x) for x in a[1].split(",")]:
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
    for o in s.objects:
        if o.type != "LIGHT" or o.hide_render: continue
        e = o.evaluated_get(dg); d = e.data; ll = o.light_linking.receiver_collection
        if abs(d.energy) < 1e-9: continue
        R["%d %s" % (f, o.name)] = [round(d.energy, 6), [round(c, 4) for c in d.color], [round(x, 4) for row in e.matrix_world for x in row], ll.name if ll else None]
json.dump(R, open(a[0], "w")); print("S5D", len(R))
