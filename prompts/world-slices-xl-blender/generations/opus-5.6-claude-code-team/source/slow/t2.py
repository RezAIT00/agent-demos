# how much sharpness is lost, and three ways to keep it
import torch,cv2,numpy as np,torch.nn.functional as FF
from rife import Rife,PW,PH,W,H
P="{{FOLDER}}/renders/frames_png/film_%04d.png"
r=Rife("4.25"); g=lambda i: torch.from_numpy(cv2.imread(P%i)[:,:,::-1].copy()).cuda().permute(2,0,1)[None].float()/255
lap=torch.tensor([[0,1,0],[1,-4,1],[0,1,0]],dtype=torch.float32,device="cuda").view(1,1,3,3); S=lambda x: FF.conv2d(x.mean(1,keepdim=True),lap).abs().mean().item()
def bic(img,flow):
    fl=torch.cat([flow[:,0:1]/r.div[0],flow[:,1:2]/r.div[1]],1).float(); return FF.grid_sample(img.float(),(r.grid+fl).permute(0,2,3,1),mode="bicubic",padding_mode="border",align_corners=True)
@torch.inference_mode()
def sharpmerge(A,B,t):
    n=r.net;(a,f0),(b,f1)=A,B; keep={}
    from net import ifnet425 as M
    old=M.warp; calls=[]
    def w(x,f,d,gr): calls.append(f); return old(x,f,d,gr)
    M.warp=w; o=r.between(A,B,t); M.warp=old
    f0_,f1_=calls[-2],calls[-1]; wa,wb=old(a,f0_,r.div,r.grid).float(),old(b,f1_,r.div,r.grid).float()
    m=((o-wb[:,:,:H])*(wa-wb)[:,:,:H]).sum(1,keepdim=True)/((wa-wb)[:,:,:H]**2).sum(1,keepdim=True).clamp(min=1e-5); m=m.clamp(0,1)
    return bic(a,f0_)[:,:,:H]*m+bic(b,f1_)[:,:,:H]*(1-m)
for i in (200,420,560,740,860,1070,1240,1400,1600,1800,1950,2100):
    A,B=r.feat(g(i)),r.feat(g(i+1)); s0,s1=S(g(i)),S(g(i+1)); 
    print(i,"real",round(s0*100,3),round(s1*100,3)," bilinear",[round(S(r.between(A,B,t))/((1-t)*s0+t*s1),3) for t in (.1,.25,.5)]," bicubic",[round(S(sharpmerge(A,B,t))/((1-t)*s0+t*s1),3) for t in (.1,.25,.5)])
