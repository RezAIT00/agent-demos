import sys; sys.path.insert(0,'core')
from common import *
import samurai, numpy as np
samurai.SKIP=set(samurai.PARTS)-{'CUIRASS','LEGS','SLEEVES'}
samurai.build(args()[0],out=False)
for o in bpy.data.objects:
    if o.get('pivot') is not None and o.type=='MESH':
        q=o.matrix_basis.to_quaternion(); n=len(o.data.vertices); a=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',a); a=a.reshape(-1,3)
        print('PV',o.name,o.get('bone'),[round(x,3) for x in o['pivot']],'ang',round(math.degrees(q.angle)),'c',a.mean(0).round(3),'min',a.min(0).round(2),'max',a.max(0).round(2))
