"""tabi + waraji for the LEFT foot (numpy). python foot.py SEED OUT  -> npz. Right foot = another seed, mirrored in build.py"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np, sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage import measure
seed=int(sys.argv[1]); out=sys.argv[2]; R=np.random.RandomState(seed); LITE=len(sys.argv)>3
d=np.load('work/LEGS/foot_raw.npz'); S=d['S'].astype(np.float32); lo=d['lo']; H=float(d['H']); n=np.array(S.shape)
G=np.stack(np.meshgrid(*[lo[i]+H*np.arange(n[i]) for i in range(3)],indexing='ij'),-1).astype(np.float32)
# foot frame: u heel->toe, v to the outside, w up
O=np.array([.184,.108,0.]); e1=np.array([.050,-.243,0]); e1/=np.linalg.norm(e1); e2=np.array([-e1[1],e1[0],0]); e3=np.array([0,0,1.])
def uvw(p): q=p-O; return q@e1,q@e2,p[...,2]
def P(u,v,w): return O+np.multiply.outer(np.asarray(u,float),e1)+np.multiply.outer(np.asarray(v,float),e2)+np.multiply.outer(np.asarray(w,float),e3)
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
class Noise:
    def __init__(s,k,f,oct=3): s.d=k.normal(size=(oct*5,3)); s.d/=np.linalg.norm(s.d,axis=1)[:,None]; s.f=f*2**(np.repeat(np.arange(oct),5))*k.uniform(.7,1.3,oct*5); s.p=k.uniform(0,6.28,oct*5); s.a=.5**np.repeat(np.arange(oct),5)
    def __call__(s,p):
        o=0
        for d,f,q,a in zip(s.d,s.f,s.p,s.a): o=o+a*np.sin((p@d.astype(np.float32))*f+q)
        return o/2.2
# --- sock solid: big toe pouch + other toes pouch
sp0=np.array([.2325,-.093]); sp1=np.array([.2435,-.127]); sd=(sp1-sp0)/np.linalg.norm(sp1-sp0); sn=np.array([-sd[1],sd[0]])   # sn -> outside (+x)
rel=G[...,:2]-sp0; along=rel@sd.astype(np.float32); side=rel@sn.astype(np.float32)
sdf=lambda m:(nd.distance_transform_edt(~m)-nd.distance_transform_edt(m)).astype(np.float32)*H
def close(m,r): a=sdf(m); m2=a<r; b=sdf(~m2); return ~(b<r)      # dilate then erode
ins=S<0
A=close(ins&~((along>-.002)&(side>-.0005)),.004); B=close(ins&~((along>-.002)&(side<.0005)),.019)
sA=nd.gaussian_filter(sdf(A),1.6); sB=nd.gaussian_filter(sdf(B),2.6)
U,V,W=uvw(G); U=U.astype(np.float32); V=V.astype(np.float32); W=W.astype(np.float32)
off=.0032+.0035*ss(.075,.13,W)+.002*ss(.10,.17,W)      # looser up the ankle
k=.0025; h=np.clip(.5+.5*(sB-sA)/k,0,1); F=sB*(1-h)+sA*h-k*h*(1-h)-off
# keep the slit between the toes open
slit=np.where(along>.002,np.abs(side)-.0011-.0006*ss(0,.03,along),1.); F=np.maximum(F,-slit+0*F)*(along>-.004)+F*(along<=-.004)
# flat, soft sole
F=np.maximum(F,-(W+.0018)); 
n1=Noise(R,45,3); n2=Noise(R,160,2); n3=Noise(R,420,2)
N1=n1(G); N2=n2(G)
base=F.copy()
# --- soaked cotton: bunched rings at the ankle, tension folds on the instep, small puckers
ctr=np.array([.180,.052]); th=np.arctan2(V-.0,U-.056)       # 0 = front
band=ss(.066,.086,W+.10*np.clip(.056-U,0,.05))*1.0
z2=W-.30*np.clip(U-.056,-.02,.05)+.006*N1
ph=z2/.0150+.30*N1+.07*N2+.55*np.cos(th*1+1.2)+.25*np.sin(2*th+seed)
ridge=np.abs(np.sin(np.pi*ph))**.8; amp=.0036*band*np.clip(.55+.75*N2+.35*N1,.05,1.25)*(.65+.45*np.cos(th))
F-=amp*(ridge-.45)
ins_=ss(.055,.10,U)*ss(.21,.15,U)*ss(.02,.045,W)
q=(U*.8+np.abs(V-.004)*.9)/.021+.45*N1; F-=.0011*ins_*(np.abs(np.sin(np.pi*q))**1.5-.4)
F-=.0011*N1*ss(.012,.03,W)+.00045*N2
tf=ss(.19,.205,U)*ss(.0,.01,W); F-=.0009*tf*np.abs(np.sin(np.pi*(V/.006+.6*N1)))*ss(.03,.012,W)      # gathers round the toe cap
def crease(f,k): q=Noise(k,f,1)(G+.0035*np.stack([N2,N1,-N2],-1).astype(np.float32)); return 1-np.abs(q)*1.6
cr=.00115*ss(.62,1.,crease(75,R))+.0009*ss(.62,1.,crease(120,R))+.0006*ss(.6,1.,crease(210,R))+.0004*ss(.6,1.,crease(330,R)); F-=cr*(.45+.55*ss(.03,.07,W)+.5*tf)
# --- seams: centre seam from the split up the instep, foxing line above the sole, back seam
vs=np.interp(U,[.0,.05,.10,.15,.19,.25],[0,-.002,-.004,.000,.0045,.0045]).astype(np.float32)
top=ss(.04,.055,U)*ss(.018,.035,W); seam=np.abs(V-vs); F-=.0011*np.exp(-(seam/.0016)**2)*top*(along<0)
sw=.0135+.0015*N1; F-=.0009*np.exp(-((W-sw)/.0013)**2)
F-=.0010*np.exp(-(V/.0016)**2)*(U<.02)*ss(.02,.03,W)
def fs(F,p): return nd.map_coordinates(F,((p-lo)/H).T,order=1,mode='nearest')
def grad(F,p,e=.002): return nz(np.stack([fs(F,p+np.eye(3)[i]*e)-fs(F,p-np.eye(3)[i]*e) for i in range(3)],-1))
def proj(F,p,r,it=12):
    p=np.array(p,float)
    for _ in range(it): p=p-grad(F,p)*np.clip(fs(F,p)-r,-.004,.004)[:,None]
    return p
def resam(p,step=None,m=None):
    p=np.asarray(p,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; m=m or max(4,int(s[-1]/step)+1); t=np.linspace(0,s[-1],m); return np.stack([np.interp(t,s,p[:,i]) for i in range(3)],1)
FS=nd.gaussian_filter(base,1.5)         # cords ride on the unwrinkled sock
def wrap(way,r,it=260,step=.003,pin=None):
    """tight cord through way points, lying on the sock"""
    way=np.asarray(way,float); s=[0]; pts=[way[0][None]]
    for a,b in zip(way[:-1],way[1:]): m=max(3,int(np.linalg.norm(b-a)/step)); pts.append(a+(b-a)*(np.arange(1,m+1)/m)[:,None]); s.append(s[-1]+m)
    p=np.concatenate(pts); fix=np.zeros(len(p),bool); fix[np.array(s) if pin is None else np.array(s)[pin]]=True; tgt=p.copy()
    for i in range(it):
        q=p.copy(); q[1:-1]=.5*p[1:-1]+.25*(p[:-2]+p[2:]); q[fix]=tgt[fix]; f=fs(FS,q); g=grad(FS,q); q=q+g*np.clip(r-f,0,.004)[:,None]; p=q
        if i==it//2: tgt=p.copy()
    p=nd.gaussian_filter1d(p,1.2,axis=0,mode='nearest'); f=fs(FS,p); p=p+grad(FS,p)*np.clip(r*.9-f,0,.01)[:,None]; return p
# ---------------------------------------------------------------- straw tubes
if LITE: print('lite')
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.r=[];s.w=[];s.n=0
    def tubes(s,C,rad,k=5,flat=1.,up=None,rnd=None,wear=0.,roll=None):
        """C (S,N,3), rad (S,N)"""
        C=np.asarray(C,float); m,N=C.shape[:2]; rad=np.broadcast_to(rad,(m,N)); T=nz(np.gradient(C,axis=1))
        u=np.broadcast_to(np.array([.31,.17,.93]) if up is None else up,C.shape); a=nz(np.cross(T,u)); b=np.cross(T,a)
        an=np.arange(k)/k*2*np.pi; an=an[None,None]+(0 if roll is None else np.broadcast_to(roll,(m,N))[...,None])
        V=C[:,:,None]+a[:,:,None]*(np.cos(an)*rad[...,None])[...,None]+b[:,:,None]*(np.sin(an)*rad[...,None]*flat)[...,None]
        i=np.arange(m*N*k).reshape(m,N,k); j=np.roll(i,-1,2); s.f.append(np.stack([i[:,:-1],i[:,1:],j[:,1:],j[:,:-1]],-1).reshape(-1,4)+s.n)
        L=np.cumsum(np.r_['1',np.zeros((m,1)),np.linalg.norm(np.diff(C,axis=1),axis=2)],1); s.v.append(V.reshape(-1,3))
        s.uv.append(np.stack(np.broadcast_arrays((np.arange(k)/k)[None,None],L[...,None]),-1).reshape(-1,2))
        rnd=R.rand(m) if rnd is None else rnd; s.r.append(np.broadcast_to(np.asarray(rnd)[:,None,None],(m,N,k)).reshape(-1)); s.w.append(np.broadcast_to(np.asarray(wear,float),(m,N))[...,None].repeat(k,2).reshape(-1)); s.n+=m*N*k
    def get(s): return dict(v=np.concatenate(s.v).astype('f'),f=np.concatenate(s.f).astype('i'),uv=np.concatenate(s.uv).astype('f'),r=np.concatenate(s.r).astype('f'),w=np.concatenate(s.w).astype('f'))
def frames(p):
    T=nz(np.gradient(p,axis=0)); a=np.cross(T[0],[.3,.2,.9]); a/=np.linalg.norm(a); A=[a]
    for t in T[1:]: a=a-t*a.dot(t); a/=np.linalg.norm(a); A.append(a)
    A=np.array(A); return T,A,np.cross(T,A)
def w1(x,s,f): return (np.sin(x*f+s)+.6*np.sin(x*f*2.3+s*1.7)+.4*np.sin(x*f*4.7+s*2.9))/1.6
M=Mesh(); CP=[]
def fuzz(p,A,B,T,r,num,L=(.006,.022),stiff=1.):
    i=R.randint(1,len(p)-1,num); a=R.uniform(0,6.28,num); o=A[i]*np.cos(a)[:,None]+B[i]*np.sin(a)[:,None]; sg=np.where(R.rand(num)<.5,1,-1)[:,None]
    dr=nz(T[i]*sg*R.uniform(.9,2.4,(num,1))+o*R.uniform(.12,.8,(num,1))); l=R.uniform(*L,num)*R.rand(num)**.5; t=np.linspace(0,1,7)
    c=p[i][:,None]+(o*r*.8)[:,None]+dr[:,None]*(l[:,None]*t)[...,None]+(o*R.normal(-.1,.5,(num,1))+np.cross(T[i],o)*R.normal(0,.5,(num,1))+np.array([0,0,-1])*R.uniform(.1,.6,(num,1)))[:,None]*(l[:,None]*t*t)[...,None]
    M.tubes(c,R.uniform(.0002,.00085,num)[:,None]*np.linspace(1,.45,7)[None],k=4,flat=.4,wear=1.)
def rope(path,r=.0042,plies=2,straws=14,pitch=.024,seedr=0,frayend=(0,0),fz=60,step=.0015):
    if LITE: straws=max(5,straws//2); step*=1.8; fz*=.35
    p=resam(path,step); N=len(p); T,A,B=frames(p); s=np.arange(N)*step; CP.append((p[::3],np.full(len(p[::3]),r))); ph0=R.uniform(0,6.28)
    a0=2*np.pi*(s+.003*w1(s,R.rand()*9,60))/pitch+ph0; env=np.ones(N); 
    for q in range(plies):
        a=a0+q*2*np.pi/plies; thick=1+.10*w1(s,R.rand()*20,45)+.06*w1(s,R.rand()*20,170); o=A*np.cos(a)[:,None]+B*np.sin(a)[:,None]; pc=p+o*(r*.50)*thick[:,None]
        o2=np.cross(T,o); M.tubes(pc[None],(r*.40*thick)[None],k=7,rnd=np.array([.12]))
        j=np.arange(straws); b=j[:,None]*2*np.pi/straws+R.normal(0,.22,straws)[:,None]-a0[None]*1.55+.6*np.array([w1(s,R.rand()*30,35) for _ in j])
        rr=r*(.45+.09*np.array([w1(s,R.rand()*30,90) for _ in j])+R.normal(0,.05,straws)[:,None])*thick[None]
        off=o[None]*np.cos(b)[...,None]+o2[None]*np.sin(b)[...,None]; c=pc[None]+off*rr[...,None]
        rad=r*R.uniform(.11,.25,straws)[:,None]*(1+.18*np.array([w1(s,R.rand()*30,130) for _ in j]))
        # broken straws
        for z in j:
            if R.rand()<min(.9,N*step*2.2):
                e=R.randint(5,max(6,N-5)); lift=np.exp(-((np.arange(N)-e)/7.)**2); c[z]+=off[z]*(lift*r*R.uniform(.3,1.4))[:,None]; rad[z,max(0,e-1):e+3]*=.05
        M.tubes(c,rad*(1.45 if LITE else 1),k=4 if not LITE else 3,flat=.42,up=off)
    fuzz(p,A,B,T,r,int(fz*N*step/.1))
    for e,L in zip((0,-1),frayend):
        if L:
            dirn=T[e]*(-1 if e==0 else 1); m=26; t=np.linspace(0,1,9); a=R.uniform(0,6.28,m); o=A[e]*np.cos(a)[:,None]+B[e]*np.sin(a)[:,None]; l=L*R.uniform(.35,1.1,m)
            c=p[e]+(o*r*R.uniform(.2,.9,(m,1)))[:,None]+(dirn+o*R.uniform(0,.5,(m,1))+R.normal(0,.1,(m,3)))[:,None]*(l[:,None]*t)[...,None]+np.array([0,0,-1])*(l[:,None]*t*t*R.uniform(.1,.6,(m,1)))[...,None]
            M.tubes(c,R.uniform(.0004,.0010,m)[:,None]*np.linspace(1,.6,9)[None],k=4,flat=.45,wear=.6)
# ---------------------------------------------------------------- woven sole
zt=-.0022; zb=-.0135; zc=(zt+zb)/2
us=np.array([-.006,.0,.02,.05,.08,.12,.15,.18,.205,.222]); vin=np.array([-.016,-.022,-.030,-.031,-.030,-.034,-.038,-.037,-.028,-.012]); vou=np.array([.016,.023,.032,.034,.037,.042,.044,.040,.030,.014])
warps=np.array([-.62,-.22,.22,.62]); ncourse=44; uc=np.linspace(us[0]+.002,us[-1]-.002,ncourse)+R.normal(0,.0004,ncourse); Ns=52 if not LITE else 26
for i,u in enumerate(uc):
    a=np.interp(u,us,vin)*R.uniform(.97,1.03); b=np.interp(u,us,vou)*R.uniform(.97,1.03); t=np.linspace(-1,1,Ns); v=(a+b)/2+(b-a)/2*t
    x=t*1.0; wv=np.cos(np.pi*(x+.62)/.42)*(1 if i%2 else -1)*.0014*(np.abs(t)<.92); m=15 if not LITE else 8; tw=R.uniform(.02,.032); an=np.arange(m)*2*np.pi/m
    a2=an[:,None]+2*np.pi*v[None]/tw*(1 if i%2 else -1)+.4*np.array([w1(v,R.rand()*30,120) for _ in range(m)]); fl=.0032*(1+.12*np.array([w1(v,R.rand()*30,150) for _ in range(m)])); hh=.0044
    uu=u+.0011*w1(v,R.rand()*9,50)+np.cos(a2)*fl+.004*(1-t**2)*(-.5); ww=zc+wv+np.sin(a2)*hh*(1-.25*np.abs(t)**4); c=P(uu,np.broadcast_to(v,uu.shape),ww)
    M.tubes(c,R.uniform(.0006,.0013,m)[:,None]*(1.6 if LITE else 1)*np.ones(Ns)[None],k=3 if LITE else 4,flat=.6,up=P(np.cos(a2),0*a2,np.sin(a2))-O)
    M.tubes(P(u+.0011*w1(v,1,50),v,zc+wv)[None],np.full((1,Ns),.0034),k=6,rnd=np.array([.1]))
# edge: outer warp wound with straw
lp=np.concatenate([np.stack([us,vou],1),np.stack([us,vin],1)[::-1]]); lp=np.r_[lp,lp[:1]]; ed=resam(P(lp[:,0],lp[:,1],zc+.0015),.0015); ed=nd.gaussian_filter1d(ed,5,axis=0,mode='wrap'); NE=len(ed); T,A,B=frames(ed); sE=np.arange(NE)*.0015
re=.0058*(1+.12*w1(sE,3+seed,70)); M.tubes(ed[None],(re*.8)[None],k=8,rnd=np.array([.12])); CP.append((ed[::2],np.full(len(ed[::2]),.0058)))
upv=np.array([0,0,1.]); sdv=nz(np.cross(T,upv)); nw=int(sE[-1]/(.0027 if LITE else .00165))
for z in range(nw):
    s0=(z+R.uniform(-.4,.4))*sE[-1]/nw; turns=R.uniform(.8,1.5); m=int((13 if LITE else 26)*turns); t=np.linspace(0,1,m); s=s0+(t-.5)*R.uniform(.007,.013)*turns; ii=np.clip(s/.0015,0,NE-1.01); k0=ii.astype(int); fr=(ii-k0)[:,None]
    c=ed[k0]*(1-fr)+ed[k0+1]*fr; a=2*np.pi*turns*t+R.uniform(0,6.28); o=sdv[k0]*np.cos(a)[:,None]+upv*np.sin(a)[:,None]; rad=np.interp(ii,np.arange(NE),re)*(1+R.normal(0,.05)); M.tubes((c+o*rad[:,None])[None],np.full((1,m),R.uniform(.0006,.0014)*(1.5 if LITE else 1)),k=3 if LITE else 4,flat=.6,up=o[None])
fuzz(ed,sdv,np.broadcast_to(upv,ed.shape),T,.006,110,L=(.004,.013))
# ---------------------------------------------------------------- cords
rc=.0041
def surf(u,v,w,r=rc): return proj(FS,P([u],[v],[w]),r)[0]
E=lambda u,s:P(u,np.interp(u,us,vou if s>0 else vin),zc+.003)
toe0=np.array([*(sp0+sd*.010),-.004]); top0=np.array([*(sp0+sd*.002),.043])
LOOP=[]
for s in (1,-1):
    l1=surf(.150,.047*s,.020) ; l2=surf(.082,.040*s,.026); hl=surf(.016,.034*s,.040); LOOP.append((l1,l2,hl))
def loop(a,top,s,r=.0036):
    # small straw loop rising from the edge of the sole round the cord
    x=nz(P(1.,0,0)-O); o=grad(FS,top[None])[0]; e0=a-x*.007; e1_=a+x*.007
    c=[e0+[0,0,-.004],e0*.6+top*.4+o*.002,top-x*.004+o*.0075+[0,0,.002],top+o*.004+[0,0,.0085],top+x*.004+o*.0075+[0,0,.002],e1_*.6+top*.4+o*.002,e1_+[0,0,-.004]]
    c=resam(np.array(c),.002); c=nd.gaussian_filter1d(c,2,axis=0,mode='nearest'); f=fs(FS,c); c=c+grad(FS,c)*np.clip(r-f,0,.01)[:,None]; rope(c,r,2,11,.018,fz=60)
for (l1,l2,hl),s in zip(LOOP,(1,-1)):
    loop(E(.150,s),l1,s); loop(E(.082,s),l2,s)
    # toe -> loop1 -> loop2 -> heel loop
    tp=surf(*[float(x) for x in uvw(np.array([*(sp0-sd*.004+sn*.003*s),.05]))],rc*.8); p=wrap([tp,surf(.170,.026*s,.040),l1,l2,hl],rc); b0=toe0+np.array([*(sn*.0022*s),-.006]); b1=np.array([*(sp0+sd*.007+sn*.0022*s),.022]); b2=np.array([*(sp0+sd*.0035+sn*.0026*s),.040])
    q=np.concatenate([resam([b0,b1,b2,tp+[0,0,.0005]],.003)[:-1],p]); k1=14; q[:k1+8]=nd.gaussian_filter1d(q,2.2,axis=0,mode='nearest')[:k1+8]; p=q; print('toe',s,np.round(np.stack(uvw(p[:34:3]),1),3).tolist()); rope(p,rc,2,14,.024,fz=80)
    # heel loop from the back of the sole
    he=[P(.012,.024*s,zc),surf(.010,.026*s,.020),hl+[0,0,.004]]; rope(wrap(he,rc),.0040,2,12,.022,fz=50)
    # heel loop -> over the instep to the other side
    x=[hl,surf(.045,.030*s,.062),surf(.074,.004*s,.082,rc*(1.0 if s>0 else 2.6)),surf(.060,-.026*s,.074,rc),surf(.030,-.036*s,.062,rc),surf(.004,-.018*s,.070,rc),surf(-.004,.0,.074,rc*(1 if s>0 else 2.4)),surf(.006,.022*s,.078,rc),surf(.045,.036*s,.090,rc*1.2),surf(.082,.012*s,.090,rc*1.5)]
    p=wrap(x,rc); rope(p,rc,2,14,.024,fz=80); END=p[-1]
# back strap behind the heel
rope(wrap([LOOP[0][2],surf(-.004,.012,.046),surf(-.004,-.012,.046),LOOP[1][2]],rc),rc,2,14,.024,fz=50)
# knot on the front of the ankle + tails
kc=surf(.084,.004,.090,.006); nk=grad(FS,kc[None])[0]; tx=nz(np.cross([0,0,1.],nk)); ty=np.cross(nk,tx); t=np.linspace(0,2*np.pi,90)
kn=kc+np.multiply.outer((np.sin(t)+2*np.sin(2*t))*.0040,tx)+np.multiply.outer((np.cos(t)-2*np.cos(2*t))*.0034,ty)+np.multiply.outer(.004+np.sin(3*t)*.0036,nk); rope(kn,.0038,2,12,.021,fz=80)
for s,L in ((1,.085),(-1,.062)):
    q=[kc+nk*.004,kc+tx*s*.014+nk*.006+ty*.003,kc+tx*s*.026+nk*.006-ty*L*.35,kc+tx*s*.030+nk*.004-ty*L*.75,kc+tx*s*(.026+R.uniform(0,.01))+nk*.003-ty*L]
    q=resam(np.array(q),.002); q=nd.gaussian_filter1d(q,4,axis=0,mode='nearest')
    for _ in range(8): q=q+grad(FS,q)*np.clip(rc-fs(FS,q),0,.004)[:,None]
    rope(nd.gaussian_filter1d(q,2,axis=0,mode='nearest'),rc,2,14,.026,frayend=(0,.026),fz=110)
straw=M.get()
# --- cords bite into the wet sock; the cloth puffs up beside them
cp=np.concatenate([a for a,_ in CP]); tr=cKDTree(cp); near=np.abs(F)<.012; dd=np.full(F.shape,1.,np.float32); dd[near]=tr.query(G[near],distance_upper_bound=.03)[0]; dd=np.minimum(dd,.05)
F+=.0030*np.exp(-(dd/.0055)**2)-.0016*np.exp(-((dd-.0105)/.0042)**2)
F=nd.gaussian_filter(F,.45)
if LITE: F=F[::2,::2,::2]; G=G[::2,::2,::2]; H*=2; FS=FS[::2,::2,::2]
F=np.maximum(F,(G[...,2]-.215))      # open top, hidden under the shin guard
v,f,_,_=measure.marching_cubes(F[:,:,:],0.,spacing=(H,)*3); v=v+lo; f=f[:,::-1] if False else f
# attributes: seams, cavity
p=v; u_,v_,w_=uvw(p); g=lambda A:nd.map_coordinates(A,((p-lo)/H).T,order=1)
cav=g(nd.gaussian_filter(F,1.75 if LITE else 3.5))/.002
print('sock',len(v),len(f),'straw',len(straw['v']),len(straw['f']))
# stitches along the centre seam and the sole line
st=[]
def stitch_line(pp,off,step=.0042,l=.0027):
    pp=proj(FS,pp,.0002); pp=nd.gaussian_filter1d(resam(pp,.0007),6,axis=0,mode='nearest'); pp=proj(F,pp,.0002); T=nz(np.gradient(pp,axis=0)); gr=grad(F,pp); sd_=np.cross(T,gr)*off; k=int(step/.0007); m=int(l/.0007)
    return [np.array(proj(F,pp[i:i+m+1]+sd_[i:i+m+1],0.)+gr[i:i+m+1]*(np.sin(np.linspace(0,np.pi,m+1))*.00035-.0001)[:,None]) for i in range(0,len(pp)-m-2,k)]
uu=np.linspace(.075,.150,90); cl=P(uu,np.interp(uu,[.0,.05,.10,.15,.19,.25],[0,-.002,-.004,0,.0045,.0045]),.045+.0*uu); cl[:,2]=np.interp(uu,[.075,.1,.15,.19],[.09,.075,.052,.043])
for o in (.0022,-.0022): st+=stitch_line(cl,o)
for s,vv in ((1,vou),(-1,vin)):
    a=np.linspace(.0,.2,160); st+=stitch_line(P(a,np.interp(a,us,vv)*1.05,.0165+0*a),0,.0046,.0029)
m=max(len(s) for s in st); st=np.array([resam(s,m=6) for s in st]); M2=Mesh(); M2.tubes(st,np.full(st.shape[:2],.00033),k=5); stc=M2.get()
np.savez(out,tv=v.astype('f'),tf=f.astype('i'),cav=cav.astype('f'),cord=tr.query(v)[0].astype('f'),**{'s_'+k:x for k,x in straw.items()},**{'t_'+k:x for k,x in stc.items()})
