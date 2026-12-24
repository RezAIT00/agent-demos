import sys; sys.path.insert(0,'core'); import shot as H, bpy
S=H.build('S04',dict(env=0,rain=0)); S.finish(); print('OK finish; frames',S.n,'objects',len(bpy.data.objects))
for m in bpy.data.materials:
    if 'glove' in m.name:
        b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; l=b.inputs['Coat Roughness'].links; print('MAT',m.name,m.users,'wet',m.get('wet_film'),'coat rough from',l[0].from_node.type if l else None)
for o in bpy.data.objects:
    if o.type=='LIGHT' and (o.name.startswith('S04G') or o.name.startswith('LOOK_K') or 'SILK' in o.name or 'STRIP' in o.name): c=o.light_linking.receiver_collection; print('LAMP',o.name,round(o.data.energy,2),c.name if c else None,[ (q.name) for q in c.objects][:3] if c else '', {x.light_linking.link_state for x in c.collection_objects} if c else '')
