import sys
import numpy as np, cv2
from core import *
import rig, chars
from chars import *

lay = Layer(); lay.c.clear(C('#7d87b8'))
light = rig.Light(key=(-0.5, 0.6, 0.6), rims=[((0.8, 0.3, -0.6), (1.0, 0.8, 0.5), 1.2, 0.7)])
poses = [('IDLE', IDLE), ('STANCE', STANCE), ('CROUCH', CROUCH), ('DASH_A', DASH_A), ('AIR', AIR_WIND), ('PUNCH', PUNCH), ('BLOWN', BLOWN)]
for i, (nm, p) in enumerate(poses):
    for j, (ch, yaw) in enumerate([(REN, YAW_REN), (VAEL, YAW_VAEL)]):
        sub = Layer(274, 540); sub.c.clear(C('#7d87b8'))
        pose = with_root(p, (0, 0, 0), yaw)
        cam = Cam((0.0, 1.1, 4.6), (0, 0.95, 0), 40, w=274, h=540)
        wind = (-6 if ch is REN else 6, 1, 0)
        fn = lambda t, pose=pose: pose
        cl = simulate(ch, fn, 0.0, 0.5, lambda t, w=wind: w)
        cloth = cl[max(cl)]
        items, J = char_items(ch, pose, rig.Ctx(cam, light), cloth=cloth, wind=wind, t=0.3)
        rig.render_items(sub.c, items)
        lay.arr[j*540:(j+1)*540, i*274:(i+1)*274] = sub.arr
cv2.imwrite('../tmp/poses.png', cv2.cvtColor(lay.arr, cv2.COLOR_RGBA2BGR))
