import sys, os
import numpy as np, cv2
from core import *
def sheet(paths, out, cols=2, scale=0.5):
    ims = [cv2.imread(p) for p in paths]
    ims = [cv2.resize(i, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) for i in ims]
    rows = []
    for r in range(0, len(ims), cols):
        row = ims[r:r+cols]
        while len(row) < cols: row.append(np.zeros_like(ims[0]))
        rows.append(np.concatenate(row, 1))
    cv2.imwrite(out, np.concatenate(rows, 0))
if __name__ == '__main__':
    out = sys.argv[1]; paths = sys.argv[2:]
    sheet(paths, out)
