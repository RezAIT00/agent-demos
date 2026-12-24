"""grit + bubbles carried by the lower part of the S05 sheet: same material points and ballistic paths as sheet.py -> grit05.npz, bub05.npz (format of splash.mist)"""
import sys,re,numpy as np
OUT=sys.argv[1]
src=open('work/SPLASH/sheet.py').read();sys.argv=['x','none'];exec(src[:src.index("if a.mode=='sim':")])
g=np.random.default_rng(77)
for nm,M,r0,r1,p in(('grit',1500,.00010,.00042,2.2),('bub',800,.00022,.00095,2.6)):
    s_=g.random(M);ta=TE*(.18+.78*g.beta(1.6,1.2,M));k=np.sin(2*np.pi*(3*s_+.2))+.6*np.sin(2*np.pi*(7*s_+.5))+g.normal(size=M)*.7>.1;s_,ta=s_[k],ta[k];C=fields(s_)
    X,_,_,v=pos(C,s_,ta[:,None],-1.);V=pos(C,s_,ta[:,None],float(1))[1][:,0]*0
    # velocity at launch = finite difference of the path right after launch
    t0=ta+C['dl'];h=1e-3;A=np.array([pos({q:w[i:i+1] for q,w in C.items()},s_[i:i+1],ta[i:i+1,None],t0[i]+h)[0][0,0] for i in range(len(s_))]);X=X[:,0];V=(A-X)/h;V[:,2]+=4.905*h
    np.savez(f'{OUT}/{nm}05.npz',p=X.astype(np.float32),v=V.astype(np.float32),b=(t0*1000+3).astype(np.float32),r=(r0+(r1-r0)*g.random(len(s_))**p).astype(np.float32),w=g.uniform(0,6.28,len(s_)).astype(np.float32),world=1);print(nm,len(s_),X.min(0),X.max(0),np.abs(V).max(0))
