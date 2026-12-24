import sys; sys.path[:0]=['core']
from common import *
import numpy as np
reset(); V=[];T=[];K=[];n=0
for name in ('MASK_B_HALF',):
    c=append_collection('publish/MASK.blend',name); bpy.context.view_layer.update()
    for o in c.all_objects:
        if o.type!='MESH': continue
        m=o.data; m.calc_loop_triangles(); co=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',co); M=np.array(o.matrix_world); V.append(co.reshape(-1,3)@M[:3,:3].T+M[:3,3]); t=np.empty(len(m.loop_triangles)*3,'i'); m.loop_triangles.foreach_get('vertices',t); T.append(t.reshape(-1,3)+n); n+=len(m.vertices); K.append(np.full(len(m.loop_triangles),1 if ('teeth' in o.name or 'tusk' in o.name or 'gold' in o.name) else 0)); print('OBJ',o.name,len(t)//3)
np.savez('work/LEGS/half.npz',v=np.concatenate(V),t=np.concatenate(T),k=np.concatenate(K))
