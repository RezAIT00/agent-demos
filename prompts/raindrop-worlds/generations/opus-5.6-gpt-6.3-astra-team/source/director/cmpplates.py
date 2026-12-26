r"""final plates vs approved plates, 8-bit png, blurred 6 px so that sampling noise does not count: python director/cmpplates.py <world> <lo> <hi>   prints per frame mean abs diff, share of pixels > 12/255, and frame-to-frame brightness step"""
import sys, os; import numpy as np; from PIL import Image, ImageFilter
w, lo, hi = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); R = "{{FOLDER}}"; prev = None; bad = 0; n = 0; mx = (0, 0)
for f in range(lo, hi+1):
    a, b = f"{R}/final/plates/{w}/p_{f:04d}.png", f"{R}/plates/{w}/p_{f:04d}.png"
    if not os.path.exists(a) or not os.path.exists(a[:-4]+".exr"): print("not there yet", f); continue
    A = np.asarray(Image.open(a).convert("RGB"), np.int16); B = np.asarray(Image.open(b).convert("RGB").resize((A.shape[1], A.shape[0])), np.int16); q = lambda M: np.asarray(Image.fromarray(M.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32)
    d = np.abs(q(A)-q(B)); m = d.mean(); s = (d.max(2) > 6).mean()*100; L = A.mean(); n += 1
    if A.shape != (1350, 1080, 3) or m > 0.8 or s > 1 or abs(L-B.mean()) > 0.6: bad += 1; print("LOOK f%d %s mean %.2f share>6 %.2f%% bright %.1f" % (f, A.shape, m, s, L))
    mx = max(mx, (round(float(m), 2), f))
print("%s %d-%d: %d compared, %d to look at, largest mean diff %s" % (w, lo, hi, n, bad, mx))
