"""keyframes in a built door file against core/door.json, and what differs from another build.  -- a.blend b.blend"""
import bpy, sys, os, json, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = np.array(json.load(open(ROOT + "/core/door.json"))["data"]); R = {}
for p in sys.argv[sys.argv.index("--") + 1:]:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, p)); sc = bpy.context.scene; a = {}
    for f in list(range(300, 420)) + [1, 860, 1290, 1520, 1800]:
        sc.frame_set(f); a[f] = [np.degrees(bpy.data.objects["DOOR_PIVOT_leaf"].rotation_euler.z), np.degrees(bpy.data.objects["DOOR_PIVOT_lever_in"].rotation_euler.y)]
    e = max(np.abs(np.array(v) - D[f - 1, :2]).max() for f, v in a.items()); print("VERIFY", p, "worst keyframe error vs door.json %.5f deg over %d frames" % (e, len(a)))
    R[p] = {o.name: (len(o.data.vertices), tuple(round(x, 5) for x in o.dimensions)) for o in bpy.data.objects if o.type == "MESH"}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.uv_layers:
            u = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers[0].data.foreach_get("uv", u); u = u.reshape(-1, 2)
            if u.min() < -.05 or u.max() > 1.05: print("  uv out of 0..1:", o.name, u.min(0).round(3), u.max(0).round(3))
    g = [m.name for m in bpy.data.materials if "glass" in m.name]; print("  glass materials", g, "images", sorted(i.name + ":" + str(os.path.isfile(bpy.path.abspath(i.filepath))) for i in bpy.data.images))
a, b = list(R.values()); print("  geometry that differs:", [k for k in set(a) | set(b) if a.get(k) != b.get(k)])
