import numpy as np,sys
sys.path.insert(0,'work/SPLIT'); import timing as tm
P=[];Q=[]
for f in range(1,109):
    z=np.load(f'work/SPLIT/m/final/f{f:04d}.npz'); v,t=z['v'].astype(float),z['f']; q=np.einsum('ij,ij->i',np.cross(v[t[:,0]],v[t[:,1]]),v[t[:,2]])/6; Q.append(q.sum()); P.append((v[t].sum(1)/4*q[:,None]).sum(0)/q.sum())
P=np.array(P);Q=np.array(Q); dd=np.abs(np.diff(P,2,axis=0)).max(1); print('min volume',Q.min().round(2),'volume step % max',(np.abs(np.diff(Q))/Q[:-1]*100).max().round(3)); print('centroid 2nd diff mm: median',np.median(dd).round(5),'worst',[(int(i+2),float(dd[i].round(4))) for i in np.argsort(-dd)[:5]])
