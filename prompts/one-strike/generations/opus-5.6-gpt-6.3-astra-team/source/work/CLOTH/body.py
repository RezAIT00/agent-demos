import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
reset(); c=append_collection('publish/BODY.blend','BODY')
for o in c.all_objects: print(o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '',[m.type for m in o.modifiers],[list(r) for r in o.matrix_world][:1], o.data.shape_keys if o.type=='MESH' else '')
rig=next(o for o in c.all_objects if o.type=='ARMATURE')
bones=[b.name for b in rig.data.bones]
B=max((o for o in c.all_objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
me=B.data; mw=np.array(B.matrix_world)
v=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
q=np.array([list(p.vertices) for p in me.polygons if len(p.vertices)==4],np.int32); me.calc_loop_triangles(); t=np.zeros(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
W=np.zeros((len(v),len(bones)),np.float32); gn={g.index:g.name for g in B.vertex_groups}
for i,x in enumerate(me.vertices):
    for g in x.groups:
        if gn[g.group] in bones: W[i,bones.index(gn[g.group])]=g.weight
print('zero w',(W.sum(1)==0).sum(), v.min(0),v.max(0)); W/=np.maximum(W.sum(1,keepdims=True),1e-8)
M=np.array([np.array(rig.matrix_world@b.matrix_local) for b in rig.data.bones])
par=[bones.index(b.parent.name) if b.parent else -1 for b in rig.data.bones]
np.savez('work/CLOTH/data/body.npz',v=v,t=t,q=q,W=W,M=M,bones=np.array(bones),par=np.array(par))
