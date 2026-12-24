import numpy as np, sys
d=np.load('work/LEGS/geo/foot1.npz'); v=d['tv']; f=d['tf']; a=v[f]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; c=a.mean(1)
from scipy.spatial import cKDTree
t=cKDTree(c); _,i=t.query(c[::5],k=60); m=np.linalg.norm(n[i].mean(1),axis=1); s=c[::5][m>.99995]; print(len(s)); 
if len(s):
    from scipy.cluster.hierarchy import fcluster,linkage
    L=fcluster(linkage(s[:4000]),.004,'distance'); 
    for k in np.unique(L): q=s[:4000][L==k]; print(len(q),q.mean(0).round(4),q.min(0).round(4),q.max(0).round(4),n[t.query(q.mean(0))[1]].round(2))
