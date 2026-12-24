"""S05 crown as an explicit liquid sheet. Every bit of water is a material point (s = place round the foot, tau = moment it left the pool) on a ballistic path.
Film = points not yet eaten by the rim; the rim retracts with the Taylor-Culick speed sqrt(2 sigma / rho h) from the top edge and from holes, and collects what it eats.
Ligaments and drops are material left behind by the rim, so they keep flying where the sheet was going. World axes, origin = foot centre on the water.
sheet.py sim  |  sheet.py mesh OUT --vox .001 --frames 0-50 [--part i/n]"""
import numpy as np,sys,os,json,argparse,time
ap=argparse.ArgumentParser();A=ap.add_argument;A('mode');A('dst',nargs='?');A('--vox',type=float,default=.001);A('--frames',default='0-50');A('--part',default='0/1');A('--seed',type=int,default=7);A('--v0',type=float,default=9.0);A('--sim',default='tmp/splash/sheet.npz');A('--lean',default='.19,-.55')
A('--ax',type=float,default=.075);A('--by',type=float,default=.035);A('--t0',type=float,default=.4);A('--nd',type=int,default=1500);A('--rd',type=float,default=1.);A('--throw',type=float,default=.32);A('--dur',type=int,default=230)
a=ap.parse_args();SIG,RHO=.072,1000.;TE=.045;HX,HY=.27,.20;SC=min(1,a.v0/6);LENS=np.array([float(q) for q in a.lean.split(',')]);LENS=LENS/np.linalg.norm(LENS)
def noise(rng,ks,p=0.):
    ks=np.array(ks);am=rng.normal(size=len(ks))/ks**p;am/=np.sqrt((am**2).sum()/2)+1e-9;ph=rng.uniform(0,2*np.pi,len(ks));return lambda s:(am*np.sin(2*np.pi*np.multiply.outer(s,ks)+ph)).sum(-1)
rng=np.random.default_rng(a.seed)
N1=noise(rng,[2,3,4,5,6]);N2=noise(rng,range(8,19));N3=noise(rng,range(24,60,3));Na=noise(rng,[1,2,3,5]);Nt=noise(rng,[3,4,6,7,9]);Nq=noise(rng,range(14,70,3));Nf=noise(rng,range(38,95,4));Nb=noise(rng,range(90,190,6));Nd=noise(rng,[1,2,3])
W=[(rng.integers(6,26),rng.uniform(80,420),rng.uniform(0,6.28),rng.choice([-1,1])) for _ in range(10)];W2=[(rng.integers(30,75),rng.uniform(300,1100),rng.uniform(0,6.28),rng.choice([-1,1])) for _ in range(10)]
# foot outline: stadium in world x, uniform arc length
AX,BY=a.ax,a.by
th=np.linspace(0,2*np.pi,8001);ex=.62;cx=AX*np.sign(np.cos(th))*np.abs(np.cos(th))**ex;cy=BY*np.sign(np.sin(th))*np.abs(np.sin(th))**ex;L=np.r_[0,np.cumsum(np.hypot(np.diff(cx),np.diff(cy)))];PER=L[-1]
def outline(s):
    q=(s%1)*PER;x=np.interp(q,L,cx);y=np.interp(q,L,cy);return x,y
_S=np.linspace(0,1,2049)[:-1]
def normal(s):
    e=.02;x0,y0=outline(s-e);x1,y1=outline(s+e);tx,ty=x1-x0,y1-y0;l=np.hypot(tx,ty);return ty/l,-tx/l
def fields(s):
    """per column (1D s) quantities"""
    x,y=outline(s);nx,ny=normal(s);side=nx*LENS[0]+ny*LENS[1]                      # 1 = faces the lens
    V=a.v0*np.clip(.86+.17*N1(s)+.085*N2(s)+.022*N3(s)+a.throw*side,.45,1.5);el=np.radians(63-22*side+7*Na(s));tan=.75*SC*Nt(s)
    dl=.0022*(1-x/AX)*.0+.0032*np.clip(.5+.5*x/AX,0,1)+.0006*Nd(s)                  # heel strikes first, the toe slaps 3 ms later
    rt=np.clip(1.05+.38*N1(s+.21)+.16*N2(s+.4)+.25*side,.35,2.0)*SC;q=np.clip(1+.34*Nq(s),.35,2);return dict(rt=rt,x=x,y=y,nx=nx,ny=ny,V=V,el=el,tan=tan,dl=np.maximum(dl,0),q=q,side=side)
def pos(C,s,tau,t):
    """tau (ns,nt) , t absolute s after contact -> X, V0 (velocity at launch), age"""
    age=np.maximum(t-tau-C['dl'][:,None],0);u=np.clip(tau/TE,0,1);w=np.zeros_like(tau)
    for k,f,p,d in W:w+=np.sin(2*np.pi*k*s[:,None]+d*f*tau*2*np.pi+p)
    w2=np.zeros_like(tau)
    for k,f,p,d in W2:w2+=np.sin(2*np.pi*k*s[:,None]+d*f*tau*2*np.pi+p)
    v=C['V'][:,None]*(1-u)**1.35*(1+.012*w+.0035*w2)+.22;el=C['el'][:,None]+np.radians(16)*u+.012*w;vr=v*np.cos(el);vz=v*np.sin(el)
    r0=.006+C['rt'][:,None]*(tau-.35*tau**2/TE);tx,ty=-C['ny'][:,None],C['nx'][:,None];vt=C['tan'][:,None]*(1-u)
    Vx=vr*C['nx'][:,None]+vt*tx;Vy=vr*C['ny'][:,None]+vt*ty
    X=np.stack([C['x'][:,None]+C['nx'][:,None]*r0+Vx*age,C['y'][:,None]+C['ny'][:,None]*r0+Vy*age,vz*age-4.905*age**2],-1)
    return X.astype(np.float32),np.stack([Vx,Vy,vz-9.81*age],-1).astype(np.float32),age,v
def geom(C,s,tau,t,ds,dt):
    X,V,age,v=pos(C,s,tau,t);Xs=(np.roll(X,-1,0)-np.roll(X,1,0))/(2*ds);Xt=np.gradient(X,dt,axis=1);n=np.cross(Xs,Xt);J=np.linalg.norm(n,axis=-1);u=tau/TE
    h=(.0056-.0018*u)*C['q'][:,None]*np.maximum(v,.8)*PER/np.maximum(J,1e-4);return X,V,age,Xs,Xt,n/np.maximum(J,1e-9)[...,None],np.clip(h,.00004,.0060)
if a.mode=='sim':
    ns,nt=700,170;s=np.arange(ns)/ns;tau=np.repeat((np.arange(nt)/(nt-1)*TE)[None],ns,0);C=fields(s);ds,dt=1/ns,TE/(nt-1);edge=.0009*(1+.8*Nf(s))+.0004*Nb(s);cf=1+.30*Nf(s+.37)
    X,V,age,Xs,Xt,n,h=geom(C,s,tau,.004,ds,dt);phi=(tau-np.maximum(edge,0)[:,None])*6.;NH=95;hs=rng.integers(0,ns,NH);ht=(rng.beta(1.3,2.2,NH)*.72*nt).astype(int);hh=rng.uniform(.00016,.00042,NH);hh[rng.random(NH)<.25]=0;born=np.full(NH,np.nan)
    P=[];step=2.5e-4;S_=np.zeros(ns);out=[];sw=[];t=0.
    for k in range(0,a.dur*4+1):
        t=k*step
        if k%4==0:
            X,V,age,Xs,Xt,n,h=geom(C,s,tau,t,ds,dt);E=(Xs**2).sum(-1);F=(Xs*Xt).sum(-1);Gg=(Xt**2).sum(-1);D=np.maximum(E*Gg-F*F,1e-9);c=np.minimum(np.sqrt(2*SIG/(RHO*h))*1.25,1.9)*cf[:,None]*(age>.0015)
            for i in np.nonzero(np.isnan(born))[0]:
                if hh[i]>0 and age[hs[i],ht[i]]>.004 and h[hs[i],ht[i]]<hh[i] and phi[hs[i],ht[i]]>.006: born[i]=t;phi=np.minimum(phi,np.linalg.norm(X-X[hs[i],ht[i]],axis=-1)-.0009)
        if k%4==0: out.append(phi.astype(np.float16).copy()); (k%40==0) and print(k//4,'alive %.3f'%((phi>0)&(age>0)).mean(),'h med %.2f mm'%(1e3*np.median(h[(phi>0)&(age>.004)]) if ((phi>0)&(age>.004)).any() else 0),'zmax %.3f'%X[phi>0][:,2].max(),'holes',np.isfinite(born).sum(),flush=True)
        # Godunov upwind, front eats into phi>0
        a1=phi-np.roll(phi,1,0);a2=np.roll(phi,-1,0)-phi;ps=np.where(np.maximum(a1,0)>np.maximum(-a2,0),np.maximum(a1,0),np.minimum(a2,0))/ds
        b1=np.diff(phi,axis=1,prepend=phi[:,:1]);b2=np.diff(phi,axis=1,append=phi[:,-1:]);pt=np.where(np.maximum(b1,0)>np.maximum(-b2,0),np.maximum(b1,0),np.minimum(b2,0))/dt
        g=np.sqrt(np.maximum((Gg*ps**2-2*F*ps*pt+E*pt**2)/D,0));phi=phi-step*c*np.clip(g,.3,3)*(tau<TE*.93)
        # keep the field distance-like
        if k%40==39: phi=np.clip(phi,-.03,.06)
    np.savez(a.sim,phi=np.array(out),born=born,hs=hs,ht=ht);sys.exit()
# ------------------------------------------------------------------------------------------------ meshing
import warp as wp,warp.geometry
from skimage.measure import find_contours
from scipy.ndimage import map_coordinates,gaussian_filter,label
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
wp.config.quiet=True;wp.init();wp.set_device('cuda:0');sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
vox=a.vox;NT=160;PHI=np.load(a.sim)['phi'].astype(np.float32);ns0,nt0=PHI.shape[1:]
if a.dst: os.makedirs(a.dst,exist_ok=True)
@wp.kernel
def film(ids:wp.array(dtype=int),p:wp.array(dtype=wp.vec3),n:wp.array(dtype=wp.vec3),h:wp.array(dtype=float),o:wp.vec3,vox:float,N:int,R:float,A:wp.array3d(dtype=float),B:wp.array3d(dtype=float)):
    i=ids[wp.tid()];q=(p[i]-o)/vox;r=R/vox;m=n[i]
    a0=wp.max(int(wp.ceil(q[0]-r)),0);a1=wp.min(int(wp.floor(q[0]+r)),N-1);b0=wp.max(int(wp.ceil(q[1]-r)),0);b1=wp.min(int(wp.floor(q[1]+r)),N-1);c0=wp.max(int(wp.ceil(q[2]-r)),0);c1=wp.min(int(wp.floor(q[2]+r)),N-1)
    for u in range(a0,a1+1):
        for v in range(b0,b1+1):
            for w in range(c0,c1+1):
                d=wp.vec3(float(u),float(v),float(w))-q;pl=wp.dot(d,m);l2=(wp.dot(d,d)-pl*pl)/(r*r*0.36);
                if l2<1.0 and wp.abs(pl)<r: k=(1.0-l2)*(1.0-l2);wp.atomic_add(A,u,v,w,k*(wp.abs(pl)*vox-0.5*h[i]));wp.atomic_add(B,u,v,w,k)
@wp.kernel
def caps(ids:wp.array(dtype=int),p:wp.array(dtype=wp.vec3),q:wp.array(dtype=wp.vec3),r0:wp.array(dtype=float),r1:wp.array(dtype=float),o:wp.vec3,vox:float,N:int,pad:float,S:wp.array3d(dtype=float)):
    i=ids[wp.tid()];a=p[i];b=q[i];R=wp.max(r0[i],r1[i])+pad;lo=(wp.vec3(wp.min(a[0],b[0]),wp.min(a[1],b[1]),wp.min(a[2],b[2]))-wp.vec3(R,R,R)-o)/vox;hi=(wp.vec3(wp.max(a[0],b[0]),wp.max(a[1],b[1]),wp.max(a[2],b[2]))+wp.vec3(R,R,R)-o)/vox
    e=b-a;L=wp.max(wp.dot(e,e),1e-14)
    for u in range(wp.max(int(wp.ceil(lo[0])),0),wp.min(int(wp.floor(hi[0])),N-1)+1):
        for v in range(wp.max(int(wp.ceil(lo[1])),0),wp.min(int(wp.floor(hi[1])),N-1)+1):
            for w in range(wp.max(int(wp.ceil(lo[2])),0),wp.min(int(wp.floor(hi[2])),N-1)+1):
                x=o+wp.vec3(float(u),float(v),float(w))*vox;t=wp.clamp(wp.dot(x-a,e)/L,0.0,1.0);d=wp.length(x-a-e*t)-(r0[i]*(1.0-t)+r1[i]*t)
                if d<pad: wp.atomic_min(S,u,v,w,d)
@wp.func
def smin(a:float,b:float,k:float):
    h=wp.max(k-wp.abs(a-b),0.0)/k;return wp.min(a,b)-h*h*k*0.25
@wp.kernel
def combine(A:wp.array3d(dtype=float),B:wp.array3d(dtype=float),S:wp.array3d(dtype=float),eta:wp.array2d(dtype=float),o:wp.vec3,vox:float,ex0:float,ey0:float,F:wp.array3d(dtype=float)):
    i,j,k=wp.tid();big=0.006;f=big
    if B[i,j,k]>1e-4: f=wp.min(A[i,j,k]/B[i,j,k],big)
    f=smin(f,wp.min(S[i,j,k],big),0.0016)
    x=o+wp.vec3(float(i),float(j),float(k))*vox;a=int(wp.floor((x[0]-ex0)/0.002));b=int(wp.floor((x[1]-ey0)/0.002))
    if a>=0 and b>=0 and a<eta.shape[0]-1 and b<eta.shape[1]-1:
        fx=(x[0]-ex0)/0.002-float(a);fy=(x[1]-ey0)/0.002-float(b);e=(eta[a,b]*(1.0-fx)+eta[a+1,b]*fx)*(1.0-fy)+(eta[a,b+1]*(1.0-fx)+eta[a+1,b+1]*fx)*fy
        f=wp.max(f,-0.003-x[2])
    F[i,j,k]=-f
@wp.kernel
def nearest(g:wp.uint64,q:wp.array(dtype=wp.vec3),x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),R:float,o:wp.array(dtype=wp.vec3)):
    p=q[wp.tid()];W=float(1e-9);s=wp.vec3(0.0,0.0,0.0)
    for j in wp.hash_grid_query(g,p,R):
        l=wp.length(x[j]-p)
        if l<R: w=(1.0-l/R)*(1.0-l/R);W+=w;s+=v[j]*w
    o[wp.tid()]=s*(1.0/(W+0.02))
@wp.kernel
def lap(off:wp.array(dtype=int),nb:wp.array(dtype=int),x:wp.array(dtype=wp.vec3),l:float,y:wp.array(dtype=wp.vec3)):
    i=wp.tid();m=wp.vec3(0.0,0.0,0.0)
    for k in range(off[i],off[i+1]): m+=x[nb[k]]
    y[i]=x[i]+(m/float(wp.max(off[i+1]-off[i],1))-x[i])*l
from mesh_ply import ply
def one(s_,ta,t):
    """X, V at arbitrary material points (1D arrays)"""
    C=fields(s_);X,V,age,_=pos(C,s_,ta[:,None],t);return X[:,0],V[:,0],age[:,0]
rg=np.random.default_rng(a.seed+100)
if a.mode=='mist':
    pass
# ligaments: born where the rim has a finger; material line left behind by the rim
NL=170;Ls=rg.random(NL);Lt=.005+.033*rg.random(NL)**1.2;Lr=rg.uniform(.0011,.0030,NL);Lb=rg.uniform(.006,.016,NL);Lslope=rg.normal(0,.35,NL)
ND=a.nd;Ds=rg.random(ND);Dt=TE*.62*rg.beta(1.1,2.0,ND);Dr=(.0007+.0046*rg.random(ND)**3.6)*a.rd;Dj=rg.normal(size=(ND,3))*.28
def front(phi):
    """first alive tau index per column, sub-cell"""
    al=phi>0;i=np.argmax(al,1);i=np.where(al.any(1),i,phi.shape[1]-1);j=np.maximum(i-1,0);r=np.arange(len(phi));p0,p1=phi[r,j],phi[r,i];return np.where(i>0,j+np.clip(-p0/np.maximum(p1-p0,1e-9),0,1),0)
FR=[gaussian_filter(front(p),1.0,mode='wrap') for p in PHI]
def frontat(s_,t):
    k=np.clip(t*1000,0,len(FR)-1.001);i=int(k);u=k-i;x=np.arange(ns0+1)/ns0;f=lambda q:np.interp(s_%1,x,np.r_[q,q[:1]]);return (f(FR[i])*(1-u)+f(FR[i+1])*u)/(nt0-1)*TE
def passtime(s_,ta):
    q=np.full(len(s_),9.)
    for k in range(len(PHI)):
        v=map_coordinates(PHI[k],[s_*ns0,ta/TE*(nt0-1)],order=1,mode='nearest');q=np.where((q>8)&(v<=0),k*.001,q)
    return q
Dp=passtime(Ds,Dt)
if a.mode=='mist':
    M=6500;ms=rg.random(M);mt=TE*.75*rg.beta(1.0,1.9,M);tp=passtime(ms,mt);k=(tp>.003)&(tp<.047);ms,mt,tp=ms[k],mt[k],tp[k];x=np.zeros((len(ms),3));v=np.zeros_like(x)
    for q in np.unique(tp): j=tp==q;x[j],v[j],_=one(ms[j],mt[j],q)
    sp_=np.linalg.norm(v,axis=1);v=v+rg.normal(size=v.shape)*(.12+.07*sp_)[:,None];r=.00011+.00042*rg.random(len(x))**2.4;b=tp*1000+3+rg.uniform(-.5,.5,len(x))
    m=30;c=np.array([.215,-.56,.045]);s_=rg.random(4000);F_=fields(s_);s_=s_[F_['side']>.6][:m];X_,V_,_=one(s_,np.full(m,.002),.008);tg=c+rg.normal(size=(m,3))*[.10,.10,.05]+[0,0,.06];T=rg.uniform(.016,.052,m);v2=(tg-X_)/T[:,None];v2[:,2]+=4.905*T
    # three rim drops that come really close past the lens around film f42, f46, f50 (CAM): (depth, right, up) in the camera, radius, arrival film frame
    cam_=np.array([.207,-.557,.064]);fw=np.array([-.303,.934,.19]);rt_=np.array([.951,.309,0]);up_=np.array([-.06,.18,.98]);BG=[(.13,-.058,.026,.0048,42),(.115,.047,.034,.0040,46),(.10,-.018,-.026,.0056,50),(.17,.09,-.02,.0030,38)]
    tb=np.array([cam_+fw*d_+rt_*x_+up_*u_ for d_,x_,u_,_,_ in BG]);bb=np.array([q[4]-4. for q in BG]);bl=np.array([8.,9.,10.,8.]);Tb=(bb-bl)*.001;xb=np.c_[np.array([.10,.13,.09,.14]),np.array([-.10,-.09,-.11,-.08]),np.array([.03,.03,.02,.03])];vb=(tb-xb)/Tb[:,None];vb[:,2]+=4.905*Tb
    X_=np.r_[X_,xb];v2=np.r_[v2,vb];m+=4
    np.savez('work/SPLASH/mist05.npz',p=np.r_[x,X_].astype(np.float32),v=np.r_[v,v2].astype(np.float32),b=np.r_[b,11+rg.uniform(-2,14,m-4),bl].astype(np.float32),r=np.r_[r,rg.uniform(.0006,.0021,m-4),[q[3] for q in BG]].astype(np.float32),w=rg.uniform(0,6.28,len(x)+m).astype(np.float32),world=1);print('mist',len(x));sys.exit()
fr=[]
for q in a.frames.split(','):
    l,_,h_=q.partition('-');fr+=range(int(l),int(h_ or l)+1)
i,k=map(int,a.part.split('/'));fr=fr[i::k];mc=wp.geometry.IsoSurfaceMarchingCubes(NT,NT,NT,wp.vec3(0.,0.,0.),wp.vec3(NT-1.,NT-1.,NT-1.));grid=wp.HashGrid(256,256,128)
AA,BB,SS,FF=[wp.zeros((NT,)*3,dtype=float) for _ in range(4)]
json.dump(dict(hx=HY,hy=HX,world=1),open(a.dst+'/meta.json','w'))
for fn in fr:
    t0=time.time();t=max(0,(fn+a.t0)/24);phi=PHI[min(int(round(t*1000)),len(PHI)-1)]
    ns,nt=2000,600;s=np.arange(ns)/ns;tau=np.repeat((np.arange(nt)/(nt-1)*TE)[None],ns,0);C=fields(s);X,V,age,Xs,Xt,n,h=geom(C,s,tau,t,1/ns,TE/(nt-1))
    ph=map_coordinates(np.concatenate([phi,phi[:1]],0),np.meshgrid(np.arange(ns)*ns0/ns,np.arange(nt)*(nt0-1)/(nt-1),indexing='ij'),order=1)
    hr=np.maximum(h,1.35*vox);k=(ph>0)&(age>0)&(X[...,2]>-.02);fp,fn_,fh,fv=X[k],n[k],hr[k],V[k]
    cp,cq,c0,c1,cv=[],[],[],[],[]
    def add(p,q,r,s1,v):
        cp.append(p);cq.append(q);c0.append(r);c1.append(s1);cv.append(v)
    # rims
    lead=0
    if t>.002:
        pad=np.concatenate([phi[-40:],phi,phi[:40]],0);
        for c in find_contours(pad,0.):
            if len(c)<8: continue
            cs=(c[:,0]-40)/ns0;m=.5*(cs[1:]+cs[:-1]);ta=c[:,1]/(nt0-1)*TE;closed=np.allclose(c[0],c[-1])
            x,v,ag=one(cs,ta,t);hl=map_coordinates(h,[(cs%1)*ns,ta/TE*(nt-1)],order=1,mode='nearest');hl=gaussian_filter(hl,6,mode='wrap' if closed else 'nearest')
            if closed and np.ptp(cs)<.9: d=np.linalg.norm(x-x.mean(0),axis=1).mean();r=np.sqrt(hl*d*.5/np.pi)
            else: d=np.minimum(ag*.85,.034);r=np.sqrt(hl*d/np.pi);
            am=min(.42,t*14);r=r*(1+am*(.55*Nb(cs)+.45*Nf(cs+.1)));r=np.clip(r,.72*vox,.0050);r=gaussian_filter(r,2,mode='wrap' if closed else 'nearest')
            ok=(m>=0)&(m<1)&(np.minimum(ag[1:],ag[:-1])>0);add(x[:-1][ok],x[1:][ok],r[:-1][ok],r[1:][ok],v[:-1][ok])
        # ligaments
        for i in range(NL):
            if t<Lt[i]: continue
            tip=frontat(Ls[i:i+1],Lt[i])[0];root=frontat(Ls[i:i+1],t)[0];
            if root-tip<2e-5: continue
            m=46;u=np.linspace(0,1,m);ta=tip+(root-tip)*u;sl=Ls[i]+Lslope[i]*(ta-root)*.9;x,v,ag=one(sl,ta,t);
            if ag.min()<=0: continue
            ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(x,axis=0),axis=1))];tot=ln[-1];r=Lr[i]*(1-.35*np.clip(tot/.09,0,1));lam=9.5*Lr[i]
            # beads sit at fixed material places counted from the tip; the thread necks and lets go from the tip down
            nb=max(1,int(tot/lam)+1);cen=np.minimum((np.arange(nb)+.5)*tot/nb,tot);ageb=(t-Lt[i])-Lb[i]-cen/tot*.012;A_=np.clip(ageb/.008,0,1);A_=A_*A_*(3-2*A_)
            half=.5*tot/nb*(1.02-A_);rd=r*(1+.75*A_);rd[0]*=1.18
            for j in range(nb):
                g=np.linspace(max(0,cen[j]-half[j]),min(tot,cen[j]+half[j]),7);xx=np.stack([np.interp(g,ln,x[:,q]) for q in range(3)],-1);z=np.linspace(-1,1,7);w=rd[j]*(1+.30*(1-A_[j])*min(1,max(0,(t-Lt[i])/Lb[i]))*np.cos(np.pi*z));vv=np.repeat(v[int(np.clip(cen[j]/tot*(m-1),0,m-1))][None],6,0);w=np.maximum(w,.66*vox);add(xx[:-1],xx[1:],w[:-1],w[1:],vv)
        # drops shed by the rim
        q=(Dp<=t)&(Dr>.62*vox)
        if q.any():
            x,v,ag=one(Ds[q],Dt[q],t);x=x+Dj[q]*(t-Dp[q])[:,None];g=np.clip((t-Dp[q])/.002,.3,1);ok=(ag>0)&(x[:,2]>.004);add(x[ok],x[ok]+1e-6,(Dr[q]*g)[ok],(Dr[q]*g)[ok],v[ok])
    # pool height map
    gx=np.arange(-HX-.02,HX+.02,.002);gy=np.arange(-HY-.02,HY+.02,.002);gxx,gyy=np.meshgrid(gx,gy,indexing='ij');sx=np.arange(720)/720;ox,oy=outline(sx);nx_,ny_=normal(sx)
    from scipy.spatial import cKDTree
    d,ii=cKDTree(np.c_[ox,oy]).query(np.c_[gxx.ravel(),gyy.ravel()]);sd=np.where((gxx.ravel()-ox[ii])*nx_[ii]+(gyy.ravel()-oy[ii])*ny_[ii]>0,d,-d).reshape(gxx.shape);sr=sx[ii].reshape(gxx.shape);T=np.clip(t/.012,0,1)
    rtg=np.interp(sr,np.r_[sx,1],np.r_[fields(sx)['rt'],fields(sx)['rt'][:1]]);dlg=np.interp(sr,np.r_[sx,1],np.r_[fields(sx)['dl'],fields(sx)['dl'][:1]]);te=np.clip(t-dlg,0,TE);root=.006+rtg*(te-.35*te**2/TE);rip=.0011*np.sin((sd-root-.55*t)*2*np.pi/.011+Nd(sr)*1.5)*np.exp(-np.clip(sd-root,0,1)/.022)*(sd>root)*np.clip((sd-root)/.006,0,1)*np.clip(t/.01,0,1)
    et=.0050*T*np.exp(-((sd-root)/.012)**2)*(1+.35*N2(sr))-.010*T/(1+np.exp(np.clip((sd-root+.010)/.0035,-30,30)))+rip;e=np.minimum(HX-abs(gxx),HY-abs(gyy));wb=np.clip(e/.03,0,1);et=et*wb*wb*(3-2*wb)
    eta=wp.array(et.astype(np.float32),dtype=float)
    if cp: cp,cq,c0,c1,cv=map(np.concatenate,(cp,cq,c0,c1,cv))
    else: cp=cq=cv=np.zeros((1,3))+9;c0=c1=np.zeros(1)+1e-4
    f3=lambda z:wp.array(z.astype(np.float32),dtype=wp.vec3);f1=lambda z:wp.array(np.asarray(z,np.float32),dtype=float);R=2.6*vox
    if not len(fp): fp=np.zeros((1,3),np.float32)+9;fn_=fp;fh=np.zeros(1)+1e-3;fv=fp
    wfp,wfn,wfh=f3(fp),f3(fn_),f1(fh);wcp,wcq,wc0,wc1=f3(cp),f3(cq),f1(c0),f1(c1);pad=.0045
    step=(NT-1)*vox;lo=np.array([-1.2,-1.2,-.024]);tiles={}
    def bins(P0,P1,kind):
        c0_=np.floor((P0-lo)/step).astype(int);c1_=np.floor((P1-lo)/step).astype(int)
        for da in (0,1):
            for db in (0,1):
                for dc in (0,1):
                    o=np.array([da,db,dc]);ok=np.all((o==0)|(c1_!=c0_),1);idx=np.nonzero(ok)[0]
                    if not len(idx): continue
                    c=np.where(o,c1_,c0_)[idx];key=(c+4)@np.array([1<<20,1<<10,1]);od=np.argsort(key,kind='stable');key=key[od];idx=idx[od];u,st=np.unique(key,return_index=True)
                    for kk,ch in zip(u,np.split(idx,st[1:])): tiles.setdefault(int(kk),([],[]))[kind].append(ch)
    bins(fp-R,fp+R,0);rr=np.maximum(c0,c1)[:,None]+pad;bins(np.minimum(cp,cq)-rr,np.maximum(cp,cq)+rr,1)
    for ix in range(int((-HX-lo[0])//step),int((HX-lo[0])//step)+1):
        for iy in range(int((-HY-lo[1])//step),int((HY-lo[1])//step)+1): tiles.setdefault(((ix+4)<<20)+((iy+4)<<10)+4,([],[]))
    VV,TT,nv=[],[],0
    for kk,(fa,ca) in tiles.items():
        c=np.array([kk>>20,(kk>>10)&1023,kk&1023])-4;o=lo+c*step
        if np.any(np.abs(o)>3): continue
        AA.zero_();BB.zero_();SS.fill_(1.)
        if fa: q=np.concatenate(fa).astype(np.int32);wp.launch(film,len(q),[wp.array(q,dtype=int),wfp,wfn,wfh,wp.vec3(*o),vox,NT,R,AA,BB])
        if ca: q=np.concatenate(ca).astype(np.int32);wp.launch(caps,len(q),[wp.array(q,dtype=int),wcp,wcq,wc0,wc1,wp.vec3(*o),vox,NT,pad,SS])
        wp.launch(combine,(NT,)*3,[AA,BB,SS,eta,wp.vec3(*o),vox,float(gx[0]),float(gy[0]),FF]);mc.surface(FF,0.);v=mc.verts.numpy()
        if len(v): VV.append(v+c*(NT-1));TT.append(mc.indices.numpy().reshape(-1,3)+nv);nv+=len(v)
    v=np.concatenate(VV);f=np.concatenate(TT);q=np.round((v+4000)*256).astype(np.int64);key=(q[:,0]<<42)|(q[:,1]<<21)|q[:,2];_,ui,inv=np.unique(key,return_index=True,return_inverse=True);v=v[ui]*vox+lo;f=inv[f];f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    edge=(np.abs(v[:,0])>HX+vox)|(np.abs(v[:,1])>HY+vox);bad=edge&(v[:,2]<.003)|(v[:,2]<-.0205);f=f[~bad[f].any(1)];u,inv=np.unique(f,return_inverse=True);v=v[u];f=inv.reshape(-1,3)
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);e=np.unique(e[:,0]*len(v)+e[:,1]);s_,t_=e//len(v),e%len(v);off=np.searchsorted(s_,np.arange(len(v)+1))
    vv=wp.array(v.astype(np.float32),dtype=wp.vec3);y=wp.empty_like(vv);O=wp.array(off.astype(np.int32),dtype=int);T_=wp.array(t_.astype(np.int32),dtype=int)
    for _ in range(4): wp.launch(lap,len(v),[O,T_,vv,.5,y]);wp.launch(lap,len(v),[O,T_,y,-.52,vv])
    sub=slice(None,None,5);PP=np.concatenate([fp[sub],cp]).astype(np.float32);VQ=np.concatenate([fv[sub],cv]).astype(np.float32);wx=wp.array(PP,dtype=wp.vec3);grid.build(wx,.006);vo=wp.empty_like(vv);wp.launch(nearest,len(v),[grid.id,vv,wx,wp.array(VQ,dtype=wp.vec3),.006,vo])
    ply(f'{a.dst}/m{fn:03d}.ply',vv.numpy(),f,vo.numpy());print(fn,f'{len(v)/1e6:.2f}M verts {len(f)/1e6:.2f}M tris film {len(fp)/1e6:.2f}M caps {len(cp)} {time.time()-t0:.1f}s',flush=True)
