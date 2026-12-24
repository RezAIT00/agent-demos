import sys; sys.path.insert(0,'core')
from common import *
import bpy, numpy as np
reset(); h=append_collection('publish/MASK.blend','MASK_B_HALF1'); m=append_collection('publish/MASK.blend','MASK_B'); k=append_collection('publish/MASK.blend','MASK_B_HALF'); bpy.context.view_layer.update()
def co(o): a=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',a); M=np.array(o.matrix_world); return a.reshape(-1,3)@M[:3,:3].T+M[:3,3]
g=lambda c,s: next(o for o in c.all_objects if o.name.split('.')[0].lower().endswith(s))
com=co(g(h,'half1')).mean(0); print('EYECOM',com, 'half mean',co(next(o for o in k.all_objects if 'teeth' not in o.name)).mean(0))
for o in m.all_objects:
    if 'eye' in o.name: v=co(o); print('EYE',o.name,(v.mean(0)-com).round(4),'r',np.ptp(v,0).round(4))
for o in k.all_objects: print('EYEOBJ',o.name,[x.name for x in o.data.materials])
