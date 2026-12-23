"""Before and after of flight/river_still.py: exactness of the overlay, blinking of the lamps, everything else untouched. <python> flight/river_check.py 1886-1905 [new=flight/work/river] [pic=1896]"""
import sys, os, numpy as np, cv2
a = dict(x.split("=", 1) for x in sys.argv[1:] if "=" in x); p, q = map(int, sys.argv[1].split("-")); new = a.get("new", "flight/work/river"); rng = sys.argv[1]; sys.argv = [sys.argv[0], rng]; import river_still as T
F = range(p, q + 1); f0 = int(a.get("pic", (p + q) // 2)); A = {f: cv2.imread(f"renders/frames_png/film_{f:04d}.png") for f in F}; B = {f: cv2.imread(f"{new}/film_{f:04d}.png") for f in F}
x, y, ok = T.plane(f0); d = cv2.remap(T.D, (x + 100).astype(np.float32), (y - 780).astype(np.float32), 1, borderMode=cv2.BORDER_CONSTANT, borderValue=1e3); d[(np.hypot(x, y) >= 1200)] = 1e3; bank = (d > 44) & (d < 62); wat = d < 34; g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY).astype(np.float32)
def at(I, f): u, v = T.pix(f, x, y); c = (u > 5) & (u < 1914) & (v > 5) & (v < 1074); return cv2.remap(g(I[f]), u, v, cv2.INTER_CUBIC), c
r = g(A[f0]); print("overlay on the banks, shift against frame", f0, "in pixels:")
for f in (f0 - 5, f0 - 2, f0 + 2, f0 + 5):
    if f in A:
        w, c = at(A, f); ys, xs = np.where(bank & c); s = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; m = (bank & c)[s].astype(np.float32); hp = lambda i: (i - cv2.GaussianBlur(i, (0, 0), 6))[s] * m; sh, resp = cv2.phaseCorrelate(hp(r).astype(np.float64), hp(w).astype(np.float64)); print(f"   {f}: {sh[0]:+.2f} {sh[1]:+.2f} (match {resp:.2f})")
hp = lambda i: i - cv2.GaussianBlur(i, (0, 0), 4)
for n, I in (("before", A), ("after", B)):
    S = []; V = np.ones_like(wat)
    for f in F: w, c = at(I, f); S.append(w); V &= c
    S = np.array(S); k = wat & V; m = S.mean(0); e = hp(m); P = k & (e > 12) & (e == cv2.dilate(e, np.ones((5, 5)))); X = np.array([cv2.dilate(hp(s), np.ones((3, 3)))[P] for s in S]); bl = ((X[1:-1] < .4 * X[:-2]) & (X[1:-1] < .4 * X[2:])).any(0).mean() * 100; print(f"{n}: {P.sum()} lamps, go out for one frame and come back {bl:.0f} %, change from frame to frame {np.median(np.abs(np.diff(X, axis=0)) / np.maximum(X[:-1], 5)) * 100:.0f} %, water changes by {np.abs(np.diff(S, axis=0))[:, k].mean():.2f} of 255 per frame, mean brightness {S[:, k].mean():.1f}, brightest 1 % {np.percentile(S[:, k], 99):.0f}")
out = [int((np.abs(A[f].astype(int) - B[f]).max(2) * (cv2.dilate((T.still(f)[1] > 0).astype(np.uint8), np.ones((3, 3))) == 0)).max()) for f in (p, f0, q)]; print("largest difference outside the river:", out)
R = lambda I, f: cv2.resize(I[f][380:720, 1700:1920], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); rows = []
for n, I in (("before", A), ("after", B)):
    z = [R(I, f) for f in range(f0, f0 + 5)]; [cv2.putText(v, f"{f0 + i} {n}", (8, 28), 0, .8, (255, 255, 255), 2) for i, v in enumerate(z)]; rows.append(np.hstack(z))
cv2.imwrite("flight/work/final/river_ab.jpg", np.vstack(rows), [1, 94])
