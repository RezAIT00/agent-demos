"""Distance from the camera to the nearest surface, every frame. ws.py cpu -- blender -b <file> --python flight/clearance.py -- [flight=..] [cc=jp]
Without cc: stand-in world (flight/work/blockout.blend). With cc: that country's own blend, frames of its segment (plus extra=a-b), instances included."""
import bpy, sys, os, json, math, numpy as np, time
import os as _o, sys as _s; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__))); import memguard; memguard.start()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
from mathutils import Vector; from mathutils.bvhtree import BVHTree
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else {}; ws.low_priority(); t0 = time.time()
import fl; FL = fl.load(a.get("flight", "flight/flight.json")); NF = len(FL); SC = np.array([e["s"] for e in FL]); ccs = [a["cc"]] if "cc" in a else ws.CODES; NEAR = float(a.get("near", 12))
best = np.full(NF, 999.); who = [""] * NF; through = []; soft = set(); broken = set(); sc = bpy.context.scene
for cc in ccs:
    L = {e["i"]: e for e in FL if not 1616 <= e["s"] <= 1640}
    if a.get("cc"): f0, f1 = ws.SEG[cc]; ex = [int(v) for v in a["extra"].split("-")] if "extra" in a else (1, 0); L = {f: e for f, e in L.items() if f0 <= e["s"] <= f1 + 1 or ex[0] <= e["s"] <= ex[1]}; sc.frame_set((f0 + f1) // 2)
    L = {f: e.local(cc) for f, e in L.items()}
    P = np.array([tuple(p) for p in L.values()]); V, T, names, n = [], [], [], 0
    if a.get("cc"): dg = bpy.context.evaluated_depsgraph_get(); src = ((i.object, i.matrix_world.copy()) for i in dg.object_instances if i.object.type == "MESH")
    else: src = ((o, o.matrix_world.copy()) for o in bpy.data.collections["W_" + cc].objects)
    # small cells that lie within NEAR of the path: only triangles there are kept, so memory stays small however big the country is
    C8 = max(2., NEAR / 3); lo, hi = P.min(0) - NEAR - C8, P.max(0) + NEAR + C8; dim = np.ceil((hi - lo) / C8).astype(int) + 1; grid = np.zeros(dim, bool); r = int(np.ceil(NEAR / C8)) + 1
    for q in np.unique(((P - lo) / C8).astype(int), axis=0): u, v = np.maximum(q - r, 0), q + r + 1; grid[u[0]:v[0], u[1]:v[1], u[2]:v[2]] = True
    # instances first as plain data (evaluated meshes may be freed while the iterator runs on), geometry read once per mesh
    cache = {}; tris = 0; near = {}; single = []; FR = list(L)
    for o, mw in src:
        me = o.data; nv = len(me.vertices)
        if not nv or o.name.startswith("WS_"): continue
        if any(w in o.name.lower() for w in ("petal", "mist", "spray", "dust", "bubble", "snowflake", "insect")): soft.add(o.name); continue      # small drifting things may touch the lens
        key = (o.name, me.name_full, nv); mw = np.array(mw)
        if key not in cache: b = np.array([tuple(x) for x in o.bound_box]); cache[key] = [(b.min(0) + b.max(0)) / 2, np.linalg.norm(np.ptp(b, 0)) / 2, None, None]
        e = cache[key]; ctr = mw[:3, :3] @ e[0] + mw[:3, 3]; rr = e[1] * np.linalg.norm(mw[:3, :3], axis=0).max()
        if np.isfinite(rr) and np.linalg.norm(P - ctr, axis=1).min() > rr + NEAR: continue
        if e[2] is None: me.calc_loop_triangles(); c = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", c); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); e[2], e[3] = c.reshape(-1, 3), t.reshape(-1, 3)
        near.setdefault(key, []).append((mw, ctr, rr))
    # a mesh used many times is searched in its own space (one tree, the camera is moved into it), the rest is expanded into one tree
    SHARE = float(a.get("share", 1e5)); shared = 0
    for key, I in near.items():
        e = cache[key]
        if len(I) * len(e[3]) <= SHARE: single += [(key, mw) for mw, _, _ in I]; continue
        ok = np.isfinite(e[2]).all(1); t = e[3]
        if not ok.all(): broken.add(key[0]); t = t[ok[t].all(1)]; e[2][~ok] = 0
        if not len(t): continue
        assert len(t) < 6e6, f"NOT A PASS: {key[0]} alone has {len(t)} triangles"
        b1 = BVHTree.FromPolygons(e[2].tolist(), t.tolist()); e[2] = e[3] = None; shared += len(I)
        for mw, ctr, rr in I:
            sv = np.linalg.svd(mw[:3, :3], compute_uv=False); mi = np.linalg.inv(mw); lp = P @ mi[:3, :3].T + mi[:3, 3]; dc = np.linalg.norm(P - ctr, axis=1)
            for i in np.where(dc < rr + NEAR)[0]:
                f = FR[i]; q = Vector(lp[i])
                if f + 1 in L and dc[i] < rr + np.linalg.norm(P[i + 1] - P[i]) + .1:
                    v = Vector(lp[i + 1]) - q; r = b1.ray_cast(q, v.normalized(), v.length)
                    if r[0] is not None: through.append((f, key[0]))
                lim = min(best[f - 1], NEAR)
                if dc[i] - rr > lim: continue
                h = b1.find_nearest(q, lim / sv[-1] * 1.001)
                if h[0] is not None and h[3] * sv[-1] < best[f - 1]: best[f - 1] = h[3] * sv[-1]; who[f - 1] = key[0]      # exact for even scaling, a little too strict otherwise
    print("searched in place:", shared, "instances, expanded:", len(single), round(time.time() - t0, 1), "s", flush=True)
    for key, mw in single:
        e = cache[key]; o_name = key[0]
        c = e[2] @ mw[:3, :3].T.astype(np.float32) + mw[:3, 3].astype(np.float32); t = e[3]; good = np.isfinite(c).all(1) & (np.abs(c) < 1e5).all(1)
        if not good.all(): broken.add(o_name); t = t[good[t].all(1)]; c = np.where(good[:, None], c, 0)      # one bad vertex makes the whole search tree find nothing
        keep = np.zeros(len(t), bool)
        for i0 in range(0, len(t), 400000):
            x = c[t[i0:i0 + 400000]]; a0, a1 = x.min(1), x.max(1); m_ = ((a1 > lo) & (a0 < hi)).all(1); big = (a1 - a0).max(1) > C8; g_ = ((x.mean(1) - lo) / C8).astype(int); g_ = np.clip(g_, 0, dim - 1); keep[i0:i0 + 400000] = m_ & (big | grid[g_[:, 0], g_[:, 1], g_[:, 2]])
        t = t[keep]
        if len(t): u, t = np.unique(t, return_inverse=True); V.append(c[u]); T.append(t.reshape(-1, 3).astype(np.int32) + n); names.append((n, o_name)); n += len(u); tris += len(t); assert tris < 12e6, 'NOT A PASS: over 12M triangles near the path, run with a smaller near='
    if not V: print("no single surface near the path of", cc); continue
    V, T, fi = np.concatenate(V), np.concatenate(T), np.concatenate([np.full(len(t), i, np.int32) for i, t in enumerate(T)]); print("triangles kept near the path", len(T), "from", len(names), "pieces", round(time.time() - t0, 1), "s", flush=True)
    assert len(T) < 12e6, "too many triangles near the path, run with a smaller near="
    bv = BVHTree.FromPolygons(V.tolist(), T.tolist()); del V, T, cache
    for f, p in L.items():                          # a fast camera can pass through a thin edge between two frames: test the segment too
        if f + 1 in L:
            v = L[f + 1] - p; r = bv.ray_cast(p, v.normalized(), v.length)
            if r[0] is not None: through.append((f, names[fi[r[2]]][1]))
    for f, p in L.items():
        h = bv.find_nearest(p, NEAR)
        if h[0] is not None and h[3] < best[f - 1]: best[f - 1] = h[3]; who[f - 1] = names[fi[h[2]]][1]
bad = [(round(float(SC[f]), 1), round(float(best[f]), 2), who[f]) for f in range(NF) if best[f] < 1.5]; low = [(round(float(SC[f])), round(float(best[f]), 1), who[f]) for f in np.argsort(best)[:8]]; through = sorted({(round(float(SC[f - 1])), n) for f, n in through})
json.dump([[round(float(q), 2), round(float(x), 2)] for q, x in zip(SC, best) if x < 900], open(os.path.join(ROOT, "flight", "work", f"clear_{a.get('cc', 'all')}.json"), "w"))
runs = []
for f, d, w in bad:
    if runs and f - runs[-1][1] <= 2.5: runs[-1][1] = f; runs[-1][2] = min(runs[-1][2], d); runs[-1][3].add(w)
    else: runs.append([f, f, d, {w}])
hit = int((best < 900).sum()); print("frames below are SCENE frames"); print("INVALID COORDINATES in:", sorted(broken)[:10]) if broken else None; print("NOT A PASS, no surface found near any frame |" if not hit else f"{hit} frames have a surface within {NEAR:.0f} m |", "not counted (particles):", sorted(soft)[:8], "| THROUGH", through[:12], "| CLEAR under 1.5 m:", len(bad), "frames", runs, "| closest", low, round(time.time() - t0, 1), "s")
