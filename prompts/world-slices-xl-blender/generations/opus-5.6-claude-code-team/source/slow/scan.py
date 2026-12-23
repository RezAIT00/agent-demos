"""For every film frame i: rebuild it from i-1 and i+1 and compare; for every pair i,i+1: how far the picture moves."""
import sys,json,time,numpy as np,torch,cv2
from concurrent.futures import ThreadPoolExecutor
from rife import Rife
a,b,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; N=2221
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
rd=lambda i: cv2.imread(P%((i-1)%N+1))[:,:,::-1].copy()
g=lambda x: torch.from_numpy(x).cuda().permute(2,0,1)[None].float()/255
r=Rife("4.25"); res=[]
blk=lambda e: torch.nn.functional.avg_pool2d(e,40)
with ThreadPoolExecutor(10) as ex:
    futs={}; F={}
    for i in range(a,b+1):
        for k in range(i-1,min(i+14,b+3)):
            if k not in futs and k not in F: futs[k]=ex.submit(rd,k)
        for k in (i-1,i,i+1):
            if k not in F: x=g(futs.pop(k).result()); F[k]=(x,r.feat(x))
        F.pop(i-2,None)
        o=r.between(F[i-1][1],F[i+1][1],.5); e=((o-F[i][0])**2).mean(1,keepdim=True)
        o2,fl,wa,wb=r.between_flow(F[i][1],F[i+1][1],.5)
        m=(fl[:,2:4]-fl[:,:2]).norm(dim=1).flatten()[::37]
        dis=((wa-wb)**2).mean(1,keepdim=True)
        d=((F[i][0]-F[i+1][0])**2).mean().item()
        res.append([i,e.mean().item(),blk(e).max().item(),m.median().item(),m.quantile(.9).item(),dis.mean().item(),d])
json.dump(res,open(out,"w"))
