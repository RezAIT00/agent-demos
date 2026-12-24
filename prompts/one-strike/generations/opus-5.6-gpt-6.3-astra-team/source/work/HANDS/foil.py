import sys; sys.path.insert(0,'core'); from common import *
c=append_collection('publish/KATANA.blend','KATANA_A'); o=bpy.data.objects['KATANA_A_HABAKI']; print('HB',o.dimensions[:],[s.material.name for s in o.material_slots],[a.name for a in o.data.attributes],[u.name for u in o.data.uv_layers])
for s in o.material_slots:
    t=s.material.node_tree
    for n in t.nodes:
        if n.type=='BSDF_PRINCIPLED':
            for i in n.inputs:
                if i.is_linked: print('HB  ',i.name,'<-',i.links[0].from_node.type,i.links[0].from_node.name)
                elif i.name in('Metallic','Roughness','Coat Weight','Emission Strength','Specular IOR Level','Base Color','Anisotropic'): print('HB  ',i.name,i.default_value[:] if hasattr(i.default_value,'__len__') else i.default_value)
print('HB users',[q.name for q in bpy.data.objects if q.type=='MESH' and any(s.material==o.material_slots[0].material for s in q.material_slots)])
