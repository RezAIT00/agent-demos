"""Fit the MHR right hand (pose, finger lengths, hand shape) to the real-man scan. MHR space, cm. Output: hand_fit.npz (params) + preview."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import numpy as np, mhr, prev, time
from scipy.spatial import cKDTree
m=mhr.MHR(1); J=m.J; dom=m.si[np.arange(len(m.v0)),m.sw.argmax(1)]; H=np.nonzero((dom>=J['r_wrist'])&(dom<=J['r_thumb_null']))[0]
z=np.load('work/BODY/research/scan.npz'); A=np.array([[1.,0,0],[0,0,1],[0,-1,0]]); sv=(z['v']*100)@A.T; sf=z['f']   # Blender axes -> Y up right handed, cm
n=np.zeros_like(sv); fn=np.cross(sv[sf[:,1]]-sv[sf[:,0]],sv[sf[:,2]]-sv[sf[:,0]])
for k in range(3): np.add.at(n,sf[:,k],fn)
n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
# pixel -> 3D on the az=0 grid picture (1000 px, span = max extent*1.06, looking along +Y blender)
v0=z['v']; lo,hi=v0.min(0),v0.max(0); sp=max(hi[0]-lo[0],hi[2]-lo[2])*1.06; cx,cz=(lo[0]+hi[0])/2,(lo[2]+hi[2])/2
def px(u,w,r=.0012):
    x=(u/1000-.5)*sp+cx; zz=(.5-w/1000)*sp+cz; d=np.hypot(v0[:,0]-x,v0[:,2]-zz); return sv[np.argmin(d)] if d.min()>r else sv[d<r].mean(0)
TIP=np.array([px(*p) for p in((518,192),(148,246),(40,363),(35,484),(94,616))]); WEB=np.array([px(*p) for p in((492,398),(300,415),(262,492),(268,578))])
colr=z['c']; skin=(v0[:,0]<cx+(592/1000-.5)*sp)   # drop watch and sleeve: keep left of the strap
u=((v0[:,0]-cx)/sp+.5)*1000; w=(.5-(v0[:,2]-cz)/sp)*1000; lum=colr.mean(1); sat=colr[:,0]-colr[:,2]
hand=(u<640)&~((w>480)&(u>455)&((lum<.16)|(sat<.05)))&(u+.55*(w-500)<632)&~((w>690)&(u>505)); print('scan hand verts',hand.sum())
S=np.nonzero(hand)[0]; kt=cKDTree(sv[S]); sub=S[np.random.default_rng(0).choice(len(S),3500,replace=False)]
# params
F=("index","middle","ring","pinky"); PN=["thumb0_ry","thumb0_rz","thumb1_rx","thumb1_ry","thumb1_rz","thumb2_rz","thumb3_rz"]+[f"{f}1_{a}" for f in F for a in("ry","rz","rx")]+[f"{f}{k}_rz" for f in F for k in(2,3)]
SN=["scale_r_hands"]+[f"scale_r_{f}{q}" for f in("thumb",)+F for q in("1_length","1_offset","2_length","3_length","_null_tx")]
names=[f"r_{p}" for p in PN]+SN; nb=5; NP=6+len(names)+nb; prior=np.concatenate((np.zeros(6),[.35,.35,.2,.2,.35,.4,.35]+[.25,.5,.12]*4+[.45,.3]*4,[.06]+[.12,.12,.08,.08,.1]*5,np.full(5,1.5)))
P0=np.zeros(NP); si,sw=m.si[H],m.sw[H]; cH=m.corr[:,H].astype(np.float32); rest=m.v0[H].astype(float); svH=m.sv[40:45][:,H]
hf=m.faces[np.isin(m.faces,H).all(1)]; inv=np.full(len(m.v0),-1); inv[H]=np.arange(len(H)); hf=inv[hf]
def rot(r):
    a=np.linalg.norm(r); 
    if a<1e-9: return np.eye(3)
    k=r/a; K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
W0=m.fk(m.jparams({})); Rw,tw=W0[0][J['r_wrist']],W0[1][J['r_wrist']]
G0=[np.eye(3),np.zeros(3)]
def ev(p,corr=True):
    jp=m.jparams(dict(zip(names,p[6:6+len(names)]))); v=rest+np.tensordot(p[-nb:],svH,1)
    if corr:
        h=m.activ(jp); k=np.nonzero(h>1e-5)[0]; v=v+(np.tensordot(h[k],cH[k],1) if len(k) else 0)
    M,T=m.mats(jp); o=np.zeros_like(v)
    for k in range(8): j=si[:,k]; o+=sw[:,k:k+1]*(np.einsum('nij,nj->ni',M[j],v)+T[j])
    return (o-tw)@(rot(p[:3])@G0[0]).T+G0[1]+p[3:6]
def nrm(v):
    q=np.zeros_like(v); f=np.cross(v[hf[:,1]]-v[hf[:,0]],v[hf[:,2]]-v[hf[:,0]])
    for k in range(3): np.add.at(q,hf[:,k],f)
    return q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-12)
v=ev(P0); dH=dom[H]
tipI=[]
for f in("thumb",)+F:
    k=np.nonzero(np.isin(dH,[J[f'r_{f}3'],J[f'r_{f}_null']]))[0]; a=W0[1][J[f'r_{f}_null']]-W0[1][J[f'r_{f}3']]; tipI.append(k[np.argmax((rest[k]-tw)@a)])
def wj(j): return (sw*(si==J[j])).sum(1)
webI=[]
for a,b in(("thumb1","index1"),("index1","middle1"),("middle1","ring1"),("ring1","pinky1")):
    s=np.minimum(wj('r_'+a),wj('r_'+b)); mid=(W0[1][J['r_'+a]]+W0[1][J['r_'+b]])/2-tw; ax=mid/np.linalg.norm(mid); c=np.nonzero(s>.5*s.max())[0] if s.max()>.05 else None
    if c is None: q=(W0[1][J['r_thumb2']]+W0[1][J['r_index1']])/2; webI.append(int(np.argmin(np.linalg.norm(rest-q,axis=1)))); continue
    webI.append(c[np.argmax((rest[c]-tw)@ax)])
# initial similarity-free rigid alignment on tips+webs
L=np.concatenate((TIP,WEB)); li=np.array(tipI+webI); X=v[li]; mx,ml=X.mean(0),L.mean(0); U,_,Vt=np.linalg.svd((X-mx).T@(L-ml)); D=np.diag([1,1,np.sign(np.linalg.det(Vt.T@U.T))]); G0=[Vt.T@D@U.T,None]; G0[1]=ml-G0[0]@mx
print('init landmark rms cm',np.sqrt(((ev(P0)[li]-L)**2).sum(1).mean()).round(2))
p=P0.copy(); palmcut=np.array([(x-tw)@((W0[1][J['r_middle1']]-tw)/8.2) for x in rest]); use=palmcut>1.8
for it in range(46):
    corr=it>12; v=ev(p,corr); wl=1.0 if it<10 else (.25 if it<22 else .03); wd=0. if it<6 else 1.; nn=nrm(v)
    d,i=kt.query(v); q=S[i]; ok=use&(np.einsum('ij,ij->i',nn,n[q])>.45)&(d<(1.6 if it<16 else .7)); q=q[ok]; d2,i2=cKDTree(v).query(sv[sub]); ok2=(d2<(1.6 if it<16 else .7))&(np.einsum('ij,ij->i',nn[i2],n[sub])>.4)&(palmcut[i2]>2.2)
    def res(p):
        v=ev(p,corr); r=[wl*4*(v[li]-L).ravel()]
        if wd: e=v[ok]-sv[q]; r+=[wd*np.einsum('ij,ij->i',e,n[q]),.25*e.ravel()/1.7,wd*.8*np.einsum('ij,ij->i',v[i2[ok2]]-sv[sub[ok2]],n[sub[ok2]])]
        pr=np.where(prior>0,p/np.where(prior>0,prior,1),0); r.append((1.6 if it<16 else .8)*pr); return np.concatenate(r)
    r0=res(p); Jm=np.empty((len(r0),NP)); 
    for a in range(NP): e=p.copy(); h=1e-3; e[a]+=h; Jm[:,a]=(res(e)-r0)/h
    dp=np.linalg.solve(Jm.T@Jm+np.eye(NP)*(.5 if it<16 else .05),-Jm.T@r0); dp=np.clip(dp,-.35,.35); p=p+dp; G0=[rot(p[:3])@G0[0],G0[1]+p[3:6]]; p[:6]=0
    if it%9==0 or it==45: print(it,'pt-plane rms mm',(np.sqrt((np.einsum('ij,ij->i',ev(p,corr)[ok]-sv[q],n[q])**2).mean())*10).round(2),'landmark mm',(np.sqrt(((ev(p,corr)[li]-L)**2).sum(1).mean())*10).round(2),'used',ok.sum(),flush=True)
np.savez('work/BODY/hand_fit.npz',p=p,names=np.array(names),R=G0[0],t=G0[1],H=H,tips=TIP)
print({k:round(float(x),3) for k,x in zip(names,p[6:])}); print('beta',p[-5:].round(2))
v=ev(p); B=lambda x:np.stack((x[:,0],-x[:,2],x[:,1]),1); c=B(sv[S]); ce=(c.min(0)+c.max(0))/2; I=[]
keep=np.isin(sf,S).all(1)
for az,el in((0,0),(180,0),(90,30)): I+=[prev.img(B(v),hf,az,el,size=520,center=ce,span=.21*100),prev.img(B(sv),sf[keep],az,el,size=520,center=ce,span=21,vc=colr[:,::-1]*290)]
prev.sheet(I,4,'stills/BODY/research/fit1.jpg')
