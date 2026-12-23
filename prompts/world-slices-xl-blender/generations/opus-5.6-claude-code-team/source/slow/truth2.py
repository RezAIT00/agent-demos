"""Real pictures k and k+5 as ends, the four real ones between them as truth."""
import sys,glob,os,cv2,json,torch,numpy as np
from rife import Rife,sharpness; import rife2
pos=json.load(open("timing.json"))["pos"]; ks=sorted(int(os.path.basename(f)[4:9]) for f in glob.glob("exact/pic_*.png")); S=set(ks); st=[k for k in ks if all(k+j in S for j in range(6))]
n=int(sys.argv[1]); st=[st[i] for i in sorted(set(np.linspace(0,len(st)-1,n).astype(int)))]
rd=lambda k: torch.from_numpy(cv2.imread("exact/pic_%05d.png"%k)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
gr=lambda x: cv2.resize((x[0].mean(0).clamp(0,1).cpu().numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); r=Rife("4.25"); M=["old","time","warp","both"]; T={}
print(len(ks),"pictures, starts",st)
for k in st:
    a,b=rd(k),rd(k+5); A,B=r.feat(a),r.feat(b); sa,sb=sharpness(a),sharpness(b); full=D.calc(gr(a),gr(b),None)*2; mg=np.linalg.norm(full,axis=2); ok=mg>max(2,np.median(mg)*.5); line=f"{pos[k]:7.2f} px {np.median(mg):5.1f}"
    for j in range(1,5):
        t=(pos[k+j]-pos[k])/(pos[k+5]-pos[k]); tr=rd(k+j); G=gr(tr); tf=D.calc(gr(a),G,None)*2; tw=float(np.median(((tf*full).sum(2)/np.maximum(mg,1e-3)**2)[ok])); line+=f" | t {t:.2f} truth by DIS {tw:.2f}"
        for m in M:
            o=r.best(A,B,t,sa,sb) if m=="old" else r.best2(A,B,t,sa,sb,m); e=D.calc(G,gr(o),None)*2; al=float(np.median(((e*full).sum(2)/np.maximum(mg,1e-3)**2)[ok])); T.setdefault((m,j),[]).append((al,np.median(np.linalg.norm(e,axis=2)),-10*np.log10(((o-tr)**2).mean().item()))); line+=f" {al:+.3f}"
    print(line,flush=True)
for m in M: print(f"{m:5s}"+"".join(f" | {j}/5: way {np.mean([x[0] for x in T[m,j]]):+.3f} px {np.mean([x[1] for x in T[m,j]]):4.1f} psnr {np.mean([x[2] for x in T[m,j]]):.1f}" for j in range(1,5)))
