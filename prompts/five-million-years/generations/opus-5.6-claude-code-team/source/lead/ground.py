"""The island held still: samples fixed points of ground and lagoon (8 m apart) from every frame, so real changes show and camera motion does not.
python.exe lead/ground.py folder out_prefix t0 t1 -> <out>_blink.png (one map per half second, north up), <out>_top.png (views from above), worst places"""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(L); sys.path[:0] = [os.path.join(L, "pylib"), L, os.path.join(R, "land"), os.path.join(R, "shared")]
import grade as G, numpy as np, api, timeline as TL; from concurrent.futures import ThreadPoolExecutor; import scipy.ndimage as ndi
d, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); dt = float(sys.argv[5]) if len(sys.argv) > 5 else .5
f = sorted((float(os.path.basename(p)[2:-4]), p) for p in glob.glob(d + "/t_*.exr")); f = [a for a in f if t0 - 1e-4 <= a[0] < t1 - 1e-4]; T = np.array([a[0] for a in f])
c = 8.0; n = 600; a = (np.arange(n) - n / 2 + .5) * c; X, Y = np.meshgrid(a, a); k = np.round((a + 4096 - 2) / 4).astype(int)
H = [np.maximum(np.asarray(api.grid("height", t), np.float32)[np.ix_(k, k)], 0) for t in T]
def one(i):
    t, p = f[i]; x = np.clip(G.develop(G.load(p), t), 0, 1) * 255; h, w = x.shape[:2]
    q = TL.project(np.stack([X, Y, H[i]], -1).reshape(-1, 3), t); u, v = q[:, 0] * w - .5, q[:, 1] * h - .5; ok = (u > 1) & (u < w - 2) & (v > 1) & (v < h - 2) & (q[:, 2] > 0)
    o = np.zeros((n * n, 3), np.float32)
    for j in range(3): o[:, j] = ndi.map_coordinates(x[..., j], [v, u], order=1, mode="nearest")
    o[~ok] = np.nan; return o.reshape(n, n, 3)
with ThreadPoolExecutor(5) as ex: V = np.stack(list(ex.map(one, range(len(f)))))
y = ndi.uniform_filter(np.nan_to_num(V @ np.array([.2126, .7152, .0722], np.float32)), (0, 2, 2)); E = np.zeros_like(y)
for s in (1, 2, 3): p, q, m = y[:-2 * s], y[2 * s:], y[s:-s]; E[s:-s] = np.maximum(E[s:-s], np.maximum(np.maximum(m - np.maximum(p, q), np.minimum(p, q) - m), 0))
bad = np.isnan(V[..., 0]).any(0); J = np.abs(np.diff(y, axis=0)); M = []; N = []
for s in np.arange(t0, t1 - 1e-4, dt):
    i = np.flatnonzero((T >= s - 1e-4) & (T < s + dt - 1e-4)); e = np.sort(E[i], 0)[-3:].mean(0); e[np.isnan(V[i][..., 0]).any(0)] = 0; M.append(e); N.append(np.nan_to_num(V[i[0]]))
    g = J[np.clip(i, 0, len(J) - 1)].mean((1, 2)); z = ndi.maximum_filter(e, 25); w = [(round(float(e[j, k_]), 0), int(a[k_]), int(a[j])) for j, k_ in zip(*np.nonzero((e == z) & (e > 18)))]; w.sort(reverse=True)
    print("%5.2f s blinking area (>12 levels) %5.2f %%, worst (levels, x, y) %s | mean change a frame %.2f" % (s, 100 * (e > 12).mean(), w[:5], g.mean()))
def sheet(M, name, g):
    cc = 6; M = [np.pad(m[::-1], ((0, 3), (0, 3)) + ((0, 0),) * (m.ndim - 2), constant_values=128) for m in M]
    while len(M) % cc: M.append(M[0] * 0)
    I = np.concatenate([np.concatenate(M[i:i + cc], 1) for i in range(0, len(M), cc)], 0) * g / 255; I = I if I.ndim == 3 else np.stack([I] * 3, -1); G.save(name, np.clip(I[::2, ::2], 0, 1))
sheet(M, out + "_blink.png", 6); sheet(N, out + "_top.png", 1); np.savez_compressed(out + "_y.npz", y=y[:, ::2, ::2].astype(np.uint8), T=T)
