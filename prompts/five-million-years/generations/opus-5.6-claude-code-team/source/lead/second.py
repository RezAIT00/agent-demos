"""Checks one unbroken stretch of final frames at full size. Blender's python.exe lead/second.py renders/final 0 1 out_prefix [row,row,..] [step]
-> numbers, <out>_map.png (where the picture goes back and forth), <out>_slices.png (rows of pixels against time: steady = smooth slanted lines, flicker = combs)"""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np; from concurrent.futures import ThreadPoolExecutor
d, t0, t1, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]; rows = [float(x) for x in (sys.argv[5] if len(sys.argv) > 5 else ".1,.3,.45,.6,.75,.9").split(",")]
f = [(float(os.path.basename(p)[2:-4]), p) for p in glob.glob(d + "/t_*.exr")]; f = sorted((t, p) for t, p in f if t0 - 1e-4 <= t < t1 - 1e-4)
def one(a): x = G.develop(G.load(a[1]), a[0]); return (np.clip(x, 0, 1) * 255).astype(np.float32)
with ThreadPoolExecutor(8) as ex: A = np.stack([a.astype(np.float16) for a in ex.map(one, f)])
n, H, W, _ = A.shape; Y = (A.astype(np.float32) @ np.array([.2126, .7152, .0722], np.float32))
m = Y.mean((1, 2)); D = np.abs(Y[:-2] - 2 * Y[1:-1] + Y[2:]) / 2                               # back and forth, 0..255
print(f"{n} frames {W}x{H}, {f[0][0]:.4f} to {f[-1][0]:.4f} s; mean brightness {m[0]:.2f} -> {m[-1]:.2f}, largest back and forth of the mean {np.abs(m[:-2] - 2 * m[1:-1] + m[2:]).max() / 2:.3f}")
dm = D.mean((1, 2)); print("per frame, mean back and forth: median %.2f, max %.2f at %.4f s; pixels: median %.2f, p95 %.2f, p99 %.2f" % (np.median(dm), dm.max(), f[int(dm.argmax()) + 1][0], np.median(D[::6]), np.percentile(D[::6, ::2, ::2], 95), np.percentile(D[::6, ::2, ::2], 99)))
b = 45; B = D[:, :H // b * b, :W // b * b].reshape(n - 2, H // b, b, W // b, b).mean((2, 4)); md = np.median(B, 0); r = B / (md + .4)
idx = np.argwhere(r > 3); print(len(idx), "sudden changes in a 45-pixel block (time, x, y, times the usual, size):", [(round(f[i + 1][0], 3), int(x) * b, int(y) * b, round(float(r[i, y, x]), 1), round(float(B[i, y, x]), 1)) for i, y, x in idx[np.argsort(-r[tuple(idx.T)])][:14]])
G.save(out + "_map.png", np.repeat(np.clip(D.mean(0) / 24, 0, 1)[..., None], 3, -1).astype(np.float32)[::2, ::2])
S = [np.repeat(A[:, int(q * (H - 1))], 4, 0) for q in rows]; S = [np.concatenate([s, np.zeros((6, W, 3))], 0) for s in S]
G.save(out + "_slices.png", (np.concatenate(S, 0) / 255).astype(np.float32))
