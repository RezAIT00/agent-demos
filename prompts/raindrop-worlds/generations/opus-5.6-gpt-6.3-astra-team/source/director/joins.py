r"""Numeric join check. python director/joins.py --src grey,r0x [--plates plates|final/plates]
old-vs-plate at X-4..X-1 must be < 3 (exact picture); step = change plate X-1 -> new frame X compared with the usual frame-to-frame change around it (ratio near 1 = no jump); drop = join of brightness/colour"""
import sys, os, argparse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import tiles, numpy as np
from PIL import Image
a = argparse.ArgumentParser(); a.add_argument("--src", default="grey"); a.add_argument("--plates", default="plates"); o = a.parse_args(); d = tiles.index(o.src)
L = lambda p: np.asarray(Image.open(p).convert("RGB").resize((108, 135), Image.BOX)).astype(float)
from scipy import ndimage as nd
def far(a, b, lim=30, warn=0.2):
    """The mean hides thin things (kaleido's gold ring in the pupil, 25.12.). Share of pixels far off although one pixel of shift is allowed, at half size; '!!' = look at it."""
    if Image.open(a).size != Image.open(b).size: return "(far n/a: render the frame at full size)"   # a half-size render samples fine lights differently: 1.7 % on a clean join
    A, B = (np.asarray(Image.open(p).convert("RGB").resize((540, 675), Image.BOX)).astype(np.int16) for p in (a, b)); m = np.full(A.shape[:2], 999, np.int16)
    for y in (-1, 0, 1):
        for x in (-1, 0, 1): m = np.minimum(m, abs(A-np.roll(B, (y, x), (0, 1))).max(2))
    k = m[2:-2, 2:-2] > lim; q = k.mean()*100; l, c = nd.label(nd.binary_dilation(k)); s = max(nd.sum(k, l, range(1, c+1))) if c else 0
    return "(far %.2f%% piece %d%s)" % (q, s, " !!" if s > 25 or q > warn else "")   # measured 25.12. 11:13: clean joins 0.06-0.07 %, biggest connected piece 5-8 px; kaleido's gold ring 0.55-0.63 %, piece 2000 px; a drawn 1 px ring of radius 20: piece 68 px
for X in (136, 421, 691, 961, 1261, 1471, 1801):
    new = tiles.world((X-1) % 1800+1); P = lambda f: f"{tiles.ROOT}/{o.plates}/{new}/p_{f:04d}.png"; ov = []
    for f in range(X-6, X):
        if f in d and os.path.exists(P(f)): ov.append("%d:%.1f" % (f-X, abs(L(d[f])-L(P(f))).mean()) + far(d[f], P(f)))
    r = "old-vs-plate "+" ".join(ov) if ov else "no old frames / plates"
    g = (X-1) % 1800+1
    if os.path.exists(P(X-1)) and g in d:
        st = abs(L(P(X-1))-L(d[g])).mean(); k = X-1; pr = abs(L(P(X-2))-L(P(X-1))).mean(); r += " | step into X %.1f, step before %.1f, ratio %.2f, mean colour jump %s" % (st, pr, st/(pr+.1), np.round(L(d[g]).mean((0, 1))-L(P(X-1)).mean((0, 1)), 1))
    print("X=%d -> %-10s %s" % (X, new, r))
