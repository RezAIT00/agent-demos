r"""are two sets of pictures the same? python director/same.py <dirA> <dirB> <frame,frame,...> [prefixA=f] [prefixB=prefixA]   blurred 6 px (noise does not count); prints mean, share of pixels > 6/255, strongest spot"""
import sys, os; import numpy as np; from PIL import Image, ImageFilter
A, B, F = sys.argv[1:4]; pa = sys.argv[4] if len(sys.argv) > 4 else "f"; pb = sys.argv[5] if len(sys.argv) > 5 else pa
q = lambda p: np.asarray(Image.open(p).convert("RGB").filter(ImageFilter.GaussianBlur(6)), np.float32)
for f in (int(x) for x in F.split(",")):
    a, b = os.path.join(A, f"{pa}_{f:04d}.png"), os.path.join(B, f"{pb}_{f:04d}.png")
    if not (os.path.exists(a) and os.path.exists(b)): print(f, "MISSING", a if not os.path.exists(a) else b); continue
    X, Y = q(a), q(b)
    if X.shape != Y.shape: print(f, "SIZE", X.shape, Y.shape); continue
    d = np.abs(X-Y).max(2); y, x = np.unravel_index(d.argmax(), d.shape); print("%d %s mean %.2f share>6 %.2f%% strongest %.0f at %d,%d" % (f, "SAME" if d.mean() < .8 and (d > 6).mean() < .01 else "DIFFERENT", d.mean(), (d > 6).mean()*100, d.max(), x, y))
