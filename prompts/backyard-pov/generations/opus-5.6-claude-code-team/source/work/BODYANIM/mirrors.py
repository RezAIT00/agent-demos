"""Where could his hands or arms show as a REFLECTION? Mirrors arm points in every flat pane (door glass, windows, TV), all frames, through the eye camera (3 % margin). No blockers considered, so this is the worst case.  [camera.json]"""
import sys, os, json, math, numpy as np; H = os.path.dirname(os.path.abspath(__file__)); R_ = os.path.join(H, "../../core/"); sys.path.insert(0, R_); import layout as L; from scipy.spatial.transform import Rotation as Ro
C = np.array([r[:8] for r in json.load(open(sys.argv[1] if len(sys.argv) > 1 else R_ + "camera.json"))["data"]], float); D = np.array(json.load(open(R_ + "door.json"))["data"], float)[:1800]; A = np.load(os.path.join(H, "anim.npz")); an = [str(b) for b in A["names"]]; N = 1800; E = C[:, :3]; Q = Ro.from_quat(C[:, [4, 5, 6, 3]]).as_matrix(); t = np.tan(np.radians(C[:, 7] / 2)) * 1.06
P = {s: np.stack([A["P"][an.index(b + "." + s)].astype(float) * (1 - u) + A["P"][an.index(c + "." + s)].astype(float) * u for b, c in (("upper_arm", "forearm"), ("forearm", "hand"), ("hand", "middle_01"), ("middle_01", "middle_03")) for u in (0, .33, .67, 1)], 1) for s in "LR"}
one = np.ones(N)
def fixed(c, n, u, hw, z0, z1): return [np.tile(np.array(v, float), (N, 1)) for v in (c, n, u)] + [hw, z0, z1]
W1, W2, TV = L.WIN_LIVING, L.WIN_KITCHEN, dict(x=-3.36, y=-.90, w=.90, h=.52); a = np.radians(D[:, 0]); lx = np.stack([np.cos(a), np.sin(a), 0 * a], 1); ly = np.stack([-np.sin(a), np.cos(a), 0 * a], 1); pin = np.array([.4575, -.1665, 0])
M = {"living window": fixed((W1["x"], -.09, 0), (0, 1, 0), (1, 0, 0), W1["w"] / 2, W1["z0"], W1["z1"]), "kitchen window": fixed((W2["x"], -.09, 0), (0, 1, 0), (1, 0, 0), W2["w"] / 2, W2["z0"], W2["z1"]), "door glass": [pin + lx * -.4575 + ly * .0285, ly, lx, .29, .26, 1.88],
     "TV screen": fixed((TV["x"], TV["y"], 0), (math.cos(math.radians(22)), -math.sin(math.radians(22)), 0), (math.sin(math.radians(22)), math.cos(math.radians(22)), 0), TV["w"] / 2, .47, 1.0)}
runs = lambda m: " ".join(f"{a+1}-{b}" for a, b in np.where(np.diff(np.r_[0, m.astype(int), 0]))[0].reshape(-1, 2)) or "none"
for k, (c, n, u, hw, z0, z1) in M.items():
    se = ((E - c) * n).sum(1)
    for s in "LR":
        X = P[s]; sp = ((X - c[:, None]) * n[:, None]).sum(2); Y = X - 2 * sp[..., None] * n[:, None]; w = se[:, None] / np.where(np.abs(se[:, None] + sp) < 1e-6, 1e-6, se[:, None] + sp); hit = E[:, None] + (Y - E[:, None]) * w[..., None]; lx_ = ((hit - c[:, None]) * u[:, None]).sum(2); ok = (sp * se[:, None] > 0) & (np.abs(lx_) < hw) & (hit[..., 2] > z0) & (hit[..., 2] < z1)
        q = np.einsum("nji,nkj->nki", Q, hit - E[:, None]); z = -q[..., 2]; ok &= (z > .02) & (np.abs(q[..., 0]) < t[:, None] * z) & (np.abs(q[..., 1]) < t[:, None] * 9 / 16 * z); m = ok.any(1)
        side = "" if not m.any() else ("he stands outside" if np.median(np.where(m, E[:, 1], np.nan)[m]) > 0 else "he stands inside") + ", nearest %.1f m" % np.linalg.norm(hit - E[:, None], axis=2)[ok].min(); print(f"{k:<15} hand/arm {s}: {int(m.sum()):>4} frames  {runs(m)}  {side}")
