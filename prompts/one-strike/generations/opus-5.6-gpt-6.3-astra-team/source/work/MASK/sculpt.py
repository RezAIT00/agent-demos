"""SDF sculptor for the masks. python work/MASK/sculpt.py A|B voxel_mm  -> work/MASK/geo_<A|B>.npz   (mm, x right(+X = char left), y, z rel 1600)"""
import numpy as np, sys, time
from numba import njit, prange
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
import numba; numba.set_num_threads(min(10,numba.config.NUMBA_NUM_THREADS))
@njit(parallel=True,fastmath=True)
def _c0(A,w):
    n,m,p=A.shape; r=len(w)//2; O=np.empty_like(A)
    for i in prange(n):
        t=np.zeros((m,p),np.float32)
        for q in range(-r,r+1):
            ii=min(max(i+q,0),n-1); t+=A[ii]*w[q+r]
        O[i]=t
    return O
@njit(parallel=True,fastmath=True)
def _c12(A,w):
    n,m,p=A.shape; r=len(w)//2; O=np.empty_like(A)
    for i in prange(n):
        t=np.zeros((m,p),np.float32)
        for j in range(m):
            for q in range(-r,r+1):
                jj=min(max(j+q,0),m-1); t[j]+=A[i,jj]*w[q+r]
        for j in range(m):
            for l in range(p):
                s=np.float32(0)
                if l>=r and l<p-r:
                    for q in range(-r,r+1): s+=t[j,l+q]*w[q+r]
                else:
                    for q in range(-r,r+1): s+=t[j,min(max(l+q,0),p-1)]*w[q+r]
                O[i,j,l]=s
    return O
def gaussian_filter(A,s):
    r=int(3*s+1); x=np.arange(-r,r+1); w=np.exp(-.5*(x/s)**2); w=(w/w.sum()).astype(np.float32); return _c12(_c0(A,w),w)
def warp(p,W):
    """hand work: nothing is symmetric. smooth ~1.3 mm drift, mm coordinates"""
    p=np.asarray(p,float); o=1.7 if W=='A' else 4.1; a,b,c=p[...,0]/27.,p[...,1]/40.,p[...,2]/27.
    return p+np.stack([.75*np.sin(c+o)+.45*np.sin(1.7*a+.8*c+2*o), .55*np.sin(1.1*a+.6*c+o)+.4*np.sin(2.1*c+a+o), .75*np.sin(1.05*a+.4*b+1.3*o)+.45*np.sin(1.9*a+1.2*c+o)],-1)
W=sys.argv[1]; VX=float(sys.argv[2]) if len(sys.argv)>2 else 1.0; TRI=int(sys.argv[3]) if len(sys.argv)>3 else 420000; TAG=sys.argv[4] if len(sys.argv)>4 else W
rng=np.random.default_rng(11 if W=='A' else 29); t0=time.time()
def spl(pts,n=8):
    """Catmull-Rom through rows"""
    p=np.array(pts,float)
    if len(p)<3: return np.array([p[0]+(p[-1]-p[0])*t for t in np.linspace(0,1,n)])
    q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); o=[]
    for i in range(1,len(q)-2):
        for t in np.linspace(0,1,n,endpoint=False):
            a,b,c,d=q[i-1],q[i],q[i+1],q[i+2]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[p[-1]])
def ip(z,tab): t=np.array(sorted(tab)); return np.interp(z,t[:,0],t[:,1])
from scipy.interpolate import PchipInterpolator as PI
def tabf(tab): t=np.array(sorted(tab),float); return PI(t[:,0],t[:,1],extrapolate=True)
if W=='A':
    Wf=tabf([(100,70),(92,75),(70,84),(40,87),(10,87),(-20,84),(-50,75),(-75,62),(-95,47),(-110,34)])
    Pf=tabf([(100,151),(92,155),(70,160),(45,158),(20,159),(0,162),(-20,164),(-45,165),(-70,163),(-90,158),(-110,146)])
else:
    Wf=tabf([(100,72),(92,77),(70,86),(40,89),(10,90),(-20,88),(-50,80),(-75,66),(-95,48),(-110,34)])
    Pf=tabf([(100,151),(92,155),(70,160),(45,158),(20,160),(0,163),(-20,166),(-45,168),(-70,164),(-90,158),(-110,144)])
YB=52.; NX=2.35
def front(x,z):
    a=np.clip(np.abs(x)/Wf(z),0,.999); return YB+(Pf(z)-YB)*(1-a**NX)**(1/2.)
def surf(x,z):
    """point and outward normal on the base, front-view coordinates"""
    y=front(x,z); e=.5; gx=(front(x+e,z)-front(x-e,z))/(2*e); gz=(front(x,z+e)-front(x,z-e))/(2*e)
    n=np.stack([-gx,-np.ones_like(gx),-gz],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); return np.stack([x,-y,z],-1),n
lo=np.array([-104.,-222.,-122.]); hi=np.array([104.,-44.,104.])
N=np.ceil((hi-lo)/VX).astype(int)+1; ax=[lo[i]+VX*np.arange(N[i]) for i in range(3)]
# base field, distance = implicit / gradient
X,Z=np.meshgrid(ax[0],ax[2],indexing='ij'); Fp=front(np.clip(X,-300,300),Z)
D=np.empty(N,np.float32)
wz=Wf(Z)
for j,y in enumerate(ax[1]):
    py=np.maximum(-y-YB,0)/(Pf(Z)-YB); a=np.abs(X)/wz
    F=(a**NX+py**2); g=np.sqrt((NX*a**(NX-1)/wz)**2+(2*py/(Pf(Z)-YB))**2+(.004)**2)
    D[:,j,:]=(F-1)/g
D=np.clip(D,-60,60)
@njit(parallel=True,fastmath=True)
def stroke(D,lo,vx,P,k,mode):
    # P: n x 4 (xyz r) ; mode 0 smooth union, 1 smooth subtract
    r=P[:,3].max()+k+2*vx; a=np.zeros(3,np.int64); b=np.zeros(3,np.int64)
    for c in range(3):
        a[c]=max(0,int((P[:,c].min()-r-lo[c])/vx)); b[c]=min(D.shape[c],int((P[:,c].max()+r-lo[c])/vx)+2)
    for i in prange(a[0],b[0]):
        x=lo[0]+vx*i
        for j in range(a[1],b[1]):
            y=lo[1]+vx*j
            for l in range(a[2],b[2]):
                z=lo[2]+vx*l; m=1e9
                for s in range(P.shape[0]-1):
                    bx=P[s+1,0]-P[s,0];by=P[s+1,1]-P[s,1];bz=P[s+1,2]-P[s,2]
                    px=x-P[s,0];py=y-P[s,1];pz=z-P[s,2]
                    q=bx*bx+by*by+bz*bz+1e-9;t=(px*bx+py*by+pz*bz)/q
                    t=0. if t<0 else (1. if t>1 else t)
                    dx=px-bx*t;dy=py-by*t;dz=pz-bz*t
                    d=np.sqrt(dx*dx+dy*dy+dz*dz)-(P[s,3]+(P[s+1,3]-P[s,3])*t)
                    if d<m:m=d
                o=D[i,j,l]
                if mode==0:
                    h=max(k-abs(o-m),0.)/k; D[i,j,l]=min(o,m)-h*h*k*.25
                else:
                    m=-m; h=max(k-abs(o-m),0.)/k; D[i,j,l]=max(o,m)+h*h*k*.25
def S(pts,k=3.,mode=0,mirror=True,jit=.9,raw=False,n=7,sign=None,field=None,vee=1):
    """pts rows (x,z,r,h): ridge radius r, height h over base. raw rows (x,y,z,r). mode 1 = groove: h = depth"""
    F=D if field is None else field
    for sg in ((1,-1) if mirror else (1,)):
        if sign and sg!=sign: continue
        p=np.array(pts,float)
        if raw:
            q=spl(p,n) if len(p)>1 else np.vstack([p,p]); q[:,0]*=sg
            if mirror: q[:,:3]+=rng.normal(0,jit*.4,3)
        else:
            if mirror or jit>1: p[:,:2]+=rng.normal(0,jit*.55,(len(p),2)); p[:,2:]*=rng.normal(1,.05,(len(p),2))
            c=spl(p,n) if len(p)>1 else np.vstack([p,p]); b,nn=surf(c[:,0]*sg,c[:,1])
            if mode==1 and (c[:,2].max()<3.2 or k<=2):      # chased groove: depth h below the CURRENT surface, open V
                tt=np.arange(46,-14,-.5); Q=(b[:,None]+nn[:,None]*tt[None,:,None]-lo)/VX
                val=map_coordinates(F,Q.reshape(-1,3).T,order=1,mode='nearest').reshape(len(b),-1); I=np.argmax(val<0,1); top=tt[I]
                if len(top)>4: top=np.minimum(np.convolve(np.pad(top,2,mode='edge'),[.1,.2,.4,.2,.1],'valid'),top+.5)
                for lift,wd in ((0,1),(2.0,1.6),(4.6,2.4))[:3 if vee else 1]:
                    rr=np.maximum(c[:,2],.25); stroke(F,lo,VX,np.column_stack([b+nn*(top+rr*(1+lift)-np.maximum(c[:,3],.1))[:,None],rr*wd]).astype(np.float64),float(k),1)
                continue
            off=(c[:,3]-c[:,2]) if mode==0 else (c[:,2]-c[:,3])
            q=np.column_stack([b+nn*off[:,None],np.maximum(c[:,2],.3)])
        stroke(F,lo,VX,q.astype(np.float64),float(k),mode)
def fold(pts,k=5,gr=1.5,gd=2.2,side=1,off=.95,jit=.9,mirror=True):
    """forged fold: broad soft roll that fades out at both ends, crisp crease chased along one side"""
    global rng
    p=np.array(pts,float); st=rng.bit_generator.state; S(p,k=k,jit=jit,mirror=mirror); en=rng.bit_generator.state; rng.bit_generator.state=st
    t=np.gradient(p[:,:2],axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); nrm=np.column_stack([-t[:,1],t[:,0]])*side
    q=p.copy(); nv=np.abs(surf(p[:,0],p[:,1])[1][:,1]); d_=nrm*(p[:,2]*off)[:,None]; d_[:,0]*=nv; q[:,:2]+=d_; q[:,0]=np.minimum(q[:,0],.985*Wf(q[:,1])); e=np.sin(np.linspace(.12,np.pi-.12,len(p)))**.6
    q[:,3]=gd*e*1.05; q[:,2]=gr*(.5+.5*e)     # depth measured from base; raised by the fold's own shoulder
    S(q,k=2.2,mode=1,jit=jit,mirror=mirror); rng.bit_generator.state=en
def soften(sig):
    global D
    D[:]=gaussian_filter(D,sig/VX)
exec(open(f'work/MASK/form_{W}.py').read())
S0=D.copy()                                  # solid outer form
C1=gaussian_filter(D,1.2/VX); C3=gaussian_filter(D,3.2/VX); C8=gaussian_filter(D,8/VX)
print('form',round(time.time()-t0,1))
# shell: inner surface follows the smoothed outside
T=2.3
gx,gz=np.meshgrid(ax[0],ax[2],indexing='ij')
@njit(parallel=True,fastmath=True)
def cut2(D,H,Y,mode,k):
    # in place smooth intersection. mode 0: b=-H(x,z) in front half; 1: b=H(x,z); 2: b=y+H(x,z)
    n,m,p=D.shape
    for i in prange(n):
        for j in range(m):
            for l in range(p):
                if mode==0: b=-H[i,l] if Y[j]<-95 else -60.
                elif mode==1: b=H[i,l]
                else: b=Y[j]+H[i,l]
                a=D[i,j,l]; h=max(k-abs(a-b),0.)/k; D[i,j,l]=max(a,b)+h*h*k*.25
@njit(parallel=True,fastmath=True)
def ring2(D,S0,H,Y,r,k,off,mode,G):
    n,m,p=D.shape
    for i in prange(n):
        for j in range(m):
            for l in range(p):
                if mode==0:
                    if Y[j]>=-95: continue
                    h=H[i,l]
                else: h=max(H[i,l],Y[j]+G[i,l])
                if abs(h)>8 or abs(S0[i,j,l])>8: continue
                t=np.sqrt((S0[i,j,l]+r*.35)**2+(h-off)**2)-r; a=D[i,j,l]; q=max(k-abs(a-t),0.)/k; D[i,j,l]=min(a,t)-q*q*k*.25
@njit(parallel=True,fastmath=True)
def shell(D,C,T):
    n,m,p=D.shape
    for i in prange(n):
        for j in range(m):
            for l in range(p): D[i,j,l]=max(D[i,j,l],-(C[i,j,l]+T))
wob=lambda a,s:.35*np.sin(a*.23+s)+.25*np.sin(a*.61+2*s)
# eye holes
E2=np.full(gx.shape,1e3)
for sg in (1,-1):
    cx,cz,a,b,tl=EYE; c,s=np.cos(np.radians(tl)),np.sin(np.radians(tl)); u=(gx*sg-cx-(.5 if sg<0 else 0)); v=gz-cz-(.6 if sg<0 else 0); u,v=u*c+v*s,-u*s+v*c
    if sg<0: a,b=a*.975,b*1.05
    q=(np.abs(u/a)**EYEP+np.abs(v/b)**2.); f=np.sqrt(q)
    gr=np.hypot(EYEP*np.abs(u/a)**(EYEP-1)/a,2*np.abs(v)/b**2)/(2*np.maximum(f,1e-3))+1e-3; E2=np.minimum(E2,(f-1)/gr)
E2=np.clip(E2,-30,30)+wob(gx,1)*.4
M2=mouth(gx,gz)+wob(gx,3)*.3
shell(D,C3,T+.4); Y=ax[1]
for H in (E2,M2): cut2(D,H,Y,0,1.3)
# outline: top edge, sides, bottom
topz=TOPZ(gx) if 'TOPZ' in globals() else 91.5-.0016*gx**2+2.0*np.exp(-(gx/7)**2)
cut2(D,gz-topz-wob(gx,5)*.5,Y,1,1.5)
yb=-(61+6*np.exp(-((gz-45)/22)**2)*0+np.clip(-(gz+14)/84,0,1.2)**1.9*62)   # jaw edge comes forward towards the chin
cut2(D,-yb,Y,2,1.5)

# rolled rims: a tube where the outside surface meets the cut
ring2(D,S0,E2,Y,1.25,1.2,1.0,0,E2); ring2(D,S0,gz-topz,Y,1.7,1.2,-1.2,1,-yb)
# hardware: pegs, hooks, tube
if 'HARD' in globals(): HARD()
print('cut',round(time.time()-t0,1))
D[0]=D[-1]=5; D[:,0]=D[:,-1]=5; D[:,:,0]=D[:,:,-1]=5; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
sam=lambda A,p,o=1: map_coordinates(A,p.T,order=o,mode='nearest')
def mesh(D):
    v,f,_,_=marching_cubes(D,0.0); f=f[:,::-1]
    sv=sam(S0,v); at=dict(solid=sv,c1=sam(C1,v)-sv,c3=sam(C3,v)-sv,c8=sam(C8,v)-sv); vm=lo+v*VX
    e=np.vstack([f[:,:2],f[:,1:]]); n,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(v),len(v))),directed=False)
    b=np.bincount(l); keep=np.isin(l,np.where(b>400)[0]); m=np.cumsum(keep)-1; f=m[f[keep[f].all(1)]]; vm=vm[keep]; at={k:a[keep].astype(np.float32) for k,a in at.items()}
    if len(f)>TRI:
        import fast_simplification as fs; from scipy.spatial import cKDTree
        v2,f2=fs.simplify(vm.astype(np.float32),f.astype(np.int32),target_count=TRI); _,ix=cKDTree(vm).query(v2,workers=6); at={k:a[ix] for k,a in at.items()}; vm,f=v2,f2
    print('mesh',len(vm),len(f),'parts',(b>400).sum(),round(time.time()-t0,1)); return dict(v0=vm.astype(np.float32),v=warp(vm,W).astype(np.float32),f=f.astype(np.int32),**at)
D[0]=D[-1]=5; D[:,0]=D[:,-1]=5; D[:,:,0]=D[:,:,-1]=5
GEO=mesh(D)
# exact surface lookup for the hair and water people
def hit(x,z):
    b,n=surf(np.array(float(x)),np.array(float(z))); t=np.arange(46,-14,-.25); Q=(b+n*t[:,None]-lo)/VX; v=sam(S0,Q); i=int(np.argmax(v<0)); p=Q[i]
    g=np.array([sam(S0,(p+e)[None])[0]-sam(S0,(p-e)[None])[0] for e in np.eye(3)*1.5]); g/=np.linalg.norm(g); q=warp(lo+p*VX,W); return [round(float(c),5) for c in (q[0]*.001,q[1]*.001,1.6+q[2]*.001,*g)]
import json,os
J=json.load(open('work/MASK/attach.json')) if os.path.exists('work/MASK/attach.json') else {}
for k,L in ATT.items(): J[k]=[hit(*p) for p in L]
CUTP=(0.947,-0.322,3.0)   # plane: x*a+z*b=c (mm) slanted cut through B's mask
if W=='B':
    J['B_tusk_L']=[[25,-177,-54],[28,-185.5,-38],[30.5,-187,-28],[31.6,-186,-22],[31.7,-184.6,-18]]; J['B_tusk_R']=[[-p[0],p[1],p[2]+(1.2 if i>1 else 0)] for i,p in enumerate(J['B_tusk_L'])]
    for nm,sg in (('B_fang_L',1),('B_fang_R',-1)): J[nm]=[[p[0],p[1]-(p[3] if i<5 else .3),p[2]-(1.7 if i==5 else 0)] for i,p in enumerate(spl(np.array(FANG[sg],float),1).tolist())]
    for k in ('B_tusk_L','B_tusk_R','B_fang_L','B_fang_R'): J[k]=[[p[0]*.001,p[1]*.001,round(1.6+p[2]*.001,5)] for p in warp(J[k],W).tolist()]
if TAG==W: json.dump(J,open('work/MASK/attach.json','w'),indent=0)
# ---- teeth ----
def teeth(rows):
    """each: centre xyz, half sizes (w,d,h), rotation about y (roll), yaw, taper, power"""
    V=[];FF=[];ID=[];k=0; global TT; TT=[]
    for i,(c,hs,roll,yaw,tap,bend) in enumerate(rows):
        m=int(max(hs)*2.6/.45); g=np.linspace(-1.3,1.3,min(m,64)); A,B,C=np.meshgrid(g,g,g,indexing='ij')
        w=1+tap*C; a=(A-bend*(C+1)**2*.25)/w; bb=B/np.maximum(1+.45*tap*C,.2)
        q=(np.abs(a)**3.2+np.abs(bb)**2.6+np.abs(C)**4.0)**(1/3.2); q=q+.03*np.sin(A*9+i)*(C<0)*0+.05*np.exp(-(A/.12)**2)*0
        q=q+.035*np.sin(5*A+i*2.1)*np.cos(4*C+i)
        vv,fc,_,_=marching_cubes(q,1.0); p=np.stack([np.interp(vv[:,j],np.arange(len(g)),g) for j in range(3)],1)*np.array(hs)
        TT.append(vv[:,2]/len(g))
        cr,sr,cy,sy=np.cos(roll),np.sin(roll),np.cos(yaw),np.sin(yaw)
        p=p@np.array([[cr,0,sr],[0,1,0],[-sr,0,cr]]); p=p@np.array([[cy,sy,0],[-sy,cy,0],[0,0,1]])
        V.append(p+np.array(c)); FF.append(fc[:,::-1]+k); k+=len(p); ID.append(np.full(len(p),rng.random()))
    return np.vstack(V),np.vstack(FF),np.concatenate(ID)
tv,tf,ti=TEETH() if 'TEETH' in globals() else (np.zeros((0,3)),np.zeros((0,3),int),np.zeros(0))
tt=np.concatenate(TT+[np.full(len(tv)-sum(map(len,TT)),.5)])
np.savez(f'work/MASK/geo_{TAG}.npz',**GEO,tv=warp(tv,W).astype(np.float32),tf=tf.astype(np.int32),ti=ti,tt=tt)
if W=='B':
    a,b,c=CUTP
    @njit(parallel=True,fastmath=True)
    def halve(D,X,Z,sg):
        O=np.empty_like(D)
        for i in prange(D.shape[0]):
            for l in range(D.shape[2]):
                x=X[i,l];z=Z[i,l]; h=sg*(x*a+z*b-c+.18*np.sin(z*.9)+.10*np.sin(z*2.3+x)); O[i,:,l]=np.maximum(D[i,:,l],h)
        return O
    e=np.vstack([tf[:,:2],tf[:,1:]]); n,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(tv),len(tv))),directed=False)
    cen=np.stack([np.bincount(l,tv[:,k])/np.bincount(l) for k in range(3)],1); side=(cen[:,0]*a+cen[:,2]*b-c)[l]
    for i,sg in ((1,1.),(2,-1.)):
        g=mesh(halve(D,gx,gz,sg)); vv=g['v0']; g['cut']=np.abs(vv[:,0]*a+vv[:,2]*b-c)
        k=side*sg<0; m=np.cumsum(k)-1; np.savez(f'work/MASK/geo_H{i}.npz',**g,tv=warp(tv[k],W).astype(np.float32),tf=m[tf[k[tf].all(1)]],ti=ti[k],tt=tt[k])
print('done',round(time.time()-t0,1),len(tv))
