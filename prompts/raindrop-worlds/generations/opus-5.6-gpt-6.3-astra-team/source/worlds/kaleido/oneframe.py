"""oneframe.py <dir> <first> <last>: areas that exist in ONE frame only (much brighter / darker than everything within 6 px in both neighbours)."""
import sys, numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ThreadPoolExecutor
d, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
def load(f):
    im = Image.open(f"{d}/f_{f}.png").convert("L"); g = lambda i: np.asarray(i, np.int16)
    return g(im.filter(ImageFilter.MedianFilter(3))), g(im.filter(ImageFilter.MaxFilter(13))), g(im.filter(ImageFilter.MinFilter(13)))
with ThreadPoolExecutor(6) as ex: F = dict(zip(range(a, b+1), ex.map(load, range(a, b+1))))
R = []
for f in range(a+1, b):
    m = F[f][0]; hi = (m-np.maximum(F[f-1][1], F[f+1][1])) > 45; lo = (np.minimum(F[f-1][2], F[f+1][2])-m) > 45
    for n, k in (("bright", hi), ("dark", lo)):
        s = 100*k.mean()
        if s > .02: y, x = np.nonzero(k); R.append((s, f, n, 100*x.min()//m.shape[1], 100*x.max()//m.shape[1], 100*y.min()//m.shape[0], 100*y.max()//m.shape[0]))
for s, f, n, x0, x1, y0, y1 in sorted(R, reverse=True)[:25]: print(f"{f} {n:6s} {s:.2f} %  x {x0}-{x1} %  y {y0}-{y1} %")
print(len(R), "findings")
