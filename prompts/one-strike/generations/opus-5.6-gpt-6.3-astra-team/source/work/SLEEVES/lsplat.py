import numpy as np, sys
from PIL import Image, ImageDraw
w,p=sys.argv[1:3]; D=np.load(f'work/SLEEVES/lump_{w}_{p}.npz'); f=1 if w=='A' else -1; W=560; ims=[]
pal=[('SLEEVES_%s_cloth'%w,(80,110,220)),('SLEEVES_%s_sode'%w,(220,80,60)),('mail',(60,200,220)),('links',(60,200,220)),('SLEEVES',(230,170,60)),('CLOTH',(90,220,90)),('CUI',(170,90,200)),('BODY',(200,170,140)),('KAB',(120,120,120)),('HAIR',(60,60,60))]
for side in 'LR':
    s=D['S_'+side][0]; sg=(1 if side=='L' else -1)*f
    for d in ([.9*f,.45*sg,.1],[.2*f,1*sg,.1],[.6*f,.3*sg,.75]):
        d=np.array(d)/np.linalg.norm(d); r=np.cross([0,0,1.],d); r/=np.linalg.norm(r); u=np.cross(d,r); img=np.zeros((W,W,3)); zb=np.full((W,W),-9.)
        for k in D.files:
            if not k.startswith(side+'|') or 'HAIR' in k: continue
            c=next((c for q,c in pal if q in k),(140,140,140)); v=D[k]-s; x=((v@r)/.5*W+W/2).astype(int); y=(W/2-(v@u)/.5*W).astype(int); z=v@d
            for a in (0,1):
                for b in (0,1):
                    X,Y=x+a,y+b; m=(X>0)&(X<W)&(Y>0)&(Y<W); X,Y,Z=X[m],Y[m],z[m]; o=np.argsort(Z); X,Y,Z=X[o],Y[o],Z[o]; t=Z>zb[Y,X]; zb[Y[t],X[t]]=Z[t]; img[Y[t],X[t]]=c
        gy,gx=np.gradient(np.where(zb<-5,np.nan,zb)); sh=np.nan_to_num(np.clip(.75-(gx+gy)*140,.2,1.5),nan=.35); ims.append(np.clip(img*sh[...,None],0,255))
Image.fromarray(np.concatenate([np.concatenate(ims[:3],1),np.concatenate(ims[3:],1)]).astype('uint8')).save(f'stills/SLEEVES/_lump_{w}_{p}.png')
