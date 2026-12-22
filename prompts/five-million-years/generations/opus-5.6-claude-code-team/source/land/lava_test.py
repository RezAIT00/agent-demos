import os; os.environ.setdefault("NUMBA_NUM_THREADS","12")
import sim, kern, numpy as np, time, sys
from PIL import Image
I=sim.Island(dict(sim.P),8.0); z=I.edifice(.7)+.0; z=z.astype(np.float32); z+=(1.2*I.N["fine"]).astype(np.float32)
n=I.n; h=np.zeros_like(z);T=h.copy();G=h.copy();fz=h.copy();fh=h.copy();fT=h.copy();src=h.copy()
yld=float(sys.argv[4])*np.exp(.35*I.N["fine"]+.35*I.N["mid"]).astype(np.float32)
for az,r in ((205,330),(232,500),(250,320),(180,420)):
    a=np.radians(az); src+=(np.hypot(I.X-r*np.cos(a),I.Y-r*np.sin(a))<18)*float(sys.argv[1])
src=src.astype(np.float32)
kern.lava_step(z,h,T,G,src*0,yld,fz,fh,fT,.3,.01,.97,0.,8.)
ims=[];t0=time.time(); z0=z.copy()
for k in range(1,801):
    kern.lava_step(z,h,T,G,src if k<600 else src*0,yld,fz,fh,fT,float(sys.argv[2]),float(sys.argv[3]),.985,0.0,8.0)
    z,fz=fz,z; h,fh=fh,h; T,fT=fT,T
    if k in (100,250,400,600,800):
        s=sim.shade(z+h,8.)[::-1]; g=G[::-1]
        im=np.stack([s*.6+g,s*.6+g**2*.7,s*.6+g**5*.6],-1); c=n//2; ims.append(im[c-60:c+250,c-260:c+160])
        print(k,(h>0).sum(),h.max(),(z+h-z0).max(),time.time()-t0)
Image.fromarray((np.clip(np.concatenate(ims,1),0,1)*255).astype(np.uint8)).save("work/lava"+sys.argv[5]+".png")
