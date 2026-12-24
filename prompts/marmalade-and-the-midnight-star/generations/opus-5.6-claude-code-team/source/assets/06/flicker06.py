"""06: does something flicker? Follows small patches through consecutive frames (template matching, so camera movement does not count) and measures how their brightness jumps.

python assets/06/flicker06.py SH010 126-149 _06f out.jpg [x,y x,y ...]        x, y: 0..1 places in the first frame (y downwards); without them a grid of the brightest detail

For every patch: mean level, and `jump` = median and largest |second difference| of the patch's mean brightness and of its brightest 2 % (0..255). A steady move gives nearly 0; twinkling
lights give a few; popping bulbs or boiling shadows give 10 and more. The page shows each patch in all frames, one row per patch.
"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import sys
from pathlib import Path

import cv2
import numpy as np

D = Path(__file__).resolve().parents[2] / "renders" / "stills"
shot, span, tag, out = sys.argv[1:5]
a, b = (int(v) for v in span.split("-"))
F = [cv2.imread(str(next(iter(D.glob(f"{shot}_f{f:04d}{tag}.*"))))) for f in range(a, b + 1)]
H, W = F[0].shape[:2]
R = max(16, W // 40)
G = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) for f in F]
if len(sys.argv) > 5:
    P = [tuple(float(v) for v in q.split(",")) for q in sys.argv[5:]]
else:
    P = []
    for gy in range(3):
        for gx in range(4):
            x0, y0 = int(W * (0.06 + 0.22 * gx)), int(H * (0.24 + 0.22 * gy))
            t = cv2.GaussianBlur(np.abs(cv2.Laplacian(G[0], cv2.CV_32F)), (0, 0), R / 2)[y0:y0 + int(H * 0.2), x0:x0 + int(W * 0.2)]
            j, i = np.unravel_index(t.argmax(), t.shape)
            P.append(((x0 + i) / W, (y0 + j) / H))
rows, worst = [], 0
for k, (x, y) in enumerate(P):
    x, y = np.clip(x * W, R, W - R - 1), np.clip(y * H, R, H - R - 1)
    m, top, row, lost = [], [], [], False
    for i, g in enumerate(G):
        if i:
            S = R + 14
            pad = cv2.copyMakeBorder(g, S, S, S, S, cv2.BORDER_REPLICATE)
            win = pad[int(y):int(y) + 2 * S, int(x):int(x) + 2 * S]
            _, v, _, loc = cv2.minMaxLoc(cv2.matchTemplate(win, old, cv2.TM_CCOEFF_NORMED))
            x, y = x + loc[0] - 14, y + loc[1] - 14
            lost |= v < 0.35
        x, y = np.clip(x, R, W - R - 1), np.clip(y, R, H - R - 1)
        old = cv2.copyMakeBorder(g, R, R, R, R, cv2.BORDER_REPLICATE)[int(y):int(y) + 2 * R, int(x):int(x) + 2 * R]
        m.append(old.mean())
        top.append(np.sort(old.ravel())[-max(1, old.size // 50):].mean())
        row.append(cv2.resize(cv2.copyMakeBorder(F[i], R, R, R, R, cv2.BORDER_REPLICATE)[int(y):int(y) + 2 * R, int(x):int(x) + 2 * R], (78, 78), interpolation=cv2.INTER_NEAREST))
    j1, j2 = (np.abs(np.diff(v, 2)) for v in (np.array(m), np.array(top)))
    worst = max(worst, np.median(j1))
    print(f"[film] patch {k:2d} at {P[k][0]:.2f},{P[k][1]:.2f}: level {np.mean(m):5.1f}  jump of the mean {np.median(j1):4.2f} / {j1.max():4.2f}, of the brightest {np.median(j2):4.2f} / {j2.max():4.2f}{'   (lost it on the way)' if lost else ''}")
    rows.append(np.concatenate(row, 1))
cv2.imwrite(str(D / "06" / out), np.concatenate(rows))
print(f"[film] worst median jump of a mean {worst:.2f}; page {D / '06' / out}")
