"""fast 2D preview of the filaments through CAM's S08 camera, no Blender. prev.py out.png frames [scale]"""
import sys,types,os
sys.path.insert(0,'core')
for n in('bpy','mathutils','mathutils.bvhtree'): sys.modules[n]=types.ModuleType(n)
sys.modules['mathutils'].Vector=tuple; sys.modules['mathutils.bvhtree'].BVHTree=None
import numpy as np, cv2, sparks, cam
def q2m(q):
    w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
def tone(x):   # rough filmic: log shoulder with highlight desaturation
    l=x.max(-1,keepdims=True)+1e-9; d=np.clip(np.log2(l/2)/6,0,1)*.85; x=x*(1-d)+x.mean(-1,keepdims=True)*d*1.4; x=x*.55
    x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return np.clip(x,0,1)**(1/2.2)
def pic(S,shot,f,W=960,exposure=.0036,glow=1.):
    H=W*9//16; SS=2; T=sparks.clock(shot)(f); e=cam.data(shot)['f'][f]; loc=np.array(e['loc']); M=q2m(e['quat']); px=36/e['lens']/1920
    F=sparks.filaments(S,T,exposure,(loc,-M[:,2],e['lens']/e['fstop']/1000,e['focus']),px,glow); im=np.zeros((H*SS,W*SS,3),np.float32)
    if F is None: return np.zeros((H,W,3),np.uint8)
    p=(F['P']-loc)@M; z=-p[...,2]; k=e['lens']/36*W*SS; X=W*SS/2+p[...,0]/z*k; Y=H*SS/2-p[...,1]/z*k; ap=e['lens']/e['fstop']/1000
    for i in range(len(X)):
        if z[i].min()<.1: continue
        rad=F['R'][i].mean()/z[i].mean()*k; coc=abs(1/z[i].mean()-1/e['focus'])*ap*k/2; w=max(1,rad*2); th=int(max(1,round(w+coc*2))); c=F['C'][i].mean(0)*F['A'][i].mean()*min(1,w/th)
        pts=np.stack([X[i],Y[i]],1); a=pts.min(0)-th-2; b=pts.max(0)+th+2; x0,y0=max(0,int(a[0])),max(0,int(a[1])); x1,y1=min(W*SS,int(b[0])),min(H*SS,int(b[1]))
        if x1<=x0 or y1<=y0: continue
        m=np.zeros((y1-y0,x1-x0),np.float32); cv2.polylines(m,[np.round((pts-[x0,y0])*16).astype(np.int32)],False,1.,th,cv2.LINE_AA,4); im[y0:y1,x0:x1]+=m[...,None]*c
    im=cv2.resize(im,(W,H),interpolation=cv2.INTER_AREA); g=sum(cv2.GaussianBlur(im,(0,0),s)*w for s,w in((2,.10),(8,.05),(30,.02))); return (tone(im*.85+g+.004)[...,::-1]*255).astype(np.uint8)
if __name__=='__main__':
    o,n=sparks.contact(); S=sparks.simulate(o,n,near=cam.loc('S08',40)); fs=[int(x) for x in sys.argv[2].split(',')]; W=int(sys.argv[3]) if len(sys.argv)>3 else 960
    I=[pic(S,'S08',f,W) for f in fs]; r=[np.hstack(I[i:i+2]) for i in range(0,len(I),2)]; cv2.imwrite(sys.argv[1],np.vstack(r))
