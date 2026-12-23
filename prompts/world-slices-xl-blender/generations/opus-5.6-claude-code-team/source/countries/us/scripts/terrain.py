"""Grand Canyon wedge: real DEM -> strata-aligned stepped terrain -> arc-length relaxed mesh -> 3D ledges. System python. -> cache/*.npy"""
import numpy as np,time,sys,os,math
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
sys.path.insert(0,'countries/us/scripts');from np3 import fbm2,fbm3,noise1,smooth
T0=time.time();T='countries/us/downloads/terrain/';C='countries/us/cache/';HALF=math.radians(22.5);H=0.5
def log(*a): print('%.0fs'%(time.time()-T0),*a,flush=True)
Z=np.load(T+'dem_wedge_4.npy');Z=(Z-551)/7.72-147.0            # 1 m grid, x -520..520, y 0..1220
# river trace on the 1 m grid
h,w=Z.shape;c=np.exp(np.clip((Z-nd.minimum_filter(Z,61))/2.2,0,12));ix=np.arange(h*w).reshape(h,w);R=[];K=[];V=[]
for dy,dx in((0,1),(1,0),(1,1),(1,-1)):
    a=ix[:h-dy,max(0,-dx):w-max(0,dx)];b=ix[dy:,max(0,dx):w+min(0,dx)];R.append(a.ravel());K.append(b.ravel());V.append(((c.ravel()[a]+c.ravel()[b])/2*np.hypot(dx,dy)).ravel())
G=coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(K))),shape=(h*w,)*2).tocsr()
top=np.argmin(np.where(np.abs(np.arange(w)-727)<70,Z[1218],9e9));bot=np.argmin(np.where(np.abs(np.arange(w)-585)<70,Z[3],9e9))
_,pr=dijkstra(G,directed=False,indices=1218*w+top,return_predecessors=True);p=3*w+bot;P=[]
while p>=0: P.append((p%w-520,p//w));p=pr[p]
P=nd.gaussian_filter1d(np.array(P,float),9,axis=0);log('river',len(P),P[::150].round().tolist())
# bend the domain near the tip so the river leaves through the middle of the tip
yy=np.arange(0,1221.);o=np.argsort(P[:,1]);rx=np.interp(yy,P[o,1],P[o,0]);sh=rx*smooth(340,70,yy)
xs=np.arange(-520,520+H,H);ys=np.arange(0,1220+H,H);X,Y=np.meshgrid(xs,ys);SH=np.interp(ys,yy,sh)[:,None]
P[:,0]-=np.interp(P[:,1],yy,sh);P=nd.gaussian_filter1d(P,4,axis=0)
P=np.r_[P,[[P[-1,0]+8,P[-1,1]+25]]] if P[-1,1]>P[0,1] else P
tr=cKDTree(P);dr,ii=tr.query(np.stack([X.ravel(),Y.ravel()],1),workers=8);dr=dr.reshape(X.shape).astype(np.float32);Q=P[ii].reshape(*X.shape,2)
# widen the river: walls pushed outward. half width 12.5 m, wider at bars
arc=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))][ii].reshape(X.shape)
wid=12.0+3.5*fbm2(arc/70,arc*0+.5,3,5)+4.0*np.exp(-((X-28)**2+(Y-716)**2)/45**2);wid=np.where(Y<330,wid*np.clip(Y/330,.45,1),wid)
D0=130.0;t=np.clip(dr/D0,0,1);g=np.where(dr<wid,0,(dr-wid)*(1-0)*1.0+wid*smooth(0,1,np.clip((dr-wid)/(D0-wid),0,1)));f=g/np.maximum(dr,1e-3)
Xs=Q[...,0]+(X-Q[...,0])*f+SH;Ys=Q[...,1]+(Y-Q[...,1])*f
Xs=Xs+2.2*fbm2(X/23,Y/23,4,31)*smooth(20,40,dr);Ys=Ys+2.2*fbm2(X/23,Y/23,4,32)*smooth(20,40,dr)
z=nd.map_coordinates(Z,[Ys,Xs+520],order=2,mode='nearest').astype(np.float64);log('sampled',z.min(),z.max())
# height remap: compress the lower gorge, stretch the Redwall
z=np.interp(z,[-155,-147,-101,-94,-72,-58,-48,-1,1.5,20],[-150,-147,-123,-113,-77,-64,-56,-3,1.2,4])
# rim walls that carry the plateau along both radial edges
r=np.hypot(X,Y);ang=np.arctan2(X,Y);e=r*np.sin(np.clip(HALF-np.abs(ang),-.3,HALF));hw=r*math.sin(HALF);sd=np.where(X<0,0,50)
n1=fbm2(X/75+sd,Y/75,5,11);n2=fbm2(X/26+sd,Y/26,4,12)
sc=np.clip(r/650,.25,1.15);e0=hw*.165+sc*(17*n1+7*n2)+np.where(X>0,10*np.exp(-((Y-735)/45)**2),12*np.exp(-((Y-650)/60)**2));e0=np.maximum(e0,3.5*sc)
run=sc*np.where(X<0,92,88)*(1+.35*fbm2(X/140+sd,Y/140,3,13));tw=(e-e0)/run
wall=np.interp(tw,[-1,0,.05,.16,.21,.33,.50,.62,.72,1.0,1.25],[1.2,1.2,-9,-15,-31,-41,-60,-66,-103,-121,-152])
wall=np.where(dr<wid+10*sc,-200,wall*smooth(wid+4*sc,wid+22*sc,dr)+(-150)*(1-smooth(wid+4*sc,wid+22*sc,dr)))
k=3.0;z=np.maximum(z,wall)+k*.25*np.maximum(0,1-np.abs(z-wall)/k)**2
# plateau relief, kept inside -5..+10 at the edges
pl=smooth(-6,0,z);z=z+pl*(2.2*fbm2(X/95,Y/95,5,21)+.7*fbm2(X/17,Y/17,4,22))
# strata terracing: beds (top, bottom, strength); the boundaries wander a little
dip=1.6*fbm2(X/210,Y/210,2,41)+.7*fbm2(X/48,Y/48,3,42)
beds=[(1.5,-3.5,.5),(-3.5,-9,.75),(-9,-15,.35),(-15,-31,.86),(-31,-41,.30),(-41,-46.5,.8),(-46.5,-51,.75),(-51,-57,.8),(-57,-63,.7),(-63,-74,.35),(-74,-104,.88),(-104,-108,.7),(-108,-112,.7),(-112,-122,.25),(-122,-128,.85),(-128,-137,.55),(-137,-148,.5)]
zz=z+dip;out=zz.copy()
for a,b,s in beds:
    m=(zz<=a)&(zz>b);q=(zz[m]-b)/(a-b);gq=np.where(q<.5,.5*(2*q)**3.2,1-.5*(2*(1-q))**3.2);out[m]=b+(a-b)*(q*(1-s)+gq*s)
z=np.where(z>-1.5,z,out-dip)
# river bed, sand bars, banks
lvl=-147.0+.004*(P[ii,1].reshape(X.shape)-700)*0
bed=lvl-2.6*np.clip(1-dr/wid,0,1)**.6;bank=lvl+np.clip((dr-wid)/6,0,1)*(1.2+1.8*(fbm2(X/14,Y/14,4,51)+.4))
bl=smooth(wid+9,wid+1,dr);z=np.where(dr<wid,bed,z*(1-bl)+np.minimum(z,bank)*bl);z=np.maximum(z,np.where(dr<wid,-150,-146.6+.5*fbm2(X/5,Y/5,3,52)))
# river camp sandbar on the inside of the bend + fine relief
def poly(pts,w):  # distance to a polyline and height along it, worked out only in the box round the line
    q=np.array(pts,float);m=max(2,int(np.hypot(*np.diff(q[:,:2],axis=0).T).sum()*2));tq=np.linspace(0,1,m);L_=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))];L_/=L_[-1];c_=np.stack([np.interp(tq,L_,q[:,i]) for i in range(q.shape[1])],1)
    j0,j1=[int(np.clip((v+520)/H,0,X.shape[1])) for v in(q[:,0].min()-w-1,q[:,0].max()+w+2)];i0,i1=[int(np.clip(v/H,0,X.shape[0])) for v in(q[:,1].min()-w-1,q[:,1].max()+w+2)];xs_,ys_=X[i0:i1,j0:j1],Y[i0:i1,j0:j1]
    d_,i_=cKDTree(c_[:,:2]).query(np.stack([xs_.ravel(),ys_.ravel()],1),workers=8,distance_upper_bound=w);i_=np.minimum(i_,m-1);D=np.full(X.shape,np.inf,np.float32);D[i0:i1,j0:j1]=d_.reshape(xs_.shape);K_=np.zeros((*X.shape,q.shape[1]),np.float32);K_[i0:i1,j0:j1]=c_[i_].reshape(*xs_.shape,-1);return D,K_
    q=np.array(pts,float);m=int(np.hypot(*np.diff(q[:,:2],axis=0).T).sum()*2);tq=np.linspace(0,1,m);L_=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))];L_/=L_[-1];c_=np.stack([np.interp(tq,L_,q[:,i]) for i in range(q.shape[1])],1);d_,i_=cKDTree(c_[:,:2]).query(np.stack([X.ravel(),Y.ravel()],1),workers=8,distance_upper_bound=w);i_=np.minimum(i_,m-1);return d_.reshape(X.shape),c_[i_].reshape(*X.shape,-1)
# river camp: a sandbar under the left wall
ca,sa=math.cos(math.radians(44)),math.sin(math.radians(44));bx,by=(X-37)*ca+(Y-722)*sa,-(X-37)*sa+(Y-722)*ca;q=(bx/24)**2+(by/9.5)**2;bar=-146.1+.5*np.clip(1-q,0,1)+.22*fbm2(X/6,Y/6,4,55)+np.clip(by,0,9)*.09
z=z+(bar-z)*smooth(1.25,.75,q)
# ---- fill pass: places (us_plan.py)
import us_plan as PL
# the sun (az 260, el 32) reaches the river between s 834 and 905: the Redwall bench west of it steps down
_u=np.array([math.sin(math.radians(260)),math.cos(math.radians(260))]);_v=np.array([_u[1],-_u[0]]);RP=P[(P[:,1]>722)&(P[:,1]<815)&(P[:,0]>55)&(P[:,0]<150)];ru,rv=RP@_u,RP@_v;o_=np.argsort(rv);U_=X*_u[0]+Y*_u[1];V_=X*_v[0]+Y*_v[1]
t_=U_-np.interp(V_,rv[o_],ru[o_]);lat=smooth(rv.min()-6,rv.min()+10,V_)*smooth(rv.max()+6,rv.max()-10,V_);cap=-146.5+.60*np.maximum(t_,0)+5.+7*fbm2(X/16,Y/16,4,91)+(1-lat)*400;cap=np.where((t_>8)&(X<112),np.maximum(cap,-122+3*fbm2(X/9,Y/9,4,92)),400);z=np.minimum(z,cap+3*np.maximum(0,cap*0));log('sun cap',(z==cap).sum()*H*H)
def carve(pts,dep_or_z,w0,w1,absz=True):     # flat floor of half width w0, back to the old ground at w1
    global z
    d_,c_=poly(pts,w1);tz=c_[...,2] if absz else nd.gaussian_filter(z,10)-dep_or_z;s_=smooth(w1,w0,d_);z=np.where(d_<w1,z*(1-s_)+np.minimum(z+(3 if absz else 0),tz)*s_,z)
for q in PL.SLOTS: carve([(a,b,0) for a,b in q],27.,1.6,6.5,False)
def pad(cx,cy,zz,a,b,rz,soft=1.35,rough=.12):
    global z
    c_,s_=math.cos(rz),math.sin(rz);u_,v_=((X-cx)*c_+(Y-cy)*s_)/a,(-(X-cx)*s_+(Y-cy)*c_)/b;q_=(np.abs(u_)**4+np.abs(v_)**4)**.25;k_=smooth(soft,1.,q_);z=z*(1-k_)+(zz+rough*fbm2(X/5,Y/5,3,93))*k_
pad(*PL.PHANTOM,27,17,math.radians(68));pad(PL.ALCOVE[0],PL.ALCOVE[1],PL.ALCOVE[2],10.5,24,math.radians(-3),1.16)
for C_ in(PL.CREEK_A,PL.CREEK_B):
    for a,b in zip(C_[:-1],C_[1:]):
        if a[2]-b[2]>10: a=(b[0]*.45+a[0]*.55,b[1]*.45+a[1]*.55,b[2],b[3])    # below a fall the floor starts at its foot
        m=max(2,int(math.hypot(a[0]-b[0],a[1]-b[1])/2));L_=[tuple(np.array(a[:3])*(1-k/m)+np.array(b[:3])*k/m-[0,0,.7]) for k in range(m+1)];carve(L_,0,max(a[3],b[3])*.8 if abs(a[3]-b[3])<4 else min(a[3],b[3]),max(a[3],b[3])*.8+5)
    for c in C_:
        if c[3]>5: pad(c[0],c[1],c[2]-1.4,c[3],c[3]*.8,.5,1.5)
def bed(line,half,soft,sm=15,off=0.):          # roads and rails on the plateau: gentle grades
    global z
    q=np.array(line,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];tt=np.arange(0,t[-1],2.);xy=np.stack([nd.gaussian_filter1d(np.interp(tt,t,q[:,i]),4,mode='nearest') for i in(0,1)],1);zz=nd.map_coordinates(z,[xy[:,1]/H,(xy[:,0]+520)/H],order=1);zz=nd.gaussian_filter1d(np.maximum(zz,-.6),sm,mode='nearest')+off
    d_,c_=poly(np.c_[xy,zz].tolist(),soft);s_=smooth(soft,half,d_);z=np.where(d_<soft,z*(1-s_)+c_[...,2]*s_,z)
for l_ in(PL.W_ROAD,PL.E_ROAD): bed(l_,5.,8.5)
bed(PL.VILLAGE_ST,4.5,9);bed(PL.RAIL,3.2,8);log('places')
z=nd.gaussian_filter(z,.6);gy,gx=np.gradient(z,H);sl=np.hypot(gx,gy)
z+=smooth(.25,1.0,sl)*smooth(wid,wid+8,dr)*(.9*fbm2(X/7,Y/7,5,61,ridged=True)-.45)
import json;TD=np.full(z.shape,99.,np.float32)
if os.path.exists(C+'trail.json'):   # benched trails: [[x,y,z],...] each
    for t_ in json.load(open(C+'trail.json')):
        d_,c_=poly(t_,9.0);tz=c_[...,2]-.45;s_=smooth(5.0,1.8,d_);z=np.where(d_<8.9,z*(1-s_)+tz*s_,z);TD=np.minimum(TD,np.where(np.isfinite(d_),d_,99.))
# the mesh can follow slopes up to about 78 degrees; the ledges and overhangs come from the 3D displacement below
def lips(z,S,n=30):
    out=[]
    for sg in(1,-1):
        q=(sg*z).astype(np.float32).copy();d=[(0,1,H),(1,0,H),(1,1,H*2**.5),(1,-1,H*2**.5)]
        for _ in range(n):
            m=0
            for i,j,l in d:
                A=q[:q.shape[0]-i,max(0,-j):q.shape[1]-max(0,j)];B=q[i:,max(0,j):q.shape[1]+min(0,j)];np.minimum(A,B+S*l,out=A);np.minimum(B,A+S*l,out=B)
        out.append(sg*q)
    return (out[0]+out[1])/2
z=lips(z,4.4).astype(np.float64);log('slope limited',np.percentile(np.hypot(*np.gradient(z,H)),99.9))
np.save(C+'height.npy',z.astype(np.float32));np.save(C+'trail_dist.npy',TD);np.save(C+'river.npy',P);np.save(C+'dr.npy',dr);np.save(C+'wid.npy',wid.astype(np.float32));log('height',z.min(),z.max())
hz=lambda x,y,A=z:nd.map_coordinates(A,[y/H,(x+520)/H],order=1,mode='nearest')
# relaxed mesh
ni,nj=(1184,960) if '--fast' not in sys.argv else (700,560)
rr=np.linspace(60,1200,ni);uu=np.linspace(-1,1,nj);A=uu[None]*HALF;PX=rr[:,None]*np.sin(A);PY=rr[:,None]*np.cos(A)
hero=np.array([(-230,662),(-150,680),(-70,672),(-10,692),(45,727),(95,750),(160,745),(225,722),(285,660)],float);tt=np.linspace(0,1,120);hp=np.stack([np.interp(tt,np.linspace(0,1,len(hero)),hero[:,i]) for i in(0,1)],1);ht=cKDTree(hp)
def imp(x,y): d=ht.query(np.stack([x.ravel(),y.ravel()],1),workers=8)[0].reshape(x.shape);return .42+1.0*smooth(330,40,d)+.9*smooth(90,15,d)
zs=nd.gaussian_filter(z,1.6);gy,gx=np.gradient(zs,H);mon=np.minimum(np.sqrt(1+gx**2+gy**2),5.5)
def arcs(rad,n):   # equidistribute along a rim or tip arc
    u=np.linspace(-1,1,4000);x,y=rad*np.sin(u*HALF),rad*np.cos(u*HALF);W=nd.gaussian_filter1d(hz(x,y,mon)*imp(x,y),12,mode='nearest');S=np.r_[0,np.cumsum((W[1:]+W[:-1])/2)];q=np.interp(np.linspace(0,1,n),S/S[-1],u);return rad*np.sin(q*HALF),rad*np.cos(q*HALF)
def relax(ni,nj,X,Y,its):
    rr=np.linspace(60,1200,ni);X[:,0],Y[:,0]=-rr*math.sin(HALF),rr*math.cos(HALF);X[:,-1],Y[:,-1]=rr*math.sin(HALF),rr*math.cos(HALF);X[0],Y[0]=arcs(60,nj);X[-1],Y[-1]=arcs(1200,nj)
    asp=((1140/ni)/(620/nj))**-1
    for it in range(its):
        if it%12==0:
            W=hz(X,Y,mon)*imp(X,Y);W=nd.gaussian_filter(W,1.0,mode='nearest');a=(W[1:,1:-1]+W[:-1,1:-1])/2*asp;b=(W[1:-1,1:]+W[1:-1,:-1])/2;D=a[1:]+a[:-1]+b[:,1:]+b[:,:-1]
        for A in(X,Y): A[1:-1,1:-1]+=.9*((a[1:]*A[2:,1:-1]+a[:-1]*A[:-2,1:-1]+b[:,1:]*A[1:-1,2:]+b[:,:-1]*A[1:-1,:-2])/D-A[1:-1,1:-1])
    return X,Y
sh=[(ni//2**k+1,nj//2**k+1) for k in(4,3,2,1,0)];a_,b_=sh[0];A=np.linspace(-1,1,b_)[None]*HALF;q=np.linspace(60,1200,a_)[:,None];PX,PY=q*np.sin(A),q*np.cos(A)
for (a_,b_),its in zip(sh,(900,500,260,130,60)):
    if PX.shape!=(a_,b_): PX,PY=[nd.map_coordinates(M,np.meshgrid(np.linspace(0,M.shape[0]-1,a_),np.linspace(0,M.shape[1]-1,b_),indexing='ij'),order=1) for M in(PX,PY)]
    PX,PY=relax(a_,b_,PX.copy(),PY.copy(),its);log('  level',a_,b_)
PZ=hz(PX,PY);log('relaxed')
# 3D rock displacement along the normal
def normals(x,y,z):
    a=np.stack([np.gradient(q,axis=0) for q in(x,y,z)],-1);b=np.stack([np.gradient(q,axis=1) for q in(x,y,z)],-1);n=np.cross(b,a);n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9);return n*np.sign(n[...,2:3]+1e-9)
PX0=PX.copy();w3=cl0=smooth(.80,.5,nd.gaussian_filter(normals(PX,PY,PZ)[...,2],1.5));w3[[0,1,-2,-1]]=0;w3[:,[0,1,-2,-1]]=0;PX,PY,PZ=[q*(1-w3)+nd.gaussian_filter(q,1.3)*w3 for q in(PX,PY,PZ)]
N=normals(PX,PY,PZ);N=nd.gaussian_filter(N,(2.2,2.2,0));N/=np.linalg.norm(N,axis=-1,keepdims=True);cl=smooth(.86,.55,N[...,2]);dv=hz(PX,PY,dr);wv=hz(PX,PY,wid);er=PY*0+np.hypot(PX,PY)*np.sin(np.clip(HALF-np.abs(np.arctan2(PX,PY)),0,1))
zw=PZ+dip[np.clip((PY/H).astype(int),0,z.shape[0]-1),np.clip(((PX+520)/H).astype(int),0,z.shape[1]-1)]+.9*fbm2(PX/19,PY/19,3,71)
led=.95*noise1(zw*.36,1)+.50*noise1(zw*.85,2);led=np.sign(led)*np.abs(led)**.75
hard=np.interp(-zw,[0,3,9,14,15,31,32,41,42,62,64,75,76,103,105,113,121,123,128,130,150],[.8,1,1,.5,.75,.75,.35,.4,1,1,.6,.7,.55,.55,.9,.6,.4,1.2,1.2,.45,.4])
col=fbm3(PX/6.5,PY/6.5,PZ/34,4,81,ridged=True)-.45;blk=fbm3(PX/2.6,PY/2.6,PZ/3.4,4,82);big=fbm3(PX/24,PY/24,PZ/45,3,83)
d=cl*(1.15*led*hard+1.5*col+.65*blk+2.6*big)+.12*(1-cl)*blk
cam_=np.array([k['pos'] for k in json.load(open(C+'cam.json'))]);hw_=smooth(270,225,cKDTree(cam_[:,:2]).query(np.stack([PX.ravel(),PY.ravel()],1))[0].reshape(PX.shape));d=d*(1-.75*hw_)-1.9*cl*hw_;d=nd.gaussian_filter(d,1.25);d*=smooth(wv+1,wv+5,dv)*smooth(0,6,er)*smooth(60,75,np.hypot(PX,PY));fall=smooth(1200,1188,np.hypot(PX,PY));d*=fall*smooth(1.9,4.6,hz(PX,PY,TD))
sz=np.sqrt(np.linalg.norm(np.cross(np.stack([np.gradient(q,axis=0) for q in(PX,PY,PZ)],-1),np.stack([np.gradient(q,axis=1) for q in(PX,PY,PZ)],-1)),axis=-1));log('quad size hero/all',np.median(sz[ht.query(np.stack([PX.ravel(),PY.ravel()],1))[0].reshape(PX.shape)<60]),np.median(sz),np.percentile(sz,95))
co=np.stack([PX,PY,PZ],-1)+N*d[...,None]
w3=cl*smooth(wv+1,wv+5,dv);w3[[0,1,2,-3,-2,-1]]=0;w3[:,[0,1,2,-3,-2,-1]]=0;co=co*(1-w3[...,None])+nd.gaussian_filter(co,(.9,.9,0))*w3[...,None]
gN=normals(*np.moveaxis(co,-1,0));cav=nd.gaussian_filter(d,3)-d
np.savez(C+'terrain.npz',co=co.astype(np.float32),cl=cl.astype(np.float32),dr=(dv-wv).astype(np.float32),cav=cav.astype(np.float32),talus=(hz(PX,PY,nd.gaussian_filter(z,8))-PZ).astype(np.float32));log('done',co.shape)
