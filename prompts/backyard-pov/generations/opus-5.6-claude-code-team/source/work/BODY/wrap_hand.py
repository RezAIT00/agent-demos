"""Dense right-hand mesh (MHR LOD0 topology, midpoint-subdivided once) wrapped onto the scan, then un-posed into the rig's rest pose.
Out: hand_rest.npz  v (rest, body space m), f, uv0, si, sw, corr index data, col (scan colour, linear-ish sRGB 0-1), conf (0 = no scan data)"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import numpy as np, mhr, prev, time, body
import scipy.sparse as sp; from scipy.sparse.linalg import splu; from scipy.spatial import cKDTree
t0=time.time(); m0=mhr.MHR(0); m1=mhr.MHR(1); J=m0.J; dom=m0.si[np.arange(len(m0.v0)),m0.sw.argmax(1)]
REG=[j for j in range(J['r_wrist_twist'],J['r_thumb_null']+1)]+[J['r_lowarm_twist3_proc'],J['r_lowarm_twist4_proc'],J['r_lowarm_twist2_proc']]
H=np.nonzero(np.isin(dom,REG))[0]; fk=np.isin(m0.faces,H).all(1); inv=np.full(len(m0.v0),-1); used=np.unique(m0.faces[fk]); inv[used]=np.arange(len(used)); f=inv[m0.faces[fk]]
W=np.zeros((len(used),len(J))); np.add.at(W,(np.repeat(np.arange(len(used)),8),m0.si[used].ravel()),m0.sw[used].ravel())
z=np.load('work/BODY/hand_fit.npz'); names=[str(x) for x in z['names']]; p=z['p']; pose=dict(zip(names,p[6:6+len(names)])); beta=np.zeros(45); beta[40:45]=p[-5:]
base=m0.v0[used]+np.tensordot(beta,m0.sv[:,used],1)
# correctives live on LOD1: closest-point barycentric transfer matrix LOD0 -> LOD1
def closest(P,V,F,k=12):
    c=V[F].mean(1); _,I=cKDTree(c).query(P,k=k); best=np.full(len(P),1e9); bf=np.zeros(len(P),int); bb=np.zeros((len(P),3))
    for q in range(k):
        a,b,c_=V[F[I[:,q],0]],V[F[I[:,q],1]],V[F[I[:,q],2]]; e0,e1,d=b-a,c_-a,P-a; d00=(e0*e0).sum(1); d01=(e0*e1).sum(1); d11=(e1*e1).sum(1); d20=(d*e0).sum(1); d21=(d*e1).sum(1); de=d00*d11-d01*d01+1e-20; v=(d11*d20-d01*d21)/de; w=(d00*d21-d01*d20)/de; B=np.stack((1-v-w,v,w),1); B=np.clip(B,0,None); B/=B.sum(1,keepdims=True); x=B[:,:1]*a+B[:,1:2]*b+B[:,2:]*c_; dd=np.linalg.norm(P-x,axis=1); g=dd<best; best[g]=dd[g]; bf[g]=I[g,q]; bb[g]=B[g]
    return bf,bb,best
f1r=np.nonzero(np.isin(m1.si[np.arange(len(m1.v0)),m1.sw.argmax(1)],REG+[J['r_lowarm_twist1_proc'],J['r_lowarm']]))[0]; F1=m1.faces[np.isin(m1.faces,f1r).any(1)]
def subdiv(V,F,*att):
    e=np.sort(np.concatenate((F[:,[0,1]],F[:,[1,2]],F[:,[2,0]])),1); ue,ix=np.unique(e,axis=0,return_inverse=True); ix=ix.reshape(-1)+len(V); n=len(F); a,b,c=ix[:n],ix[n:2*n],ix[2*n:]
    F2=np.concatenate((np.stack((F[:,0],a,c),1),np.stack((a,F[:,1],b),1),np.stack((c,b,F[:,2]),1),np.stack((a,b,c),1))); return [np.concatenate((x,(x[ue[:,0]]+x[ue[:,1]])/2)) for x in (V,)+att]+[F2]
uvf=m0.uvf[fk]
base2,W2,f2=subdiv(base,f,W)
# uv: subdivide on its own index set, stay per-corner
uvs,uvf2=subdiv(m0.uv.astype(float),uvf)
bf,bb,dd=closest(base2,m1.v0+np.tensordot(beta,m1.sv,1),F1); print('dense hand',len(base2),'faces',len(f2),'transfer dist cm',dd.max().round(3),round(time.time()-t0,1),'s')
jp=m0.jparams(pose); h=m1.activ(jp); k=np.nonzero(h>1e-6)[0]; c1=np.tensordot(h[k],m1.corr[k].astype(np.float32),1); corr=(c1[F1[bf]]*bb[:,:,None]).sum(1)
M,T=m0.mats(jp); Mv=np.einsum('vj,jab->vab',W2,M); Tv=W2@T; posed=np.einsum('vab,vb->va',Mv,base2+corr)+Tv
R0,tw,_=m0.fk(m0.jparams({})); tw=tw[J['r_wrist']]; posed=(posed-tw)@z['R'].T+z['t']
n=len(posed); e=np.unique(np.sort(np.concatenate((f2[:,[0,1]],f2[:,[1,2]],f2[:,[2,0]])),1),axis=0); A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); deg=np.asarray(A.sum(1)).ravel(); L=sp.eye(n)-sp.diags(1/deg)@A
s=np.load('work/BODY/research/scan.npz'); Ax=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); SV=(s['v']*100)@Ax.T; SF=s['f']
def nrm(v,f):
    q=np.zeros_like(v); a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3): np.add.at(q,f[:,k],a)
    return q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-12)
SN=nrm(SV,SF); v0=s['v']; lo,hi=v0.min(0),v0.max(0); span=max(hi[0]-lo[0],hi[2]-lo[2])*1.06; cx,cz=(lo[0]+hi[0])/2,(lo[2]+hi[2])/2; u=((v0[:,0]-cx)/span+.5)*1000; w=(.5-(v0[:,2]-cz)/span)*1000; col=s['c']; lum=col.mean(1); sat=col[:,0]-col[:,2]
good=(u<640)&~((w>480)&(u>440)&((lum<.17)|(sat<.06)))&(u+.55*(w-500)<622)&~((w>690)&(u>500)); S=np.nonzero(good)[0]; kt=cKDTree(SV[S])
BE=np.sort(np.concatenate((SF[:,[0,1]],SF[:,[1,2]],SF[:,[2,0]])),1); inS=np.zeros(len(SV),bool); inS[S]=1; cut=np.unique(BE[inS[BE[:,0]]^inS[BE[:,1]]]); bd=cKDTree(SV[cut]).query(posed)[0]; edgef=np.clip((bd-.35)/1.1,0,1); edgef=edgef*edgef*(3-2*edgef)
jd=W2.argmax(1); wf=lambda a:W2[:,[J[x] for x in a]].sum(1); web=np.zeros(n)
for a,b_ in(('index','middle'),('middle','ring'),('ring','pinky')):
    s_=np.minimum(W2[:,J[f'r_{a}1']],W2[:,J[f'r_{b_}1']]); web=np.maximum(web,np.clip(s_/max(s_.max(),1e-6)*1.6-.35,0,1))
def blob(uu,ww,front,r):   # pixel on the az=0 (front) or az=180 grid view -> smooth radial mask on the model
    x=((uu/1000-.5) if front else -(uu/1000-.5))*span+cx; zz=(.5-ww/1000)*span+cz; h_=np.hypot(v0[:,0]-x,v0[:,2]-zz)<.0015; c_=SV[h_&(SN[:,2]*(1 if front else -1)>.2)].mean(0); return np.exp(-(np.linalg.norm(posed-c_,axis=1)/r)**2)
stiff=np.maximum.reduce([web,blob(814,517,False,.62),blob(120,622,True,.85),blob(785,612,False,.55)])
v=posed.copy(); wr=(posed-z['t'])@(z['R']@((R0 is not None)*np.array([0,0,0.]))) if False else None
ax=(posed[W2[:,J['r_middle1']].argmax()]-z['t']); ax/=np.linalg.norm(ax); along=(posed-z['t'])@ax
for lam in (60,25,10,4,1.6,.7,.35):
    nn=nrm(v,f2); d,i=kt.query(v,k=6); q=S[i]; cosn=np.einsum('ij,ikj->ik',nn,SN[q]); score=d+(cosn<.5)*9; b=score.argmin(1); r=np.arange(n); q=q[r,b]; ds=d[r,b]; ok=(cosn[r,b]>.5)&(ds<.45)
    tgt=v+nn*np.einsum('ij,ij->i',SV[q]-v,nn)[:,None]*1.0; tgt=.75*tgt+.25*SV[q]
    conf=ok*np.clip((along-.3)/1.4,0,1)*np.clip(1-(ds-.25)/.2,0,1)*edgef; conf=conf*(1-.93*stiff*(lam<20)); Wd=sp.diags(conf+1e-5); SL=sp.diags(np.sqrt(1+np.clip(30/lam,0,60)*stiff)); K=(Wd+lam*(L.T@SL@SL@L)+1e-3*sp.eye(n)).tocsc(); lu=splu(K); D=np.stack([lu.solve(conf*(tgt-posed)[:,k]) for k in range(3)],1); v=posed+D
    print('lam',lam,'ok',ok.mean().round(3),'rms to scan mm',round(float(np.sqrt((np.einsum('ij,ij->i',SV[q]-v,SN[q])[ok&(along>2)]**2).mean())*10),3),round(time.time()-t0,1),'s',flush=True)
# colour: average of 4 nearest scan verts
d,i=kt.query(v,k=4); wt=1/(d+.005); wt/=wt.sum(1,keepdims=True); C=(col[S[i]]*wt[:,:,None]).sum(1)
# un-pose
q=(v-z['t'])@z['R']+tw-Tv; rest=np.linalg.solve(Mv,q[:,:,None])[:,:,0]-corr
# move into the BODY rest pose (skeleton scales) with the same blend weights, metres
b=body.Body(1); M2,T2=m0.mats(b.jp0); r2=np.einsum('vab,vb->va',np.einsum('vj,jab->vab',W2,M2),rest)+W2@T2; r2=(r2-b.org)@body.W.T*b.k
np.savez_compressed('work/BODY/hand_rest.npz',v=r2,f=f2,uv=uvs,uvf=uvf2,W=W2.astype(np.float32),bf=bf,bb=bb,F1=F1,col=C,conf=conf,posed=v,stiff=stiff,edgef=edgef,valid=np.clip(1-(kt.query(posed)[0]-.12)/.12,0,1)*edgef)
B=lambda x:np.stack((x[:,0],-x[:,2],x[:,1]),1); I=[]; keep=np.isin(SF,S).all(1); ce=(B(SV[S]).min(0)+B(SV[S]).max(0))/2
for az in(0,180): I+=[prev.img(B(v),f2,az,0,size=900,center=ce,span=21),prev.img(B(v),f2,az,0,size=900,center=ce,span=21,vc=C[:,::-1]*290)]
hv=np.isin(W2.argmax(1),range(J['r_wrist'],J['r_thumb_null']+1)); hf=f2[hv[f2].all(1)]; I+=[prev.img(r2,hf,110,-10,size=900),prev.img(r2,hf,290,10,size=900,vc=C[:,::-1]*290)]
prev.sheet(I,2,'stills/BODY/research/wrap.jpg'); print('done',round(time.time()-t0,1))
