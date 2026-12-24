import sys,numpy as np; sys.path.insert(0,'work/HANDS'); from rig import *; import inspect
G=np.load('work/HANDS/glove.npz'); print(inspect.signature(sdf_grip)); print(inspect.getsource(sdf_grip)[:700])
lab=G['lab']; print('labels',np.unique(lab)[:30], [k for k in G.files if k.startswith('R_') or k.startswith('L_')])
m=Mesh(3); W=Rig().weights(m); rig=Rig()
for k in ('R','L'):
    for s in ['_v']+[f'_k{j}' for j in (1,2) if f'{k}_k{j}' in G.files]:
        v=G[k+s]*G[k+'_mir']; d=sdf_grip(v); d=d[0] if isinstance(d,tuple) else d
        print(k,s,'min %.2f mm'%(d.min()*1e3),'verts<-0.3mm',int((d<-3e-4).sum()),'<0.5mm',int((d<5e-4).sum()),end=' | ')
        print(' '.join('%d:%.1f'%(b,d[W[:,b]>.6].min()*1e3) for b in range(W.shape[1]) if (W[:,b]>.6).any()))
print(getattr(rig,'bi',None))
