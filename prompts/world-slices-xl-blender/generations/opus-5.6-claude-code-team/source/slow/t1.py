import torch,cv2,numpy as np
from rife import Rife
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
r=Rife("4.25"); g=lambda i: torch.from_numpy(cv2.imread(P%i)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
sm=lambda x: torch.nn.functional.avg_pool2d(x.mean(1,keepdim=True),4)*255
for a,b in ((1606,1610),(1612,1617),(1682,1692)):
    X={i:g(i) for i in range(a,b+1)}; F={i:r.feat(X[i]) for i in X}
    for i in range(a,b):
        seq=[X[i]]+[r.between(F[i],F[i+1],t) for t in (.25,.5,.75)]+[X[i+1]]
        _,fl,_,_=r.between_flow(F[i],F[i+1],.5); m=(fl[:,2:4]-fl[:,:2]).norm(dim=1)
        print(i,"whole step",round((sm(X[i])-sm(X[i+1])).abs().mean().item(),2),"quarter steps",[round((sm(seq[k])-sm(seq[k+1])).abs().mean().item(),2) for k in range(4)],"flow",round(m.median().item(),1),round(m.flatten()[::37].quantile(.9).item(),1))
