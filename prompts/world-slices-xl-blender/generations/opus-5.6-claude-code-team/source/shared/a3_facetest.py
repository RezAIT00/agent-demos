"""Only the slab of a country with its cut faces and their finds, for quick looks: ws.py cpu -- blender -b --python shared/a3_facetest.py -- br -> countries/br/cache/br_faces.blend (render with shared/a3_multi.py)"""
import sys, os
cc = sys.argv[sys.argv.index("--") + 1]; R_ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); p = os.path.join(R_, "countries", cc, "build.py"); src = open(p, encoding="utf-8").read(); sys.argv.append("fast")
G = {"__file__": p, "__name__": "slab"}; exec(compile(src.split("# ---------------------------------------------------------------- " + ("glacier" if cc == "is" else "sea") + "\n")[0].replace(f"{cc}_wip", f"{cc}_wipf"), p, "exec"), G)
import bpy, a3lib as A
if "cars" not in G:
    veh = A.link_lib("shared/vehicles.blend", ["car_compact", "car_hatch", "car_oldsedan", "car_sedan", "car_van", "car_pickup"]); cars = G["cars"] = bpy.data.collections.new("src_cars"); cars.use_fake_user = True
    for i, (nm, c_) in enumerate(sorted(veh.items())): e = bpy.data.objects.new(f"{cc}_car_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = c_; cars.objects.link(e)
import faces; bad = faces.run(G); os.makedirs(os.path.join(R_, "countries", cc, "cache"), exist_ok=True)
print("tris", sum(len(o.data.loops) - 2 * len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and ("_find_" in o.name or "_pocket_" in o.name)), "objects", len(G["CUT"].objects))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(R_, "countries", cc, "cache", f"{cc}_faces.blend"), relative_remap=True); print("saved")
import json, numpy as np, a3faces as FF
ROWS_ = 140 if cc == "br" else 150; json.dump({k: [q.U[np.argsort(q.U)].tolist(), q.co[np.argsort(q.U), 0, 2].tolist()] for k, q in ((k, FF.Face(cc, k, ROWS_)) for k in ("in", "out", "rim"))}, open(os.path.join(R_, "countries", cc, "cache", cc + "_tops.json"), "w"))
