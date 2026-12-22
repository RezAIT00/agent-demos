"""Waterfalls where the simulated rivers cross the simulated cliffs, as seen in the breath (t = 12.5 s).
   .venv/Scripts/python find_falls.py  ->  maps/falls.json   (live map set)"""
import json, os, sys, numpy as np
from scipy import ndimage as ndi
import api, kern
sys.path.insert(0, "../shared"); import timeline as T
t = 12.5; m = api.meta()["layers"]
fine = "height2" in m
if fine: h = api.grid("height2", t).copy(); dx = 2.0; half = 2176.0
else: h = api.grid("height", t)[320:1728, 320:1728].copy(); dx = 4.0; half = 2816.0
n = h.shape[0]
F, order = kern.flood(h, 0.0, 1e-3)
rec, dist = kern.receivers(F, order, np.random.default_rng(1).random((n, n), dtype=np.float32), dx)
A = kern.accumulate(order, rec, np.ones_like(h), dx * dx)
H = h.ravel(); a = lambda k: (-half + (k % n + .5) * dx, -half + (k // n + .5) * dx)
don = np.zeros(n * n, np.int64) - 1                       # main donor (the one with the largest catchment)
for k in order[np.argsort(A[order])]: don[rec[k]] = k if rec[k] != k else don[rec[k]]
cams = [T.camera(q)[0] for q in (11.2, 12.5, 14.2)]


def seen(x, y, z):
    s = 0
    for c in cams:
        u = np.linspace(.0, 1, 500)[1:-1]; X = x + (c[0] - x) * u; Y = y + (c[1] - y) * u; Z = z + (c[2] - z) * u
        i, j = ((X + half) / dx).astype(int), ((Y + half) / dx).astype(int); ok = (i >= 0) & (j >= 0) & (i < n) & (j < n)
        s += bool(np.all(h[j[ok], i[ok]] < Z[ok] + 1))
    return s / len(cams)


steep = np.zeros(n * n, bool)
o = order[A[order] > 5000]
R = o.copy()
for _ in range(int(16 / dx)): R = rec[R]                  # fall over the next 16 cells or so
S = np.zeros(n * n, np.float32); xo, yo = a(o); xr, yr = a(R); S[o] = (H[o] - H[R]) / (np.hypot(xo - xr, yo - yr) + 1)
steep[o] = S[o] > .95
used = np.zeros(n * n, bool); out = []
for k in o[np.argsort(-H[o])]:                              # from the top down
    if not steep[k] or used[k]: continue
    path = [k]; q = k; gap = 0
    while rec[q] != q and H[q] > 2:
        q = rec[q]
        if used[q]: break
        gap = 0 if steep[q] else gap + dx
        if gap > 34: break
        path.append(q)
    for q in path: used[q] = True
    while len(path) > 2 and not steep[path[-1]]: path.pop()
    drop = H[path[0]] - H[path[-1]]
    if drop < 75: continue
    p = np.array([(*a(q), H[q]) for q in path])
    v = np.mean([seen(*r) for r in p[:: max(1, len(p) // 12)] + [0, 0, 2]])
    on = np.mean([(lambda q: float(-.02 < q[0] < 1.02 and 0 < q[1] < 1))(T.project([p.mean(0)], u)[0]) for u in (11.2, 12.5, 14.2)])       # inside the picture?
    v *= on
    out.append(dict(drop=float(drop), area=float(A[path[-1]]), vis=float(v), top=float(p[0, 2]), base=float(p[-1, 2]), pts=np.round(p, 2).tolist()))
sc = [f["vis"] ** 1.5 * min(f["drop"], 320) ** 1.0 * min(f["area"], 2e5) ** .35 for f in out]
pick = []
for i in np.argsort(sc)[::-1]:
    f = out[i]; c = np.mean(f["pts"], 0)
    if f["vis"] < .2: continue
    if all(np.hypot(*(c - np.mean(g["pts"], 0))[:2]) > 95 for g in pick): pick.append(f)
    if len(pick) == 16: break
for f in pick: f["screen"] = T.project([np.mean(f["pts"], 0)], 12.5)[0].round(3).tolist(); print({k: (round(v) if k != "vis" else round(v, 2)) for k, v in f.items() if k not in ("pts", "screen")}, f["screen"])
print(len(out), "falls,", len(pick), "kept")
json.dump(pick, open(os.path.join(api.MAPS, "falls" + api.meta().get("tag", "") + ".json"), "w"))
