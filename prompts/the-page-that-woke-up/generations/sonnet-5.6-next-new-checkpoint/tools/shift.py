import sys, numpy as np
from PIL import Image
a=np.asarray(Image.open('tmp/shots/t00.00.png').convert('L'),float); b=np.asarray(Image.open('tmp/shots/t01.00.png').convert('L'),float)
def best(x,y,w,h):
    pa=a[y:y+h,x:x+w]; res=[]
    for dy in range(-2,3):
        for dx in range(-2,3):
            res.append((round(float(np.abs(pa-b[y+dy:y+dy+h,x+dx:x+dx+w]).mean()),2),dx,dy))
    return sorted(res)[:2]
S=1.44
for name,box in [('pill',(888,155,240,16)),('sub1',(678,424,640,24)),('sub2',(830,458,340,24)),('start',(838,535,100,18)),('how',(1030,535,130,18)),('loved',(918,605,300,18)),('t',(852,225,36,68)),('cookie_edge',(575,1025,30,20))]:
    x,y,w,h=[int(v*S) for v in box]
    print(name,best(x,y,w,h))
