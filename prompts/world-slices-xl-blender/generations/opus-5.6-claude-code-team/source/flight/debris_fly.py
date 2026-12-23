"""Pieces of the slice debris seen by the film camera: where, how big, how fast, and which ones fly over the lands instead of falling into the gap.
blender -b world/slice.blend --python flight/debris_fly.py -- [frames=25-275] [at=152:1275:1030]   -> table, and flight/work/final/debris.npz"""
import bpy, json, os, sys, math, numpy as np
from mathutils import Matrix, Quaternion
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else {}
F = {e["f"]: e for e in json.load(open(R + "/flight/flight.json"))}; a0, a1 = map(int, A.get("frames", "25-275").split("-"))
def img(n): i = bpy.data.images[n]; p = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(p); return p.reshape(i.size[1], i.size[0], 4)
D = {t: (img(f"WS_SLICE_{t}_pos"), f0) for t, f0 in (("cut", 20), ("slam", 1746)) if f"WS_SLICE_{t}_pos" in bpy.data.images}
for t, (p, f0) in D.items(): print("DEBRIS", t, p.shape, "scene", f0, "to", f0 + p.shape[1] - 1)
def view(f, tag):
    e = F[f]; p, f0 = D[tag]; s = e["scene_frame"] - f0; k = int(np.floor(s))
    if k < 0 or k + 1 >= p.shape[1]: return None
    w = s - k; P = p[:, k, :3] * (1 - w) + p[:, k + 1, :3] * w; S = np.minimum(p[:, k, 3], p[:, k + 1, 3]); V = np.linalg.norm(p[:, k + 1, :3] - p[:, k, :3], axis=1) * 30
    M = np.array((Matrix.Translation(e["cam"][:3]) @ Quaternion(e["cam"][3:7]).to_matrix().to_4x4()).inverted()); q = P @ M[:3, :3].T + M[:3, 3]; z = -q[:, 2]; L = e["cam"][7] / 36 * 1920; zz = np.maximum(z, .01)
    return P, S, V, 960 + q[:, 0] / zz * L, 540 - q[:, 1] / zz * L, z, S * L / zz
if "at" in A:
    f, x, y = map(int, A["at"].split(":"))
    for t in D:
        r = view(f, t)
        if r is None: continue
        P, S, V, X, Y, Z, W = r; d = np.hypot(X - x, Y - y); o = np.argsort(np.where((S > 0) & (Z > 0), d, 1e9))[:5]
        for i in o: print(f"AT film {f} {t} piece {i}: {d[i]:.0f} px off, size {S[i]:.1f} m, {Z[i]:.0f} m away, {W[i] * 2:.0f} px wide, at {P[i].round(1)}, {V[i]:.0f} m/s")
out = []
for f in range(a0, a1 + 1):
    for t in D:
        r = view(f, t)
        if r is None: continue
        P, S, V, X, Y, Z, W = r; ok = (S > 0) & (Z > 1) & (X > -W) & (X < 1920 + W) & (Y > -W) & (Y < 1080 + W)
        for i in np.where(ok)[0]: out.append((f, i, *P[i], S[i], V[i], X[i], Y[i], Z[i], W[i] * 2, t == "slam"))
O = np.array(out); np.savez_compressed(R + "/flight/work/final/debris.npz", o=O); p, f0 = D["cut"]
top = np.array([(p[i, :, 2] * (p[i, :, 3] > 0)).max() for i in range(len(p))]); v = np.linalg.norm(np.diff(p[..., :3], axis=1), axis=2) * 30; v = np.where(p[:, 1:, 3] > 0, v, 0)
print("HIGH", *[f"{(top > h).sum()} pieces over {h} m |" for h in (0, 5, 10, 20, 40, 80)]); print("FAST", *[f"{(v.max(1) > h).sum()} faster than {h} m/s |" for h in (40, 60, 100, 150)])
for i in np.argsort(-top)[:12]: k = np.where((p[i, :, 3] > 0) & (p[i, :, 2] > 2))[0]; len(k) and print(f"TOP piece {i}: size {p[i, :, 3].max():.1f} m, highest {top[i]:.0f} m, above 2 m from scene {k[0] + f0} to {k[-1] + f0}, fastest {v[i].max():.0f} m/s, end z {p[i, -1, 2]:.0f}")
