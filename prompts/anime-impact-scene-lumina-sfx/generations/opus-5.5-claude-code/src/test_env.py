import sys, time
import numpy as np, cv2
from core import *
import env, rig
t0=time.time()
cam = Cam((48, 10, 70), (-10, -6, -20), 42)
img = env.sky(cam)
lay = from_float(img)
c = lay.c
env.sky_clouds(c, cam)
env.peaks(c, cam)
env.cloud_floor(c, cam)
t1=time.time()
W_ = env.World()
items = env.cloud_items(cam) + W_.items(cam)
for d, fn in sorted(items, key=lambda q: -q[0]): fn(c)
t2=time.time()
t3=time.time()
print('sky', t1-t0, 'sea', t2-t1, 'world', t3-t2)
cv2.imwrite('../tmp/env_test.png', cv2.cvtColor(lay.arr, cv2.COLOR_RGBA2BGR))
