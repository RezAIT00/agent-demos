"""python tools/join.py <folder>: my last frames against kaleido's plates (X-6..X-1), mean AND share of pixels far off with one pixel of shift allowed (> .05 % = look)"""
import sys, os, numpy as np
from PIL import Image
d = sys.argv[1]; P = "{{FOLDER}}/plates/kaleido/p_%04d.png"
for f in range(1253, 1261):
    p = os.path.join(d, "f_%04d.png" % f)
    if not os.path.exists(p): continue
    A, B = (np.asarray(Image.open(q).convert("RGB").resize((540, 675), Image.BOX)).astype(np.int16) for q in (p, P % f)); m = np.full(A.shape[:2], 999, np.int16)
    for y in (-1, 0, 1):
        for x in (-1, 0, 1): m = np.minimum(m, abs(A-np.roll(B, (y, x), (0, 1))).max(2))
    print("JOIN %d (X%d): mean %.2f, far off %.2f%%" % (f, f-1261, abs(A-B).mean(), (m[2:-2, 2:-2] > 30).mean()*100))
