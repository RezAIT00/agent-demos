import sim,numpy as np,peek,time
DX=4.0
from PIL import Image
r=sim.Run(dict(sim.P),DX); ims=[]
K=np.unique(np.round(np.concatenate([[0,1,2,2.4],np.arange(2.5,7.01,.1)]),2)); t0=time.time()
def cb(k,t,s):
    if round(t,2) in (0,2.4,3,3.5,4,4.5,5.2,6,7):
        ims.append(peek.view(s.h,DX,t,{k:getattr(s,k) for k in("age","grass","forest","sand","lava","reef")},400)); print(t,s.h.max(),(s.L[0]>0).sum(),time.time()-t0)
r.go(7,cb,K); Image.fromarray(peek.sheet(ims,5)).save("work/lt.png")
