"""10. Who comes too near to the lens, from the last track (no Blender): lens_near.py SH010 [f0 f1]
Prints everybody whose body (upright, half as wide as the torso plus the arms) comes nearer than 0.6 m to the lens while visible, and everybody who fills more than a third of the picture's height while cut by its edge."""
import json, sys
import numpy as np
shot = sys.argv[1]; d = json.load(open(f"build/10/track_{shot}.json")); f0 = d["first"]; n = len(d["cam"])
a, b = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (f0, d["last"])
M = np.array(d["cam"]).reshape(n, 4, 4); R, P, L = M[:, :3, :3], M[:, :3, 3], np.array(d["lens"]); S = slice(a - f0, b - f0 + 1); F = np.arange(n) + f0
near, cut = [], []
for k, v in d["who"].items():
    H, G = np.array(v["head"]), np.array(v["foot"]).reshape(n, 3); vis = np.ones(n, bool); vis[[f - f0 for f in v["hidden"]]] = False
    top = H + (0, 0, 0.18 * v["h"]); w = 0.5 * v["w"] + 0.10 * v["h"]
    t = np.clip(np.einsum("ni,ni->n", P - G, top - G) / np.einsum("ni,ni->n", top - G, top - G), 0, 1)[:, None]
    D = np.linalg.norm(P - G - t * (top - G), axis=1) - w; D[~vis] = 99
    i = int(np.argmin(D[S])) + a - f0
    if D[i] < 0.6: near.append((round(float(D[i]), 2), k, int(F[i])))
    X = 0.5 * (H + G); q = np.einsum("nji,nj->ni", R, X - P); z = -q[:, 2]; s = L / 36 * 960 / np.maximum(z, .05); u, hw, h = 480 + q[:, 0] * s, w * s, v["h"] * s
    c = vis & (z > .2) & (h > 134) & (((u - hw < 0) & (u + .3 * hw > 0)) | ((u + hw > 960) & (u - .3 * hw < 960))); c[: a - f0] = c[b - f0 + 1:] = False
    if c.any(): cut.append((int(c.sum()), k, int(F[c][0]), int(F[c][-1]), round(float(h[c].max()))))
print("nearer than 0.6 m:", *sorted(near) or ["nobody"], sep="\n   "); print("big and cut by the edge (frames, who, from, to, height in pixels of 402):", *sorted(cut, reverse=True)[:14] or ["nobody"], sep="\n   ")
