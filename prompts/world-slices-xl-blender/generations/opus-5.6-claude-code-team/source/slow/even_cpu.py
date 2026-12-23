"""Processor only. How far has the picture really moved at time t between two frames, and does choosing t differently make it even?"""
import os,sys; os.environ["CUDA_VISIBLE_DEVICES"]=""
import torch,cv2,numpy as np,time,torch.nn.functional as F
torch.set_num_threads(int(sys.argv[1])); sys.path.insert(0,"."); from net.ifnet425 import IFNet
P="../renders/frames_png/film_%04d.png"; W,H,PW,PH=1920,1080,1920,1088
sd=torch.load("../tools/rife/weights/flownet_v4.25.pkl",map_location="cpu",weights_only=True); net=IFNet(1.0); net.load_state_dict({k.replace("module.",""):v for k,v in sd.items()},strict=False); net.eval()
div=torch.tensor([(PW-1.)/2,(PH-1.)/2]); g=torch.cat([torch.linspace(-1,1,PW).view(1,1,1,PW).expand(-1,-1,PH,-1),torch.linspace(-1,1,PH).view(1,1,PH,1).expand(-1,-1,-1,PW)],1)
rd=lambda i: F.pad(torch.from_numpy(cv2.imread(P%i)[:,:,::-1].copy()).permute(2,0,1)[None].float()/255,(0,0,0,PH-H),mode="replicate")
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); gr=lambda x: cv2.resize((x[0,:,:H].mean(0).clamp(0,1).numpy()*255).astype(np.uint8),(960,540),interpolation=cv2.INTER_AREA)
@torch.inference_mode()
def mid(a,b,t): return net(a,b,torch.full((1,1,PH,PW),t),div,g,net.encode(a),net.encode(b))
T=[.1,.25,.5,.75,.9]
for i in map(int,sys.argv[2:]):
    a,b=rd(i),rd(i+1); A,B=gr(a),gr(b); full=D.calc(A,B,None); m=np.linalg.norm(full,axis=2); ok=m>max(2,np.median(m)*.5); o=[]; t0=time.time()
    for t in T:
        f=D.calc(A,gr(mid(a,b,t)),None); o.append(float(np.median(((f*full).sum(2)/np.maximum(m,1e-3)**2)[ok])))
    print(i,"px",round(float(np.median(m))*2,1),"reached at",T,"->",[round(x,3) for x in o],"| s per picture",round((time.time()-t0)/len(T),2),flush=True)
