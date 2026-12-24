import cv2,numpy as np
F=range(6,26)
for f in F:
    a=cv2.imread(f'render/graded/S08/{f:04d}.png').astype(float)
    r=lambda x,y,w,h: a[y:y+h,x:x+w]
    d=r(1600,520,250,380); s=r(60,520,250,380); b=r(560,300,300,500)
    print(f, 'demon face BGR',*[round(v) for v in d.mean((0,1))],'| A face',*[round(v) for v in s.mean((0,1))],'| backdrop',round(b.mean(),1),'| whole',round(a.mean(),1))
