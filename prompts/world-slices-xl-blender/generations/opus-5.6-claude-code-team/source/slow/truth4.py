import glob,os,cv2,sys,torch,numpy as np
from rife import Rife,sharpness
fs=sorted(glob.glob("real/film_*.png")); ps=[float(os.path.basename(f)[5:12]) for f in fs]; q=[i for i,p in enumerate(ps) if abs(p%1-.5)>.1 and p%1>.01]
rd=lambda f: torch.from_numpy(cv2.imread(f)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
gr=lambda x: cv2.resize((x[0].mean(0).clamp(0,1).cpu().numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); r=Rife("4.25"); C=[0,.03,.05,.07,.09]; R={c:[] for c in C}
part,parts=int(sys.argv[1]),int(sys.argv[2])
for i in q[part::parts]:
    p=ps[i]; x=int(p); t=round(p-x,2); a,b=rd("../renders/frames_png/film_%04d.png"%x),rd("../renders/frames_png/film_%04d.png"%(x+1)); tr=rd(fs[i]); A,B=r.feat(a),r.feat(b); sa,sb=sharpness(a),sharpness(b); G=gr(tr); full=D.calc(gr(a),gr(b),None)*2; mg=np.linalg.norm(full,axis=2); ok=mg>max(2,np.median(mg)*.5)
    if not ok.any(): continue
    for c in C:
        o=r.best(A,B,t+c*np.sin(2*np.pi*t),sa,sb); e=D.calc(G,gr(o),None)*2; R[c].append((p,t,float(np.median(((e*full).sum(2)/np.maximum(mg,1e-3)**2)[ok])),float(np.median(np.linalg.norm(e,axis=2))),-10*np.log10(((o-tr)**2).mean().item()),sharpness(o)/sharpness(tr)))
np.save(f"out/t4_{part}.npy",np.array([R[c] for c in C]))
