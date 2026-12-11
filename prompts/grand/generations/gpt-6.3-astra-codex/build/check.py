import cv2,numpy as np
from pathlib import Path
images=[]
for i in range(200):
 t=i/4
 a=cv2.imread('build/f%g.png'%t)
 if a is None:continue
 hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV)
 h,s,v=cv2.split(hsv)
 freq=np.bincount(h[(s>=90)&(v>=64)]//15,minlength=12)
 bins=sum(freq>=freq.sum()*.03)
 if bins<(4 if t<5 else 3) or v.mean()/255 < (.3 if t<5 else .13):print(t,bins,round(v.mean()/255,2),freq)
 b=cv2.resize(a,(144,180),interpolation=cv2.INTER_AREA)
 cv2.putText(b,'%g'%t,(3,170),0,.4,(240,255,255))
 images.append(b)
for p in range(4):
 if len(images)>=50*(p+1):cv2.imwrite('build/s%d.jpg'%p,np.vstack([np.hstack(images[i:i+10]) for i in range(50*p,50*p+50,10)]))
