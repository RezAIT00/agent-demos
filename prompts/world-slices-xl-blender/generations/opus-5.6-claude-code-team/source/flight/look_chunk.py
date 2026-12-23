"""One finished chunk, everything to look at in one go: python -X utf8 flight/look_chunk.py 265-321
flags of the flicker test cut out at full size (3 frames each, worst first, at most 9) -> flight/work/final/look_<first>.jpg"""
import re, sys, os, cv2, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); a, b = map(int, sys.argv[1].split("-")); src = "renders/frames_png"
T = open("flight/work/render/LIST.txt", encoding="utf8").read().split("\n"); k = [i for i, l in enumerate(T) if re.match(rf"\d+-{b}:", l)]; L = []
for l in T[k[0] + 1:] if k else []:
    if re.match(r"\d+-\d+:", l): break
    m = re.search(r"(\w+) (\d+)(?:->(\d+))?: .* at (\d+),(\d+) of 640", l); t = re.search(r"(\d+) times", l)
    if m: L.append((int(t[1]) if t else 0, int(m[2]), int(m[4]), int(m[5]), l.strip()))
    elif l.strip(): print("OTHER", l.strip())
rows = []
for w, f, x, y, l in sorted(L, reverse=True)[:9]:
    r = []
    for g in (f - 1, f, f + 1, f + 2):
        i = cv2.imread(f"{src}/film_{g:04d}.png")
        if i is None: i = np.zeros((1080, 1920, 3), np.uint8)
        X, Y = x * 3, y * 3; x0, y0 = min(max(X - 300, 0), 1320), min(max(Y - 170, 0), 740); c = i[y0:y0 + 340, x0:x0 + 600].copy(); cv2.rectangle(c, (X - x0 - 48, Y - y0 - 48), (X - x0 + 48, Y - y0 + 48), (0, 255, 255), 1); cv2.putText(c, str(g), (8, 30), 0, 1, (0, 0, 0), 4); cv2.putText(c, str(g), (8, 30), 0, 1, (255, 255, 255), 2); r.append(c)
    rows.append(np.hstack(r)); print("ROW", len(rows), l)
if rows: cv2.imwrite(f"flight/work/final/look_{a:04d}.jpg", np.vstack(rows), [1, 90]); print(f"flight/work/final/look_{a:04d}.jpg")
else: print("no flags")
