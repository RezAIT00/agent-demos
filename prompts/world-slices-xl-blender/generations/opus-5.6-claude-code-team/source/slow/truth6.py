import glob,os,cv2,sys,torch,numpy as np
from rife import Rife,sharpness; from adapt import *
fs=sorted(glob.glob("real/film_*.png")); ps=[float(os.path.basename(f)[5:12]) for f in fs]; q=[i for i,p in enumerate(ps) if p%1>.01]; qq=[i for i in q if abs(ps[i]%1-.5)>.1]; q=sorted(qq+[i for i in q if i not in qq][::6])
rd=lambda f: torch.from_numpy(cv2.imread(f)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
r=Rife("4.25"); part,parts=int(sys.argv[1]),int(sys.argv[2]); R=[]
def both(ga,gb,go,F,B):
    s,z=way(ga,go,F),way(gb,go,B); return (np.nan,np.nan) if s is None or z is None else ((s+1-z)/2,abs(s-1+z))
for i in q[part::parts]:
    p=ps[i]; x=int(p); t=round(p-x,2); a,b=rd("../renders/frames_png/film_%04d.png"%x),rd("../renders/frames_png/film_%04d.png"%(x+1)); tr=rd(fs[i]); A,B=r.feat(a),r.feat(b); sa,sb=sharpness(a),sharpness(b); ga,gb,gt=gray(a),gray(b),gray(tr); F,Bk=full(ga,gb),full(gb,ga); P=lambda o:-10*np.log10(((o-tr)**2).mean().item())
    o=r.best(A,B,t,sa,sb); s,d=both(ga,gb,gray(o),F,Bk); st,dt=both(ga,gb,gt,F,Bk); row=[p,t,st,dt,s,d,P(o)]
    for u in (t+.03*np.sin(2*np.pi*t), t+float(np.clip(np.nan_to_num(t-s),-.06,.06)) if d<.08 else t+.03*np.sin(2*np.pi*t)):
        o2=r.best(A,B,u,sa,sb); s2,_=both(ga,gb,gray(o2),F,Bk); row+=[s2,P(o2)]
    R.append(row)
np.save(f"out/t6_{part}.npy",np.array(R,float))
