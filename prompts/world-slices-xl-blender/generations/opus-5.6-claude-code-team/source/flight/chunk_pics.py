"""For looking at one finished chunk: every n-th frame large, and all steps of the whole picture's colour over 6.  python flight/chunk_pics.py 1323-1386 [n=4]  -> flight/work/final/every_<first>_<k>.jpg (15 frames each)"""
import sys, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
a, b = map(int, sys.argv[1].split("-")); n = int(dict(x.split("=") for x in sys.argv[2:]).get("n", 4)); fs = list(range(max(1, a - 4), b + 1))
with ThreadPoolExecutor(6) as ex: im = dict(zip(fs, ex.map(lambda f: cv2.resize(cv2.imread(f"renders/frames_png/film_{f:04d}.png"), (800, 450), interpolation=cv2.INTER_AREA), fs)))
m = {f: im[f].reshape(-1, 3).mean(0)[::-1] for f in fs}; w = {f: int((im[f].min(-1) > 235).sum()) for f in fs}
for x, y in zip(fs, fs[1:]):
    d = m[y] - m[x]
    if abs(d).max() > 6: print("STEP", x, y, d.round(1))
print("most pure white (of 360000):", sorted(((v, f) for f, v in w.items()), reverse=True)[:5]); pick = list(range(a, b + 1, n))
for k in range(0, len(pick), 15):
    t = []
    for f in pick[k:k + 15]: x = im[f].copy(); cv2.putText(x, str(f), (8, 30), 0, 1, (0, 0, 0), 5); cv2.putText(x, str(f), (8, 30), 0, 1, (255, 255, 255), 2); t.append(x)
    while len(t) % 3: t.append(np.zeros_like(t[0]))
    p = f"flight/work/final/every_{a}_{k // 15}.jpg"; cv2.imwrite(p, np.vstack([np.hstack(t[i:i + 3]) for i in range(0, len(t), 3)]), [1, 90]); print(p)
