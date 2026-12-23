"""Two rows of pictures per frame: before | after. python flight/before_after.py old=<folder> new=<folder> frames=a-b out=<jpg>"""
import sys, cv2, numpy as np
A = dict(x.split("=", 1) for x in sys.argv[1:]); a, b = map(int, A["frames"].split("-")); r = []
for f in range(a, b + 1):
    t = []
    for d, n in ((A["old"], "before"), (A["new"], "after")): i = cv2.imread(f"{d}/film_{f:04d}.png"); x = cv2.resize(i, (960, 540), interpolation=cv2.INTER_AREA); cv2.putText(x, f"{f} {n}", (10, 34), 0, 1.1, (0, 0, 0), 5); cv2.putText(x, f"{f} {n}", (10, 34), 0, 1.1, (255, 255, 255), 2); t.append(x); l = i.reshape(-1, 3) @ np.array([.0722, .7152, .2126]); print(f, n, "mean", i.reshape(-1, 3).mean(0)[::-1].round(1), "brightness %.1f" % l.mean(), "white pixels", int((i.min(-1) > 235).sum()))
    r.append(np.hstack(t))
cv2.imwrite(A["out"], np.vstack(r), [1, 90])
