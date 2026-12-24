import sys,numpy as np; sys.path.insert(0,'work/HANDS'); from rig import *
G=np.load('work/HANDS/glove.npz'); rig=Rig(); W=rig.weights(Mesh(3)); K=np.load('work/HANDS/kat.npz'); print({k:K[k].shape for k in K.files})
for s,dz in (('_v',0),('_k1',.0018),('_k2',.0036),('_k3',.0055)):
    v=G['SAYA_L'+s]; d=sdf_grip(v,.014,.020,2.3); z=v[:,2]; on=z>.0036; di=np.where(on,d,np.maximum(d,.0036-z))
    r=np.hypot(v[:,0],v[:,1]); zt=z+dz                      # guard is a disc r .039, z -.0025..+.0025, moved by -dz
    t=np.maximum(r-.039,np.abs(zt)-.0025)
    print(s,'saya min %.2f mm, inside>0.3mm: %d, touching<0.5: %d'%(di[on].min()*1e3,(di[on]<-3e-4).sum(),(di[on]<5e-4).sum()),'| guard min %.2f mm, inside>0.3mm: %d'%(t.min()*1e3,(t<-3e-4).sum()),'by bone',{int(b):int(((t<-3e-4)&(W.argmax(1)==b)).sum()) for b in range(19) if ((t<-3e-4)&(W.argmax(1)==b)).any()})
    print('   finger gaps mm',' '.join('%d:%.1f'%(b,di[on&(W.argmax(1)==b)].min()*1e3) for b in range(4,19) if (on&(W.argmax(1)==b)).any()))
