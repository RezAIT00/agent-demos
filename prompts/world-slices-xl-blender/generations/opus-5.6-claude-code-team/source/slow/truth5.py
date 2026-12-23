import glob,os,cv2,sys,torch,numpy as np
from rife import Rife,sharpness; from adapt import *
fs=sorted(glob.glob("real/film_*.png")); ps=[float(os.path.basename(f)[5:12]) for f in fs]; q=[i for i,p in enumerate(ps) if p%1>.01]; qq=[i for i in q if abs(ps[i]%1-.5)>.1]; q=sorted(qq+[i for i in q if i not in qq][::6])
rd=lambda f: torch.from_numpy(cv2.imread(f)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
r=Rife("4.25"); part,parts=int(sys.argv[1]),int(sys.argv[2]); R=[]
for i in q[part::parts]:
    p=ps[i]; x=int(p); t=round(p-x,2); a,b=rd("../renders/frames_png/film_%04d.png"%x),rd("../renders/frames_png/film_%04d.png"%(x+1)); tr=rd(fs[i]); A,B=r.feat(a),r.feat(b); sa,sb=sharpness(a),sharpness(b); ga,gb,gt=gray(a),gray(b),gray(tr); F=full(ga,gb); o=r.best(A,B,t,sa,sb); s=way(ga,gray(o),F); st=way(ga,gt,F)
    if s is None: R.append([p,t]+[np.nan]*6); continue
    u=min(max(t+np.clip(t-s,-.1,.1),.02),.98); o2=r.best(A,B,u,sa,sb); s2=way(ga,gray(o2),F); ps_=lambda o:-10*np.log10(((o-tr)**2).mean().item()); R.append([p,t,st,s,s2,u,ps_(o),ps_(o2)])
np.save(f"out/t5_{part}.npy",np.array(R))
