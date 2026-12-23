"""In-between pictures. between(a,b,t): a,b float RGB tensors 1x3xHxW 0..1 on the GPU, 0<t<1."""
import os, sys, torch, torch.nn.functional as F
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from importlib import import_module
W,H=1920,1080; PW,PH=1920,1088
class Rife:
    def __init__(s,ver="4.25",scale=1.0,dtype=torch.half):
        s.dev=torch.device("cuda"); s.dt=dtype
        m=import_module("net.ifnet"+ver.replace(".",""))
        sd=torch.load(os.path.join(HERE,"..","tools","rife","weights",f"flownet_v{ver}.pkl"),map_location="cpu",weights_only=True)
        sd={k.replace("module.",""):v for k,v in sd.items()}
        s.net=m.IFNet(scale); r=s.net.load_state_dict(sd,strict=False); s.missing=r
        s.net.eval().to(s.dev,dtype)
        s.div=torch.tensor([(PW-1.0)/2,(PH-1.0)/2],device=s.dev)
        gx=torch.linspace(-1,1,PW,device=s.dev).view(1,1,1,PW).expand(-1,-1,PH,-1)
        gy=torch.linspace(-1,1,PH,device=s.dev).view(1,1,PH,1).expand(-1,-1,-1,PW)
        s.grid=torch.cat([gx,gy],1)
    def pad(s,x): return F.pad(x,(0,PW-W,0,PH-H),mode="replicate").to(s.dt)
    @torch.inference_mode()
    def feat(s,x): x=s.pad(x); return x,s.net.encode(x)
    @torch.inference_mode()
    def between(s,A,B,t):
        (a,fa),(b,fb)=A,B
        ts=torch.full((1,1,PH,PW),float(t),device=s.dev,dtype=s.dt)
        return s.net(a,b,ts,s.div,s.grid,fa,fb)[:,:,:H,:W].float()

@torch.inference_mode()
def between_flow(s,A,B,t):
    """Same as between, but also gives the motion fields (t->a, t->b) and the blend mask."""
    from net.warplayer import warp
    (a,f0),(b,f1)=A,B; n=s.net
    ts=torch.full((1,1,PH,PW),float(t),device=s.dev,dtype=s.dt)
    a=a.clamp(0,1); b=b.clamp(0,1); wa,wb=a,b; flow=None
    for i,blk in enumerate([n.block0,n.block1,n.block2,n.block3,n.block4]):
        if flow is None: flow,mask,feat=blk(torch.cat((a,b,f0,f1,ts),1),None,scale=n.scale_list[i])
        else:
            w0=warp(f0,flow[:,:2],s.div,s.grid); w1=warp(f1,flow[:,2:4],s.div,s.grid)
            fd,mask,feat=blk(torch.cat((wa,wb,w0,w1,ts,mask,feat),1),flow,scale=n.scale_list[i]); flow=flow+fd
        wa=warp(a,flow[:,:2],s.div,s.grid); wb=warp(b,flow[:,2:4],s.div,s.grid)
    m=torch.sigmoid(mask); o=wa*m+wb*(1-m)
    return o[:,:,:H,:W].float(),flow[:,:,:H,:W].float(),wa[:,:,:H,:W].float(),wb[:,:,:H,:W].float()
Rife.between_flow=between_flow

LAP=torch.tensor([[0,1,0],[1,-4,1],[0,1,0]],dtype=torch.float32).view(1,1,3,3)
def sharpness(x): return F.conv2d(x.mean(1,keepdim=True),LAP.to(x.device)).abs().mean().item()
def gauss(x,s):
    n=int(3*s)*2+1; k=torch.exp(-(torch.arange(n,device=x.device,dtype=torch.float32)-n//2)**2/(2*s*s)); k=k/k.sum(); c=x.shape[1]
    x=F.pad(x,(n//2,)*4,mode="replicate"); return F.conv2d(F.conv2d(x,k.view(1,1,1,n).expand(c,1,1,n),groups=c),k.view(1,1,n,1).expand(c,1,n,1),groups=c)
@torch.inference_mode()
def best(s,A,B,t,sa,sb,even=True):
    """In-between picture: bicubic warp (keeps detail), even blending over time where nothing moves (light changes), sharpness of the neighbours."""
    from net.warplayer import warp
    (a,f0),(b,f1)=A,B; n=s.net; ts=torch.full((1,1,PH,PW),float(t),device=s.dev,dtype=s.dt); wa,wb=a,b; flow=None
    for i,blk in enumerate([n.block0,n.block1,n.block2,n.block3,n.block4]):
        if flow is None: flow,mask,feat=blk(torch.cat((a,b,f0,f1,ts),1),None,scale=n.scale_list[i])
        else:
            fd,mask,feat=blk(torch.cat((wa,wb,warp(f0,flow[:,:2],s.div,s.grid),warp(f1,flow[:,2:4],s.div,s.grid),ts,mask,feat),1),flow,scale=n.scale_list[i]); flow=flow+fd
        if i<4: wa=warp(a,flow[:,:2],s.div,s.grid); wb=warp(b,flow[:,2:4],s.div,s.grid)
    flow=flow.float(); m=torch.sigmoid(mask.float())
    def bic(x,f): return F.grid_sample(x.float(),(s.grid+torch.cat([f[:,0:1]/s.div[0],f[:,1:2]/s.div[1]],1)).permute(0,2,3,1),mode="bicubic",padding_mode="border",align_corners=True)
    wa,wb=bic(a,flow[:,:2]),bic(b,flow[:,2:4])
    if even:
        mv=(flow[:,2:4]-flow[:,:2]).norm(dim=1,keepdim=True); df=F.avg_pool2d((wa-wb).mean(1,keepdim=True),9,1,4).abs()*255
        w=F.avg_pool2d(torch.exp(-(mv/4)**2)*(1-df/20).clamp(0,1),9,1,4); m=m*(1-w)+(1-t)*w
    o=(wa*m+wb*(1-m))[:,:,:H,:W].clamp(0,1); want=(1-t)*sa+t*sb; h=sharpness(o)
    if h<want*.995:
        hi=o-gauss(o,1.); g=sharpness(o+.25*hi)/h-1; k=min(max((want/h-1)/max(g,1e-4)*.25,0),.4); o=(o+k*hi).clamp(0,1)
    return o
Rife.best=best
