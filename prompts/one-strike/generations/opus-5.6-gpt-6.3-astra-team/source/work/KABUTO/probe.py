import sys; sys.path.insert(0,'core'); from common import *
reset(); c=append_collection('publish/BODY.blend','BODY')
import numpy as np
for o in c.all_objects: print(o.name,o.type,[round(x,3) for x in o.dimensions],o.location[:], [m.name for m in o.modifiers])
b=max((o for o in c.all_objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
V=np.array([b.matrix_world@v.co for v in b.data.vertices]);print(b.name,V.min(0),V.max(0))
for z in np.arange(1.40,1.82,.02):
    s=V[(abs(V[:,2]-z)<.012)&(abs(V[:,0])<.35)]
    if len(s): print('z%.2f x %.3f y %.3f..%.3f'%(z,s[:,0].max(),s[:,1].min(),s[:,1].max()))
np.save('work/KABUTO/body.npy',V)
