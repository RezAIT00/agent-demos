from core import *
import s4
cv=Cv(W,H)
s4.draw_set(cv.ctx,0.5)
a,al=cv.arr()
print(al[600,1200], al[400,1230], al[800,1300], al[850,1000], al[300,1150])
import numpy as np
print((al[300:850,900:1500]<0.9).mean())
