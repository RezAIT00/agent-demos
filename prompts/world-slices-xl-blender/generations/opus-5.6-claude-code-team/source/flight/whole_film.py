"""Every finished frame once: there, readable, 1920x1080, not the same as its neighbour, no torn or black parts, no brightness that stands out against both neighbours. <python> flight/whole_film.py [src=renders/frames_png] [last=2221]"""
import sys, os, numpy as np, cv2; from concurrent.futures import ThreadPoolExecutor
a = dict(x.split("=", 1) for x in sys.argv[1:]); S, N = a.get("src", "renders/frames_png"), int(a.get("last", 2221)); cv2.setNumThreads(1)
def one(f):
    p = f"{S}/film_{f:04d}.png"; i = cv2.imread(p) if os.path.exists(p) else None
    if i is None or i.shape != (1080, 1920, 3): return f, None, None, 0
    s = cv2.resize(i, (96, 54), interpolation=cv2.INTER_AREA).astype(np.float32); return f, s, float(i.mean()), int((i.max(2).max(1) == 0).sum())
with ThreadPoolExecutor(6) as ex: L = list(ex.map(one, range(1, N + 1)))
bad = [f for f, s, m, z in L if s is None]; print("frames", N, "| missing or unreadable:", bad or "none", "| with black lines:", [f for f, s, m, z in L if z] or "none")
if not bad:
    T = [s for _, s, _, _ in L]; d = np.array([np.abs(T[i] - T[(i + 1) % N]).mean() for i in range(N)]); print("same as the next frame:", [i + 1 for i in range(N) if d[i] < .02] or "none", "(2041-2044 are white on purpose)")
    m = np.array([x for _, _, x, _ in L]); out = []
    for i in range(N): p, q = m[i - 1], m[(i + 1) % N]; e = max(p, q); lo = min(p, q); v = m[i] - e if m[i] > e else m[i] - lo if m[i] < lo else 0; (abs(v) > 1.5) and out.append((i + 1, round(float(v), 1)))
    print("brighter or darker than both neighbours by over 1.5 of 255:", out or "none")
