"""Do neighbours stay apart while they fold? ws.py cpu -- blender -b <file> --python flight/fold_check.py -- cc=jp|all [flight=..]
Every wedge must stay on its own side of the vertical plane half way to each neighbour (az +-22.5 deg from its centre). Margin = smallest signed distance of any vertex, instances included. Margin > 0 on both sides of a plane means no contact."""
import bpy, sys, os, json, math, time, numpy as np
import os as _o, sys as _s; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__))); import memguard; memguard.start()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); ws.low_priority(); t0 = time.time(); FL = json.load(open(os.path.join(ROOT, a.get("flight", "flight/flight.json")))); al = a.get("cc", "all") == "all"
fs = [f for f in range(1376, 1800, 4)]; bpy.context.scene.frame_set(1500)
for cc in (ws.CODES if al else [a["cc"]]):
    if al: src = [(o.name, o.data, np.array(o.matrix_world)) for o in bpy.data.collections["W_" + cc].objects if o.type == "MESH"]
    else: dg = bpy.context.evaluated_depsgraph_get(); src = [(i.object.name, i.object.data, np.array(i.matrix_world)) for i in dg.object_instances if i.object.type == "MESH" and not i.object.name.startswith("WS_")]
    cache, V, N, names = {}, [], [], []
    for n, me, M in src:
        k = me.name_full
        if k not in cache:
            v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
            if len(v) > 400 and len(src) > 500: v = np.concatenate([v[np.argsort(v @ d)[-3:]] for d in np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z], np.float32)])      # hull points are enough for scattered things
            cache[k] = v
        w = cache[k] @ M[:3, :3].T + M[:3, 3]; V.append(w); N.append(np.full(len(w), len(names))); names.append(n)
    if not V: print("FOLD", cc, "EMPTY"); continue
    V = np.concatenate(V); N = np.concatenate(N); k = ws.CODES.index(cc)
    # points that can matter: anything near the side planes at rest, or high
    out = []
    for f in fs:
        d = FL[f - 1]; M = np.array(ws.wedge_matrix(cc, d["gap"], math.radians(d["folds"][k]), d["lift"])); W = V @ M[:3, :3].T + M[:3, 3]; best = (1e9, "")
        for s in (-1, 1):
            A = math.radians(45 * k + s * 22.5); n = -s * np.array([math.cos(A), -math.sin(A), 0.]); m = W @ n; j = m.argmin()      # n points into the wedge's own sector
            if m[j] < best[0]: best = (float(m[j]), names[N[j]])
        out.append((round(best[0], 2), f, best[1]))
    rest = float(min((V @ (-s * np.array([math.cos(math.radians(s * 22.5)), -math.sin(math.radians(s * 22.5)), 0.]))).min() for s in (-1, 1)))
    R_ = np.minimum(*[V @ (-s * np.array([math.cos(math.radians(s * 22.5)), -math.sin(math.radians(s * 22.5)), 0.])) for s in (-1, 1)]); off = {}
    for j in np.nonzero(R_ < -.5)[0]:
        q = off.setdefault(names[N[j]], [0, 0., None, set()]); q[0] += 1; q[3].add(int(N[j]))
        if R_[j] < q[1]: q[1] = float(R_[j]); q[2] = V[j].round(0).tolist()
    print("OUTSIDE", cc, "objects past their own cut face by more than 0.5 m:", sorted([(round(q[1], 1), n, f"{len(q[3])} pieces", "worst point", q[2]) for n, q in off.items()])[:12])
    mid = [x for x in out if x[1] < 1744]; print("FOLD", cc, len(src), "pieces", len(V), "points | at rest", round(rest, 2), "m | fold and unfold f1376-1743: min margin", min(mid), "| under 0:", [(x[1], x[0], x[2]) for x in mid if x[0] < 0][:6], "| slam f1744-1799 min", min(x for x in out if x[1] >= 1744), round(time.time() - t0, 1), "s")
