import sys; sys.path.insert(0,'core'); from common import *
import numpy as np, json
reset(); R={}
for v in 'AB':
    c=append_collection('publish/MASK.blend','MASK_'+v); P_=[]
    for o in c.all_objects:
        if o.type=='MESH' and 'skin' not in o.name and 'cloth' not in o.name: P_.append(np.array([o.matrix_world@x.co for x in o.data.vertices]))
    V=np.vstack(P_); V=V[abs(V[:,0])<.028]; R[v]=[[round(float(z),3),round(float(V[abs(V[:,2]-z)<.006][:,1].min()),4)] for z in np.arange(1.36,1.53,.01) if (abs(V[:,2]-z)<.006).any()]
json.dump(R,open('work/KABUTO/guard.json','w')); print(R)
