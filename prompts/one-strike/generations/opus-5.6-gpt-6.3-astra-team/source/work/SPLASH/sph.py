"""SPLASH: GPU SPH (weakly compressible, Akinci-type cohesion + boundary particles) of an armoured foot stamping into 3 cm of water.
Local frame: toe towards -Y, water surface z=0, stone z=-DEPTH, sole centre at the origin. SI units, real time.
venv/Scripts/python.exe work/SPLASH/sph.py --dx 0.002 --out tmp/splash/a --ms 48
"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import step
import warp as wp, numpy as np, argparse, os, time, json
ap=argparse.ArgumentParser(); A=ap.add_argument
A('--dx',type=float,default=.002); A('--out',default='tmp/splash/a'); A('--ms',type=float,default=48); A('--every',type=float,default=1.0)
A('--gamma',type=float,default=5.0); A('--c',type=float,default=70.); A('--visc',type=float,default=.02); A('--vz',type=float,default=3.6); A('--fwd',type=float,default=.8)
A('--traj',default='');A('--foothx',type=float,default=.045);A('--foothy',type=float,default=.13);A('--dm',type=float,default=.05);A('--xs',type=float,default=400.);A('--nmax',type=int,default=14);A('--flat',type=float,default=.4);A('--mumin',type=float,default=.08);A('--extra',type=float,default=.5);A('--d0',type=float,default=.02);A('--dk',type=float,default=3000.);A('--pitch',type=float,default=9.);A('--px',type=float,default=.17); A('--py',type=float,default=.26); A('--depth',type=float,default=.03); A('--foot',default=''); A('--seed',type=int,default=3); A('--gap',type=float,default=.0012)
a=ap.parse_args(); wp.config.quiet=True; wp.init(); D='cuda:0'
dx=a.dx; H=2*dx; RHO=1000.; M=RHO*dx**3; dt=min(.28*H/a.c*.5, 2e-5); G=a.gamma*(.001/dx)**2
os.makedirs(a.out,exist_ok=True); rng=np.random.default_rng(a.seed)

# ---------------- solids
def foot_sdf(p):
    """waraji sole + padded foot + shin; p in foot frame (sole underside z=0)."""
    x,y,z=p.T
    w=.044+.007*np.clip(-(y+.02)/.1,-1,1)                       # wider at the ball
    ex=np.maximum(np.abs(x)-w+.02,0); ey=np.maximum(np.abs(y)-.135+.045,0)
    d2=np.hypot(ex*1.0,ey*.55)-.02
    rope=.0016*np.cos(y*2*np.pi/.011)*np.clip(1-np.abs(d2)/.01,0,1)
    sole=np.maximum(d2-rope,np.abs(z-.010)-.010)
    top=.028+.055*np.clip((y+.10)/.17,0,1)**1.2
    fx=np.hypot(x/.040,np.maximum(z-.015,0)/top); fy=np.maximum(np.abs(y+.002)-.118,0)
    f=np.maximum((fx-1)*.03,fy); f=np.where(z<.012,1,f)
    sh=np.hypot(x,(y-.06))-.046; sh=np.where(z<.05,1,sh)
    return np.minimum(np.minimum(sole,f),sh)
def lattice(lo,hi):
    ax=[np.arange(l+dx/2,h,dx) for l,h in zip(lo,hi)]; return np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)
if a.foot:
    fp=np.load(a.foot)['p']                                      # shell points of the real foot
    q=np.unique(np.round(fp/dx).astype(np.int64),axis=0); foot=q*dx
else:
    P=lattice((-.075,-.16,0),(.075,.16,.13)); s=foot_sdf(P); foot=P[(s<0)&(s>-2.2*dx)]
floor=lattice((-a.px-2*dx,-a.py-2*dx,-a.depth-2*dx),(a.px+2*dx,a.py+2*dx,-a.depth))
wl=lattice((-a.px-2*dx,-a.py-2*dx,-a.depth),(a.px+2*dx,a.py+2*dx,.0))
wl=wl[(np.abs(wl[:,0])>a.px)|(np.abs(wl[:,1])>a.py)]
fl=lattice((-a.px,-a.py,-a.depth),(a.px,a.py,.004))
# the puddle is already restless: rain ripples
k=rng.normal(size=(24,2))*70; ph=rng.uniform(0,6.28,24); am=rng.uniform(.0001,.00045,24)
eta=(am*np.sin(fl[:,:2]@k.T+ph)).sum(1); fl=fl[fl[:,2]<eta]
fl+=rng.uniform(-.06,.06,fl.shape)*dx
k3=rng.normal(size=(20,3))*np.array([90,90,60]); amp=rng.normal(size=(20,3))*.035
v0=np.sin(fl@k3.T+rng.uniform(0,6.28,20))@amp
nF=len(fl); solid=np.concatenate([floor,wl,foot]); nS=len(solid); N=nF+nS
kind=np.concatenate([np.zeros(nF),np.ones(len(floor)+len(wl)),np.full(len(foot),2)]).astype(np.int32)
print(f'fluid {nF/1e6:.2f}M solid {nS/1e6:.2f}M dx {dx} dt {dt:.2e} steps {a.ms*1e-3/dt:.0f} G {G:.2f}',flush=True)

# ---------------- foot motion: heel leads a little, slap, stop on the stone, a hair of rebound
T_HIT=.0
def foot_pose(t):
    x,z,pi=step.pose(t,a.vz,a.fwd,a.pitch,.012,-a.depth+a.gap); return np.array([0,-x,z]),np.radians(pi),0
TR=np.load(a.traj) if a.traj else None
def xf(t):
    if TR is not None:
        q=float(np.clip((t-TR['t'][0])/(TR['t'][1]-TR['t'][0]),0,len(TR['t'])-1.001));i=int(q);u=q-i;return TR['R'][i]*(1-u)+TR['R'][i+1]*u,TR['T'][i]*(1-u)+TR['T'][i+1]*u
    p,pi,_=foot_pose(t); c,s=np.cos(-pi),np.sin(-pi)             # rotate about the heel (0,.12,0): toe (-Y) up
    R=np.array([[1,0,0],[0,c,-s],[0,s,c]]); piv=np.array([0,.12,0]); return R,piv-R@piv+p

@wp.func
def wcub(r:float,h:float):       # cubic spline, support h=2dx
    q=r/h; s=8.0/(3.14159265*h*h*h)
    if q<0.5: return s*(6.0*(q*q*q-q*q)+1.0)
    if q<1.0: u=1.0-q; return s*2.0*u*u*u
    return 0.0
@wp.func
def dcub(r:float,h:float):
    q=r/h; s=48.0/(3.14159265*h*h*h*h)
    if q<0.5: return s*q*(3.0*q-2.0)
    if q<1.0: u=1.0-q; return -s*u*u
    return 0.0
@wp.func
def coh(r:float,h:float):
    s=32.0/(3.14159265*wp.pow(h,9.0)); u=(h-r); k=u*u*u*r*r*r
    if 2.0*r>h: return s*k
    return s*(2.0*k-wp.pow(h,6.0)/64.0)
@wp.kernel
def density(grid:wp.uint64,x:wp.array(dtype=wp.vec3),kind:wp.array(dtype=int),rho:wp.array(dtype=float),nrm:wp.array(dtype=wp.vec3),H:float,M:float,c2:float,pr:wp.array(dtype=float),mu:wp.array(dtype=float)):
    i=wp.hash_grid_point_id(grid,wp.tid())
    if kind[i]!=0: return
    xi=x[i]; r=float(0.0); n=wp.vec3(0.0,0.0,0.0)
    for j in wp.hash_grid_query(grid,xi,H):
        d=xi-x[j]; l=wp.length(d)
        if l<H:
            r+=M*mu[j]*wcub(l,H)
            if l>1e-7 and kind[j]==0: n+=d*(dcub(l,H)/l*M*mu[j]/1000.0)
    rho[i]=r; nrm[i]=n*H
    e=wp.max(r/1000.0,1.0); e2=e*e; pr[i]=1000.0*c2/7.0*(e2*e2*e2*e-1.0)
@wp.kernel
def forces(grid:wp.uint64,x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),kind:wp.array(dtype=int),rho:wp.array(dtype=float),nrm:wp.array(dtype=wp.vec3),pr:wp.array(dtype=float),f:wp.array(dtype=wp.vec3),H:float,M:float,G:float,c:float,alpha:float,mu:wp.array(dtype=float),xs:float):
    i=wp.hash_grid_point_id(grid,wp.tid())
    if kind[i]!=0: return
    xi=x[i]; vi=v[i]; ri=wp.max(rho[i],1000.0); pi=pr[i]/(ri*ri); acc=wp.vec3(0.0,0.0,-9.81);sv=wp.vec3(0.0,0.0,0.0);sw=float(1.0)
    for j in wp.hash_grid_query(grid,xi,H):
        if j==i: continue
        d=xi-x[j]; l=wp.length(d)
        if l<H and l>1e-7:
            n=d/l; g=dcub(l,H); dv=vi-v[j]; vr=wp.dot(dv,d)
            if kind[j]==0:
                rj=wp.max(rho[j],1000.0); p=pi+pr[j]/(rj*rj); rm=0.5*(ri+rj); al=alpha
                K=2000.0/(rho[i]+rho[j]);mj=M*mu[j];wx=1.0-l/H;sv-=dv*wx;sw+=wx; tk=wp.min(1.0/wp.max(mu[i],0.05),5.0)*wp.max(wp.min(rho[i]/1000.0,1.0),0.25)
                acc-=n*(G*wp.min(K,2.0)*M*coh(l,H)*tk*wp.min(mu[j]*4.0,1.0)); acc-=(nrm[i]-nrm[j])*(G*wp.min(K,2.0)*0.06)
            else:
                p=pi*2.0; rm=ri; al=0.03; mj=M
            if vr<0.0: p-=al*c*H*0.5*vr/(l*l+0.01*H*H)/rm
            acc-=n*(mj*p*g)
    if xi[2]>0.004: acc+=sv*(xs/sw)
    f[i]=acc
@wp.kernel
def integrate(x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),f:wp.array(dtype=wp.vec3),kind:wp.array(dtype=int),rest:wp.array(dtype=wp.vec3),dt:float,R:wp.mat33,T:wp.vec3,R1:wp.mat33,T1:wp.vec3,px:float,py:float,dep:float,d0:float,dk:float,hx:float,hy:float,dm:float):
    i=wp.tid(); k=kind[i]
    if k==0:
        a=f[i]; am=wp.length(a)
        if am>60000.0: a=a*(60000.0/am)
        u=v[i]+a*dt; s=wp.length(u)
        if s>16.0: u=u*(16.0/s)
        p=x[i]
        inside=wp.abs(p[0])<px and wp.abs(p[1])<py
        if inside and p[2]<0.0035:       # the slap's pressure wave must not turn the far puddle into froth
            qx=wp.max(wp.abs(p[0])-hx,0.0);qy=wp.max(wp.abs(p[1])-hy,0.0);e=(wp.sqrt(qx*qx+qy*qy)-d0)/dm
            if e>0.0: e=wp.min(e,1.0);u=u/(1.0+dk*e*e*dt)
        p=p+u*dt
        if inside and p[2]<-dep: p=wp.vec3(p[0],p[1],-dep+1e-5); u=wp.vec3(u[0],u[1],0.0)
        if p[2]<-0.06: p=wp.vec3(p[0],p[1],-0.06); u=wp.vec3()    # fell outside the pool: parked
        v[i]=u; x[i]=p
    elif k==2:
        q=R1@rest[i]+T1; v[i]=(q-(R@rest[i]+T))/dt; x[i]=q
@wp.kernel
def gather3(ids:wp.uint64,a:wp.array(dtype=wp.vec3),b:wp.array(dtype=wp.vec3)):
    b[wp.tid()]=a[wp.hash_grid_point_id(ids,wp.tid())]
@wp.kernel
def gatheri(ids:wp.uint64,a:wp.array(dtype=int),b:wp.array(dtype=int)):
    b[wp.tid()]=a[wp.hash_grid_point_id(ids,wp.tid())]

@wp.kernel
def split(grid:wp.uint64,x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),rest:wp.array(dtype=wp.vec3),kind:wp.array(dtype=int),mu:wp.array(dtype=float),H:float,dx:float,cnt:wp.array(dtype=int),cap:int,seed:int,mumin:float,nmax:int,flat:float):
    i=wp.hash_grid_point_id(grid,wp.tid())
    if kind[i]!=0 or mu[i]<mumin*2.0: return
    p=x[i]
    if p[2]<0.004: return
    n=int(0);m=wp.vec3(0.0,0.0,0.0);C=wp.mat33(0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0);RR=1.4*H;n1=int(0)
    for j in wp.hash_grid_query(grid,p,RR):
        d=x[j]-p;l=wp.length(d)
        if l<RR and kind[j]==0:
            n+=1;m+=d;C+=wp.outer(d,d)
            if l<H: n1+=1
    if n1>nmax or n<7: return                       # dense enough / ligament or drop
    fn=float(n);m=m/fn;C=C*(1.0/fn)-wp.outer(m,m)
    U=wp.mat33();sg=wp.vec3();Vv=wp.mat33();wp.svd3(C,U,sg,Vv)
    if sg[1]<0.22*sg[0] or sg[2]>flat*sg[1]: return   # only flat, two-dimensional neighbourhoods
    if wp.length(m)>0.32*RR: return               # rim: leave it, it must bead up
    q=rest[i]*55.0;lim=mumin*(1.0+5.0*wp.max(0.0,wp.sin(q[0]*1.3+q[2]*4.0)*wp.sin(q[1]*0.9+1.7*q[2]+1.0)-0.35))
    if mu[i]<lim*2.0: return
    k=wp.atomic_add(cnt,0,1)
    if k>=cap: return
    st=wp.rand_init(seed,i);a=wp.randf(st)*6.2831853;e=wp.vec3(U[0,0],U[1,0],U[2,0])*wp.cos(a)+wp.vec3(U[0,1],U[1,1],U[2,1])*wp.sin(a)
    mu[i]=mu[i]*0.5;mu[k]=mu[i];x[i]=p+e*(0.33*dx);x[k]=p-e*(0.33*dx);v[k]=v[i];rest[k]=rest[i];kind[k]=0
@wp.kernel
def gatherf(ids:wp.uint64,a:wp.array(dtype=float),b:wp.array(dtype=float)):
    b[wp.tid()]=a[wp.hash_grid_point_id(ids,wp.tid())]
R,T=xf(0); sol=solid.copy(); m=kind[nF:]==2; sol[m]=solid[m]@R.T+T
CAP=N+int(a.extra*N); 
def V(z):
    b=np.full((CAP,3),(0,0,-9.),np.float32);b[:len(z)]=z;return wp.array(b,dtype=wp.vec3,device=D)
bigk=np.full(CAP,3,np.int32);bigk[:N]=kind
X0=V(np.concatenate([fl,sol]));REST=V(np.concatenate([fl,solid]));V0=V(np.concatenate([v0,np.zeros_like(solid)]));KD=wp.array(bigk,dtype=int,device=D);MU=wp.full(CAP,1.,dtype=float,device=D)
B3=wp.zeros(CAP,dtype=wp.vec3,device=D);BI=wp.zeros(CAP,dtype=int,device=D);BF=wp.zeros(CAP,dtype=float,device=D);F_=wp.zeros(CAP,dtype=wp.vec3,device=D);NR=wp.zeros(CAP,dtype=wp.vec3,device=D);RH=wp.full(CAP,1000.,dtype=float,device=D);PR=wp.zeros(CAP,dtype=float,device=D);cnt=wp.array([N],dtype=int,device=D)
def views(n):
    global x,rest,v,kd,mu,b3,bi,bf,f,nrm,rho,pr
    x,rest,v,kd,mu,b3,bi,bf,f,nrm,rho,pr=[q[:n] for q in (X0,REST,V0,KD,MU,B3,BI,BF,F_,NR,RH,PR)]
views(N)
grid=wp.HashGrid(256,256,128,device=D)
json.dump(dict(dx=dx,every=a.every,poses=[0]*int(a.ms/a.every+1),args=vars(a)),open(f'{a.out}/info.json','w'))
steps=int(round(a.ms*1e-3/dt)); nxt=0; fr=0; t=0; t0=time.time(); poses=[]
for s in range(steps+1):
    if t>=nxt-1e-9:
        kk=kd.numpy()==0; X=x.numpy()[kk]; Ve=v.numpy()[kk]; ok=X[:,2]>-.055
        np.savez(f'{a.out}/p{fr:03d}.npz',x=X[ok],v=Ve[ok].astype(np.float16),mu=mu.numpy()[kk][ok].astype(np.float16)); R,T=xf(t); poses.append(dict(t=t,R=R.tolist(),T=T.tolist()))
        rr=rho.numpy()[kk]; print(f'{fr} t={t*1e3:.1f}ms wall={time.time()-t0:.0f}s zmax={X[:,2].max():.3f} N={N/1e6:.2f}M vmax={np.linalg.norm(Ve,axis=1).max():.1f} rho99={np.percentile(rr,99):.0f}',flush=True)
        fr+=1; nxt+=a.every*1e-3
    grid.build(x,H)
    if s%25==0:
        for arr in (x,v,rest): wp.launch(gather3,N,[grid.id,arr,b3],device=D); wp.copy(arr,b3)
        wp.launch(gatheri,N,[grid.id,kd,bi],device=D); wp.copy(kd,bi); wp.launch(gatherf,N,[grid.id,mu,bf],device=D); wp.copy(mu,bf); grid.build(x,H)
        if s%25==0 and t>.004 and a.mumin<1:
            wp.launch(split,N,[grid.id,X0,V0,REST,KD,MU,H,dx,cnt,CAP,s,a.mumin,a.nmax,a.flat],device=D); N=min(int(cnt.numpy()[0]),CAP); cnt.fill_(N); views(N); grid.build(x,H)
    wp.launch(density,N,[grid.id,x,kd,rho,nrm,H,M,a.c**2,pr,mu],device=D)
    wp.launch(forces,N,[grid.id,x,v,kd,rho,nrm,pr,f,H,M,G,a.c,a.visc,mu,a.xs],device=D)
    R,T=xf(t); R1,T1=xf(t+dt)
    wp.launch(integrate,N,[x,v,f,kd,rest,dt,wp.mat33(*R.flatten()),wp.vec3(*T),wp.mat33(*R1.flatten()),wp.vec3(*T1),a.px,a.py,a.depth,a.d0,a.dk,a.foothx,a.foothy,a.dm],device=D); t+=dt
json.dump(dict(dx=dx,every=a.every,poses=poses,args=vars(a)),open(f'{a.out}/info.json','w'))
