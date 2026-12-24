"""phi dump -> water mesh in mm, blade frame (edge = x 0, z 0, body x<0). lib: mesh_dump(simdir, idx or float) -> verts, faces"""
import warp as wp, numpy as np, json, sys, os
from scipy import ndimage as ni
wp.config.quiet=True; wp.init(); DEV="cuda:0"
@wp.kernel
def blur(a:wp.array3d(dtype=float),b:wp.array3d(dtype=float),ax:int,s:float):
    i,j,k=wp.tid(); t=float(0.0); w=float(0.0)
    for o in range(-3,4):
        ii=i;jj=j;kk=k
        if ax==0: ii=wp.clamp(i+o,0,a.shape[0]-1)
        if ax==1: jj=wp.clamp(j+o,0,a.shape[1]-1)
        if ax==2: kk=wp.clamp(k+o,0,a.shape[2]-1)
        g=wp.exp(-float(o*o)/(2.0*s*s)); t+=g*a[ii,jj,kk]; w+=g
    b[i,j,k]=t/w
@wp.kernel
def mixw(a:wp.array3d(dtype=float),b:wp.array3d(dtype=float),xe:float,zc:float,t:float,nk:float,D:float,o:wp.array3d(dtype=float)):
    i,j,k=wp.tid(); d=xe-float(i); hw=0.0
    if d>0.0: hw=t*d*(1.0-nk*wp.clamp(d/(3.0*D),0.0,1.0))
    if d>3.0*D: hw=t*3.0*D*(1.0-nk)-0.125*(d-3.0*D)
    s=wp.abs(float(k)-zc)-hw
    if d<0.0: s=wp.sqrt(s*s+d*d)
    w=wp.smoothstep(18.0,7.0,s)*wp.smoothstep(-2.0,8.0,d); o[i,j,k]=a[i,j,k]*(1.0-w)+b[i,j,k]*w
_S={}
def simdata(d):
    if d not in _S:
        M=json.load(open(d+"/meta.json")); sol=np.load(d+"/sol.npy")>0
        dist,idx=ni.distance_transform_edt(sol,return_indices=True); near=np.nonzero(sol&(dist<5)); _S[d]=(M,sol,near,tuple(ix[near] for ix in idx))
    return _S[d]
def field(d,n):
    M,sol,nr,src=simdata(d); p=f"{d}/phi_{n:04d}"; v=np.load(p+".npy") if os.path.exists(p+".npy") else np.fromfile(p+".u8",np.uint8).reshape(M["NX"],M["NY"],M["NZ"]); v[nr]=v[src]      # let the water reach into the steel
    return v.astype(np.float32)/255
def mesh_dump(d,n,Dmm=7.0,s=.9,near=1.6):
    M,*_=simdata(d); f=field(d,int(n)); xi=M["xi"]
    if n!=int(n): f=f*(1-(n-int(n)))+field(d,int(n)+1)*(n-int(n))
    psi=np.arctanh(np.clip(2*f-1,-.985,.985))*xi/2                                   # tanh profile -> distance: smooth sub-cell surface
    a=wp.array(psi,dtype=float,device=DEV); b=wp.zeros_like(a)
    for ax in range(3): wp.launch(blur,a.shape,[a,b,ax,s],device=DEV); a,b=b,a
    if near>0:      # thin film on the steel: iron out grid-scale dimples
        e=wp.clone(a); b=wp.zeros_like(a)
        for _ in range(4):
            for ax in range(3): wp.launch(blur,e.shape,[e,b,ax,near],device=DEV); e,b=b,e
        c=wp.zeros_like(a); wp.launch(mixw,a.shape,[a,e,float(M["XEc"]),M["NZ"]/2,float(np.tan(np.radians(M["half"]))),M["niku"],float(M["D"]),c],device=DEV); a=c
    vv,ii=wp.MarchingCubes.extract(a,0.0); V=vv.numpy(); F=ii.numpy().reshape(-1,3)
    k=Dmm/M["D"]; V=(V-np.array([M["XEc"],M["NY"]/2,M["NZ"]/2],np.float32))*k
    return V.astype(np.float32),F.astype(np.int32)
def halfthick(M,Dmm=7.0):
    t=np.tan(np.radians(M["half"])); return lambda d: t*np.maximum(d,0)*(1-M["niku"]*np.clip(d/(3*Dmm),0,1))
if __name__=="__main__":
    d,out=sys.argv[1:3]
    os.makedirs(out,exist_ok=True)
    for n in map(float,sys.argv[3].split(",")):
        V,F=mesh_dump(d,n); np.savez(f"{out}/m_{n:07.2f}.npz",v=V,f=F); print(n,len(V),len(F),V.min(0),V.max(0))
