import sys
import numpy as np, cv2
from core import *
import rig
out = sys.argv[1] if len(sys.argv) > 1 else '../tmp/rig_test2.png'
lay = Layer(); lay.c.clear(C('#7d87b8'))
light = rig.Light(key=(-0.5, 0.6, 0.6), rims=[((0.8, 0.3, -0.6), (1.0, 0.8, 0.5), 2.5, 0.9)])
stance = rig.P(hip=(0, 0.86, 0), pel=(0.1, 0.3, 0), spine=(0.2, -0.3, 0), neck=(-0.15, 0.1, 0),
                 hl=(-0.05, 1.25, 0.45), hr=(0.22, 1.02, -0.05), fl=(-0.14, 0.075, 0.38), fr=(0.2, 0.075, -0.38),
                 tl=(0, -0.3, 1), tr=(0.4, -0.3, 1), kl=(-0.2, 0, 1), kr=(0.3, 0, 1), brow=1.0, mouth=0.0)
for i, (yaw, ch) in enumerate([(0.5, rig.REN), (-0.6, rig.VAEL), (1.57, rig.REN), (3.0, rig.VAEL)]):
    sub = Layer(960, 1080); sub.c.clear(C('#7d87b8'))
    pose = dict(stance); pose['yaw'] = yaw
    cam = Cam((0, 1.25, 3.2), (0, 1.0, 0), 45, w=960, h=1080)
    J = rig.solve(ch, pose)
    items = rig.build(ch, J, pose, rig.Ctx(cam, light))
    rig.render_items(sub.c, items)
    small = cv2.resize(sub.arr, (480, 540), interpolation=cv2.INTER_AREA)
    lay.arr[0:540, i*480:(i+1)*480] = small
# head close
for i,(yaw, ch) in enumerate([(0.35, rig.REN), (-0.35, rig.VAEL)]):
    sub = Layer(960, 540); sub.c.clear(C('#7d87b8'))
    pose = dict(stance); pose['yaw'] = yaw; pose['neck']=(0,0,0); pose['spine']=(0,0,0); pose['pel']=(0,0,0)
    J = rig.solve(ch, pose)
    hc = J['head']
    cam = Cam(hc + np.array([0, 0.02, 0.9]), hc + np.array([0,-0.05,0]), 30, w=960, h=540)
    rig.render_items(sub.c, rig.build(ch, J, pose, rig.Ctx(cam, light)))
    lay.arr[540:1080, i*960:(i+1)*960] = sub.arr
cv2.imwrite(out, cv2.cvtColor(lay.arr, cv2.COLOR_RGBA2BGR))
