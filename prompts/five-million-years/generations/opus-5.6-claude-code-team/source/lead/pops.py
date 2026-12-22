"""Looks for pops in a whole sequence: python.exe lead/pops.py renders/pv  -> brightness each second and the moments where a frame differs from its neighbours far more than usual"""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np; from concurrent.futures import ThreadPoolExecutor
f = sorted(p for d in sys.argv[1].split(",") for p in glob.glob(d + "/t_*.exr")); f = list({os.path.basename(p): p for p in f}.values()); f.sort(key=os.path.basename); T = np.array([float(os.path.basename(p)[2:-4]) for p in f])
def one(i): x = G.develop(G.load(f[i]), T[i]); return (x[:x.shape[0] // 3 * 3, :x.shape[1] // 3 * 3].reshape(x.shape[0] // 3, 3, -1, 3, 3).mean((1, 3)) * 255).astype(np.float32)
with ThreadPoolExecutor(6) as ex: A = np.stack(list(ex.map(one, range(len(f)))))
gap = np.diff(T); d2 = np.zeros(len(T)); blk = np.zeros((len(T), 5, 4))
for i in range(1, len(T) - 1):
    if gap[i - 1] > .06 or gap[i] > .06: continue
    q = np.abs(A[i - 1] - 2 * A[i] + A[i + 1]).mean(-1); d2[i] = q.mean(); h, w = q.shape; blk[i] = q[:h // 5 * 5, :w // 4 * 4].reshape(5, h // 5, 4, w // 4).mean((1, 3))
med = np.array([np.median(d2[max(0, i - 12):i + 13]) for i in range(len(T))]); r = d2 / (med + .15)
print("mean brightness each half second:", {round(float(T[i]), 1): round(float(A[i].mean())) for i in range(0, len(T), 12)})
o = [i for i in np.argsort(-r)[:12] if r[i] > 1.6]; print("spikes (time, times the usual):", [(round(float(T[i]), 3), round(float(r[i]), 1)) for i in sorted(o)])
bm = np.stack([np.median(blk[max(0, i - 12):i + 13], 0) for i in range(len(T))]); rb = blk / (bm + .3); idx = np.argwhere(rb > 2.5)
print("spikes in one part of the picture (time, row 0-4, column 0-3, times):", [(round(float(T[i]), 3), int(a), int(b), round(float(rb[i, a, b]), 1)) for i, a, b in idx][:400])
