import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
reset(); c=append_collection('publish/BODY.blend','BODY')
for o in c.all_objects:
    print(o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '',[m.type for m in o.modifiers])
b=max((o for o in c.all_objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
co=np.empty(len(b.data.vertices)*3,dtype=np.float32); b.data.vertices.foreach_get('co',co); co=co.reshape(-1,3)
M=np.array(b.matrix_world); co=co@M[:3,:3].T+M[:3,3]
np.save('work/LEGS/body.npy',co)
L=co[(co[:,0]>0.0)]
for z in [.005,.02,.04,.06,.08,.1,.15,.2,.25,.3,.35,.4,.45,.5,.55,.6,.65,.7,.75,.8,.85,.9]:
    s=L[(abs(L[:,2]-z)<.012)&(L[:,0]<.3)]
    if len(s): print(z,s.min(0).round(3),s.max(0).round(3),s.mean(0).round(3),len(s))
f=L[L[:,2]<.1]
for y in np.arange(-.2,.14,.02):
    s=f[abs(f[:,1]-y)<.01]
    if len(s): print('y',round(y,2),'x',s[:,0].min().round(3),s[:,0].max().round(3),'z',s[:,2].min().round(3),s[:,2].max().round(3))
