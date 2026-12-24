"""m/K1 (raw export) -> m/final: outward faces (positive volume), light Taubin smoothing, volume restored. python polish.py SRC DST"""
import sys,os,glob,shutil,numpy as np,scipy.sparse as sp
from concurrent.futures import ProcessPoolExecutor
vol=lambda v,f:float((np.cross(v[f[:,0]],v[f[:,1]])*v[f[:,2]]).sum()/6)
def one(a):
    p,q,it=a; z=np.load(p); v=z["v"].astype(np.float64); f=z["f"].astype(np.int32); V0=vol(v,f)
    if V0<0: f=f[:,::-1].copy(); V0=-V0
    n=len(v); i=np.concatenate([f[:,0],f[:,1],f[:,2],f[:,1],f[:,2],f[:,0]]); j=np.concatenate([f[:,1],f[:,2],f[:,0],f[:,0],f[:,1],f[:,2]]); A=sp.csr_matrix((np.ones(len(i)),(i,j)),(n,n)); A.data[:]=1; dg=np.maximum(np.asarray(A.sum(1)).ravel(),1); L=sp.diags(1/dg)@A
    u=v
    for k in range(it):
        for lam in (.5,-.52): u=u+lam*(L@u-u)
    np.savez(q,v=u.astype(np.float32),f=f); return os.path.basename(p),V0,vol(u,f),float(np.abs(u-v).max())
if __name__=="__main__":
    s,d=sys.argv[1:3]; it=int(sys.argv[3]) if len(sys.argv)>3 else 6; os.makedirs(d,exist_ok=True); shutil.copy(s+"/blade.json",d); F=sorted(glob.glob(s+"/f*.npz"))
    with ProcessPoolExecutor(6) as ex: R=list(ex.map(one,[(p,d+"/"+os.path.basename(p),it) for p in F],chunksize=4))
    print(len(R),"frames; vol before/after min max",min(r[1] for r in R),max(r[1] for r in R),min(r[2] for r in R),max(r[2] for r in R),"max move mm",max(r[3] for r in R))
