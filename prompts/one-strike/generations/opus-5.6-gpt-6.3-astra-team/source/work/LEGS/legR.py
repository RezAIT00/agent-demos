import numpy as np
from scipy import ndimage as nd
d=np.load('work/LEGS/body.npz'); v=d['v'].astype(float); t=d['t']
zs=np.arange(.09,1.02,.01); nt=72; ths=np.arange(nt)*2*np.pi/nt
# dense samples from triangles
tv=v[t]; m=(tv[...,0].min(1)>-.02)&(tv[...,2].max(1)<1.05)&(tv[...,0].max(1)<.26); tv=tv[m]
r=np.random.RandomState(0); P=[]
for _ in range(8): a=np.sort(r.rand(len(tv),2),1); w=np.stack([a[:,0],a[:,1]-a[:,0],1-a[:,1]],1); P.append((tv*w[...,None]).sum(1))
P=np.concatenate(P); P=P[P[:,0]>0]
J=lambda z:np.stack([np.interp(z,[.09,.5,.92],[.178,.135,.098]),np.interp(z,[.09,.5,.92],[.055,.012,-.01])],-1)
C=np.array([(lambda q:(q.min(0)+q.max(0))/2)(P[(abs(P[:,2]-z)<.008)&(P[:,2]<.80)][:,:2]) if z<.78 else [np.nan]*2 for z in zs]); C=np.where(np.isnan(C),np.array([.101,-.02]),C); C=nd.gaussian_filter1d(C,2,axis=0,mode='nearest'); f=np.array([.20,-.98]); f/=np.linalg.norm(f); g=np.array([-f[1],f[0]])
R=np.full((len(zs),nt),np.nan)
for i,z in enumerate(zs):
    q=P[abs(P[:,2]-z)<.007][:,:2]-C[i]; th=np.arctan2(q@g,q@f); rr=np.linalg.norm(q,axis=1)
    for j in range(nt):
        s=abs((th-ths[j]+np.pi)%(2*np.pi)-np.pi)<.06
        if s.any(): R[i,j]=np.percentile(rr[s],85)
    o=~np.isnan(R[i]); R[i]=np.interp(np.arange(nt*3),np.flatnonzero(np.tile(o,3)),np.tile(R[i][o],3))[nt:2*nt]
R=nd.gaussian_filter(R,(1.5,1.2),mode=('nearest','wrap')); np.savez('work/LEGS/legR.npz',z=zs,R=R,C=C,f=f,g=g)
print(R[::8,::9].round(3))
