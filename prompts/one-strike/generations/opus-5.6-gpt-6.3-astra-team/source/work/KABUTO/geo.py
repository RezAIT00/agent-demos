"""Mesh helpers: everything is a loft of numpy grids with per-vertex attributes."""
import bpy, bmesh, numpy as np, math
def ss(a,b,x):
    t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
class MB:
    def __init__(s): s.v=[];s.q=[];s.t=[];s.uv=[];s.edge=[];s.rnd=[];s.mq=[];s.mt=[];s.n=0;s.along=[]
    def add(s,V,Q=None,T=None,uv=None,edge=0.,rnd=None,mat=0,along=0.):
        V=np.asarray(V,float).reshape(-1,3); n=len(V)
        s.v.append(V); f=lambda a:np.broadcast_to(np.asarray(a,float).reshape(-1) if np.ndim(a) else np.asarray(a,float),(n,)).copy()
        s.uv.append(np.zeros((n,2)) if uv is None else np.asarray(uv,float).reshape(-1,2))
        s.edge.append(f(edge)); s.rnd.append(f(np.random.random() if rnd is None else rnd)); s.along.append(f(along))
        if Q is not None and len(Q): s.q.append(np.asarray(Q,int).reshape(-1,4)+s.n); s.mq.append(np.full(len(s.q[-1]),mat))
        if T is not None and len(T): s.t.append(np.asarray(T,int).reshape(-1,3)+s.n); s.mt.append(np.full(len(s.t[-1]),mat))
        s.n+=n
    def loft(s,P,cu=False,cv=False,cap=(False,False),uv=None,edge=0.,rnd=None,mat=0,along=0.):
        """P[nu,nv,3]; cu/cv closed in that direction; cap closes the u ends (needs cv)."""
        P=np.asarray(P,float); nu,nv=P.shape[:2]; I=np.arange(nu*nv).reshape(nu,nv)
        A=np.vstack([I,I[:1]]) if cu else I
        A=np.hstack([A,A[:,:1]]) if cv else A
        Q=np.stack([A[:-1,:-1],A[1:,:-1],A[1:,1:],A[:-1,1:]],-1).reshape(-1,4)
        if uv is None: uv=np.stack(np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'),-1)
        E=np.broadcast_to(np.asarray(edge,float),(nu,nv)); L=np.broadcast_to(np.asarray(along,float),(nu,nv))
        V=P.reshape(-1,3); T=[]
        uv=np.asarray(uv).reshape(-1,2); E=E.reshape(-1); L=L.reshape(-1)
        for k,c in enumerate(cap):
            if not c: continue
            r=I[0] if k==0 else I[-1]; ci=len(V); V=np.vstack([V,V[r].mean(0)]); uv=np.vstack([uv,uv[r].mean(0)]); E=np.append(E,E[r].mean()); L=np.append(L,L[r].mean())
            T+=[(ci,r[j],r[(j+1)%nv]) for j in range(nv)]
        s.add(V,Q,T,uv,E,rnd,mat,L)
    def obj(s,name,mats,col,fix=True,bone='head',pivot=None):
        me=bpy.data.meshes.new(name); V=np.vstack(s.v); q=np.vstack(s.q) if s.q else np.zeros((0,4),int); t=np.vstack(s.t) if s.t else np.zeros((0,3),int)
        nq,nt=len(q),len(t); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f').ravel())
        me.loops.add(nq*4+nt*3); li=np.concatenate([q.ravel(),t.ravel()]).astype('i'); me.loops.foreach_set('vertex_index',li)
        me.polygons.add(nq+nt); me.polygons.foreach_set('loop_start',np.concatenate([np.arange(nq)*4,nq*4+np.arange(nt)*3]).astype('i'))
        mi=np.concatenate(s.mq+s.mt).astype('i'); me.polygons.foreach_set('material_index',mi)
        for m in mats: me.materials.append(m)
        u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.vstack(s.uv)[li].astype('f').ravel())
        for nm,a in (('edge',s.edge),('rnd',s.rnd),('along',s.along)):
            at=me.attributes.new(nm,'FLOAT','POINT'); at.data.foreach_set('value',np.concatenate(a).astype('f'))
        at=me.attributes.new('rp','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',V.astype('f').ravel())
        me.update(calc_edges=True); me.validate(clean_customdata=False)
        if fix:
            bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
        me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.update()
        o=bpy.data.objects.new(name,me); col.objects.link(o); o['bone']=bone
        if pivot is not None: o['pivot']=tuple(float(x) for x in pivot)
        return o
def resample(P,n=None,step=None):
    P=np.asarray(P,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if n is None: n=max(4,int(d[-1]/step)+1)
    x=np.linspace(0,d[-1],n); return np.stack([np.interp(x,d,P[:,i]) for i in range(3)],1)
def catmull(P,sub=24,closed=False):
    P=np.asarray(P,float); Q=np.vstack([P[-1],P,P[:2]]) if closed else np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]])
    out=[]; t=np.linspace(0,1,sub,endpoint=False)[:,None]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    if not closed: out.append(P[-1:])
    return np.vstack(out)
def frames(C,up=(0,0,1),closed=False):
    T=nrm(np.gradient(C,axis=0) if not closed else np.roll(C,-1,0)-np.roll(C,1,0)); N=np.zeros_like(C)
    n=np.cross(T[0],up); n=n if np.linalg.norm(n)>1e-3 else np.cross(T[0],(1,0,0)); N[0]=n/np.linalg.norm(n)
    for i in range(1,len(C)):
        v=N[i-1]-T[i]*N[i-1].dot(T[i]); N[i]=v/max(np.linalg.norm(v),1e-9)
    return T,N,np.cross(T,N)
def tube(mb,C,r,ns=10,closed=False,twist=None,cap=True,ripple=None,squash=1.,**k):
    """round tube along C; ripple(theta,s)-> radius offset; uv = (around 0..1, metres along)"""
    C=np.asarray(C,float); T,N,B=frames(C,closed=closed); th=np.linspace(0,2*np.pi,ns,endpoint=False)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; r=np.broadcast_to(np.asarray(r,float),(len(C),))
    R=r[:,None]*np.ones(ns); 
    if ripple is not None: R=R+ripple(th[None],s[:,None])
    a=th[None]+(0 if twist is None else (s*twist)[:,None])
    P=C[:,None]+R[...,None]*(np.cos(a)[...,None]*N[:,None]+squash*np.sin(a)[...,None]*B[:,None])
    uv=np.stack([np.broadcast_to(np.linspace(0,1,ns)[None],(len(C),ns)),np.broadcast_to(s[:,None],(len(C),ns))],-1)
    mb.loft(P,cu=closed,cv=True,cap=(cap and not closed,)*2,uv=uv,**k)
def dome(mb,p,n,r,h,seg=10,rings=4,edge=.6,mat=0,rnd=None):
    n=np.asarray(n,float)/np.linalg.norm(n); a=np.cross(n,(0,0,1)) if abs(n[2])<.95 else np.cross(n,(1,0,0)); a/=np.linalg.norm(a); b=np.cross(n,a)
    f=np.linspace(-.25,np.pi/2*.96,rings+1); th=np.linspace(0,2*np.pi,seg,endpoint=False)
    P=p+np.cos(f)[:,None,None]*r*(np.cos(th)[None,:,None]*a+np.sin(th)[None,:,None]*b)+(np.sin(f)*h)[:,None,None]*n
    mb.loft(P,cv=True,cap=(False,True),edge=np.linspace(edge*.3,edge,rings+1)[:,None],mat=mat,rnd=rnd)
