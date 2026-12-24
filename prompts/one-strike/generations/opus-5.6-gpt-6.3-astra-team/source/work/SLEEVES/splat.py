import numpy as np
from PIL import Image
D=np.load('work/SLEEVES/bend_A.npz'); W=480; ims=[]
cols=dict(body=(150,120,100),cloth=(90,110,190),splints=(230,160,60),elbow=(230,70,60),upperplates=(100,200,110))
for ax in ('side','front'):
    row=[]
    for el in (0,80,120):
        img=np.zeros((W,W,3)); zb=np.full((W,W),-9.)
        for k,c in cols.items():
            V=D[f'{el}_{k}']; V=V[V[:,0]>.12]
            if ax=='side': x,y,z=-V[:,1]*1.,V[:,2],V[:,0]; cx=.10
            else: x,y,z=V[:,0],V[:,2],-V[:,1]; cx=.32
            u=((x-cx)/.6*W+W/2).astype(int); v=(W/2-(y-1.18)/.6*W).astype(int); m=(u>1)&(u<W-2)&(v>1)&(v<W-2); u,v,z=u[m],v[m],z[m]
            for du in (0,1):
                for dv in (0,1):
                    o=np.argsort(z); uu,vv,zz=u[o]+du,v[o]+dv,z[o]; t=zz>zb[vv,uu]; uu,vv,zz=uu[t],vv[t],zz[t]; zb[vv,uu]=zz; img[vv,uu]=c
        gy,gx=np.gradient(np.where(zb<-5,np.nan,zb)); sh=np.nan_to_num(np.clip(.7-(gx*1.0+gy*1.0)*180,.15,1.4),nan=.3); row.append(np.clip(img*sh[...,None],0,255))
    ims.append(np.concatenate(row,1))
Image.fromarray(np.concatenate(ims,0).astype('uint8')).save('stills/SLEEVES/_bend.png')
