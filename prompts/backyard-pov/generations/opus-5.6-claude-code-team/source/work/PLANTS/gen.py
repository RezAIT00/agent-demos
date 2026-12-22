"""PLANTS geometry library (numpy only). Every plant is built around (0,0,0) = where the stem leaves the ground, Z up, metres."""
import numpy as np, pickle, os
HERE=os.path.dirname(os.path.abspath(__file__)); LV=pickle.load(open(os.path.join(HERE,'leaves.pkl'),'rb'))
SUN=np.array([-.434,.695,.574]); FAR=[False]   # FAR: species never closer than 3 m to the eye -> light meshes
UPV=np.array([0,0,1.])
def nrm(a): return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-9)
def cr(a,b): return np.cross(a,b)
class MB:
    """verts, tris, uv, tint rgb, material key, and three wind weights: flex (0..1, how far it leans), phase of its branch, leaf flutter vector + phase"""
    def __init__(s): s.V=[];s.T=[];s.U=[];s.C=[];s.M=[];s.S=[];s.FX=[];s.PH=[];s.FL=[];s.LP=[];s.n=0;s.mats=[]
    def mi(s,m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def add(s,v,t,c,m,uv=None,smooth=True,flex=0.,ph=0.,fl=None,lp=0.):
        v=np.asarray(v,float).reshape(-1,3); t=np.asarray(t,np.int64).reshape(-1,3); n=len(v)
        if n==0 or len(t)==0: return
        s.V.append(v); s.T.append(t+s.n); s.C.append(np.broadcast_to(np.asarray(c,float),(n,3))); s.U.append(np.zeros((n,2)) if uv is None else uv)
        s.M.append(np.full(len(t),s.mi(m))); s.S.append(np.full(len(t),smooth)); s.FX.append(np.broadcast_to(np.asarray(flex,float),(n,))); s.PH.append(np.broadcast_to(np.asarray(ph,float),(n,)))
        s.FL.append(np.zeros((n,3)) if fl is None else np.asarray(fl,float)); s.LP.append(np.broadcast_to(np.asarray(lp,float),(n,))); s.n+=n
    def done(s): return dict(V=np.concatenate(s.V),T=np.concatenate(s.T),U=np.concatenate(s.U),C=np.concatenate(s.C),M=np.concatenate(s.M),S=np.concatenate(s.S),flex=np.concatenate(s.FX),ph=np.concatenate(s.PH),fl=np.concatenate(s.FL),lp=np.concatenate(s.LP),mats=s.mats)
def rep(a,k): return np.repeat(np.asarray(a),k,0)
def tubes(mb,P,R,k,C,m,flex=0.,ph=0.,uvs=6.,cap=False):
    """P (N,K,3), R (N,K); C (N,3)|(N,K,3)"""
    P=np.asarray(P,float); N,K=P.shape[:2]
    if N==0: return
    if FAR[0]:
        k=min(k,3 if np.max(R)<.005 else 5); K0=K
        if K>=6:
            q=np.unique(np.round(np.linspace(0,K-1,(K+2)//2)).astype(int)); R=np.broadcast_to(R,(N,K))[:,q]; P=P[:,q]; K=len(q); C=np.asarray(C,float)
            if C.ndim==3 and C.shape[1]==K0: C=C[:,q]
            if np.ndim(flex)==2 and np.shape(flex)[1]==K0: flex=np.asarray(flex)[:,q]
    t=nrm(np.gradient(P,axis=1)); mt=nrm(t.mean(1)); ref=np.where(np.abs(mt[:,2:3])>.8,np.array([[1.,0,0]]),np.array([[0,0,1.]]))[:,None]; a=nrm(cr(t,ref)); b=cr(t,a); th=np.arange(k)/k*2*np.pi
    R=np.broadcast_to(R,(N,K)); V=P[:,:,None]+R[:,:,None,None]*(a[:,:,None]*np.cos(th)[None,None,:,None]+b[:,:,None]*np.sin(th)[None,None,:,None])
    i=np.arange(N*K*k).reshape(N,K,k); a0=i[:,:-1]; a1=i[:,1:]; b0=np.roll(a0,-1,2); b1=np.roll(a1,-1,2); T=np.concatenate([np.stack([a0,b1,a1],-1).reshape(-1,3),np.stack([a0,b0,b1],-1).reshape(-1,3)])
    C=np.asarray(C,float); C=np.broadcast_to(C,(N,K,3)) if C.ndim==1 else (np.broadcast_to(C[:,None],(N,K,3)) if C.ndim==2 else C)
    L=np.concatenate([np.zeros((N,1)),np.cumsum(np.linalg.norm(np.diff(P,axis=1),axis=-1),1)],1); uv=np.stack([np.broadcast_to((th/6.283)[None,None],(N,K,k)),np.broadcast_to(L[:,:,None]*uvs,(N,K,k))],-1).reshape(-1,2)
    f=np.broadcast_to(np.asarray(flex,float) if np.ndim(flex)==2 else np.reshape(np.broadcast_to(flex,(N,)),(N,1)),(N,K)); p=np.broadcast_to(np.reshape(np.broadcast_to(ph,(N,)),(N,1)),(N,K))
    mb.add(V.reshape(-1,3),T,rep(C.reshape(-1,3),k),m,uv,True,rep(f.reshape(-1),k),rep(p.reshape(-1),k))
def grow(r,p,d,L,K,grav=0.,wob=.1,up=0.,bend=None,floor=None):
    sc=6./(K-1); grav=np.asarray(grav)*sc; up=np.asarray(up)*sc; wob=wob*sc**.5
    N=len(p); P=np.empty((N,K,3)); P[:,0]=p; d=nrm(np.array(d,float)); st=(np.broadcast_to(L,(N,))/(K-1))[:,None]; g=np.broadcast_to(grav,(N,)); u=np.broadcast_to(up,(N,)); drift=r.normal(0,wob*.6,(N,3))
    for k in range(1,K):
        f=k/(K-1); d=d+r.normal(0,wob,(N,3))+drift/K*3
        if bend is not None: d=d+bend
        d[:,2]+=-g*f+u; d=nrm(d); P[:,k]=P[:,k-1]+d*st
        if floor is not None and k>1: P[:,k,2]=np.maximum(P[:,k,2],floor+.004*r.random(N)); d[:,2]=np.where(P[:,k,2]<floor+.005,np.maximum(d[:,2],0),d[:,2])
    return P
def at(P,i,u):
    K=P.shape[1]; f=u*(K-1); k=np.minimum(f.astype(int),K-2); w=(f-k)[:,None]; a=P[i,k]; b=P[i,k+1]; return a*(1-w)+b*w, nrm(b-a)
def perp(t):
    ref=np.where(np.abs(t[:,2:3])>.9,np.array([[1.,0,0]]),np.array([[0,0,1.]])); a=nrm(cr(ref,t)); return a,cr(t,a)
def children(r,P,L,per_m,u0,u1,ang,az0=None,jit=.12,golden=2.39996):
    """points and directions of side shoots. returns parent index, u, pos, dir"""
    n=np.maximum(0,np.round(L*per_m*(u1-u0)*r.uniform(.8,1.2,len(L)))).astype(int); i=np.repeat(np.arange(len(L)),n); k=np.concatenate([np.arange(q) for q in n]) if len(n) else np.zeros(0)
    u=u0+(u1-u0)*(k+.5+r.uniform(-.35,.35,len(k)))/np.maximum(n[i],1); p,t=at(P,i,np.clip(u,0,.999)); a,b=perp(t); az=(k*golden+rep(r.uniform(0,6.28,len(L)),n)+r.normal(0,.3,len(k)))[:,None]
    rad=a*np.cos(az)+b*np.sin(az); an=(np.broadcast_to(ang,(len(k),))+r.normal(0,jit,len(k)))[:,None]; return i,u,p,nrm(t*np.cos(an)+rad*np.sin(an)),t
def tint(key,target,p=.75):
    """rgb factor that brings the scanned leaf to a real garden albedo"""
    return (np.asarray(target)/LV[key]['lin'])**p*(np.asarray(target).sum()/(LV[key]['lin']*(np.asarray(target)/LV[key]['lin'])**p).sum())
def leaves(mb,r,key,p,d,n,L,C,lod='lo',W=1.,fold=.25,curl=.25,wav=.06,mat=None,flex=0.,ph=0.,flut=1.,only=None,petiole=0.,pcol=(.12,.16,.06),pr=.0011,twist=.25):
    """p base of blade, d direction base->tip, n blade normal (made orthogonal). L length per leaf, C (N,3) tint"""
    N=len(p)
    if N==0: return
    if FAR[0] and key!='hosta': lod='xs'
    d=nrm(np.asarray(d,float)); s=nrm(cr(d,n)); n=cr(s,d); th=r.normal(0,twist,N)[:,None]; s,n=s*np.cos(th)+n*np.sin(th),n*np.cos(th)-s*np.sin(th)
    L=np.broadcast_to(L,(N,)).astype(float); W=np.broadcast_to(W,(N,)); C=np.broadcast_to(np.asarray(C,float),(N,3)); fold=np.broadcast_to(fold,(N,))*r.uniform(.5,1.5,N); curl=np.broadcast_to(curl,(N,))*r.uniform(.3,1.7,N)
    flex=np.broadcast_to(flex,(N,)); ph=np.broadcast_to(ph,(N,)); ls=LV[key]['leaves']; idx=np.arange(len(ls)) if only is None else np.asarray(only); v=idx[r.integers(0,len(idx),N)]; lp=r.uniform(0,6.283,N); fa=r.uniform(.5,1.3,N)*flut; wp=r.uniform(0,6.283,N); flip=np.where(r.random(N)<.5,-1.,1.)
    if petiole>0 and not FAR[0]:   # a 1 mm stalk is a quarter pixel from 5 m
        q=p-d*L[:,None]*petiole-UPV*L[:,None]*petiole*.25; tubes(mb,np.stack([q,p+d*L[:,None]*.02],1),np.array([[1.3,.9]])*pr*(L[:,None]/.06),3,np.broadcast_to(pcol,(N,3)),'stem',flex,ph)
    for j in np.unique(v):
        i=np.nonzero(v==j)[0]; xy,uv,T=ls[j][lod]; x=xy[:,0][None]*flip[i][:,None]; y=xy[:,1][None]; k=len(xy); Li=L[i][:,None]
        a=curl[i][:,None]; yy=np.where(np.abs(a)>1e-3,np.sin(a*y*1.6)/np.where(np.abs(a)>1e-3,a*1.6,1),y); z=-(1-np.cos(a*y*1.6))/np.where(np.abs(a)>1e-3,a*1.6,1)*np.sign(1)+fold[i][:,None]*np.abs(x)+wav*np.sin(7*y+wp[i][:,None]+np.sign(x)*1.3)*np.abs(x)*1.6
        X=x*W[i][:,None]*Li; Y=yy*Li; Z=z*Li; V=p[i][:,None]+X[...,None]*s[i][:,None]+Y[...,None]*d[i][:,None]+Z[...,None]*n[i][:,None]
        fl=((np.abs(y)**1.3*Li*.16+0*x)*fa[i][:,None])[...,None]*n[i][:,None]+(x*Li*.12*fa[i][:,None])[...,None]*n[i][:,None]
        t=T[None]+(np.arange(len(i))*k)[:,None,None]; t=np.where((flip[i]<0)[:,None,None],t[...,::-1],t)
        mb.add(V.reshape(-1,3),t.reshape(-1,3),rep(C[i],k),mat or key,np.tile(uv,(len(i),1)),True,rep(flex[i],k),rep(ph[i],k),fl.reshape(-1,3),rep(lp[i],k))
def leafcol(r,n,key,target,lum=.18,hue=.10,light=None,yellow=.02,brown=.006,new=None,newcol=(1.5,1.45,1.0)):
    """per leaf tint. light 0..1 = how exposed (inner leaves are darker), new 0..1 = young tip growth"""
    t=tint(key,target); c=t[None]*np.exp(r.normal(0,lum,(n,1)))*np.exp(r.normal(0,hue,(n,3))*[1,.35,1])
    if light is not None: c=c*(.6+.5*np.asarray(light))[:,None]
    if new is not None: c=c*(1+(np.array(newcol)-1)*np.asarray(new)[:,None])
    q=r.random(n); y=q<yellow; b=(q>=yellow)&(q<yellow+brown); lin=LV[key]['lin']; c[y]=np.array([.42,.33,.05])/lin*np.exp(r.normal(0,.2,(y.sum(),1)))*.8; c[b]=np.array([.17,.085,.035])/lin*np.exp(r.normal(0,.3,(b.sum(),1))); return c
def facing(r,rad,t,d,up=.75,sun=.35,j=.35):
    """leaf normals: leaves turn their face to the light"""
    return nrm(UPV*up+SUN*sun+rad*.25+r.normal(0,j,d.shape))
def twigleaves(mb,r,key,P,L,per_m,target,size,u0=.15,opposite=True,ang=1.0,droop=.35,lod='lo',fl=None,ph=0.,col={},light=None,taper=.45,tipnew=.5,**k):
    """leaves along twigs P (N,K,3) of length L"""
    N=len(P)
    if N==0: return
    n=np.maximum(2,np.round(L*(1-u0)*per_m)).astype(int); i=np.repeat(np.arange(N),n); kk=np.concatenate([np.arange(q) for q in n]); u=u0+(1-u0)*(kk+.6)/n[i]; u=np.clip(u+r.normal(0,.02,len(u)),0,1)
    p,t=at(P,i,np.minimum(u,.999)); a,b=perp(t); az0=rep(r.uniform(0,6.28,N),n); az=az0+(kk*np.pi/2 if opposite else kk*2.39996)
    if opposite: i=np.tile(i,2); u=np.tile(u,2); p=np.tile(p,(2,1)); t=np.tile(t,(2,1)); a=np.tile(a,(2,1)); b=np.tile(b,(2,1)); az=np.concatenate([az,az+np.pi])
    az=(az+r.normal(0,.25,len(az)))[:,None]; rad=a*np.cos(az)+b*np.sin(az); tip=np.clip((u-.72)/.28,0,1); an=((ang+r.normal(0,.18,len(u)))*(1-.45*tip))[:,None]
    d=nrm(t*np.cos(an)+rad*np.sin(an)-UPV*np.clip(droop+r.normal(0,.2,len(u)),-.2,2)[:,None]); keep=r.random(len(u))>.06; sz=size*np.exp(r.normal(0,.2,len(u)))*(1-taper*tip)*(.75+.25*np.clip(u/.3,0,1))
    nn=facing(r,rad,t,d); lt=np.ones(len(u)) if light is None else np.asarray(light)[i]; c=leafcol(r,len(u),key,target,light=lt,new=tip*tipnew*r.uniform(.4,1.4,len(u)),**col)
    fx=0. if fl is None else (np.asarray(fl)[i] if np.ndim(fl)==1 else np.asarray(fl)[i,np.minimum((u*(np.shape(fl)[1]-1)).astype(int),np.shape(fl)[1]-1)]); pp=np.broadcast_to(ph,(N,))[i]
    q=keep; pet=k.pop('petiole',.18); off=sz[:,None]*pet
    leaves(mb,r,key,(p+rad*.002+d*off)[q],d[q],nn[q],sz[q],c[q],lod=lod,flex=np.broadcast_to(fx,(len(u),))[q],ph=pp[q],petiole=pet,**k)
WOOD=np.array([.13,.095,.065]); GREENW=np.array([.12,.15,.06])
def shrub(r,key,target,H=1.6,R=.8,stems=7,base=.12,spread=.5,size=.07,per_m=26,lv=(5.,9.),ang=(.75,.8),ln=(.42,.22),grav=(.12,.2),bare=.18,opp=True,lod='lo',wood=WOOD,rad=.013,leggy=0.,shoots=0,shootL=(.5,.9),shootcol=None,wob=.09,droop=.35,flex=.6,col={},dead=.03,up=.05,leafk={},density=1.):
    """generic multi-stem woody shrub, 3 orders of branching. returns MB, tips(pos,dir,length,flex,phase)"""
    mb=MB(); az=np.arange(stems)*2.39996+r.uniform(0,6.28)+r.normal(0,.35,stems); q=np.sqrt((np.arange(stems)+.5)/stems)
    p=np.stack([np.cos(az)*q*base,np.sin(az)*q*base,np.full(stems,-.04)],1); sp=spread*(.35+.75*q)*r.uniform(.75,1.25,stems); d=np.stack([np.cos(az)*np.sin(sp),np.sin(az)*np.sin(sp),np.cos(sp)],1); L0=H*(1.05-.25*q)*r.uniform(.72,1.1,stems)/np.cos(sp*.6)
    K=11; P0=grow(r,p,d,L0,K,grav[0]*.35,wob*1.25,up*.5); ph0=r.uniform(0,6.28,stems); zz=lambda P:np.clip(P[...,2]/H,0,1.4)
    R0=rad*(L0/L0.max())[:,None]*(np.linspace(1,.22,K)[None]**1.15)*r.uniform(.8,1.2,stems)[:,None]; wc=lambda n,f=1.:np.clip(wood*np.exp(r.normal(0,.22,(n,1)))*np.exp(r.normal(0,.05,(n,3)))*f,0,1)
    fx=lambda P:flex*zz(P)**1.6; tubes(mb,P0,R0,7,wc(stems),'bark',fx(P0),ph0)
    i1,u1,p1,d1,_=children(r,P0,L0,lv[0]*density,bare+leggy,.97,ang[0]); L1=ln[0]*H*(1.12-.62*u1)*r.uniform(.5,1.3,len(u1)); P1=grow(r,p1,d1,L1,7,grav[0],wob,up); ph1=ph0[i1]+r.normal(0,.7,len(i1)); R1=np.minimum(rad*.42,R0[i1,np.minimum((u1*(K-1)).astype(int),K-1)]*.7)[:,None]*np.linspace(1,.4,7)[None]
    tubes(mb,P1,R1,5,wc(len(i1)),'bark',fx(P1),ph1)
    # terminal twigs: from first order branches and from the stem tops
    PA=[];LA=[];FA=[];HA=[]
    for P,L,ph,uu in((P1,L1,ph1,.2),(P0,L0,ph0,.62+leggy*.4)):
        i,u,p2,d2,_=children(r,P,L,lv[1]*density,uu,1.0,ang[1]); LL=ln[1]*r.uniform(.45,1.3,len(u))*np.clip(1.15-.5*u,.4,1); PA.append(grow(r,p2,d2,LL,6,grav[1],wob,up)); LA.append(LL); HA.append(ph[i]+r.normal(0,.5,len(i)))
        e=P[:,-1]; dd=nrm(P[:,-1]-P[:,-2]); LL=ln[1]*r.uniform(.7,1.2,len(P)); PA.append(grow(r,e,dd,LL,6,grav[1],wob,up)); LA.append(LL); HA.append(ph)
    P2=np.concatenate(PA); L2=np.concatenate(LA); ph2=np.concatenate(HA); m=P2[:,:,2].min(1)>.03; P2,L2,ph2=P2[m],L2[m],ph2[m]
    tubes(mb,P2,np.minimum(.0022,L2*.012)[:,None]*np.linspace(1,.5,6)[None],3,wc(len(P2),1.)*.5+GREENW*.5,'bark',fx(P2),ph2)
    c=P2[:,-1]; ex=np.clip(np.hypot(c[:,0],c[:,1])/R*.7+np.clip(c[:,2]/H,0,1)*.5,0,1); de=r.random(len(P2))<dead*(1.6-ex)
    twigleaves(mb,r,key,P2[~de],L2[~de],per_m,target,size,opposite=opp,lod=lod,fl=fx(P2[~de]),ph=ph2[~de],light=ex[~de],droop=droop,col=col,**leafk)
    S=None
    if shoots:   # this year's long unpruned shoots sticking out of the top
        i=r.choice(len(P1),min(shoots,len(P1)),replace=False,p=(np.exp(3*P1[:,-1,2]/H)/np.exp(3*P1[:,-1,2]/H).sum())); d=nrm(nrm(P1[i,-1]*[1,1,0])*.35+UPV+r.normal(0,.22,(len(i),3))); L=r.uniform(*shootL,len(i)); S=grow(r,P1[i,-2],d,L,10,.10,.05,.0); hS=ph1[i]+r.normal(0,1,len(i)); f0=fx(P1[i])[:,-2:-1]
        fS=f0+np.linspace(0,1,10)[None]**1.7*L[:,None]*.9; tubes(mb,S,.0034*np.linspace(1,.3,10)[None]*(L/L.max())[:,None]**.5,4,wc(len(i))*.4+GREENW*.7,'bark',fS,hS)
        lk=dict(leafk); twigleaves(mb,r,key,S,L,per_m*.62,shootcol if shootcol is not None else np.array(target)*[1.35,1.3,1.05],size*1.08,u0=.08,opposite=opp,lod=lod,fl=fS,ph=hS,droop=droop*.6,taper=.65,tipnew=.9,col=dict(col,yellow=0,brown=0),**lk)
    return mb,dict(P=P2,L=L2,ph=ph2,fx=fx,ex=ex,shoots=S,P1=P1,ph1=ph1,H=H)
def ball(mb,r,p,rad,C,m,flex=0.,ph=0.,seg=6,ring=4,sq=(1,1,1),axis=None,jit=0.):
    if FAR[0] and np.max(rad)<.005: seg,ring=3,2
    """little spheres (berries, buds, fruit)"""
    N=len(p); th=np.linspace(0,np.pi,ring+1); ph_=np.arange(seg)/seg*6.2832; u=np.stack([np.sin(th)[:,None]*np.cos(ph_)[None],np.sin(th)[:,None]*np.sin(ph_)[None],np.repeat(np.cos(th)[:,None],seg,1)],-1).reshape(-1,3)*np.array(sq)
    a=np.broadcast_to(UPV,(N,3)) if axis is None else nrm(axis); x,y=perp(a); rad=np.broadcast_to(rad,(N,)); V=p[:,None]+rad[:,None,None]*(u[None,:,0:1]*x[:,None]+u[None,:,1:2]*y[:,None]+u[None,:,2:3]*a[:,None])*(1+r.normal(0,jit,(N,len(u),1)))
    i=np.arange((ring+1)*seg).reshape(ring+1,seg); a0=i[:-1];a1=i[1:];b0=np.roll(a0,-1,1);b1=np.roll(a1,-1,1); T=np.concatenate([np.stack([a0[1:],b1[1:],b0[1:]],-1).reshape(-1,3),np.stack([a0,a1,b1],-1)[:-1].reshape(-1,3)]) if ring>1 else None
    k=len(u); C=np.broadcast_to(np.asarray(C,float),(N,3)); mb.add(V.reshape(-1,3),(T[None]+(np.arange(N)*k)[:,None,None]).reshape(-1,3),rep(C,k),m,None,True,rep(np.broadcast_to(flex,(N,)),k),rep(np.broadcast_to(ph,(N,)),k))
def petals(mb,r,p,ax,az,L,W,C0,C1,cup=.3,curl=.2,m='petal',flex=0.,ph=0.,rows=3,notch=0.,ruf=.05):
    """single petals: p base, ax flower axis, az radial direction; C0 base colour, C1 tip colour. each petal = rows x 3 quads"""
    N=len(p)
    if N==0: return
    ax=nrm(ax); rd=nrm(az-ax*(az*ax).sum(-1,keepdims=True)); sd=cr(ax,rd); L=np.broadcast_to(L,(N,))[:,None,None]; W=np.broadcast_to(W,(N,))[:,None,None]; cup=np.broadcast_to(cup,(N,))[:,None,None]; curl=np.broadcast_to(curl,(N,))[:,None,None]
    nu=4
    if FAR[0]: tiny=float(np.max(L))<.012; rows=1 if tiny else min(rows,2); nu=2 if tiny else 3
    v=np.linspace(0,1,rows+1); w=np.sin(np.clip(v*.86+.10,0,1)*np.pi)**.62; w[0]*=.55; U=np.linspace(-1,1,nu)
    if nu==2: w=np.array([.55,.85])
    vv,uu=np.meshgrid(v,U,indexing='ij'); ww=np.repeat(w[:,None],nu,1); y=vv-notch*(1-np.abs(uu))*vv**4
    a=vv.ravel()[None,:,None]; x=(uu*ww).ravel()[None,:,None]; y=y.ravel()[None,:,None]; ang=cup+curl*a*1.5; rufz=r.normal(0,ruf,(N,a.shape[1],1))*a
    V=p[:,None]+(rd[:,None]*np.cos(ang)+ax[:,None]*np.sin(ang))*y*L+sd[:,None]*x*W*.5+ax[:,None]*(np.abs(x)**2*W*.22+rufz*L)
    i=np.arange((rows+1)*nu).reshape(rows+1,nu); q=[(i[j,k],i[j,k+1],i[j+1,k+1],i[j+1,k]) for j in range(rows) for k in range(nu-1)]; T=np.array([t for a_,b_,c_,d_ in q for t in((a_,b_,c_),(a_,c_,d_))]); k=(rows+1)*nu
    C0=np.broadcast_to(np.asarray(C0,float),(N,3))[:,None]; C1=np.broadcast_to(np.asarray(C1,float),(N,3))[:,None]; f=np.clip(a*1.2,0,1); C=C0*(1-f)+C1*f
    mb.add(V.reshape(-1,3),(T[None]+(np.arange(N)*k)[:,None,None]).reshape(-1,3),C.reshape(-1,3),m,None,True,rep(np.broadcast_to(flex,(N,)),k),rep(np.broadcast_to(ph,(N,)),k))
def blades(mb,r,p,d,L,W,C0,C1,grav=.5,K=8,wob=.04,m='blade',flexk=1.,fold=.35,ph=None,tipdead=.0,floor=None):
    """grass / strap leaves: V-folded ribbons, 3 verts across. C0 base, C1 tip"""
    if FAR[0]: K=max(2,int(np.ceil(K*.6)))
    N=len(p); P=grow(r,p,d,L,K,grav,wob,floor=floor); t=nrm(np.gradient(P,axis=1)); s=cr(t,np.broadcast_to(UPV,t.shape)); az=r.uniform(0,6.28,N); alt=np.stack([np.cos(az),np.sin(az),0*az],1)[:,None]; s=nrm(s+alt*.25); n=cr(s,t); f=np.linspace(0,1,K)
    w=(np.broadcast_to(W,(N,))[:,None]*np.minimum(1,(1-f)**.55*1.25)[None]*(.55+.45*np.minimum(1,f*5)))[...,None]*.5; V=np.stack([P-s*w+n*w*fold,P,P+s*w+n*w*fold],2).reshape(-1,3); i=np.arange(N*K*3).reshape(N,K,3); T=[]
    for j in(0,1): a=i[:,:-1,j].ravel();b=i[:,:-1,j+1].ravel();c=i[:,1:,j+1].ravel();e=i[:,1:,j].ravel(); T+=[np.stack([a,b,c],1),np.stack([a,c,e],1)]
    C0=np.broadcast_to(C0,(N,3))[:,None]; C1=np.broadcast_to(C1,(N,3))[:,None]; g=(f**1.6)[None,:,None]; C=C0*(1-g)+C1*g
    if tipdead>0: td=np.clip((f[None]-(1-r.uniform(0,tipdead*2,N)[:,None]))/.08,0,1)[...,None]; C=C*(1-td)+np.array([.34,.25,.13])*td
    ph=r.uniform(0,6.28,N) if ph is None else np.broadcast_to(ph,(N,)); L_=np.broadcast_to(L,(N,)); fx=(f[None]**1.7*L_[:,None]*flexk); uv=np.stack([np.tile([0,.5,1.],N*K),np.repeat(np.tile(f,N),3)],1)
    mb.add(V,np.concatenate(T),rep(C.reshape(-1,3),3),m,uv,True,rep(fx.reshape(-1),3),rep(np.repeat(ph,K),3)); return P,ph,fx
def add_leaf_litter(mb,r,p,n,key,size,lod='lo',lum=.35,flat=.25):
    N=len(p); az=r.uniform(0,6.28,N); d=np.stack([np.cos(az),np.sin(az),r.normal(0,.12,N)],1); c=np.exp(r.normal(-.35,lum,(N,1)))*np.exp(r.normal(0,.06,(N,3))); leaves(mb,r,key,p,d,nrm(n+r.normal(0,flat,(N,3))),size*r.uniform(.7,1.25,N),c,lod=lod,curl=.9,fold=.45,wav=.25,flut=0.)
