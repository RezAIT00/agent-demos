"""Finds blinking: places that turn brighter (or darker) for a frame or a few and then go back. python.exe lead/blink.py folder out.png t0 t1 [block=10]
One map per second: how far a small block's mean leaves the range of its neighbours in time (1, 2 and 3 frames away). Prints the worst spots."""
import sys, os, glob; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L]
import grade as G, numpy as np; from concurrent.futures import ThreadPoolExecutor
d, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); b = int(sys.argv[5]) if len(sys.argv) > 5 else 10
f = sorted((float(os.path.basename(p)[2:-4]), p) for p in glob.glob(d + "/t_*.exr")); f = [a for a in f if t0 - 1e-4 <= a[0] < t1 - 1e-4]; T = np.array([a[0] for a in f])
def one(a): x = (np.clip(G.develop(G.load(a[1]), a[0]), 0, 1) * 255) @ np.array([.2126, .7152, .0722]); h, w = x.shape; return x[:h // b * b, :w // b * b].reshape(h // b, b, w // b, b).mean((1, 3)).astype(np.float32)
with ThreadPoolExecutor(6) as ex: A = np.stack(list(ex.map(one, f)))
E = np.zeros_like(A)
for k in (1, 2, 3):
    p, q, m = A[:-2 * k], A[2 * k:], A[k:-k]; E[k:-k] = np.maximum(E[k:-k], np.maximum(np.maximum(m - np.maximum(p, q), np.minimum(p, q) - m), 0))
M = []; 
for s in np.arange(np.floor(t0), t1 - 1e-4, 1.0):
    i = (T >= s - 1e-4) & (T < s + 1 - 1e-4)
    if not i.any(): continue
    e = E[i]; m = np.sort(e, 0)[-4:].mean(0); M.append(m); z = np.argsort(-m.ravel())[:400]; got = []                      # mean of the four worst frames: once is an event, four times is blinking
    for q in z:
        y, x = divmod(int(q), m.shape[1])
        if all(abs(y - a) + abs(x - c) > 6 for a, c, _ in got): got.append((y, x, float(m[y, x])))
        if len(got) >= 7: break
    print("%2d s  mean %.2f  p99.5 %.1f  worst (x, y, levels): %s" % (s, m.mean(), np.percentile(m, 99.5), [(x * b, y * b, round(v, 1)) for y, x, v in got]))
c = min(6, len(M)); 
while len(M) % c: M.append(M[0] * 0)
M = [np.pad(np.clip(m / 16, 0, 1), ((0, 2), (0, 2)), constant_values=.5) for m in M]; I = np.concatenate([np.concatenate(M[i:i + c], 1) for i in range(0, len(M), c)], 0).repeat(3, 0).repeat(3, 1)
G.save(out, np.stack([I] * 3, -1))
