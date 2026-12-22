"""PROOF for the no-hands rule. Every arm vertex (fingers to shoulder seam, sleeve thickness added) through the EYE camera, all 1800 frames, picture enlarged by 3 % on every side. Offline, no queue, about 15 s.
  venv/Scripts/python.exe work/BODYANIM/nohands.py [other_camera.json]      -> work/BODYANIM/no_hands.txt   (exit code 1 if anything is inside)
Also: is the door lever inside the picture while it turns, or while the door swings with his hand on it."""
import sys, os, json, math, time, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "core", "camera.json")
from scipy.spatial.transform import Rotation as Ro
J = json.load(open(src)); C = np.array([r[:11] for r in J["data"]], float); E, Q = C[:, :3], Ro.from_quat(C[:, [4, 5, 6, 3]]).as_matrix(); tx = np.tan(np.radians(C[:, 7]) / 2); ty = tx * 9 / 16; N = len(C); MARGIN = .03
M = np.load(os.path.join(H, "body_mesh.npz")); A = np.load(os.path.join(H, "anim.npz")); bn = [str(b) for b in M["bones"]]; an = [str(b) for b in A["names"]]; V, W = M["V"].astype(float), M["W"].astype(float); dom = W.argmax(1); FIN = ("hand", "thumb", "index", "middle", "ring", "pinky")
def cls(b): h = b.split("_")[0].split(".")[0]; return "hand" if h in FIN else "forearm" if b.startswith("forearm") else "upper arm" if b.startswith("upper_arm") else None
PARTS = [(k, s) for k in ("hand", "forearm", "upper arm") for s in "LR"]; score = np.full((len(PARTS), N), -9.); npx = np.zeros((len(PARTS), N), int)
def inside(P, f0, f1):
    """P (n,k,3) world -> how far inside the enlarged picture, in half pictures (>0 = visible)"""
    q = np.einsum("nji,nkj->nki", Q[f0:f1], P - E[f0:f1, None]); z = -q[..., 2]; ok = z > .02; z = np.where(ok, z, 1); m = 1 + 2 * MARGIN
    return np.where(ok, np.minimum(m - np.abs(q[..., 0] / z / tx[f0:f1, None]), m - np.abs(q[..., 1] / z / ty[f0:f1, None])), -9.)
for i, (k, s) in enumerate(PARTS):
    ix = np.where([cls(bn[d]) == k and bn[d].endswith("." + s) for d in dom])[0]; ix = ix[::1 if k != "hand" else 2]
    v = V[ix]; b0 = bn.index({"hand": "hand.", "forearm": "forearm.", "upper arm": "upper_arm."}[k] + s); R0, p0 = M["rest"][b0][:3, :3], M["rest"][b0][:3, 3]
    ax = R0[:, 1]; r = v - p0; r = r - (r @ ax)[:, None] * ax; r /= np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6); v = v + r * dict(hand=.002).get(k, .022)        # loose sleeve: 22 mm off the skin
    use = [b for b in range(len(bn)) if W[ix, b].max() > .01]
    for f0 in range(0, N, 300):
        f1 = min(N, f0 + 300); X = np.zeros((f1 - f0, len(ix), 3)); ws = 0
        for b in use:
            w = W[ix, b][:, None]; Rb, pb = M["rest"][b][:3, :3], M["rest"][b][:3, 3]; loc = (v - pb) @ Rb
            if bn[b] in an: j = an.index(bn[b]); X += w * (np.einsum("nij,kj->nki", A["F"][j, f0:f1].astype(float), loc) + A["P"][j, f0:f1].astype(float)[:, None]); ws = ws + w
        X /= np.maximum(ws, 1e-6); I = inside(X, f0, f1); score[i, f0:f1] = I.max(1); npx[i, f0:f1] = (I > 0).sum(1)
runs = lambda m: [(a + 1, b) for a, b in np.where(np.diff(np.r_[0, m.astype(int), 0]))[0].reshape(-1, 2)]
D = np.array(json.load(open(os.path.join(ROOT, "core", "door.json")))["data"], float)[:N]; lev = np.zeros(N, bool); lv = np.full(N, -9.)
a, b = np.radians(D[:, 0]), np.radians(D[:, 1]); rz = np.stack([np.stack([np.cos(a), -np.sin(a), 0 * a], -1), np.stack([np.sin(a), np.cos(a), 0 * a], -1), np.stack([0 * a, 0 * a, 0 * a + 1], -1)], 1); ry = np.stack([np.stack([np.cos(b), 0 * b, np.sin(b)], -1), np.stack([0 * b, 0 * b + 1, 0 * b], -1), np.stack([-np.sin(b), 0 * b, np.cos(b)], -1)], 1)
bar = np.array([[x, y, z] for x in np.linspace(-.075, .062, 8) for y in (-.009, .009) for z in (-.012, .012)] + [[-.066, y, 0] for y in np.linspace(0, .056, 5)]); lv = inside(np.einsum("nij,kj->nki", rz @ ry, bar) + D[:, None, 2:5], 0, N).max(1)
mv = np.abs(np.gradient(D[:, 1])) > .05; sw = np.abs(np.gradient(D[:, 0])) > .05
L_ = [f"NO-HANDS CHECK  {time.strftime('%Y-%m-%d %H:%M')}  camera {J.get('version')}  animation {time.strftime('%H:%M', time.localtime(os.path.getmtime(os.path.join(H, 'anim.npz'))))}", "every vertex of both hands, forearms and upper arms, sleeve 22 mm thick added, picture enlarged by 3 % on each side", "",
      f"{'part':<14}{'frames inside':>14}   closest it gets to the picture edge (half pictures, >0 = inside) | frame ranges inside"]
for i, (k, s) in enumerate(PARTS):
    m = score[i] > 0; j = int(score[i].argmax()); L_.append(f"{k + ' ' + s:<14}{int(m.sum()):>14}   {score[i].max():+.3f} at f{j + 1:<5} | " + (" ".join(f"{a}-{b}" for a, b in runs(m)) or "none"))
tot = (score.max(0) > 0); L_ += ["", f"ANY ARM PART INSIDE: {int(tot.sum())} frames  " + " ".join(f"{a}-{b}" for a, b in runs(tot)), f"lever inside while it turns: {int((mv & (lv > 0)).sum())} frames  " + " ".join(f"{a}-{b}" for a, b in runs(mv & (lv > 0))), f"lever inside while the door swings: {int((sw & (lv > 0)).sum())} frames  " + " ".join(f"{a}-{b}" for a, b in runs(sw & (lv > 0)))]
L_ += ["", "tightest moments (every 25 frames, best = most negative):"] + ["  ".join(f"f{f + 1}:{score.max(0)[f:f + 25].max():+.2f}" for f in range(g, min(N, g + 250), 25)) for g in range(0, N, 250)]
out = os.path.join(H, "no_hands.txt" if len(sys.argv) < 2 else "no_hands_test.txt"); open(out, "w", encoding="utf-8").write("\n".join(L_) + "\n"); print("\n".join(L_[:13])); np.savez(os.path.join(H, "nohands.npz"), score=score, lever=lv); sys.exit(int(tot.any()))
