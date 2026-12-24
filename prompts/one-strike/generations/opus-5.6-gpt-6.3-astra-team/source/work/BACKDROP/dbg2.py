import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
reset(); c=append_collection("publish/COURT.blend","COURT"); bpy.context.view_layer.update()
for o in c.all_objects:
    if o.type!='MESH': continue
    v=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get("co",v); M=np.array(o.matrix_world); v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    e=np.empty(len(o.data.edges)*2,np.int32); o.data.edges.foreach_get("vertices",e); e=e.reshape(-1,2); a,b=v[e[:,0]],v[e[:,1]]; L=np.linalg.norm(a-b,axis=1)
    d=b-a; t=np.clip(-(a[:,:2]*d[:,:2]).sum(1)/np.maximum((d[:,:2]**2).sum(1),1e-9),0,1); p=a+d*t[:,None]; m=(np.hypot(p[:,0],p[:,1])<4)&(p[:,2]>.5)&(p[:,2]<4)
    if m.any(): k=np.where(m)[0][:4]; print("NEAR",o.name,m.sum(),[(a[i].round(2).tolist(),b[i].round(2).tolist()) for i in k])
