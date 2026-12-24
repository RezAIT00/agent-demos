"""venv python: SDF + guide sim + strands.  sim.py POSE [n_strands]  -> work/HAIR/mane_<POSE>.npz (rest head space)"""
import numpy as np, sys, time, os
from scipy import ndimage as ndi
R=os.path.dirname(os.path.abspath(__file__)); t00=time.time()
pose=sys.argv[1]; NS=int(sys.argv[2]) if len(sys.argv)>2 else 44000
rng=np.random.default_rng({'STANCE':3,'CLASH':3,'AFTER':3}.get(pose,3))
d=np.load(f'{R}/col_{pose}.npz',allow_pickle=True); V,T,F=d['V'].astype('f8'),d['T'],d['F'].astype('f8'); Fi=np.linalg.inv(F)
rest=lambda p:(p@Fi[:3,:3].T+Fi[:3,3]); world=lambda p:(p@F[:3,:3].T+F[:3,3]); rdir=lambda v:v@F[:3,:3].T
C0=np.array([0,-0.045,1.685])         # bowl centre, rest space
def sample_tris(V,T,h=.0025):
    a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]]; A=.5*np.linalg.norm(np.cross(b-a,c-a),axis=1); n=np.maximum(1,np.ceil(A/h**2*1.5)).astype(int)
    i=np.repeat(np.arange(len(T)),n); r=rng.random((len(i),2)); s=np.sqrt(r[:,:1]); u,v,w=1-s,s*(1-r[:,1:]),s*r[:,1:]
    return a[i]*u+b[i]*v+c[i]*w
import hashlib
hh=hashlib.md5(V.astype('f4').tobytes()+d['PP'].tobytes()+open(__file__,'rb').read(200)+b'2').hexdigest()[:10]; cf=f'{R}/sdf_{pose}_{hh}.npz'
H=.006
if os.path.exists(cf): z=np.load(cf); S,Gx,lo=z['S'],z['G'],z['lo']
else:
    c=world(C0[None])[0]; lo=c+[-.55,-.55,-.85]; hi=c+[.55,.55,.45]; H=.006
    m=((V>lo)&(V<hi)).all(1); keep=m[T].any(1); pts=np.concatenate([sample_tris(V,T[keep]),d['PP'].astype('f8')])
    if not d['kabuto']:   # stand-in helmet
        q=rng.normal(size=(300000,3)); q/=np.linalg.norm(q,axis=1)[:,None]; q=q[q[:,2]>-.15]; pts=np.concatenate([pts,world(C0+q*[.108,.126,.123])])
        ph=rng.uniform(-1.95,1.95,300000); s=rng.random(300000); r=.115+.095*s; pts=np.concatenate([pts,world(np.stack([np.sin(ph)*r*.97,np.cos(ph)*r*1.05-.045,1.68-.17*s],1))])
    sh=np.ceil((hi-lo)/H).astype(int); g=np.zeros(sh,bool); ix=((pts-lo)/H).astype(int); ok=((ix>=0)&(ix<sh)).all(1); g[tuple(ix[ok].T)]=True
    g=ndi.binary_closing(g,iterations=2); g=ndi.binary_fill_holes(g)
    for ax in (0,1):    # fill per slice: closed rings = solid
        g=np.stack([ndi.binary_fill_holes(x) for x in np.moveaxis(g,ax,0)],0) if ax==0 else g
    S=(ndi.distance_transform_edt(~g)-ndi.distance_transform_edt(g)).astype('f4')*H; S=ndi.gaussian_filter(S,1.0)
    Gx=np.stack(np.gradient(S,H),0).astype('f4')
    np.savez(cf,S=S,G=Gx,lo=lo)
Gv=np.moveaxis(Gx,0,-1).copy(); Gv/=np.linalg.norm(Gv,axis=3,keepdims=True)+1e-6; hiI=np.array(S.shape)-2
def samp(p):
    q=np.clip((p-lo)/H-.5,0,hiI-.001); i=q.astype('i4'); f=(q-i).astype('f4'); x,y,z=i[...,0],i[...,1],i[...,2]; u,v,w=f[...,0],f[...,1],f[...,2]
    c0=(S[x,y,z]*(1-w)+S[x,y,z+1]*w)*(1-v)+(S[x,y+1,z]*(1-w)+S[x,y+1,z+1]*w)*v; c1=(S[x+1,y,z]*(1-w)+S[x+1,y,z+1]*w)*(1-v)+(S[x+1,y+1,z]*(1-w)+S[x+1,y+1,z+1]*w)*v
    j=(q+.5).astype('i4'); return c0*(1-u)+c1*u,Gv[j[...,0],j[...,1],j[...,2]]
print('sdf',S.shape,round(time.time()-t00,1))
# ---- guide roots on the bowl, by marching inwards along directions (rest space)
NG=620; dirs=[]
while len(dirs)<NG:
    u=rng.normal(size=3); u/=np.linalg.norm(u)
    th=np.degrees(np.arccos(u[2])); ph=np.degrees(np.arctan2(abs(u[0]),-u[1]))   # ph 0=front 180=back
    if th>82 or u[1]<.17+.10*rng.random()-.12*(th>45): continue
    if dirs and np.min(np.linalg.norm(np.array(dirs)-u,axis=1))<.038: 
        if rng.random()<.985: continue
    dirs.append(u)
dirs=np.array(dirs); p=C0+dirs*.32
# start inside the horns/crest shadow: march from outside but ignore horns by capping radius
rad=np.full(NG,.20)
for _ in range(60):
    s,_n=samp(world(C0+dirs*rad[:,None])); rad-=np.clip(s-.001,-.004,.02)*.8
BW=d['BW'].astype('f8')
if len(BW):
    bd=BW-C0; br=np.linalg.norm(bd,axis=1); bd/=br[:,None]; from scipy.spatial import cKDTree; kt=cKDTree(bd)
    for i,l in enumerate(kt.query_ball_point(dirs,.035)): rad[i]=np.percentile(br[l],90)-.001 if l else .11
rad=np.clip(rad,.08,.185); root=C0+dirs*rad[:,None]
side=np.sign(root[:,0]+rng.normal(size=NG)*.006); side[side==0]=1
L=rng.uniform(.50,.64,NG)*np.where(np.degrees(np.arccos(dirs[:,2]))>60,.88,1)
NP=26; seg=L/(NP-1)
top=1-np.arccos(dirs[:,2])/np.radians(90); marg=.003+.022*np.clip(top,0,1)*rng.uniform(.3,1,NG)+rng.uniform(0,.006,NG)
# initial layout: walk along the surface, away from the parting and down
X=np.empty((NG,NP,3)); X[:,0]=world(root)
back=np.clip((root[:,1]-C0[1]-.03)/.09,-1,1)
flow=np.stack([side*(1.0-.75*np.clip(back,0,1)*np.exp(-np.abs(root[:,0])/.05)),.12+1.0*np.clip(back,-.1,1),np.full(NG,-.9)],1); flow+=rng.normal(size=flow.shape)*.13
dw=rdir(flow); down=np.array([0,0,-1.])
for i in range(1,NP):
    pp=X[:,i-1]; s,n=samp(pp); v=dw*max(0,1-i/12)+down*(.25+i/12); v=v-n*np.minimum(0,(v*n).sum(1))[:,None]*(s<marg+.01)[:,None]; v/=np.linalg.norm(v,axis=1)[:,None]
    q=pp+v*seg[:,None]; s,n=samp(q); X[:,i]=q+n*np.maximum(0,marg*min(1,i/3)-s)[:,None]
w0=X[:,1].copy()
W_=np.ones(NP); W_[0]=0; W_[1]=.15
def solve(Q,it):    # exact inextensible chain: Newton on tridiagonal constraint system
    n=NP-1
    for _ in range(it):
        d_=Q[:,1:]-Q[:,:-1]; l_=np.sqrt((d_*d_).sum(2))+1e-9; d_/=l_[...,None]; C=np.clip(l_-seg[:,None],-.02,.02); od=-(d_[:,1:]*d_[:,:-1]).sum(2)*W_[1:-1]
        cp=np.empty((len(Q),n)); dp_=np.empty((len(Q),n)); den=W_[0]+W_[1]+1e-6
        cp[:,0]=od[:,0]/den; dp_[:,0]=C[:,0]/den
        for i in range(1,n):
            m_=W_[i]+W_[i+1]+1e-6-od[:,i-1]*cp[:,i-1]
            if i<n-1: cp[:,i]=od[:,i]/m_
            dp_[:,i]=(C[:,i]-od[:,i-1]*dp_[:,i-1])/m_
        la=dp_
        for i in range(n-2,-1,-1): la[:,i]=dp_[:,i]-cp[:,i]*la[:,i+1]
        f_=d_*la[...,None]; Q[:,:-1]+=f_*W_[:-1,None]; Q[:,1:]-=f_*W_[1:,None]
gr=rest(X[:,0])-C0; _r=np.random.default_rng(8)
gf=np.zeros((NG,3))
for _k in range(5): _w=_r.normal(size=3)*28; gf+=np.sin(gr@_w+_r.uniform(0,6.28))[:,None]*_r.normal(size=3)*.5
gf+=_r.normal(size=(NG,3))*.55
def simulate(X,acc,wind,T_,dt=1/360,damp=.6,drag=1.2,snap=(),bend=.006,fric=.25,tf=0.):
    """X in posed-world coords (colliders fixed). acc(t)=pseudo acceleration incl gravity, wind(t)=air velocity in this frame"""
    X=X.copy(); Pp=X.copy(); out=[]; snap=list(snap); drv=np.linspace(.6,1.6,NP)[None,:,None]*rng.uniform(.7,1.3,(NG,1,1)); n=int(round(T_/dt)); bw=(bend*np.interp(np.arange(NP-2),[0,2,6,NP],[8,3,1,.4]))[None,:,None]; mg=marg[:,None]*np.minimum(1,np.arange(NP)/3)[None]
    for k in range(n):
        t=k*dt; Vv=(X-Pp)/dt; a=acc(t)[None,None]+gf[:,None]*tf+ (wind(t)[None,None]-Vv)*drag*drv - Vv*damp
        Q=X+Vv*dt+a*dt*dt; Q[:,0]=X[:,0]; 
        e=Q[:,1:-1]*2-Q[:,:-2]; Q[:,2:]+=(e-Q[:,2:])*bw
        Q[:,0]=X[:,0]; solve(Q,3)
        s,nn=samp(Q); pen=np.maximum(0,mg-s); pen[:,0]=0; Q+=nn*pen[...,None]
        hit=(pen>0)[...,None]; Pq=X+(Q-X)*0; mv=Q-X; tang=mv-nn*(mv*nn).sum(2,keepdims=True)
        Pp=np.where(hit,Q-(tang*(1-fric)),X); X=Q
        Q2=X.copy(); solve(X,2); Pp+=(X-Q2)
        while snap and t+dt>=snap[0]-1e-6: out.append(X.copy()); snap.pop(0)
    return X,out
G=np.array([0,0,-9.81]); fwd=F[:3,:3]@np.array([0,-1.,0]); fwd[2]=0; fwd/=np.linalg.norm(fwd); lat=np.cross([0,0,1],fwd)
Z=np.zeros(3)
X,_=simulate(X,lambda t:G,lambda t:Z,1.6,dt=1/240,damp=5,drag=2,tf=.9)
print('settled',round(time.time()-t00,1))
if pose in('STANCE','REST'):
    w=lambda t:fwd*-.5*np.sin(3*t)+lat*(.5+.5*np.sin(2.1*t+1))
    X,_=simulate(X,lambda t:G,w,.6,drag=1.6,tf=.9); TS=np.linspace(.01,.5,5); X,K=simulate(X,lambda t:G,lambda t:w(t+.6),.51,drag=1.6,snap=TS,tf=.9)
elif pose=='CLASH':
    up=np.array([0,0,1.])
    def acc(t):
        if t<.24: return G*.7-fwd*34+up*4*(t<.10)+lat*9*np.sin(t*21)
        if t<.31: return G+fwd*20+up*9-lat*14
        return G*.8-lat*4
    def w(t): return -fwd*(4.5 if t<.24 else max(0,4.5-(t-.24)*40))
    X,_=simulate(X,acc,w,.300,damp=.2,drag=.9,bend=.003,tf=7); TS=np.linspace(.0,.110,7)+.003
    X,K=simulate(X,lambda t:acc(t+.300),lambda t:w(t+.300),.117,damp=.2,drag=.9,snap=TS,bend=.003,tf=7)
else:
    acc=lambda t:G+(fwd*22+lat*14 if t<.12 else Z)
    X,_=simulate(X,acc,lambda t:-fwd*max(0,3-10*t),.35,damp=.8); TS=np.linspace(.01,1.2,5); X,K=simulate(X,lambda t:G,lambda t:Z,1.21,damp=1.6,snap=TS)
K=np.array(K); print('sim',K.shape,round(time.time()-t00,1))
tau=(np.array(TS)-TS[0])/(TS[-1]-TS[0]); 
np.savez(f'{R}/guides_{pose}.npz',K=K,tau=tau,F=F,span=TS[-1]-TS[0])
# ---- strands: wet mega clumps, guides gather towards leaders
_r=np.random.default_rng(4); lead=[int(_r.integers(NG))]
NL=80 if pose=='CLASH' else 88
while len(lead)<NL: dd_=np.min(np.linalg.norm(root[:,None]-root[lead][None],axis=2),1); dd_=dd_*_r.uniform(.6,1,NG); lead.append(int(np.argmax(dd_)))
own=np.array(lead)[np.argmin(np.linalg.norm(root[:,None]-root[lead][None],axis=2)*_r.uniform(.75,1.25,(NG,NL)),1)]
st=np.where(_r.random(NG)<.13,_r.uniform(.2,.6,NG),_r.uniform(.84,.99,NG)); ss=np.linspace(0,1,NP)[None]; a0=(_r.uniform(.03,.26,NG)[own]+_r.uniform(0,.06,NG))[:,None]; w_=np.clip((ss-a0)/(.62-a0),0,1); w_=(w_*w_*(3-2*w_)*st[:,None])[None,...,None]
K=K*(1-w_)+K[:,own]*w_
def frames(P):   # parallel transport frame, P (N,M,3)
    t=np.gradient(P,axis=1); t/=np.linalg.norm(t,axis=2,keepdims=True)+1e-9; u=np.empty_like(P)
    ref=np.cross(t[:,0],[.31,.2,.93]); u[:,0]=ref/np.linalg.norm(ref,axis=1,keepdims=True)
    for i in range(1,P.shape[1]):
        x=u[:,i-1]-t[:,i]*(u[:,i-1]*t[:,i]).sum(1,keepdims=True); u[:,i]=x/(np.linalg.norm(x,axis=1,keepdims=True)+1e-9)
    return u,np.cross(t,u)
M=18; s=np.linspace(0,1,M)**.92; per=rng.dirichlet(np.full(NG,4.))*NS; gi=np.repeat(np.arange(NG),np.maximum(12,per.astype(int))); N=len(gi)
nsub=rng.integers(1,4,NG); sid=(rng.random(N)*nsub[gi]).astype(int); key=gi*10+sid
stray=rng.random(N)<.075
def sm(a,b,x): x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
def noise1(ncurve,amp,f):     # smooth random 2d wiggle per curve  (ncurve,M,2)
    ph=rng.uniform(0,6.28,(ncurve,1,2,3)); fr=f*rng.uniform(.5,1.6,(ncurve,1,2,3)); return amp*(np.sin(s[None,:,None,None]*fr*6.28+ph)-np.sin(ph)).sum(3)*.45
NK=NG*10; ang=rng.uniform(0,6.28,NK); rr=np.sqrt(rng.random(NK)); sub0=np.stack([np.cos(ang),np.sin(ang)],1)*rr[:,None]
rs=np.interp(s,[0,.12,.4,.75,1],[.010,.011,.0085,.0065,.0045])      # substring spread around the lock
twist=rng.normal(size=NK)*2.2; a=twist[:,None]*s[None]; subo=np.stack([sub0[:,:1]*np.cos(a)-sub0[:,1:]*np.sin(a),sub0[:,:1]*np.sin(a)+sub0[:,1:]*np.cos(a)],2)*rs[None,:,None]
subo+=(noise1(NK,.0075,1.3)+noise1(NK,.0022,4.5))*sm(.05,.5,s)[None,:,None]
sublen=rng.uniform(.74,1.0,NK); subth=rng.uniform(.6,1.45,NK)
ang=rng.uniform(0,6.28,N); rr=np.sqrt(rng.random(N)); h0=np.stack([np.cos(ang),np.sin(ang)],1)*rr[:,None]
prof=np.interp(s,[0,.08,.3,.6,.88,1],[.0068,.0050,.0028,.0019,.0012,.0004])
ln=sublen[key]*np.where(stray,rng.uniform(.6,1.02,N),1-.16*rng.random(N)**2.2)
off=subo[key]+h0[:,None]*(prof[None]*subth[key][:,None])[...,None]*np.where(stray,2.6,1)[:,None,None]
off+=noise1(N,.0005,4.)*sm(0,.3,s)[None,:,None]
nst=stray.sum(); off[stray]+=noise1(nst,.011,1.3)*sm(.1,1,s)[None,:,None]+noise1(nst,.002,5)*sm(.1,.6,s)[None,:,None]
s=s.astype('f4'); off=off.astype('f4'); ln=ln.astype('f4')
def guide_at(P,s_):  # interpolate guide polylines (NG,NP,3) for strands: parameter s_ (N,M) 0..1
    x=s_*(NP-1); i=np.clip(x.astype(int),0,NP-2); f=(x-i)[...,None]; g=gi[:,None]
    # catmull-rom
    p0=P[g,np.maximum(i-1,0)];p1=P[g,i];p2=P[g,i+1];p3=P[g,np.minimum(i+2,NP-1)]
    return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
def lerp_at(P,s_):
    x=s_*(NP-1); i=np.clip(x.astype(int),0,NP-2); f=(x-i)[...,None]; g=gi[:,None]; return P[g,i]*(1-f)+P[g,i+1]*f
sl=s[None]*ln[:,None]; keys=[]
K=K.astype('f8'); del Gx
for P_ in K:
    u,v=[x.astype('f4') for x in frames(P_)]; P_=P_.astype('f4'); q=guide_at(P_,sl)+lerp_at(u,sl)*off[...,:1]+lerp_at(v,sl)*off[...,1:]
    for _ in range(2):
        d_,n_=samp(q); pen=np.maximum(0,.0015-d_); pen[:,0]=0; pen[:,1]*=.5; q+=n_*pen[...,None]
    keys.append(rest(q).astype('f4'))
keys=np.array(keys); deg=3; A=np.vander(tau,deg+1,increasing=True); pin=np.linalg.pinv(A); co=np.stack([sum(pin[i,j].astype('f4')*keys[j] for j in range(len(tau))) for i in range(4)])  # (4,N,M,3)
e_=np.abs(sum(A[2,i].astype('f4')*co[i] for i in range(4))-keys[2]); print('fit err mm',1000*e_.max(),1000*e_.mean()); del keys
r0=rng.uniform(.00005,.000105,N); r0[stray]*=.75; radius=r0[:,None]*np.interp(s,[0,.7,1],[1,.9,.35])[None]
# drops: at the ends of substrings (point = mean of the longest strands) + beads on strays
ids=np.where(~stray)[0]; best={}
for i in ids[np.argsort(ln[ids])]: best[key[i]]=i
b=np.array(list(best.values())); b=b[rng.random(len(b))<.42]; dr=rng.uniform(.0008,.0021,len(b)); dp=co[:,b,-1]; ddir=co[0,b,-1]-co[0,b,-3]
sb=np.where(stray)[0]; sb=sb[rng.random(len(sb))<.22]; sj=rng.integers(5,M-1,len(sb)); dp=np.concatenate([dp,co[:,sb,sj]],1); dr=np.concatenate([dr,rng.uniform(.0003,.0008,len(sb))]); ddir=np.concatenate([ddir,co[0,sb,sj]-co[0,sb,sj-1]])
hang=np.concatenate([np.ones(len(b)),np.zeros(len(sb))])
np.savez(f'{R}/mane_{pose}.npz',co=co,radius=radius.astype('f4'),rnd=rng.random(N).astype('f4'),sub=(np.random.default_rng(1).random(NK)[key]).astype('f4'),dp=dp,dr=dr,dd=ddir,hang=hang)
print('strands',N,'drops',len(dr),round(time.time()-t00,1))
