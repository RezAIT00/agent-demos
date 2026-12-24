import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
reset(); c=append_collection('publish/BODY.blend','BODY'); b=bpy.data.objects['BODY_mesh']; me=b.data
me.calc_loop_triangles()
co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co)
t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t)
M=np.array(b.matrix_world); co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]
np.savez('work/LEGS/body.npz',v=co,t=t.reshape(-1,3))
