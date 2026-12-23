"""How much of the picture the ground with wrong paint fills (flight/paint_layer.py), frame by frame; only in chunks that use the light copy of the land. Hidden parts are not taken off, so it is an upper limit.
python -X utf8 flight/paint_share.py [lands=in,br] [min=.3]"""
import sys, os, json, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); sys.path.insert(0, "world"); import detail as D
A = dict(x.split("=") for x in sys.argv[1:]); lo = float(A.get("min", .3)); F = json.load(open("renders/frames/flight.json")); F = sorted(F["frames"] if isinstance(F, dict) else F, key=lambda e: e["f"]); L, C, _ = D._views(F); CH = json.load(open("flight/work/final/chunks.json")); CH = CH if isinstance(CH, list) else list(CH.values())[0]; CH = [(int(c[0]), int(c[1])) if not isinstance(c, str) else tuple(map(int, c.split("-"))) for c in CH]
light = np.zeros((len(F), 8), bool)
for a, b in CH: light[a - 1:b] = np.minimum(L[a - 1:b], C[a - 1:b]).min(0) > 500
for cc in A.get("lands", ",".join(D.CODES)).split(","):
    p = f"flight/work/final/paint_{cc}.npz"
    if not os.path.exists(p): print(cc, "not measured yet"); continue
    z = np.load(p); k = D.CODES.index(cc); m = z["bad"] > .25; P = np.column_stack([z["P"][m], D.top(cc, z["P"][m, 0], z["P"][m, 1]) * 0 + 2]); st = float(z["step"]); s = np.zeros(len(F))
    for i, e in enumerate(F):
        if not light[i, k] or not len(P): continue
        c = np.array(e["cam"], float); w, x, y, q = c[3:7] / np.linalg.norm(c[3:7]); Rm = np.array([[1 - 2 * (y * y + q * q), 2 * (x * y - w * q), 2 * (x * q + w * y)], [2 * (x * y + w * q), 1 - 2 * (x * x + q * q), 2 * (y * q - w * x)], [2 * (x * q - w * y), 2 * (y * q + w * x), 1 - 2 * (x * x + y * y)]])
        M, o = D.wedge(e, k); M = np.asarray(M, float); W = P @ M.T + o - c[:3]; V = W @ Rm; d = np.linalg.norm(W, axis=1); t = 18. / c[7]; dz = np.maximum(-V[:, 2], 1e-3); on = (V[:, 2] < 0) & (np.abs(V[:, 0]) < t * dz) & (np.abs(V[:, 1]) < t * 9 / 16 * dz); face = np.maximum(0, -(W @ M[:, 2]) / d)
        s[i] = 100 * (st * st * face * d / dz ** 3 * on).sum() / (4 * t * t * 9 / 16)                    # area on the picture plane at distance 1
    r = np.flatnonzero(s > lo) + 1; runs = [(int(x[0]), int(x[-1])) for x in np.split(r, np.flatnonzero(np.diff(r) > 1) + 1)] if len(r) else []
    print(f"{cc}: wrong paint {m.mean() * 100:.1f} % of the land; over {lo} % of the picture in", [f"{a}-{b} (up to {s[a-1:b].max():.1f} %)" for a, b in runs] or "no frame")
