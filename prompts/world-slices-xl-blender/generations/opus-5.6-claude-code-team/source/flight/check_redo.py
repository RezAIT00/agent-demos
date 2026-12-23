"""Acceptance of frames that were rendered again, before they are swapped in. Puts the new frames between their old neighbours and makes the pictures to look at.
python -X utf8 flight/check_redo.py link new=renders/dustfix_png frames=25-220 [pad=6]      -> flight/work/redo_all (hard links: old neighbours + new frames), says what is missing
python -X utf8 flight/check_redo.py look new=renders/dustfix_png frames=25-220 [name=dustfix]  -> flight/work/final/<name>_{sheet,joins,oldnew}.jpg and brightness steps old/new"""
import os, sys, cv2, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); mode = sys.argv[1]; A = dict(a.split("=", 1) for a in sys.argv[2:]); a, b = map(int, A["frames"].split("-")); new, old, al = A["new"], "renders/frames_png", "flight/work/redo_all"; pad = int(A.get("pad", 6)); n = lambda d, f: f"{d}/film_{f:04d}.png"
if mode == "link":
    os.makedirs(al, exist_ok=True); miss = []
    for f in os.listdir(al): os.remove(f"{al}/{f}")
    for f in range(max(a - pad, 1), b + pad + 1):
        s = n(new if a <= f <= b else old, f)
        if os.path.exists(s): os.link(s, n(al, f))
        else: miss.append(f)
    bad = [f for f in range(max(a - pad, 1), b + pad + 1) if f not in miss and (i := cv2.imread(n(al, f), cv2.IMREAD_REDUCED_COLOR_4)) is not None and i.shape[:2] != (270, 480)]
    print("linked", len(os.listdir(al)), "| missing", miss, "| wrong size", bad); sys.exit()
def lab(i, t): cv2.putText(i, t, (8, 28), 0, .8, (0, 0, 0), 4); cv2.putText(i, t, (8, 28), 0, .8, (255, 255, 255), 2); return i
def pic(d, f, w): i = cv2.imread(n(d, f)); return np.zeros((w * 9 // 16, w, 3), np.uint8) if i is None else cv2.resize(i, (w, w * 9 // 16), interpolation=cv2.INTER_AREA)
def grid(L, c): L = L + [np.zeros_like(L[0])] * (-len(L) % c); return np.vstack([np.hstack(L[k:k + c]) for k in range(0, len(L), c)])
name = A.get("name", "redo"); O = f"flight/work/final/{name}"; m = {}
for f in range(a, b + 1):
    x, y = (cv2.imread(n(d, f), cv2.IMREAD_REDUCED_COLOR_4) for d in (new, old))
    if x is not None and y is not None: d = np.abs(x.astype(np.float32) - y).mean(2); m[f] = (x.mean() - y.mean(), d.mean(), np.percentile(d, 99.5))
print("new against old, brightness and difference (0-255):", {f: tuple(round(float(v), 1) for v in m[f]) for f in list(m)[::max(len(m) // 16, 1)]})
cv2.imwrite(O + "_sheet.jpg", grid([lab(pic(new, f, 480), str(f)) for f in range(a, b + 1, max((b - a + 1) // 28, 1))], 5), [1, 90])
cv2.imwrite(O + "_joins.jpg", np.vstack([grid([lab(pic(al, f, 640), f"{f} {'new' if a <= f <= b else 'old'}") for f in r], 4) for r in (range(a - 2, a + 2), range(b - 1, b + 3))]), [1, 92])
T = [int(x) for x in A["pairs"].split(",")] if "pairs" in A else [a, (a + b) // 2, b]
cv2.imwrite(O + "_oldnew.jpg", grid([lab(pic(d, f, 640), f"{t} {f}") for f in T for t, d in (("old", old), ("new", new))], 4), [1, 92])
print("pictures:", O + "_sheet.jpg, _joins.jpg, _oldnew.jpg")
