import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
reset(); c=append_collection('publish/BODY.blend','BODY')
for o in c.all_objects:
    if 'eye' in o.name:
        V=np.array([o.matrix_world@v.co for v in o.data.vertices]);print(o.name,V.mean(0).round(4))
V=np.load('work/KABUTO/body.npy')
f=V[(abs(V[:,0])<.004)&(V[:,1]<0)&(V[:,2]>1.46)]; f=f[f[:,2].argsort()]
print(f[:,1:].round(3).tolist())
