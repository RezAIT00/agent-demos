"""Clearance to MOVING things (trains, boats, people, animals). ws.py cpu -- blender -b countries/jp/jp.blend --python flight/clear_moving.py -- cc=jp flight=.. step=3
Steps through the country's frames and looks at every instance whose bounding sphere comes within 12 m of the camera at that frame."""
import bpy, sys, os, json, math, time, numpy as np
import os as _o, sys as _s; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__))); import memguard; memguard.start()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
from mathutils import Vector; from mathutils.bvhtree import BVHTree
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); ws.low_priority(); t0 = time.time(); cc = a["cc"]; step = int(a.get("step", 3)); LIM = float(a.get("budget", 150))
import fl; FL = fl.load(a.get("flight", "flight/flight.json")); SC = np.array([e["s"] for e in FL]); k = ws.CODES.index(cc); f0, f1 = ws.SEG[cc]; sc = bpy.context.scene; sph = {}; out = []; fs = list(range(f0, f1 + 1, step)); done = 0; seen = 0; names = set()
for f in fs:
    if time.time() - t0 > LIM: break
    e = FL[int(np.abs(SC - f).argmin())]; sc.frame_set(int(e["s"]), subframe=min(.999, e["s"] % 1)); dg = bpy.context.evaluated_depsgraph_get(); p = e.local(cc); best = (99., ""); done += 1
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH" or not len(o.data.vertices) or o.name.startswith("WS_"): continue
        key = o.data.name_full
        if key not in sph: b = np.array([tuple(c) for c in o.bound_box]); sph[key] = (Vector((b.min(0) + b.max(0)) / 2), float(np.linalg.norm(np.ptp(b, 0)) / 2))
        c, r = sph[key]; m = i.matrix_world
        if r > 60 or (m @ c - p).length > r * max(m.to_scale()) + 12: continue   # big static pieces are done by clearance.py
        seen += 1; names.add(o.name); me = o.data; n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", v); M = np.array(m); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; q = np.linalg.norm(v - np.array(p), axis=1); j = float(q.min())
        if n < 5000 and j < 12:
            t = BVHTree.FromPolygons(v.tolist(), [tuple(x.vertices) for x in me.polygons]).find_nearest(p, 12) if len(me.polygons) else (None,)
            if t[0] is not None: j = min(j, t[3])
        if j < best[0]: best = (j, o.name)
    out.append((f, round(best[0], 2), best[1]))
bad = [x for x in out if x[1] < 1.5]
print("MOVING", cc, done, "of", len(fs), "frames,", seen, "instances of", len(names), "objects came within 12 m", "(NOTHING TO CHECK IN THIS FILE, not a pass)" if not seen else "", "| under 1.5 m:", bad, "| closest", sorted(out, key=lambda x: x[1])[:8], round(time.time() - t0, 1), "s")
json.dump(out, open(os.path.join(ROOT, "flight", "work", f"moving_{cc}.json"), "w"))
