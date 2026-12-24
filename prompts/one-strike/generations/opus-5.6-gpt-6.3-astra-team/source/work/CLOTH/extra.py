"""added on top of the simulated sheets: curled wet edge, rolled hem, water leaving the ends, B's wound knot"""
import numpy as np, json
def near(a,b):
    out=np.empty(len(b))
    for i in range(0,len(b),2000): out[i:i+2000]=np.sqrt(((b[i:i+2000,None]-a[None])**2).sum(-1).min(1))
    return out
G=np.array([0,0,-9.81])
def nz(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def sn(x,seed,f):
    h=np.random.default_rng(seed).random(4096)*2-1; x=np.asarray(x)*f+50; i=np.floor(x).astype(int); t=x-i; t=t*t*(3-2*t); return h[i%4096]*(1-t)+h[(i+1)%4096]*t
def iron(X,Q,edge,it=7):
    """takes out the solver's fine grid ripple (4-6 threads long), leaves the folds; torn edges keep their shape, the belt end stays"""
    e=np.unique(np.sort(np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]),1),axis=0); n=X.shape[1]; c=np.bincount(e.ravel(),minlength=n).astype(float); lam=np.full(n,.55); be=np.unique(edge); lam[be]=.12; lam=lam[:,None]; out=[]
    for x in X:
        x=x.copy()
        for _ in range(it): s=np.stack([np.bincount(e[:,0],x[e[:,1],k],n)+np.bincount(e[:,1],x[e[:,0],k],n) for k in range(3)],1)/np.maximum(c,1)[:,None]; x+=lam*(s-x)*(c>0)[:,None]
        out.append(x)
    return np.array(out)
def shrink(X,Q,uv,normals,a=.010):
    """torso of the under-robe pulled in under the cuirass; the sleeve heads stay"""
    au=np.abs(uv[:,0]); w=(au<.6).astype(float); e=np.concatenate([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]); n=len(w); c=np.maximum(np.bincount(e.ravel(),minlength=n),1)
    for _ in range(8): w=.5*w+.5*(np.bincount(e[:,0],w[e[:,1]],n)+np.bincount(e[:,1],w[e[:,0]],n))/c
    dd=a*w+.0065*(1-w)*np.clip((au-.52)/.1,0,1)     # sleeve heads go under SLEEVES' own hemp sleeve
    return np.array([x-normals(x,Q)*dd[:,None] for x in X])
def behind(x,Q,f,normals,uv,gap=.0015):
    """where the shoulder blade pushes the lining out through the cuirass, leave those faces out: a plate is there"""
    d=np.load(f); nm=d['n'].astype(str); A=d['v'][np.char.endswith(nm,'_do')].astype(np.float32); A=A[np.isfinite(A).all(1)]; N=normals(x,Q); s=np.zeros(len(x)); use=np.unique(Q); use=use[(uv[use,1]>1.12)&(np.abs(uv[use,0])<.62)]; use=use[np.argsort(x[use,2])]
    for i in range(0,len(use),300):
        k=use[i:i+300]; B=A[(A[:,2]>x[k,2].min()-.05)&(A[:,2]<x[k,2].max()+.05)]
        if not len(B): continue
        D=B[None]-x[k][:,None].astype(np.float32); h=(D*N[k][:,None]).sum(-1); lat=(D*D).sum(-1)-h*h; ok=(lat<.011**2)&(h>-.045)&(h<gap); s[k]=np.where(ok.any(1),gap-np.where(ok,h,9).min(1),0)
    bad=(s>0)[Q].any(1); print('outside the plates: faces dropped',bad.sum()); return ~bad
def curl(X,uv,edge,normals,Q,seed,reach=.030,amp=.011):
    """the last centimetres of a torn edge roll over, now to one side, now to the other"""
    be=np.unique(edge); d=near(uv[be],uv); w=np.clip(1-d/reach,0,1)**2*np.clip(uv[:,1]/.12-.6,0,1); s=np.tanh(3*(sn(uv[:,0]+uv[:,1]*.7,seed,7)+.25)); w=w*s*amp
    return np.array([x+normals(x,Q)*w[:,None] for x in X])
def loops(edge):
    """boundary edges -> ordered poly-lines"""
    nb={}
    for a,b in edge: nb.setdefault(a,[]).append(b); nb.setdefault(b,[]).append(a)
    seen=set(); out=[]
    for s in sorted(nb,key=lambda k:len(nb[k])):
        if s in seen or len(nb[s])>2: continue
        L=[s]; seen.add(s)
        while True:
            c=[q for q in nb[L[-1]] if q not in seen and len(nb[q])<=2]
            if not c: break
            L.append(c[0]); seen.add(c[0])
        if len(L)>12: out.append((np.array(L),L[0] in nb[L[-1]]))
    return out
def hem(X,Q,uv,edge,normals,r0,seed,S=6):
    """soaked rolled hem: a tube along every edge, thicker where the cloth has rolled more"""
    Ls=loops(edge); out=[]; F=[]; UV=[]; n=0
    for L,cl in Ls:
        m=len(L); I=np.arange(m*S).reshape(m,S)+n; J=np.roll(I,-1,0) if cl else I[1:]; A=I if cl else I[:-1]
        for k in range(S): F.append(np.stack([A[:,k],A[:,(k+1)%S],J[:,(k+1)%S],J[:,k]],-1))
        n+=m*S; a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(uv[L],axis=0),axis=1))]; UV.append(np.stack(np.broadcast_arrays(a[:,None],uv[L][:,1:]+np.arange(S)*.0012),-1).reshape(-1,2))
    for x in X:
        N=normals(x,Q); P=[]
        for i,(L,cl) in enumerate(Ls):
            c=x[L]; pad='wrap' if cl else 'edge'; c=(np.pad(c,((1,1),(0,0)),pad)[:-2]+2*c+np.pad(c,((1,1),(0,0)),pad)[2:])/4; T=nz(np.gradient(c,axis=0)); nn=nz(N[L]-T*(N[L]*T).sum(1,keepdims=True)); b=np.cross(T,nn); s=np.arange(len(L))*.003
            r=r0*(1+.45*sn(s,seed+i,28)+.25*sn(s,seed+i+9,90)); an=np.arange(S)/S*2*np.pi+s[:,None]*25; P.append((c[:,None]+r[:,None,None]*(nn[:,None]*np.cos(an)[...,None]+b[:,None]*np.sin(an)[...,None]*1.25)).reshape(-1,3))
        out.append(np.concatenate(P))
    F=np.concatenate(F); return np.array(out),F,np.concatenate(UV)[F]
def ball(nu=8,nv=7):
    """all quads: rings, each end closed by three quads"""
    th=np.linspace(.22,np.pi-.22,nv); v=[[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),np.cos(a)] for a in th for b in np.arange(nu)*2*np.pi/nu]; at=lambda i,j:i*nu+j%nu
    f=[(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)) for j in range(nu) for i in range(nv-1)]; e=(nv-1)*nu
    f+=[(0,1,2,3),(0,3,4,7),(4,5,6,7),(e+3,e+2,e+1,e),(e+7,e+4,e+3,e),(e+7,e+6,e+5,e+4)]; return np.array(v),f
def drips(X,keys,ids,n,seed,mode,fw,rate=None):
    """drops that grow on the edge, stretch on a neck, let go and fall. ids = edge vertices they may leave from"""
    r=np.random.default_rng(seed); K=np.asarray(keys,float); bv,bf=ball(); nb=len(bv)
    after=mode=='AFTER'; tb=(r.beta(1,1.7,n)*(K[-1]+.1) if after else r.uniform(K[0]-.16,K[-1]+.03,n))
    at=lambda t,i:np.array([np.interp(t,K,X[:,i,c]) for c in range(3)]); hang=.10 if after else .035; out=np.zeros((len(K),n,nb,3))
    ids=np.asarray(ids); low=X[:,ids]
    for j in range(n):
        t0=np.clip(tb[j],K[0],K[-1]); p=np.array([np.interp(t0,K,low[:,q,2]) for q in (r.integers(0,len(ids),14))]) if False else None
        c=r.integers(0,len(ids),24); k=np.argmin(np.abs(K-t0)); lead=low[k,c]; g=np.array([0,0,1.]) if mode!='CLASH' else np.array([fw*.75,0,.65]); i=ids[c[np.argmin(lead@g)]]
        e=.004; p0=at(t0,i); v0=(at(min(t0+.02,K[-1]),i)-at(max(t0-.02,K[0]),i))/max(min(t0+.02,K[-1])-max(t0-.02,K[0]),1e-3); v0=v0*.8+r.normal(0,.12 if not after else .02,3)
        if mode=='CLASH': v0+=np.array([-fw*r.uniform(.2,1.1),0,r.uniform(-.5,.2)])
        R=np.clip(r.lognormal(np.log(.0021),.35),.0011,.0042)
        for q,t in enumerate(K):
            a=t-tb[j]; e0=at(t,i)
            if a<-hang: out[q,j]=e0; continue
            if a<0: s=(1+a/hang); ax=np.array([0,0,-1.]); cen=e0+ax*R*s*1.2; ln=R*s*1.5; w=R*s*.85
            else:
                p=p0+v0*a+.5*G*a*a; d=p-e0; l=np.linalg.norm(d); ax=nz(v0+G*a+1e-6)
                if a<.045 and l<.05: ax=nz(d+1e-6); cen=e0+d*.55; ln=max(l*.55,R*1.3); w=max(R*np.sqrt(R*1.3/ln),.0007)
                else: cen=p; st=1+min(.5,np.linalg.norm(v0+G*a)*.08); ln=R*st; w=R/np.sqrt(st)
                if cen[2]<.002: cen=np.array([cen[0],cen[1],-.05]); ln=w=1e-5
            u=nz(np.cross(ax,[.31,.95,.1])); z=np.cross(ax,u); tp=1-.35*np.clip(-bv[:,2:],0,1); out[q,j]=cen+(bv[:,:1]*u+bv[:,1:2]*z)*tp*w+bv[:,2:]*ax*ln
    f=np.array(bf); F=(f[None]+np.arange(n)[:,None,None]*nb).reshape(-1,4); return out.reshape(len(K),-1,3),F
def knot(D,F,PO):
    """B's sash is tied: a flat wet band wound twice round the stem, then an overhand knot. Rest frame, moved rigidly with the pelvis"""
    B=[str(b) for b in D['bones']]; pj=json.load(open(f'core/pose_{F}_{PO}.json')); pj=pj.get('bones',pj); M=np.array(pj['pelvis'],float).reshape(4,4)@np.linalg.inv(D['M'][B.index('pelvis')])
    ang=np.radians(107); d=np.array([np.cos(ang),np.sin(ang),0]); tv=np.array([-d[1],d[0],0]); up=np.array([0,0,1.]); c0=np.array([.196*np.cos(ang),-.05+.170*np.sin(ang),1.036])+d*.034
    def tube(C,a,b,twist,nl,cl,seed,S=56):
        m=len(C); T=nz(np.roll(C,-1,0)-np.roll(C,1,0)) if cl else nz(np.gradient(C,axis=0)); cen=C.mean(0); N=C-cen; N=nz(N-T*(N*T).sum(1,keepdims=True)); 
        for _ in range(30): N=nz((N+np.roll(N,1,0)+np.roll(N,-1,0)) if cl else (N+np.pad(N,((1,1),(0,0)),'edge')[2:]+np.pad(N,((1,1),(0,0)),'edge')[:-2])); N=nz(N-T*(N*T).sum(1,keepdims=True))
        W=np.cross(T,N); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; q=np.arange(S)/S*2*np.pi; ph=q[None]+(np.sin(s/s[-1]*2*np.pi)*twist)[:,None]
        rr=1+.13*np.cos(nl*ph+1.3*np.sin(s*70+seed)[:,None])+.05*np.cos((nl*2+1)*ph+s[:,None]*40)+.05*np.sin(s[:,None]*130+3*np.cos(ph)); V=C[:,None]+N[:,None]*(a*rr*np.cos(q))[...,None]+W[:,None]*(b*rr*np.sin(q))[...,None]
        I=np.arange(m*S).reshape(m,S); J=np.roll(I,-1,0) if cl else I[1:]; A=I if cl else I[:-1]; f=np.stack([A,np.roll(A,-1,1),np.roll(J,-1,1),J],-1).reshape(-1,4)
        ss=np.append(s,s[-1]+.002); cu=np.stack(np.broadcast_arrays(np.arange(S+1)[None]/S*.16,ss[:,None]),-1); iu=np.arange(m-(0 if cl else 1)); uvq=np.stack([np.stack([cu[iu][:,k],cu[iu][:,k+1],cu[iu+1][:,k+1],cu[iu+1][:,k]],1) for k in range(S)],1).reshape(-1,4,2); return V.reshape(-1,3),f,uvq
    loc=lambda x,y,z:c0+np.outer(x,tv)+np.outer(y,d)+np.outer(z,up)
    t=np.linspace(0,2*np.pi,150,endpoint=False); s=.0135; tre=loc(s*1.25*(np.sin(t)+2*np.sin(2*t)),-s*1.05*np.sin(3*t),s*.95*(np.cos(t)-2*np.cos(2*t)))
    tre=tre+np.stack([.0035*np.sin(3*t+k)+.003*np.sin(5*t+2*k) for k in range(3)],1); V1,f1,u1=tube(tre,.0115,.0265,.5,4,True,1)
    a=np.linspace(0,4*np.pi,120); wr=loc(.031*np.cos(a),.020*np.sin(a)-.012,-.050-.022*a/(4*np.pi)+.004*np.sin(a)); V2,f2,u2=tube(wr,.0060,.0175,.4,4,False,2)
    V=np.concatenate([V1,V2]); V=V@M[:3,:3].T+M[:3,3]; return V,np.concatenate([f1,f2+len(V1)]),np.concatenate([u1,u2])
