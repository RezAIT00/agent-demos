"""rim to river trail: least-cost path that avoids steep grades, so it makes its own switchbacks. System python -> cache/trail_draft.json + cache/trail.png (terrain.py carves cache/trail.json when it exists)"""
import numpy as np,json,math
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
C='countries/us/cache/';Z=np.load(C+'height.npy').astype(float);dr=np.load(C+'dr.npy');wid=np.load(C+'wid.npy')
ST=4;H=.5*ST;z=nd.gaussian_filter(Z,1.5)[::ST,::ST];wet=(dr-wid)[::ST,::ST]<1.5;h,w=z.shape;x=np.arange(w)*H-520;y=np.arange(h)*H;X,Y=np.meshgrid(x,y);out=np.abs(np.arctan2(X,Y))>math.radians(22.5)-14/np.maximum(np.hypot(X,Y),60)
ix=np.arange(h*w).reshape(h,w);R=[];K=[];V=[]
for dy,dx in((0,1),(1,0),(1,1),(1,-1),(1,2),(2,1),(1,-2),(2,-1),(1,3),(3,1),(1,-3),(3,-1)):
    s=(slice(0,h-dy),slice(max(0,-dx),w-max(0,dx)));t=(slice(dy,h),slice(max(0,dx),w+min(0,dx)));L=H*math.hypot(dx,dy);g=np.abs(z[s]-z[t])/L;c=L*(1+(g/.22)**2.2)*(1+80*(wet[s]|wet[t])+30*(out[s]|out[t]))
    R.append(ix[s].ravel());K.append(ix[t].ravel());V.append(c.ravel())
G=coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(K))),shape=(h*w,)*2).tocsr()
n=lambda a,b:int(round(b/H))*w+int(round((a+520)/H))
import sys;sys.path.insert(0,'countries/us/scripts');import us_plan as PL;OUT=[]
for A_,B_ in PL.TRAILS:
    _,pr=dijkstra(G,directed=False,indices=n(*A_),return_predecessors=True);P=[];p=n(*B_)
    while p>=0: P.append((p%w*H-520,p//w*H));p=pr[p]
    P=np.array(P[::-1],float);s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];q=np.arange(0,s[-1],1.);P=np.stack([nd.gaussian_filter1d(np.interp(q,s,P[:,i]),1.6,mode='nearest') for i in(0,1)],1)
    zt=nd.map_coordinates(z,[P[:,1]/H,(P[:,0]+520)/H],order=1);zs=nd.gaussian_filter1d(zt,6,mode='nearest');gr=np.abs(np.gradient(zs));print('trail',round(s[-1]),'m  grade med/95/max',np.percentile(gr,[50,95,100]).round(2),'cut max',np.abs(zs-zt).max().round(1));OUT.append(np.c_[P,zs].round(2).tolist())
json.dump(OUT,open(C+'trail_draft.json','w'));sys.exit()
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
gy,gx=np.gradient(Z[::2,::2],1.);sh=np.clip(.75-(gx*.6+gy*.3)/np.sqrt(1+gx**2+gy**2),0,1);cam=np.array([k['pos'] for k in json.load(open(C+'cam.json'))]);plt.figure(figsize=(13,9));plt.imshow(sh,cmap='gray',origin='lower',extent=(-520,520,0,1220));plt.scatter(P[:,0],P[:,1],c=zs,s=5,cmap='turbo');plt.plot(cam[:,0],cam[:,1],'w-',lw=1);plt.xlim(-290,130);plt.ylim(600,900);plt.colorbar();plt.tight_layout();plt.savefig(C+'trail.png',dpi=75)
