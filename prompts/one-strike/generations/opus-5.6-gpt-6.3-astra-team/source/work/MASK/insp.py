import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
reset(); c=append_collection("publish/BODY.blend","BODY")
for o in c.all_objects:
    print(o.name,o.type,tuple(round(v,4) for v in o.location),[tuple(round(x,3) for x in (o.matrix_world@Vector(b))) for b in (o.bound_box[0],o.bound_box[6])], len(o.data.vertices) if o.type=='MESH' else '', [g.name for g in o.vertex_groups][:3], [m.type for m in o.modifiers])
body=max([o for o in c.all_objects if o.type=='MESH'],key=lambda o:len(o.data.vertices))
v=np.array([body.matrix_world@x.co for x in body.data.vertices]); h=v[v[:,2]>1.5]
np.savez('work/MASK/head.npz',v=v,faces=np.array([list(p.vertices)+[-1]*(4-len(p.vertices)) for p in body.data.polygons if len(p.vertices)<=4]))
print(h.min(0),h.max(0))
for z in np.arange(1.48,1.76,.01):
    s=v[abs(v[:,2]-z)<.005]; f=s[abs(s[:,0])<.008]
    print(round(z,3),'front y',f[:,1].min() if len(f) else None,'halfwidth',s[:,0].max() if len(s) else None)
