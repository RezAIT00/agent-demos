import sim,numpy as np,peek,sys
from PIL import Image
p=dict(sim.P)
for a in sys.argv[2:]:
    k,v=a.split("="); p[k]=type(sim.P[k])(float(v))
r=sim.Run(p,8.0); ims=[]; I=r.I
K=np.unique(np.round(np.concatenate([[0,6.0],np.arange(6.5,21.1,.25)]),2))
def cb(k,t,s):
    m=I.r<1500
    if t>=18: print(t, "rock", round(float(s.h[m].max()),1), "motu", round(float(s.h[~m].max()),1))
    if round(t,2) in (12.5,17.0,19.25): ims.append(peek.view(s.h,8.,t,{k:getattr(s,k) for k in("age","grass","forest","sand","lava","reef")},450))
r.go(21.1,cb,K); Image.fromarray(peek.sheet(ims,3)).save("work/"+sys.argv[1]+".png"); print("fresh")
