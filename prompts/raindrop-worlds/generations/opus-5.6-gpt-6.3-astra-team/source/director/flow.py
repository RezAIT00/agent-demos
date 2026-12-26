r"""runs a set of pictures smoothly? python director/flow.py <dir> <prefix> <lo> <hi> [step]   brightness, frame-to-frame change, and frames that stand out from BOTH neighbours (flash, dark or odd single frame)"""
import sys, os; import numpy as np; from PIL import Image
d, p, lo, hi = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); F = [f for f in range(lo, hi+1) if os.path.exists(f"{d}/{p}_{f:04d}.png")]; miss = hi-lo+1-len(F)
L = {f: np.asarray(Image.open(f"{d}/{p}_{f:04d}.png").convert("RGB").resize((216, 270), Image.BOX), np.float32) for f in F}; out = []
for f in F:
    if f-1 in L and f+1 in L:
        a, b, c = L[f-1], L[f], L[f+1]; mid = np.abs(b-(a+c)/2).mean(); base = np.abs(c-a).mean()/2+.3; br = abs(b.mean()-(a.mean()+c.mean())/2)
        if mid > 1.9*base or br > 2.5: out.append("%d odd %.2f x, brightness %+.1f" % (f, mid/base, b.mean()-(a.mean()+c.mean())/2))
S = [np.abs(L[f+1]-L[f]).mean() for f in F if f+1 in L]
print("%s %d-%d: %d frames, %d missing, brightness %.0f..%.0f, step median %.1f max %.1f, ODD: %s" % (p, lo, hi, len(F), miss, min(x.mean() for x in L.values()), max(x.mean() for x in L.values()), np.median(S) if S else 0, max(S) if S else 0, out or "none"))
