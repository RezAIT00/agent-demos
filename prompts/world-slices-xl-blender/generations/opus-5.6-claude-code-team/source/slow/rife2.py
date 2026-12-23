"""Even in-between pictures. RIFE alone moves things too little / too much for a given t; here the motion is corrected to exactly t."""
import torch,torch.nn.functional as F
from rife import Rife,sharpness,gauss,PH,PW,H,W
from net.warplayer import warp
@torch.inference_mode()
def flows(s,A,B,t):
    (a,f0),(b,f1)=A,B; n=s.net; ts=torch.full((1,1,PH,PW),float(t),device=s.dev,dtype=s.dt); wa,wb=a,b; flow=None
    for i,blk in enumerate([n.block0,n.block1,n.block2,n.block3,n.block4]):
        if flow is None: flow,mask,feat=blk(torch.cat((a,b,f0,f1,ts),1),None,scale=n.scale_list[i])
        else:
            fd,mask,feat=blk(torch.cat((wa,wb,warp(f0,flow[:,:2],s.div,s.grid),warp(f1,flow[:,2:4],s.div,s.grid),ts,mask,feat),1),flow,scale=n.scale_list[i]); flow=flow+fd
        if i<4: wa=warp(a,flow[:,:2],s.div,s.grid); wb=warp(b,flow[:,2:4],s.div,s.grid)
    return flow.float(),torch.sigmoid(mask.float())
def samp(s,x,f,mode="bicubic"): return F.grid_sample(x.float(),(s.grid+torch.cat([f[:,0:1]/s.div[0],f[:,1:2]/s.div[1]],1)).permute(0,2,3,1),mode=mode,padding_mode="border",align_corners=True)
def reach(flow):
    V=flow[:,2:4]-flow[:,:2]; q=(V*V).sum(1,keepdim=True); return V,q,-(flow[:,:2]*V).sum(1,keepdim=True)/q.clamp(min=1e-3)     # part of the way that has been done at each pixel
def med(x,q):
    x=x[:,:,::8,::8].flatten(); w=q[:,:,::8,::8].flatten()>1; return x[w].median().item() if w.sum()>200 else None
@torch.inference_mode()
def best2(s,A,B,t,sa,sb,mode="both",info=None):
    u=t; flow,m=flows(s,A,B,t)
    if mode in("time","both"):
        lo,hi=(0.,0.),(1.,1.)
        for _ in range(3):
            V,q,r=reach(flow); g=med(r,q)
            if g is None or abs(g-t)<.012: break
            if g<t: lo=(u,g)
            else: hi=(u,g)
            u=lo[0]+(t-lo[1])*(hi[0]-lo[0])/max(hi[1]-lo[1],1e-3); u=min(max(u,.02),.98); flow,m=flows(s,A,B,u)
    V,q,r=reach(flow)
    if info is not None: info.append((u,med(r,q)))
    if mode in("warp","both"):
        c=((t-r).clamp(-.35,.35)*(q/(q+1)))*V; c=gauss(c,3.); f=samp(s,flow,-c,"bilinear")-c.repeat(1,2,1,1); m=samp(s,m,-c,"bilinear"); flow=f
    wa,wb=samp(s,A[0],flow[:,:2]),samp(s,B[0],flow[:,2:4])
    mv=(flow[:,2:4]-flow[:,:2]).norm(dim=1,keepdim=True); df=F.avg_pool2d((wa-wb).mean(1,keepdim=True),9,1,4).abs()*255
    w=F.avg_pool2d(torch.exp(-(mv/4)**2)*(1-df/20).clamp(0,1),9,1,4); m=m*(1-w)+(1-t)*w
    o=(wa*m+wb*(1-m))[:,:,:H,:W].clamp(0,1); want=(1-t)*sa+t*sb; h=sharpness(o)
    if h<want*.995:
        hi=o-gauss(o,1.); g=sharpness(o+.25*hi)/h-1; k=min(max((want/h-1)/max(g,1e-4)*.25,0),.4); o=(o+k*hi).clamp(0,1)
    return o
Rife.best2=best2
