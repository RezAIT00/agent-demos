import cv2, numpy as np, os
def rd(f, new): p = f"flight/work/loop2/film_{f:04d}.png"; return cv2.imread(p if new and os.path.exists(p) else f"renders/frames_png/film_{f:04d}.png")
for nm, L in (("a", [(1540, 775, 110, 90)]), ("b", [(430, 890, 60, 80), (1458, 830, 60, 70)]), ("c", [(850, 750, 100, 35)])):
    rows = []; T = (2207, 2211, 2214, 2217, 2219, 2220, 2221, 1, 2)
    for cx, cy, w, h in L:
        for k in (0, 1): s = 420 / (2 * w); rows.append(np.hstack([cv2.putText(cv2.resize(rd(f, k)[cy - h:cy + h, cx - w:cx + w], (420, int(2 * h * s)), interpolation=cv2.INTER_CUBIC), f"{f} {'new' if k else 'old'}", (6, 22), 0, .7, (255, 255, 255), 2) for f in T]))
    cv2.imwrite(f"flight/work/final/loop2_{nm}.jpg", np.vstack(rows), [1, 92])
