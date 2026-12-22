"""Refines the dense hand near the nails, sculpts cuticle and side folds, builds separate nail plates. Out: hand_detail.npz (skin) and nails in the same file."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from hand_common import *; import scipy.sparse as sp, prev, time
t0=time.time(); h=Hand(); u=np.load(os.path.join(os.path.dirname(HR),"hand_uv.npz")); UV=u["uv"].astype(float); PALM=u["palm"]
# nail: centre across x0, from the tip back to the free edge (e0) and to the cuticle (e1), width, tilt deg (mm, read from the scan)
N=dict(thumb=(4.6,3.0,16.0,14.6,20.),index=(.6,2.4,12.9,11.6,2.),middle=(.7,3.4,13.9,12.4,3.),ring=(1.5,3.2,13.9,11.8,3.),pinky=(1.2,2.6,11.8,9.2,3.))
nC=h.b.m.v0.shape[0]; C=sp.csr_matrix((h.bb.ravel(),(np.repeat(np.arange(len(h.v)),3),h.F1[h.bf].ravel())),shape=(len(h.v),nC)); W=sp.csr_matrix(np.where(h.W>1e-4,h.W,0))
v,f,col,posed,stiff,edgef=h.v.copy(),h.f.copy(),h.col.copy(),h.posed.copy(),h.stiff,h.edgef; F={}
def sdf(a,b,w,L,r,rt):   # rounded box, a across, b along (+ = free edge), corner radius r at the cuticle, rt at the free edge
    rr=np.where(b<0,r,rt); qx=np.abs(a)-w/2+rr; qy=np.abs(b)-L/2+rr; return np.minimum(np.maximum(qx,qy),0)+np.hypot(np.maximum(qx,0),np.maximum(qy,0))-rr
for n in FN:   # frames and a quadratic plate fitted to the scanned nail bed
    x0,e0,e1,w,tilt=N[n]; q=h.fr[n]; l=h.loc(n); T=q["tip"]*1000; yc=T-(e0+e1)/2; L=e1-e0; k=np.nonzero(q["k"]&(l[:,2]>0)&(np.hypot(l[:,0]-x0,l[:,1]-yc)<2.5))[0]; c=h.v[k].mean(0); nn=h.n[k].mean(0); nn/=np.linalg.norm(nn)
    t=np.radians(tilt); ay=q["y"]*np.cos(t)+q["x"]*np.sin(t); ay-=nn*(ay@nn); ay/=np.linalg.norm(ay); ax=np.cross(ay,nn); d=(h.v-c)*1000; a,b,z=d@ax,d@ay,d@nn; s=q["k"]&(np.abs(a)<w/2*1.02)&(np.abs(b)<L/2)&(z>-5)&(h.n@nn>.1)
    A=np.stack((np.ones(s.sum()),a[s],b[s],a[s]**2,a[s]*b[s],b[s]**2),1); co=np.linalg.lstsq(A,z[s],rcond=None)[0]; print(n,'fit rms mm',np.std(A@co-z[s]).round(3),'curv',co[3:].round(4)); co[3]=min(co[3],-.036 if n!="thumb" else -.026); co[5]=np.clip(co[5],-.012,-.003); F[n]=dict(c=c,ax=ax,ay=ay,az=nn,w=w,L=L,co=co,r=w*.40,rt=w*.22)
def nl(p,n): q=F[n]; d=(p-q["c"])*1000; return d@q["ax"],d@q["ay"],d@q["az"]
def plate(n,a,b): co=F[n]["co"]; return co[0]+co[1]*a+co[2]*b+co[3]*a*a+co[4]*a*b+co[5]*b*b
# local refinement
wx=h.b.t0[h.J['r_wrist']]; wa=wx-h.b.t0[h.J['r_lowarm']]; wa/=np.linalg.norm(wa)
for lev,(thr,band) in enumerate(((2.4,None),(1.35,None),(.42,3.0),(.24,1.6),(.15,.75))):   # first the whole hand and wrist to about 1 mm, then finer around the nails
    e=edges(f); ln=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)*1000; mid=(v[e[:,0]]+v[e[:,1]])/2; fl=np.zeros(len(e),bool)
    for n in FN: a,b,z=nl(mid,n); sd=sdf(a,b,F[n]["w"],F[n]["L"],F[n]["r"],F[n]["rt"]); fl|=(np.abs(sd)<(band or 0))&(np.abs(z-plate(n,np.clip(a,-9,9),b))<4)&(ln>thr)
    if band is None: fl=(ln>thr)&((mid-wx)@wa>-.055)
    key=e[:,0]*10**7+e[:,1]; nid=np.full(len(e),-1); nid[fl]=np.arange(fl.sum())+len(v); s_=e[fl]
    M=sp.csr_matrix((np.full(2*len(s_),.5),(np.repeat(np.arange(len(s_)),2),s_.ravel())),shape=(len(s_),len(v)))
    look=lambda a,b: nid[np.searchsorted(key,np.minimum(a,b)*10**7+np.maximum(a,b))]
    m=np.stack([look(f[:,i],f[:,(i+1)%3]) for i in range(3)],1); cnt=(m>=0).sum(1); nf=[f[cnt==0]]; nu=[UV[cnt==0]]; npal=[PALM[cnt==0]]
    for c_ in (1,2,3):
        k=np.nonzero(cnt==c_)[0]
        if not len(k): continue
        # rotate so the pattern is canonical
        r=np.zeros(len(k),int); mk=m[k]>=0
        if c_==1: r=mk.argmax(1)
        if c_==2: r=(np.argmin(mk,1)+1)%3
        ix=(r[:,None]+np.arange(3))%3; g=np.take_along_axis(f[k],ix,1); mm=np.take_along_axis(m[k],ix,1); uu=np.take_along_axis(UV[k],ix[:,:,None],1); um=[(uu[:,i]+uu[:,(i+1)%3])/2 for i in range(3)]; a,b,c=g.T; p,q,s=mm.T; ua,ub,uc=uu[:,0],uu[:,1],uu[:,2]
        T_={1:[(a,p,c,ua,um[0],uc),(p,b,c,um[0],ub,uc)],2:[(p,b,q,um[0],ub,um[1]),(a,p,q,ua,um[0],um[1]),(a,q,c,ua,um[1],uc)],3:[(a,p,s,ua,um[0],um[2]),(p,b,q,um[0],ub,um[1]),(s,q,c,um[2],um[1],uc),(p,q,s,um[0],um[1],um[2])]}[c_]
        for t in T_: nf.append(np.stack(t[:3],1)); nu.append(np.stack(t[3:],1)); npal.append(PALM[k])
    cur={}
    if band is None:   # round the new points with the surface normals instead of leaving them on the flat edge
        for nm_,x in (("v",v),("posed",posed)): N_=nrm(x.astype(float),f); a_,b_=s_[:,0],s_[:,1]; md=(x[a_]+x[b_])/2; cur[nm_]=.62*.5*(np.einsum('ij,ij->i',x[a_]-md,N_[a_])[:,None]*N_[a_]+np.einsum('ij,ij->i',x[b_]-md,N_[b_])[:,None]*N_[b_])
    n0=len(v); f=np.concatenate(nf); UV=np.concatenate(nu); PALM=np.concatenate(npal); ap=lambda x: np.concatenate((x,M@x)); v,col,posed,stiff,edgef=map(ap,(v,col,posed,stiff,edgef)); W=sp.vstack((W,M@W)).tocsr(); C=sp.vstack((C,M@C)).tocsr()
    if cur: v[n0:]+=cur['v']; posed[n0:]+=cur['posed']
e=edges(f); fine=np.zeros(len(v),bool); print('refined',len(v),len(f),round(time.time()-t0,1),'s')
nailsd=np.full(len(v),9.); bed=np.zeros(len(v))
rng=np.random.default_rng(3); pl=[]
for i,n in enumerate(FN):
    q=F[n]; a,b,z=nl(v,n); near=(np.hypot(a/(q["w"]/2+4),b/(q["L"]/2+4))<1)&(z>-6); sd=sdf(a,b,q["w"],q["L"],q["r"],q["rt"]); P_=plate(n,np.clip(a,-q["w"]/2-1.5,q["w"]/2+1.5),b)
    front=np.clip((b-(q["L"]/2-1.6))/1.2,0,1)   # 1 at the free edge
    prox=np.clip((-b-(q["L"]/2-2.6))/1.6,0,1); wob=.12*np.sin(a*1.7+i)+.08*np.sin(a*4.1+2*i)
    ins=1/(1+np.exp((sd+.12)/.10)); target=P_-.42-.35*front; z1=z*(1-ins)+target*ins        # nail bed sits under the plate
    hump=np.exp(-((sd-.75-wob*prox)/.62)**2)*(sd>-.2); lip=np.exp(-((sd-.18-wob*prox)/.20)**2)
    base=np.maximum(z1,(P_-.05-np.clip(sd,0,9)*.32)) if n else z1; out=(sd>-.05)&(front<.98); lift=np.clip(1-sd/2.4,0,1)**2*(1-front)
    z2=np.where(out,z1+(np.maximum(z1,P_+.04-.42*np.clip(sd-.2,0,9)**1.25)-z1)*lift+.20*hump*(1-front)+.11*lip*(1-front)*(.5+.6*prox),z1); groove=np.exp(-((sd+.02)/.09)**2)*.0
    tip=(front>0)&(sd>-.3)&(sd<1.6); z2=np.where(tip,z2-.38*front*np.exp(-(np.clip(sd,-.3,9)/.8)**2),z2)
    dz=np.where(near,z2-z,0); w_=np.clip((5.0-np.maximum(sd,0))/2.5,0,1); v+= (dz*w_*1e-3)[:,None]*q["az"]; nailsd=np.where(near,np.minimum(nailsd,sd),nailsd); bed=np.maximum(bed,near*ins)
    # plate mesh
    nu_,nv=44,48; s,t=np.meshgrid(np.linspace(-1,1,nu_),np.linspace(0,1,nv)); half=q["w"]/2+.22; y=-q["L"]/2-1.1+t*(q["L"]+1.1); fe=.55+.18*np.sin(s*2.3+i*1.7)+.10*np.sin(s*7+i); round_=-(np.abs(s)**2.6)*q["rt"]*.95+0
    yy=y+(t**6)*(fe+round_); xx=s*half*(1-.10*(1-t)**3*0)*(1-.06*np.clip((t-.86)/.14,0,1)); zz=plate(n,xx,yy)+.02-(np.abs(s)**8)*.30-np.clip((-yy-(q["L"]/2-.7))/1.8,0,1)**1.5*.55
    zz+=.012*np.sin(s*23+i)*np.exp(-(s*1.1)**2)+.008*np.sin(s*41+2*i); topz=zz; botz=zz-.36
    P3=lambda x,yq,zq: q["c"]+(np.stack((x,yq,zq),-1)@np.stack((q["ax"],q["ay"],q["az"])))*1e-3
    vt=np.concatenate((P3(xx,yy,topz).reshape(-1,3),P3(xx*.985,yy-.10*t**6,botz).reshape(-1,3))); idx=np.arange(nu_*nv).reshape(nv,nu_); Q=np.stack((idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]),-1).reshape(-1,4); off=nu_*nv; ring=np.concatenate((idx[0,:-1],idx[:-1,-1],idx[-1,::-1][:-1],idx[::-1,0][:-1])); R2=np.roll(ring,-1); side=np.stack((ring,ring+off,R2+off,R2),1)
    quad=np.concatenate((Q,Q[:,::-1]+off,side)); uvn=np.concatenate((np.stack((s,t),-1).reshape(-1,2),)*2)*[.5,1]+[.5,0]; fr=h.fr[n]; pl.append(dict(v=vt,q=quad,uv=uvn,size=(half*2,q["L"]+1.1)))
# light clean-up of the skin around the folds only
ns=nrm(v,f); m=np.clip(1-np.abs(nailsd-.5)/2.5,0,1)[:,None]*.5; v=v*(1-m)+smooth(v,e,2)*m
np.savez_compressed(os.path.join(os.path.dirname(HR),"hand_detail.npz"),v=v,f=f,uv=UV.astype(np.float32),palm=PALM,col=col,posed=posed,stiff=stiff,edgef=edgef,nailsd=nailsd,bed=bed,Wd=W.data.astype(np.float32),Wi=W.indices,Wp=W.indptr,Cd=C.data.astype(np.float32),Ci=C.indices,Cp=C.indptr,nC=nC,**{f"nail_{n}_{k}":np.asarray(x[k]) for n,x in zip(FN,pl) for k in x},**{f"nf_{n}_{k}":F[n][k] for n in FN for k in F[n]})
I=[]
for n,x in zip(FN,pl):
    q=F[n]; B=np.stack((q["ax"],q["ay"],q["az"]),1); near=np.linalg.norm(v-q["c"],axis=1)<.02; ff=f[near[f].all(1)]; tri=np.concatenate((x["q"][:,:3],x["q"][:,[0,2,3]])); V=np.concatenate(((v-q["c"])@B,(x["v"]-q["c"])@B))*1000; FF=np.concatenate((ff,tri+len(v))); vc=np.concatenate((np.tile([150,175,205.],(len(v),1)),np.tile([190,190,225.],(len(x["v"]),1))))
    I.append(prev.img(V,FF,20,62,size=480,center=(0,0,0),span=24,vc=vc,light=(-.6,-.45,.75))); 
for n,x in zip(FN,pl):
    q=F[n]; B=np.stack((q["ax"],q["ay"],q["az"]),1); near=np.linalg.norm(v-q["c"],axis=1)<.02; ff=f[near[f].all(1)]; tri=np.concatenate((x["q"][:,:3],x["q"][:,[0,2,3]])); V=np.concatenate(((v-q["c"])@B,(x["v"]-q["c"])@B))*1000; FF=np.concatenate((ff,tri+len(v))); vc=np.concatenate((np.tile([150,175,205.],(len(v),1)),np.tile([190,190,225.],(len(x["v"]),1))))
    I.append(prev.img(V,FF,70,25,size=480,center=(0,0,0),span=24,vc=vc,light=(-.6,-.45,.75)))
prev.sheet(I,5,'stills/BODY/research/nails.jpg',[*FN]*2); print('done',round(time.time()-t0,1))
