import sys; sys.path.insert(0,'work/BODY'); import numpy as np, json, prev
from body import *; from poses import *; from scipy.optimize import minimize
b=Body(1); f=b.f; n=np.zeros_like(b.v); fn=np.cross(b.v[f[:,1]]-b.v[f[:,0]],b.v[f[:,2]]-b.v[f[:,0]])
for k in range(3): np.add.at(n,f[:,k],fn)
n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
def pad(j3,null,frac):   # pad vertex: palmar side of the distal phalanx
    a,c=b.t0[b.J[j3]],b.t0[b.J[null]]; x=a+(c-a)*frac; palmar=b.B0[b.J[j3]][:,2]; k=b.mask((j3,null)); d=b.v-x; ax=(c-a)/np.linalg.norm(c-a); q=np.abs(d@ax)*3-np.maximum(d@palmar,-.01)*0; cand=np.nonzero(k&(np.abs(d@ax)<.004))[0]; return cand,palmar
def pick(j,nu,fr):
    c,p=pad(j,nu,fr); s=[(n[c]@p*sg).max() for sg in(1,-1)]; x=b.t0[b.J[j]]+(b.t0[b.J[nu]]-b.t0[b.J[j]])*fr
    out=[]
    for sg in(1,-1):
        lat=np.linalg.norm(np.cross(b.v[c]-x,p),axis=1); g=c[n[c]@p*sg>.8]; out.append(g[np.argsort(np.linalg.norm(np.cross(b.v[g]-x,p),axis=1))[:4]])
    return out
# palmar sign: flexion moves the tip toward the palm
E0=b.E({}); E1=b.E({"r_index1_rz":.3}); t0=b.fk(E0)[1]; t1=b.fk(E1)[1]; sg=np.sign((t1-t0)[b.J["r_index_null"]]@b.B0[b.J["r_index3"]][:,2]); print("palmar = bone Z *",sg)
ip=pick("r_index3","r_index_null",.62)[0 if sg>0 else 1]; tp=pick("r_thumb3","r_thumb_null",.60)[0 if sg>0 else 1]; print(ip,tp)
sel=np.concatenate((ip,tp)); si,sw=b.m.si[sel],b.m.sw[sel]
K=["thumb0_ry","thumb0_rz","thumb1_rx","thumb1_ry","thumb1_rz","thumb2_rz","thumb3_rz","index1_rz","index2_rz","index3_rz","index1_ry"]; x0=np.array([.3,.35,0,0,.3,.3,.25,.55,.62,.28,0])
lo=np.array([-.3,-.3,-.35,-.35,-.1,-.05,.1,.2,.35,.12,-.12]); hi=np.array([.8,.8,.35,.35,.7,.6,.55,.85,1.0,.5,.12])
def ev(x):
    p={f"r_{k}":v for k,v in zip(K,x)}; E=b.E(p); R,t=b.fk(E); M=R@np.transpose(b.R0,(0,2,1)); T=t-np.einsum("nij,nj->ni",M,b.t0); v=sum(sw[:,k:k+1]*(np.einsum("nij,nj->ni",M[si[:,k]],b.v[sel])+T[si[:,k]]) for k in range(8)); nn=sum(sw[:,k:k+1]*np.einsum("nij,nj->ni",M[si[:,k]],n[sel]) for k in range(8)); return v[:len(ip)].mean(0),nn[:len(ip)].mean(0),v[len(ip):].mean(0),nn[len(ip):].mean(0)
def cost(x):
    a,na,c,nc=ev(x); d=c-a; na/=np.linalg.norm(na); nc/=np.linalg.norm(nc); g=d@na-.0012; lat=d-na*(d@na)
    return (g/.001)**2+(lat@lat)/.002**2+3*(1+na@nc)*4+.6*((x-x0)**2).sum()+50*(np.maximum(0,lo-x)**2+np.maximum(0,x-hi)**2).sum()*20
r=min((minimize(cost,x0+np.random.default_rng(i).normal(0,.12,len(x0)),method="Powell",options=dict(maxiter=6000,xtol=1e-4,ftol=1e-6)) for i in range(4)),key=lambda r:r.fun); a,na,c,nc=ev(r.x); print("cost",r.fun,"gap mm",(c-a)@na/np.linalg.norm(na)*1000,"normals",na@nc,dict(zip(K,r.x.round(3))))
json.dump(dict(zip(K,map(float,r.x))),open('work/BODY/pinch_solved.json','w'))
hv=b.mask(('r_wrist','r_thumb_null')); hf=b.f[hv[b.f].all(1)]; I=[]
for q in (relaxed,rest_on_arm,grip,pinch):
    v=b.skin(b.E(q('r')))
    for az,el in((110,-10),(20,30),(200,20),(290,10)): I.append(prev.img(v,hf,az,el,size=420))
prev.sheet(I,4,'stills/BODY/research/handposes.jpg',[f"{n}" for n in("relaxed","rest_on_arm","grip","pinch") for _ in range(4)])
