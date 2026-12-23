"""Only quarter/three-quarter places, current method: does it lag after a rendered frame?"""
import glob,os,cv2,torch,numpy as np
from concurrent.futures import ThreadPoolExecutor
from rife import Rife,sharpness
fs=[f for f in sorted(glob.glob("real/film_*.png"))]; ps=[float(os.path.basename(f)[5:12]) for f in fs]; q=[i for i,p in enumerate(ps) if abs(p%1-.5)>.1 and p%1>.01]; print("quarter places",len(q))
rd=lambda f: torch.from_numpy(cv2.imread(f)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
gr=lambda x: cv2.resize((x[0].mean(0).clamp(0,1).cpu().numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); r=Rife("4.25"); R={.25:[],.75:[]}
for i in [q[j] for j in sorted(set(np.linspace(0,len(q)-1,44).astype(int)))]:
    p=ps[i]; x=int(p); t=round(p-x,2); a,b=rd("../renders/frames_png/film_%04d.png"%x),rd("../renders/frames_png/film_%04d.png"%(x+1)); tr=rd(fs[i]); o=r.best(r.feat(a),r.feat(b),t,sharpness(a),sharpness(b)); G=gr(tr); full=D.calc(gr(a),gr(b),None)*2; mg=np.linalg.norm(full,axis=2); ok=mg>max(2,np.median(mg)*.5); e=D.calc(G,gr(o),None)*2
    if ok.any(): R[t].append((p,round(float(np.median(((e*full).sum(2)/np.maximum(mg,1e-3)**2)[ok])),3),round(float(np.median(mg)),0),round(float(np.median(np.linalg.norm(e,axis=2))),1)))
for t in R: v=np.array(R[t]); s=v[v[:,3]<15]; print(t,"n",len(v),"trusted",len(s),"way error median",np.median(s[:,1]).round(3),"p10/p90",np.percentile(s[:,1],[10,90]).round(3)); print("  ",[tuple(x) for x in R[t]][:24])
