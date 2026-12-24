import sys;sys.path.insert(0,'core');from common import *
import numpy as np
reset();c=append_collection('publish/COURT.blend','COURT')
print('WATOBJ',[(o.name,o.type,len(o.data.polygons) if o.type=='MESH' else 0) for o in c.all_objects if 'wat' in o.name.lower()],[x.name for x in c.children_recursive])
for n in [o.name for o in c.all_objects if o.type=='MESH' and o.get('water')]:
    o=bpy.data.objects[n];m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);v=v.reshape(-1,3)@np.array(o.matrix_world)[:3,:3].T+np.array(o.matrix_world)[:3,3]
    print('WAT',n,len(v),v.min(0),v.max(0),[x.type for x in o.modifiers],[a.name for a in m.attributes],[s.material.name for s in o.material_slots],o.hide_render)
    k=(abs(v[:,0]+.275)<.45)&(abs(v[:,1]+.14)<.45);print('WAT near',k.sum(),v[k,2].min() if k.any() else 0,v[k,2].max() if k.any() else 0)
    if 'NEAR' in n: np.save('tmp/splash/court_near.npy',v[k])
    mt=o.material_slots[0].material
    for nd in mt.node_tree.nodes: print('WMAT',mt.name,nd.bl_idname,nd.name,[(i.name,i.default_value if not hasattr(i.default_value,'__len__') else tuple(round(x,3) for x in i.default_value)) for i in nd.inputs if hasattr(i,'default_value') and not i.is_linked][:9])
