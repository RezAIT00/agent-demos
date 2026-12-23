"""python splat.py out.png tx,ty,tz,width,az,el [W H] [robot]   light CPU preview, no GPU"""
import numpy as np, sys, math
from PIL import Image
a=sys.argv; v=[float(x) for x in a[2].split(",")]; W=int(a[3]) if len(a)>3 else 960; H=W*9//16
Fs=["tests/cavity_tris.npz"]+(["tests/robot_tris.npz"] if "robot" in a else []); D=[np.load(f) for f in Fs]; p=np.concatenate([d["p"] for d in D]).astype(np.float64); c=np.concatenate([d["c"] for d in D])
t=np.array(v[:3]); w,az,el=v[3],math.radians(v[4]),math.radians(v[5]); d=w*50/36; off=np.array([math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)])
cam=t+off*d; f=-off; r=np.cross(f,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,f)
n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12)
q=p-cam; X=np.stack([q@r,q@u,q@f],-1); ok=(X[:,:,2]>.01).all(1); X=X[ok]; c=c[ok]; n=n[ok]; ctr=q[ok].mean(1)
k=W*50/36; S=np.stack([W/2+X[:,:,0]/X[:,:,2]*k,H/2-X[:,:,1]/X[:,:,2]*k],-1)
vis=(S[:,:,0].max(1)>0)&(S[:,:,0].min(1)<W)&(S[:,:,1].max(1)>0)&(S[:,:,1].min(1)<H); S,X,c,n,ctr=S[vis],X[vis],c[vis],n[vis],ctr[vis]
n=np.where((n*ctr).sum(1)[:,None]>0,-n,n); L=np.array([.45,-.55,.7]); L/=np.linalg.norm(L); sh=.25+.75*np.clip(n@L,0,1)
ar=np.abs((S[:,1,0]-S[:,0,0])*(S[:,2,1]-S[:,0,1])-(S[:,1,1]-S[:,0,1])*(S[:,2,0]-S[:,0,0]))/2; m=np.minimum(np.ceil(ar*2.2).astype(int)+3,40000)
idx=np.repeat(np.arange(len(m)),m); g=np.random.default_rng(0); a1=np.sqrt(g.random(len(idx))); b1=g.random(len(idx)); w0=1-a1; w1=a1*(1-b1); w2=a1*b1
iz=1/X[:,:,2]; z=1/(w0*iz[idx,0]+w1*iz[idx,1]+w2*iz[idx,2]); sx=(w0*S[idx,0,0]+w1*S[idx,1,0]+w2*S[idx,2,0]).astype(int); sy=(w0*S[idx,0,1]+w1*S[idx,1,1]+w2*S[idx,2,1]).astype(int)
g2=(sx>=0)&(sx<W)&(sy>=0)&(sy<H); idx,z,px=idx[g2],z[g2],(sy*W+sx)[g2]; o=np.argsort(-z,kind="stable"); img=np.tile(np.array([.62,.66,.70]),(W*H,1)); zb=np.full(W*H,9.); img[px[o]]=(c[idx]*sh[idx][:,None])[o]; zb[px[o]]=z[o]
img=img.reshape(H,W,3); zb=zb.reshape(H,W); e=np.clip((np.roll(zb,2,1)-zb)/.04,-1,1)*.0+np.clip((zb-np.roll(zb,3,0))/.05,0,1)*.35; img=np.clip(img*(1-e[...,None]),0,1)**(1/1.6)
Image.fromarray((img*255).astype(np.uint8)).save(a[1]); print(a[1])
