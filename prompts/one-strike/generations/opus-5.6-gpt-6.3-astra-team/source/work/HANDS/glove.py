"""Leather glove: XPBD shell over the skinned hand, warp. sim(rig,m,W,fkfun,colliders...)"""
import sys; sys.path.insert(0,'work/HANDS'); from rig import *
import warp as wp
wp.config.quiet=True; wp.init()
@wp.func
def sgrip(p:wp.vec3,a:float,b:float,n:float):
    X=wp.abs(p[0])/a+1e-6; Y=wp.abs(p[1])/b+1e-6; h=wp.pow(X,n)+wp.pow(Y,n); f=wp.pow(h,1./n)
    gx=wp.pow(f,1.-n)*wp.pow(X,n-1.)/a; gy=wp.pow(f,1.-n)*wp.pow(Y,n-1.)/b; g=wp.sqrt(gx*gx+gy*gy)
    return wp.vec4(gx/g*wp.sign(p[0]),gy/g*wp.sign(p[1]),0.,(f-1.)/g)
@wp.kernel
def stretch(x:wp.array(dtype=wp.vec3),e:wp.array(dtype=wp.vec2i),l:wp.array(dtype=float),k:wp.array(dtype=float),kc:float,D:wp.array(dtype=wp.vec3),N:wp.array(dtype=float)):
    i=wp.tid(); a=e[i][0]; b=e[i][1]; d=x[b]-x[a]; L=wp.length(d)+1e-9; c=L-l[i]; s=k[i]
    if c<0.: s=s*kc
    g=d/L*(c*.5*s); wp.atomic_add(D,a,g); wp.atomic_sub(D,b,g); wp.atomic_add(N,a,wp.sqrt(s)); wp.atomic_add(N,b,wp.sqrt(s))
@wp.kernel
def apply(x:wp.array(dtype=wp.vec3),D:wp.array(dtype=wp.vec3),N:wp.array(dtype=float),w:float):
    i=wp.tid(); 
    if N[i]>0.: x[i]=x[i]+D[i]*(w/N[i])
    D[i]=wp.vec3(0.,0.,0.); N[i]=0.
@wp.kernel
def tether(x:wp.array(dtype=wp.vec3),t:wp.array(dtype=wp.vec3),n:wp.array(dtype=wp.vec3),hmax:wp.array(dtype=float),hmin:wp.array(dtype=float),tan:float,k:float):
    i=wp.tid(); d=x[i]-t[i]; h=wp.dot(d,n[i]); q=d-n[i]*h; l=wp.length(q)
    if l>tan: q=q*(tan/l)
    q=q*(1.-k); hh=wp.clamp(h,hmin[i],hmax[i]); hh=hh+(0.-hh)*k*.6; x[i]=t[i]+q+n[i]*hh
@wp.kernel
def grip(x:wp.array(dtype=wp.vec3),x0:wp.array(dtype=wp.vec3),a:float,b:float,n:float,z0:float,z1:float,mu:float,ct:wp.array(dtype=float)):
    i=wp.tid(); p=x[i]
    if p[2]<z0 or p[2]>z1: return
    s=sgrip(p,a,b,n); ct[i]=s[3]
    if s[3]<0.: 
        g=wp.vec3(s[0],s[1],s[2]); p=p-g*s[3]; d=p-x0[i]; d=d-g*wp.dot(d,g); x[i]=p-d*mu
@wp.kernel
def selfc(x:wp.array(dtype=wp.vec3),r0:wp.array(dtype=wp.vec3),g:wp.uint64,r:float,D:wp.array(dtype=wp.vec3),N:wp.array(dtype=float)):
    i=wp.tid(); p=x[i]
    for j in wp.hash_grid_query(g,p,r):
        if j!=i:
            d=p-x[j]; l=wp.length(d)
            if l<r and l>1e-8 and wp.length(r0[i]-r0[j])>r*2.6: D[i]=D[i]+d/l*((r-l)*.5); N[i]=N[i]+1.
def vnorm(v,f):
    n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); o=np.zeros_like(v)
    for i in range(4): np.add.at(o,f[:,i],n)
    return o/(np.linalg.norm(o,axis=1,keepdims=True)+1e-12)
def hinge_clean(rig,m,v,Rm,T,gap=.0002):
    """keep the two sides of a bent joint on their own side of the bisector plane"""
    x=v.copy()
    for f in FS:
        b=rig.bi[f]; J=rig.J[f]; fv=np.where(np.isin(m.lab,FS[f])|((m.lab==24)&(np.linalg.norm(m.v-J[0],axis=1)<.03)))[0]
        for j in (1,2):
            c=Rm[b+j]@J[j]+T[b+j]; d1=Rm[b+j-1]@nrm(J[j]-J[j-1]); d2=Rm[b+j]@nrm(J[j+1]-J[j]); n=nrm(d1+d2)
            r1=nrm(nrm(J[j]-J[j-1])+nrm(J[j+1]-J[j])); q=(m.v[fv]-J[j])@r1; near=np.linalg.norm(m.v[fv]-J[j],axis=1)<.024
            h=(x[fv]-c)@n; bad=near&(q<0)&(h>-gap); x[fv[bad]]-=np.outer(h[bad]+gap,n); bad=near&(q>=0)&(h<gap); x[fv[bad]]-=np.outer(h[bad]-gap,n)
    return x
def knuckle(rig,m,v,Rm,T):
    """bony heads: push the back of bent joints out so they do not round off"""
    x=v.copy(); n=vnorm(v,m.f)
    for f in FS:
        b=rig.bi[f]; J=rig.J[f]
        for j in range(3):
            a0=Rm[b+j-1] if j else Rm[{'ring':2,'pinky':3}.get(f,0)]; ang=np.linalg.norm(R.from_matrix(a0.T@Rm[b+j]).as_rotvec())
            d=nrm(J[j+1]-J[j]); pd=np.cross(rig.ax[f][j],d); q=m.v-J[j]; r=rig.rad[f,max(j-1,0)]; dors=np.clip(-(q@pd)/r-.25,0,1); lat=np.abs(q@rig.ax[f][j])/(r*.8); al=np.abs(q@d)/(r*1.0)
            w=dors*np.exp(-lat**2*1.2-al**2*1.4)*np.clip(1-np.linalg.norm(q,axis=1)/.03,0,1)**.3; amt=(.0036 if j==0 else .0030 if j==1 else .0016)*np.sin(min(ang,1.6)/2)*1.3
            x+=n*(w*amt)[:,None]
    return x
def sim(rig,m,W,poses,slack=1.025,it=14,grip_=(GA,GB,GN,-1.,1.),seed=1,extra=None,marks=None,hm=.0036):
    """poses: list of (Rm,T) from open to closed. returns verts, info"""
    dev='cuda:0'; f=m.f; x0=m.v; e=m.e
    diag=np.concatenate([f[:,[0,2]],f[:,[1,3]]])
    # bending: opposite vertices across each vertex along quad strips (2-ring) via adjacency
    from collections import defaultdict
    ef=defaultdict(list)
    q=np.concatenate([np.stack([f[:,i],f[:,(i+1)%4],f[:,(i+2)%4],f[:,(i+3)%4],np.arange(len(f))],1) for i in range(4)])
    k=np.sort(q[:,:2],1); o=np.lexsort((k[:,1],k[:,0])); q=q[o]; k=k[o]; s=(k[1:]==k[:-1]).all(1); a=q[:-1][s]; b=q[1:][s]
    # face a: verts (v0,v1,v2,v3) sharing edge v0v1; across: v3-v0-(b's vertex next to v0) 
    sw=a[:,0]==b[:,0]; b3=np.where(sw,b[:,3],b[:,2]); b2=np.where(sw,b[:,2],b[:,3]); bend=np.concatenate([np.stack([a[:,3],b3],1),np.stack([a[:,2],b2],1)])
    L=lambda E:np.linalg.norm(x0[E[:,0]]-x0[E[:,1]],axis=1)
    rng=np.random.default_rng(seed); 
    # slack: more along the fingers near joints, low-frequency random so no two joints fold the same way
    noise=rng.normal(size=m.nv); 
    for _ in range(60): noise=m.L@noise
    noise/=noise.std(); nearj=np.zeros(m.nv)
    for F in FS:
        for j in range(3): nearj=np.maximum(nearj,np.exp(-(np.linalg.norm(x0-rig.J[F][j],axis=1)/.0165)**2))
    fine=rng.normal(size=m.nv)
    for _ in range(14): fine=m.L@fine
    fine/=fine.std(); sl=slack+.050*nearj+.014*noise+.012*fine; sl[m.v[:,2]>-.01]=1.0
    avg=lambda E:.5*(sl[E[:,0]]+sl[E[:,1]])
    E=np.concatenate([e,diag,bend]).astype('i'); l=np.concatenate([L(e)*avg(e),L(diag)*avg(diag),L(bend)*(avg(bend)*.5+.5)]); K=np.concatenate([np.full(len(e),1.),np.full(len(diag),.55),np.full(len(bend),.30)])
    A=lambda z,t=float:wp.array(np.asarray(z,dtype='f' if t is not wp.vec2i else 'i'),dtype=t,device=dev)
    WE,Wl,WK=A(E,wp.vec2i),A(l),A(K); n=m.nv; Dd=wp.zeros(n,dtype=wp.vec3,device=dev); Nn=wp.zeros(n,dtype=float,device=dev); ct=wp.zeros(n,dtype=float,device=dev)
    r0=A(x0,wp.vec3); hg=wp.HashGrid(96,96,96,device=dev)
    hmax=np.full(n,hm)*(.45+.55*np.clip(nearj*1.6,0,1)); hmin=np.full(n,-.0007); HX,HN=A(hmax),A(hmin); X=None; last=None; snaps=[]; marks=marks or [len(poses)-1]
    for s,(Rm,T) in enumerate(poses):
        t=dqs(x0,W,Rm,T); t=knuckle(rig,m,t,Rm,T); t=hinge_clean(rig,m,t,Rm,T)
        for _ in range(3): t=t*.5+(m.L@t)*.5 if False else t
        N_=vnorm(t,f)
        if extra: t,N_=extra(t,N_)
        if X is None: X=A(t+N_*.0004,wp.vec3)
        else: X=A(X.numpy()+(t-last),wp.vec3)
        last=t; tt,nn=A(t,wp.vec3),A(N_,wp.vec3); I=it*(3 if s in marks else 1)
        for k in range(I):
            x_=wp.clone(X)
            for _ in range(4):
                wp.launch(stretch,len(E),[X,WE,Wl,WK,.75,Dd,Nn],device=dev); wp.launch(apply,n,[X,Dd,Nn,1.25],device=dev)
            hg.build(X,.0014)
            for _ in range(2): wp.launch(selfc,n,[X,r0,hg.id,.00125,Dd,Nn],device=dev); wp.launch(apply,n,[X,Dd,Nn,1.],device=dev)
            wp.launch(tether,n,[X,tt,nn,HX,HN,.0045,.03],device=dev)
            wp.launch(grip,n,[X,x_,*[float(g) for g in grip_[:3]],float(grip_[3]),float(grip_[4]),.5,ct],device=dev)
        if s in marks: snaps.append(X.numpy().astype(float))
    v=X.numpy().astype(float); le=np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1)/L(e); st=np.zeros(n); c=np.zeros(n)
    for i in (0,1): np.add.at(st,e[:,i],le); np.add.at(c,e[:,i],1)
    st=st/c-1; 
    return v,dict(strain=st,contact=ct.numpy(),target=last,snaps=snaps)
def closing(rig,p,B,n=36,wrist=np.zeros(3)):
    o=[]
    for s in np.linspace(0,1,n):
        q=np.array(p,float).copy(); k=s*s*(3-2*s); q[6:8]*=k; q[11:]*=.12+.88*k; q[8:11]*=.3+.7*k; o.append(rig.fk(q,B,wrist*k))
    return o
