"""light that goes up and down every frame: strobe.py <folder> a b ; reports 2-frame swings of the mean and steps over 3 %"""
import sys, numpy as np, cv2
d, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); m = np.array([cv2.imread("%s/f_%04d.png" % (d, f)).mean() for f in range(a, b+1)]); st = np.diff(m)/m[:-1]*100
z = [(a+i+1, round(float(st[i]), 1), round(float(st[i+1]), 1)) for i in range(len(st)-1) if st[i]*st[i+1] < 0 and min(abs(st[i]), abs(st[i+1])) > 2.5]
print("LIGHT", " ".join("%d:%.0f" % (a+i, v) for i, v in enumerate(m))); print("STROBE up-and-down over 2.5 %%: %d %s" % (len(z), z)); print("STEPS over 3 %:", [(a+i+1, round(float(v), 1)) for i, v in enumerate(st) if abs(v) > 3])
