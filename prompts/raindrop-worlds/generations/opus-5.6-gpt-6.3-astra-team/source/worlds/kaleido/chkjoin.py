"""chkjoin.py <dir of my frames>: how far is my picture from eye's plate (must be < 3 at 1467-1470), and is the way there smooth"""
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw
Z = Image.open("../../plates/eye/p_1470.png").size; Z = Z if Z[0] < 500 else (270, 337)      # compare at the size of the plates
d = sys.argv[1]; L = lambda p: np.asarray(Image.open(p).convert("RGB").resize(Z, Image.BOX)).astype(float); ok = True
F = sorted(int(os.path.basename(f)[2:6]) for f in glob.glob(d+"/f_*.png")); F = [f for f in F if 1430 <= f <= 1470]
for f in F:
    D = abs(L(d+"/f_%d.png" % f)-L("../../plates/eye/p_%d.png" % f)); v = D.mean(); big = (D.max(2) > 60).mean()*100; ok &= f < 1467 or (v < 3 and big < .15); print("%d: %.2f, %.2f%% of the picture off by more than 60" % (f, v, big))      # the mean alone hides a thin ring
print("\nJOIN", "OK" if ok else "BAD")
