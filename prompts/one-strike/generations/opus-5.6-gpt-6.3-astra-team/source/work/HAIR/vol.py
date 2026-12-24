"""cpu: signed volume of the water meshes (must be > 0 = normals out)"""
import sys; sys.path[:0]=['core','work/HAIR']
from common import *; import numpy as np, tuskdrop, hairlib as H
reset(); s=bpy.context.scene; c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); co.location=(0,-1,0)
class S: pass
S.cam=co; S.scene=s; S.n=66; S.id='TEST'
bpy.context.view_layer.update(); t=tuskdrop.make(S,[(0,0,0),(0,-.004,-.02),(0,-.002,-.041)],R1=.0046); o,w,F=H.mane('STANCE')
def vol(q,f):
    s.frame_set(f); e=q.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); m.calc_loop_triangles(); v=np.array([x.co for x in m.vertices]); i=np.array([x.vertices for x in m.loop_triangles]); v=v-v.mean(0); print('VOL',q.name,f,'%.2f mm3'%(np.einsum('ij,ij->i',v[i[:,0]],np.cross(v[i[:,1]],v[i[:,2]])).sum()/6*1e9),'mix',[round(n.outputs[0].default_value,2) for mt in q.data.materials for n in mt.node_tree.nodes if n.name=='world_mix'])
[vol(t,f) for f in (5,30,48,64)]; vol(w,1)
