"""S06 fluid: two-phase phase-field lattice Boltzmann (conservative Allen-Cahn + pressure-based, D3Q19, regularised) in the BLADE frame.
Blade edge = line x=XE, z=ZC along y; blade body x<XE, wedge. Drop arrives travelling -x.  units: lattice; D cells = drop diameter.
python sim.py --D 64 --We 100 --Re 800 --T 4.0 --out work/SPLIT/sim/a"""
import warp as wp, numpy as np, argparse, os, time, json, math
a=argparse.ArgumentParser()
for k,v in dict(D=64,We=100,Re=800,T=4.0,U=.04,ratio=300,half=9.0,off=.06,gap=.45,theta=60,M=.02,xi=4.0,nuair=.06,wob=.05,LX=4.6,LY=2.9,LZ=2.9,XE=3.0,dumps=110,yaw=0.0,niku=0.0,back=4.43,turb=0.05,dth=40.0,seed=3).items(): a.add_argument("--"+k,type=type(v),default=v)
a.add_argument("--out",default="work/SPLIT/sim/a"); a.add_argument("--cap",type=float,default=1.0); A=a.parse_args(); os.makedirs(A.out,exist_ok=True)
wp.init(); dev="cuda:0"
D=A.D; r8=lambda v:int(round(v/8)*8); NX,NY,NZ=r8(A.LX*D),r8(A.LY*D),r8(A.LZ*D); U=A.U; XE=A.XE*D; ZC=NZ/2; YC=NY/2
sig=U*U*D/A.We; nuL=U*D/A.Re; tauL=3*nuL; tauG=3*A.nuair; steps=int(A.T*D/U); every=max(1,steps//A.dumps)
print(f"grid {NX}x{NY}x{NZ}={NX*NY*NZ/1e6:.1f}M sigma {sig:.2e} nu {nuL:.4f} steps {steps} dump every {every}",flush=True)
json.dump({**vars(A),"NX":NX,"NY":NY,"NZ":NZ,"XEc":XE,"steps":steps,"every":every},open(A.out+"/meta.json","w"))
Q=19
E=[(0,0,0),(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1),(1,1,0),(-1,-1,0),(1,-1,0),(-1,1,0),(1,0,1),(-1,0,-1),(1,0,-1),(-1,0,1),(0,1,1),(0,-1,-1),(0,1,-1),(0,-1,1)]
Wt=[1/3]+[1/18]*6+[1/36]*12
@wp.struct
class P:
    nx:int; ny:int; nz:int
    sig:float; xi:float; beta:float; kappa:float; tauL:float; tauG:float; rG:float; wphi:float; U:float; wet:float
p=P(); p.nx,p.ny,p.nz=NX,NY,NZ; p.sig=sig; p.xi=A.xi; p.beta=12*sig/A.xi; p.kappa=1.5*sig*A.xi; p.tauL=tauL; p.tauG=tauG; p.rG=1/A.ratio; p.wphi=1/(3*A.M+.5); p.U=U; p.wet=2*math.cos(math.radians(A.theta))/A.xi
ev=wp.array(np.array(E,np.int32),dtype=wp.vec3i,device=dev); wv=wp.array(np.array(Wt,np.float32),dtype=float,device=dev)
opp=wp.array(np.array([0]+[i+1 if i%2 else i-1 for i in range(1,19)],np.int32),dtype=int,device=dev)
@wp.func
def inside(i:int,j:int,k:int,p:P): return i>=0 and j>=0 and k>=0 and i<p.nx and j<p.ny and k<p.nz
@wp.func
def gam(w:float,e:wp.vec3,u:wp.vec3):
    eu=wp.dot(e,u); return w*(3.0*eu+4.5*eu*eu-1.5*wp.dot(u,u))
@wp.func
def pullh(h:wp.array4d(dtype=float),sol:wp.array3d(dtype=wp.uint8),opp:wp.array(dtype=int),e:wp.vec3i,q:int,i:int,j:int,k:int,p:P):
    a=i-e[0]; b=j-e[1]; c=k-e[2]
    if not inside(a,b,c,p): return 0.0
    if sol[a,b,c]!=wp.uint8(0): return h[opp[q],i,j,k]
    return h[q,a,b,c]
@wp.kernel
def kphi(h:wp.array4d(dtype=float),sol:wp.array3d(dtype=wp.uint8),phi:wp.array3d(dtype=float),ev:wp.array(dtype=wp.vec3i),opp:wp.array(dtype=int),p:P):
    i,j,k=wp.tid()
    if sol[i,j,k]!=wp.uint8(0): return
    s=float(0.0)
    for q in range(19): s+=pullh(h,sol,opp,ev[q],q,i,j,k,p)
    phi[i,j,k]=s
@wp.kernel
def kstep(h0:wp.array4d(dtype=float),h1:wp.array4d(dtype=float),g0:wp.array4d(dtype=float),g1:wp.array4d(dtype=float),sol:wp.array3d(dtype=wp.uint8),sd:wp.array3d(dtype=float),wt:wp.array2d(dtype=float),phi:wp.array3d(dtype=float),
          ev:wp.array(dtype=wp.vec3i),wv:wp.array(dtype=float),opp:wp.array(dtype=int),p:P):
    i,j,k=wp.tid()
    if sol[i,j,k]!=wp.uint8(0): return
    c=phi[i,j,k]; gr=wp.vec3(0.0,0.0,0.0); lap=float(0.0); ps=float(0.0); m=wp.vec3(0.0,0.0,0.0); U0=wp.vec3(-p.U,0.0,0.0)
    Pi=wp.mat33(0.0); cc=wp.clamp(c,0.0,1.0)
    for q in range(1,19):
        e=ev[q]; ef=wp.vec3(float(e[0]),float(e[1]),float(e[2])); w=wv[q]
        a=i+e[0]; b=j+e[1]; d=k+e[2]; f=c
        if inside(a,b,d,p):
            if sol[a,b,d]!=wp.uint8(0): f=c+wt[i,j]*wp.length(ef)*cc*(1.0-cc)
            else: f=phi[a,b,d]
        gr+=ef*(3.0*w*f); lap+=6.0*w*(f-c)
    for q in range(19):
        e=ev[q]; ef=wp.vec3(float(e[0]),float(e[1]),float(e[2])); a=i-e[0]; b=j-e[1]; d=k-e[2]; gq=float(0.0)
        if not inside(a,b,d,p): gq=gam(wv[q],ef,U0)
        elif sol[a,b,d]!=wp.uint8(0):
            s1=sd[i,j,k]; s2=sd[a,b,d]; dl=wp.clamp(s1/wp.max(s1-s2,1e-4),0.02,1.0); fo=g0[opp[q],i,j,k]; ia=i+e[0]; ib=j+e[1]; ic=k+e[2]
            if dl<0.5 and inside(ia,ib,ic,p):
                if sol[ia,ib,ic]==wp.uint8(0): gq=2.0*dl*fo+(1.0-2.0*dl)*g0[opp[q],ia,ib,ic]
                else: gq=fo
            elif dl>=0.5: gq=fo/(2.0*dl)+(1.0-0.5/dl)*g0[q,i,j,k]
            else: gq=fo
        else: gq=g0[q,a,b,d]
        ps+=gq; m+=ef*gq; Pi+=wp.outer(ef,ef)*gq
    rho=p.rG+cc*(1.0-p.rG); drho=gr*(1.0-p.rG)
    mu=4.0*p.beta*c*(c-1.0)*(c-0.5)-p.kappa*lap
    tau=p.tauG+cc*(p.tauL-p.tauG); om=1.0/(tau+0.5); nu=tau/3.0
    F=gr*mu-drho*(ps/3.0)
    u=m+F*(0.5/rho)
    # non-equilibrium stress; second moment of geq = p*/3 I + u u
    I=wp.identity(n=3,dtype=float)
    N=Pi-I*(ps/3.0)-wp.outer(u,u)
    Fm=(N*drho)*(-3.0*nu*om); F=F+Fm; u=u+Fm*(0.5/rho)
    sp=wp.length(u)
    if sp>0.25: u=u*(0.25/sp)
    N=Pi-I*(ps/3.0)-wp.outer(u,u); tr=wp.trace(N)/3.0; N=(N-I*tr)*(1.0-om)
    Fr=F/rho; gl=wp.length(gr); n=wp.vec3(0.0,0.0,0.0)
    if gl>1e-7: n=gr/gl
    sh=4.0*c*(1.0-c)/p.xi
    if sh<0.0: sh=0.0
    for q in range(19):
        e=ev[q]; ef=wp.vec3(float(e[0]),float(e[1]),float(e[2])); w=wv[q]; G=gam(w,ef,u)
        Fa=3.0*w*wp.dot(ef,Fr)
        g1[q,i,j,k]=w*ps+G+0.5*Fa+4.5*w*wp.dot(ef,N*ef)
        hq=pullh(h0,sol,opp,e,q,i,j,k,p); Fh=sh*w*wp.dot(ef,n); he=c*(w+G)-0.5*Fh
        h1[q,i,j,k]=hq-(hq-he)*p.wphi+Fh
# ---- geometry + init
x=np.arange(NX,dtype=np.float32)[:,None,None]; y=np.arange(NY,dtype=np.float32)[None,:,None]; z=np.arange(NZ,dtype=np.float32)[None,None,:]
xe=XE+np.tan(math.radians(A.yaw))*(y-YC); d=xe-x                                  # distance behind the edge
h3=np.tan(math.radians(A.half))*3*D*(1-A.niku); hw=np.where(d<=3*D,np.tan(math.radians(A.half))*np.maximum(d,0)*(1-A.niku*np.clip(d/(3*D),0,1)),h3-.125*(d-3*D)); BK=A.back*D
dith=np.random.default_rng(5).random((NX,NY,1),dtype=np.float32); sol=((d>=0)&(d<=BK)&(np.abs(z-ZC)<=hw+np.where(d<3,.5,dith))).astype(np.uint8); sdf=np.where(d>-1.5,np.abs(z-ZC)-hw-.5,np.hypot(np.minimum(d,0),z-ZC)); sdf=np.maximum(sdf,d-BK-.5).astype(np.float32); sdf=np.broadcast_to(sdf,sol.shape).copy()
R=D/2; cx=XE+R+A.gap*D; X,Y,Z=(x-cx),(y-YC),(z-ZC-A.off*D); rr=np.sqrt(X*X+Y*Y+Z*Z)+1e-6
ax=(X*.35+Y*.2+Z*.91)/rr; bx=(X*.6-Y*.75-Z*.1)/rr
w=A.wob; rad=R*(1+w*(1.5*ax*ax-.5)*-1+w*.5*(1.5*bx*bx-.5)+.25*w*(2.5*ax**3-1.5*ax))
ph=(.5-.5*np.tanh(2*(rr-rad)/A.xi)).astype(np.float32)
del X,Y,Z,rr,ax,bx,rad
from scipy import ndimage as ni
rw=np.random.default_rng(A.seed+9); nz=lambda a,b:(lambda q:q/q.std())(ni.gaussian_filter(rw.normal(size=(NX,NY)),(a*D,b*D)))   # steel is never evenly clean
th=np.clip(A.theta+A.dth*(.75*nz(.16,.035)+.5*nz(.05,.05)),35,160); wtd=wp.array((2*np.cos(np.radians(th))/A.xi).astype(np.float32),dtype=float,device=dev)
sold=wp.array(sol,dtype=wp.uint8,device=dev); sdd=wp.array(sdf,dtype=float,device=dev); phi=wp.array(ph,dtype=float,device=dev)
rg=np.random.default_rng(A.seed); nm=26; kv=rg.normal(size=(nm,3)); kv/=np.linalg.norm(kv,axis=1)[:,None]; lam=D*rg.uniform(.16,.7,nm); kv*=(2*np.pi/lam)[:,None]
am=np.cross(kv,rg.normal(size=(nm,3))); am/=np.linalg.norm(am,axis=1)[:,None]; am*=(A.turb*U*np.sqrt(2/nm)*(lam/lam.mean())**.5)[:,None]
kvd=wp.array(kv.astype(np.float32),dtype=wp.vec3,device=dev); amd=wp.array(am.astype(np.float32),dtype=wp.vec3,device=dev); phs=wp.array(rg.uniform(0,6.28,nm).astype(np.float32),dtype=float,device=dev)
sh4=(19,NX,NY,NZ); h0,h1,g0,g1=[wp.zeros(sh4,dtype=float,device=dev) for _ in range(4)]
@wp.kernel
def kinit(h:wp.array4d(dtype=float),g:wp.array4d(dtype=float),phi:wp.array3d(dtype=float),ev:wp.array(dtype=wp.vec3i),wv:wp.array(dtype=float),kv:wp.array(dtype=wp.vec3),am:wp.array(dtype=wp.vec3),ps:wp.array(dtype=float),nm:int,p:P):
    q,i,j,k=wp.tid(); e=ev[q]; vv=wp.vec3(-p.U,0.0,0.0); c=phi[i,j,k]
    if c>0.001:
        for m in range(nm): vv+=am[m]*(c*wp.cos(wp.dot(kv[m],wp.vec3(float(i),float(j),float(k)))+ps[m]))
    ef=wp.vec3(float(e[0]),float(e[1]),float(e[2])); G=gam(wv[q],ef,vv); g[q,i,j,k]=G; h[q,i,j,k]=phi[i,j,k]*(wv[q]+G)
wp.launch(kinit,sh4,[h0,g0,phi,ev,wv,kvd,amd,phs,nm,p],device=dev)
np.save(A.out+"/sol.npy",sol)
@wp.kernel
def kdump(phi:wp.array3d(dtype=float),sol:wp.array3d(dtype=wp.uint8),o:wp.array3d(dtype=wp.uint8),tot:wp.array(dtype=wp.float64)):
    i,j,k=wp.tid(); f=phi[i,j,k]
    if sol[i,j,k]!=wp.uint8(0): f=0.0
    o[i,j,k]=wp.uint8(wp.clamp(f,0.0,1.0)*255.0+0.5); wp.atomic_add(tot,0,wp.float64(f))
o8=wp.zeros((NX,NY,NZ),dtype=wp.uint8,device=dev); tot=wp.zeros(1,dtype=wp.float64,device=dev); host=np.empty((NX,NY,NZ),np.uint8); hw_=wp.array(host,dtype=wp.uint8,device="cpu",copy=False)
def dump(n):
    tot.zero_(); wp.launch(kdump,(NX,NY,NZ),[phi,sold,o8,tot],device=dev); wp.copy(hw_,o8); wp.synchronize(); m=float(tot.numpy()[0])
    host.tofile(f"{A.out}/phi_{n:04d}.u8"); return m,not np.isfinite(m)
del sol,sdf,ph,dith
t=time.time(); n=0; m0=None
for s in range(steps+1):
    wp.launch(kphi,(NX,NY,NZ),[h0,sold,phi,ev,opp,p],device=dev)
    if s%every==0:
        m,bad=dump(n); m0=m0 or m
        if n%10==0 or bad: print(f"dump {n} step {s} mass {m/m0:.4f} {time.time()-t:.0f}s",flush=True)
        n+=1
        if bad: print("NAN"); break
    wp.launch(kstep,(NX,NY,NZ),[h0,h1,g0,g1,sold,sdd,wtd,phi,ev,wv,opp,p],device=dev); h0,h1=h1,h0; g0,g1=g1,g0
print("done",time.time()-t,"MLUPS",NX*NY*NZ*steps/(time.time()-t)/1e6)
