import json,numpy as np,math
from scipy import ndimage as nd
from scipy.spatial import cKDTree
z=np.load('countries/us/cache/height.npy');w=np.load('countries/us/cache/walls.npz')['co'];t=np.load('countries/us/cache/terrain.npz')['co'].reshape(-1,3);w=np.r_[w[::2],t[::2]];T=cKDTree(w)
c=json.load(open('countries/us/cache/cam.json'));f=np.array([k['f'] for k in c]);p=np.array([k['pos'] for k in c]);q=np.arange(753,888,.25);p=np.stack([np.interp(q,f,p[:,i]) for i in range(3)],1);d,i=T.query(p)
print('min %.1f at f%.1f'%(d.min(),q[d.argmin()]))
for a in range(0,len(q),16):
    k=a+d[a:a+16].argmin();print('f%.0f'%q[k],p[k].round(0),'d %.1f'%d[k],'push',((p[k]-w[i[k]])).round(1))
