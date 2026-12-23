"""Compares the ways of making in-between pictures with really rendered ones."""
import sys,glob,os,cv2,torch,numpy as np,time
from rife import Rife,sharpness; import rife2
fs=[f for f in sorted(glob.glob("real/film_*.png")) if float(os.path.basename(f)[5:12])%1>.01]; ps=[float(os.path.basename(f)[5:12]) for f in fs]
n=int(sys.argv[1]); off=int(sys.argv[2]) if len(sys.argv)>2 else 0; idx=np.linspace(0,len(fs)-1,n).astype(int)+off; idx=idx[idx<len(fs)]
rd=lambda f: torch.from_numpy(cv2.imread(f)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
gr=lambda x: cv2.resize((x[0].mean(0).clamp(0,1).cpu().numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); r=Rife("4.25"); M=["old","time","warp","both"]; T={m:[] for m in M}; tm={m:0 for m in M}
print("pos t | px per frame | reached (share of the way too far/short), then error against the truth: px median, p90 | psnr")
for i in idx:
    p=ps[i]; x=int(p); t=p-x; a,b=rd("../renders/frames_png/film_%04d.png"%x),rd("../renders/frames_png/film_%04d.png"%(x+1)); tr=rd(fs[i]); A,B=r.feat(a),r.feat(b); sa,sb=sharpness(a),sharpness(b); G=gr(tr); full=D.calc(gr(a),gr(b),None)*2; mg=np.linalg.norm(full,axis=2); ok=mg>max(2,np.median(mg)*.5)
    line=f"{p:8.2f} {t:.2f} {np.median(mg):5.1f} |"
    for m in M:
        torch.cuda.synchronize(); t0=time.time(); inf=[]; o=r.best(A,B,t,sa,sb) if m=="old" else r.best2(A,B,t,sa,sb,m,inf); torch.cuda.synchronize(); tm[m]+=time.time()-t0
        e=D.calc(G,gr(o),None)*2; al=float(np.median(((e*full).sum(2)/np.maximum(mg,1e-3)**2)[ok])) if ok.any() else 0; en=np.linalg.norm(e,axis=2); ps_=-10*np.log10(((o-tr)**2).mean().item()); T[m].append((al,np.median(en),np.percentile(en,90),ps_,sharpness(o)/sharpness(tr)))
        line+=f" {m} {al:+.3f} {np.median(en):4.1f} {np.percentile(en,90):4.1f} {ps_:4.1f} |"
    print(line,flush=True)
for m in M: q=np.array(T[m]); print(f"{m:5s} abs way error mean {np.abs(q[:,0]).mean():.3f} p90 {np.percentile(np.abs(q[:,0]),90):.3f} | px {q[:,1].mean():.2f} p90 {q[:,2].mean():.2f} | psnr {q[:,3].mean():.2f} | sharp {q[:,4].mean():.3f} | {tm[m]/len(q):.2f} s")
