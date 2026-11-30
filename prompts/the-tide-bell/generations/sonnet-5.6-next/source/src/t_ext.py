import time
from core import *
import ext
t0=time.time()
cam=ext.make_cam()
# sky
cv=Cv(W,H); cv.set_rgb(ext.sky_underpaint()); ctx=cv.ctx; rs=RS(1)
und=ext.sky_underpaint()
nz=fbm(H,W,3,cell=200)
def cf(xs,ys):
    ix=np.clip(xs.astype(int),0,W-1); iy=np.clip(ys.astype(int),0,H-1)
    return und[iy,ix]*(1+0.05*nz[iy,ix][:,None])
paint_field(ctx,(0,0,W,ext.HORIZON+10),cf,rs,angle=-2,bw=80,blen=300,alpha=0.55,dry=0.05,density=1.2)
paint_field(ctx,(0,0,W,ext.HORIZON+10),cf,rs,angle=-1,bw=26,blen=160,alpha=0.4,dry=0.2,density=1.0)
sky=cv.rgb()
print('sky',time.time()-t0)
mimg,mmask,n=ext.moon_image()
x0=int(ext.MOON[0]-n/2); y0=int(ext.MOON[1]-n/2)
sky[y0:y0+n,x0:x0+n]=sky[y0:y0+n,x0:x0+n]*(1-mmask[...,None])+mimg*mmask[...,None]
cv=Cv(W,H); cv.set_rgb(sky)
ext.draw_stars(cv.ctx,RS(9))
ext.clouds(cv.ctx,RS(10))
sky=cv.rgb()
print('moon+stars',time.time()-t0)
# sea
su=ext.sea_underpaint(cam)
cv=Cv(W,H); cv.set_rgb(su); ctx=cv.ctx
nz2=fbm(H,W,4,cell=120)
def cs(xs,ys):
    ix=np.clip(xs.astype(int),0,W-1); iy=np.clip(ys.astype(int),0,H-1)
    return su[iy,ix]*(1+0.06*nz2[iy,ix][:,None])
rs=RS(2)
for (y0_,y1_,bw,bl) in ((ext.HORIZON-3,ext.HORIZON+60,7,90),(ext.HORIZON+40,ext.HORIZON+160,14,140),(ext.HORIZON+140,H,34,240)):
    paint_field(ctx,(0,y0_,W,y1_),cs,rs,angle=0,bw=bw,blen=bl,alpha=0.5,dry=0.1,density=1.2)
sea=cv.rgb()
print('sea',time.time()-t0)
tcv,T,vis=ext.paint_tower(cam)
trgb,ta=tcv.arr()
print('tower',time.time()-t0, vis)
img=sky.copy()
m=smoothstep(ext.HORIZON-2,ext.HORIZON+3,np.arange(H))[:,None,None]
img=img*(1-m)+sea*m
img=over(img,trgb,ta)
img=gouache_finish(img)
cv2.imwrite('../work/t_ext.png',cv2.cvtColor(u8(finish(img,3)),cv2.COLOR_RGB2BGR))
print('done',time.time()-t0)
