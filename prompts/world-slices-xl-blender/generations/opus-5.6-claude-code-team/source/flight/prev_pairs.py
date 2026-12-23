"""The approved preview (left) beside the finished film frames (right), for the parts without stills of a country (from film 1489 on).
python -X utf8 flight/prev_pairs.py 1514-1563 [old=renders/pv9_png,renders/pv8_png] [new=renders/frames_png] [max=12]   -> flight/work/final/prev_<first>_<n>.jpg, four pairs each; prints the difference in brightness and colour"""
import os, sys, cv2, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); a, b = map(int, sys.argv[1].split("-")); A = dict(x.split("=", 1) for x in sys.argv[2:]); old, new = A.get("old", "renders/pv9_png,renders/pv8_png").split(","), A.get("new", "renders/frames_png"); M = int(A.get("max", 12)); n = lambda d, f: f"{d}/film_{f:04d}.png"
P = [(f, next((n(d, f) for d in old if os.path.exists(n(d, f))), None)) for f in range(a, b + 1)]; P = [(f, p) for f, p in P if p and os.path.exists(n(new, f))]
if len(P) > M: P = [P[i] for i in np.unique(np.linspace(0, len(P) - 1, M).round().astype(int))]
def lab(i, t): i = cv2.resize(i, (960, 540), interpolation=cv2.INTER_AREA); cv2.putText(i, t, (8, 30), 0, .9, (0, 0, 0), 5); return cv2.putText(i, t, (8, 30), 0, .9, (255, 255, 255), 2)
rows = []
for f, p in P:
    x, y = cv2.imread(p), cv2.imread(n(new, f)); rows.append(np.hstack([lab(x, f"{f} preview {p.split('/')[1]}"), lab(y, f"{f} final")])); print(f, "final minus preview, blue green red:", (y.reshape(-1, 3).mean(0) - x.reshape(-1, 3).mean(0)).round(1))
for k in range(0, len(rows), 4): q = f"flight/work/final/prev_{a}_{k // 4 + 1}.jpg"; cv2.imwrite(q, np.vstack(rows[k:k + 4]), [1, 91]); print(q)
