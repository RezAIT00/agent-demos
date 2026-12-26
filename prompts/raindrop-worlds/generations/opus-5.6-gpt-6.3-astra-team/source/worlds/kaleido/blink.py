"""blink.py <dir>: brightness of four world rings per frame. A blink = up and down again within 3 frames. Rule: after the peak a ring may lose at most 30 % of its extra light per frame"""
import sys, glob, os, numpy as np; from PIL import Image; import kl_time as T
d = sys.argv[1]; F = sorted(int(os.path.basename(f)[2:6]) for f in glob.glob(d+"/f_*.png")); R = (("amber 22-31", 22, 31), ("green 47-58", 47, 58), ("ruby 64-78", 64, 78), ("outer 90-110", 90, 110)); V = {r[0]: [] for r in R}
for f in F:
    a = np.asarray(Image.open(d+"/f_%d.png" % f).convert("L")).astype(float); H, W = a.shape; y, x = np.mgrid[0:H, 0:W]; r = np.hypot(x-W/2+.5, y-H/2+.5)*T.h(f)/(900*W/1080)
    for n, p, q in R: m = (r > p) & (r < q); V[n].append(a[m].mean() if m.any() else 0)
print("frame        "+" ".join("%5d" % f for f in F)); ok = True
for n, v in V.items():
    v = np.array(v); k = int(v.argmax()); base = v[[j for j in range(len(F)) if F[j] < 1438]].min(); b = ""
    if v[k]-base > 15:
        for i in [j for j in range(k, len(v)-1) if F[j] < F[k]+8 and F[j+1] < 1437]:
            e0, e1 = v[i]-base, v[i+1]-base
            if e0 > 12 and (e0-e1)/(F[i+1]-F[i])/e0 > .30: b = "  FALLS TOO FAST at %d" % F[i+1]; ok = False; break
    print("%-12s" % n, " ".join("%5.0f" % q for q in v), b)
print("BLINK", "none" if ok else "YES")
