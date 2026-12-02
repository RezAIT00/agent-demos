import sys, time
import numpy as np
import cv2
from core import *
import rig

out = sys.argv[1] if len(sys.argv) > 1 else '../tmp/rig_test.png'
lay = Layer()
lay.c.clear(C('#7d87b8'))
light = rig.Light(key=(-0.5, 0.6, 0.6), rims=[((0.8, 0.3, -0.6), (1.0, 0.8, 0.5), 2.5, 0.9)])
stance_r = rig.P(hip=(0, 0.86, 0), pel=(0.1, 0.3, 0), spine=(0.2, -0.3, 0), neck=(-0.15, 0.1, 0),
                 hl=(-0.05, 1.32, 0.4), hr=(0.22, 1.05, -0.05), fl=(-0.14, 0.075, 0.38), fr=(0.2, 0.075, -0.38),
                 tl=(0, -0.3, 1), tr=(0.4, -0.3, 1), kl=(-0.2, 0, 1), kr=(0.3, 0, 1), brow=1.0)
t0 = time.time()
for i, yaw in enumerate([0.0, 0.9, 1.6, 2.6]):
    for j, ch in enumerate([rig.REN, rig.VAEL]):
        x = -5.4 + i * 3.0 + j * 1.2
        pose = dict(stance_r)
        pose['root'] = (x, 0, 0)
        pose['yaw'] = yaw
        cam = Cam((0, 1.3, 9.5), (0, 1.0, 0), 50)
        J = rig.solve(ch, pose)
        ctx = rig.Ctx(cam, light)
        items = rig.build(ch, J, pose, ctx)
        rig.render_items(lay.c, items)
print('t', time.time() - t0)
cv2.imwrite(out, cv2.cvtColor(lay.arr, cv2.COLOR_RGBA2BGR))
