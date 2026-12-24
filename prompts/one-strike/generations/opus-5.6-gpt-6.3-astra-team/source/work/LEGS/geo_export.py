import sys; sys.path[:0]=['core']
from common import *
import numpy as np
suit=args()[0]; reset(); c=append_collection('publish/LEGS.blend','LEGS_'+suit); b=append_collection('publish/BODY.blend','BODY'); rig=bpy.data.objects['RIG']; out={}
def grab(tag):
    dg=bpy.context.evaluated_depsgraph_get(); V=[];T=[];K=[];n=0
    for o in c.objects:
        m=o.evaluated_get(dg).to_mesh(); m.calc_loop_triangles(); co=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',co); t=np.empty(len(m.loop_triangles)*3,'i'); m.loop_triangles.foreach_get('vertices',t); mi=np.empty(len(m.loop_triangles),'i'); m.loop_triangles.foreach_get('material_index',mi)
        nm=[x.name for x in o.data.materials]; kk=[next((i for i,w in enumerate(['lacquer','lace','cord','straw','tabi','leather','asa','kikko','mail','thread']) if w in x),0) for x in nm]; V.append(co.reshape(-1,3)); T.append(t.reshape(-1,3)+n); K.append(np.array(kk)[mi]); n+=len(m.vertices)
    for k,x in (('v',V),('t',T),('k',K)): out[tag+k]=np.concatenate(x)
for o in c.objects:
    if o.get('bone'): v=o.vertex_groups.new(name=o['bone']); v.add(range(len(o.data.vertices)),1,'REPLACE')
    o.modifiers.new('A','ARMATURE').object=rig
bpy.context.view_layer.update(); grab('r')
for n,d in {'foot.L':-32,'toe.L':38,'thigh.R':-60,'shin.R':70}.items():
    p=rig.pose.bones[n]; M=p.bone.matrix_local.to_3x3(); p.rotation_mode='QUATERNION'; p.rotation_quaternion=Quaternion(M.inverted()@Vector((1,0,0)),math.radians(d))
bpy.context.view_layer.update(); grab('b'); np.savez(f'work/LEGS/geo_{suit}.npz',**out)
