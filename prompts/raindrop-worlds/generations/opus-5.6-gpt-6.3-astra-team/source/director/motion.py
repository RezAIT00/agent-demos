r"""Finds dead seconds, pops and strobing. python director/motion.py --src grey [--range a-b] [--csv out]
flow = mean change between neighbouring frames (0-255, on 108 px frames); pop = a frame that differs from BOTH neighbours or a jump far above the local level; dark/bright = mean luminance"""
import sys, os, argparse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import tiles, numpy as np
from PIL import Image
a = argparse.ArgumentParser(); a.add_argument("--src", default="grey"); a.add_argument("--range", dest="rng", default="1-1800"); o = a.parse_args(); d = tiles.index(o.src); lo, hi = map(int, o.rng.split("-"))
F = [f for f in range(lo, hi+1) if f in d]
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(6) as ex: A = dict(zip(F, ex.map(lambda f: np.asarray(Image.open(d[f]).convert('RGB').resize((108, 135), Image.BOX)).astype(np.float32), F)))
D = {}
for x, y in zip(F, F[1:]):
    if y-x <= 3: D[y] = float(abs(A[y]-A[x]).mean())/(y-x)
for s in range((lo-1)//30, (hi-1)//30+1):
    fr = [f for f in F if s*30 < f <= s*30+30]
    if not fr: print("%2ds  MISSING" % s); continue
    m = [D[f] for f in fr if f in D]; lum = np.mean([A[f].mean() for f in fr]); ct = np.mean([A[f].mean(2).std() for f in fr]); sat = np.mean([(A[f].max(2)-A[f].min(2)).mean() for f in fr])
    flag = (" DEAD" if m and np.mean(m) < 1.5 else "")+(" DARK" if lum < 22 else "")+(" WASHED" if lum > 200 else "")+(" FLAT" if ct < 22 else "")
    print("%2ds %-11s motion %5.1f max %5.1f  lum %5.1f contrast %5.1f colour %5.1f%s" % (s, tiles.world(fr[0]), np.mean(m) if m else 0, max(m) if m else 0, lum, ct, sat, flag))
K = sorted(D); P = []
for i, f in enumerate(K):
    loc = [D[g] for g in K[max(0, i-4):i+5] if g != f]
    if loc and D[f] > 2.2*np.median(loc)+4: P.append((round(D[f]/(np.median(loc)+.1), 1), f))
print("JUMPS (ratio, frame):", sorted(P, reverse=True)[:25])
