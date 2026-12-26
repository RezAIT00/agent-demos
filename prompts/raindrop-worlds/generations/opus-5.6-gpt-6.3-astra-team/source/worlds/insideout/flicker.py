"""python flicker.py dir : mean change between neighbouring frames (0-255). Calm fast flight = 10-25, TV noise = 35-50"""
import sys, glob, numpy as np
from PIL import Image
F = sorted(glob.glob(sys.argv[1]+"/f_*.png")); A = [np.asarray(Image.open(f).convert("RGB"), float) for f in F]
D = [(F[i+1][-8:-4], np.abs(A[i+1]-A[i]).mean()) for i in range(len(A)-1) if int(F[i+1][-8:-4])-int(F[i][-8:-4]) == 1]
print(" ".join("%s:%.0f" % x for x in D)); print("mean %.1f max %.1f" % (np.mean([x for _, x in D]), max(x for _, x in D))) if D else None
