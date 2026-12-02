import numpy as np, cv2
from core import *
import faces
L = Layer(); L.c.clear(C('#6b4a8f'))
faces.face(L.c, 'ren', 480, 470, 0.75, t=0.3, glow=0.6, mouth='grit', anger=1.0)
faces.face(L.c, 'vael', 1440, 470, 0.75, mirror=True, t=0.3, glow=0.3, mouth='closed', anger=0.5)
cv2.imwrite('../tmp/faces.png', cv2.cvtColor(L.arr, cv2.COLOR_RGBA2BGR))
L2 = Layer(); L2.c.clear(C('#3a0610'))
faces.ren_fist(L2.c, 960, 540, 0.9, t=0.2, torn=0.5)
faces.gauntlet(L2.c, 960, 540, 0.9, t=0.2, cracks=0.6)
cv2.imwrite('../tmp/fists.png', cv2.cvtColor(L2.arr, cv2.COLOR_RGBA2BGR))
L3 = Layer(); L3.c.clear(C('#f2c8ac'))
faces.eye(L3.c, 960, 560, 1500, 1100, far=False, glow=0.7, detail=True, fire=0.8, t=0.4)
cv2.imwrite('../tmp/eye.png', cv2.cvtColor(L3.arr, cv2.COLOR_RGBA2BGR))
