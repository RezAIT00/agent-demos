import numpy as np,json,time
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.optimize import minimize
from scipy.spatial import cKDTree
T='countries/us/downloads/terrain/';D=np.load(T+'gc12.npy');I=json.load(open(T+'gc12.npy.json'));mpp=I['mpp']*2;t=time.time()
A=D[:D.shape[0]//2*2,:D.shape[1]//2*2];A=np.minimum.reduce([A[::2,::2],A[1::2,::2],A[::2,1::2],A[1::2,1::2]])
c=np.exp(np.clip((A-nd.minimum_filter(A,121))/18,0,14));h,w=c.shape;idx=np.arange(h*w).reshape(h,w);R=[];C=[];V=[]
for dy,dx in((0,1),(1,0),(1,1),(1,-1)):
    a=idx[:h-dy,max(0,-dx):w-max(0,dx)];b=idx[dy:,max(0,dx):w+min(0,dx)];v=(c.ravel()[a]+c.ravel()[b])/2*np.hypot(dx,dy);R.append(a.ravel());C.append(b.ravel());V.append(v.ravel())
G=coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(h*w,)*2).tocsr()
n=2**12*256
def px(la,lo):
    import math;return int(((lo+180)/360*n-I['x0'])/2),int(((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-I['y0'])/2)
def low(p,r=25):
    x,y=p;s=A[y-r:y+r,x-r:x+r];j=np.unravel_index(s.argmin(),s.shape);return x-r+j[1],y-r+j[0]
a,b=low(px(36.19,-111.80)),low(px(36.21,-113.06));print(a,b,A[a[1],a[0]],A[b[1],b[0]])
d,pr=dijkstra(G,directed=False,indices=a[1]*w+a[0],return_predecessors=True);p=b[1]*w+b[0];P=[]
while p>=0: P.append((p%w,p//w));p=pr[p]
P=np.array(P[::-1],float);P=nd.gaussian_filter1d(P,1.5,axis=0);print('river px',len(P),'time',time.time()-t)
Q=np.stack([P[:,0]*mpp,-P[:,1]*mpp],1)   # metres, x east, y north
s=np.r_[0,np.cumsum(np.hypot(*np.diff(Q,axis=0).T))];S=np.arange(0,s[-1],40);Q=np.stack([np.interp(S,s,Q[:,i]) for i in(0,1)],1);np.save(T+'river.npy',Q);print('length km',s[-1]/1000)
# wanted course in wedge metres (hero reach weighs most)
from scipy.interpolate import CubicSpline
K=np.array([(5,60),(-20,220),(-55,360),(-85,490),(-70,600),(0,690),(95,750),(150,840),(135,930),(70,1010),(25,1100),(10,1200)],float);u=np.r_[0,np.cumsum(np.hypot(*np.diff(K,axis=0).T))];cs=CubicSpline(u,K);uu=np.arange(0,u[-1],8);W=cs(uu)
wt=np.where((W[:,1]>560)&(W[:,1]<790),3.,.7);best=[]
wid=nd.gaussian_filter(A,2)
for k in(11,12.5,14,16,18,20):
  for mir in(1,-1):
    for fw in(1,-1):
      L=uu[-1]*k
      for s0 in np.arange(0,S[-1]-L*1.05,250):
        i=np.clip(((s0+uu*k*1.0)/40).astype(int),0,len(Q)-1);X=Q[i]*[mir,1]/k
        X=X[::fw] if fw>0 else X[::-1]
        # weighted procrustes (rotation + shift)
        mx=(wt[:,None]*X).sum(0)/wt.sum();mw=(wt[:,None]*W).sum(0)/wt.sum();H=((X-mx)*wt[:,None]).T@(W-mw);th=np.arctan2(H[0,1]-H[1,0],H[0,0]+H[1,1]);r=np.array([[np.cos(th),-np.sin(th)],[np.sin(th),np.cos(th)]]);Y=(X-mx)@r.T+mw
        e=np.sqrt((wt*((Y-W)**2).sum(1)).sum()/wt.sum());hero=np.sqrt((((Y-W)**2).sum(1))[wt>1].mean())
        inside=(np.abs(Y[:,0])<np.tan(np.radians(22.5))*np.maximum(Y[:,1],60)*.75).mean()
        best.append((e+hero*.6+60*(1-inside),e,hero,k,mir,fw,s0,th,*(mw-mx@r.T)))
best.sort();out=[];
for b in best:
    if all(abs(b[6]-o[6])>2500 or b[3]!=o[3] for o in out): out.append(b)
    if len(out)>=12: break
for o in out: print('score %.1f rms %.1f hero %.1f k %.1f mir %d fw %d s0 %.0f th %.2f t %.0f %.0f'%o)
json.dump(out,open(T+'fit.json','w'));print(time.time()-t)
