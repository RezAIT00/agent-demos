"""What changes at the loop point 2221 -> 1 more than in any normal step around it, place by place (motion taken out). <python> flight/loop_spots.py [src=dir,dir..] [out=name]"""
import sys, os, cv2, numpy as np
a = dict(x.split("=", 1) for x in sys.argv[1:]); S = a.get("src", "renders/frames_png").split(","); out = a.get("out", "loop_all")
def rd(f): return next(cv2.imread(f"{s}/film_{f:04d}.png") for s in S if os.path.exists(f"{s}/film_{f:04d}.png"))
O = [2216, 2217, 2218, 2219, 2220, 2221, 1, 2, 3, 4, 5, 6]; I = {f: rd(f) for f in O}; g = lambda i: cv2.cvtColor(i, cv2.COLOR_BGR2GRAY); dis = cv2.DISOpticalFlow_create(1); Y, X = np.mgrid[0:1080, 0:1920].astype(np.float32); E = {}
for p, q in zip(O, O[1:]):
    fl = cv2.GaussianBlur(dis.calc(g(I[p]), g(I[q]), None), (0, 0), 6); w = cv2.remap(I[q], X + fl[..., 0], Y + fl[..., 1], 1, borderMode=cv2.BORDER_REPLICATE); E[(p, q)] = cv2.blur(np.abs(w.astype(np.float32) - I[p]).mean(2), (13, 13))
n = np.max([v for k, v in E.items() if k != (2221, 1)], 0); d = E[(2221, 1)] - n; m = cv2.dilate((d > 5).astype(np.uint8), np.ones((15, 15))); k, lab, st, ce = cv2.connectedComponentsWithStats(m); L = sorted(((float(np.where(lab == i, d, 0).sum() / 169), i) for i in range(1, k)), reverse=True); print("places over the normal step:", k - 1); P = []
for s, i in L[:28]:
    x, y, w, h, ar = st[i]; v = d[lab == i].max(); print(f"x {x}-{x+w} y {y}-{y+h} excess max {v:.1f} sum {s:.0f}")
    cx, cy = int(ce[i][0]), int(ce[i][1]); y0, x0 = int(np.clip(cy - 45, 0, 990)), int(np.clip(cx - 60, 0, 1800)); P.append(np.hstack([cv2.putText(cv2.resize(I[f][y0:y0 + 90, x0:x0 + 120], (300, 225), interpolation=cv2.INTER_CUBIC), f"{f}" + (f" {cx},{cy}" if f == 2220 else ""), (5, 20), 0, .6, (255, 255, 255), 2) for f in (2220, 2221, 1, 2)]))
while len(P) % 2: P.append(np.zeros_like(P[0]))
for j in range(0, len(P), 14): R = P[j:j + 14]; cv2.imwrite(f"flight/work/final/{out}_{j//14}.jpg", np.hstack([np.vstack(R[::2]), np.vstack(R[1::2])]), [1, 92])
v = cv2.applyColorMap(np.clip(d * 8, 0, 255).astype(np.uint8), 11); cv2.imwrite(f"flight/work/final/{out}_map.jpg", cv2.addWeighted(I[1], .4, v, .8, 0), [1, 90])
