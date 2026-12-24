"""software preview of the mask fall: CAM's camera, my motion. also checks the lowest point against the stone (-.03)"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, sys, types, json, math, cv2
from scipy.spatial.transform import Rotation as Ro
d=np.load('work/LEGS/half.npz'); V,T,K=d['v'],d['t'],d['k']; print('size',V.min(0).round(3),V.max(0).round(3))
def cam(f):
    e=json.load(open('core/cams/S10.json'))['f'][int(f)]; q=e['quat']; return np.array(e['loc']),Ro.from_quat([q[1],q[2],q[3],q[0]]),e['lens']
def view(f,R,p,W=640,Hh=360):
    c,q,l=cam(f); Z=np.full((Hh,W),1e9); C=np.zeros((Hh,W,3)); s=l/36*W
    # water plane + horizon
    yy,xx=np.mgrid[0:Hh,0:W]; r=np.stack([(xx-W/2)/s,-(yy-Hh/2)/s,-np.ones_like(xx,float)],-1); rw=q.apply(r.reshape(-1,3)).reshape(Hh,W,3); C[rw[...,2]<0]=(.10,.07,.05); C[rw[...,2]>=0]=(.16,.12,.1); wd=np.where(rw[...,2]<0,-c[2]/np.minimum(rw[...,2],-1e-6),1e9)
    for x,col in ((1.7,(.2,.2,.2)),(-1.7,(.1,.1,.35))):
        for z in np.linspace(0,1.9,300):
            a=q.inv().apply(np.array([x,0,z])-c)
            if a[2]<0: X=int(W/2-a[0]/a[2]*s); Y=int(Hh/2+a[1]/a[2]*s); w=int(.22/-a[2]*s); 
            if 0<=Y<Hh: C[Y,max(0,X-w):max(0,X+w)]=col
    w=R.apply(V)+p; a=w[T]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; m=a.mean(1); vd=c-m; n*=np.sign((n*vd).sum(1))[:,None]; L=np.array([-.4,.5,.75]); L2=np.array([.5,-.7,.3]); sh=np.clip(n@L,0,1)*.6+np.clip(n@L2,0,1)*.35+.05
    for b in ((1/3,)*3,(.7,.15,.15),(.15,.7,.15),(.15,.15,.7)):
        g=q.inv().apply((a*np.array(b)[None,:,None]).sum(1)-c); z=-g[:,2]; X=(W/2+g[:,0]/z*s).astype(int); Y=(Hh/2-g[:,1]/z*s).astype(int); ok=(z>.02)&(X>=0)&(X<W)&(Y>=0)&(Y<Hh); ok[ok]&=(z[ok]<wd[Y[ok],X[ok]]); o=np.flatnonzero(ok)[np.argsort(-z[ok])]; C[Y[o],X[o]]=sh[o,None]*np.where(K[o,None]==1,[.3,.8,1],[.35,.35,1])
    return (np.clip(C,0,1)**.6*255).astype(np.uint8)
