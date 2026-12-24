import bpy
c=bpy.context.scene.cycles
for p in c.bl_rna.properties:
    if 'volume' in p.identifier or 'step' in p.identifier: print("VP",p.identifier,getattr(c,p.identifier),'|',p.description[:160])
for o in bpy.data.objects:
    if o.name.startswith("LOOK_Haze"):
        m=o.material_slots[0].material; print("HZ",o.name,[round(x,1) for x in o.dimensions],m.name,[(n.type,[(i.name,round(i.default_value,4)) for i in n.inputs if i.type=='VALUE'][:5]) for n in m.node_tree.nodes], m.cycles.homogeneous_volume if hasattr(m.cycles,'homogeneous_volume') else '-', len(m.node_tree.links))
