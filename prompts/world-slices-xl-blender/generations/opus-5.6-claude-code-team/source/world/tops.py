"""How high every published land really is: 24 m cells in land space -> cache/tops.npz (x -492..492, y 24..1248). Run again after big country updates.
python tools/ws.py cpu --mem 7 -- blender -b --factory-startup --python world/tops.py"""
import sys, os, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws
C, NX, NY = 24., 41, 51; out = {}; t0 = time.time()
for cc in ws.CODES:
    ws.fresh(); p = os.path.join(RT, "countries", cc, cc + ".blend"); t = time.time()
    try:
        with bpy.data.libraries.load(p, link=True) as (a, b): b.collections = [n for n in a.collections if n == cc + "_MAIN"]
        c = b.collections[0]
    except Exception as e: print("TOPS", cc, "not readable", e); continue
    e = bpy.data.objects.new("I", None); e.instance_type = "COLLECTION"; e.instance_collection = c; bpy.context.scene.collection.objects.link(e); T = np.full(NX * NY, -20., np.float32); seen = {}; dg = bpy.context.evaluated_depsgraph_get(); B = []; N = m = 0
    def put():
        if not B: return
        P = np.vstack(B).astype(np.float32); B.clear(); ix = np.floor((P[:, 0] + 492) / C).astype(int); iy = np.floor((P[:, 1] - 24) / C).astype(int); ok = (ix >= 0) & (ix < NX) & (iy >= 0) & (iy < NY) & (P[:, 2] < 700); np.maximum.at(T, ix[ok] * NY + iy[ok], P[ok, 2])
    for i in dg.object_instances:
        o = i.object
        if o.type != "MESH" or not i.is_instance: continue
        M = np.array(i.matrix_world, np.float32); k = o.data.name
        if k not in seen:
            n = len(o.data.vertices); v = np.empty(n * 3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); w_ = np.ptp(v[:, :2], axis=0).max() if n else 0; seen[k] = v[:: max(1, n // (80000 if w_ > 250 else 1500))].copy() if w_ > 30 else (np.array([v.max(0) * (.5, .5, 1) + v.min(0) * (.5, .5, 0)]) if n else v)
        if len(seen[k]): B.append(seen[k] @ M[:3, :3].T + M[:3, 3]); N += len(seen[k]); m += len(seen[k])
        if m > 2e6: put(); m = 0
    put(); out[cc] = T.reshape(NX, NY); j = int(T.argmax()); print("TOPS", cc, "highest", round(float(T.max())), "m at", (round(j // NY * C - 480), round(j % NY * C + 36)), "points", N, round(time.time() - t, 1), "s", flush=True)
np.savez(os.path.join(H, "cache", "tops.npz"), **out); print("TOPS done", len(out), round(time.time() - t0, 1), "s")
