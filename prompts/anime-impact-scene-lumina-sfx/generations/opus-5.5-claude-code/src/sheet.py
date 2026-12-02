"""contact sheet of PNG frames: python sheet.py dir out.png [cols] [width] [filter_prefix]"""
import sys, os, glob
import cv2
import numpy as np

d = sys.argv[1]
out = sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
wd = int(sys.argv[4]) if len(sys.argv) > 4 else 480
sel = sys.argv[5].split(',') if len(sys.argv) > 5 else None
files = sorted(glob.glob(os.path.join(d, 'f*.png')))
if sel:
    files = [f for f in files if int(os.path.basename(f)[1:5]) in set(int(s) for s in sel)]
ims = []
for f in files:
    im = cv2.imread(f)
    h = int(im.shape[0] * wd / im.shape[1])
    im = cv2.resize(im, (wd, h), interpolation=cv2.INTER_AREA)
    cv2.putText(im, os.path.basename(f)[1:5], (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
    ims.append(im)
rows = []
for i in range(0, len(ims), cols):
    r = ims[i:i + cols]
    while len(r) < cols:
        r.append(np.zeros_like(ims[0]))
    rows.append(np.concatenate(r, 1))
cv2.imwrite(out, np.concatenate(rows, 0))
print(len(ims))
