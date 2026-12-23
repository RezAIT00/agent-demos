"""Real cliff geometry for the camera corridor: strips that follow the contours, rows level with the beds, jointed blocks pushed out of the smooth terrain. -> cache/walls.npz"""
import numpy as np,json,sys,math,time
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import contourpy
sys.path[:0]=['countries/us/scripts','lib'];T0=time.time()
from np3 import fbm2,smooth
C='countries/us/cache/';Z=np.load(C+'height.npy').astype(np.float64);WD=np.load(C+'wid.npy');DR=np.load(C+'dr.npy');cam=np.array([k['pos'] for k in json.load(open(C+'cam.json'))]);H=.5;HALF=math.radians(22.5)
Zs=nd.gaussian_filter(Z,3.);gy,gx=np.gradient(Zs,H);S=lambda A,x,y,o=1:nd.map_coordinates(A,[y/H,(x+520)/H],order=o,mode='nearest')
fb=lambda x,y,o,s:fbm2(x,y,o,s)
def _h(*a):
    v=np.zeros(np.broadcast(*a).shape)
    for i,q in enumerate(a): v=v+np.floor(q)*(12.9898+i*65.137)
    return np.modf(np.abs(np.sin(v)*43758.5453))[0]
def cut(s,z,seed,hd,thick):
    zw=z+1.2*fb(s/70,z/60,3,seed)+.3*fb(s/9,z/9,3,seed+1);edges=np.r_[0,np.cumsum(np.random.default_rng(int(abs(seed))).choice(thick,500))];b=np.clip(np.searchsorted(edges,(10-zw).ravel()).reshape(zw.shape)-1,0,498);e0,e1=edges[b],edges[b+1];th=e1-e0;v=((10-zw)-e0)/th
    wdt=th*(1.0+1.6*_h(b*1.,b*0+3.));u=(s+fb(s/14,z/7,3,seed+2)*1.8)/wdt+_h(b*1.,b*0+9.)*50;c=np.floor(u);fu=u-c;h1,h2=_h(c,b*1.),_h(c+500.,b*1.);ed=np.minimum(np.minimum(fu,1-fu)*wdt,np.minimum(v,1-v)*th);cr=np.exp(-(ed/.24)**2);bd=_h(b*1.,b*0+21.)
    col=np.abs(fb(s/11,z/70,4,seed+6));am=np.clip(th/2.2,.18,1.);return hd*(.35+1.1*bd)+am*((h1-.5)*.9+(h2>.86)*(1.0+1.4*h1)+.6*cr*(1+(h1>.5)))+(.22+.33*am)*fb(s/2.0,z/1.2,5,seed+3)+1.9*np.clip(.30-col,0,.3)/.3*smooth(.1,.5,fb(s/60,z/90,2,seed+8)+.45)
tree=cKDTree(cam[:,:2]);import os;import us_plan as PL
KP=[np.array(t_) for t_ in json.load(open(C+'trail.json'))] if os.path.exists(C+'trail.json') else []
for c_ in(PL.CREEK_A,PL.CREEK_B):      # no cliff blocks in the creeks, falls and pools
    q_=np.array(c_)[:,:3];KP+=[q_[i]+(q_[i+1]-q_[i])*np.linspace(0,1,24)[:,None] for i in range(len(q_)-1)]
KP+=[np.array([PL.ALCOVE])+np.array([[dx,dy,dz] for dx in(-6,0,6,10) for dy in range(-22,23,4) for dz in(0,5,10,15)])]
TR=cKDTree(np.concatenate(KP))
#      top, bottom, contour, hardness, bed thicknesses, max distance from the camera path
B=[(-.6,-9.4,-5.0,.45,[1.0,1.6,2.4,3.4],230),(-15,-31.4,-23,.35,[1.4,2.4,3.8,6.5],260),(-41,-46.8,-44,.8,[.7,1.2,1.9],230),(-51,-57.3,-54,.8,[.7,1.2,1.9],230),(-74,-104.5,-89,.45,[1.6,2.8,4.5,8.],270),(-104.3,-112.2,-108,.9,[.5,.8,1.3],240),(-121.8,-128.4,-125,.8,[.8,1.4,2.2],240),(-127.4,-146.0,-137,.55,[2.,3.5,6.],230)]
V=[];F=[];N0=0;AT=[]
for k,(zt,zb,zc,hd,th,md) in enumerate(B):
    lines=contourpy.contour_generator(z=Zs[::2,::2]).lines(zc);tot=0
    for L in lines:
        L=L*2*H-np.array([520,0]);d=np.hypot(*np.diff(L,axis=0).T)
        if d.sum()<14: continue
        dd=tree.query(L)[0];ok=(dd<md)&(np.abs(np.arctan2(L[:,0],L[:,1]))<HALF-1.2/np.maximum(np.hypot(*L.T),60))&(np.hypot(*L.T)<1192);lab,n=nd.label(ok)
        for q in range(1,n+1):
            p=L[lab==q]
            if len(p)<12: continue
            s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];near=tree.query(p)[0].min();st=np.interp(near,[25,60,140,260],[.32,.48,.98,1.8]);m=max(int(s[-1]/st),8);sq=np.linspace(0,s[-1],m);sg=1.6/st;p=np.stack([nd.gaussian_filter1d(np.interp(sq,s,p[:,i]),sg,mode='nearest') for i in(0,1)],1)
            g=-np.stack([S(gx,*p.T),S(gy,*p.T)],1);g=nd.gaussian_filter1d(g,3.5/st,axis=0,mode='nearest');g/=np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-6)
            hs=np.arange(-16,16.01,.4);PX=p[:,None,0]+g[:,None,0]*hs;PY=p[:,None,1]+g[:,None,1]*hs;prof=np.minimum.accumulate(S(Z,PX,PY),axis=1)
            nr=max(int((zt-zb)/st),5);zr=np.linspace(zt,zb,nr);off=np.array([np.interp(-zr,-prof[i]-0+1e-6*np.arange(len(hs)),hs) for i in range(m)]);good=(prof[:,0][:,None]>zr[None]+.2)&(prof[:,-1][:,None]<zr[None]-.2)
            off=nd.gaussian_filter1d(off,1.5/st,axis=0,mode='nearest');steep=np.abs(np.gradient(off,axis=1))/st;w=smooth(.95,.45,nd.gaussian_filter(steep,(2/st,1.5/st)))*nd.gaussian_filter(good.astype(float),(1.2/st,.5/st))
            # keep clear of the river, the tips of each strip and the camera
            w=w*smooth(.80,.98,nd.gaussian_filter(good.astype(float),(2.5/st,1.2/st)));en=np.minimum(np.arange(m),m-1-np.arange(m))*st;w=w*smooth(0,5,en)[:,None]
            if TR is not None: w=w*smooth(3.5,7.,TR.query(np.stack([p[:,None,0]+g[:,None,0]*off,p[:,None,1]+g[:,None,1]*off,np.repeat(zr[None],m,0)],-1),workers=8)[0])
            ss=sq[:,None]+100.*k+q*37;zz=np.repeat(zr[None],m,0);c=cut(ss,zz,11*k+3,hd,th)
            out=(2.5-c);tap=smooth(0,1.5,zt-zr+.5*fb(ss/3,0*ss+k,3,7))[:m];o=off+(-3.0)*(1-w)+w*(np.maximum(out,-.6)*tap-.7*(1-tap));v=np.linspace(0,1,nr);
            X=p[:,None,0]+g[:,None,0]*o;Y=p[:,None,1]+g[:,None,1]*o
            # lids that run back into the rock above and below
            lq=np.array([1.,.75,.5,.25]);lo=off[:,:1]-4.5+(o[:,:1]-off[:,:1]+4.5)*(1-lq);lz=zt+.15*lq+.30*fb(sq[:,None]/1.7,lo/1.7+k*9,4,17)*np.array([0.3,1,1,.8]);top=np.stack([p[:,None,0]+g[:,None,0]*lo,p[:,None,1]+g[:,None,1]*lo,np.broadcast_to(lz,lo.shape)],-1);bot=np.stack([p[:,0]+g[:,0]*(off[:,-1]-3),p[:,1]+g[:,1]*(off[:,-1]-3),np.full(m,zb-.4)],-1);G=np.concatenate([top,np.stack([X,Y,zz],-1),bot[:,None]],1)
            wv=1.0*fb(p[:,0]/15+9*k,p[:,1]/15,4,23+k)+.45*fb(p[:,0]/4+9*k,p[:,1]/4,3,24);G[...,2]+=wv[:,None]*np.clip(1-np.minimum(zt-G[...,2],G[...,2]-zb)/3.,0,1)
            a=np.arctan2(G[...,0],G[...,1]);R=np.hypot(G[...,0],G[...,1]);lm=HALF-.5/np.maximum(R,60);a=np.clip(a,-lm,lm);R=np.minimum(R,1198.5);G[...,0],G[...,1]=R*np.sin(a),R*np.cos(a)
            # fewer columns where the strip runs away from the camera
            lst=np.interp(tree.query(p)[0],[25,60,140,260],[.32,.48,1.15,2.2]);cu=np.cumsum(np.minimum(st/lst,1));sel=np.unique(np.r_[0,np.searchsorted(cu,np.arange(cu[0],cu[-1])),m-1]);sel=sel[sel<m];G=G[sel];w=w[sel]
            a_,b_=G.shape[:2];ix=np.arange(a_*b_).reshape(a_,b_)+N0;f=np.stack([ix[:-1,:-1],ix[1:,:-1],ix[1:,1:],ix[:-1,1:]],-1).reshape(-1,4);wq=np.pad(w,((0,0),(4,1)),mode='edge');keep=(wq[:-1,:-1]+wq[1:,1:]).ravel()>.25;f=f[keep]
            t,n_=np.array([p[1]-p[0]])[0],g[0]
            if t[0]*n_[1]-t[1]*n_[0]>0: f=f[:,::-1]
            V.append(G.reshape(-1,3));F.append(f);N0+=a_*b_;tot+=len(f)
    print('band',zc,'quads',tot,'%.0fs'%(time.time()-T0),flush=True)
V=np.concatenate(V);F=np.concatenate(F);u,iv=np.unique(F,return_inverse=True);V=V[u];F=iv.reshape(F.shape);np.savez(C+'walls.npz',co=V.astype(np.float32),q=F.astype(np.int32));print('walls verts',len(V),'tris',2*len(F),'%.0fs'%(time.time()-T0))
