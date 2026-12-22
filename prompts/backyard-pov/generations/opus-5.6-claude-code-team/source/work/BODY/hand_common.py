"""Loads the dense right hand + local finger frames (rest pose, metres)."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import numpy as np, body
HR=os.path.join(os.path.dirname(os.path.abspath(__file__)),"hand_rest.npz")
FN=("thumb","index","middle","ring","pinky")
def nrm(v,f):
    q=np.zeros_like(v); a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3): np.add.at(q,f[:,k],a)
    return q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-15)
def edges(f): return np.unique(np.sort(np.concatenate((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),1),axis=0)
def smooth(x,e,n,lam=.5):
    x=np.array(x,float); c=np.zeros(len(x)); np.add.at(c,e.ravel(),1.); sh=(-1,)+(1,)*(x.ndim-1)
    for _ in range(n):
        a=np.zeros_like(x); np.add.at(a,e[:,0],x[e[:,1]]); np.add.at(a,e[:,1],x[e[:,0]]); x=x+lam*(a/c.reshape(sh)-x)
    return x
class Hand:
    def __init__(s):
        z=np.load(HR); s.b=body.Body(1); s.v,s.f,s.W,s.col,s.posed=z["v"],z["f"],z["W"],z["col"],z["posed"]; s.stiff=z["stiff"]; s.edgef=z["valid"]; s.J=s.b.J; s.bf,s.bb,s.F1=z["bf"],z["bb"],z["F1"]
        s.e=edges(s.f); a=s.b.t0[s.J["r_wrist"]]; el=s.b.t0[s.J["r_lowarm"]]; d=(el-a)/np.linalg.norm(el-a); m=np.maximum(np.clip(((s.v-a)@d-.006)/.014,0,1),.9*np.clip(smooth(1-np.clip(s.edgef,0,1),s.e,8)*1.6-.15,0,1)); k_=np.zeros(len(s.v)); wi=s.W[:,[s.J['r_index1'],s.J['r_thumb1'],s.J['r_thumb0'],s.J['r_wrist']]]; web=np.clip(4*wi[:,0]*(wi[:,1:].sum(1)),0,1); web=np.maximum(web,np.clip(4*wi[:,1]*wi[:,3],0,1)); m=np.maximum(m,np.clip(smooth(np.maximum(web,np.clip(s.stiff,0,1)),s.e,12)*1.5,0,.95))[:,None]   # defacet: forearm comes from linear subdivision
        deg=np.bincount(s.e.ravel(),minlength=len(s.v)); be=s.f[:,[0,1,1,2,2,0]].reshape(-1,2); be=np.sort(be,1); q,c_=np.unique(be,axis=0,return_counts=True); bd=np.zeros(len(s.v),bool); bd[q[c_==1].ravel()]=1; m[bd]=0
        for nm in("v","posed"):
            x=getattr(s,nm).astype(float)
            for _ in range(6):
                for lam in(.6,)*8+(-.62,)*7: x+= m*(smooth(x,s.e,1,1.)-x)*lam
            setattr(s,nm,x)
        s.n=nrm(s.v,s.f); s.fr={}
        for f in FN:
            j=s.J[f"r_{f}3"]; nu=s.J[f"r_{f}_null"]; o=s.b.t0[j]; y=s.b.t0[nu]-o; L=np.linalg.norm(y); y/=L; zz=-s.b.B0[j][:,2]; zz=zz-y*(zz@y); zz/=np.linalg.norm(zz); x=np.cross(y,zz)
            k=s.W[:,[j,nu]].sum(1)>.5; s.fr[f]=dict(o=o,x=x,y=y,z=zz,tip=float(((s.v[k]-o)@y).max()),k=k,L=L)
    def loc(s,f,p=None):
        q=s.fr[f]; d=(s.v if p is None else p)-q["o"]; return np.stack((d@q["x"],d@q["y"],d@q["z"]),1)*1000   # mm: across, along (DIP=0), dorsal
