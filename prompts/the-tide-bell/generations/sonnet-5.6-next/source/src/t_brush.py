import time, sys
from core import *
t0=time.time()
cv=Cv(W,H,fill=(0.04,0.12,0.16)); ctx=cv.ctx; rs=RS(5)
nz=fbm(H,W,3,cell=200)
# sky gradient
sky=grad_sampler([(0,C('#07131f')),(0.5,C('#12394a')),(1.0,C('#2f6b7a'))], lambda x,y: y/ (H*0.62))
paint_field(ctx,(0,0,W,int(H*0.62)),noisy(sky,nz,0.05),rs,angle=-2,bw=70,blen=300,alpha=0.9,dry=0.15)
sea=grad_sampler([(0,C('#1d5560')),(1,C('#06202b'))], lambda x,y:(y-H*0.62)/(H*0.38))
paint_field(ctx,(0,int(H*0.6),W,H),noisy(sea,nz,0.06),rs,angle=0,bw=30,blen=220,alpha=0.9,dry=0.2)
print(time.time()-t0)
img=cv.rgb(); img=gouache_finish(img)
out=finish(img,1)
cv2.imwrite('../work/t_brush.png',cv2.cvtColor(u8(out),cv2.COLOR_RGB2BGR))
cv2.imwrite('../work/t_brush_crop.png',cv2.cvtColor(u8(out[600:900,800:1400]),cv2.COLOR_RGB2BGR))
print(time.time()-t0)
