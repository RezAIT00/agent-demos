"""Smear in pixels at 1920 for the lands, film 146-1488, from the distance pictures of the light copies (flight/lod_ray.py -> flight/work/smear/<cc>.npz).
python flight/smear_all.py [shutter=<flight.json with other shutters>]  -> per frame: median of the whole picture, median of the land nearer than 400 m, its share. Movement of cars, people, trees comes on top."""
import sys, os, json, numpy as np; from scipy.spatial.transform import Rotation as Q
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[1:]); F = json.load(open("flight/flight.json")); SH = [e["shutter"] for e in json.load(open(A.get("shutter", "flight/flight.json")))]; rot = lambda q: Q.from_quat([q[1], q[2], q[3], q[0]]).as_matrix(); C = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); Z = {}
for k, c in enumerate(C):
    for p in [q for q in (f"flight/work/smear/{c}{t}.npz" for t in ("", "_a", "_b")) if os.path.exists(q)]:
        z = np.load(p)
        for f, d in zip(z["f"], z["z"]): Z.setdefault(int(f), []).append((k, d))
rows = []
for f in sorted(Z):
    a, b = F[f - 1], F[f]; h, w = Z[f][0][1].shape; YY, XX = np.mgrid[0:h, 0:w].astype(float); foc = a["cam"][7] / 36 * w; sh_ = {d.shape for _, d in Z[f]}; Z[f] = [(k, d) for k, d in Z[f] if d.shape == max(sh_)]; h, w = max(sh_); YY, XX = np.mgrid[0:h, 0:w].astype(float); foc = a["cam"][7] / 36 * w; near, who = np.full((h, w), 1e9), np.full((h, w), -1)
    ray = np.stack([(XX - w / 2 + .5) / foc, -(YY - h / 2 + .5) / foc, -np.ones_like(XX)], -1)                      # depth here is along the view axis
    for k, d in Z[f]: m = (d > 0) & (d < near); near[m] = d[m]; who[m] = k
    D = np.where(near < 1e8, near, 60000.); X = np.array(a["cam"][:3]) + D[..., None] * (ray @ rot(a["cam"][3:7]).T); Y = X.copy()
    for k in set(who[who >= 0].tolist()): p, q = a["wedges"][k], b["wedges"][k]; m = who == k; Y[m] = ((X[m] - np.array(p[:3])) @ rot(p[3:7])) @ rot(q[3:7]).T + np.array(q[:3])
    v = (Y - np.array(b["cam"][:3])) @ rot(b["cam"][3:7]); g = b["cam"][7] / 36 * w; z = np.maximum(-v[..., 2], .1); px = np.minimum(np.hypot(v[..., 0] / z * g + w / 2 - .5 - XX, -v[..., 1] / z * g + h / 2 - .5 - YY) * 1920 / w, 4000); n = near < 400
    rows.append((f, np.median(px), np.median(px[n]) if n.mean() > .02 else 0., n.mean(), np.quantile(px, .75)))
T = np.array(rows); s = np.array([SH[int(f) - 1] for f in T[:, 0]]); np.save("flight/work/smear/all.npy", T)
print(len(T), "frames measured, film", int(T[0, 0]), "to", int(T[-1, 0]))
for nm, c in (("whole picture", 1), ("land nearer than 400 m", 2)):
    y = T[:, c] * s; print(f"{nm}: median smear {np.median(y):.1f} px, 90 % {np.quantile(y, .9):.1f}, largest {y.max():.1f} at film {int(T[y.argmax(), 0])}")
    for lim in (12, 18, 25):
        m = y > lim; r = []
        for f, on, v_ in zip(T[:, 0].astype(int), m, y):
            if on and r and f - r[-1][1] <= 8: r[-1][1] = f; r[-1][2] = max(r[-1][2], round(float(v_), 1))
            elif on: r.append([f, f, round(float(v_), 1)])
        print(f"   over {lim} px:", " ".join(f"{a}-{b}({v_})" for a, b, v_ in r) or "none")
