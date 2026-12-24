"""satellite drops: seeds from the sim's fast rim particles -> ballistic points.  mist.py simdir out.npz n lensx,lensy,lensz(local frame)"""
import numpy as np,sys,json
from scipy.spatial import cKDTree
src,out,n,lens=sys.argv[1],sys.argv[2],int(sys.argv[3]),np.array([float(x) for x in sys.argv[4].split(',')]);rng=np.random.default_rng(5)
info=json.load(open(src+'/info.json'));dx=info['dx'];P=[];Vv=[];B=[];R=[]
F=list(range(5,48,2))
for f in F:
    z=np.load(f'{src}/p{f:03d}.npz');x=z['x'].astype(np.float32);v=z['v'].astype(np.float32);s=np.linalg.norm(v,axis=1);k=np.nonzero((x[:,2]>.012)&(s>1.2)&(s<14))[0]
    if len(k)<100: continue
    c=rng.choice(k,min(len(k),6000),replace=False);t=cKDTree(x[k]);nb=np.array([len(q) for q in t.query_ball_point(x[c],2.2*dx)]);c=c[nb<16]           # rims, ligaments, lone drops
    c=c[:max(20,int(n/len(F)))]
    if not len(c): continue
    jit=rng.normal(size=(len(c),3))*(.10+.10*s[c,None])*.45
    P.append(x[c]+rng.normal(size=(len(c),3))*.0008);Vv.append(v[c]*rng.uniform(.85,1.25,(len(c),1))+jit);B.append(np.full(len(c),f)+rng.uniform(-1,1,len(c)));R.append(.00012+.00042*rng.random(len(c))**2.6)
# a few fat drops that pass the lens
m=34;z=np.load(f'{src}/p014.npz');x=z['x'].astype(np.float32);v=z['v'].astype(np.float32);d=lens/np.linalg.norm(lens);k=np.nonzero((x[:,2]>.02)&(v@d>.8))[0];c=rng.choice(k,m)
tgt=lens+rng.normal(size=(m,3))*np.array([.11,.11,.06])+np.array([0,0,.055]);T=rng.uniform(.018,.055,m);p0=x[c];V0=(tgt-p0)/T[:,None];V0[:,2]+=.5*9.81*T
P.append(p0);Vv.append(V0);B.append(14+rng.uniform(-3,5,m));R.append(rng.uniform(.0006,.0021,m))
P,Vv,B,R=map(np.concatenate,(P,Vv,B,R));np.savez(out,p=P.astype(np.float32),v=Vv.astype(np.float32),b=B.astype(np.float32),r=R.astype(np.float32),w=rng.uniform(0,6.28,len(P)).astype(np.float32));print('mist',len(P),'speed',np.percentile(np.linalg.norm(Vv,axis=1),[5,50,95]))
